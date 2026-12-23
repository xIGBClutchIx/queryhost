/**
 * Satisfactory profile over its lightweight UDP query, the optional HTTPS health check, and, with
 * an API token, the optional HTTPS `QueryServerState` call.
 */

import type { SatisfactoryData, SatisfactoryRawData } from "../contracts/games.js";
import type {
  QuerySource,
  QuerySourceName,
  QueryWarning,
  ServerInfo,
} from "../contracts/shared.js";
import type { PinnedAddress, PinnedTarget } from "../network/target.js";
import {
  querySatisfactoryHealth,
  querySatisfactoryLightweight,
  querySatisfactoryState,
  type SatisfactoryHealthResult,
  type SatisfactoryStateResult,
  type SatisfactoryLightweightResult,
  type SatisfactoryQueryDependencies,
} from "../protocols/satisfactory/query.js";
import { SatisfactoryProtocolError } from "../protocols/satisfactory/errors.js";
import type { ExecutionScope } from "../runtime/execution.js";
import { raceAttempts } from "../runtime/attempt-race.js";
import { HttpTransportError } from "../transports/http.js";
import { UdpTransportError } from "../transports/udp.js";

const SOURCE_TIMEOUT_MS = 2_000;

export interface SatisfactoryProfileObserver {
  readonly onSourceStarted: (source: QuerySourceName) => void;
  readonly onSourceCompleted: (report: QuerySource) => void;
}

export interface SatisfactoryProfileOptions {
  readonly scope: ExecutionScope;
  readonly target: PinnedTarget;
  readonly mode: "summary" | "full";
  readonly observer: SatisfactoryProfileObserver;
  /** API token for `QueryServerState`; without one that source is `not-requested`. */
  readonly token?: string;
  readonly query?: SatisfactoryQueryDependencies;
  readonly random?: () => number;
}

export interface SatisfactoryProfileResult {
  readonly server: ServerInfo;
  readonly data: SatisfactoryData;
  readonly rawData: SatisfactoryRawData;
  readonly sources: readonly [QuerySource, QuerySource, QuerySource];
  readonly warnings: readonly QueryWarning[];
  readonly partial: boolean;
}

function randomWord(random: () => number): bigint {
  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new SatisfactoryProtocolError("INVALID_INPUT");
  }
  return BigInt(Math.floor(value * 0x1_0000_0000));
}

/** Generates the correlation cookie used to reject unrelated UDP responses. */
export function createSatisfactoryCookie(random: () => number): bigint {
  return (randomWord(random) << 32n) | randomWord(random);
}

function terminationCode(scope: ExecutionScope): "TIMEOUT" | "ABORTED" {
  return scope.getError()?.code === "TIMEOUT" ? "TIMEOUT" : "ABORTED";
}

async function lightweight(
  options: SatisfactoryProfileOptions,
  cookie: bigint,
): Promise<{ readonly result: SatisfactoryLightweightResult; readonly address: PinnedAddress }> {
  options.observer.onSourceStarted("satisfactory-lightweight");
  const { candidate: address, value: result } = await raceAttempts(
    {
      scope: options.scope,
      candidates: options.target.addresses,
      operationTimeoutMs: SOURCE_TIMEOUT_MS,
      source: "satisfactory-lightweight",
      terminated: () => new UdpTransportError(terminationCode(options.scope)),
      empty: () => new Error("Satisfactory target had no validated addresses."),
    },
    (address, operation) =>
      querySatisfactoryLightweight(
        { scope: operation, target: options.target, address },
        cookie,
        options.query,
      ),
  );
  const report: QuerySource = Object.freeze({
    source: "satisfactory-lightweight",
    status: "ok",
    rttMs: result.rttMs,
  });
  options.observer.onSourceCompleted(report);
  return Object.freeze({ result, address });
}

function optionalStatus(error: Error): QuerySource["status"] {
  if (error instanceof HttpTransportError) {
    if (error.code === "TIMEOUT") return "timeout";
    if (error.code === "MALFORMED_RESPONSE" || error.code === "RESPONSE_TOO_LARGE") {
      return "malformed";
    }
  }
  if (error instanceof SatisfactoryProtocolError) return "malformed";
  return "failed";
}

const OPTIONAL_LABELS = {
  "satisfactory-health": "HTTPS health check",
  "satisfactory-state": "HTTPS game state",
} as const;

function warning(report: QuerySource): QueryWarning {
  const label =
    OPTIONAL_LABELS[
      report.source === "satisfactory-state" ? "satisfactory-state" : "satisfactory-health"
    ];
  if (report.status === "timeout") {
    return Object.freeze({
      code: "SOURCE_TIMEOUT",
      message: `The optional Satisfactory ${label} timed out.`,
      source: report.source,
    });
  }
  if (report.status === "malformed") {
    return Object.freeze({
      code: "SOURCE_MALFORMED",
      message: `The optional Satisfactory ${label} returned malformed data.`,
      source: report.source,
    });
  }
  return Object.freeze({
    code: "SOURCE_FAILED",
    message: `The optional Satisfactory ${label} failed.`,
    source: report.source,
  });
}

/**
 * Reports an optional source as soon as it settles, so a sibling that later fails the query or
 * runs to the deadline cannot overwrite provenance that is already final.
 */
