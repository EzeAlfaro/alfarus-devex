// Mission catalog: the public briefs this gateway serves, and their
// fingerprints (blake2b_256 of the exact bytes, as stored on-chain in each
// mission shard's `brief` field, spec/mission-brief.md).

import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { blake2b } from "@noble/hashes/blake2.js";
import { bytesToHex } from "@noble/hashes/utils.js";

const here = dirname(fileURLToPath(import.meta.url));
export const missionsDir = join(here, "..", "missions");

export type Lovelace = string;

export interface MissionBrief {
  schema: string;
  id: string;
  title: string;
  category: string;
  summary: string;
  verification: { kind: string; x402?: { url: string; price: Lovelace; currency: string } };
  resources: { label: string; url: string; x402?: string }[];
  [key: string]: unknown;
}

export interface Mission {
  brief: MissionBrief;
  /** The exact bytes that were fingerprinted. */
  raw: string;
  fingerprint: string;
  /** Price per call, in lovelace. */
  prices: { data: Lovelace; verify: Lovelace };
}

export function fingerprint(bytes: string | Uint8Array): string {
  const data = typeof bytes === "string" ? new TextEncoder().encode(bytes) : bytes;
  return bytesToHex(blake2b(data, { dkLen: 32 }));
}

export function loadMission(id: string): Mission {
  if (!/^[a-z0-9-]+$/.test(id)) throw new Error(`bad mission id: ${id}`);
  const raw = readFileSync(join(missionsDir, `${id}.json`), "utf8").replace(/\r\n/g, "\n");
  const brief = JSON.parse(raw) as MissionBrief;
  return {
    brief,
    raw,
    fingerprint: fingerprint(raw),
    prices: {
      // Shelley base-address min-UTxO on Preprod is ~969,750 lovelace (0.5 ADA fails verification).
      data: "1000000",
      verify: brief.verification.x402?.price ?? "1000000",
    },
  };
}

export const catalog = ["crypto-break", "asteroid-demo", "antibiotic-demo"];
