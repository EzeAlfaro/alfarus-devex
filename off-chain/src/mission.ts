import { blake2b } from "@noble/hashes/blake2b";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils";
import {
  applyParamsToScript,
  type BuiltTx,
  type Data,
  deserializeDatum,
  guard,
  mConStr0,
  mConStr1,
  mConStr2,
  mConStr3,
  mint,
  type NetworkInput,
  output,
  outputReference,
  resolveScriptHash,
  serializeAddressObj,
  serializeData,
  spend,
  TxBuilder,
  type TxWallet,
  type UTxO,
  validity,
} from "@meshsdk/core";

import {
  type Blueprint,
  bundledBlueprint,
  findValidator,
  type GiftCardProvider,
  LANGUAGE_VERSION,
  type SeedUtxo,
} from "./contract.js";
import {
  credentialData,
  type FirstLightCredential,
  paymentKeyHashOfAddress,
  TX_VALIDITY_TTL_MS,
  utxoLovelace,
} from "./first-light.js";
import { normalizeHex } from "./hunter.js";
import { addressToPlutusData, chainTime } from "./settings.js";

// Off-chain bindings for `on-chain/validators/mission_pool.ak` (spec/first-light.md §9).
// Browser-safe (no node:fs) so frontends or agents can import Merkle & tx helpers.

export const MISSION_NO_ROOT_HEX = "00".repeat(32);
export const MISSION_DEFAULT_DURATION_MS = 7 * 24 * 60 * 60 * 1000;

export type MissionCurrency =
  | { kind: "ada" }
  | { kind: "token"; policy: string; name: string };

export type MissionShardDatum = {
  brief: string;
  currency: MissionCurrency;
  root: string;
  shard: number;
  claimedHex: string;
  committee: FirstLightCredential;
  deadlineMs: number;
};

export type MissionLeaf = {
  index: number;
  beneficiary: string;
  amountLovelace: bigint;
};

export type MerkleStep = {
  sibling: string;
  siblingOnLeft: boolean;
};

export type MerkleTree = {
  root: string;
  leafHashes: string[];
  getProof: (leafIndex: number) => MerkleStep[];
};

export type MissionPoolScripts = {
  seedUtxo: SeedUtxo;
  mintScript: string;
  spendScript: string;
  policyId: string;
  address: string;
};

/** `brief = blake2b_256(brief.md)`. */
export function computeBriefHash(brief: string | Uint8Array): string {
  const bytes = typeof brief === "string" ? utf8ToBytes(brief) : brief;
  return bytesToHex(blake2b(bytes, { dkLen: 32 }));
}

/** 2-byte big-endian shard token asset name as hex (`0 -> "0000"`, `1 -> "0001"`). */
export function shardNameHex(shard: number): string {
  if (!Number.isInteger(shard) || shard < 0 || shard > 0xffff) {
    throw new Error(`shard must be an integer in [0, 65535], got ${shard}`);
  }
  return shard.toString(16).padStart(4, "0");
}

export function missionShardUnit(policyId: string, shard: number): string {
  return normalizeHex(policyId) + shardNameHex(shard);
}

/** Encode `Leaf { index, beneficiary, amount }` as Plutus `Data`. */
export function encodeLeafData(leaf: MissionLeaf): Data {
  if (!Number.isInteger(leaf.index) || leaf.index < 0) {
    throw new Error(`Leaf index must be non-negative integer, got ${leaf.index}`);
  }
  if (leaf.amountLovelace <= 0n) {
    throw new Error(`Leaf amount must be > 0, got ${leaf.amountLovelace}`);
  }
  return mConStr0([
    BigInt(leaf.index),
    addressToPlutusData(leaf.beneficiary),
    leaf.amountLovelace,
  ]);
}

/** Domain-separated leaf hash: `blake2b_256(0x00 || cbor(Leaf{index, beneficiary, amount}))`. */
export function hashLeaf(leaf: MissionLeaf): string {
  const cborHex = serializeData(encodeLeafData(leaf), "Mesh");
  const cborBytes = hexToBytes(cborHex);
  const payload = new Uint8Array(1 + cborBytes.length);
  payload[0] = 0x00;
  payload.set(cborBytes, 1);
  return bytesToHex(blake2b(payload, { dkLen: 32 }));
}

