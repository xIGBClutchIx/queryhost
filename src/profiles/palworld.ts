/** Palworld profile over the dedicated server's Basic-auth REST API. */

import type { PalworldData, PalworldPlayer } from "../contracts/games.js";
import type {
  QuerySource,
  QuerySourceName,
  QueryWarning,
  ServerInfo,
} from "../contracts/shared.js";
import type { PinnedAddress, PinnedTarget } from "../network/target.js";
import { PalworldProtocolError } from "../protocols/palworld/errors.js";
import {
  queryPalworldInfo,
  queryPalworldMetrics,
  queryPalworldPlayers,
  type PalworldEndpointResult,
  type PalworldInfo,
  type PalworldMetrics,
  type PalworldQueryDependencies,
} from "../protocols/palworld/rest.js";
import { raceAttempts } from "../runtime/attempt-race.js";
import type { ExecutionScope } from "../runtime/execution.js";
import { HttpTransportError } from "../transports/http.js";

const SOURCE_TIMEOUT_MS = 2_000;

type OptionalSource = "palworld-metrics" | "palworld-players";

const OPTIONAL_LABELS: Readonly<Record<OptionalSource, string>> = {
  "palworld-metrics": "Palworld metrics",
  "palworld-players": "Palworld player list",
};

/** Source lifecycle observer used by whole-query provenance. */
export interface PalworldProfileObserver {
  readonly onSourceStarted: (source: QuerySourceName) => void;
  readonly onSourceCompleted: (report: QuerySource) => void;
}

/** Inputs available after the public layer validates the password and pins the REST destination. */
export interface PalworldProfileOptions {
  readonly scope: ExecutionScope;
  readonly target: PinnedTarget;
  readonly mode: "summary" | "full";
  readonly password: string;
  readonly observer: PalworldProfileObserver;
  readonly query?: PalworldQueryDependencies;
}

/** Fully interpreted Palworld result before the public envelope is added. */
export interface PalworldProfileResult {
  readonly server: ServerInfo;
  readonly data: PalworldData;
  readonly sources: readonly [QuerySource, QuerySource, QuerySource];
  readonly warnings: readonly QueryWarning[];
  readonly partial: boolean;
}

interface Optional<T> {
  readonly value?: T;
  readonly report: QuerySource;
}

function termination(scope: ExecutionScope): HttpTransportError {
  return new HttpTransportError(scope.getError()?.code === "TIMEOUT" ? "TIMEOUT" : "ABORTED");
}

function optionalStatus(error: Error): QuerySource["status"] {
  if (error instanceof HttpTransportError) {
    if (error.code === "TIMEOUT") return "timeout";
    if (error.code === "MALFORMED_RESPONSE" || error.code === "RESPONSE_TOO_LARGE") {
      return "malformed";
    }
  }
  if (error instanceof PalworldProtocolError && error.code === "MALFORMED_RESPONSE") {
    return "malformed";
  }
  return "failed";
}

async function optional<T>(
  options: PalworldProfileOptions,
  address: PinnedAddress,
  source: OptionalSource,
  run: (scope: ExecutionScope, address: PinnedAddress) => Promise<PalworldEndpointResult<T>>,
): Promise<Optional<T>> {
  if (options.mode === "summary") {
    const report: QuerySource = Object.freeze({ source, status: "not-requested" });
    options.observer.onSourceCompleted(report);
    return Object.freeze({ report });
  }
  options.observer.onSourceStarted(source);
  const operation = options.scope.createOperation(SOURCE_TIMEOUT_MS, source);
  let result: Optional<T>;
  try {
    const response = await run(operation, address);
    result = Object.freeze({
      value: response.value,
      report: Object.freeze({ source, status: "ok", rttMs: response.rttMs }),
    });
  } catch (error) {
    if (options.scope.signal.aborted) throw termination(options.scope);
    const stable = error instanceof Error ? error : new Error("Palworld source failed.");
    result = Object.freeze({ report: Object.freeze({ source, status: optionalStatus(stable) }) });
  } finally {
    operation.close();
  }
  options.observer.onSourceCompleted(result.report);
  return result;
}

