import { expectAssignable, expectError, expectNotAssignable, expectType } from "tsd";
import { resolveQueryPort as resolveRegistryQueryPort } from "queryhost/registry";

import {
  type PalworldData,
  type PalworldPlayer,
  type PasswordAuth,
  type HellLetLooseData,
  type MordhauData,
  type InsurgencyData,
  type DayOfInfamyData,
  type TokenAuth,
  type SatisfactoryGameState,
  type GameAuthMap,
  type RequiredAuthGameId,
  type ArkSurvivalEvolvedMod,
  type Arma3Data,
  type UnrealSessionData,
  type UnrealSessionFlags,
  type Arma3Difficulty,
  type Arma3Mod,
  type AmericanTruckSimulatorData,
  type EuroTruckSimulator2Data,
  type TheForestData,
  type UnturnedData,
  type EnshroudedData,
  type InsurgencySandstormData,
  type ArmaReforgerData,
  type StarboundData,
  type SpaceEngineersData,
  type HumanitZData,
  type VRisingData,
  type EcoData,
  type EcoRawData,
  type VeinData,
  type AvorionData,
  type ProjectReclaimerData,
  type ProjectReclaimerMod,
  type ProjectReclaimerOdst,
  type ArkSurvivalEvolvedData,
  type ConanExilesData,
  type KillingFloor2Data,
  type DayOfDragonsData,
  type SoulmaskData,
  type SonsOfTheForestData,
  type IcarusData,
  type AbioticFactorData,
  type A2sData,
  type CounterStrike2Data,
  type CounterStrikeSourceData,
  type DayZData,
  type DayZMod,
  type DayZRawData,
  type DontStarveTogetherData,
  canonicalGameId,
  type CodeGuidance,
  DETECT_ERROR_CODES,
  DETECT_ERROR_GUIDANCE,
  type DetectErrorCode,
  GAME_CAPABILITIES,
  type GameCapability,
  type GameProtocol,
  GAME_IDS,
  GAME_PROTOCOLS,
  QUERY_ERROR_CODES,
  QUERY_ERROR_GUIDANCE,
  QUERY_SOURCE_LABELS,
  QUERY_SOURCE_NAMES,
  QUERY_SOURCE_STATUSES,
  QUERY_WARNING_CODES,
  QUERY_WARNING_GUIDANCE,
  type QueryErrorCode,
  type QuerySourceStatus,
  type QueryWarningCode,
  SUPPORT_LEVELS,
  type SupportLevel,
  getGameDefinition,
  GAME_REGISTRY,
  isGameId,
  listGames,
  type QueryPortInput,
  resolveQueryPort,
  query,
  queryMany,
  detect,
  type DetectEvidence,
  type DetectProbe,
  type DetectResult,
  type QueryManyEntry,
  type QuerySource,
  type QuerySourceEvent,
  type QuerySourceName,
  type FiveMData,
  type FiveMPlayer,
  type GameAlias,
  type GameDataMap,
  type GameRawDataMap,
  type GameId,
  type GarrysModData,
  type Left4Dead2Data,
  type Left4DeadData,
  type MinecraftBedrockData,
  type MinecraftCrossplayHint,
  type MinecraftJavaData,
  type ProjectZomboidData,
  type RedMData,
  type RedMPlayer,
  type QueryError,
  type QueryInput,
  type QueryResult,
  type RustData,
  type SevenDaysToDieData,
  type SatisfactoryData,
  type SatisfactoryRawData,
  type SteamA2sData,
  type SteamA2sPlayer,
  type TeamFortress2Data,
  type VintageStoryData,
  type ValheimData,
} from "queryhost";

expectType<
  readonly [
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
  ]
>(GAME_IDS);