/** Domain-separated internal node hash: `blake2b_256(0x01 || left || right)`. */
export function hashNode(leftHex: string, rightHex: string): string {
  const left = hexToBytes(normalizeHex(leftHex));
  const right = hexToBytes(normalizeHex(rightHex));
  if (left.length !== 32 || right.length !== 32) {
    throw new Error("Merkle node inputs must each be 32-byte hex strings");
  }
  const payload = new Uint8Array(1 + 32 + 32);
  payload[0] = 0x01;
  payload.set(left, 1);
  payload.set(right, 33);
  return bytesToHex(blake2b(payload, { dkLen: 32 }));
}

/**
 * Build a binary Merkle tree over `leaves` and return `{ root, leafHashes, getProof }`.
 * Matches `mission_pool.ak` (`leaf_hash`, `node_hash`, `merkle_root`).
 */
export function buildMerkleTree(leaves: MissionLeaf[]): MerkleTree {
  if (leaves.length === 0) {
    throw new Error("Cannot build Merkle tree from empty leaves list");
  }
  const leafHashes = leaves.map((l) => hashLeaf(l));
  const levels: string[][] = [leafHashes];

  let cur = leafHashes;
  while (cur.length > 1) {
    const next: string[] = [];
    for (let i = 0; i < cur.length; i += 2) {
      if (i + 1 < cur.length) {
        next.push(hashNode(cur[i]!, cur[i + 1]!));
      } else {
        // Odd node promoted unchanged; getProof omits step when unpaired.
        next.push(cur[i]!);
      }
    }
    levels.push(next);
    cur = next;
  }

  const root = cur[0]!;
  return {
    root,
    leafHashes,
    getProof(leafIndex: number): MerkleStep[] {
      if (!Number.isInteger(leafIndex) || leafIndex < 0 || leafIndex >= leaves.length) {
        throw new Error(`Leaf index out of range: ${leafIndex}`);
      }
      const proof: MerkleStep[] = [];
      let idx = leafIndex;
      for (let lvl = 0; lvl < levels.length - 1; lvl++) {
        const nodes = levels[lvl]!;
        const isRight = idx % 2 === 1;
        const siblingIdx = isRight ? idx - 1 : idx + 1;
        if (siblingIdx < nodes.length) {
          proof.push({
            sibling: nodes[siblingIdx]!,
            siblingOnLeft: isRight,
          });
        }
        idx = Math.floor(idx / 2);
      }
      return proof;
    },
  };
}

/** Reconstruct Merkle root from `(leaf, proof)` matching Aiken's `merkle_root`. */
export function verifyMerkleProof(leaf: MissionLeaf, proof: MerkleStep[]): string {
  let acc = hashLeaf(leaf);
  for (const step of proof) {
    acc = step.siblingOnLeft
      ? hashNode(step.sibling, acc)
      : hashNode(acc, step.sibling);
  }
  return acc;
}

/** Whether bit `index` (bit 0 = MSB of byte 0) is set in `claimedHex`. */
export function isBitClaimed(claimedHex: string, index: number): boolean {
  const bytes = hexToBytes(normalizeHex(claimedHex));
  if (!Number.isInteger(index) || index < 0 || index >= bytes.length * 8) {
    throw new Error(`Bit index ${index} out of bounds for ${bytes.length * 8}-bit bitmap`);
  }
  const byteIx = Math.floor(index / 8);
  const mask = 1 << (7 - (index % 8));
  return (bytes[byteIx]! & mask) !== 0;
}

/**
 * Set bit `index` (MSB-first within each byte, matching Aiken's `set_bit`).
 * Idempotent bitwise OR so callers testing duplicate claims still reach Plutus.
 */
export function setClaimedBit(claimedHex: string, index: number): string {
  const bytes = new Uint8Array(hexToBytes(normalizeHex(claimedHex)));
  if (!Number.isInteger(index) || index < 0 || index >= bytes.length * 8) {
    throw new Error(`Bit index ${index} out of bounds for ${bytes.length * 8}-bit bitmap`);
  }
  const byteIx = Math.floor(index / 8);
  const mask = 1 << (7 - (index % 8));
  bytes[byteIx] = bytes[byteIx]! | mask;
  return bytesToHex(bytes);
}

