/** Bounded UDP exchanges with strict peer, size, deadline, and cleanup boundaries. */

import { createSocket } from "node:dgram";

import type { QueryErrorCode } from "../contracts/shared.js";
import { normalizeIpAddress } from "../network/ip.js";
import type { IpFamily, PinnedAddress, PinnedTarget } from "../network/target.js";
import type { ExecutionScope } from "../runtime/execution.js";
import { addressesMatch, terminationCode } from "./shared.js";

const MAX_UDP_DATAGRAM_BYTES = 65_507;

/** UDP failures that can be mapped directly into the stable query error contract. */
export type UdpTransportErrorCode = Extract<
  QueryErrorCode,
  | "ABORTED"
  | "CONNECTION_FAILED"
  | "INVALID_INPUT"
  | "MALFORMED_RESPONSE"
  | "RESPONSE_TOO_LARGE"
  | "TIMEOUT"
>;

const ERROR_MESSAGES: Readonly<Record<UdpTransportErrorCode, string>> = {
  ABORTED: "The UDP exchange was cancelled.",
  CONNECTION_FAILED: "The UDP exchange could not be completed.",
  INVALID_INPUT: "The UDP exchange input is invalid.",
  MALFORMED_RESPONSE: "The UDP response was malformed.",
  RESPONSE_TOO_LARGE: "The UDP response exceeded its size limit.",
  TIMEOUT: "The UDP exchange timed out.",
} as const;

/** Stable transport error that does not expose socket implementation details. */
export class UdpTransportError extends Error {
  public override readonly name = "UdpTransportError";
  public readonly code: UdpTransportErrorCode;

  public constructor(code: UdpTransportErrorCode) {
    super(ERROR_MESSAGES[code]);
    this.code = code;
  }
}

/** One remote peer reported alongside an incoming datagram. */
export interface UdpRemotePeer {
  readonly address: string;
  readonly port: number;
  /** Datagram byte count reported by the socket implementation. */
  readonly size: number;
}

/** Minimal socket boundary used by the production adapter and deterministic transport tests. */
export interface UdpSocketAdapter {
  onMessage(listener: (message: Uint8Array, peer: UdpRemotePeer) => void): void;
  onError(listener: (error: Error) => void): void;
  /**
   * Associates the socket with one pinned IP literal and port. Connection failures are reported
   * through `onError`; `connected` runs only once the socket may send.
   */
  connect(port: number, address: string, connected: () => void): void;
  /** Sends to the connected peer. */
  send(message: Uint8Array, completion: (error: Error | undefined) => void): void;
  close(): void;
}

/** Injectable platform boundaries for socket fault tests and monotonic timing. */
export interface UdpTransportDependencies {
  createSocket(family: IpFamily): UdpSocketAdapter;
  now(): number;
}

/** Inputs for one request and at most one accepted response. */
export interface UdpExchangeOptions {
  readonly scope: ExecutionScope;
  readonly target: PinnedTarget;
  /** One address selected from `target.addresses`; transports never perform DNS resolution. */
  readonly address: PinnedAddress;
  readonly request: Uint8Array;
  /** Maximum accepted response size from 1 through the UDP payload ceiling. */
  readonly maxResponseBytes: number;
}

/** Bounded datagram and transport measurements returned to a protocol implementation. */
export interface UdpExchangeResult {
  readonly data: Uint8Array;
  readonly rttMs: number;
  readonly address: PinnedAddress;
  readonly port: number;
}

/** Inputs for a request whose response may span multiple datagrams. */
export interface UdpCollectionOptions extends UdpExchangeOptions {
  /** Maximum accepted datagrams, including exact duplicates. */
  readonly maxDatagrams: number;
  /** Maximum combined bytes accepted across all matching datagrams. */
  readonly maxTotalResponseBytes: number;
  /** Protocol-owned completion check; transports do not interpret response contents. */
  readonly isComplete: (datagrams: readonly Uint8Array[]) => boolean;
  /**
   * Optional single follow-up for challenge protocols whose token is tied to the client's source
   * port. Called once with the first complete response; a returned request is sent on the same
   * socket and its response replaces the first, under the same per-response limits. Returning
   * `undefined` finishes with the first response.
   */
  readonly followUp?: (datagrams: readonly Uint8Array[]) => Uint8Array | undefined;
}

