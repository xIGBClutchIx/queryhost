/** Shared A2S profile execution without game-specific rule interpretation. */

import type { ExecutionScope } from "../runtime/execution.js";
import { raceAttempts } from "../runtime/attempt-race.js";
import type {
  QueryMode,
  QuerySource,
  QuerySourceName,
  QuerySourceStatus,
  QueryWarning,
  ServerInfo,
} from "../contracts/shared.js";
import type { PinnedAddress, PinnedTarget } from "../network/target.js";
import { UdpTransportError } from "../transports/udp.js";
import { queryA2sInfo, type A2sInfoQueryResult } from "../protocols/a2s/info.js";
import type { A2sExchangeDependencies } from "../protocols/a2s/network.js";
import {
  queryA2sOptionalSources,
  type A2sOptionalSourcePolicy,
  type A2sRulesQuery,
  type A2sOptionalSourcesResult,
} from "../protocols/a2s/optional.js";
import { advertisedSteamApp, steamAppMatches, type AdvertisedSteamApp } from "./steam-app.js";

const INFO_OPERATION_TIMEOUT_MS = 2_000;
const OPTIONAL_OPERATION_TIMEOUT_MS = 1_500;

/** Internal source lifecycle observer used to preserve whole-query provenance. */
export interface A2sProfileObserver {
  readonly onSourceStarted: (source: QuerySourceName) => void;
  readonly onSourceCompleted: (report: QuerySource) => void;
}

/** Inputs shared by game profiles that use required Info and optional Player and Rules. */
export interface A2sProfileOptions {
  readonly scope: ExecutionScope;
  readonly target: PinnedTarget;
  readonly mode: QueryMode;
  readonly observer: A2sProfileObserver;
  readonly a2s?: A2sExchangeDependencies;
  /** Profile-owned capability policy; omitted profiles query Player in full mode. */
  readonly playerPolicy?: A2sOptionalSourcePolicy;
  /** Profile-owned capability policy; omitted profiles query Rules in full mode. */
  readonly rulesPolicy?: A2sOptionalSourcePolicy;
  /** Profile-owned decoder for a protocol-compatible Rules extension. */
  readonly queryRules?: A2sRulesQuery;
  /**
   * Registry App ID of the requested game. When set, an Info reply that advertises a different
   * App ID ends the query before Player and Rules spend any of its budget.
   */
  readonly expectedSteamAppId?: number;
}

/** The server answered A2S Info for a different Steam game than the one requested. */
export class A2sWrongGameError extends Error {
  readonly advertised: AdvertisedSteamApp;

  constructor(advertised: AdvertisedSteamApp) {
    super("The server advertises a different Steam game than the one requested.");
    this.name = "A2sWrongGameError";
    this.advertised = advertised;
  }
}

function assertExpectedGame(
  info: A2sInfoQueryResult,
  expectedSteamAppId: number | undefined,
): void {
  // GoldSrc replies carry no App ID, and a missing value never turns into a failure.
  if (expectedSteamAppId === undefined || info.info.format !== "source") {
    return;
  }
  const advertised = advertisedSteamApp(info.info.appId, info.info.gameId);
  // App ID 0 is what builds outside Steam send; it says nothing about the game.
  if (advertised.appId !== 0 && !steamAppMatches(expectedSteamAppId, advertised)) {
    throw new A2sWrongGameError(advertised);
  }
}

/** Protocol facts collected before one game profile interprets them. */
export interface A2sProfileResult {
  readonly info: A2sInfoQueryResult;
  readonly optional: A2sOptionalSourcesResult;
  readonly sources: readonly [QuerySource, QuerySource, QuerySource];
}

interface InfoSuccess {
  readonly result: A2sInfoQueryResult;
  readonly address: PinnedAddress;
  readonly report: QuerySource;
}

function rootTermination(scope: ExecutionScope): UdpTransportError {
  return new UdpTransportError(scope.getError()?.code === "TIMEOUT" ? "TIMEOUT" : "ABORTED");
}

