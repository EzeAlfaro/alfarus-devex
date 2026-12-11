import { blake2b } from "@noble/hashes/blake2b";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils";
import {
  type Data,
  mConStr0,
  mConStr1,
  serializeData,
  stringToHex,
} from "@meshsdk/core";

import { type Blueprint, bundledBlueprint } from "./contract.js";

// Pure, browser-safe First Light cryptographic & ABI primitives.
// Matches `on-chain/validators/first_light.ak` and `spec/first-light-abi.md`:
//   report_digest = blake2b_256(report_utf8)
//   commitment    = blake2b_256(report_digest || salt)
//   program_id    = blake2b_224(cbor(OutputReference))

export const FIRST_LIGHT_VALIDATOR_NAMES = [
  "first_light.first_light.mint",
  "first_light.first_light.spend",
  "breaker.breaker.mint",
  "rover.rover.spend",
] as const;

export const BROKEN_TOKEN_NAME_HEX = stringToHex("BROKEN"); // "42524f4b454e"

export type CommitRecord = {
  commitId: string;
  programId: string;
  hunterAddress: string;
  hunterVkh: string;
  severityClaim: number;
  reportPayload: string;
  reportDigest: string;
  saltHex: string;
  commitmentHash: string;
  committedAtMs: number;
  revealedAtMs: number | null;
  createdAt: string;
  revealedAt: string | null;
  status:
    | "staged"
    | "committed_onchain"
    | "revealed_staged"
    | "revealed_onchain"
    | "accepted_onchain"
    | "claimed_onchain";
  commitTxHash: string | null;
  revealTxHash: string | null;
  settleTxHash: string | null;
};

export type BlueprintStatus = {
  hasBlueprint: boolean;
  validators: string[];
  hasFirstLightValidators: boolean;
  firstLightValidators: string[];
};

export type BreakerCollision = {
  prefixBytes: number;
  firstHex: string;
  secondHex: string;
  digest1Hex: string;
  digest2Hex: string;
  prefixHex: string;
  attempts: number;
};

export function normalizeHex(hex: string): string {
  const clean = hex.trim().toLowerCase().replace(/^0x/, "");
  if (clean.length === 0 || clean.length % 2 !== 0 || !/^[0-9a-f]+$/.test(clean)) {
    throw new Error("Value must be a non-empty even-length hexadecimal string");
  }
  return clean;
}

/** `report_digest = blake2b_256(report_utf8)` (only the digest goes on-chain). */
export function computeReportDigest(reportPayload: string): string {
  return bytesToHex(blake2b(utf8ToBytes(reportPayload), { dkLen: 32 }));
}

/** `commitment = blake2b_256(report_digest || salt)`. */
export function computeCommitmentFromDigest(
  reportDigestHex: string,
  saltHex: string,
): string {
  const digestBytes = hexToBytes(normalizeHex(reportDigestHex));
  if (digestBytes.length !== 32) {
    throw new Error("reportDigest must be 32 bytes (64 hex chars)");
  }
  const saltBytes = hexToBytes(normalizeHex(saltHex));
  const preimage = new Uint8Array(digestBytes.length + saltBytes.length);
  preimage.set(digestBytes, 0);
  preimage.set(saltBytes, digestBytes.length);
  return bytesToHex(blake2b(preimage, { dkLen: 32 }));
}

/**
 * Compute First Light commitment from plaintext report + hex salt:
 * `blake2b_256(blake2b_256(report_utf8) || salt)`.
 */
export function computeCommitmentHash(reportPayload: string, saltHex: string): string {
  const reportDigest = computeReportDigest(reportPayload);
  return computeCommitmentFromDigest(reportDigest, saltHex);
}

/** Verify that plaintext report + salt match an on-chain commitment hash. */
export function verifyCommitment(
  reportPayload: string,
  saltHex: string,
  expectedCommitmentHash: string,
): boolean {
  const actual = computeCommitmentHash(reportPayload, saltHex);
  return actual === expectedCommitmentHash.trim().toLowerCase();
}

/** Verify that a revealed `report_digest` + `salt` match an on-chain commitment hash. */
export function verifyCommitmentFromDigest(
  reportDigestHex: string,
  saltHex: string,
  expectedCommitmentHash: string,
): boolean {
  const actual = computeCommitmentFromDigest(reportDigestHex, saltHex);
  return actual === expectedCommitmentHash.trim().toLowerCase();
}