/** Bounded datagrams and transport measurements returned to a protocol implementation. */
export interface UdpCollectionResult {
  readonly datagrams: readonly Uint8Array[];
  readonly rttMs: number;
  readonly address: PinnedAddress;
  readonly port: number;
}

/** Inputs for a bounded request/response conversation that must retain one UDP source port. */
export interface UdpConversationOptions extends UdpExchangeOptions {
  /** Maximum accepted responses across the complete conversation. */
  readonly maxResponses: number;
  /** Maximum combined response bytes across every step. */
  readonly maxTotalResponseBytes: number;
  /**
   * Returns the next request after inspecting immutable response copies, or `undefined` to finish.
   * Protocol parsing remains outside the transport while every step retains the same socket.
   */
  readonly nextRequest: (responses: readonly Uint8Array[]) => Uint8Array | undefined;
}

/** Bounded responses and complete conversation timing. */
export interface UdpConversationResult {
  readonly responses: readonly Uint8Array[];
  readonly rttMs: number;
  readonly address: PinnedAddress;
  readonly port: number;
}

function createNodeSocketAdapter(family: IpFamily): UdpSocketAdapter {
  const socket = createSocket(family === 4 ? "udp4" : "udp6");

  return {
    onMessage(listener: (message: Uint8Array, peer: UdpRemotePeer) => void): void {
      socket.on("message", (message, remote): void => {
        listener(message, {
          address: remote.address,
          port: remote.port,
          size: remote.size,
        });
      });
    },
    onError(listener: (error: Error) => void): void {
      socket.on("error", listener);
    },
    connect(port: number, address: string, connected: () => void): void {
      socket.connect(port, address, connected);
    },
    send(message: Uint8Array, completion: (error: Error | undefined) => void): void {
      socket.send(message, (error): void => {
        completion(error ?? undefined);
      });
    },
    close(): void {
      socket.close();
    },
  };
}

/** Production socket and clock boundaries, shared with transports layered over UDP. */
export const NODE_UDP_DEPENDENCIES: UdpTransportDependencies = Object.freeze({
  createSocket: createNodeSocketAdapter,
  now: performance.now.bind(performance),
});

function fail(code: UdpTransportErrorCode): never {
  throw new UdpTransportError(code);
}

function validateOptions(options: UdpExchangeOptions): void {
  if (
    !Number.isSafeInteger(options.target.port) ||
    options.target.port < 1 ||
    options.target.port > 65_535 ||
    options.request.byteLength < 1 ||
    options.request.byteLength > MAX_UDP_DATAGRAM_BYTES ||
    !Number.isSafeInteger(options.maxResponseBytes) ||
    options.maxResponseBytes < 1 ||
    options.maxResponseBytes > MAX_UDP_DATAGRAM_BYTES ||
    !options.target.addresses.some((address) => addressesMatch(address, options.address))
  ) {
    fail("INVALID_INPUT");
  }
}

function validateCollectionOptions(options: UdpCollectionOptions): void {
  validateOptions(options);
  if (
    !Number.isSafeInteger(options.maxDatagrams) ||
    options.maxDatagrams < 1 ||
    !Number.isSafeInteger(options.maxTotalResponseBytes) ||
    options.maxTotalResponseBytes < options.maxResponseBytes ||
    options.maxTotalResponseBytes > MAX_UDP_DATAGRAM_BYTES
  ) {
    fail("INVALID_INPUT");
  }
}

function validateConversationOptions(options: UdpConversationOptions): void {
  validateOptions(options);
  if (
    !Number.isSafeInteger(options.maxResponses) ||
    options.maxResponses < 1 ||
    options.maxResponses > 16 ||
    !Number.isSafeInteger(options.maxTotalResponseBytes) ||
    options.maxTotalResponseBytes < options.maxResponseBytes ||
    options.maxTotalResponseBytes > MAX_UDP_DATAGRAM_BYTES
  ) {
    fail("INVALID_INPUT");
  }
}

