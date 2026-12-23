/** Public query orchestration over validated targets and implemented game profiles. */

import {
  executeWithDeadline,
  OutboundAttemptLimitError,
  type ExecutionScope,
} from "./execution.js";
import { queryManyWith } from "./batch.js";
import type {
  CanonicalGameId,
  GameAuthMap,
  GameDataMap,
  GameId,
  GameRawDataMap,
  GameInputId,
  GameProtocolMap,
  QueryFailure,
  QueryInput,
  QueryManyEntry,
  QueryManyOptions,
  QueryResult,
  QuerySuccess,
} from "../contracts/query.js";
import type { A2sRawData, SteamA2sData, UnrealSessionData } from "../contracts/games.js";
import {
  canonicalGameId,
  conventionalQueryPort,
  GAME_IDS,
  GAME_REGISTRY,
  isGameInputId,
} from "../contracts/registry.js";
import type {
  QueryError,
  QueryMode,
  QuerySource,
  QuerySourceEvent,
  QuerySourceName,
  QuerySourceStatus,
  QueryWarning,
  ServerInfo,
} from "../contracts/shared.js";
import {
  resolveTarget,
  validatePort,
  TargetResolutionError,
  createNodeDnsResolver,
  type DnsResolver,
  type PinnedTarget,
} from "../network/target.js";
import { UdpTransportError } from "../transports/udp.js";
import { TcpTransportError } from "../transports/tcp.js";
import { HttpTransportError } from "../transports/http.js";
import { A2sProtocolError } from "../protocols/a2s/errors.js";
import type { A2sExchangeDependencies } from "../protocols/a2s/network.js";
import {
  A2sWrongGameError,
  type A2sProfileObserver,
  type A2sProfileOptions,
} from "../profiles/a2s.js";
import { gamesForSteamApp } from "../profiles/steam-app.js";
import { MinecraftJavaProtocolError } from "../protocols/minecraft-java/errors.js";
import { MinecraftBedrockProtocolError } from "../protocols/minecraft-bedrock/errors.js";
import type { MinecraftBedrockPingDependencies } from "../protocols/minecraft-bedrock/ping.js";
import type { NetherNetDependencies } from "../protocols/minecraft-bedrock/nethernet.js";
import type { MinecraftQueryDependencies } from "../protocols/minecraft-java/query.js";
import type { MinecraftJavaStatusDependencies } from "../protocols/minecraft-java/status.js";
import type { CfxQueryDependencies } from "../protocols/cfx/query.js";
import { queryMinecraftJavaProfile } from "../profiles/minecraft-java.js";
import { queryMinecraftBedrockProfile } from "../profiles/minecraft-bedrock.js";
import { queryProjectZomboidProfile } from "../profiles/project-zomboid.js";
import { querySevenDaysToDieProfile } from "../profiles/seven-days-to-die.js";
import { queryValheimProfile } from "../profiles/valheim.js";
import { queryGenericA2sProfile } from "../profiles/generic-a2s.js";
import { CfxProfileError } from "../profiles/cfx.js";
import { queryFiveMProfile } from "../profiles/fivem.js";
import { queryRedMProfile } from "../profiles/redm.js";
import { querySatisfactoryProfile } from "../profiles/satisfactory.js";
import type { SatisfactoryQueryDependencies } from "../protocols/satisfactory/query.js";
import { SatisfactoryProtocolError } from "../protocols/satisfactory/errors.js";
import { VintageStoryProtocolError } from "../protocols/vintage-story/errors.js";
import type { VintageStoryQueryDependencies } from "../protocols/vintage-story/query.js";
import { queryVintageStoryProfile } from "../profiles/vintage-story.js";
import { queryArkSurvivalEvolvedProfile } from "../profiles/ark-survival-evolved.js";
import { queryArma3Profile } from "../profiles/arma-3.js";
import { queryGarrysModProfile } from "../profiles/garrys-mod.js";
import { queryInsurgencySandstormProfile } from "../profiles/insurgency-sandstorm.js";
import { queryKillingFloor2Profile } from "../profiles/killing-floor-2.js";
import { queryTeamFortress2Profile } from "../profiles/team-fortress-2.js";
import { queryUnturnedProfile } from "../profiles/unturned.js";
import { queryUnrealSteamProfile } from "../profiles/unreal.js";
import { queryConanExilesProfile } from "../profiles/conan-exiles.js";
import { queryAbioticFactorProfile } from "../profiles/abiotic-factor.js";
import { queryDayZProfile } from "../profiles/dayz.js";
import { querySteamA2sProfile } from "../profiles/steam-a2s.js";
import { querySoulmaskProfile } from "../profiles/soulmask.js";
import { queryEcoProfile } from "../profiles/eco.js";
import { EcoProtocolError } from "../protocols/eco/errors.js";
import type { EcoQueryDependencies } from "../protocols/eco/frontpage.js";
import { QuicTransportError } from "../transports/quic.js";
import { ProjectReclaimerProtocolError } from "../protocols/project-reclaimer/errors.js";
import type { ProjectReclaimerQueryDependencies } from "../protocols/project-reclaimer/status.js";
import { queryProjectReclaimerProfile } from "../profiles/project-reclaimer.js";
import { queryPalworldProfile } from "../profiles/palworld.js";
import { PalworldProtocolError } from "../protocols/palworld/errors.js";
import type { PalworldQueryDependencies } from "../protocols/palworld/rest.js";

