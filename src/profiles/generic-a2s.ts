/** Generic public interpretation over reusable Source and GoldSource A2S sources. */

import type { A2sData } from "../contracts/games.js";
import type { A2sProfileOptions } from "./a2s.js";
import { querySteamA2sGame, type SteamA2sProfileResult } from "./steam-a2s.js";

export type GenericA2sProfileOptions = A2sProfileOptions;

export type GenericA2sProfileResult = SteamA2sProfileResult<A2sData>;

/** Queries generic A2S Info and optional Player and Rules without game-specific interpretation. */
export async function queryGenericA2sProfile(
  options: GenericA2sProfileOptions,
): Promise<GenericA2sProfileResult> {
  return querySteamA2sGame({ ...options, gameName: "A2S" }, ({ server, data, info }) => ({
    server,
    data: {
      ...data,
      protocol: info.protocol,
      ...(info.format === "source" && info.gameId !== undefined
        ? { steamGameId: info.gameId.toString() }
        : {}),
    },
  }));
}
