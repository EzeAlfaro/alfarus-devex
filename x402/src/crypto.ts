// crypto-break: the security mission. "The hash broke" is the alarm every
// protocol fears (quantum computers, a new attack on a hash function). Here
// the hash is deliberately weakened, so the break can be shown live: a
// contribution is a collision, two different inputs whose blake2b_256 digests
// share their first PREFIX_BYTES bytes.
//
// It is the same proof the deployed `breaker` validator accepts (it needs 2
// bytes on preprod; this mission asks for 3), so a sealed, verified finding
// is also the transaction that burns ALIVE and freezes every protocol that
// listens to it (spec/first-light.md, breaker).

import { blake2b } from "@noble/hashes/blake2.js";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils.js";

export const PREFIX_BYTES = 3;
export const MAX_INPUT_BYTES = 64;

const digest = (b: Uint8Array) => blake2b(b, { dkLen: 32 });

export function dataset() {
  return {
    mission: "crypto-break",
    note: "Weakened hash for the demo: only the first bytes must collide.",
    hash: "blake2b_256",
    prefixBytes: PREFIX_BYTES,
    maxInputBytes: MAX_INPUT_BYTES,
    onchain: {
      validator: "breaker",
      proof: "Proof { first, second }, blake2b_256 prefixes equal",
      effect: "spending the ALIVE UTxO with a valid proof burns ALIVE; consumers (rover) freeze",
    },
  };
}

export interface Claim {
  /** Hex of the first input. */
  first: string;
  /** Hex of the second input. */
  second: string;
}

export interface Verdict {
  valid: boolean;
  reason: string;
  prefix?: string;
  report?: string;
}

const isHex = (s: unknown): s is string => typeof s === "string" && /^([0-9a-f]{2})+$/i.test(s);

export function verify(claim: Claim): Verdict {
  if (!isHex(claim?.first) || !isHex(claim?.second)) {
    return { valid: false, reason: "send { first, second } as hex" };
  }
  const a = hexToBytes(claim.first.toLowerCase());
  const b = hexToBytes(claim.second.toLowerCase());
  if (a.length > MAX_INPUT_BYTES || b.length > MAX_INPUT_BYTES) {
    return { valid: false, reason: `inputs must be at most ${MAX_INPUT_BYTES} bytes` };
  }
  if (bytesToHex(a) === bytesToHex(b)) return { valid: false, reason: "the two inputs must differ" };
  const da = bytesToHex(digest(a)).slice(0, PREFIX_BYTES * 2);
  const db = bytesToHex(digest(b)).slice(0, PREFIX_BYTES * 2);
  if (da !== db) return { valid: false, reason: "digests do not share the required prefix" };
  return {
    valid: true,
    reason: `collision: both digests start with ${da}`,
    prefix: da,
    report: ["crypto-break", bytesToHex(a), bytesToHex(b), da].join("|"),
  };
}

/** Birthday search over "first-light-<n>": about 4 000 hashes for 3 bytes. */
export function search(_data?: unknown, limit = 1_000_000): Claim[] {
  const seen = new Map<string, string>();
  const enc = new TextEncoder();
  for (let n = 0; n < limit; n++) {
    const input = enc.encode(`first-light-${n}`);
    const key = bytesToHex(digest(input)).slice(0, PREFIX_BYTES * 2);
    const hex = bytesToHex(input);
    const prev = seen.get(key);
    if (prev) return [{ first: prev, second: hex }];
    seen.set(key, hex);
  }
  return [];
}