const DEFAULT_TIMEOUT_MS = 5_000;
const MAX_TIMEOUT_MS = 30_000;
const INPUT_ERROR: QueryError = Object.freeze({
  code: "INVALID_INPUT",
  message: "The query input is invalid.",
});
/** Longest password or token accepted; real ones are far shorter. */
const MAX_CREDENTIAL_LENGTH = 1_024;

/** Injectable boundaries used by deterministic end-to-end profile tests. */
export interface QueryDependencies {
  readonly resolver?: DnsResolver;
  readonly a2s?: A2sExchangeDependencies;
  readonly minecraftJava?: MinecraftJavaStatusDependencies;
  readonly minecraftQuery?: MinecraftQueryDependencies;
  readonly minecraftBedrock?: MinecraftBedrockPingDependencies;
  readonly minecraftNetherNet?: NetherNetDependencies;
  readonly fivem?: CfxQueryDependencies;
  readonly redm?: CfxQueryDependencies;
  readonly satisfactory?: SatisfactoryQueryDependencies;
  readonly vintageStory?: VintageStoryQueryDependencies;
  readonly eco?: EcoQueryDependencies;
  readonly projectReclaimer?: ProjectReclaimerQueryDependencies;
  readonly palworld?: PalworldQueryDependencies;
  readonly random?: () => number;
  readonly now: () => number;
}

interface SourceTrace {
  readonly started: Set<QuerySourceName>;
  readonly completed: Map<QuerySourceName, QuerySource>;
  readonly onSource: ((event: QuerySourceEvent) => void) | undefined;
  /** Set once the result exists; a profile that lost the deadline race may still report late. */
  settled: boolean;
}

interface ProfileRunOptions {
  readonly input: QueryInput<GameId>;
  readonly scope: ExecutionScope;
  readonly mode: QueryMode;
  readonly observer: A2sProfileObserver;
  readonly dependencies: QueryDependencies;
  readonly resolver: DnsResolver;
}

interface GameProfileResult<G extends GameId> {
  readonly server: ServerInfo;
  readonly data: GameDataMap[G];
  readonly rawData?: GameRawDataMap[G];
  readonly sources: readonly QuerySource[];
  readonly warnings: readonly QueryWarning[];
  readonly partial: boolean;
}

interface ProfileTaskSuccess<G extends GameId> {
  readonly ok: true;
  readonly complete: (durationMs: number) => QuerySuccess<G>;
}

type AnyProfileTaskSuccess = {
  readonly [G in GameId]: ProfileTaskSuccess<G>;
}[GameId];

type ProfileRunner<G extends GameId> = (
  options: ProfileRunOptions,
) => Promise<ProfileTaskSuccess<G>>;

interface ProfileRegistration<G extends GameId> {
  readonly runner: ProfileRunner<G>;
  readonly sources: readonly QuerySourceName[];
}

type AnyProfileRegistration = {
  readonly [G in GameId]: ProfileRegistration<G>;
}[GameId];

type ProfileTaskResult = AnyProfileTaskSuccess | { readonly ok: false; readonly error: QueryError };

function createProfileRunner<G extends GameId>(
  game: G,
  sources: readonly QuerySourceName[],
  queryProfile: (options: ProfileRunOptions) => Promise<GameProfileResult<G>>,
): ProfileRegistration<G> {
  const runner: ProfileRunner<G> = async (options): Promise<ProfileTaskSuccess<G>> => {
    const profile = await queryProfile(options);
    return Object.freeze({
      ok: true,
      complete(durationMs: number): QuerySuccess<G> {
        return Object.freeze({
          ok: true,
          game,
          server: profile.server,
          data: profile.data,
          // Raw data is opt-in diagnostics, so profiles still decode it but results drop it.
          ...(options.input.raw !== true || profile.rawData === undefined
            ? {}
            : { rawData: profile.rawData }),
          sources: profile.sources,
          partial: profile.partial,
          warnings: profile.warnings,
          durationMs,
        });
      },
    });
  };
  return Object.freeze({ runner, sources: Object.freeze([...sources]) });
}

const A2S_SOURCES: readonly QuerySourceName[] = Object.freeze([
  "a2s-info",
  "a2s-player",
  "a2s-rules",
]);

/** Data each shared A2S profile produces, keyed by the registry protocol that selects it. */
interface SharedA2sDataMap {
  readonly a2s: SteamA2sData;
  readonly "a2s-unreal": SteamA2sData & UnrealSessionData;
}

/**
 * Mutual assignability alone would accept extra optional fields, so the key sets must match too;
 * keys alone would accept a changed field type or optionality.
 */
type SameShape<A, B> = [A] extends [B]
  ? [B] extends [A]
    ? [keyof A] extends [keyof B]
      ? [keyof B] extends [keyof A]
        ? true
        : false
      : false
    : false
  : false;

/**
 * Games whose registry protocol has a shared A2S profile, whose data has exactly that profile's
 * shape, and whose raw data is plain Rules. Only these may omit a game-specific profile.
 */