// Each runtime vocabulary lists exactly its union's members, so mapping over it is exhaustive.
declare function memberOf<const T extends readonly string[]>(values: T): T[number];
expectType<GameProtocol>(memberOf(GAME_PROTOCOLS));
expectType<GameCapability>(memberOf(GAME_CAPABILITIES));
expectType<SupportLevel>(memberOf(SUPPORT_LEVELS));
expectType<QuerySourceName>(memberOf(QUERY_SOURCE_NAMES));
expectType<QuerySourceStatus>(memberOf(QUERY_SOURCE_STATUSES));
expectType<QueryErrorCode>(memberOf(QUERY_ERROR_CODES));
expectType<QueryWarningCode>(memberOf(QUERY_WARNING_CODES));
expectType<DetectErrorCode>(memberOf(DETECT_ERROR_CODES));
expectType<Readonly<Record<QuerySourceName, string>>>(QUERY_SOURCE_LABELS);
expectType<string>(QUERY_SOURCE_LABELS["project-reclaimer-status"]);
expectAssignable<QueryErrorCode>(DETECT_ERROR_CODES[0]);
expectNotAssignable<QueryErrorCode>(DETECT_ERROR_CODES[4]);

// Guidance is keyed by exactly each code union, so a table built from it is exhaustive.
expectType<Readonly<Record<QueryErrorCode, CodeGuidance>>>(QUERY_ERROR_GUIDANCE);
expectType<Readonly<Record<DetectErrorCode, CodeGuidance>>>(DETECT_ERROR_GUIDANCE);
expectType<Readonly<Record<QueryWarningCode, CodeGuidance>>>(QUERY_WARNING_GUIDANCE);
expectType<string>(QUERY_ERROR_GUIDANCE.TIMEOUT.meaning);
expectType<string>(DETECT_ERROR_GUIDANCE.NOT_DETECTED.response);
expectError(DETECT_ERROR_GUIDANCE.TIMEOUT);
expectError((QUERY_WARNING_GUIDANCE.SOURCE_TIMEOUT.meaning = "changed"));
expectError((QUERY_ERROR_GUIDANCE.ABORTED = QUERY_ERROR_GUIDANCE.TIMEOUT));

