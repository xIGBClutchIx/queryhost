/** Stable failures produced by Palworld's REST API. */

import type { QueryErrorCode } from "../../contracts/shared.js";

export type PalworldProtocolErrorCode = Extract<
  QueryErrorCode,
  "AUTH_FAILED" | "CONNECTION_FAILED" | "MALFORMED_RESPONSE"
>;

const MESSAGES: Readonly<Record<PalworldProtocolErrorCode, string>> = {
  AUTH_FAILED: "The Palworld server rejected the password.",
  CONNECTION_FAILED: "The Palworld REST API answered with an error status.",
  MALFORMED_RESPONSE: "The Palworld REST response was malformed.",
};

/** Protocol error that can be mapped without exposing request or parser details. */
export class PalworldProtocolError extends Error {
  public override readonly name = "PalworldProtocolError";
  public readonly code: PalworldProtocolErrorCode;

  public constructor(code: PalworldProtocolErrorCode) {
    super(MESSAGES[code]);
    this.code = code;
  }
}

export function failPalworld(code: PalworldProtocolErrorCode): never {
  throw new PalworldProtocolError(code);
}
