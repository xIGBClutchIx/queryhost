/** Shared bounded network exchange used by every A2S request family. */

import type { PinnedAddress, PinnedTarget } from "../../network/target.js";
import type { ExecutionScope } from "../../runtime/execution.js";
import {
  udpCollect,
  type UdpCollectionOptions,
  type UdpCollectionResult,
} from "../../transports/udp.js";
import {
  A2S_MAX_COLLECTION_BYTES,
  A2S_MAX_DATAGRAM_BYTES,
  A2S_MAX_DATAGRAMS,
  isA2sResponseComplete,
  reconstructA2sResponse,
} from "./split.js";

/** Dependencies required to perform one A2S request and collect its response datagrams. */
export interface A2sExchangeDependencies {
  collect(options: UdpCollectionOptions): Promise<UdpCollectionResult>;
}

/** Validated destination and execution scope shared by direct A2S source queries. */
export interface A2sQueryOptions {
  readonly scope: ExecutionScope;
  readonly target: PinnedTarget;
  readonly address: PinnedAddress;
}

/** Reconstructed A2S response and complete request round-trip duration. */
export interface A2sExchangeResult {
  readonly data: Uint8Array;
  readonly rttMs: number;
}

const DEFAULT_DEPENDENCIES: A2sExchangeDependencies = { collect: udpCollect };

const CHALLENGE_PACKET_BYTES = 9;
const S2C_CHALLENGE = 0x41;

/** Reads the token from a lone, exact single-packet challenge datagram. */
function challengeToken(datagrams: readonly Uint8Array[]): number | undefined {
  const [packet] = datagrams;
  if (
    datagrams.length !== 1 ||
    packet === undefined ||
    packet.byteLength !== CHALLENGE_PACKET_BYTES ||
    packet[4] !== S2C_CHALLENGE
  ) {
    return undefined;
  }
  const view = new DataView(packet.buffer, packet.byteOffset, packet.byteLength);
  return view.getInt32(0, true) === -1 ? view.getInt32(5, true) : undefined;
}

/**
 * Sends one A2S request and reconstructs a bounded single- or split-packet response.
 *
 * With `rechallenge`, a challenge received in answer to this request is echoed once on the same
 * socket. Some servers tie a token to the client's source port and answer a token issued to another
 * port with a fresh challenge, while others (Rust) drop a second request from the same port, so the
 * caller sends the first echo from a new socket and only a rejected echo stays on it.
 */
export async function exchangeA2s(
  options: A2sQueryOptions,
  request: Uint8Array,
  dependencies: A2sExchangeDependencies = DEFAULT_DEPENDENCIES,
  rechallenge?: (challenge: number) => Uint8Array,
): Promise<A2sExchangeResult> {
  const result = await dependencies.collect({
    scope: options.scope,
    target: options.target,
    address: options.address,
    request,
    maxResponseBytes: A2S_MAX_DATAGRAM_BYTES,
    maxDatagrams: A2S_MAX_DATAGRAMS,
    maxTotalResponseBytes: A2S_MAX_COLLECTION_BYTES,
    isComplete: isA2sResponseComplete,
    ...(rechallenge === undefined
      ? {}
      : {
          followUp: (datagrams: readonly Uint8Array[]): Uint8Array | undefined => {
            const token = challengeToken(datagrams);
            return token === undefined ? undefined : rechallenge(token);
          },
        }),
  });
  return { data: await reconstructA2sResponse(result.datagrams), rttMs: result.rttMs };
}