type SharedA2sGame = {
  readonly [G in GameId]: GameProtocolMap[G] extends keyof SharedA2sDataMap
    ? [GameRawDataMap[G]] extends [A2sRawData]
      ? [A2sRawData] extends [GameRawDataMap[G]]
        ? SameShape<GameDataMap[G], SharedA2sDataMap[GameProtocolMap[G]]> extends true
          ? G
          : never
        : never
      : never
    : never;
}[GameId];

type GameProfileTable = {
  readonly [G in Exclude<GameId, SharedA2sGame>]: ProfileRegistration<G>;
} & {
  readonly [G in SharedA2sGame]?: ProfileRegistration<G>;
};

/** Game-specific profiles. A game absent here uses the shared profile its registry protocol names. */
const GAME_PROFILES: GameProfileTable = Object.freeze({
  a2s: createProfileRunner("a2s", A2S_SOURCES, a2sProfileRunner(queryGenericA2sProfile)),
  "project-zomboid": createProfileRunner(
    "project-zomboid",
    A2S_SOURCES,
    a2sProfileRunner(queryProjectZomboidProfile),
  ),
  "7-days-to-die": createProfileRunner(
    "7-days-to-die",
    A2S_SOURCES,
    a2sProfileRunner(querySevenDaysToDieProfile),
  ),
  dayz: createProfileRunner("dayz", A2S_SOURCES, a2sProfileRunner(queryDayZProfile)),
  valheim: createProfileRunner("valheim", A2S_SOURCES, a2sProfileRunner(queryValheimProfile)),
  "minecraft-java": createProfileRunner(
    "minecraft-java",
    ["minecraft-srv", "minecraft-slp", "minecraft-legacy-ping", "minecraft-query"],
    minecraftJavaProfileRunner,
  ),
  "minecraft-bedrock": createProfileRunner(
    "minecraft-bedrock",
    ["minecraft-bedrock-nethernet", "minecraft-bedrock-raknet"],
    minecraftBedrockProfileRunner,
  ),
  fivem: createProfileRunner(
    "fivem",
    ["fivem-info", "fivem-dynamic", "fivem-players"],
    fivemProfileRunner,
  ),
  redm: createProfileRunner(
    "redm",
    ["redm-info", "redm-dynamic", "redm-players"],
    redmProfileRunner,
  ),
  satisfactory: createProfileRunner(
    "satisfactory",
    ["satisfactory-lightweight", "satisfactory-health", "satisfactory-state"],
    satisfactoryProfileRunner,
  ),
  "vintage-story": createProfileRunner(
    "vintage-story",
    ["vintage-story-query"],
    vintageStoryProfileRunner,
  ),
  "team-fortress-2": createProfileRunner(
    "team-fortress-2",
    A2S_SOURCES,
    a2sProfileRunner(queryTeamFortress2Profile),
  ),
  "garrys-mod": createProfileRunner(
    "garrys-mod",
    A2S_SOURCES,
    a2sProfileRunner(queryGarrysModProfile),
  ),
  "ark-survival-evolved": createProfileRunner(
    "ark-survival-evolved",
    A2S_SOURCES,
    a2sProfileRunner(queryArkSurvivalEvolvedProfile),
  ),
  "conan-exiles": createProfileRunner(
    "conan-exiles",
    A2S_SOURCES,
    a2sProfileRunner(queryConanExilesProfile),
  ),
  "killing-floor-2": createProfileRunner(
    "killing-floor-2",
    A2S_SOURCES,
    a2sProfileRunner(queryKillingFloor2Profile),
  ),
  soulmask: createProfileRunner("soulmask", A2S_SOURCES, a2sProfileRunner(querySoulmaskProfile)),
  "abiotic-factor": createProfileRunner(
    "abiotic-factor",
    A2S_SOURCES,
    a2sProfileRunner(queryAbioticFactorProfile),
  ),
  "arma-3": createProfileRunner("arma-3", A2S_SOURCES, a2sProfileRunner(queryArma3Profile)),
  unturned: createProfileRunner("unturned", A2S_SOURCES, a2sProfileRunner(queryUnturnedProfile)),
  "insurgency-sandstorm": createProfileRunner(
    "insurgency-sandstorm",
    A2S_SOURCES,
    a2sProfileRunner(queryInsurgencySandstormProfile),
  ),
  eco: createProfileRunner("eco", ["eco-frontpage"], ecoProfileRunner),
  "project-reclaimer": createProfileRunner(
    "project-reclaimer",
    ["project-reclaimer-status"],
    projectReclaimerProfileRunner,
  ),
  palworld: createProfileRunner(
    "palworld",
    ["palworld-info", "palworld-metrics", "palworld-players"],
    palworldProfileRunner,
  ),
});

