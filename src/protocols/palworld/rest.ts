/** Strict parsers and fixed read-only requests for Palworld's Basic-auth REST API. */

import type { PalworldPlayer } from "../../contracts/games.js";
import type { PinnedAddress, PinnedTarget } from "../../network/target.js";
import type { ExecutionScope } from "../../runtime/execution.js";
import {
  fixedHttpExchange,
  type FixedHttpExchangeOptions,
  type FixedHttpExchangeResult,
  type HttpTransportDependencies,
} from "../../transports/http.js";
import {
  isJsonObject,
  withinJsonBudget,
  type JsonBudget,
  type JsonObject,
  type JsonValue,
} from "../json.js";
import { failPalworld } from "./errors.js";

/**
 * The only paths this module requests. Each is a read-only `GET`; the API's announce, kick, ban,
 * save, shutdown, and settings endpoints are deliberately absent.
 */
const PATHS = Object.freeze({
  info: "/v1/api/info",
  metrics: "/v1/api/metrics",
  players: "/v1/api/players",
} as const);
/** Pocketpair's REST API authenticates every request as the fixed `admin` user. */
const USERNAME = "admin";
const MAX_SMALL_BYTES = 16_384;
const MAX_PLAYERS_BYTES = 262_144;
const MAX_PLAYERS = 1_024;
const MAX_STRING_LENGTH = 4_096;
const JSON_BUDGET: JsonBudget = { maxDepth: 8, maxNodes: 32_768 };

/** `/info` facts; every field is optional because Palworld releases add and drop keys. */
export interface PalworldInfo {
  readonly version?: string;
  readonly serverName?: string;
  readonly description?: string;
  readonly worldGuid?: string;
}

/** `/metrics` facts. */
export interface PalworldMetrics {
  readonly serverFps?: number;
  readonly currentPlayers?: number;
  readonly frameTimeMs?: number;
  readonly maxPlayers?: number;
  readonly uptimeSeconds?: number;
  readonly baseCamps?: number;
  readonly days?: number;
}

/** One parsed endpoint and the request's complete round-trip duration. */
export interface PalworldEndpointResult<T> {
  readonly value: T;
  readonly rttMs: number;
}

/** Inputs for one request against an address from an already validated target. */
export interface PalworldRequestOptions {
  readonly scope: ExecutionScope;
  readonly target: PinnedTarget;
  readonly address: PinnedAddress;
  readonly password: string;
}

/** Injectable HTTP boundary used by deterministic profile tests. */
export interface PalworldQueryDependencies {
  readonly http?: HttpTransportDependencies;
  readonly exchange?: (
    options: FixedHttpExchangeOptions,
    dependencies?: HttpTransportDependencies,
  ) => Promise<FixedHttpExchangeResult>;
}

/** Builds the Basic `Authorization` value; Base64 output keeps any password header-safe. */
export function palworldAuthorization(password: string): string {
  return `Basic ${Buffer.from(`${USERNAME}:${password}`, "utf8").toString("base64")}`;
}

function parseJson(data: Uint8Array): JsonObject {
  let value: JsonValue;
  try {
    // JSON.parse can only produce this recursive value domain; field validation follows.
    value = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(data)) as JsonValue;
  } catch {
    return failPalworld("MALFORMED_RESPONSE");
  }
  return withinJsonBudget(value, JSON_BUDGET) && isJsonObject(value)
    ? value
    : failPalworld("MALFORMED_RESPONSE");
}

function present(object: JsonObject, key: string): JsonValue | undefined {
  const value = Object.hasOwn(object, key) ? object[key] : undefined;
  return value === null ? undefined : value;
}

function text(object: JsonObject, key: string): string | undefined {
  const value = present(object, key);
  if (value === undefined) {
    return undefined;
  }
  return typeof value === "string" && value.length <= MAX_STRING_LENGTH
    ? value
    : failPalworld("MALFORMED_RESPONSE");
}

function count(object: JsonObject, key: string): number | undefined {
  const value = present(object, key);
  if (value === undefined) {
    return undefined;
  }
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0
    ? value
    : failPalworld("MALFORMED_RESPONSE");
}

