import { readFile } from "node:fs/promises";

import { describe, expect, it } from "vitest";

import { A2sProtocolError } from "../../../src/protocols/a2s/errors.js";
import { dayZRuleMetadata, parseDayZRulesPacket } from "../../../src/protocols/dayz/rules.js";

async function fixture(): Promise<Uint8Array> {
  const text = await readFile(new URL("../../fixtures/dayz/rules.hex", import.meta.url), "utf8");
  return Uint8Array.from(Buffer.from(text.replaceAll(/\s/gu, ""), "hex"));
}

/** Builds a single-page Rules reply whose metadata is escaped as DayZ sends it. */
function singlePage(metadata: readonly number[]): Uint8Array {
  const escaped = metadata.flatMap((byte): number[] =>
    byte === 0x00
      ? [0x01, 0x02]
      : byte === 0x01
        ? [0x01, 0x01]
        : byte === 0xff
          ? [0x01, 0x03]
          : [byte],
  );
  return Uint8Array.from([
    0xff,
    0xff,
    0xff,
    0xff,
    0x45,
    0x01,
    0x00,
    0x01,
    0x01,
    0x00,
    ...escaped,
    0x00,
  ]);
}

describe("DayZ Rules metadata", (): void => {
  it("reassembles escaped pages and keeps direct string rules separate", async (): Promise<void> => {
    const packet = parseDayZRulesPacket(await fixture());
    if (packet.kind !== "data") {
      throw new Error("Expected DayZ Rules data.");
    }

    expect(packet.value).toEqual({
      allowedBuild: "0",
      clientPort: "2302",
      dedicated: "1",
      island: "ChernarusPlus",
      language: "65545",
      platform: "win",
      requiredBuild: "0",
      requiredVersion: "129",
      timeLeft: "15",
    });
    expect(dayZRuleMetadata(packet.value)).toEqual({
      protocol: 2,
      description: "Synthetic DayZ server",
      mods: [
        { name: "Community Framework", workshopId: "1559212036", hash: 1_218_956_183 },
        { name: "Fixture Mod", workshopId: "123456789", hash: 4_294_967_295 },
      ],
      signatures: ["dayz", "fixture"],
    });
  });

  it("rejects inconsistent page metadata before decoding", async (): Promise<void> => {
    const packet = await fixture();
    const secondPageIndex = 91;
    expect(packet[secondPageIndex]).toBe(2);
    packet[secondPageIndex] = 3;

    expect(() => parseDayZRulesPacket(packet)).toThrow(A2sProtocolError);
  });

  it.each([
    ["no DLC", [0x00, 0x00], []],
    ["Livonia (0x01)", [0x01, 0x00], [0x11, 0x22, 0x33, 0x44]],
    ["Sakhal (0x02)", [0x02, 0x00], [0xaa, 0xbb, 0xcc, 0xdd]],
    ["both DLC maps", [0x03, 0x00], [0x11, 0x22, 0x33, 0x44, 0xaa, 0xbb, 0xcc, 0xdd]],
  ] as const)("skips one DLC hash per set bit with %s", (_label, mask, hashes): void => {
    const mod = [0x78, 0x56, 0x34, 0x12, 0x14, 0x04, 0x02, 0x01, 0x00, 0x03, 0x4d, 0x6f, 0x64];
    const packet = parseDayZRulesPacket(
      singlePage([
        0x02,
        0x00,
        ...mask,
        ...hashes,
        0x01,
        ...mod,
        0x01,
        0x04,
        0x64,
        0x61,
        0x79,
        0x7a,
      ]),
    );
    if (packet.kind !== "data") {
      throw new Error("Expected DayZ Rules data.");
    }
    expect(dayZRuleMetadata(packet.value)).toEqual({
      protocol: 2,
      mods: [{ name: "Mod", workshopId: "66052", hash: 0x12_34_56_78 }],
      signatures: ["dayz"],
    });
  });

  it("rejects a DLC mask whose hashes are missing", (): void => {
    expect(() => parseDayZRulesPacket(singlePage([0x02, 0x00, 0x02, 0x00, 0x00, 0x00]))).toThrow(
      A2sProtocolError,
    );
  });
});