function validateRequest(request: Uint8Array): void {
  if (request.byteLength < 1 || request.byteLength > MAX_UDP_DATAGRAM_BYTES) {
    fail("INVALID_INPUT");
  }
}

/** Whether a datagram came from the selected pinned address and port. */
export function peerMatches(peer: UdpRemotePeer, address: PinnedAddress, port: number): boolean {
  const normalizedPeer = normalizeIpAddress(peer.address);
  const normalizedTarget = normalizeIpAddress(address.address);
  return normalizedPeer !== undefined && normalizedPeer === normalizedTarget && peer.port === port;
}

function isAborted(signal: AbortSignal): boolean {
  return signal.aborted;
}

/**
 * Connects to the pinned peer before the first send. A connected socket lets the kernel deliver
 * ICMP port-unreachable as a socket error, so a closed port fails in one round trip instead of
 * waiting out the deadline, and it filters datagrams from other peers before they reach Node.
 */
function connectSocket(
  socket: UdpSocketAdapter,
  options: UdpExchangeOptions,
  finish: (error: UdpTransportError) => void,
  connected: () => void,
): void {
  try {
    socket.connect(options.target.port, options.address.address, connected);
  } catch {
    finish(new UdpTransportError("CONNECTION_FAILED"));
  }
}

/**
 * Sends one datagram and resolves with the first bounded response from the selected pinned peer.
 *
 * Unrelated datagrams are ignored. A fresh socket prevents duplicate or late packets from a prior
 * request from being accepted by a later exchange. The caller retains ownership of the scope.
 */
export async function udpExchange(
  options: UdpExchangeOptions,
  dependencies: UdpTransportDependencies = NODE_UDP_DEPENDENCIES,
): Promise<UdpExchangeResult> {
  const result = await udpCollect(
    {
      ...options,
      maxDatagrams: 1,
      maxTotalResponseBytes: options.maxResponseBytes,
      isComplete: (): boolean => true,
    },
    dependencies,
  );
  const data = result.datagrams[0];
  if (data === undefined) {
    return fail("MALFORMED_RESPONSE");
  }
  return { data, rttMs: result.rttMs, address: result.address, port: result.port };
}

/**
 * Runs a bounded sequential conversation against one pinned peer while retaining one UDP socket.
 *
 * This supports challenge protocols whose token is tied to the client's source endpoint. Unrelated
 * datagrams are ignored and every matching response counts toward explicit byte and step limits.
 */
