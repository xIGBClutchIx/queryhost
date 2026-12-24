/** Exhaustive public game metadata shared by every QueryHost consumer. */

import type {
  CanonicalGameId,
  GameAlias,
  GameAliasMap,
  GameId,
  GameInputId,
  GameProtocolMap,
} from "./query.js";

// Each vocabulary union below is derived from its frozen tuple, so the runtime list and the type
// cannot drift. The explicit tuple annotations are required by `isolatedDeclarations`, and the
// compiler rejects any value that differs from them in membership or order.

/** Every {@link SupportLevel}, in declaration order. */
export const SUPPORT_LEVELS: readonly ["supported", "conditional", "unsupported"] = Object.freeze([
  "supported",
  "conditional",
  "unsupported",
] as const);

/**
 * Whether a profile can return a capability's data:
 *
 * - `supported`: returned whenever the profile's required source answers.
 * - `conditional`: returned only when server configuration, server build, or an optional source
 *   allows it; otherwise the field is omitted.
 * - `unsupported`: never returned by this profile.
 */
export type SupportLevel = (typeof SUPPORT_LEVELS)[number];

/** Every {@link GameCapability}, in declaration order. */
export const GAME_CAPABILITIES: readonly [
  "summary",
  "players",
  "rules",
  "mods",
  "plugins",
  "resources",
  "srv",
] = Object.freeze(["summary", "players", "rules", "mods", "plugins", "resources", "srv"] as const);

/**
 * Features exposed through normalized or game-specific query results:
 *
 * - `summary`: normalized server facts under `server`.
 * - `players`: a player list (names, possibly empty strings when the server hides them) under
 *   `data.players`. Aggregate counts in `server.players` are part of `summary`, not this
 *   capability, so a game can report counts while `players` is `unsupported`.
 * - `rules`: server-reported rule or setting key-value pairs, such as A2S Rules in
 *   `rawData.rules` or Cfx server variables in `data.variables`.
 * - `mods`: server mod or Workshop metadata in a game-specific `data` field.
 * - `plugins`: a list of server plugins in `data.plugins`.
 * - `resources`: a list of server resources in `data.resources`.
 * - `srv`: DNS SRV discovery of the query destination, reported in `data.srv`.
 */
export type GameCapability = (typeof GAME_CAPABILITIES)[number];

/** Every {@link GameProtocol}, in declaration order. */
export const GAME_PROTOCOLS: readonly [
  "a2s",
  "a2s-unreal",
  "minecraft-java",
  "minecraft-bedrock",
  "cfx",
  "satisfactory",
  "vintage-story",
  "eco",
  "project-reclaimer",
  "palworld",
] = Object.freeze([
  "a2s",
  "a2s-unreal",
  "minecraft-java",
  "minecraft-bedrock",
  "cfx",
  "satisfactory",
  "vintage-story",
  "eco",
  "project-reclaimer",
  "palworld",
] as const);

/**
 * Protocol family of a game profile. `a2s-unreal` marks A2S profiles that also decode Unreal Engine
 * session values, such as the build ID and session flags, from keywords and Rules.
 */
export type GameProtocol = (typeof GAME_PROTOCOLS)[number];

