import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import type { DnsAddressRecord, DnsResolver } from "../../src/network/target.js";
import type { SatisfactoryQueryDependencies } from "../../src/protocols/satisfactory/query.js";
import { querySatisfactoryProfile } from "../../src/profiles/satisfactory.js";
import { queryWithDependencies, type QueryDependencies } from "../../src/runtime/client.js";
import { createExecutionContext } from "../../src/runtime/execution.js";
import { HttpTransportError } from "../../src/transports/http.js";
import { UdpTransportError } from "../../src/transports/udp.js";

const ADDRESS: DnsAddressRecord = Object.freeze({ address: "93.184.216.34", family: 4 });
const LIGHTWEIGHT = Uint8Array.from(
  Buffer.from(
    readFileSync(
      new URL("../fixtures/satisfactory/lightweight.hex", import.meta.url),
      "utf8",
    ).trim(),
    "hex",
  ),
);
const TOKEN = "ewoJInBsIjogIkFQSVRva2VuIgp9.4D2E7F1B3C5A6908";
const STATE = new TextEncoder().encode(
  readFileSync(new URL("../fixtures/satisfactory/server-state.json", import.meta.url), "utf8"),
);
const HEALTH = new TextEncoder().encode(
  readFileSync(new URL("../fixtures/satisfactory/health.json", import.meta.url), "utf8"),
);

function resolver(addresses: readonly DnsAddressRecord[] = [ADDRESS]): DnsResolver {
  return {
    resolveAddresses: vi.fn(() => Promise.resolve(addresses)),
    resolveSrv: vi.fn(() => Promise.resolve([])),
  };
}

function dependencies(
  satisfactory: SatisfactoryQueryDependencies,
  addresses: readonly DnsAddressRecord[] = [ADDRESS],
): QueryDependencies {
  const words = [0x0102_0304, 0x0506_0708];
  let word = 0;
  let clock = 0;
  return {
    satisfactory,
    resolver: resolver(addresses),
    random(): number {
      const value = words[word];
      word += 1;
      return (value ?? 0) / 0x1_0000_0000;
    },
    now(): number {
      clock += 25;
      return clock;
    },
  };
}

function successful(): SatisfactoryQueryDependencies {
  return {
    udpExchange(options) {
      expect(options.target.port).toBe(7777);
      expect(Buffer.from(options.request).toString("hex")).toBe("d5f60001080706050403020101");
      return Promise.resolve({
        data: LIGHTWEIGHT,
        rttMs: 7,
        address: options.address,
        port: options.target.port,
      });
    },
    httpExchange(options) {
      expect(options).toMatchObject({
        protocol: "https",
        path: "/api/v1",
        method: "POST",
        contentType: "application/json",
        tlsCertificatePolicy: "disabled",
      });
      expect(new TextDecoder().decode(options.body)).toBe(
        '{"function":"HealthCheck","data":{"clientCustomData":""}}',
      );
      return Promise.resolve({
        statusCode: 200,
        data: HEALTH,
        rttMs: 13,
        address: options.address,
        port: options.target.port,
      });
    },
  };
}

