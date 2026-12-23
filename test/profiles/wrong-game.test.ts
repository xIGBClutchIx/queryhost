import { describe, expect, it, vi } from "vitest";

import type { A2sExchangeDependencies } from "../../src/protocols/a2s/network.js";
import { queryWithDependencies } from "../../src/runtime/client.js";
import type { UdpCollectionOptions } from "../../src/transports/udp.js";
import { packetA2s, playersPacket, rulesPacket, sourceInfoPacket } from "../helpers/a2s-packets.js";
import { dependencies, packetType } from "../helpers/a2s-profile.js";

const ICARUS = 1_149_460;
const HUMANITZ = 1_766_060;

function recording(info: Uint8Array): {
  readonly a2s: A2sExchangeDependencies;
  readonly types: number[];
} {
  const base = packetA2s({
    info,
    players: playersPacket([{ name: "Player" }]),
    rules: rulesPacket([["key", "value"]]),
  });
  const types: number[] = [];
  return {
    types,
    a2s: {
      collect: vi.fn((options: UdpCollectionOptions) => {
        types.push(packetType(options));
        return base.collect(options);
      }),
    },
  };
}

describe("named A2S game identity", (): void => {
  it("fails with WRONG_GAME and names the game the server advertises", async (): Promise<void> => {
    const { a2s, types } = recording(
      sourceInfoPacket({ appId: ICARUS & 0xffff, gameId: BigInt(ICARUS) }),
    );
    const result = await queryWithDependencies(
      { game: "humanitz", host: "play.example.com", mode: "full" },
      dependencies(a2s),
    );

    expect(result).toEqual({
      ok: false,
      game: "humanitz",
      error: {
        code: "WRONG_GAME",
        message: "The server advertises Icarus, not the requested game.",
        source: "a2s-info",
        actualGame: "icarus",
      },
      durationMs: 25,
      sources: [{ source: "a2s-info", status: "ok", rttMs: 1 }],
      warnings: [],
    });
    // Player and Rules spend no budget once Info shows the wrong game.
    expect(types).toEqual([0x54]);
  });

  it("compares only the 16-bit Info field when no game ID is advertised", async (): Promise<void> => {
    const matching = await queryWithDependencies(
      { game: "humanitz", host: "play.example.com", mode: "summary" },
      dependencies(recording(sourceInfoPacket({ appId: HUMANITZ & 0xffff })).a2s),
    );
    const other = await queryWithDependencies(
      { game: "humanitz", host: "play.example.com", mode: "summary" },
      dependencies(recording(sourceInfoPacket({ appId: ICARUS & 0xffff })).a2s),
    );

    expect(matching).toMatchObject({ ok: true, data: { appId: HUMANITZ & 0xffff } });
    expect(other).toMatchObject({
      ok: false,
      error: { code: "WRONG_GAME", actualGame: "icarus" },
    });
  });

  it("omits actualGame when the advertised App ID is not registered", async (): Promise<void> => {
    const result = await queryWithDependencies(
      { game: "rust", host: "play.example.com", mode: "summary" },
      dependencies(recording(sourceInfoPacket({ appId: 9_999, gameId: 9_999_999n })).a2s),
    );

    expect(result).toMatchObject({
      ok: false,
      error: {
        code: "WRONG_GAME",
        message: "The server advertises a different Steam game than the one requested.",
        source: "a2s-info",
      },
    });
    expect(result.ok ? undefined : result.error.actualGame).toBeUndefined();
  });

  it("accepts App ID 0, which says nothing about the game", async (): Promise<void> => {
    const result = await queryWithDependencies(
      { game: "rust", host: "play.example.com", mode: "summary" },
      dependencies(recording(sourceInfoPacket({ appId: 0 })).a2s),
    );

    expect(result).toMatchObject({ ok: true, game: "rust" });
  });

  it.each([
    ["hell-let-loose", 686_810],
    ["mordhau", 629_760],
    ["insurgency", 222_880],
    ["day-of-infamy", 447_820],
  ] as const)(
    "accepts %s, whose servers send App ID 0 and the real ID only in the game ID",
    async (game, appId): Promise<void> => {
      const { a2s } = recording(sourceInfoPacket({ appId: 0, gameId: BigInt(appId) }));
      const result = await queryWithDependencies(
        { game, host: "play.example.com", mode: "summary" },
        dependencies(a2s),
      );
      expect(result).toMatchObject({ ok: true, game, data: { appId } });

      const other = recording(sourceInfoPacket({ appId: 0, gameId: BigInt(ICARUS) }));
      const wrong = await queryWithDependencies(
        { game, host: "play.example.com", mode: "summary" },
        dependencies(other.a2s),
      );
      expect(wrong).toMatchObject({
        ok: false,
        error: { code: "WRONG_GAME", actualGame: "icarus" },
      });
    },
  );

  it("never checks the generic profile, which has no App ID", async (): Promise<void> => {
    const result = await queryWithDependencies(
      { game: "a2s", host: "play.example.com", port: 27_015, mode: "summary" },
      dependencies(recording(sourceInfoPacket({ appId: ICARUS & 0xffff })).a2s),
    );

    expect(result).toMatchObject({ ok: true, game: "a2s" });
  });

  it("checks game-specific profiles as well as registry-only ones", async (): Promise<void> => {
    const result = await queryWithDependencies(
      { game: "dayz", host: "play.example.com", mode: "summary" },
      dependencies(recording(sourceInfoPacket({ appId: ICARUS & 0xffff })).a2s),
    );

    expect(result).toMatchObject({
      ok: false,
      game: "dayz",
      error: { code: "WRONG_GAME", actualGame: "icarus" },
    });
  });

  it.each([
    ["a zero 64-bit game ID", "arma-reforger", sourceInfoPacket({ appId: 0, gameId: 0n })],
    ["the 16-bit placeholder 65534", "starbound", sourceInfoPacket({ appId: 0xfffe })],
  ] as const)("treats %s as unknown", async (_label, game, info): Promise<void> => {
    const result = await queryWithDependencies(
      { game, host: "play.example.com", mode: "summary" },
      dependencies(recording(info).a2s),
    );

    expect(result).toMatchObject({ ok: true, game });
  });

  it.each([
    ["dayz", 1_024_020],
    ["counter-strike-2", 4_465_480],
  ] as const)("accepts %s's alternate App ID %i", async (game, appId): Promise<void> => {
    const result = await queryWithDependencies(
      { game, host: "play.example.com", mode: "summary" },
      dependencies(
        recording(sourceInfoPacket({ appId: appId & 0xffff, gameId: BigInt(appId) })).a2s,
      ),
    );

    expect(result).toMatchObject({ ok: true, game });
  });
});
