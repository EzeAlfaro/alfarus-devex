import { LIVE_MISSIONS, type LiveMissionId } from "./data";
import { KOIOS_BASE } from "../lib/koios";

export type MissionStage = "Open" | "Reviewing" | "Paying" | "Closing";

export interface ShardChainView {
  shardIndex: number;
  shardAssetHex: string;
  utxoRef: string;
  txHash: string;
  lovelace: bigint;
  briefHash: string;
  briefMatchesBrowser: boolean;
  currency: string;
  merkleRoot: string;
  rootPublished: boolean;
  claimedHex: string;
  claimedCount: number;
  publishedLines: number;
  deadlineMs: number;
}

export interface MissionChainSnapshot {
  missionId: LiveMissionId;
  source: "koios-preprod" | "cached-fallback";
  syncedAt: string;
  stage: MissionStage;
  briefMatches: boolean;
  totalRemainingLovelace: bigint;
  shards: ShardChainView[];
  note?: string;
}

interface KoiosUtxoAsset {
  policy_id: string;
  asset_name: string;
  quantity: string;
}

interface KoiosUtxo {
  tx_hash: string;
  tx_index: number;
  value: string;
  inline_datum?: { bytes?: string | null } | null;
  asset_list?: KoiosUtxoAsset[];
}

type PlutusValue =
  | { kind: "int"; value: bigint }
  | { kind: "bytes"; hex: string }
  | { kind: "list"; items: PlutusValue[] }
  | { kind: "constr"; tag: number; fields: PlutusValue[] };

