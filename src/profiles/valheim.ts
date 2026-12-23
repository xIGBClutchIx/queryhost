/** Valheim interpretation over the shared Steam A2S profile. */

import type { ValheimData } from "../contracts/games.js";
import { GAME_REGISTRY } from "../contracts/registry.js";
import type { A2sProfileOptions } from "./a2s.js";
import { querySteamA2sGame, type SteamA2sProfileResult } from "./steam-a2s.js";

/** Inputs available after the public query layer pins a Valheim Steam-backend destination. */
export type ValheimProfileOptions = A2sProfileOptions;

/** Fully merged Valheim profile result before the public query envelope is added. */
// Valheim never queries Rules, so its result has no raw Rules either.
export type ValheimProfileResult = Omit<SteamA2sProfileResult<ValheimData>, "rawData">;

/** Queries the direct Steam A2S endpoint; PlayFab crossplay has no equivalent direct endpoint. */
export async function queryValheimProfile(
  options: ValheimProfileOptions,
): Promise<ValheimProfileResult> {
  return querySteamA2sGame(
    { ...options, gameName: GAME_REGISTRY.valheim.name, rulesPolicy: "unsupported" },
    ({ server, data, keywords }) => ({
      server,
      data: {
        ...data,
        backend: "steam",
        // Valheim advertises its network build as the whole keyword string.
        ...(keywords === undefined ? {} : { networkVersion: keywords }),
      },
    }),
  );
}