function sharedA2sRegistration(game: GameId): AnyProfileRegistration {
  const { name, protocol, capabilities } = GAME_REGISTRY[game];
  if (protocol !== "a2s" && protocol !== "a2s-unreal") {
    throw new Error(`No query profile is registered for ${game}.`);
  }
  // A source the registry declares unsupported is reported without network work.
  const policies: Pick<A2sProfileOptions, "playerPolicy" | "rulesPolicy"> = {
    ...(capabilities.players === "unsupported" ? { playerPolicy: "unsupported" } : {}),
    ...(capabilities.rules === "unsupported" ? { rulesPolicy: "unsupported" } : {}),
  };
  const queryProfile =
    protocol === "a2s-unreal"
      ? (options: A2sProfileOptions) => queryUnrealSteamProfile({ ...options, ...policies }, name)
      : (options: A2sProfileOptions) =>
          querySteamA2sProfile({ ...options, ...policies, gameName: name });
  // GameProfileTable leaves a game to this path only when its data is exactly a shared A2S shape.
  return createProfileRunner(
    game,
    A2S_SOURCES,
    a2sProfileRunner<GameId>(queryProfile),
  ) as AnyProfileRegistration;
}

// GAME_IDS lists every GameId exactly once, which the registry tests assert.
const PROFILE_RUNNERS = Object.freeze(
  Object.fromEntries(
    GAME_IDS.map((game) => [game, GAME_PROFILES[game] ?? sharedA2sRegistration(game)]),
  ),
) as { readonly [G in GameId]: AnyProfileRegistration };

const DEFAULT_DEPENDENCIES: QueryDependencies = {
  now: (): number => performance.now(),
};

function duration(startedAt: number, dependencies: QueryDependencies): number {
  return Math.max(0, dependencies.now() - startedAt);
}

function frozenSources(sources: readonly QuerySource[]): readonly QuerySource[] {
  return Object.freeze(sources.map((source) => Object.freeze(source)));
}

function failure<G extends GameId>(
  game: G,
  error: QueryError,
  durationMs: number,
  sources: readonly QuerySource[] = [],
): QueryFailure<G> {
  return Object.freeze({
    ok: false,
    game,
    error: Object.freeze(error),
    durationMs,
    sources: frozenSources(sources),
    warnings: Object.freeze([]),
  });
}

function normalizeTimeout(timeoutMs: number | undefined): number {
  const value = timeoutMs ?? DEFAULT_TIMEOUT_MS;
  if (!Number.isSafeInteger(value) || value <= 0 || value > MAX_TIMEOUT_MS) {
    throw new RangeError("Invalid query timeout.");
  }
  return value;
}

function normalizeMode(mode: string | undefined): QueryMode {
  if (mode !== undefined && mode !== "summary" && mode !== "full") {
    throw new RangeError("Invalid query mode.");
  }
  return mode ?? "full";
}

function validateInput(input: QueryInput): void {
  // Shape checks for untyped JavaScript callers; the declared type already rules these out.
  const host: string | number | object | null | undefined = input.host;
  const signal: AbortSignal | string | object | null | undefined = input.signal;
  const onSource: QueryInput["onSource"] | string | object | null = input.onSource;
  const raw: boolean | string | number | object | null | undefined = input.raw;
  if (
    typeof host !== "string" ||
    (raw !== undefined && typeof raw !== "boolean") ||
    (signal !== undefined && !(signal instanceof AbortSignal)) ||
    (onSource !== undefined && typeof onSource !== "function")
  ) {
    throw new TypeError("Invalid query input shape.");
  }
  validateAuth(input);
  if (canonicalGameId(input.game) === "a2s" && input.port === undefined) {
    throw new RangeError("Generic A2S requires a query port.");
  }
  if (input.port !== undefined) {
    validatePort(input.port);
  }
  if (input.queryPort !== undefined) {
    validatePort(input.queryPort);
  }
}

/** A password or token: a non-empty string under the length cap, with no control characters. */
function isCredential(value: string | number | boolean | object | null | undefined): boolean {
  return (
    typeof value === "string" &&
    value.length > 0 &&
    value.length <= MAX_CREDENTIAL_LENGTH &&
    // oxlint-disable-next-line no-control-regex -- control characters are exactly what is refused.
    !/[\u0000-\u001f\u007f]/u.test(value)
  );
}

/**
 * `auth` must be exactly the credential object the game accepts, and only games with a registry
 * `auth` accept one. A missing required credential is `AUTH_REQUIRED`, checked separately.
 */
/** The one credential key each credentialed game takes. */
const AUTH_FIELDS: { readonly [G in keyof GameAuthMap]: keyof GameAuthMap[G] } = Object.freeze({
  palworld: "password",
  satisfactory: "token",
});

function isAuthGame(game: GameId): game is keyof GameAuthMap {
  return Object.hasOwn(AUTH_FIELDS, game);
}

function validateAuth(input: QueryInput): void {
  const auth: QueryInput["auth"] | string | number | boolean | object | null = input.auth;
  if (auth === undefined) {
    return;
  }
  const game = canonicalGameId(input.game);
  if (
    !isAuthGame(game) ||
    typeof auth !== "object" ||
    auth === null ||
    Array.isArray(auth) ||
    Object.keys(auth).length !== 1 ||
    !Object.hasOwn(auth, AUTH_FIELDS[game])
  ) {
    throw new TypeError("Invalid query auth.");
  }
  // Untyped callers can put any value here; the declared type only promises the key exists.
  const fields = auth as Readonly<Record<string, string | number | boolean | object | null>>;
  const credential = fields[AUTH_FIELDS[game]];
  // A token travels as a Bearer credential, so it must be one header-safe word.
  if (
    !isCredential(credential) ||
    (AUTH_FIELDS[game] === "token" &&
      (typeof credential !== "string" || !/^[\x21-\x7e]+$/u.test(credential)))
  ) {
    throw new TypeError("Invalid query auth.");
  }
}