export function udpConversation(
  options: UdpConversationOptions,
  dependencies: UdpTransportDependencies = NODE_UDP_DEPENDENCIES,
): Promise<UdpConversationResult> {
  return new Promise((resolve, reject): void => {
    validateConversationOptions(options);
    if (options.scope.signal.aborted) {
      reject(new UdpTransportError(terminationCode(options.scope)));
      return;
    }
    options.scope.consumeOutboundAttempts();

    let socket: UdpSocketAdapter;
    try {
      socket = dependencies.createSocket(options.address.family);
    } catch {
      reject(new UdpTransportError("CONNECTION_FAILED"));
      return;
    }

    let closed = false;
    let settled = false;
    let unregisterCleanup = (): void => undefined;
    let totalResponseBytes = 0;
    const responses: Uint8Array[] = [];

    const closeSocket = (): void => {
      if (closed) {
        return;
      }
      closed = true;
      try {
        socket.close();
      } catch {
        // Cleanup errors cannot replace the conversation outcome.
      }
    };

    const finish = (result: UdpConversationResult | UdpTransportError): void => {
      if (settled) {
        return;
      }
      settled = true;
      options.scope.signal.removeEventListener("abort", handleAbort);
      unregisterCleanup();
      closeSocket();
      if (result instanceof UdpTransportError) {
        reject(result);
      } else {
        resolve(result);
      }
    };

    const handleAbort = (): void => {
      finish(new UdpTransportError(terminationCode(options.scope)));
    };

    const sendRequest = (request: Uint8Array): void => {
      try {
        validateRequest(request);
        socket.send(request, (error): void => {
          if (error !== undefined) {
            finish(new UdpTransportError("CONNECTION_FAILED"));
          }
        });
      } catch (error) {
        finish(
          error instanceof UdpTransportError ? error : new UdpTransportError("CONNECTION_FAILED"),
        );
      }
    };

    socket.onError((): void => {
      finish(new UdpTransportError("CONNECTION_FAILED"));
    });

    const startedMs = dependencies.now();
    socket.onMessage((message, peer): void => {
      if (!peerMatches(peer, options.address, options.target.port)) {
        return;
      }
      if (peer.size !== message.byteLength || message.byteLength === 0) {
        finish(new UdpTransportError("MALFORMED_RESPONSE"));
        return;
      }
      if (message.byteLength > options.maxResponseBytes) {
        finish(new UdpTransportError("RESPONSE_TOO_LARGE"));
        return;
      }
      if (responses.length >= options.maxResponses) {
        finish(new UdpTransportError("RESPONSE_TOO_LARGE"));
        return;
      }
      totalResponseBytes += message.byteLength;
      if (totalResponseBytes > options.maxTotalResponseBytes) {
        finish(new UdpTransportError("RESPONSE_TOO_LARGE"));
        return;
      }

      responses.push(Uint8Array.from(message));
      let next: Uint8Array | undefined;
      try {
        next = options.nextRequest(
          Object.freeze(responses.map((response) => Uint8Array.from(response))),
        );
      } catch {
        finish(new UdpTransportError("MALFORMED_RESPONSE"));
        return;
      }
      if (next === undefined) {
        finish({
          responses: Object.freeze([...responses]),
          rttMs: Math.max(0, dependencies.now() - startedMs),
          address: options.address,
          port: options.target.port,
        });
        return;
      }
      if (
        responses.length === options.maxResponses ||
        totalResponseBytes === options.maxTotalResponseBytes
      ) {
        finish(new UdpTransportError("RESPONSE_TOO_LARGE"));
        return;
      }
      sendRequest(next);
    });

    options.scope.signal.addEventListener("abort", handleAbort, { once: true });
    unregisterCleanup = options.scope.addCleanup(closeSocket);
    if (isAborted(options.scope.signal)) {
      handleAbort();
      return;
    }
    connectSocket(socket, options, finish, (): void => {
      // Cancellation or a socket error may settle the exchange before the connection completes.
      if (!settled) {
        sendRequest(options.request);
      }
    });
  });
}

/**
 * Sends one datagram and collects bounded responses until the protocol reports completion.
 *
 * The callback sees immutable packet copies from only the selected pinned peer. It must remain
 * synchronous and should only inspect protocol framing; the transport owns all socket lifecycle.
 */
