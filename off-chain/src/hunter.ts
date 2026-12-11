import { blake2b } from "@noble/hashes/blake2b";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils";
import { type Data, mConStr0, mConStr1, stringToHex } from "@meshsdk/core";

import { type Blueprint, bundledBlueprint } from "./contract.js";

// Pure, browser-safe First Light commit-reveal primitives.
// Matches Aiken's `crypto.blake2b_256(bytearray.concat(report_bytes, salt))`.

export const FIRST_LIGHT_VALIDATOR_HINTS = [
  "bounty",
  "vault",
  "commit",
  "reveal",
  "first_light",
] as const;

export type CommitRecord = {
  commitId: string;
  vaultId: string;
  hunterAddress: string;
  reportPayload: string;
  reportHash: string;
  saltHex: string;
  commitmentHash: string;
  createdAt: string;
  revealedAt: string | null;
  status: "staged" | "committed_onchain" | "revealed_onchain" | "revealed_staged";
  commitTxHash: string | null;
  revealTxHash: string | null;
};

export type BlueprintStatus = {
  hasBlueprint: boolean;
  validators: string[];
  hasFirstLightValidators: boolean;
  firstLightValidators: string[];
};

export function normalizeHex(hex: string): string {
  const clean = hex.trim().toLowerCase().replace(/^0x/, "");
  if (clean.length === 0 || clean.length % 2 !== 0 || !/^[0-9a-f]+$/.test(clean)) {
    throw new Error("Salt must be a non-empty even-length hexadecimal string");
  }
  return clean;
}

/**
 * Compute `blake2b_256(utf8(reportPayload) || saltBytes)` as lowercase 64-char hex.
 * This matches Aiken's `crypto.blake2b_256(bytearray.concat(report, salt))`.
 */
export function computeCommitmentHash(reportPayload: string, saltHex: string): string {
  const cleanSalt = normalizeHex(saltHex);
  const reportBytes = utf8ToBytes(reportPayload);
  const saltBytes = hexToBytes(cleanSalt);
  const preimage = new Uint8Array(reportBytes.length + saltBytes.length);
  preimage.set(reportBytes, 0);
  preimage.set(saltBytes, reportBytes.length);
  return bytesToHex(blake2b(preimage, { dkLen: 32 }));
}

/** Compute `blake2b_256(utf8(reportPayload))` for indexing without leaking plaintext. */
export function computeReportDigest(reportPayload: string): string {
  return bytesToHex(blake2b(utf8ToBytes(reportPayload), { dkLen: 32 }));
}

/** Verify that a revealed report + salt matches the stored on-chain commitment hash. */
export function verifyCommitment(
  reportPayload: string,
  saltHex: string,
  expectedCommitmentHash: string,
): boolean {
  const actual = computeCommitmentHash(reportPayload, saltHex);
  return actual === expectedCommitmentHash.trim().toLowerCase();
}

/**
 * Plutus Data representation of a First Light CommitDatum:
 * `CommitDatum { vault_id, commitment_hash, committed_at_posix_ms }`.
 */
export function buildCommitDatum(params: {
  vaultId: string;
  commitmentHash: string;
  committedAtMs: number;
}): Data {
  return mConStr0([
    stringToHex(params.vaultId),
    normalizeHex(params.commitmentHash),
    BigInt(Math.trunc(params.committedAtMs)),
  ]);
}

/**
 * Plutus Data representation of a First Light RevealRedeemer:
 * `Reveal { report_hex, salt_hex }`.
 */
export function buildRevealRedeemer(params: {
  reportPayload: string;
  saltHex: string;
}): Data {
  return mConStr1([stringToHex(params.reportPayload), normalizeHex(params.saltHex)]);
}

/** Inspect a CIP-57 blueprint to check whether First Light validators are present yet. */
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
  const firstLightValidators = validators.filter((title) => {
    const lower = title.toLowerCase();
    return FIRST_LIGHT_VALIDATOR_HINTS.some((hint) => lower.includes(hint));
  });
  return {
    hasBlueprint: true,
    validators,
    hasFirstLightValidators: firstLightValidators.length > 0,
    firstLightValidators,
  };
}

/** Format a Cardano Preprod Cardanoscan URL for a tx hash. */
export function cardanoscanPreprodTxUrl(txHash: string): string {
  return `https://preprod.cardanoscan.io/transaction/${txHash}`;
}