/**
 * Derive `program_id = blake2b_224(cbor(OutputReference))` matching Aiken's
 * `program_id_of(seed: OutputReference)`.
 */
export function computeProgramId(seedUtxo: {
  txHash: string;
  outputIndex: number;
}): string {
  const cborHex = serializeData(
    mConStr0([normalizeHex(seedUtxo.txHash), BigInt(seedUtxo.outputIndex)]),
    "Mesh",
  );
  return bytesToHex(blake2b(hexToBytes(cborHex), { dkLen: 28 }));
}

/** Program NFT asset name: `"P" || program_id` as hex. */
export function programNftNameHex(programId: string): string {
  return stringToHex("P") + normalizeHex(programId);
}

/** Report token asset name: `"R" || program_id` as hex. */
export function reportTokenNameHex(programId: string): string {
  return stringToHex("R") + normalizeHex(programId);
}

/**
 * Find two distinct bytearrays whose `blake2b_256` digests share the first
 * `prefixBytes` bytes (for `breaker(2)` live demo).
 */
export function findBreakerCollision(prefixBytes = 2): BreakerCollision {
  if (!Number.isInteger(prefixBytes) || prefixBytes < 1 || prefixBytes > 4) {
    throw new Error("prefixBytes must be an integer between 1 and 4");
  }
  const seen = new Map<string, { input: Uint8Array; digestHex: string }>();
  const prefixChars = prefixBytes * 2;

  for (let i = 0; i < 1_000_000; i++) {
    const input = utf8ToBytes(`first-light-breaker-${i}`);
    const digestHex = bytesToHex(blake2b(input, { dkLen: 32 }));
    const prefixHex = digestHex.slice(0, prefixChars);
    const prev = seen.get(prefixHex);
    if (prev) {
      return {
        prefixBytes,
        firstHex: bytesToHex(prev.input),
        secondHex: bytesToHex(input),
        digest1Hex: prev.digestHex,
        digest2Hex: digestHex,
        prefixHex,
        attempts: i + 1,
      };
    }
    seen.set(prefixHex, { input, digestHex });
  }
  throw new Error(`No collision found within search limit for prefixBytes=${prefixBytes}`);
}

/**
 * Legacy helper kept for compatibility; encodes `ReportDatum` wrapped in `ReportD`
 * (`Constr 1 [Constr 0 [...]]`).
 */
export function buildCommitDatum(params: {
  programId: string;
  hunterVkh: string;
  commitmentHash: string;
  severityClaim?: number;
  committedAtMs: number;
}): Data {
  return mConStr1([
    mConStr0([
      normalizeHex(params.programId),
      normalizeHex(params.hunterVkh),
      normalizeHex(params.commitmentHash),
      BigInt(params.severityClaim ?? 0),
      BigInt(Math.trunc(params.committedAtMs)),
      mConStr1([]), // reveal = None
    ]),
  ]);
}

/** `SpendAction::RevealReport = Constr 4 [report_digest, salt]`. */
export function buildRevealRedeemer(params: {
  reportDigestHex: string;
  saltHex: string;
}): Data {
  return {
    alternative: 4,
    fields: [normalizeHex(params.reportDigestHex), normalizeHex(params.saltHex)],
  };
}

/** Inspect a CIP-57 blueprint to check whether First Light validators are present. */
export function inspectBlueprintForFirstLight(
  blueprint: Blueprint | null = bundledBlueprint,
): BlueprintStatus {
  if (!blueprint) {
    return {
      hasBlueprint: false,
      validators: [],
      hasFirstLightValidators: false,
      firstLightValidators: [],
    };
  }
  const validators = blueprint.validators.map((v) => v.title);
  const firstLightValidators = FIRST_LIGHT_VALIDATOR_NAMES.filter((name) =>
    validators.includes(name),
  );
  return {
    hasBlueprint: true,
    validators,
    hasFirstLightValidators:
      firstLightValidators.length === FIRST_LIGHT_VALIDATOR_NAMES.length,
    firstLightValidators,
  };
}

/** Format a Cardano Preprod Cardanoscan URL for a tx hash. */
export function cardanoscanPreprodTxUrl(txHash: string): string {
  return `https://preprod.cardanoscan.io/transaction/${txHash}`;
}

/** Format a Cardano Preprod Cardanoscan URL for an address. */
export function cardanoscanPreprodAddressUrl(address: string): string {
  return `https://preprod.cardanoscan.io/address/${address}`;
}
