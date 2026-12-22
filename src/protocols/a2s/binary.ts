/** Bounds-checked little-endian primitives for A2S packet parsers. */

import { decodeTruncatedUtf8OrLatin1 } from "../text.js";
import { failA2s } from "./errors.js";

/**
 * Decodes an A2S string without failing the response.
 *
 * Engines cut A2S strings to byte budgets without respecting character boundaries, so one
 * incomplete multi-byte sequence at the very end is dropped. Servers configured with a legacy code
 * page (Windows-1251 names on Russian Source servers, for example) send bytes that are not UTF-8 at
 * all; those strings decode as Latin-1 so one hostname or player name cannot fail the whole query.
 */
export function decodeA2sUtf8(bytes: Uint8Array): string {
  return decodeTruncatedUtf8OrLatin1(bytes);
}

/** Stateful reader that either consumes a concrete value or fails without advancing past input. */
export class A2sBinaryReader {
  readonly #bytes: Uint8Array;
  readonly #view: DataView;
  #offset = 0;

  public constructor(bytes: Uint8Array) {
    this.#bytes = bytes;
    this.#view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  }

  /** Bytes not yet consumed by the parser. */
  public get remaining(): number {
    return this.#bytes.byteLength - this.#offset;
  }

  /** Reads one unsigned byte. */
  public readUint8(): number {
    this.#require(1);
    const value = this.#view.getUint8(this.#offset);
    this.#offset += 1;
    return value;
  }

  /** Reads one unsigned little-endian 16-bit integer. */
  public readUint16(): number {
    this.#require(2);
    const value = this.#view.getUint16(this.#offset, true);
    this.#offset += 2;
    return value;
  }

  /** Reads one signed little-endian 32-bit integer. */
  public readInt32(): number {
    this.#require(4);
    const value = this.#view.getInt32(this.#offset, true);
    this.#offset += 4;
    return value;
  }

  /** Reads one unsigned little-endian 32-bit integer. */
  public readUint32(): number {
    this.#require(4);
    const value = this.#view.getUint32(this.#offset, true);
    this.#offset += 4;
    return value;
  }

  /** Reads one little-endian 32-bit IEEE 754 value. */
  public readFloat32(): number {
    this.#require(4);
    const value = this.#view.getFloat32(this.#offset, true);
    this.#offset += 4;
    return value;
  }

  /** Reads one unsigned little-endian 64-bit integer without losing precision. */
  public readUint64(): bigint {
    this.#require(8);
    const value = this.#view.getBigUint64(this.#offset, true);
    this.#offset += 8;
    return value;
  }

  /** Reads and copies an exact number of bytes. */
  public readBytes(length: number): Uint8Array {
    if (!Number.isSafeInteger(length) || length < 0) {
      return failA2s("MALFORMED_RESPONSE");
    }
    this.#require(length);
    const value = this.#bytes.slice(this.#offset, this.#offset + length);
    this.#offset += length;
    return value;
  }

  /** Reads raw bytes through the next null terminator. */
  public readStringBytes(maximumBytes?: number): Uint8Array {
    const terminator = this.#bytes.indexOf(0, this.#offset);
    if (
      terminator === -1 ||
      (maximumBytes !== undefined &&
        (!Number.isSafeInteger(maximumBytes) ||
          maximumBytes < 0 ||
          terminator - this.#offset > maximumBytes))
    ) {
      return failA2s("MALFORMED_RESPONSE");
    }

    const encoded = this.#bytes.slice(this.#offset, terminator);
    this.#offset = terminator + 1;
    return encoded;
  }

  /** Reads one null-terminated string, decoded as UTF-8 or else Latin-1. */
  public readString(maximumBytes?: number): string {
    return decodeA2sUtf8(this.readStringBytes(maximumBytes));
  }

  /** Requires that the packet contain no trailing bytes. */
  public expectEnd(): void {
    if (this.remaining !== 0) {
      failA2s("MALFORMED_RESPONSE");
    }
  }

  #require(length: number): void {
    if (this.remaining < length) {
      failA2s("MALFORMED_RESPONSE");
    }
  }
}
