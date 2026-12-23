/** 7 Days to Die rule interpretation over the shared Steam A2S profile. */

import type { SevenDaysToDieData } from "../contracts/games.js";
import { GAME_REGISTRY } from "../contracts/registry.js";
import type { A2sProfileOptions } from "./a2s.js";
import { querySteamA2sGame, type SteamA2sProfileResult } from "./steam-a2s.js";

/** Inputs available after the public query layer pins a 7 Days to Die destination. */
export type SevenDaysToDieProfileOptions = A2sProfileOptions;

/** Fully merged 7 Days to Die result before the public query envelope is added. */
export type SevenDaysToDieProfileResult = SteamA2sProfileResult<SevenDaysToDieData>;

/** Queries shared A2S sources and applies only 7 Days to Die-owned rule interpretation. */
export async function querySevenDaysToDieProfile(
  options: SevenDaysToDieProfileOptions,
): Promise<SevenDaysToDieProfileResult> {
  return querySteamA2sGame(
    { ...options, gameName: GAME_REGISTRY["7-days-to-die"].name },
    ({ server, data, rules }) => {
      const description = rules?.["ServerDescription"];
      const gameName = rules?.["GameName"];
      const gameWorld = rules?.["LevelName"];
      const gameMode = rules?.["GameMode"];
      const currentServerTime = rules?.["CurrentServerTime"];
      const websiteUrl = rules?.["ServerWebsiteURL"];
      return {
        server,
        data: {
          ...data,
          ...(description === undefined ? {} : { description }),
          ...(gameName === undefined ? {} : { gameName }),
          ...(gameWorld === undefined ? {} : { gameWorld }),
          ...(gameMode === undefined ? {} : { gameMode }),
          ...(currentServerTime === undefined ? {} : { currentServerTime }),
          ...(websiteUrl === undefined ? {} : { websiteUrl }),
        },
      };
    },
  );
}