function sourceWarning(report: QuerySource): QueryWarning | undefined {
  if (report.status === "ok" || report.status === "not-requested") {
    return undefined;
  }
  // Only optional sources produce warnings, so the narrowing below is exhaustive.
  const label =
    OPTIONAL_LABELS[report.source === "palworld-metrics" ? "palworld-metrics" : "palworld-players"];
  if (report.status === "timeout") {
    return Object.freeze({
      code: "SOURCE_TIMEOUT",
      message: `The optional ${label} timed out.`,
      source: report.source,
    });
  }
  if (report.status === "malformed") {
    return Object.freeze({
      code: "SOURCE_MALFORMED",
      message: `The optional ${label} returned malformed data.`,
      source: report.source,
    });
  }
  return Object.freeze({
    code: "SOURCE_FAILED",
    message: `The optional ${label} failed.`,
    source: report.source,
  });
}

function serverInfo(
  info: PalworldInfo,
  metrics: PalworldMetrics | undefined,
  rttMs: number,
): ServerInfo {
  const online = metrics?.currentPlayers;
  const max = metrics?.maxPlayers;
  return Object.freeze({
    ...(info.serverName === undefined ? {} : { name: info.serverName }),
    ...(info.version === undefined ? {} : { version: info.version }),
    // A REST answer proves the admin password, not whether players need a join password.
    ...(online === undefined
      ? {}
      : { players: Object.freeze({ online, ...(max === undefined ? {} : { max }) }) }),
    queryRttMs: rttMs,
  });
}

function gameData(
  info: PalworldInfo,
  metrics: PalworldMetrics | undefined,
  players: readonly PalworldPlayer[] | undefined,
): PalworldData {
  return Object.freeze({
    ...(info.description === undefined ? {} : { description: info.description }),
    ...(info.worldGuid === undefined ? {} : { worldGuid: info.worldGuid }),
    ...(metrics?.serverFps === undefined ? {} : { serverFps: metrics.serverFps }),
    ...(metrics?.frameTimeMs === undefined ? {} : { frameTimeMs: metrics.frameTimeMs }),
    ...(metrics?.uptimeSeconds === undefined ? {} : { uptimeSeconds: metrics.uptimeSeconds }),
    ...(metrics?.days === undefined ? {} : { days: metrics.days }),
    ...(metrics?.baseCamps === undefined ? {} : { baseCamps: metrics.baseCamps }),
    ...(players === undefined ? {} : { players }),
  });
}

/**
 * Queries Palworld's REST API: `/info` is required and races validated addresses; in full mode
 * `/metrics` and `/players` then run concurrently against the address that answered.
 */
export async function queryPalworldProfile(
  options: PalworldProfileOptions,
): Promise<PalworldProfileResult> {
  options.observer.onSourceStarted("palworld-info");
  const request = (scope: ExecutionScope, address: PinnedAddress) => ({
    scope,
    target: options.target,
    address,
    password: options.password,
  });
  const { candidate: address, value: info } = await raceAttempts(
    {
      scope: options.scope,
      candidates: options.target.addresses,
      operationTimeoutMs: SOURCE_TIMEOUT_MS,
      source: "palworld-info",
      terminated: () => termination(options.scope),
      empty: () => new HttpTransportError("CONNECTION_FAILED"),
    },
    (candidate, operation) => queryPalworldInfo(request(operation, candidate), options.query),
  );
  const infoReport: QuerySource = Object.freeze({
    source: "palworld-info",
    status: "ok",
    rttMs: info.rttMs,
  });
  options.observer.onSourceCompleted(infoReport);

  const [metrics, players] = await Promise.all([
    optional(options, address, "palworld-metrics", (scope, pinned) =>
      queryPalworldMetrics(request(scope, pinned), options.query),
    ),
    optional(options, address, "palworld-players", (scope, pinned) =>
      queryPalworldPlayers(request(scope, pinned), options.query),
    ),
  ]);
  const sourceWarnings = [sourceWarning(metrics.report), sourceWarning(players.report)].filter(
    (warning): warning is QueryWarning => warning !== undefined,
  );
  const warnings: readonly QueryWarning[] = Object.freeze(
    sourceWarnings.length === 0
      ? []
      : [
          Object.freeze({
            code: "PARTIAL_RESULT",
            message: "An optional Palworld source did not complete.",
          } as const),
          ...sourceWarnings,
        ],
  );
  return Object.freeze({
    server: serverInfo(info.value, metrics.value, info.rttMs),
    data: gameData(info.value, metrics.value, players.value),
    sources: Object.freeze([infoReport, metrics.report, players.report] as const),
    warnings,
    partial: warnings.length > 0,
  });
}
