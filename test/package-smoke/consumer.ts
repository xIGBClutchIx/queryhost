import {
  GAME_REGISTRY,
  query,
  type DontStarveTogetherData,
  type DayZData,
  type FiveMData,
  type QueryResult,
  type RedMData,
  type RustData,
  type VintageStoryData,
} from "queryhost";
import { listGames, resolveQueryPort, type GameDefinition } from "queryhost/registry";

const rustQuery: Promise<QueryResult<"rust">> = query({
  game: "rust",
  host: "play.example.com",
});

declare const rustData: RustData;
declare const fivemData: FiveMData;
declare const dstData: DontStarveTogetherData;
declare const redmData: RedMData;
declare const vintageStoryData: VintageStoryData;

rustData.tags satisfies readonly string[] | undefined;
fivemData.players?.[0]?.name satisfies string | undefined;
redmData.players?.[0]?.name satisfies string | undefined;
dstData.serverSteamId satisfies string | undefined;
GAME_REGISTRY["dont-starve-together"].defaultQueryPort satisfies number | undefined;
GAME_REGISTRY.fivem.defaultPort satisfies number | undefined;
GAME_REGISTRY.redm.defaultPort satisfies number | undefined;
vintageStoryData.response satisfies "liveness" | "status";
GAME_REGISTRY["vintage-story"].defaultPort satisfies number | undefined;
GAME_REGISTRY.dayz.defaultQueryPort satisfies number | undefined;
declare const dayz: DayZData;
dayz.dedicated satisfies boolean | undefined;
void rustQuery;

listGames() satisfies readonly GameDefinition[];
resolveQueryPort("rust", { port: 28_100 }) satisfies number | undefined;