/** Static metadata for one supported game profile. */
export interface GameDefinition<G extends GameId = GameId> {
  readonly id: G;
  readonly name: string;
  /**
   * Protocol the profile queries. A game with no game-specific interpretation is queried through
   * its protocol's shared profile, so an A2S game can be added with only its definition.
   */
  readonly protocol: GameProtocolMap[G];
  /** Default game or service port; omitted when the profile cannot infer one. */
  readonly defaultPort?: number;
  /**
   * Conventional query port corresponding to `defaultPort` when the protocol uses a separate
   * destination. Custom game ports preserve the offset unless `queryPortStrategy` is `fixed`.
   */
  readonly defaultQueryPort?: number;
  /** Whether a custom game port shifts the conventional query port or leaves it fixed. */
  readonly queryPortStrategy?: "offset" | "fixed";
  /**
   * Steam App ID a server of this game advertises in A2S Info, which lets `detect()` tell games
   * apart that share a protocol and port. Omitted for games that are not identified on Steam.
   */
  readonly steamAppId?: number;
  /**
   * Other App IDs this game's servers are seen advertising, such as a public test branch. A named
   * query accepts them as the same game; `detect()` maps them to this game too.
   */
  readonly alternateSteamAppIds?: readonly number[];
  /**
   * Whether the game's status interface takes credentials through the query input's `auth`:
   * `required` when it answers nothing without them, `optional` when they add sources. Omitted for
   * games queried without credentials. `detect()` never probes a game that requires them.
   */
  readonly auth?: "required" | "optional";
  readonly capabilities: Readonly<Record<GameCapability, SupportLevel>>;
}

/** Exhaustive registry shape: every {@link GameId} must have exactly one definition. */
export type GameRegistry = {
  readonly [G in GameId]: GameDefinition<G>;
};

/** Stable presentation order for supported games. */
export const GAME_IDS: readonly [
  "a2s",
  "dont-starve-together",
  "rust",
  "palworld",
  "project-zomboid",
  "7-days-to-die",
  "dayz",
  "valheim",
  "minecraft-java",
  "minecraft-bedrock",
  "fivem",
  "redm",
  "satisfactory",
  "vintage-story",
  "counter-strike-2",
  "counter-strike-source",
  "team-fortress-2",
  "left-4-dead",
  "left-4-dead-2",
  "garrys-mod",
  "ark-survival-evolved",
  "conan-exiles",
  "killing-floor-2",
  "day-of-dragons",
  "soulmask",
  "sons-of-the-forest",
  "icarus",
  "abiotic-factor",
  "arma-3",
  "american-truck-simulator",
  "euro-truck-simulator-2",
  "the-forest",
  "unturned",
  "enshrouded",
  "insurgency-sandstorm",
  "arma-reforger",
  "starbound",
  "space-engineers",
  "humanitz",
  "v-rising",
  "eco",
  "vein",
  "avorion",
  "project-reclaimer",
  "hell-let-loose",
  "mordhau",
  "insurgency",
  "day-of-infamy",
] = Object.freeze([
  "a2s",
  "dont-starve-together",
  "rust",
  "palworld",
  "project-zomboid",
  "7-days-to-die",
  "dayz",
  "valheim",
  "minecraft-java",
  "minecraft-bedrock",
  "fivem",
  "redm",
  "satisfactory",
  "vintage-story",
  "counter-strike-2",
  "counter-strike-source",
  "team-fortress-2",
  "left-4-dead",
  "left-4-dead-2",
  "garrys-mod",
  "ark-survival-evolved",
  "conan-exiles",
  "killing-floor-2",
  "day-of-dragons",
  "soulmask",
  "sons-of-the-forest",
  "icarus",
  "abiotic-factor",
  "arma-3",
  "american-truck-simulator",
  "euro-truck-simulator-2",
  "the-forest",
  "unturned",
  "enshrouded",
  "insurgency-sandstorm",
  "arma-reforger",
  "starbound",
  "space-engineers",
  "humanitz",
  "v-rising",
  "eco",
  "vein",
  "avorion",
  "project-reclaimer",
  "hell-let-loose",
  "mordhau",
  "insurgency",
  "day-of-infamy",
] as const);

