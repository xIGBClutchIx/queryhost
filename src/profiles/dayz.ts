/** DayZ-specific interpretation over reusable A2S Info and Rules sources. */

import type { DayZData, SteamA2sData } from "../contracts/games.js";
import { GAME_REGISTRY } from "../contracts/registry.js";
import type { A2sRules } from "../protocols/a2s/rules.js";
import { dayZRuleMetadata, queryDayZRules } from "../protocols/dayz/rules.js";
import type { A2sProfileOptions } from "./a2s.js";
import { querySteamA2sGame, type SteamA2sProfileResult } from "./steam-a2s.js";

/** Inputs available after the public query layer pins a DayZ Steam query destination. */
export type DayZProfileOptions = A2sProfileOptions;

/** Fully merged DayZ result before the public query envelope is added. */
export type DayZProfileResult = SteamA2sProfileResult<DayZData>;

function booleanRule(value: string | undefined): boolean | undefined {
  if (value === "1") {
    return true;
  }
  if (value === "0") {
    return false;
  }
  return undefined;
}

function unsignedRule(value: string | undefined, maximum: number): number | undefined {
  if (value === undefined || !/^(?:0|[1-9]\d*)$/u.test(value)) {
    return undefined;
  }
  const parsed = Number(value);
  return Number.isSafeInteger(parsed) && parsed <= maximum ? parsed : undefined;
}

function portRule(value: string | undefined): number | undefined {
  const port = unsignedRule(value, 65_535);
  return port === 0 ? undefined : port;
}

function platformRule(value: string | undefined): "linux" | "windows" | undefined {
  if (value === "win") {
    return "windows";
  }
  if (value === "lin") {
    return "linux";
  }
  return undefined;
}

function dayZData(base: SteamA2sData, rules: A2sRules | undefined): DayZData {
  const metadata = rules === undefined ? undefined : dayZRuleMetadata(rules);
  const island = rules?.["island"];
  const platform = platformRule(rules?.["platform"]);
  const dedicated = booleanRule(rules?.["dedicated"]);
  const allowedBuild = unsignedRule(rules?.["allowedBuild"], 65_535);
  const clientPort = portRule(rules?.["clientPort"]);
  const requiredBuild = unsignedRule(rules?.["requiredBuild"], 65_535);
  const requiredVersion = unsignedRule(rules?.["requiredVersion"], 65_535);
  const timeLeft = unsignedRule(rules?.["timeLeft"], 65_535);
  const language = unsignedRule(rules?.["language"], 4_294_967_295);
  return Object.freeze({
    ...base,
    ...(metadata === undefined
      ? {}
      : {
          rulesProtocol: metadata.protocol,
          ...(metadata.description === undefined ? {} : { description: metadata.description }),
          mods: metadata.mods,
          signatures: metadata.signatures,
        }),
    ...(island === undefined ? {} : { island }),
    ...(platform === undefined ? {} : { platform }),
    ...(dedicated === undefined ? {} : { dedicated }),
    ...(allowedBuild === undefined ? {} : { allowedBuild }),
    ...(clientPort === undefined ? {} : { clientPort }),
    ...(requiredBuild === undefined ? {} : { requiredBuild }),
    ...(requiredVersion === undefined ? {} : { requiredVersion }),
    ...(timeLeft === undefined ? {} : { timeLeft }),
    ...(language === undefined ? {} : { language }),
  });
}

/** Queries DayZ Info and Rules while explicitly not requesting its unusable Player listing. */
export async function queryDayZProfile(options: DayZProfileOptions): Promise<DayZProfileResult> {
  return querySteamA2sGame(
    {
      ...options,
      gameName: GAME_REGISTRY.dayz.name,
      playerPolicy: "unsupported",
      queryRules: queryDayZRules,
    },
    ({ server, data, rules }) => ({ server, data: dayZData(data, rules) }),
  );
}