function hexToBytes(hex: string): Uint8Array {
  const clean = hex.trim().toLowerCase();
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Minimal strict CBOR decoder for PlutusData inline datums (`MissionShard`). */
function decodePlutusCbor(bytes: Uint8Array): PlutusValue {
  let offset = 0;

  const readUint = (ai: number): bigint => {
    if (ai < 24) return BigInt(ai);
    if (ai === 24) return BigInt(bytes[offset++]!);
    if (ai === 25) {
      const v = (bytes[offset]! << 8) | bytes[offset + 1]!;
      offset += 2;
      return BigInt(v);
    }
    if (ai === 26) {
      let v = 0n;
      for (let i = 0; i < 4; i++) v = (v << 8n) | BigInt(bytes[offset++]!);
      return v;
    }
    if (ai === 27) {
      let v = 0n;
      for (let i = 0; i < 8; i++) v = (v << 8n) | BigInt(bytes[offset++]!);
      return v;
    }
    throw new Error(`Unsupported CBOR additional info: ${ai}`);
  };

  const readItem = (): PlutusValue => {
    const head = bytes[offset++];
    if (head === undefined) throw new Error("Unexpected end of CBOR");
    const major = head >> 5;
    const ai = head & 0x1f;

    if (major === 0) {
      return { kind: "int", value: readUint(ai) };
    }
    if (major === 1) {
      return { kind: "int", value: -1n - readUint(ai) };
    }
    if (major === 2) {
      if (ai === 31) {
        const chunks: Uint8Array[] = [];
        while (bytes[offset] !== 0xff) {
          const item = readItem();
          if (item.kind !== "bytes") throw new Error("Invalid indefinite bytes chunk");
          chunks.push(hexToBytes(item.hex));
        }
        offset++;
        const total = chunks.reduce((s, c) => s + c.length, 0);
        const merged = new Uint8Array(total);
        let p = 0;
        for (const c of chunks) {
          merged.set(c, p);
          p += c.length;
        }
        return { kind: "bytes", hex: bytesToHex(merged) };
      }
      const len = Number(readUint(ai));
      const slice = bytes.subarray(offset, offset + len);
      offset += len;
      return { kind: "bytes", hex: bytesToHex(slice) };
    }
    if (major === 4) {
      const items: PlutusValue[] = [];
      if (ai === 31) {
        while (bytes[offset] !== 0xff) items.push(readItem());
        offset++;
      } else {
        const len = Number(readUint(ai));
        for (let i = 0; i < len; i++) items.push(readItem());
      }
      return { kind: "list", items };
    }
    if (major === 6) {
      const tag = Number(readUint(ai));
      if (tag >= 121 && tag <= 127) {
        const inner = readItem();
        if (inner.kind !== "list") throw new Error("Constr payload must be a list");
        return { kind: "constr", tag: tag - 121, fields: inner.items };
      }
      if (tag >= 1280 && tag <= 1400) {
        const inner = readItem();
        if (inner.kind !== "list") throw new Error("Constr payload must be a list");
        return { kind: "constr", tag: tag - 1280 + 7, fields: inner.items };
      }
      if (tag === 102) {
        const inner = readItem();
        if (inner.kind !== "list" || inner.items.length !== 2 || inner.items[0]!.kind !== "int" || inner.items[1]!.kind !== "list") {
          throw new Error("Invalid tag 102 Plutus Constr");
        }
        return { kind: "constr", tag: Number(inner.items[0]!.value), fields: inner.items[1]!.items };
      }
      return readItem();
    }
    throw new Error(`Unsupported CBOR major type ${major}`);
  };

  return readItem();
}

function countSetBits(hex: string): number {
  let count = 0;
  for (let i = 0; i < hex.length; i += 2) {
    let b = Number.parseInt(hex.slice(i, i + 2), 16);
    while (b > 0) {
      count += b & 1;
      b >>= 1;
    }
  }
  return count;
}

export function isBitSetMsb(hex: string, index: number): boolean {
  const byteIndex = Math.floor(index / 8);
  const start = byteIndex * 2;
  if (start + 2 > hex.length) return false;
  const byte = Number.parseInt(hex.slice(start, start + 2), 16);
  const mask = 1 << (7 - (index % 8));
  return (byte & mask) !== 0;
}

function decodeMissionShardDatum(cborHex: string) {
  const parsed = decodePlutusCbor(hexToBytes(cborHex));
  if (parsed.kind !== "constr" || parsed.tag !== 0 || parsed.fields.length < 7) {
    throw new Error("Unexpected MissionShard Plutus datum shape");
  }
  const [brief, currencyVal, root, shard, claimed, _committee, deadline] = parsed.fields;
  if (
    brief?.kind !== "bytes" ||
    currencyVal?.kind !== "constr" ||
    root?.kind !== "bytes" ||
    shard?.kind !== "int" ||
    claimed?.kind !== "bytes" ||
    deadline?.kind !== "int"
  ) {
    throw new Error("Invalid MissionShard field types");
  }
  const currency =
    currencyVal.tag === 0
      ? "ADA"
      : currencyVal.fields[0]?.kind === "bytes"
        ? `${currencyVal.fields[0].hex.slice(0, 8)}…`
        : "Token";
  return {
    briefHash: brief.hex,
    currency,
    merkleRoot: root.hex,
    shardIndex: Number(shard.value),
    claimedHex: claimed.hex,
    deadlineMs: Number(deadline.value),
  };
}

export function deriveMissionStage(shards: ShardChainView[], nowMs = Date.now()): MissionStage {
  if (shards.length === 0) return "Closing";
  const allPastDeadline = shards.every((s) => nowMs >= s.deadlineMs);
  if (allPastDeadline) return "Closing";
  if (shards.some((s) => s.claimedCount > 0)) return "Paying";
  if (shards.some((s) => s.rootPublished)) return "Reviewing";
  return "Open";
}

export function buildFallbackSnapshot(missionId: LiveMissionId, note?: string): MissionChainSnapshot {
  const m = LIVE_MISSIONS[missionId];
  const latestShard0Tx = m.claim2TxHash ?? m.claim1TxHash;
  const briefMatches = m.browserBriefHash === m.expectedBriefHash;
  return {
    missionId,
    source: "cached-fallback",
    syncedAt: "Preprod snapshot (deployment-preprod.json)",
    stage: "Paying",
    briefMatches,
    totalRemainingLovelace: m.fallbackRemainingLovelace,
    shards: [
      {
        shardIndex: 0,
        shardAssetHex: "0000",
        utxoRef: `${latestShard0Tx}#0`,
        txHash: latestShard0Tx,
        lovelace: m.fallbackShard0Lovelace,
        briefHash: m.expectedBriefHash,
        briefMatchesBrowser: briefMatches,
        currency: "ADA",
        merkleRoot: m.merkleRoot,
        rootPublished: true,
        claimedHex: m.fallbackClaimedHex,
        claimedCount: m.fallbackClaimedCount,
        publishedLines: m.publishedLeavesShard0,
        deadlineMs: m.deadlineMs,
      },
      {
        shardIndex: 1,
        shardAssetHex: "0001",
        utxoRef: `${m.openTxHash}#1`,
        txHash: m.openTxHash,
        lovelace: m.lovelacePerShard,
        briefHash: m.expectedBriefHash,
        briefMatchesBrowser: briefMatches,
        currency: "ADA",
        merkleRoot: "00".repeat(32),
        rootPublished: false,
        claimedHex: "0000",
        claimedCount: 0,
        publishedLines: 0,
        deadlineMs: m.deadlineMs,
      },
    ],
    ...(note ? { note } : {}),
  };
}

export async function fetchMissionChainState(
  missionId: LiveMissionId,
  signal?: AbortSignal,
): Promise<MissionChainSnapshot> {
  const m = LIVE_MISSIONS[missionId];
  try {
    const res = await fetch(`${KOIOS_BASE}/address_utxos`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ _addresses: [m.address], _extended: true }),
      signal,
    });
    if (!res.ok) {
      throw new Error(`Koios HTTP ${res.status}`);
    }
    const utxos = (await res.json()) as KoiosUtxo[];
    const shards: ShardChainView[] = [];

    for (const utxo of utxos) {
      const shardToken = utxo.asset_list?.find((a) => a.policy_id.toLowerCase() === m.policyId);
      const datumHex = utxo.inline_datum?.bytes;
      if (!shardToken || !datumHex) continue;

      const decoded = decodeMissionShardDatum(datumHex);
      const rootPublished = decoded.merkleRoot !== "00".repeat(32);
      const claimedCount = countSetBits(decoded.claimedHex);
      const publishedLines = rootPublished
        ? decoded.shardIndex === 0
          ? m.publishedLeavesShard0
          : 16
        : 0;

      shards.push({
        shardIndex: decoded.shardIndex,
        shardAssetHex: shardToken.asset_name,
        utxoRef: `${utxo.tx_hash}#${utxo.tx_index}`,
        txHash: utxo.tx_hash,
        lovelace: BigInt(utxo.value),
        briefHash: decoded.briefHash,
        briefMatchesBrowser: decoded.briefHash === m.browserBriefHash,
        currency: decoded.currency,
        merkleRoot: decoded.merkleRoot,
        rootPublished,
        claimedHex: decoded.claimedHex,
        claimedCount,
        publishedLines,
        deadlineMs: decoded.deadlineMs,
      });
    }

    if (shards.length === 0) {
      return buildFallbackSnapshot(
        missionId,
        "Koios returned 0 live shard UTxOs; showing last verified Preprod snapshot.",
      );
    }

    shards.sort((a, b) => a.shardIndex - b.shardIndex);
    const totalRemainingLovelace = shards.reduce((sum, s) => sum + s.lovelace, 0n);
    const briefMatches = shards.every((s) => s.briefMatchesBrowser);

    return {
      missionId,
      source: "koios-preprod",
      syncedAt: new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC",
      stage: deriveMissionStage(shards),
      briefMatches,
      totalRemainingLovelace,
      shards,
    };
  } catch (err) {
    return buildFallbackSnapshot(
      missionId,
      `Koios unavailable (${err instanceof Error ? err.message : "network error"}); showing verified snapshot.`,
    );
  }
}
