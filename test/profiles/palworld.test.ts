import { readFileSync } from "node:fs";

import { describe, expect, it, vi } from "vitest";

import type { QueryInput } from "../../src/contracts/query.js";
import type { DnsAddressRecord, DnsResolver } from "../../src/network/target.js";
import {
  palworldAuthorization,
  parsePalworldMetrics,
  parsePalworldPlayers,
  type PalworldQueryDependencies,
} from "../../src/protocols/palworld/rest.js";
import { PalworldProtocolError } from "../../src/protocols/palworld/errors.js";
import { queryWithDependencies, type QueryDependencies } from "../../src/runtime/client.js";
import {
  HttpTransportError,
  type FixedHttpExchangeOptions,
  type FixedHttpExchangeResult,
} from "../../src/transports/http.js";

const PUBLIC_ADDRESS: DnsAddressRecord = Object.freeze({ address: "93.184.216.34", family: 4 });
const PASSWORD = "hunter2-Δ";
const fixture = (name: string): string =>
  readFileSync(new URL(`../fixtures/palworld/${name}.json`, import.meta.url), "utf8");
const BODIES: Readonly<Record<string, string>> = {
  "/v1/api/info": fixture("info"),
  "/v1/api/metrics": fixture("metrics"),
  "/v1/api/players": fixture("players"),
};

function resolver(): DnsResolver {
  return {
    resolveAddresses: vi.fn((): Promise<readonly DnsAddressRecord[]> =>
      Promise.resolve([PUBLIC_ADDRESS]),
    ),
    resolveSrv: vi.fn((): Promise<readonly []> => Promise.resolve([])),
  };
}

function dependencies(palworld: PalworldQueryDependencies, dns = resolver()): QueryDependencies {
  return { resolver: dns, palworld, now: (): number => 0 };
}

function response(
  options: FixedHttpExchangeOptions,
  body: string,
  statusCode = 200,
): FixedHttpExchangeResult {
  return Object.freeze({
    statusCode,
    data: new TextEncoder().encode(body),
    rttMs: 9,
    address: options.address,
    port: options.target.port,
  });
}

/** Serves each path from `bodies`, or answers with `status` for paths it maps to a number. */
function server(overrides: Readonly<Record<string, string | number | Error>> = {}): {
  readonly exchange: NonNullable<PalworldQueryDependencies["exchange"]>;
  readonly requests: FixedHttpExchangeOptions[];
} {
  const requests: FixedHttpExchangeOptions[] = [];
  const exchange: NonNullable<PalworldQueryDependencies["exchange"]> = (options) => {
    requests.push(options);
    const override = overrides[options.path];
    if (override instanceof Error) return Promise.reject(override);
    if (typeof override === "number") return Promise.resolve(response(options, "", override));
    return Promise.resolve(response(options, override ?? BODIES[options.path] ?? "", 200));
  };
  return { exchange, requests };
}

function input(overrides: Partial<QueryInput<"palworld">> = {}): QueryInput<"palworld"> {
  return { game: "palworld", host: "play.example.com", auth: { password: PASSWORD }, ...overrides };
}