function authRequiredError(game: GameId): QueryError {
  return Object.freeze({
    code: "AUTH_REQUIRED",
    message: `${GAME_REGISTRY[game].name} needs the server's credentials in auth.`,
  });
}

function queryPort(input: QueryInput<GameId>): number {
  if (input.queryPort !== undefined) {
    return input.queryPort;
  }
  const definition = GAME_REGISTRY[input.game];
  const gamePort = input.port ?? definition.defaultPort;
  if (gamePort === undefined) {
    throw new RangeError("The selected profile has no default port.");
  }
  return validatePort(conventionalQueryPort(definition, gamePort));
}

async function pinnedTarget(
  input: QueryInput<GameId>,
  scope: ExecutionScope,
  resolver: DnsResolver,
): Promise<PinnedTarget> {
  const targetInput = { host: input.host, port: queryPort(input) };
  return resolveTarget(targetInput, scope, resolver);
}

/** Named A2S games confirm the advertised App ID; the generic profile has none to compare. */
function expectedSteamApp(game: GameId): Pick<A2sProfileOptions, "expectedSteamGame"> {
  return GAME_REGISTRY[game].steamAppId === undefined ? {} : { expectedSteamGame: game };
}

/** Names the one registered game the server's App ID points to, when exactly one matches. */
function wrongGameError(error: A2sWrongGameError): QueryError {
  const matches = gamesForSteamApp(error.advertised);
  const actualGame = matches.length === 1 ? matches[0] : undefined;
  return {
    code: "WRONG_GAME",
    message:
      actualGame === undefined
        ? error.message
        : `The server advertises ${GAME_REGISTRY[actualGame].name}, not the requested game.`,
    source: "a2s-info",
    ...(actualGame === undefined ? {} : { actualGame }),
  };
}

function a2sProfileRunner<G extends GameId>(
  queryProfile: (options: A2sProfileOptions) => Promise<GameProfileResult<G>>,
): (options: ProfileRunOptions) => Promise<GameProfileResult<G>> {
  return async (options): Promise<GameProfileResult<G>> =>
    queryProfile({
      scope: options.scope,
      target: await pinnedTarget(options.input, options.scope, options.resolver),
      mode: options.mode,
      observer: options.observer,
      ...expectedSteamApp(options.input.game),
      ...(options.dependencies.a2s === undefined ? {} : { a2s: options.dependencies.a2s }),
    });
}

async function minecraftJavaProfileRunner(
  options: ProfileRunOptions,
): Promise<GameProfileResult<"minecraft-java">> {
  const input = options.input;
  return queryMinecraftJavaProfile({
    scope: options.scope,
    host: input.host,
    ...(input.port === undefined ? {} : { port: input.port }),
    ...(input.queryPort === undefined ? {} : { queryPort: input.queryPort }),
    mode: options.mode,
    observer: options.observer,
    resolver: options.resolver,
    ...(options.dependencies.random === undefined ? {} : { random: options.dependencies.random }),
    ...(options.dependencies.minecraftJava === undefined
      ? {}
      : { status: options.dependencies.minecraftJava }),
    ...(options.dependencies.minecraftQuery === undefined
      ? {}
      : { query: options.dependencies.minecraftQuery }),
  });
}

async function minecraftBedrockProfileRunner(
  options: ProfileRunOptions,
): Promise<GameProfileResult<"minecraft-bedrock">> {
  return queryMinecraftBedrockProfile({
    scope: options.scope,
    target: await pinnedTarget(options.input, options.scope, options.resolver),
    observer: options.observer,
    ...(options.dependencies.minecraftBedrock === undefined
      ? {}
      : { ping: options.dependencies.minecraftBedrock }),
    ...(options.dependencies.minecraftNetherNet === undefined
      ? {}
      : { nethernet: options.dependencies.minecraftNetherNet }),
    ...(options.dependencies.random === undefined ? {} : { random: options.dependencies.random }),
  });
}

async function fivemProfileRunner(options: ProfileRunOptions): Promise<GameProfileResult<"fivem">> {
  return queryFiveMProfile({
    scope: options.scope,
    target: await pinnedTarget(options.input, options.scope, options.resolver),
    mode: options.mode,
    observer: options.observer,
    ...(options.dependencies.fivem === undefined ? {} : { query: options.dependencies.fivem }),
  });
}

async function redmProfileRunner(options: ProfileRunOptions): Promise<GameProfileResult<"redm">> {
  return queryRedMProfile({
    scope: options.scope,
    target: await pinnedTarget(options.input, options.scope, options.resolver),
    mode: options.mode,
    observer: options.observer,
    ...(options.dependencies.redm === undefined ? {} : { query: options.dependencies.redm }),
  });
}

