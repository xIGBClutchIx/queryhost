import { describe, expect, it, vi } from "vitest";

import type { QueryInput } from "../../src/contracts/query.js";
import type { DnsResolver } from "../../src/network/target.js";
import { queryWithDependencies } from "../../src/runtime/client.js";

/** Simulates an untyped JavaScript caller that bypasses the declared input type. */
function untyped(input: object | null | undefined): QueryInput {
  return input as QueryInput;
}

function resolver(): DnsResolver {
  return {
    resolveAddresses: vi.fn<DnsResolver["resolveAddresses"]>(),
    resolveSrv: vi.fn<DnsResolver["resolveSrv"]>(),
  };
}

const INVALID_INPUT = { code: "INVALID_INPUT", message: "The query input is invalid." };

describe("query input boundary", (): void => {
  it.each([
    ["an unknown game ID", { game: "nope", host: "play.example.com" }, "nope"],
    ["an inherited key", { game: "__proto__", host: "play.example.com" }, "__proto__"],
    ["an Object.prototype method", { game: "toString", host: "play.example.com" }, "toString"],
    ["a non-string game", { game: 42, host: "play.example.com" }, 42],
    ["a missing game", { host: "play.example.com" }, undefined],
  ])(
    "returns INVALID_INPUT for %s and echoes the supplied game",
    async (_name, input, game): Promise<void> => {
      const dns = resolver();
      const result = await queryWithDependencies(untyped(input), { resolver: dns, now: () => 0 });

      expect(result).toEqual({
        ok: false,
        game,
        error: INVALID_INPUT,
        durationMs: 0,
        sources: [],
        warnings: [],
      });
      expect(dns.resolveAddresses).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["null", null],
    ["undefined", undefined],
  ])("returns INVALID_INPUT for %s input", async (_name, input): Promise<void> => {
    const result = await queryWithDependencies(untyped(input), { now: () => 0 });

    expect(result).toMatchObject({ ok: false, error: INVALID_INPUT, sources: [] });
    expect(result.game).toBeUndefined();
  });

  it.each([
    ["a non-string host", { game: "rust", host: 42 }],
    ["a missing host", { game: "rust" }],
    ["a non-AbortSignal signal", { game: "rust", host: "play.example.com", signal: {} }],
    ["a non-boolean raw", { game: "rust", host: "play.example.com", raw: "yes" }],
    [
      "auth for a game without credentials",
      { game: "rust", host: "play.example.com", auth: { password: "x" } },
    ],
    ["a non-object auth", { game: "palworld", host: "play.example.com", auth: "secret" }],
    ["a null auth", { game: "palworld", host: "play.example.com", auth: null }],
    ["an array auth", { game: "palworld", host: "play.example.com", auth: ["secret"] }],
    [
      "a token for a password game",
      { game: "palworld", host: "play.example.com", auth: { token: "x" } },
    ],
    [
      "an extra auth key",
      { game: "palworld", host: "play.example.com", auth: { password: "x", user: "root" } },
    ],
    ["an empty password", { game: "palworld", host: "play.example.com", auth: { password: "" } }],
    [
      "a non-string password",
      { game: "palworld", host: "play.example.com", auth: { password: 42 } },
    ],
    [
      "a password with a line break",
      { game: "palworld", host: "play.example.com", auth: { password: "a\nb" } },
    ],
    [
      "an over-long password",
      { game: "palworld", host: "play.example.com", auth: { password: "a".repeat(1_025) } },
    ],
    [
      "a password for a token game",
      { game: "satisfactory", host: "play.example.com", auth: { password: "x" } },
    ],
    [
      "a token with a space",
      { game: "satisfactory", host: "play.example.com", auth: { token: "a b" } },
    ],
    [
      "a token with non-ASCII characters",
      { game: "satisfactory", host: "play.example.com", auth: { token: "tökén" } },
    ],
  ])("returns INVALID_INPUT for %s", async (_name, input): Promise<void> => {
    const dns = resolver();
    const result = await queryWithDependencies(untyped(input), { resolver: dns, now: () => 0 });

    expect(result).toMatchObject({
      ok: false,
      game: input.game,
      error: INVALID_INPUT,
      sources: [],
    });
    expect(dns.resolveAddresses).not.toHaveBeenCalled();
  });
});
