/** Steam App ID identity shared by named A2S queries and detection. */

import { GAME_IDS, GAME_REGISTRY } from "../contracts/registry.js";
import type { GameId } from "../contracts/query.js";

/** Steam game IDs keep the App ID in their low 24 bits. */
export const GAME_ID_APP_MASK = 0xff_ffffn;

/**
 * App ID a server advertised, and whether it is the full value. A2S Info always carries a 16-bit
 * field; only the optional 64-bit game ID keeps the whole App ID.
 */
export interface AdvertisedSteamApp {
  readonly appId: number;
  readonly full: boolean;
}

/** Reads the advertised App ID from Info's 16-bit field and its optional 64-bit game ID. */
export function advertisedSteamApp(appId: number, gameId: bigint | undefined): AdvertisedSteamApp {
  return gameId === undefined
    ? { appId, full: false }
    : { appId: Number(gameId & GAME_ID_APP_MASK), full: true };
}

/** True when a registry App ID is consistent with what the server advertised. */
export function steamAppMatches(steamAppId: number, advertised: AdvertisedSteamApp): boolean {
  // Without the 64-bit game ID only the 16-bit Info field is known, so compare what it kept.
  return advertised.full
    ? steamAppId === advertised.appId
    : (steamAppId & 0xffff) === advertised.appId;
}

/** Every registered game whose App ID is consistent with the advertised one. */
export function gamesForSteamApp(advertised: AdvertisedSteamApp): readonly GameId[] {
  return GAME_IDS.filter((game) => {
    const steamAppId = GAME_REGISTRY[game].steamAppId;
    return steamAppId !== undefined && steamAppMatches(steamAppId, advertised);
  });
}