describe("Palworld game profile", (): void => {
  it("queries info, metrics, and players with Basic auth on the REST port", async (): Promise<void> => {
    const { exchange, requests } = server();
    const result = await queryWithDependencies(input({ raw: true }), dependencies({ exchange }));

    expect(requests.map((request) => request.path).sort()).toEqual([
      "/v1/api/info",
      "/v1/api/metrics",
      "/v1/api/players",
    ]);
    for (const request of requests) {
      expect(request).toMatchObject({
        protocol: "http",
        target: { hostname: "play.example.com", port: 8212 },
        address: PUBLIC_ADDRESS,
        authorization: `Basic ${Buffer.from(`admin:${PASSWORD}`, "utf8").toString("base64")}`,
      });
      expect(request.method).toBeUndefined();
    }
    expect(result).toEqual({
      ok: true,
      game: "palworld",
      server: {
        name: "Pal Island | PvE",
        version: "v0.6.1.0",
        players: { online: 2, max: 32 },
        queryRttMs: 9,
      },
      data: {
        description: "Friendly PvE world.",
        worldGuid: "A7E97BAA767DB9029EF013BB71E993A0",
        serverFps: 57,
        frameTimeMs: 16.7671,
        uptimeSeconds: 3600,
        days: 41,
        baseCamps: 12,
        players: [
          { name: "Ada", level: 42, pingMs: 31.5, buildingCount: 119 },
          { name: "Linus", level: 7, pingMs: 12, buildingCount: 0 },
        ],
      },
      sources: [
        { source: "palworld-info", status: "ok", rttMs: 9 },
        { source: "palworld-metrics", status: "ok", rttMs: 9 },
        { source: "palworld-players", status: "ok", rttMs: 9 },
      ],
      partial: false,
      warnings: [],
      durationMs: 0,
    });
  });

  it("never returns player IPs, account IDs, positions, or the password", async (): Promise<void> => {
    const { exchange } = server();
    const result = await queryWithDependencies(input({ raw: true }), dependencies({ exchange }));
    const serialized = JSON.stringify(result);

    for (const secret of [
      "198.51.100.7",
      "ada_platform",
      "steam_76561190000000001",
      "AFAFD830",
      "-12345.6",
      PASSWORD,
      palworldAuthorization(PASSWORD).slice(6),
    ]) {
      expect(serialized).not.toContain(secret);
    }
  });

  it("asks only for info in summary mode", async (): Promise<void> => {
    const { exchange, requests } = server();
    const result = await queryWithDependencies(
      input({ mode: "summary" }),
      dependencies({ exchange }),
    );

    expect(requests.map((request) => request.path)).toEqual(["/v1/api/info"]);
    expect(result).toMatchObject({
      ok: true,
      server: { name: "Pal Island | PvE", version: "v0.6.1.0" },
      sources: [
        { source: "palworld-info", status: "ok" },
        { source: "palworld-metrics", status: "not-requested" },
        { source: "palworld-players", status: "not-requested" },
      ],
      partial: false,
    });
    expect(result.ok && result.server.players).toBe(undefined);
  });

  it("fails with AUTH_REQUIRED before any network work when auth is missing", async (): Promise<void> => {
    const { exchange, requests } = server();
    const dns = resolver();
    const untyped = { game: "palworld", host: "play.example.com" } as QueryInput;
    const result = await queryWithDependencies(untyped, dependencies({ exchange }, dns));

    expect(result).toEqual({
      ok: false,
      game: "palworld",
      error: { code: "AUTH_REQUIRED", message: "Palworld needs the server's credentials in auth." },
      durationMs: 0,
      sources: [],
      warnings: [],
    });
    expect(requests).toHaveLength(0);
    expect(dns.resolveAddresses).not.toHaveBeenCalled();
  });

  it.each([401, 403])(
    "maps a %i answer to AUTH_FAILED without echoing the password",
    async (status): Promise<void> => {
      const { exchange, requests } = server({ "/v1/api/info": status });
      const result = await queryWithDependencies(input(), dependencies({ exchange }));

      expect(result).toEqual({
        ok: false,
        game: "palworld",
        error: {
          code: "AUTH_FAILED",
          message: "The Palworld server rejected the password.",
          source: "palworld-info",
        },
        durationMs: 0,
        sources: [{ source: "palworld-info", status: "failed" }],
        warnings: [],
      });
      expect(requests).toHaveLength(1);
      expect(JSON.stringify(result)).not.toContain(PASSWORD);
    },
  );

  it("reports other error statuses and transport failures on the info source", async (): Promise<void> => {
    const notFound = await queryWithDependencies(
      input(),
      dependencies(server({ "/v1/api/info": 404 })),
    );
    expect(notFound).toMatchObject({
      ok: false,
      error: { code: "CONNECTION_FAILED", source: "palworld-info" },
    });

    const refused = await queryWithDependencies(
      input(),
      dependencies(server({ "/v1/api/info": new HttpTransportError("CONNECTION_FAILED") })),
    );
    expect(refused).toMatchObject({
      ok: false,
      error: { code: "CONNECTION_FAILED", source: "palworld-info" },
    });
  });

  it("keeps the info result when optional sources fail", async (): Promise<void> => {
    const result = await queryWithDependencies(
      input(),
      dependencies(
        server({
          "/v1/api/metrics": new HttpTransportError("TIMEOUT"),
          "/v1/api/players": '{"players":[{"level":3}]}',
        }),
      ),
    );

    expect(result).toMatchObject({
      ok: true,
      partial: true,
      sources: [
        { source: "palworld-info", status: "ok" },
        { source: "palworld-metrics", status: "timeout" },
        { source: "palworld-players", status: "malformed" },
      ],
      warnings: [
        { code: "PARTIAL_RESULT" },
        { code: "SOURCE_TIMEOUT", source: "palworld-metrics" },
        { code: "SOURCE_MALFORMED", source: "palworld-players" },
      ],
    });
    if (!result.ok || result.game !== "palworld") throw new Error("Expected Palworld success.");
    expect(result.data.players).toBeUndefined();
    expect(result.server.players).toBeUndefined();
  });

  it("keeps a confirmed empty player list", async (): Promise<void> => {
    const result = await queryWithDependencies(
      input(),
      dependencies(server({ "/v1/api/players": '{"players":[]}' })),
    );
    if (!result.ok || result.game !== "palworld") throw new Error("Expected Palworld success.");
    expect(result.data.players).toEqual([]);
  });

  it("rejects malformed info as MALFORMED_RESPONSE", async (): Promise<void> => {
    const result = await queryWithDependencies(
      input(),
      dependencies(server({ "/v1/api/info": '{"servername":42}' })),
    );
    expect(result).toMatchObject({
      ok: false,
      error: { code: "MALFORMED_RESPONSE", source: "palworld-info" },
    });
  });
});