export function encodeCurrencyData(currency: MissionCurrency): Data {
  if (currency.kind === "ada") {
    return mConStr0([]);
  }
  const cleanName = currency.name.trim().toLowerCase().replace(/^0x/, "");
  if (cleanName.length % 2 !== 0 || (cleanName.length > 0 && !/^[0-9a-f]+$/.test(cleanName))) {
    throw new Error("Currency token name must be even-length hex");
  }
  return mConStr1([normalizeHex(currency.policy), cleanName]);
}

function decodeCurrencyData(obj: PlutusJson | undefined): MissionCurrency {
  const idx = Number(obj?.constructor ?? -1);
  if (idx === 0) return { kind: "ada" };
  if (idx === 1 && (obj?.fields?.length ?? 0) >= 2) {
    return {
      kind: "token",
      policy: String(obj!.fields![0]!.bytes),
      name: String(obj!.fields![1]!.bytes),
    };
  }
  throw new Error("Malformed Currency datum in MissionShard");
}

/** Encode `MissionShard` datum (`Constr 0 [brief, currency, root, shard, claimed, committee, deadline]`). */
export function encodeMissionShardDatum(datum: MissionShardDatum): Data {
  return mConStr0([
    normalizeHex(datum.brief),
    encodeCurrencyData(datum.currency),
    normalizeHex(datum.root),
    BigInt(datum.shard),
    normalizeHex(datum.claimedHex),
    credentialData(datum.committee),
    BigInt(Math.trunc(datum.deadlineMs)),
  ]);
}

type PlutusJson = {
  constructor?: number | bigint;
  fields?: PlutusJson[];
  int?: number | bigint;
  bytes?: string;
};

/** Decode inline CBOR `MissionShard` datum. */
export function decodeMissionShardDatum(datumCbor: string): MissionShardDatum {
  const root = deserializeDatum<PlutusJson>(datumCbor);
  const f = root.fields ?? [];
  if (Number(root.constructor) !== 0 || f.length < 7) {
    throw new Error("Malformed MissionShard datum");
  }
  const cred = f[5];
  const credKind = Number(cred?.constructor ?? -1);
  const credHash = cred?.fields?.[0]?.bytes;
  if ((credKind !== 0 && credKind !== 1) || !credHash) {
    throw new Error("Invalid committee Credential in MissionShard datum");
  }
  return {
    brief: String(f[0]!.bytes),
    currency: decodeCurrencyData(f[1]),
    root: String(f[2]!.bytes),
    shard: Number(f[3]!.int),
    claimedHex: String(f[4]!.bytes),
    committee: { kind: credKind === 0 ? "key" : "script", hash: credHash },
    deadlineMs: Number(f[6]!.int),
  };
}

function encodeMerkleStepData(step: MerkleStep): Data {
  return mConStr0([
    normalizeHex(step.sibling),
    step.siblingOnLeft ? mConStr1([]) : mConStr0([]),
  ]);
}

/** Derive `mission_pool(seed)` scripts, policyId, and script address. */
export function deriveMissionPoolScripts(
  seedUtxo: SeedUtxo,
  network: NetworkInput = "preprod",
  blueprint: Blueprint | null = bundledBlueprint,
): MissionPoolScripts {
  if (!blueprint) {
    throw new Error("No blueprint bundled; run `just build-on-chain` and `npm run bundle-blueprint`.");
  }
  const mintTemplate = findValidator(blueprint, "mission_pool.mission_pool.mint");
  const spendTemplate = findValidator(blueprint, "mission_pool.mission_pool.spend");
  const seedParam = [outputReference(normalizeHex(seedUtxo.txHash), seedUtxo.outputIndex)];
  const mintScript = applyParamsToScript(mintTemplate, seedParam, "JSON");
  const spendScript = applyParamsToScript(spendTemplate, seedParam, "JSON");
  const policyId = resolveScriptHash(mintScript, LANGUAGE_VERSION);
  const builder = new TxBuilder({ network });
  return {
    seedUtxo: {
      txHash: normalizeHex(seedUtxo.txHash),
      outputIndex: seedUtxo.outputIndex,
    },
    mintScript,
    spendScript,
    policyId,
    address: builder.scriptAddress({ code: spendScript, version: LANGUAGE_VERSION }),
  };
}