async function satisfactoryProfileRunner(
  options: ProfileRunOptions,
): Promise<GameProfileResult<"satisfactory">> {
  const auth = options.input.auth;
  return querySatisfactoryProfile({
    scope: options.scope,
    target: await pinnedTarget(options.input, options.scope, options.resolver),
    mode: options.mode,
    observer: options.observer,
    ...(auth !== undefined && "token" in auth ? { token: auth.token } : {}),
    ...(options.dependencies.satisfactory === undefined
      ? {}
      : { query: options.dependencies.satisfactory }),
    ...(options.dependencies.random === undefined ? {} : { random: options.dependencies.random }),
  });
}

async function vintageStoryProfileRunner(
  options: ProfileRunOptions,
): Promise<GameProfileResult<"vintage-story">> {
  return queryVintageStoryProfile({
    scope: options.scope,
    target: await pinnedTarget(options.input, options.scope, options.resolver),
    observer: options.observer,
    ...(options.dependencies.vintageStory === undefined
      ? {}
      : { query: options.dependencies.vintageStory }),
  });
}

async function ecoProfileRunner(options: ProfileRunOptions): Promise<GameProfileResult<"eco">> {
  return queryEcoProfile({
    scope: options.scope,
    target: await pinnedTarget(options.input, options.scope, options.resolver),
    observer: options.observer,
    ...(options.dependencies.eco === undefined ? {} : { query: options.dependencies.eco }),
  });
}

async function palworldProfileRunner(
  options: ProfileRunOptions,
): Promise<GameProfileResult<"palworld">> {
  const auth = options.input.auth;
  // The public layer fails a missing required credential and checks its key before any profile.
  if (auth === undefined || !("password" in auth)) {
    throw new TypeError("Palworld requires auth.");
  }
  return queryPalworldProfile({
    scope: options.scope,
    target: await pinnedTarget(options.input, options.scope, options.resolver),
    mode: options.mode,
    password: auth.password,
    observer: options.observer,
    ...(options.dependencies.palworld === undefined
      ? {}
      : { query: options.dependencies.palworld }),
  });
}

async function projectReclaimerProfileRunner(
  options: ProfileRunOptions,
): Promise<GameProfileResult<"project-reclaimer">> {
  return queryProjectReclaimerProfile({
    scope: options.scope,
    target: await pinnedTarget(options.input, options.scope, options.resolver),
    observer: options.observer,
    ...(options.dependencies.projectReclaimer === undefined
      ? {}
      : { query: options.dependencies.projectReclaimer }),
  });
}

function a2sProtocolError(error: A2sProtocolError): QueryError {
  const code =
    error.code === "RESPONSE_TOO_LARGE"
      ? "RESPONSE_TOO_LARGE"
      : error.code === "INVALID_INPUT"
        ? "INVALID_INPUT"
        : "MALFORMED_RESPONSE";
  const message =
    code === "RESPONSE_TOO_LARGE"
      ? "The A2S response exceeded its size limit."
      : code === "INVALID_INPUT"
        ? "The A2S query input is invalid."
        : "The A2S response was malformed.";
  return { code, message, source: "a2s-info" };
}

function minecraftJavaProtocolError(error: MinecraftJavaProtocolError): QueryError {
  const code = error.code;
  return {
    code,
    message:
      code === "RESPONSE_TOO_LARGE"
        ? "The Minecraft Java status response exceeded its size limit."
        : code === "INVALID_INPUT"
          ? "The Minecraft Java query input is invalid."
          : "The Minecraft Java status response was malformed.",
    source: "minecraft-slp",
  };
}

function minecraftBedrockProtocolError(
  error: MinecraftBedrockProtocolError,
  trace: SourceTrace,
): QueryError {
  return {
    code: error.code,
    message:
      error.code === "RESPONSE_TOO_LARGE"
        ? "The Minecraft Bedrock response exceeded its size limit."
        : error.code === "INVALID_INPUT"
          ? "The Minecraft Bedrock query input is invalid."
          : "The Minecraft Bedrock response was malformed.",
    source: trace.started.has("minecraft-bedrock-raknet")
      ? "minecraft-bedrock-raknet"
      : "minecraft-bedrock-nethernet",
  };
}

function udpErrorSource(trace: SourceTrace): QuerySourceName {
  if (trace.started.has("satisfactory-lightweight")) {
    return "satisfactory-lightweight";
  }
  if (trace.started.has("minecraft-bedrock-raknet")) {
    return "minecraft-bedrock-raknet";
  }
  return trace.started.has("minecraft-query") ? "minecraft-query" : "a2s-info";
}

function tcpErrorSource(trace: SourceTrace): QuerySourceName {
  return trace.started.has("vintage-story-query") ? "vintage-story-query" : "minecraft-slp";
}