/** Accepted aliases keyed by their alternate spelling. Values always remain canonical IDs. */
export const GAME_ALIASES: GameAliasMap = Object.freeze({
  dst: "dont-starve-together",
  dontstarvetogether: "dont-starve-together",
  zomboid: "project-zomboid",
  pz: "project-zomboid",
  projectzomboid: "project-zomboid",
  "seven-days-to-die": "7-days-to-die",
  "7days-to-die": "7-days-to-die",
  "7d2d": "7-days-to-die",
  "7dtd": "7-days-to-die",
  minecraft: "minecraft-java",
  mc: "minecraft-java",
  java: "minecraft-java",
  "minecraft-java-edition": "minecraft-java",
  bedrock: "minecraft-bedrock",
  mcbe: "minecraft-bedrock",
  "mc-bedrock": "minecraft-bedrock",
  "minecraft-bedrock-edition": "minecraft-bedrock",
  "five-m": "fivem",
  "red-m": "redm",
  rdr3: "redm",
  vintagestory: "vintage-story",
  vs: "vintage-story",
  cs2: "counter-strike-2",
  counterstrike2: "counter-strike-2",
  css: "counter-strike-source",
  "cs-source": "counter-strike-source",
  counterstrikesource: "counter-strike-source",
  tf2: "team-fortress-2",
  teamfortress2: "team-fortress-2",
  l4d: "left-4-dead",
  left4dead: "left-4-dead",
  l4d2: "left-4-dead-2",
  left4dead2: "left-4-dead-2",
  gmod: "garrys-mod",
  garrysmod: "garrys-mod",
  ark: "ark-survival-evolved",
  arkse: "ark-survival-evolved",
  ase: "ark-survival-evolved",
  conan: "conan-exiles",
  conanexiles: "conan-exiles",
  kf2: "killing-floor-2",
  killingfloor2: "killing-floor-2",
  dayofdragons: "day-of-dragons",
  sotf: "sons-of-the-forest",
  sonsoftheforest: "sons-of-the-forest",
  abioticfactor: "abiotic-factor",
  arma3: "arma-3",
  a3: "arma-3",
  ats: "american-truck-simulator",
  americantrucksimulator: "american-truck-simulator",
  ets2: "euro-truck-simulator-2",
  eurotrucksimulator2: "euro-truck-simulator-2",
  theforest: "the-forest",
  sandstorm: "insurgency-sandstorm",
  insurgencysandstorm: "insurgency-sandstorm",
  armareforger: "arma-reforger",
  reforger: "arma-reforger",
  spaceengineers: "space-engineers",
  vrising: "v-rising",
  reclaimer: "project-reclaimer",
  hll: "hell-let-loose",
  hellletloose: "hell-let-loose",
  insurgency2014: "insurgency",
  doi: "day-of-infamy",
  dayofinfamy: "day-of-infamy",
});

/** Steam A2S games whose Player and Rules answers depend on server configuration or build. */
const STEAM_A2S_CAPABILITIES: GameDefinition["capabilities"] = Object.freeze({
  summary: "supported",
  players: "conditional",
  rules: "conditional",
  mods: "unsupported",
  plugins: "unsupported",
  resources: "unsupported",
  srv: "unsupported",
});

// Consumers share one registry object, so every level is frozen: a caller that mutates a definition
// or its capabilities would otherwise change query dispatch, detection, and port derivation for the
// whole process.
function freezeRegistry(registry: GameRegistry): GameRegistry {
  for (const definition of Object.values(registry)) {
    Object.freeze(definition.capabilities);
    Object.freeze(definition);
  }
  return Object.freeze(registry);
}

/**
 * Single source of truth consumed by the library, the hosted API, and the website. Every
 * definition and its capability map is frozen.
 */