/**
 * Open a new `mission_pool` mission (`PoolMint::Open = Constr 0 []`): spends
 * `seed`, mints `shardCount` shard tokens (`0000`, `0001`, ...), and locks
 * `lovelacePerShard` ADA in each shard UTxO at `scripts.address`.
 */
export async function openMission(input: {
  provider: GiftCardProvider;
  network: NetworkInput;
  wallet: TxWallet;
  briefHashHex: string;
  currency?: MissionCurrency;
  shardCount?: number;
  lovelacePerShard?: bigint;
  tokenAmountPerShard?: bigint;
  claimedBytesLength?: number;
  committeeVkh?: string;
  deadlineMs?: number;
  blueprint?: Blueprint | null;
}): Promise<{
  built: BuiltTx;
  scripts: MissionPoolScripts;
  seedUtxo: SeedUtxo;
  deadlineMs: number;
  claimedHex: string;
  currency: MissionCurrency;
}> {
  const currency: MissionCurrency = input.currency ?? { kind: "ada" };
  const shardCount = input.shardCount ?? 2;
  const lovelacePerShard =
    input.lovelacePerShard ?? (currency.kind === "ada" ? 10_000_000n : 2_000_000n);
  const claimedBytesLength = input.claimedBytesLength ?? 2;
  if (!Number.isInteger(shardCount) || shardCount < 1) {
    throw new Error(`shardCount must be >= 1, got ${shardCount}`);
  }
  if (!Number.isInteger(claimedBytesLength) || claimedBytesLength < 1) {
    throw new Error(`claimedBytesLength must be >= 1, got ${claimedBytesLength}`);
  }
  if (currency.kind === "token" && (!input.tokenAmountPerShard || input.tokenAmountPerShard <= 0n)) {
    throw new Error("tokenAmountPerShard must be > 0 when currency is a native token");
  }

  const builder = new TxBuilder({ network: input.network, provider: input.provider });
  const { utxos, changeAddress } = await builder.readPayer(input.wallet);
  const seed = utxos[0];
  if (seed === undefined) throw new Error("No UTxOs found in wallet to open mission");

  const seedUtxo: SeedUtxo = { txHash: seed.txHash, outputIndex: seed.outputIndex };
  const scripts = deriveMissionPoolScripts(seedUtxo, input.network, input.blueprint);
  const committeeHash = input.committeeVkh
    ? normalizeHex(input.committeeVkh)
    : paymentKeyHashOfAddress(changeAddress);
  const nowChain = await chainTime(input.provider);
  const deadlineMs = input.deadlineMs ?? nowChain + MISSION_DEFAULT_DURATION_MS;
  const claimedHex = "00".repeat(claimedBytesLength);
  const briefHex = normalizeHex(input.briefHashHex);
  const currencyUnit =
    currency.kind === "token" ? normalizeHex(currency.policy) + currency.name : null;

  const mintAssets: Record<string, bigint> = {};
  const shardOutputs = [];
  for (let s = 0; s < shardCount; s++) {
    const assetName = shardNameHex(s);
    mintAssets[assetName] = 1n;
    const datum: MissionShardDatum = {
      brief: briefHex,
      currency,
      root: MISSION_NO_ROOT_HEX,
      shard: s,
      claimedHex,
      committee: { kind: "key", hash: committeeHash },
      deadlineMs,
    };
    const value: Record<string, bigint> = {
      lovelace: lovelacePerShard,
      [scripts.policyId + assetName]: 1n,
    };
    if (currencyUnit && input.tokenAmountPerShard) {
      value[currencyUnit] = input.tokenAmountPerShard;
    }
    shardOutputs.push(
      output({
        address: scripts.address,
        value,
        datum: { type: "inline", data: encodeMissionShardDatum(datum) },
        label: `missionShard${s}`,
      }),
    );
  }

  const built = await builder.build(
    [
      guard.pubKey({ keyHash: committeeHash }),
      spend.pubKey({ utxo: seed, label: "missionSeed" }),
      mint.plutus({
        script: { code: scripts.mintScript, version: LANGUAGE_VERSION },
        redeemer: { data: mConStr0([]) }, // Open = Constr 0 []
        assets: mintAssets,
      }),
      ...shardOutputs,
    ],
    { payer: input.wallet },
  );

  return { built, scripts, seedUtxo, deadlineMs, claimedHex, currency };
}