function mapQueryError(error: Error, trace: SourceTrace): QueryError | undefined {
  if (error instanceof TargetResolutionError) {
    return { code: error.code, message: error.message };
  }
  if (error instanceof UdpTransportError) {
    return {
      code: error.code,
      message: error.message,
      source: udpErrorSource(trace),
    };
  }
  if (error instanceof TcpTransportError) {
    return { code: error.code, message: error.message, source: tcpErrorSource(trace) };
  }
  if (error instanceof HttpTransportError && trace.started.has("eco-frontpage")) {
    // Required HTTP sources attribute transport failures to the profile that started them.
    return { code: error.code, message: error.message, source: "eco-frontpage" };
  }
  if (error instanceof HttpTransportError && trace.started.has("minecraft-bedrock-nethernet")) {
    return { code: error.code, message: error.message, source: "minecraft-bedrock-nethernet" };
  }
  if (error instanceof HttpTransportError && trace.started.has("palworld-info")) {
    return { code: error.code, message: error.message, source: "palworld-info" };
  }
  if (error instanceof PalworldProtocolError) {
    return { code: error.code, message: error.message, source: "palworld-info" };
  }
  if (error instanceof EcoProtocolError) {
    return { code: error.code, message: error.message, source: "eco-frontpage" };
  }
  // Project Reclaimer status is the only QUIC source, so its transport failures are its own.
  if (error instanceof QuicTransportError || error instanceof ProjectReclaimerProtocolError) {
    return { code: error.code, message: error.message, source: "project-reclaimer-status" };
  }
  if (error instanceof A2sProtocolError) {
    return a2sProtocolError(error);
  }
  if (error instanceof A2sWrongGameError) {
    return wrongGameError(error);
  }
  if (error instanceof MinecraftJavaProtocolError) {
    return minecraftJavaProtocolError(error);
  }
  if (error instanceof MinecraftBedrockProtocolError) {
    return minecraftBedrockProtocolError(error, trace);
  }
  if (error instanceof VintageStoryProtocolError) {
    return {
      code: error.code,
      message: error.message,
      source: "vintage-story-query",
    };
  }
  if (error instanceof CfxProfileError) {
    return error.queryError;
  }
  if (error instanceof SatisfactoryProtocolError && error.code === "AUTH_FAILED") {
    return { code: error.code, message: error.message, source: "satisfactory-state" };
  }
  if (error instanceof SatisfactoryProtocolError) {
    return {
      code: error.code,
      message:
        error.code === "RESPONSE_TOO_LARGE"
          ? "The Satisfactory response exceeded its size limit."
          : error.code === "INVALID_INPUT"
            ? "The Satisfactory query input is invalid."
            : "The Satisfactory response was malformed.",
      source: "satisfactory-lightweight",
    };
  }
  if (error instanceof OutboundAttemptLimitError) {
    return {
      code: "CONNECTION_FAILED",
      message: "The query exceeded its outbound attempt limit.",
    };
  }
  return undefined;
}

function sourceStatus(error: QueryError): QuerySourceStatus {
  if (error.code === "TIMEOUT") {
    return "timeout";
  }
  if (error.code === "MALFORMED_RESPONSE" || error.code === "RESPONSE_TOO_LARGE") {
    return "malformed";
  }
  return "failed";
}

function traceSources(
  trace: SourceTrace,
  order: readonly QuerySourceName[],
  terminalError?: QueryError,
): readonly QuerySource[] {
  const sources: QuerySource[] = [];
  for (const source of order) {
    const completed = trace.completed.get(source);
    if (completed !== undefined) {
      sources.push(completed);
    } else if (trace.started.has(source)) {
      sources.push({
        source,
        status:
          terminalError?.code === "TIMEOUT"
            ? "timeout"
            : terminalError === undefined
              ? "failed"
              : sourceStatus(terminalError),
      });
    }
  }
  return sources;
}

function emit(trace: SourceTrace, event: QuerySourceEvent): void {
  if (trace.onSource === undefined || trace.settled) {
    return;
  }
  try {
    trace.onSource(event);
  } catch {
    // Caller progress code must not change, abort, or leak into the query result.
  }
}

/** Callers get a frozen copy, so their code can never rewrite the provenance a profile keeps. */
function emitCompleted(trace: SourceTrace, report: QuerySource): void {
  if (trace.onSource !== undefined && !trace.settled) {
    emit(trace, { type: "completed", report: Object.freeze({ ...report }) });
  }
}

function observer(trace: SourceTrace): A2sProfileObserver {
  return {
    onSourceStarted(source): void {
      trace.started.add(source);
      emit(trace, { type: "started", source });
    },
    onSourceCompleted(report): void {
      trace.completed.set(report.source, report);
      emitCompleted(trace, report);
    },
  };
}

/**
 * Completes, from the final result, every source a terminal error cut short, then stops all
 * further progress so callers see exactly the result's sources and nothing after it resolves.
 */
function settle<R extends QueryResult>(trace: SourceTrace, result: R): R {
  for (const report of result.sources) {
    if (!trace.completed.has(report.source)) {
      emitCompleted(trace, report);
    }
  }
  trace.settled = true;
  return result;
}

async function runProfileTask(
  registration: AnyProfileRegistration,
  input: QueryInput<GameId>,
  mode: QueryMode,
  scope: ExecutionScope,
  trace: SourceTrace,
  dependencies: QueryDependencies,
  resolver: DnsResolver,
): Promise<ProfileTaskResult> {
  try {
    return await registration.runner({
      input,
      scope,
      mode,
      observer: observer(trace),
      dependencies,
      resolver,
    });
  } catch (error) {
    if (!(error instanceof Error)) {
      throw error;
    }
    const mapped = mapQueryError(error, trace);
    if (mapped === undefined) {
      throw error;
    }
    return { ok: false, error: mapped };
  }
}