function settled<T extends { readonly report: QuerySource }>(
  options: SatisfactoryProfileOptions,
  outcome: T,
): T {
  options.observer.onSourceCompleted(outcome.report);
  return Object.freeze(outcome);
}

async function health(
  options: SatisfactoryProfileOptions,
  address: PinnedAddress,
): Promise<{ readonly result?: SatisfactoryHealthResult; readonly report: QuerySource }> {
  options.observer.onSourceStarted("satisfactory-health");
  const operation = options.scope.createOperation(SOURCE_TIMEOUT_MS, "satisfactory-health");
  try {
    const result = await querySatisfactoryHealth(
      { scope: operation, target: options.target, address },
      options.query,
    );
    return settled(options, {
      result,
      report: Object.freeze({ source: "satisfactory-health", status: "ok", rttMs: result.rttMs }),
    });
  } catch (error) {
    if (options.scope.signal.aborted) throw new HttpTransportError(terminationCode(options.scope));
    const stable = error instanceof Error ? error : new Error("Satisfactory health check failed.");
    return settled(options, {
      report: Object.freeze({ source: "satisfactory-health", status: optionalStatus(stable) }),
    });
  } finally {
    operation.close();
  }
}

async function gameState(
  options: SatisfactoryProfileOptions,
  address: PinnedAddress,
  token: string,
): Promise<{ readonly result?: SatisfactoryStateResult; readonly report: QuerySource }> {
  options.observer.onSourceStarted("satisfactory-state");
  const operation = options.scope.createOperation(SOURCE_TIMEOUT_MS, "satisfactory-state");
  try {
    const result = await querySatisfactoryState(
      { scope: operation, target: options.target, address },
      token,
      options.query,
    );
    return settled(options, {
      result,
      report: Object.freeze({ source: "satisfactory-state", status: "ok", rttMs: result.rttMs }),
    });
  } catch (error) {
    if (options.scope.signal.aborted) throw new HttpTransportError(terminationCode(options.scope));
    // A rejected token fails the query: the caller asked for this source, and a silent partial
    // would hide a wrong or revoked token.
    if (error instanceof SatisfactoryProtocolError && error.code === "AUTH_FAILED") throw error;
    const stable = error instanceof Error ? error : new Error("Satisfactory game state failed.");
    return settled(options, {
      report: Object.freeze({ source: "satisfactory-state", status: optionalStatus(stable) }),
    });
  } finally {
    operation.close();
  }
}

/**
 * Queries one validated Satisfactory server. The token, when given, goes only to the pinned
 * address's `QueryServerState` call.
 */
export async function querySatisfactoryProfile(
  options: SatisfactoryProfileOptions,
): Promise<SatisfactoryProfileResult> {
  const primary = await lightweight(
    options,
    createSatisfactoryCookie(options.random ?? Math.random),
  );
  const lightweightReport: QuerySource = Object.freeze({
    source: "satisfactory-lightweight",
    status: "ok",
    rttMs: primary.result.rttMs,
  });
  let healthResult: SatisfactoryHealthResult | undefined;
  let healthReport: QuerySource;
  let stateResult: SatisfactoryStateResult | undefined;
  let stateReport: QuerySource;
  if (options.mode === "summary" || primary.result.value.state === "loading") {
    healthReport = Object.freeze({ source: "satisfactory-health", status: "not-requested" });
    stateReport = Object.freeze({ source: "satisfactory-state", status: "not-requested" });
    options.observer.onSourceCompleted(healthReport);
    options.observer.onSourceCompleted(stateReport);
  } else {
    const token = options.token;
    const [optional, state] = await Promise.all([
      health(options, primary.address),
      token === undefined
        ? Promise.resolve(
            settled(options, {
              report: Object.freeze({
                source: "satisfactory-state",
                status: "not-requested",
              } as const),
            }),
          )
        : gameState(options, primary.address, token),
    ]);
    healthResult = optional.result;
    healthReport = optional.report;
    stateResult = "result" in state ? state.result : undefined;
    stateReport = state.report;
  }
  const sources: readonly [QuerySource, QuerySource, QuerySource] = Object.freeze([
    lightweightReport,
    healthReport,
    stateReport,
  ]);
  const incomplete = [healthReport, stateReport].filter(
    (report) => report.status !== "ok" && report.status !== "not-requested",
  );
  const warnings: readonly QueryWarning[] =
    incomplete.length === 0
      ? Object.freeze([])
      : Object.freeze([
          Object.freeze({
            code: "PARTIAL_RESULT",
            message: "An optional Satisfactory HTTPS status source did not complete.",
          }),
          ...incomplete.map(warning),
        ]);
  const status = primary.result.value;
  return Object.freeze({
    server: Object.freeze({
      name: status.serverName,
      version: String(status.serverNetCl),
      ...(stateResult === undefined ? {} : { players: stateResult.players }),
      queryRttMs: primary.result.rttMs,
    }),
    data: Object.freeze({
      state: status.state,
      serverNetCl: status.serverNetCl,
      modded: status.modded,
      ...(healthResult === undefined ? {} : { health: healthResult.value.health }),
      ...(stateResult === undefined ? {} : { game: stateResult.value }),
    }),
    rawData: Object.freeze({
      stateCode: status.stateCode,
      serverFlags: status.serverFlags,
      subStates: status.subStates,
      ...(healthResult === undefined ? {} : { health: healthResult.value }),
    }),
    sources,
    warnings,
    partial: warnings.length > 0,
  });
}
