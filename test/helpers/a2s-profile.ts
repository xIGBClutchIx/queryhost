/** Shared deterministic boundaries for independent game-profile tests. */

import { readFile } from "node:fs/promises";

import { vi } from "vitest";

import { canonicalGameId, GAME_REGISTRY } from "../../src/contracts/registry.js";
import type { GameInputId } from "../../src/contracts/query.js";
import type { DnsAddressRecord, DnsResolver } from "../../src/network/target.js";
import type { A2sExchangeDependencies } from "../../src/protocols/a2s/network.js";
import type { QueryDependencies } from "../../src/runtime/client.js";
import type { UdpCollectionOptions, UdpCollectionResult } from "../../src/transports/udp.js";

type A2sFixtureGame =
  | "dont-starve-together"
  | "valheim"
  | "dayz"
  | "project-zomboid"
  | "rust"
  | "seven-days-to-die"
  | "source-engine"
  | "soulmask"
  | "steam-query-port";

const PUBLIC_ADDRESS: DnsAddressRecord = Object.freeze({
  address: "93.184.216.34",
  family: 4,
});

async function fixture(game: A2sFixtureGame, name: string): Promise<Uint8Array> {
  const text = await readFile(new URL(`../fixtures/${game}/${name}.hex`, import.meta.url), "utf8");
  const compact = text.replaceAll(/\s/gu, "");
  if (compact.length === 0 || compact.length % 2 !== 0 || /[^0-9a-f]/iu.test(compact)) {
    throw new Error(`Invalid ${game} hex fixture: ${name}`);
  }
  const bytes = new Uint8Array(compact.length / 2);
  for (let index = 0; index < bytes.length; index += 1) {
    bytes[index] = Number.parseInt(compact.slice(index * 2, index * 2 + 2), 16);
  }
  return bytes;
}

function resolver(addresses: readonly DnsAddressRecord[] = [PUBLIC_ADDRESS]): DnsResolver {
  return {
    resolveAddresses: vi.fn(() => Promise.resolve(addresses)),
    resolveSrv: vi.fn(() => Promise.resolve([])),
  };
}

export function packetType(options: UdpCollectionOptions): number {
  const type = options.request[4];
  if (type === undefined) {
    throw new Error("The A2S request is missing its type byte.");
  }
  return type;
}

function response(
  options: UdpCollectionOptions,
  data: Uint8Array,
  rttMs: number,
): UdpCollectionResult {
  return {
    datagrams: Object.freeze([data]),
    rttMs,
    address: options.address,
    port: options.target.port,
  };
}

function cStringEnd(bytes: Uint8Array, offset: number): number {
  const end = bytes.indexOf(0, offset);
  if (end < 0) {
    throw new Error("Unterminated A2S fixture string.");
  }
  return end + 1;
}

const THE_SHIP_APP_ID = 2400;

/** The registry App ID a shared fixture must advertise to answer as `game`. */
export function appIdOf(game: GameInputId): number | undefined {
  return GAME_REGISTRY[canonicalGameId(game)].steamAppId;
}

/**
 * Rewrites a Source-format Info fixture to advertise another App ID, so one capture can stand in
 * for every game that shares its protocol without tripping the wrong-game check.
 */
export function withSteamAppId(info: Uint8Array, steamAppId: number): Uint8Array {
  const bytes = info.slice();
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  let offset = 6; // split header, type byte, and protocol byte
  for (let field = 0; field < 4; field += 1) {
    offset = cStringEnd(bytes, offset);
  }
  const originalAppId = view.getUint16(offset, true);
  view.setUint16(offset, steamAppId & 0xffff, true);
  offset += 2 + 7; // App ID, then players through VAC
  if (originalAppId === THE_SHIP_APP_ID) {
    offset += 3;
  }
  offset = cStringEnd(bytes, offset); // version
  if (offset >= bytes.length) {
    return bytes;
  }
  const flags = bytes[offset] ?? 0;
  offset += 1;
  if ((flags & 0x80) !== 0) {
    offset += 2;
  }
  if ((flags & 0x10) !== 0) {
    offset += 8;
  }
  if ((flags & 0x40) !== 0) {
    offset = cStringEnd(bytes, offset + 2);
  }
  if ((flags & 0x20) !== 0) {
    offset = cStringEnd(bytes, offset);
  }
  if ((flags & 0x01) !== 0) {
    const gameId = view.getBigUint64(offset, true);
    view.setBigUint64(offset, (gameId & ~0xff_ffffn) | BigInt(steamAppId), true);
  }
  return bytes;
}

/** Fixture exchanges; `steamAppId` makes the Info reply advertise that game instead. */
export async function fixtureA2s(
  game: A2sFixtureGame,
  steamAppId?: number,
): Promise<A2sExchangeDependencies> {
  const [capturedInfo, players] = await Promise.all([
    fixture(game, "info"),
    fixture(game, "players"),
  ]);
  const info = steamAppId === undefined ? capturedInfo : withSteamAppId(capturedInfo, steamAppId);
  const rules = game === "valheim" ? undefined : await fixture(game, "rules");
  return {
    collect(options): Promise<UdpCollectionResult> {
      switch (packetType(options)) {
        case 0x54:
          return Promise.resolve(response(options, info, 8));
        case 0x55:
          return Promise.resolve(response(options, players, 5));
        case 0x56:
          return rules === undefined
            ? Promise.reject(new Error("Valheim Rules must not be queried."))
            : Promise.resolve(response(options, rules, 6));
        default:
          return Promise.reject(new Error("Unexpected A2S request type."));
      }
    },
  };
}

export function dependencies(
  a2s: A2sExchangeDependencies,
  dns: DnsResolver = resolver(),
): QueryDependencies {
  let calls = 0;
  return {
    resolver: dns,
    a2s,
    now(): number {
      calls += 1;
      return calls === 1 ? 100 : 125;
    },
  };
}