/**
 * `query()` is reachable from untyped JavaScript, so its declared input type is not a runtime
 * guarantee. Widening here lets the checks below reject non-objects and unregistered identifiers,
 * including inherited keys such as `"__proto__"`, before any registry lookup.
 */
type UntypedQueryInput = QueryInput | null | undefined;

function inputGameId(input: UntypedQueryInput): GameInputId | undefined {
  if (typeof input !== "object" || input === null) {
    return undefined;
  }
  const game: string | number | boolean | object | null | undefined = input.game;
  return typeof game === "string" && isGameInputId(game) ? game : undefined;
}

/** Echoes an unregistered `game` value so JavaScript callers can see what was rejected. */
function unregisteredGame(input: UntypedQueryInput): GameId {
  // The failure envelope is typed by registered IDs; this is the one place it carries the caller's
  // own value instead, and it only happens for input that already violates the public type.
  return (typeof input === "object" && input !== null ? input.game : undefined) as GameId;
}

/** Internal dependency-injected form of {@link query}; not exported from the package root. */
export async function queryWithDependencies(
  input: QueryInput,
  dependencies: QueryDependencies,
): Promise<QueryResult> {
  const startedAt = dependencies.now();
  const game = inputGameId(input);
  if (game === undefined) {
    return failure(unregisteredGame(input), INPUT_ERROR, duration(startedAt, dependencies));
  }
  const normalizedInput: QueryInput<GameId> = { ...input, game: canonicalGameId(game) };
  const registration = PROFILE_RUNNERS[normalizedInput.game];

  let timeoutMs: number;
  let mode: QueryMode;
  try {
    timeoutMs = normalizeTimeout(normalizedInput.timeoutMs);
    mode = normalizeMode(normalizedInput.mode);
    validateInput(normalizedInput);
  } catch {
    return failure(normalizedInput.game, INPUT_ERROR, duration(startedAt, dependencies));
  }
  if (
    GAME_REGISTRY[normalizedInput.game].auth === "required" &&
    normalizedInput.auth === undefined
  ) {
    return failure(
      normalizedInput.game,
      authRequiredError(normalizedInput.game),
      duration(startedAt, dependencies),
    );
  }

  const trace: SourceTrace = {
    started: new Set(),
    completed: new Map(),
    onSource: normalizedInput.onSource,
    settled: false,
  };
  const resolver = dependencies.resolver ?? createNodeDnsResolver();
  const execution = await executeWithDeadline(
    {
      timeoutMs,
      ...(normalizedInput.signal === undefined ? {} : { signal: normalizedInput.signal }),
    },
    (scope) =>
      runProfileTask(registration, normalizedInput, mode, scope, trace, dependencies, resolver),
  );
  const durationMs = duration(startedAt, dependencies);
  if (!execution.ok) {
    return settle(
      trace,
      failure(
        normalizedInput.game,
        execution.error,
        durationMs,
        traceSources(trace, registration.sources, execution.error),
      ),
    );
  }
  if (!execution.value.ok) {
    return settle(
      trace,
      failure(
        normalizedInput.game,
        execution.value.error,
        durationMs,
        traceSources(trace, registration.sources, execution.value.error),
      ),
    );
  }
  return settle(trace, execution.value.complete(durationMs));
}

/**
 * Queries one game server through its typed QueryHost profile.
 *
 * Query failures resolve as a {@link QueryFailure} with a stable error code. Input that
 * bypasses the declared type from JavaScript, such as an unregistered `game`, resolves with
 * `INVALID_INPUT` and echoes the supplied `game` value unchanged.
 */
export function query<G extends GameInputId>(
  input: QueryInput<G>,
): Promise<QueryResult<CanonicalGameId<G>>> {
  return queryWithDependencies(input, DEFAULT_DEPENDENCIES) as Promise<
    QueryResult<CanonicalGameId<G>>
  >;
}

/**
 * Queries many game servers with bounded concurrency, yielding each result as it settles.
 *
 * Entries arrive in completion order; `index` gives each input's position. Every input yields
 * exactly one entry, and a failed target is a {@link QueryFailure} entry rather than a rejected
 * batch. After `options.signal` aborts, inputs that never started yield `ABORTED` entries without
 * any network work. Inputs are read lazily, and no query starts until iteration begins.
 * Stopping iteration early cancels the queries still in flight, waits for their cleanup, and
 * yields nothing for inputs not yet read.
 *
 * @throws TypeError or RangeError, synchronously, when `inputs` is not iterable or `options` is
 * invalid. Invalid individual inputs resolve as `INVALID_INPUT` entries instead.
 *
 * @example
 * ```ts
 * for await (const { input, result } of queryMany(servers, { concurrency: 4 })) {
 *   console.log(input.host, result.ok ? result.server.players : result.error.code);
 * }
 * ```
 */
export function queryMany<G extends GameInputId>(
  inputs: Iterable<QueryInput<G>>,
  options?: QueryManyOptions,
): AsyncGenerator<QueryManyEntry<G>, void, undefined> {
  return queryManyWith(inputs, options, query);
}