export function udpCollect(
  options: UdpCollectionOptions,
  dependencies: UdpTransportDependencies = NODE_UDP_DEPENDENCIES,
): Promise<UdpCollectionResult> {
  return new Promise((resolve, reject): void => {
    validateCollectionOptions(options);

    if (options.scope.signal.aborted) {
      reject(new UdpTransportError(terminationCode(options.scope)));
      return;
    }
    options.scope.consumeOutboundAttempts();

    let socket: UdpSocketAdapter;
    try {
      socket = dependencies.createSocket(options.address.family);
    } catch {
      reject(new UdpTransportError("CONNECTION_FAILED"));
      return;
    }

    let closed = false;
    let settled = false;
    let unregisterCleanup = (): void => undefined;

    const closeSocket = (): void => {
      if (closed) {
        return;
      }
      closed = true;
      try {
        socket.close();
      } catch {
        // Cleanup errors cannot replace the exchange outcome or prevent scope cleanup from running.
      }
    };

    const finish = (result: UdpCollectionResult | UdpTransportError): void => {
      if (settled) {
        return;
      }
      settled = true;
      options.scope.signal.removeEventListener("abort", handleAbort);
      unregisterCleanup();
      closeSocket();

      if (result instanceof UdpTransportError) {
        reject(result);
      } else {
        resolve(result);
      }
    };

    const handleAbort = (): void => {
      finish(new UdpTransportError(terminationCode(options.scope)));
    };

    socket.onError((): void => {
      finish(new UdpTransportError("CONNECTION_FAILED"));
    });

    let startedMs = dependencies.now();
    let datagrams: Uint8Array[] = [];
    let totalResponseBytes = 0;
    let followUpAvailable = options.followUp !== undefined;
    socket.onMessage((message, peer): void => {
      // Validate the peer before interpreting its size so an unrelated sender cannot fail a query.
      if (!peerMatches(peer, options.address, options.target.port)) {
        return;
      }
      if (peer.size !== message.byteLength || message.byteLength === 0) {
        finish(new UdpTransportError("MALFORMED_RESPONSE"));
        return;
      }
      if (message.byteLength > options.maxResponseBytes) {
        finish(new UdpTransportError("RESPONSE_TOO_LARGE"));
        return;
      }
      if (datagrams.length >= options.maxDatagrams) {
        finish(new UdpTransportError("RESPONSE_TOO_LARGE"));
        return;
      }

      totalResponseBytes += message.byteLength;
      if (totalResponseBytes > options.maxTotalResponseBytes) {
        finish(new UdpTransportError("RESPONSE_TOO_LARGE"));
        return;
      }

      datagrams.push(Uint8Array.from(message));
      let complete: boolean;
      try {
        // A frozen snapshot of copies: the callback cannot reorder, drop, or rewrite the datagrams
        // the transport counts against its limits and returns.
        complete = options.isComplete(
          Object.freeze(datagrams.map((datagram) => Uint8Array.from(datagram))),
        );
      } catch {
        finish(new UdpTransportError("MALFORMED_RESPONSE"));
        return;
      }
      if (complete && followUpAvailable) {
        followUpAvailable = false;
        let next: Uint8Array | undefined;
        try {
          next = options.followUp?.(
            Object.freeze(datagrams.map((datagram) => Uint8Array.from(datagram))),
          );
          if (next !== undefined) {
            validateRequest(next);
          }
        } catch (error) {
          finish(
            error instanceof UdpTransportError
              ? error
              : new UdpTransportError("MALFORMED_RESPONSE"),
          );
          return;
        }
        if (next !== undefined) {
          // The follow-up response stands alone: limits apply to it afresh and its timing is the
          // round trip that answered, matching a separate exchange.
          datagrams = [];
          totalResponseBytes = 0;
          startedMs = dependencies.now();
          try {
            socket.send(next, (error): void => {
              if (error !== undefined) {
                finish(new UdpTransportError("CONNECTION_FAILED"));
              }
            });
          } catch {
            finish(new UdpTransportError("CONNECTION_FAILED"));
          }
          return;
        }
      }
      if (complete) {
        finish({
          datagrams: Object.freeze([...datagrams]),
          rttMs: Math.max(0, dependencies.now() - startedMs),
          address: options.address,
          port: options.target.port,
        });
      } else if (
        datagrams.length === options.maxDatagrams ||
        totalResponseBytes === options.maxTotalResponseBytes
      ) {
        // No additional non-empty datagram can fit, so waiting would only disguise a hard limit as a timeout.
        finish(new UdpTransportError("RESPONSE_TOO_LARGE"));
      }
    });

    options.scope.signal.addEventListener("abort", handleAbort, { once: true });
    unregisterCleanup = options.scope.addCleanup(closeSocket);

    connectSocket(socket, options, finish, (): void => {
      if (settled) {
        return;
      }
      try {
        socket.send(options.request, (error): void => {
          if (error !== undefined) {
            finish(new UdpTransportError("CONNECTION_FAILED"));
          }
        });
      } catch {
        finish(new UdpTransportError("CONNECTION_FAILED"));
      }
    });
  });
}