export class MissionPoolContract {
  readonly scripts: MissionPoolScripts;
  private readonly provider: GiftCardProvider;
  private readonly wallet: TxWallet;
  private readonly builder: TxBuilder;

  constructor(input: {
    provider: GiftCardProvider;
    network: NetworkInput;
    wallet: TxWallet;
    seedUtxo: SeedUtxo;
    blueprint?: Blueprint | null;
  }) {
    this.provider = input.provider;
    this.wallet = input.wallet;
    this.builder = new TxBuilder({ network: input.network, provider: input.provider });
    this.scripts = deriveMissionPoolScripts(input.seedUtxo, input.network, input.blueprint);
  }

  alignSlotTimeMs(ms: number): number {
    return this.builder.timeAt(this.builder.slotAt(ms));
  }

  async findShardUtxo(shard: number): Promise<UTxO | undefined> {
    const unit = missionShardUnit(this.scripts.policyId, shard);
    const utxos = await this.provider.fetchAddressUTxOs(this.scripts.address, unit);
    return utxos.find((u) => u.output.plutusData !== undefined);
  }

  /** Publish a Merkle `root` on `shardUtxo` (once, committee-signed, before deadline). */
  async publishRoot(params: {
    shardUtxo: UTxO;
    rootHex: string;
    nowMs?: number;
  }): Promise<{ built: BuiltTx; datum: MissionShardDatum }> {
    const datum = decodeMissionShardDatum(params.shardUtxo.output.plutusData!);
    const rootHex = normalizeHex(params.rootHex);
    const nextDatum: MissionShardDatum = { ...datum, root: rootHex };

    const rawNow = params.nowMs ?? (await chainTime(this.provider));
    const fromMs = this.alignSlotTimeMs(rawNow);
    const until = Math.min(fromMs + TX_VALIDITY_TTL_MS, datum.deadlineMs - 1000);
    if (until <= fromMs) {
      throw new Error("Mission shard deadline has already passed; cannot Publish");
    }

    const built = await this.builder.build(
      [
        ...(datum.committee.kind === "key"
          ? [guard.pubKey({ keyHash: datum.committee.hash })]
          : []),
        spend.plutus({
          utxo: params.shardUtxo,
          script: { code: this.scripts.spendScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr1([rootHex]) }, // Publish { root } = Constr 1 [root]
          label: "missionShard",
        }),
        output({
          address: this.scripts.address,
          value: params.shardUtxo.output.amount,
          datum: { type: "inline", data: encodeMissionShardDatum(nextDatum) },
          label: "missionShardPublished",
        }),
        validity({ from: fromMs, until }),
      ],
      { payer: this.wallet },
    );

    return { built, datum: nextDatum };
  }