async function queryRequiredInfo(options: A2sProfileOptions): Promise<InfoSuccess> {
  options.observer.onSourceStarted("a2s-info");

  const { candidate: address, value: result } = await raceAttempts(
    {
      scope: options.scope,
      candidates: options.target.addresses,
      operationTimeoutMs: INFO_OPERATION_TIMEOUT_MS,
      source: "a2s-info",
      terminated: () => rootTermination(options.scope),
      empty: () => new Error("The pinned A2S target has no addresses."),
    },
    (address, operation) =>
      queryA2sInfo({ scope: operation, target: options.target, address }, options.a2s),
  );
  const report: QuerySource = {
    source: "a2s-info",
    status: "ok",
    rttMs: result.rttMs,
  };
  options.observer.onSourceCompleted(report);
  return { result, address, report };
}

function isOptionalFailure(status: QuerySourceStatus): boolean {
  return (
    status === "timeout" || status === "blocked" || status === "malformed" || status === "failed"
  );
}

function sourceWarning(gameName: string, source: QuerySource): QueryWarning | undefined {
  if (source.status === "timeout") {
    return {
      code: "SOURCE_TIMEOUT",
      message: `An optional ${gameName} query source timed out.`,
      source: source.source,
    };
  }
  if (source.status === "blocked") {
    return {
      code: "SOURCE_BLOCKED",
      message: `An optional ${gameName} query source was blocked.`,
      source: source.source,
    };
  }
  if (source.status === "malformed") {
    return {
      code: "SOURCE_MALFORMED",
      message: `An optional ${gameName} query source returned malformed data.`,
      source: source.source,
    };
  }
  if (source.status === "failed") {
    return {
      code: "SOURCE_FAILED",
      message: `An optional ${gameName} query source failed.`,
      source: source.source,
    };
  }
  return undefined;
}

/** Builds the common server fields that are direct A2S Info facts. */
export function a2sServerInfo(result: A2sInfoQueryResult): ServerInfo {
  const info = result.info;
  return Object.freeze({
    name: info.name,
    map: info.map,
    ...(info.format === "source" ? { version: info.version } : {}),
    password: info.password,
    players: Object.freeze({ online: info.players, max: info.maxPlayers }),
    queryRttMs: result.rttMs,
  });
}

/** Builds stable partial-result warnings without interpreting game-owned rule keys. */
export function a2sProfileWarnings(
  gameName: string,
  optionalSources: readonly [QuerySource, QuerySource],
): readonly QueryWarning[] {
  const failed = optionalSources.filter((source) => isOptionalFailure(source.status));
  if (failed.length === 0) {
    return Object.freeze([]);
  }

  const result: QueryWarning[] = [
    {
      code: "PARTIAL_RESULT",
      message: `One or more optional ${gameName} query sources did not complete successfully.`,
    },
  ];
  for (const source of failed) {
    if (source.source === "a2s-player") {
      result.push({
        code: "PLAYER_LIST_UNAVAILABLE",
        message: `The ${gameName} player list is unavailable.`,
        source: source.source,
      });
    }
    const warning = sourceWarning(gameName, source);
    if (warning !== undefined) {
      result.push(warning);
    }
  }
  return Object.freeze(result.map((warning) => Object.freeze(warning)));
}

/** Queries required Info and optional Player and Rules against one pinned server instance. */
export async function queryA2sProfile(options: A2sProfileOptions): Promise<A2sProfileResult> {
  const info = await queryRequiredInfo(options);
  assertExpectedGame(info.result, options.expectedSteamAppId);
  const queryOptional = options.mode === "full";
  const optional = await queryA2sOptionalSources(
    {
      scope: options.scope,
      target: options.target,
      address: info.address,
      operationTimeoutMs: OPTIONAL_OPERATION_TIMEOUT_MS,
      player: queryOptional ? (options.playerPolicy ?? "query") : "not-requested",
      rules: queryOptional ? (options.rulesPolicy ?? "query") : "not-requested",
      ...(options.queryRules === undefined ? {} : { queryRules: options.queryRules }),
      onSourceStarted: options.observer.onSourceStarted,
      onSourceCompleted: options.observer.onSourceCompleted,
    },
    options.a2s,
  );
  const sources: readonly [QuerySource, QuerySource, QuerySource] = Object.freeze([
    Object.freeze(info.report),
    Object.freeze(optional.sources[0]),
    Object.freeze(optional.sources[1]),
  ]);
  return Object.freeze({
    info: info.result,
    optional,
    sources,
  });
}