expectType<Promise<QueryResult<"a2s">>>(
  query({ game: "a2s", host: "play.example.com", port: 27_015 }),
);
expectError(query({ game: "a2s", host: "play.example.com" }));
expectError(query({ game: "a2s", host: "play.example.com", port: 27_015, queryPort: 27_016 }));
expectType<Promise<QueryResult<"dont-starve-together">>>(
  query({ game: "dont-starve-together", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"dont-starve-together">>>(
  query({ game: "dst", host: "play.example.com", port: 11_000, queryPort: 27_018 }),
);

const rustInput: QueryInput<"rust"> = {
  game: "rust",
  host: "play.example.com",
  mode: "full",
};
expectType<"rust">(rustInput.game);
expectType<Promise<QueryResult<"rust">>>(query(rustInput));
// Palworld was removed: its servers no longer answer Steam queries.
expectError(query({ game: "palworld", host: "play.example.com" }));
expectType<Promise<QueryResult<"project-zomboid">>>(
  query({ game: "project-zomboid", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"7-days-to-die">>>(
  query({ game: "7-days-to-die", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"dayz">>>(query({ game: "dayz", host: "play.example.com" }));
expectType<Promise<QueryResult<"valheim">>>(query({ game: "valheim", host: "play.example.com" }));
expectType<Promise<QueryResult<"7-days-to-die">>>(
  query({ game: "7d2d", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"7-days-to-die">>>(
  query({ game: "seven-days-to-die", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"project-zomboid">>>(
  query({ game: "zomboid", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"minecraft-java">>>(query({ game: "mc", host: "play.example.com" }));
expectType<Promise<QueryResult<"minecraft-bedrock">>>(
  query({ game: "mcbe", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"fivem">>>(query({ game: "five-m", host: "play.example.com" }));
expectType<Promise<QueryResult<"redm">>>(query({ game: "red-m", host: "play.example.com" }));
expectType<Promise<QueryResult<"redm">>>(query({ game: "rdr3", host: "play.example.com" }));
expectType<Promise<QueryResult<"satisfactory">>>(
  query({ game: "satisfactory", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"vintage-story">>>(query({ game: "vs", host: "play.example.com" }));
expectType<Promise<QueryResult<"eco">>>(
  query({ game: "eco", host: "play.example.com", queryPort: 3001 }),
);
expectType<Promise<QueryResult<"project-reclaimer">>>(
  query({ game: "reclaimer", host: "play.example.com", port: 49_177 }),
);
expectType<Promise<QueryResult<"counter-strike-2">>>(
  query({ game: "cs2", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"counter-strike-source">>>(
  query({ game: "css", host: "play.example.com", port: 27_016 }),
);
expectType<Promise<QueryResult<"team-fortress-2">>>(
  query({ game: "tf2", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"left-4-dead">>>(query({ game: "l4d", host: "play.example.com" }));
expectType<Promise<QueryResult<"left-4-dead-2">>>(
  query({ game: "l4d2", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"garrys-mod">>>(
  query({ game: "gmod", host: "play.example.com", queryPort: 27_016 }),
);
expectType<Promise<QueryResult<"ark-survival-evolved">>>(
  query({ game: "ark", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"conan-exiles">>>(
  query({ game: "conan", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"killing-floor-2">>>(
  query({ game: "kf2", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"day-of-dragons">>>(
  query({ game: "dayofdragons", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"soulmask">>>(query({ game: "soulmask", host: "play.example.com" }));
expectType<Promise<QueryResult<"sons-of-the-forest">>>(
  query({ game: "sotf", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"icarus">>>(query({ game: "icarus", host: "play.example.com" }));
expectType<Promise<QueryResult<"abiotic-factor">>>(
  query({ game: "abioticfactor", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"arma-3">>>(query({ game: "arma3", host: "play.example.com" }));
expectType<Promise<QueryResult<"american-truck-simulator">>>(
  query({ game: "ats", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"euro-truck-simulator-2">>>(
  query({ game: "ets2", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"the-forest">>>(
  query({ game: "theforest", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"unturned">>>(query({ game: "unturned", host: "play.example.com" }));
expectType<Promise<QueryResult<"enshrouded">>>(
  query({ game: "enshrouded", host: "play.example.com" }),
);
expectType<Promise<QueryResult<"insurgency-sandstorm">>>(
  query({ game: "sandstorm", host: "play.example.com" }),
);
expectNotAssignable<QueryInput>({ game: "counter-strike", host: "play.example.com" });

expectType<Promise<QueryResult<"palworld">>>(
  query({ game: "palworld", host: "play.example.com", auth: { password: "secret" } }),
);
expectNotAssignable<QueryInput<"palworld">>({ game: "palworld", host: "play.example.com" });
expectNotAssignable<QueryInput<"palworld">>({
  game: "palworld",
  host: "play.example.com",
  auth: { token: "secret" },
});
expectNotAssignable<QueryInput<"rust">>({
  game: "rust",
  host: "play.example.com",
  auth: { password: "secret" },
});
expectType<PasswordAuth>(({} as GameAuthMap).palworld);
expectType<"palworld">({} as RequiredAuthGameId);
expectType<"required" | "optional" | undefined>(getGameDefinition("palworld").auth);
declare const palworldResult: QueryResult<"palworld">;
if (palworldResult.ok) {
  expectType<PalworldData>(palworldResult.data);
  expectType<readonly PalworldPlayer[] | undefined>(palworldResult.data.players);
  expectType<undefined>(palworldResult.rawData);
}

declare const dynamicInput: QueryInput;
expectType<Promise<QueryResult>>(query(dynamicInput));

expectType<"rust">(getGameDefinition("rust").id);
expectType<"dont-starve-together">(getGameDefinition("dst").id);
expectType<"project-zomboid">(getGameDefinition("pz").id);
expectType<"minecraft-java">(getGameDefinition("minecraft").id);
expectType<"7-days-to-die">(canonicalGameId("7d2d"));
expectType<"vintage-story">(canonicalGameId("vintagestory"));
expectAssignable<GameAlias>("seven-days-to-die");
expectType<number | undefined>(getGameDefinition("rust").defaultQueryPort);
expectType<"a2s">(getGameDefinition("rust").protocol);
expectType<"a2s-unreal">(getGameDefinition("icarus").protocol);
expectType<"cfx">(getGameDefinition("fivem").protocol);
expectType<"eco">(getGameDefinition("eco").protocol);
expectType<"a2s">(getGameDefinition("vein").protocol);
expectType<"a2s">(getGameDefinition("avorion").protocol);
expectType<"project-reclaimer">(getGameDefinition("reclaimer").protocol);
expectType<"project-reclaimer">(canonicalGameId("reclaimer"));
declare const dynamicGameId: GameId;
expectType<GameProtocol>(getGameDefinition(dynamicGameId).protocol);
expectAssignable<GameProtocol>("a2s-unreal");
expectNotAssignable<GameProtocol>("steam");
expectType<"offset" | "fixed" | undefined>(
  getGameDefinition("dont-starve-together").queryPortStrategy,
);
expectType<number | undefined>(getGameDefinition("minecraft-java").defaultPort);
expectType<number | undefined>(getGameDefinition("a2s").defaultPort);

declare const candidate: string;
if (isGameId(candidate)) {
  expectType<GameId>(candidate);
}

expectType<boolean | undefined>(rustInput.raw);
expectNotAssignable<QueryInput<"rust">>({ game: "rust", host: "play.example.com", raw: "yes" });

declare const rustResult: QueryResult<"rust">;
if (rustResult.ok) {
  expectType<RustData>(rustResult.data);
  expectType<GameRawDataMap["rust"] | undefined>(rustResult.rawData);
} else {
  expectType<QueryError>(rustResult.error);
  expectType<GameId | undefined>(rustResult.error.actualGame);
  expectError(rustResult.data);
  expectError(rustResult.rawData);
}

declare const dynamicResult: QueryResult;
if (dynamicResult.ok) {
  switch (dynamicResult.game) {
    case "a2s":
      expectType<A2sData>(dynamicResult.data);
      break;
    case "dont-starve-together":
      expectType<DontStarveTogetherData>(dynamicResult.data);
      break;
    case "rust":
      expectType<RustData>(dynamicResult.data);
      break;
    case "project-zomboid":
      expectType<ProjectZomboidData>(dynamicResult.data);
      break;
    case "7-days-to-die":
      expectType<SevenDaysToDieData>(dynamicResult.data);
      break;
    case "dayz":
      expectType<DayZData>(dynamicResult.data);
      break;
    case "valheim":
      expectType<ValheimData>(dynamicResult.data);
      break;
    case "minecraft-java":
      expectType<MinecraftJavaData>(dynamicResult.data);
      break;
    case "minecraft-bedrock":
      expectType<MinecraftBedrockData>(dynamicResult.data);
      break;
    case "fivem":
      expectType<FiveMData>(dynamicResult.data);
      break;
    case "redm":
      expectType<RedMData>(dynamicResult.data);
      break;
    case "satisfactory":
      expectType<SatisfactoryData>(dynamicResult.data);
      expectType<SatisfactoryRawData | undefined>(dynamicResult.rawData);
      break;
    case "vintage-story":
      expectType<VintageStoryData>(dynamicResult.data);
      break;
    case "counter-strike-2":
      expectType<CounterStrike2Data>(dynamicResult.data);
      break;
    case "counter-strike-source":
      expectType<CounterStrikeSourceData>(dynamicResult.data);
      break;
    case "team-fortress-2":
      expectType<TeamFortress2Data>(dynamicResult.data);
      break;
    case "left-4-dead":
      expectType<Left4DeadData>(dynamicResult.data);
      break;
    case "left-4-dead-2":
      expectType<Left4Dead2Data>(dynamicResult.data);
      break;
    case "garrys-mod":
      expectType<GarrysModData>(dynamicResult.data);
      break;
    case "ark-survival-evolved":
      expectType<ArkSurvivalEvolvedData>(dynamicResult.data);
      break;
    case "conan-exiles":
      expectType<ConanExilesData>(dynamicResult.data);
      break;
    case "killing-floor-2":
      expectType<KillingFloor2Data>(dynamicResult.data);
      break;
    case "day-of-dragons":
      expectType<DayOfDragonsData>(dynamicResult.data);
      break;
    case "soulmask":
      expectType<SoulmaskData>(dynamicResult.data);
      break;
    case "sons-of-the-forest":
      expectType<SonsOfTheForestData>(dynamicResult.data);
      break;
    case "icarus":
      expectType<IcarusData>(dynamicResult.data);
      break;
    case "abiotic-factor":
      expectType<AbioticFactorData>(dynamicResult.data);
      break;
    case "arma-3":
      expectType<Arma3Data>(dynamicResult.data);
      break;
    case "american-truck-simulator":
      expectType<AmericanTruckSimulatorData>(dynamicResult.data);
      break;
    case "euro-truck-simulator-2":
      expectType<EuroTruckSimulator2Data>(dynamicResult.data);
      break;
    case "the-forest":
      expectType<TheForestData>(dynamicResult.data);
      break;
    case "unturned":
      expectType<UnturnedData>(dynamicResult.data);
      break;
    case "enshrouded":
      expectType<EnshroudedData>(dynamicResult.data);
      break;
    case "insurgency-sandstorm":
      expectType<InsurgencySandstormData>(dynamicResult.data);
      break;
    case "arma-reforger":
      expectType<ArmaReforgerData>(dynamicResult.data);
      break;
    case "starbound":
      expectType<StarboundData>(dynamicResult.data);
      break;
    case "space-engineers":
      expectType<SpaceEngineersData>(dynamicResult.data);
      break;
    case "humanitz":
      expectType<HumanitZData>(dynamicResult.data);
      break;
    case "v-rising":
      expectType<VRisingData>(dynamicResult.data);
      break;
    case "eco":
      expectType<EcoData>(dynamicResult.data);
      expectType<EcoRawData | undefined>(dynamicResult.rawData);
      break;
    case "vein":
      expectType<VeinData>(dynamicResult.data);
      break;
    case "avorion":
      expectType<AvorionData>(dynamicResult.data);
      break;
    case "project-reclaimer":
      expectType<ProjectReclaimerData>(dynamicResult.data);
      expectType<undefined>(dynamicResult.rawData);
      break;
  }
} else {
  expectType<QueryError>(dynamicResult.error);
  expectError(dynamicResult.data);
}

declare const dataMap: GameDataMap;
declare const rawDataMap: GameRawDataMap;
expectType<Readonly<Record<string, string>>>(rawDataMap["project-zomboid"].rules);
expectType<A2sData>(dataMap.a2s);
expectType<readonly SteamA2sPlayer[] | undefined>(dataMap.a2s.players);
expectType<number>(dataMap.a2s.protocol);
expectType<string | undefined>(dataMap.a2s.steamGameId);
expectType<string | undefined>(dataMap.a2s.serverSteamId);
expectType<DontStarveTogetherData>(dataMap["dont-starve-together"]);
expectType<readonly SteamA2sPlayer[] | undefined>(dataMap["dont-starve-together"].players);
expectError(dataMap["dont-starve-together"].steamGameId);
expectType<Readonly<Record<string, string>>>(rawDataMap["dont-starve-together"].rules);
expectType<RustData>(dataMap.rust);
expectType<readonly SteamA2sPlayer[] | undefined>(dataMap.rust.players);
expectType<number | undefined>(dataMap.rust.appId);
expectType<number | undefined>(dataMap.rust.gamePort);
expectType<readonly SteamA2sPlayer[] | undefined>(dataMap["project-zomboid"].players);
expectType<readonly string[] | undefined>(dataMap["project-zomboid"].mods);
expectType<readonly SteamA2sPlayer[] | undefined>(dataMap["7-days-to-die"].players);
expectType<string | undefined>(dataMap["7-days-to-die"].currentServerTime);
expectType<DayZData>(dataMap.dayz);
expectType<readonly string[] | undefined>(dataMap.dayz.tags);
expectType<boolean | undefined>(dataMap.dayz.dedicated);
expectType<number | undefined>(dataMap.dayz.clientPort);
expectType<readonly DayZMod[] | undefined>(dataMap.dayz.mods);
expectType<string | undefined>(dataMap.dayz.mods?.[0]?.workshopId);
expectType<Readonly<Record<string, string>>>(rawDataMap.dayz.rules);
expectType<DayZRawData>(rawDataMap.dayz);
expectType<ValheimData>(dataMap.valheim);
expectType<"steam">(dataMap.valheim.backend);
expectType<string | undefined>(dataMap.valheim.networkVersion);
expectType<readonly SteamA2sPlayer[] | undefined>(dataMap.valheim.players);
expectType<never>(rawDataMap.valheim);
expectType<MinecraftJavaData>(dataMap["minecraft-java"]);
expectType<string | undefined>(dataMap["minecraft-java"].motd?.plain);
expectType<number | undefined>(dataMap["minecraft-java"].protocolVersion);
expectType<readonly string[] | undefined>(dataMap["minecraft-java"].players);
expectType<string | undefined>(dataMap["minecraft-java"].software?.name);
expectType<string | undefined>(dataMap["minecraft-java"].plugins?.[0]?.name);
expectType<string | undefined>(dataMap["minecraft-java"].srv?.host);
expectType<MinecraftCrossplayHint | undefined>(dataMap["minecraft-java"].crossplay);
expectType<"geyser" | undefined>(dataMap["minecraft-java"].crossplay?.bridge);
expectType<MinecraftBedrockData>(dataMap["minecraft-bedrock"]);
expectType<"raknet" | "nethernet">(dataMap["minecraft-bedrock"].transport);
expectType<number | undefined>(dataMap["minecraft-bedrock"].gameType);
expectType<string | undefined>(dataMap["minecraft-bedrock"].edition);
expectType<string | undefined>(dataMap["minecraft-bedrock"].motd);
expectType<number | undefined>(dataMap["minecraft-bedrock"].protocolVersion);
expectType<string | undefined>(dataMap["minecraft-bedrock"].gameMode);
expectType<string | undefined>(dataMap["minecraft-bedrock"].serverId);
expectType<number | undefined>(dataMap["minecraft-bedrock"].advertisedIpv4Port);
expectType<number | undefined>(dataMap["minecraft-bedrock"].advertisedIpv6Port);
expectType<"query-plugins" | "bedrock-sub-motd" | undefined>(
  dataMap["minecraft-bedrock"].crossplay?.evidence,
);
expectType<FiveMData>(dataMap.fivem);
expectType<readonly string[] | undefined>(dataMap.fivem.resources);
expectType<Readonly<Record<string, string>> | undefined>(dataMap.fivem.variables);
expectType<readonly FiveMPlayer[] | undefined>(dataMap.fivem.players);
expectType<string | undefined>(dataMap.fivem.gameType);
expectType<boolean | undefined>(dataMap.fivem.oneSyncEnabled);
expectType<RedMData>(dataMap.redm);
expectType<readonly RedMPlayer[] | undefined>(dataMap.redm.players);
expectType<readonly string[] | undefined>(dataMap.redm.resources);
expectType<Readonly<Record<string, string>> | undefined>(dataMap.redm.variables);
expectType<SatisfactoryData>(dataMap.satisfactory);
expectType<"idle" | "loading" | "playing">(dataMap.satisfactory.state);
expectType<number>(dataMap.satisfactory.serverNetCl);
expectType<boolean>(dataMap.satisfactory.modded);
expectType<"healthy" | "slow" | undefined>(dataMap.satisfactory.health);
expectType<SatisfactoryGameState | undefined>(dataMap.satisfactory.game);
expectType<Promise<QueryResult<"satisfactory">>>(
  query({ game: "satisfactory", host: "play.example.com", auth: { token: "abc.def" } }),
);
expectNotAssignable<QueryInput<"satisfactory">>({
  game: "satisfactory",
  host: "play.example.com",
  auth: { password: "secret" },
});
expectType<TokenAuth>(({} as GameAuthMap).satisfactory);
expectType<string>(rawDataMap.satisfactory.serverFlags);
expectType<number | undefined>(rawDataMap.satisfactory.subStates[0]?.version);
expectType<string | undefined>(rawDataMap.satisfactory.health?.serverCustomData);
expectType<VintageStoryData>(dataMap["vintage-story"]);
expectType<"liveness" | "status">(dataMap["vintage-story"].response);
expectType<string | undefined>(dataMap["vintage-story"].motd);
expectType<EcoData>(dataMap.eco);
expectType<readonly string[] | undefined>(dataMap.eco.players);
expectType<number | undefined>(dataMap.eco.totalPlayers);
expectType<boolean | undefined>(dataMap.eco.meteor);
expectType<string | undefined>(rawDataMap.eco.description);
expectType<ProjectReclaimerData>(dataMap["project-reclaimer"]);
expectType<readonly string[] | undefined>(dataMap["project-reclaimer"].players);
expectType<number | undefined>(dataMap["project-reclaimer"].maxPingMs);
expectType<readonly ProjectReclaimerMod[] | undefined>(dataMap["project-reclaimer"].mods);
expectType<string>(dataMap["project-reclaimer"].mods?.[0]?.id ?? "");
expectType<number | undefined>(dataMap["project-reclaimer"].mods?.[0]?.sizeBytes);
expectType<ProjectReclaimerOdst | undefined>(dataMap["project-reclaimer"].odst);
expectType<never>(rawDataMap["project-reclaimer"]);
expectAssignable<SteamA2sData>(dataMap.vein);
expectAssignable<SteamA2sData>(dataMap.avorion);
expectType<HellLetLooseData>(dataMap["hell-let-loose"]);
expectType<MordhauData>(dataMap.mordhau);
expectType<InsurgencyData>(dataMap.insurgency);
expectType<DayOfInfamyData>(dataMap["day-of-infamy"]);
expectType<Promise<QueryResult<"day-of-infamy">>>(query({ game: "doi", host: "play.example.com" }));
expectType<Readonly<Record<string, string>>>(rawDataMap.avorion.rules);
expectAssignable<SteamA2sData>(dataMap["counter-strike-2"]);
expectAssignable<SteamA2sData>(dataMap["garrys-mod"]);
expectType<string>(dataMap["team-fortress-2"].folder);
expectType<number | undefined>(dataMap["team-fortress-2"].appId);
expectType<readonly string[] | undefined>(dataMap["counter-strike-2"].tags);
expectType<number | undefined>(dataMap["counter-strike-source"].sourceTv?.port);
expectType<readonly SteamA2sPlayer[] | undefined>(dataMap["left-4-dead-2"].players);
expectType<Readonly<Record<string, string>>>(rawDataMap["left-4-dead"].rules);
expectAssignable<SteamA2sData>(dataMap["ark-survival-evolved"]);
expectAssignable<SteamA2sData>(dataMap["conan-exiles"]);
expectAssignable<SteamA2sData>(dataMap["killing-floor-2"]);
expectAssignable<SteamA2sData>(dataMap["day-of-dragons"]);
expectAssignable<SteamA2sData>(dataMap["soulmask"]);
expectAssignable<SteamA2sData>(dataMap["sons-of-the-forest"]);
expectAssignable<SteamA2sData>(dataMap["icarus"]);
expectAssignable<SteamA2sData>(dataMap["abiotic-factor"]);
expectType<readonly SteamA2sPlayer[] | undefined>(dataMap["conan-exiles"].players);
expectType<Readonly<Record<string, string>>>(rawDataMap.soulmask.rules);
expectAssignable<SteamA2sData>(dataMap["arma-3"]);
expectAssignable<SteamA2sData>(dataMap["american-truck-simulator"]);
expectAssignable<SteamA2sData>(dataMap["euro-truck-simulator-2"]);
expectAssignable<SteamA2sData>(dataMap["the-forest"]);
expectAssignable<SteamA2sData>(dataMap["unturned"]);
expectAssignable<SteamA2sData>(dataMap["enshrouded"]);
expectAssignable<SteamA2sData>(dataMap["insurgency-sandstorm"]);
expectType<Readonly<Record<string, string>>>(rawDataMap["arma-3"].rules);
expectType<readonly Arma3Mod[] | undefined>(dataMap["arma-3"].mods);
expectType<Arma3Difficulty | undefined>(dataMap["arma-3"].difficulty);
expectType<Readonly<Record<string, string>>>(rawDataMap.unturned.rules);
expectAssignable<UnrealSessionData>(dataMap["ark-survival-evolved"]);
expectAssignable<UnrealSessionData>(dataMap["conan-exiles"]);
expectType<UnrealSessionFlags | undefined>(dataMap["abiotic-factor"].sessionFlags);
expectType<string | undefined>(dataMap["abiotic-factor"].joinCode);
expectType<readonly string[] | undefined>(dataMap["insurgency-sandstorm"].modIds);
expectType<"easy" | "normal" | "hard" | undefined>(dataMap.unturned.difficulty);
expectType<string | undefined>(dataMap["garrys-mod"].gamemode);
expectType<number | undefined>(dataMap["killing-floor-2"].currentWave);
expectType<readonly ArkSurvivalEvolvedMod[] | undefined>(dataMap["ark-survival-evolved"].mods);
expectType<string>(dataMap["the-forest"].game);
expectType<string | undefined>(dataMap["the-forest"].serverSteamId);
expectType<number | undefined>(getGameDefinition("sotf").defaultQueryPort);

declare const fivemPlayer: FiveMPlayer;
expectType<number>(fivemPlayer.id);
expectType<string>(fivemPlayer.name);
expectType<number | undefined>(fivemPlayer.ping);

declare const steamPlayer: SteamA2sPlayer;
expectType<string>(steamPlayer.name);
expectType<number | undefined>(steamPlayer.durationSeconds);

declare const redmPlayer: RedMPlayer;
expectType<number>(redmPlayer.id);
expectType<string>(redmPlayer.name);
expectType<number | undefined>(redmPlayer.ping);

const rustBatch = queryMany([{ game: "rust", host: "play.example.com" }], { concurrency: 4 });
expectType<AsyncGenerator<QueryManyEntry<"rust">, void, undefined>>(rustBatch);
declare const mixedEntry: QueryManyEntry<"rust" | "mc">;
declare const javaResult: QueryResult<"minecraft-java">;
expectAssignable<QueryManyEntry<"rust" | "mc">>({
  index: 0,
  input: { game: "mc", host: "play.example.com" },
  result: javaResult,
});
// Each entry keeps its input and result on the same game.
expectNotAssignable<QueryManyEntry<"rust" | "mc">>({
  index: 0,
  input: { game: "rust", host: "play.example.com" },
  result: javaResult,
});
expectType<number>(mixedEntry.index);
declare const mixedInputs: readonly (QueryInput<"rust"> | QueryInput<"dayz">)[];
for await (const entry of queryMany(mixedInputs)) {
  expectType<QueryResult<"rust"> | QueryResult<"dayz">>(entry.result);
}
expectError(queryMany([{ game: "a2s", host: "play.example.com" }]));
expectError(queryMany([{ game: "rust", host: "play.example.com" }], { concurrency: "4" }));

void query({
  game: "rust",
  host: "play.example.com",
  onSource(event): void {
    if (event.type === "started") {
      expectType<QuerySourceName>(event.source);
    } else {
      expectType<QuerySource>(event.report);
    }
  },
});
declare const sourceEvent: QuerySourceEvent;
expectType<"started" | "completed">(sourceEvent.type);
expectAssignable<QuerySourceName>("minecraft-legacy-ping");

const detection = await detect({ host: "play.example.com", port: 28015, maxProbes: 4 });
expectType<DetectResult>(detection);
expectType<readonly DetectProbe[]>(detection.probes);
if (detection.ok) {
  expectType<DetectEvidence>(detection.evidence);
  // The detected game keeps its result correlated, so narrowing `game` narrows `result`.
  if (detection.game === "rust") {
    expectType<QueryResult<"rust">>(detection.result);
  }
} else {
  expectType<"ABORTED" | "DNS_FAILED" | "INVALID_INPUT" | "NOT_DETECTED" | "TARGET_BLOCKED">(
    detection.error.code,
  );
}
expectError(detect({ game: "rust", host: "play.example.com" }));
expectError(detect({ host: "play.example.com", mode: "verbose" }));
expectType<number | undefined>(getGameDefinition("rust").steamAppId);

expectType<number | undefined>(resolveQueryPort("rust"));
expectType<number | undefined>(resolveQueryPort("dst", { port: 11_000 }));
expectType<number | undefined>(resolveQueryPort("a2s", { port: 27_015 }));
expectAssignable<QueryPortInput>({ port: 1, queryPort: 2 });
expectAssignable<QueryPortInput>({});
expectError(resolveQueryPort("counter-strike"));
expectError(resolveQueryPort("rust", { port: "27015" }));
expectError(resolveQueryPort("rust", { host: "play.example.com" }));
expectType<number | undefined>(resolveRegistryQueryPort("rust"));

// The shared registry is frozen at runtime and read-only in its types.
expectError((GAME_REGISTRY.rust.capabilities.players = "supported"));
expectError((GAME_REGISTRY.rust.defaultPort = 1));
expectError((listGames()[0] = GAME_REGISTRY.rust));