  /**
   * Claim one payout line `{ index, beneficiary, amount }` using its Merkle proof.
   * For token missions, the shard preserves all its ADA (`keeps_ada`) and the
   * caller provides `beneficiaryMinAda` (default 1.5 ADA) for the payout output.
   */
  async claimShare(params: {
    shardUtxo: UTxO;
    leaf: MissionLeaf;
    proof: MerkleStep[];
    beneficiaryMinAda?: bigint;
    nowMs?: number;
  }): Promise<{ built: BuiltTx; nextDatum: MissionShardDatum }> {
    const datum = decodeMissionShardDatum(params.shardUtxo.output.plutusData!);
    const inLovelace = utxoLovelace(params.shardUtxo);

    const nextDatum: MissionShardDatum = {
      ...datum,
      claimedHex: setClaimedBit(datum.claimedHex, params.leaf.index),
    };
    const shardAssetName = shardNameHex(datum.shard);
    const shardUnit = this.scripts.policyId + shardAssetName;

    let shardOutValue: Record<string, bigint>;
    let beneficiaryOutValue: Record<string, bigint>;

    if (datum.currency.kind === "ada") {
      const outLovelace = inLovelace - params.leaf.amountLovelace;
      if (outLovelace < 0n) {
        throw new Error(
          `Shard UTxO has ${inLovelace} lovelace, cannot pay ${params.leaf.amountLovelace}`,
        );
      }
      shardOutValue = { lovelace: outLovelace, [shardUnit]: 1n };
      beneficiaryOutValue = { lovelace: params.leaf.amountLovelace };
    } else {
      const currencyUnit = datum.currency.policy + datum.currency.name;
      const inToken = BigInt(
        params.shardUtxo.output.amount.find((a) => a.unit === currencyUnit)?.quantity ?? "0",
      );
      const outToken = inToken - params.leaf.amountLovelace;
      if (outToken < 0n) {
        throw new Error(
          `Shard UTxO has ${inToken} units of ${currencyUnit}, cannot pay ${params.leaf.amountLovelace}`,
        );
      }
      // keeps_ada: shard retains its own ADA; claimant covers beneficiary min-ADA.
      shardOutValue = {
        lovelace: inLovelace,
        [shardUnit]: 1n,
        ...(outToken > 0n ? { [currencyUnit]: outToken } : {}),
      };
      beneficiaryOutValue = {
        lovelace: params.beneficiaryMinAda ?? 1_500_000n,
        [currencyUnit]: params.leaf.amountLovelace,
      };
    }

    const rawNow = params.nowMs ?? (await chainTime(this.provider));
    const fromMs = this.alignSlotTimeMs(rawNow);
    const until = Math.min(fromMs + TX_VALIDITY_TTL_MS, datum.deadlineMs - 1000);
    if (until <= fromMs) {
      throw new Error("Mission shard deadline has already passed; cannot ClaimShare");
    }

    const built = await this.builder.build(
      [
        spend.plutus({
          utxo: params.shardUtxo,
          script: { code: this.scripts.spendScript, version: LANGUAGE_VERSION },
          redeemer: {
            // ClaimShare { leaf, proof } = Constr 2 [Leaf, List<Step>]
            data: mConStr2([
              encodeLeafData(params.leaf),
              params.proof.map(encodeMerkleStepData),
            ]),
          },
          label: "missionShard",
        }),
        output({
          address: this.scripts.address,
          value: shardOutValue,
          datum: { type: "inline", data: encodeMissionShardDatum(nextDatum) },
          label: "missionShardNext",
        }),
        output({
          address: params.leaf.beneficiary,
          value: beneficiaryOutValue,
          label: `missionPayout${params.leaf.index}`,
        }),
        validity({ from: fromMs, until }),
      ],
      { payer: this.wallet },
    );

    return { built, nextDatum };
  }

  /** After `deadlineMs`, committee sweeps remaining shard ADA and burns the shard token. */
  async sweep(params: {
    shardUtxo: UTxO;
    nowMs?: number;
  }): Promise<{ built: BuiltTx }> {
    const datum = decodeMissionShardDatum(params.shardUtxo.output.plutusData!);
    const shardAssetName = shardNameHex(datum.shard);
    const rawNow = params.nowMs ?? (await chainTime(this.provider));
    const fromMs = this.alignSlotTimeMs(Math.max(rawNow, datum.deadlineMs));

    const built = await this.builder.build(
      [
        ...(datum.committee.kind === "key"
          ? [guard.pubKey({ keyHash: datum.committee.hash })]
          : []),
        spend.plutus({
          utxo: params.shardUtxo,
          script: { code: this.scripts.spendScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr3([]) }, // Sweep = Constr 3 []
          label: "missionShard",
        }),
        mint.plutus({
          script: { code: this.scripts.mintScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr1([]) }, // Retire = Constr 1 []
          assets: { [shardAssetName]: -1n },
        }),
        validity({ from: fromMs, until: fromMs + TX_VALIDITY_TTL_MS }),
      ],
      { payer: this.wallet },
    );
    return { built };
  }
}