function measure(object: JsonObject, key: string): number | undefined {
  const value = present(object, key);
  if (value === undefined) {
    return undefined;
  }
  return typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : failPalworld("MALFORMED_RESPONSE");
}

/** Drops undefined entries so each `T | undefined` field becomes an omitted optional one. */
function withoutOmitted<T extends object>(fields: {
  readonly [K in keyof T]-?: T[K] | undefined;
}): T {
  return Object.freeze(
    Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined)),
  ) as T;
}

/** Parses one bounded `/info` body without retaining unknown fields. */
export function parsePalworldInfo(data: Uint8Array): PalworldInfo {
  const root = parseJson(data);
  return withoutOmitted<PalworldInfo>({
    version: text(root, "version"),
    serverName: text(root, "servername"),
    description: text(root, "description"),
    worldGuid: text(root, "worldguid"),
  });
}

/** Parses one bounded `/metrics` body without retaining unknown fields. */
export function parsePalworldMetrics(data: Uint8Array): PalworldMetrics {
  const root = parseJson(data);
  return withoutOmitted<PalworldMetrics>({
    serverFps: count(root, "serverfps"),
    currentPlayers: count(root, "currentplayernum"),
    frameTimeMs: measure(root, "serverframetime"),
    maxPlayers: count(root, "maxplayernum"),
    uptimeSeconds: count(root, "uptime"),
    baseCamps: count(root, "basecampnum"),
    days: count(root, "days"),
  });
}

function player(value: JsonValue): PalworldPlayer {
  if (!isJsonObject(value)) {
    return failPalworld("MALFORMED_RESPONSE");
  }
  const name = text(value, "name");
  if (name === undefined) {
    return failPalworld("MALFORMED_RESPONSE");
  }
  // `ip`, `accountName`, `playerId`, `userId`, and map coordinates are never read, so they cannot
  // reach a result.
  return withoutOmitted<PalworldPlayer>({
    name,
    level: count(value, "level"),
    pingMs: measure(value, "ping"),
    buildingCount: count(value, "building_count"),
  });
}

/** Parses one bounded `/players` body, keeping only display fields of each player. */
export function parsePalworldPlayers(data: Uint8Array): readonly PalworldPlayer[] {
  const players = present(parseJson(data), "players");
  if (!Array.isArray(players) || players.length > MAX_PLAYERS) {
    return failPalworld("MALFORMED_RESPONSE");
  }
  return Object.freeze(players.map(player));
}

async function request<T>(
  options: PalworldRequestOptions,
  path: string,
  maxResponseBytes: number,
  parse: (data: Uint8Array) => T,
  dependencies: PalworldQueryDependencies,
): Promise<PalworldEndpointResult<T>> {
  const response = await (dependencies.exchange ?? fixedHttpExchange)(
    {
      scope: options.scope,
      target: options.target,
      address: options.address,
      protocol: "http",
      path,
      maxResponseBytes,
      authorization: palworldAuthorization(options.password),
    },
    dependencies.http,
  );
  if (response.statusCode === 401 || response.statusCode === 403) {
    return failPalworld("AUTH_FAILED");
  }
  if (response.statusCode < 200 || response.statusCode > 299) {
    return failPalworld("CONNECTION_FAILED");
  }
  return Object.freeze({ value: parse(response.data), rttMs: response.rttMs });
}

export function queryPalworldInfo(
  options: PalworldRequestOptions,
  dependencies: PalworldQueryDependencies = {},
): Promise<PalworldEndpointResult<PalworldInfo>> {
  return request(options, PATHS.info, MAX_SMALL_BYTES, parsePalworldInfo, dependencies);
}

export function queryPalworldMetrics(
  options: PalworldRequestOptions,
  dependencies: PalworldQueryDependencies = {},
): Promise<PalworldEndpointResult<PalworldMetrics>> {
  return request(options, PATHS.metrics, MAX_SMALL_BYTES, parsePalworldMetrics, dependencies);
}

export function queryPalworldPlayers(
  options: PalworldRequestOptions,
  dependencies: PalworldQueryDependencies = {},
): Promise<PalworldEndpointResult<readonly PalworldPlayer[]>> {
  return request(options, PATHS.players, MAX_PLAYERS_BYTES, parsePalworldPlayers, dependencies);
}
