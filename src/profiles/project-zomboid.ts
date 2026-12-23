/** Project Zomboid rule interpretation over the shared Steam A2S profile. */

import type { ProjectZomboidData } from "../contracts/games.js";
import { GAME_REGISTRY } from "../contracts/registry.js";
import type { A2sProfileOptions } from "./a2s.js";
import { querySteamA2sGame, type SteamA2sProfileResult } from "./steam-a2s.js";

/** Inputs available after the public query layer pins a Project Zomboid destination. */
export type ProjectZomboidProfileOptions = A2sProfileOptions;

/** Fully merged Project Zomboid result before the public query envelope is added. */
export type ProjectZomboidProfileResult = SteamA2sProfileResult<ProjectZomboidData>;

function booleanRule(value: string | undefined): boolean | undefined {
  if (value === "1") {
    return true;
  }
  if (value === "0") {
    return false;
  }
  return undefined;
}

function modIds(value: string): readonly string[] {
  return Object.freeze(
    value
      .split(";")
      .map((mod) => mod.trim())
      .filter((mod) => mod.length > 0),
  );
}

/** Queries shared A2S sources and applies only Project Zomboid-owned rule interpretation. */
export async function queryProjectZomboidProfile(
  options: ProjectZomboidProfileOptions,
): Promise<ProjectZomboidProfileResult> {
  return querySteamA2sGame(
    { ...options, gameName: GAME_REGISTRY["project-zomboid"].name },
    ({ server, data, rules }) => {
      const description = rules?.["description"];
      const pvp = booleanRule(rules?.["pvp"]);
      const mods = rules?.["mods"];
      const version = rules?.["version"];
      return {
        server: version === undefined ? server : { ...server, version },
        data: {
          ...data,
          ...(description === undefined ? {} : { description }),
          ...(pvp === undefined ? {} : { pvp }),
          ...(mods === undefined ? {} : { mods: modIds(mods) }),
        },
      };
    },
  );
}