describe("Palworld REST parsers", (): void => {
  const bytes = (text: string): Uint8Array => new TextEncoder().encode(text);

  it("omits absent and null fields instead of inventing values", (): void => {
    expect(parsePalworldMetrics(bytes('{"serverfps":null,"maxplayernum":16}'))).toEqual({
      maxPlayers: 16,
    });
    expect(parsePalworldPlayers(bytes('{"players":[{"name":"Ada"}]}'))).toEqual([{ name: "Ada" }]);
  });

  it.each([
    ["a non-object body", "[]"],
    ["invalid JSON", "{"],
    ["a negative count", '{"currentplayernum":-1}'],
    ["a fractional count", '{"days":1.5}'],
    ["a non-finite frame time", '{"serverframetime":"fast"}'],
  ])("rejects %s", (_name, body): void => {
    expect(() => parsePalworldMetrics(bytes(body))).toThrow(PalworldProtocolError);
  });

  it("rejects a missing or oversized player list", (): void => {
    expect(() => parsePalworldPlayers(bytes("{}"))).toThrow(PalworldProtocolError);
    const many = JSON.stringify({ players: Array.from({ length: 1_025 }, () => ({ name: "x" })) });
    expect(() => parsePalworldPlayers(bytes(many))).toThrow(PalworldProtocolError);
  });

  it("encodes the password as UTF-8 inside header-safe Basic credentials", (): void => {
    expect(palworldAuthorization("pa:ss\u00e9")).toBe(
      `Basic ${Buffer.from("admin:pa:ss\u00e9", "utf8").toString("base64")}`,
    );
    expect(palworldAuthorization("x")).toMatch(/^Basic [A-Za-z0-9+/=]+$/u);
  });
});