export const GAME_REGISTRY: GameRegistry = freezeRegistry({
  a2s: {
    id: "a2s",
    name: "Generic A2S",
    protocol: "a2s",
    capabilities: {
      summary: "supported",
      players: "conditional",
      rules: "conditional",
      mods: "unsupported",
      plugins: "unsupported",
      resources: "unsupported",
      srv: "unsupported",
    },
  },
  "dont-starve-together": {
    id: "dont-starve-together",
    name: "Don't Starve Together",
    protocol: "a2s",
    steamAppId: 322_330,
    defaultPort: 10_999,
    defaultQueryPort: 27_016,
    queryPortStrategy: "fixed",
    capabilities: {
      summary: "supported",
      players: "conditional",
      rules: "conditional",
      mods: "unsupported",
      plugins: "unsupported",
      resources: "unsupported",
      srv: "unsupported",
    },
  },
  rust: {
    id: "rust",
    name: "Rust",
    protocol: "a2s",
    steamAppId: 252_490,
    defaultPort: 28015,
    defaultQueryPort: 28017,
    capabilities: {
      summary: "supported",
      players: "conditional",
      rules: "conditional",
      mods: "unsupported",
      plugins: "unsupported",
      resources: "unsupported",
      srv: "unsupported",
    },
  },
  palworld: {
    id: "palworld",
    name: "Palworld",
    protocol: "palworld",
    // The REST API listens on its own RESTAPIPort, so a custom game port does not move it.
    defaultPort: 8211,
    defaultQueryPort: 8212,
    queryPortStrategy: "fixed",
    auth: "required",
    capabilities: {
      summary: "supported",
      players: "conditional",
      rules: "unsupported",
      mods: "unsupported",
      plugins: "unsupported",
      resources: "unsupported",
      srv: "unsupported",
    },
  },
  "project-zomboid": {
    id: "project-zomboid",
    name: "Project Zomboid",
    protocol: "a2s",
    steamAppId: 108_600,
    defaultPort: 16261,
    capabilities: {
      summary: "supported",
      players: "conditional",
      rules: "conditional",
      mods: "conditional",
      plugins: "unsupported",
      resources: "unsupported",
      srv: "unsupported",
    },
  },
  "7-days-to-die": {
    id: "7-days-to-die",
    name: "7 Days to Die",
    protocol: "a2s",
    steamAppId: 251_570,
    defaultPort: 26900,
    capabilities: {
      summary: "supported",
      players: "conditional",
      rules: "conditional",
      mods: "unsupported",
      plugins: "unsupported",
      resources: "unsupported",
      srv: "unsupported",
    },
  },
  dayz: {
    id: "dayz",
    name: "DayZ",
    protocol: "a2s",
    steamAppId: 221_100,
    // DayZ Experimental servers advertise the experimental branch's App ID.
    alternateSteamAppIds: Object.freeze([1_024_020]),
    defaultPort: 2302,
    defaultQueryPort: 2305,
    capabilities: {
      summary: "supported",
      players: "unsupported",
      rules: "conditional",
      mods: "conditional",
      plugins: "unsupported",
      resources: "unsupported",
      srv: "unsupported",
    },
  },
  valheim: {
    id: "valheim",
    name: "Valheim",
    protocol: "a2s",
    steamAppId: 892_970,
    defaultPort: 2456,
    defaultQueryPort: 2457,
    capabilities: {
      summary: "supported",
      players: "conditional",
      rules: "unsupported",
      mods: "unsupported",
      plugins: "unsupported",
      resources: "unsupported",
      srv: "unsupported",
    },
  },
  "minecraft-java": {
    id: "minecraft-java",
    name: "Minecraft: Java Edition",
    protocol: "minecraft-java",
    defaultPort: 25565,
    capabilities: {
      summary: "supported",
      // Names come only from optional UDP Query, which servers commonly leave disabled.
      players: "conditional",
      rules: "unsupported",
      mods: "unsupported",
      plugins: "conditional",
      resources: "unsupported",
      srv: "conditional",
    },
  },
  "minecraft-bedrock": {
    id: "minecraft-bedrock",
    name: "Minecraft: Bedrock Edition",
    protocol: "minecraft-bedrock",
    defaultPort: 19132,
    capabilities: {
      summary: "supported",
      // NetherNet status and RakNet pongs carry counts but never names.
      players: "unsupported",
      rules: "unsupported",
      mods: "unsupported",
      plugins: "unsupported",
      resources: "unsupported",
      srv: "unsupported",
    },
  },
  fivem: {
    id: "fivem",
    name: "FiveM",
    protocol: "cfx",
    defaultPort: 30120,
    capabilities: {
      summary: "supported",
      players: "conditional",
      rules: "conditional",
      mods: "unsupported",
      plugins: "unsupported",
      resources: "conditional",
      srv: "unsupported",
    },
  },
  redm: {
    id: "redm",
    name: "RedM",
    protocol: "cfx",
    defaultPort: 30120,
    capabilities: {
      summary: "supported",
      players: "conditional",
      rules: "conditional",
      mods: "unsupported",
      plugins: "unsupported",
      resources: "conditional",
      srv: "unsupported",
    },
  },
  satisfactory: {
    id: "satisfactory",
    name: "Satisfactory",
    protocol: "satisfactory",
    defaultPort: 7777,
    auth: "optional",
    capabilities: {
      summary: "supported",
      players: "unsupported",
      rules: "unsupported",
      mods: "unsupported",
      plugins: "unsupported",
      resources: "unsupported",
      srv: "unsupported",
    },
  },
  "vintage-story": {
    id: "vintage-story",
    name: "Vintage Story",
    protocol: "vintage-story",
    defaultPort: 42420,
    capabilities: {
      summary: "supported",
      // The query answer carries counts but never names.
      players: "unsupported",
      rules: "unsupported",
      mods: "unsupported",
      plugins: "unsupported",
      resources: "unsupported",
      srv: "unsupported",
    },
  },
  "counter-strike-2": {
    id: "counter-strike-2",
    name: "Counter-Strike 2",
    protocol: "a2s",
    steamAppId: 730,
    // Servers still running the CS:GO legacy build advertise its App ID; CS2 servers send 730.
    alternateSteamAppIds: Object.freeze([4_465_480]),
    defaultPort: 27015,
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "counter-strike-source": {
    id: "counter-strike-source",
    name: "Counter-Strike: Source",
    protocol: "a2s",
    steamAppId: 240,
    defaultPort: 27015,
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "team-fortress-2": {
    id: "team-fortress-2",
    name: "Team Fortress 2",
    protocol: "a2s",
    steamAppId: 440,
    defaultPort: 27015,
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "left-4-dead": {
    id: "left-4-dead",
    name: "Left 4 Dead",
    protocol: "a2s",
    steamAppId: 500,
    defaultPort: 27015,
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "left-4-dead-2": {
    id: "left-4-dead-2",
    name: "Left 4 Dead 2",
    protocol: "a2s",
    steamAppId: 550,
    defaultPort: 27015,
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "garrys-mod": {
    id: "garrys-mod",
    name: "Garry's Mod",
    protocol: "a2s",
    steamAppId: 4000,
    defaultPort: 27015,
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "ark-survival-evolved": {
    id: "ark-survival-evolved",
    name: "ARK: Survival Evolved",
    protocol: "a2s-unreal",
    steamAppId: 346_110,
    defaultPort: 7777,
    defaultQueryPort: 27_015,
    queryPortStrategy: "fixed",
    capabilities: Object.freeze({ ...STEAM_A2S_CAPABILITIES, mods: "conditional" }),
  },
  "conan-exiles": {
    id: "conan-exiles",
    name: "Conan Exiles",
    protocol: "a2s-unreal",
    steamAppId: 440_900,
    defaultPort: 7777,
    defaultQueryPort: 27_015,
    queryPortStrategy: "fixed",
    capabilities: {
      summary: "supported",
      players: "unsupported",
      rules: "conditional",
      mods: "unsupported",
      plugins: "unsupported",
      resources: "unsupported",
      srv: "unsupported",
    },
  },
  "killing-floor-2": {
    id: "killing-floor-2",
    name: "Killing Floor 2",
    protocol: "a2s",
    steamAppId: 232_090,
    defaultPort: 7777,
    defaultQueryPort: 27_015,
    queryPortStrategy: "fixed",
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "day-of-dragons": {
    id: "day-of-dragons",
    name: "Day of Dragons",
    protocol: "a2s-unreal",
    steamAppId: 1_088_090,
    defaultPort: 7777,
    defaultQueryPort: 27_015,
    queryPortStrategy: "fixed",
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  soulmask: {
    id: "soulmask",
    name: "Soulmask",
    protocol: "a2s-unreal",
    steamAppId: 2_646_460,
    defaultPort: 8777,
    defaultQueryPort: 27_015,
    queryPortStrategy: "fixed",
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "sons-of-the-forest": {
    id: "sons-of-the-forest",
    name: "Sons of the Forest",
    protocol: "a2s",
    steamAppId: 1_326_470,
    defaultPort: 8766,
    defaultQueryPort: 27_016,
    queryPortStrategy: "fixed",
    // The server answers the Rules challenge but never sends Rules.
    capabilities: Object.freeze({ ...STEAM_A2S_CAPABILITIES, rules: "unsupported" }),
  },
  icarus: {
    id: "icarus",
    name: "Icarus",
    protocol: "a2s-unreal",
    steamAppId: 1_149_460,
    defaultPort: 17_777,
    defaultQueryPort: 27_015,
    queryPortStrategy: "fixed",
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "abiotic-factor": {
    id: "abiotic-factor",
    name: "Abiotic Factor",
    protocol: "a2s-unreal",
    steamAppId: 427_410,
    defaultPort: 7777,
    defaultQueryPort: 27_015,
    queryPortStrategy: "fixed",
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "arma-3": {
    id: "arma-3",
    name: "Arma 3",
    protocol: "a2s",
    steamAppId: 107_410,
    defaultPort: 2302,
    defaultQueryPort: 2303,
    capabilities: {
      summary: "supported",
      players: "conditional",
      rules: "conditional",
      mods: "conditional",
      plugins: "unsupported",
      resources: "unsupported",
      srv: "unsupported",
    },
  },
  "american-truck-simulator": {
    id: "american-truck-simulator",
    name: "American Truck Simulator",
    protocol: "a2s",
    steamAppId: 270_880,
    defaultPort: 27_015,
    defaultQueryPort: 27_016,
    queryPortStrategy: "fixed",
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "euro-truck-simulator-2": {
    id: "euro-truck-simulator-2",
    name: "Euro Truck Simulator 2",
    protocol: "a2s",
    steamAppId: 227_300,
    defaultPort: 27_015,
    defaultQueryPort: 27_016,
    queryPortStrategy: "fixed",
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "the-forest": {
    id: "the-forest",
    name: "The Forest",
    protocol: "a2s",
    steamAppId: 242_760,
    defaultPort: 27_015,
    defaultQueryPort: 27_016,
    queryPortStrategy: "fixed",
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  unturned: {
    id: "unturned",
    name: "Unturned",
    protocol: "a2s",
    steamAppId: 304_930,
    defaultPort: 27_015,
    capabilities: Object.freeze({
      ...STEAM_A2S_CAPABILITIES,
      mods: "conditional",
      plugins: "conditional",
    }),
  },
  enshrouded: {
    id: "enshrouded",
    name: "Enshrouded",
    protocol: "a2s",
    steamAppId: 1_203_620,
    defaultPort: 15_637,
    // The server answers the Rules challenge but never sends Rules.
    capabilities: Object.freeze({ ...STEAM_A2S_CAPABILITIES, rules: "unsupported" }),
  },
  "insurgency-sandstorm": {
    id: "insurgency-sandstorm",
    name: "Insurgency: Sandstorm",
    protocol: "a2s-unreal",
    steamAppId: 581_320,
    defaultPort: 27_102,
    defaultQueryPort: 27_131,
    queryPortStrategy: "fixed",
    capabilities: Object.freeze({ ...STEAM_A2S_CAPABILITIES, mods: "conditional" }),
  },
  "arma-reforger": {
    id: "arma-reforger",
    name: "Arma Reforger",
    protocol: "a2s",
    steamAppId: 1_874_880,
    defaultPort: 2001,
    defaultQueryPort: 17_777,
    queryPortStrategy: "fixed",
    capabilities: Object.freeze({ ...STEAM_A2S_CAPABILITIES, players: "unsupported" }),
  },
  starbound: {
    id: "starbound",
    name: "Starbound",
    protocol: "a2s",
    steamAppId: 211_820,
    defaultPort: 21_025,
    defaultQueryPort: 21_025,
    queryPortStrategy: "fixed",
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "space-engineers": {
    id: "space-engineers",
    name: "Space Engineers",
    protocol: "a2s",
    steamAppId: 244_850,
    defaultPort: 27_016,
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  humanitz: {
    id: "humanitz",
    name: "HumanitZ",
    protocol: "a2s-unreal",
    steamAppId: 1_766_060,
    defaultPort: 7777,
    defaultQueryPort: 27_015,
    queryPortStrategy: "fixed",
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "v-rising": {
    id: "v-rising",
    name: "V Rising",
    protocol: "a2s",
    steamAppId: 1_604_030,
    defaultPort: 9876,
    defaultQueryPort: 9877,
    queryPortStrategy: "fixed",
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  eco: {
    id: "eco",
    name: "Eco",
    protocol: "eco",
    defaultPort: 3000,
    defaultQueryPort: 3001,
    capabilities: {
      summary: "supported",
      players: "conditional",
      rules: "unsupported",
      mods: "unsupported",
      plugins: "unsupported",
      resources: "unsupported",
      srv: "unsupported",
    },
  },
  vein: {
    id: "vein",
    name: "VEIN",
    protocol: "a2s",
    steamAppId: 1_857_950,
    defaultPort: 7777,
    defaultQueryPort: 7778,
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  avorion: {
    id: "avorion",
    name: "Avorion",
    protocol: "a2s",
    steamAppId: 445_220,
    defaultPort: 27_000,
    defaultQueryPort: 27_020,
    queryPortStrategy: "fixed",
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "project-reclaimer": {
    id: "project-reclaimer",
    name: "Project Reclaimer",
    protocol: "project-reclaimer",
    defaultPort: 49_176,
    capabilities: {
      summary: "supported",
      players: "conditional",
      rules: "unsupported",
      mods: "conditional",
      plugins: "unsupported",
      resources: "unsupported",
      srv: "unsupported",
    },
  },
  "hell-let-loose": {
    id: "hell-let-loose",
    name: "Hell Let Loose",
    protocol: "a2s",
    steamAppId: 686_810,
    defaultPort: 7_777,
    defaultQueryPort: 7_778,
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  mordhau: {
    id: "mordhau",
    name: "Mordhau",
    protocol: "a2s",
    steamAppId: 629_760,
    defaultPort: 7_777,
    defaultQueryPort: 27_015,
    queryPortStrategy: "fixed",
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  insurgency: {
    id: "insurgency",
    name: "Insurgency",
    protocol: "a2s",
    steamAppId: 222_880,
    defaultPort: 27_015,
    capabilities: STEAM_A2S_CAPABILITIES,
  },
  "day-of-infamy": {
    id: "day-of-infamy",
    name: "Day of Infamy",
    protocol: "a2s",
    steamAppId: 447_820,
    defaultPort: 27_015,
    capabilities: STEAM_A2S_CAPABILITIES,
  },
});

/** Returns whether an arbitrary string is a registered game identifier. */
export function isGameId(value: string): value is GameId {
  return Object.hasOwn(GAME_REGISTRY, value);
}

/** Returns whether a string is a registered alias. */
export function isGameAlias(value: string): value is GameAlias {
  return Object.hasOwn(GAME_ALIASES, value);
}

/** Returns whether a string is accepted as a canonical or aliased query identifier. */
export function isGameInputId(value: string): value is GameInputId {
  return isGameId(value) || isGameAlias(value);
}

/** Resolves an accepted input identifier to the single canonical result identifier. */
export function canonicalGameId<G extends GameInputId>(game: G): CanonicalGameId<G> {
  return (isGameId(game) ? game : aliasGameId(game)) as CanonicalGameId<G>;
}

function aliasGameId(alias: GameAlias): GameId {
  return GAME_ALIASES[alias];
}

/** Looks up a canonical or aliased definition without widening its canonical identity. */
export function getGameDefinition<G extends GameInputId>(
  game: G,
): GameDefinition<CanonicalGameId<G>> {
  return GAME_REGISTRY[canonicalGameId(game)];
}

/**
 * Query port the registry convention derives from a game port: the port itself for a game with no
 * separate query port, the fixed query port, or the game port shifted by the conventional offset.
 * The result can fall outside the valid port range for a custom game port. Internal: callers use
 * {@link resolveQueryPort}.
 */
export function conventionalQueryPort(definition: GameDefinition, gamePort: number): number {
  if (definition.defaultPort === undefined) {
    return gamePort;
  }
  if (definition.queryPortStrategy === "fixed" && definition.defaultQueryPort !== undefined) {
    return definition.defaultQueryPort;
  }
  return (
    gamePort + (definition.defaultQueryPort ?? definition.defaultPort) - definition.defaultPort
  );
}

function isPort(value: number): boolean {
  return Number.isInteger(value) && value >= 1 && value <= 65_535;
}

/** Port fields that decide a query's destination, as accepted by `query()`. */
export interface QueryPortInput {
  /** Game or service port players connect to; defaults to the game's `defaultPort`. */
  readonly port?: number;
  /** Explicit query destination; always wins over the derived port when present. */
  readonly queryPort?: number;
}

/**
 * Returns the port `query()` sends its required source to for `game` and the given ports, using
 * the same registry convention: an explicit `queryPort` wins; otherwise the game port (or the
 * game's `defaultPort`) maps to the fixed query port, the port shifted by the conventional offset,
 * or the port itself for games without a separate query port.
 *
 * Returns `undefined` when a given port is not an integer from 1 through 65535, when the game has
 * no default port and no `port` is given (generic `a2s`, whose destination is always `port`), or
 * when the offset moves a custom game port
 * outside that range; `query()` rejects those inputs as `INVALID_INPUT`. Minecraft: Java Edition
 * may still follow DNS SRV to another port when no explicit `port` is given, and its explicit
 * `queryPort` applies only to the optional UDP Query source.
 *
 * Pure and browser-safe: it reads only {@link GAME_REGISTRY}.
 *
 * @example
 * ```ts
 * resolveQueryPort("rust"); // 28017
 * resolveQueryPort("rust", { port: 28_100 }); // 28102
 * resolveQueryPort("dont-starve-together", { port: 11_000 }); // 27016 (fixed)
 * resolveQueryPort("a2s"); // undefined: generic A2S has no default
 * ```
 */
export function resolveQueryPort(
  game: GameInputId,
  ports: QueryPortInput = {},
): number | undefined {
  const { port, queryPort } = ports;
  // Untyped JavaScript callers can pass any string as the game.
  if (!isGameInputId(game)) {
    return undefined;
  }
  if ((port !== undefined && !isPort(port)) || (queryPort !== undefined && !isPort(queryPort))) {
    return undefined;
  }
  const definition = getGameDefinition(game);
  // Generic A2S takes its destination only as `port`, as `query()` requires.
  if (definition.defaultPort === undefined && port === undefined) {
    return undefined;
  }
  if (queryPort !== undefined) {
    return queryPort;
  }
  const gamePort = port ?? definition.defaultPort;
  if (gamePort === undefined) {
    return undefined;
  }
  const derived = conventionalQueryPort(definition, gamePort);
  return isPort(derived) ? derived : undefined;
}

const GAME_LIST: readonly GameDefinition[] = Object.freeze(
  GAME_IDS.map((game): GameDefinition => GAME_REGISTRY[game]),
);

/**
 * Lists game definitions in the stable order defined by {@link GAME_IDS}. The array and every
 * definition in it are frozen and shared between calls.
 */
export function listGames(): readonly GameDefinition[] {
  return GAME_LIST;
}