describe("Satisfactory game profile", (): void => {
  it.each(["ABORTED", "TIMEOUT"] as const)(
    "preserves HTTPS transport attribution when health is interrupted by %s",
    async (code): Promise<void> => {
      vi.useFakeTimers();
      const controller = new AbortController();
      const scope = createExecutionContext({ timeoutMs: 50, signal: controller.signal });
      const completed = vi.fn();
      const words = [0x0102_0304, 0x0506_0708];
      let nextWord = 0;
      try {
        const result = querySatisfactoryProfile({
          scope,
          target: { hostname: "play.example.com", port: 7777, addresses: [ADDRESS] },
          mode: "full",
          random: () => (words[nextWord++] ?? 0) / 0x1_0000_0000,
          observer: { onSourceStarted: vi.fn(), onSourceCompleted: completed },
          query: {
            udpExchange(options) {
              return Promise.resolve({
                data: LIGHTWEIGHT,
                rttMs: 7,
                address: options.address,
                port: options.target.port,
              });
            },
            httpExchange() {
              if (code === "ABORTED") controller.abort();
              else vi.advanceTimersByTime(50);
              return Promise.reject(new HttpTransportError(code));
            },
          },
        });
        await expect(result).rejects.toMatchObject({
          name: "HttpTransportError",
          code,
          message: new HttpTransportError(code).message,
        });
        // Without a token the state source settles as not-requested while health is still running.
        expect(completed.mock.calls).toEqual([
          [{ source: "satisfactory-lightweight", status: "ok", rttMs: 7 }],
          [{ source: "satisfactory-state", status: "not-requested" }],
        ]);
      } finally {
        scope.close();
        vi.useRealTimers();
      }
    },
  );

  it("merges the required lightweight state with optional credential-free health", async (): Promise<void> => {
    const result = await queryWithDependencies(
      { game: "satisfactory", host: "play.example.com", raw: true },
      dependencies(successful()),
    );
    expect(result).toEqual({
      ok: true,
      game: "satisfactory",
      server: { name: "Factory α", version: "12345678", queryRttMs: 7 },
      data: { state: "playing", serverNetCl: 12_345_678, modded: true, health: "healthy" },
      rawData: {
        stateCode: 3,
        serverFlags: "1",
        subStates: [
          { id: 0, version: 0x1234 },
          { id: 1, version: 2 },
          { id: 3, version: 65_535 },
        ],
        health: { health: "healthy", serverCustomData: "" },
      },
      sources: [
        { source: "satisfactory-lightweight", status: "ok", rttMs: 7 },
        { source: "satisfactory-health", status: "ok", rttMs: 13 },
        { source: "satisfactory-state", status: "not-requested" },
      ],
      warnings: [],
      partial: false,
      durationMs: 25,
    });
  });

  it("skips HTTPS in summary mode without inventing health", async (): Promise<void> => {
    const query = successful();
    const httpExchange = vi.fn(query.httpExchange);
    const result = await queryWithDependencies(
      { game: "satisfactory", host: "play.example.com", raw: true, mode: "summary" },
      dependencies({ ...query, httpExchange }),
    );
    expect(httpExchange).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      ok: true,
      data: { state: "playing" },
      sources: [
        { source: "satisfactory-lightweight", status: "ok" },
        { source: "satisfactory-health", status: "not-requested" },
        { source: "satisfactory-state", status: "not-requested" },
      ],
      warnings: [],
      partial: false,
    });
    if (result.ok && result.game === "satisfactory") {
      expect(result.data.health).toBeUndefined();
      expect(result.rawData?.health).toBeUndefined();
    }
  });

  it("skips HTTPS while lightweight status reports loading", async (): Promise<void> => {
    const loading = Uint8Array.from(LIGHTWEIGHT);
    loading[12] = 2;
    const query = successful();
    const httpExchange = vi.fn(query.httpExchange);
    const result = await queryWithDependencies(
      { game: "satisfactory", host: "play.example.com", raw: true },
      dependencies({
        ...query,
        udpExchange(options) {
          return Promise.resolve({
            data: loading,
            rttMs: 7,
            address: options.address,
            port: options.target.port,
          });
        },
        httpExchange,
      }),
    );
    expect(httpExchange).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      ok: true,
      data: { state: "loading" },
      sources: [
        { source: "satisfactory-lightweight", status: "ok" },
        { source: "satisfactory-health", status: "not-requested" },
        { source: "satisfactory-state", status: "not-requested" },
      ],
      partial: false,
    });
  });

  it("retains required status when optional HTTPS times out", async (): Promise<void> => {
    const query = successful();
    const result = await queryWithDependencies(
      { game: "satisfactory", host: "play.example.com", raw: true },
      dependencies({
        ...query,
        httpExchange: () => Promise.reject(new HttpTransportError("TIMEOUT")),
      }),
    );
    expect(result).toMatchObject({
      ok: true,
      sources: [
        { source: "satisfactory-lightweight", status: "ok" },
        { source: "satisfactory-health", status: "timeout" },
        { source: "satisfactory-state", status: "not-requested" },
      ],
      warnings: [
        { code: "PARTIAL_RESULT" },
        { code: "SOURCE_TIMEOUT", source: "satisfactory-health" },
      ],
      partial: true,
    });
  });

  it("calls QueryServerState with the token as a Bearer credential", async (): Promise<void> => {
    const query = successful();
    const calls: string[] = [];
    const result = await queryWithDependencies(
      { game: "satisfactory", host: "play.example.com", auth: { token: TOKEN } },
      dependencies({
        ...query,
        httpExchange(options) {
          const body = new TextDecoder().decode(options.body);
          calls.push(body);
          if (body.includes("HealthCheck")) {
            expect(options.authorization).toBeUndefined();
            return query.httpExchange?.(options) ?? Promise.reject(new Error("missing"));
          }
          expect(body).toBe('{"function":"QueryServerState"}');
          expect(options).toMatchObject({
            protocol: "https",
            path: "/api/v1",
            method: "POST",
            tlsCertificatePolicy: "disabled",
            authorization: `Bearer ${TOKEN}`,
            target: { port: 7777 },
          });
          return Promise.resolve({
            statusCode: 200,
            data: STATE,
            rttMs: 15,
            address: options.address,
            port: options.target.port,
          });
        },
      }),
    );
    expect(calls).toHaveLength(2);
    expect(result).toMatchObject({
      ok: true,
      server: { name: "Factory α", players: { online: 3, max: 8 } },
      data: {
        state: "playing",
        health: "healthy",
        game: {
          sessionName: "Northern Forest",
          techTier: 4,
          activeSchematic: "Schematic_4-2",
          gamePhase: "GP_Project_Assembly_Phase_1",
          running: true,
          paused: false,
          durationSeconds: 86_400,
          tickRate: 29.5,
        },
      },
      sources: [
        { source: "satisfactory-lightweight", status: "ok" },
        { source: "satisfactory-health", status: "ok" },
        { source: "satisfactory-state", status: "ok", rttMs: 15 },
      ],
      partial: false,
    });
    expect(JSON.stringify(result)).not.toContain(TOKEN);
  });

  it.each([401, 403])(
    "fails with AUTH_FAILED when the token is rejected with %i",
    async (status): Promise<void> => {
      const query = successful();
      const result = await queryWithDependencies(
        { game: "satisfactory", host: "play.example.com", auth: { token: TOKEN } },
        dependencies({
          ...query,
          httpExchange(options) {
            if (new TextDecoder().decode(options.body).includes("HealthCheck")) {
              return query.httpExchange?.(options) ?? Promise.reject(new Error("missing"));
            }
            return Promise.resolve({
              statusCode: status,
              data: new TextEncoder().encode('{"errorCode":"insufficient_scope"}'),
              rttMs: 15,
              address: options.address,
              port: options.target.port,
            });
          },
        }),
      );
      expect(result).toMatchObject({
        ok: false,
        error: {
          code: "AUTH_FAILED",
          message: "The Satisfactory server rejected the API token.",
          source: "satisfactory-state",
        },
      });
      // Health finished before the token was rejected, so it keeps its own status and RTT.
      expect(result.sources).toContainEqual({
        source: "satisfactory-health",
        status: "ok",
        rttMs: 13,
      });
      expect(JSON.stringify(result)).not.toContain(TOKEN);
    },
  );

  it("keeps the result partial when the game state is malformed or fails", async (): Promise<void> => {
    const query = successful();
    const result = await queryWithDependencies(
      { game: "satisfactory", host: "play.example.com", auth: { token: TOKEN } },
      dependencies({
        ...query,
        httpExchange(options) {
          if (new TextDecoder().decode(options.body).includes("HealthCheck")) {
            return query.httpExchange?.(options) ?? Promise.reject(new Error("missing"));
          }
          return Promise.resolve({
            statusCode: 200,
            data: new TextEncoder().encode('{"data":{"serverGameState":{"techTier":"4"}}}'),
            rttMs: 15,
            address: options.address,
            port: options.target.port,
          });
        },
      }),
    );
    expect(result).toMatchObject({
      ok: true,
      partial: true,
      sources: [
        { source: "satisfactory-lightweight", status: "ok" },
        { source: "satisfactory-health", status: "ok" },
        { source: "satisfactory-state", status: "malformed" },
      ],
      warnings: [
        { code: "PARTIAL_RESULT" },
        { code: "SOURCE_MALFORMED", source: "satisfactory-state" },
      ],
    });
    if (!result.ok || result.game !== "satisfactory") throw new Error("Expected success.");
    expect(result.data.game).toBeUndefined();
    expect(result.server.players).toBeUndefined();
  });

  it("does not send the token in summary mode", async (): Promise<void> => {
    const query = successful();
    const httpExchange = vi.fn(query.httpExchange);
    const result = await queryWithDependencies(
      { game: "satisfactory", host: "play.example.com", mode: "summary", auth: { token: TOKEN } },
      dependencies({ ...query, httpExchange }),
    );
    expect(httpExchange).not.toHaveBeenCalled();
    expect(result).toMatchObject({
      ok: true,
      sources: [
        { source: "satisfactory-lightweight", status: "ok" },
        { source: "satisfactory-health", status: "not-requested" },
        { source: "satisfactory-state", status: "not-requested" },
      ],
    });
  });

  it("maps a required lightweight timeout to stable provenance", async (): Promise<void> => {
    const result = await queryWithDependencies(
      { game: "satisfactory", host: "play.example.com", raw: true },
      dependencies({ udpExchange: () => Promise.reject(new UdpTransportError("TIMEOUT")) }),
    );
    expect(result).toEqual({
      ok: false,
      game: "satisfactory",
      error: {
        code: "TIMEOUT",
        message: "The UDP exchange timed out.",
        source: "satisfactory-lightweight",
      },
      durationMs: 25,
      sources: [{ source: "satisfactory-lightweight", status: "timeout" }],
      warnings: [],
    });
  });
});
