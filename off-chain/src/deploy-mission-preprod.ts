import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { pubKeyAddress, serializeAddressObj } from "@meshsdk/core";

import {
  loadFirstLightDeployment,
  type MissionPoolDeploymentRecord,
  saveFirstLightDeployment,
} from "./deploy-preprod.js";
import { paymentKeyHashOfAddress } from "./first-light.js";
import { cardanoscanPreprodAddressUrl, cardanoscanPreprodTxUrl } from "./hunter.js";
import {
  buildMerkleTree,
  computeBriefHash,
  decodeMissionShardDatum,
  type MissionLeaf,
  MissionPoolContract,
  openMission,
} from "./mission.js";
import { createWalletFromEnv, loadEnv, resolveNetwork, waitForTx } from "./node.js";

type MissionSpec = {
  id: string;
  briefRelPath: string;
  expectedBriefHash: string;
  claims: number;
  verifyDuplicate: boolean;
};

const MISSION_SPECS: Record<string, MissionSpec> = {
  "asteroid-demo": {
    id: "asteroid-demo",
    briefRelPath: "x402/missions/asteroid-demo.json",
    expectedBriefHash: "835d29fc8c037e8cff50c37e5c70d696e8d9d622bd17322c7424c4730e0eaeda",
    claims: 2,
    verifyDuplicate: true,
  },
  "crypto-break": {
    id: "crypto-break",
    briefRelPath: "x402/missions/crypto-break.json",
    expectedBriefHash: "94cd775880b80702d4ef8e0f7580e73b9543ddbf0e118d847946798579a31c4d",
    claims: 1,
    verifyDuplicate: false,
  },
  "antibiotic-demo": {
    id: "antibiotic-demo",
    briefRelPath: "x402/missions/antibiotic-demo.json",
    expectedBriefHash: "6ac91ef82a262dbfd8803f06e8654ea625a31737c7fb72cc1a1190c359a2cc37",
    claims: 1,
    verifyDuplicate: false,
  },
};

function parseMissionArg(argv: string[]): MissionSpec {
  let id = "asteroid-demo";
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]!;
    if (arg === "--mission" && argv[i + 1]) {
      id = argv[++i]!;
    } else if (arg.startsWith("--mission=")) {
      id = arg.slice("--mission=".length);
    } else if (!arg.startsWith("-")) {
      id = arg;
    }
  }
  const spec = MISSION_SPECS[id];
  if (!spec) {
    throw new Error(`Unknown mission '${id}'. Expected one of: ${Object.keys(MISSION_SPECS).join(", ")}`);
  }
  return spec;
}

function findBriefFile(relPath: string): string {
  for (const p of [resolve(process.cwd(), "..", relPath), resolve(process.cwd(), relPath)]) {
    if (existsSync(p)) return p;
  }
  throw new Error(`Could not find ${relPath}`);
}

function contributorAddress(seedByte: string): string {
  return serializeAddressObj(pubKeyAddress(seedByte.repeat(28)), 0);
}

async function main(): Promise<void> {
  const spec = parseMissionArg(process.argv.slice(2));
  const envRes = loadEnv();
  if (!envRes.ok) {
    throw new Error(`Missing env vars: ${envRes.missing.join(", ")}`);
  }
  const env = envRes.env;
  const { wallet, provider } = await createWalletFromEnv(env);
  const network = await resolveNetwork(env, provider);
  const ezeAddress = await wallet.getChangeAddress();
  const ezePaymentHash = paymentKeyHashOfAddress(ezeAddress);
  // Second address controlled by Eze (enterprise address using Eze's same payment key).
  const ezeEnterpriseAddress = serializeAddressObj(pubKeyAddress(ezePaymentHash), 0);

  const briefPath = findBriefFile(spec.briefRelPath);
  const briefContent = readFileSync(briefPath, "utf-8").replace(/\r\n/g, "\n");
  const briefHashHex = computeBriefHash(briefContent);
  if (briefHashHex !== spec.expectedBriefHash) {
    throw new Error(
      `Unexpected ${spec.id} brief hash: ${briefHashHex} !== ${spec.expectedBriefHash}`,
    );
  }

  const totalSteps = 2 + spec.claims + (spec.verifyDuplicate ? 1 : 0);
  console.log(
    `[1/${totalSteps}] Opening mission '${spec.id}' (currency=Ada, brief=${briefHashHex.slice(0, 16)}..., 2 shards x 10 ADA, deadline +7 days)...`,
  );
  const opened = await openMission({
    provider,
    network,
    wallet,
    briefHashHex,
    currency: { kind: "ada" },
    shardCount: 2,
    lovelacePerShard: 10_000_000n,
    claimedBytesLength: 2,
    committeeVkh: ezePaymentHash,
  });
  await opened.built.sign();
  await opened.built.submit();
  const openTxHash = opened.built.txHash;
  await waitForTx(provider, openTxHash, ezeAddress);
  console.log(`   policyId: ${opened.scripts.policyId}`);
  console.log(`   address:  ${cardanoscanPreprodAddressUrl(opened.scripts.address)}`);
  console.log(`   open tx:  ${cardanoscanPreprodTxUrl(openTxHash)}`);

  const contract = new MissionPoolContract({
    provider,
    network,
    wallet,
    seedUtxo: opened.seedUtxo,
  });

  const shard0Utxo = await contract.findShardUtxo(0);
  if (!shard0Utxo) throw new Error("Opened Shard 0 UTxO not found");

  // Build 4-leaf Merkle tree (>= 1.5 ADA each; total 7.5 ADA <= 10 ADA shard balance).
  const leaves: MissionLeaf[] = [
    { index: 0, beneficiary: ezeAddress, amountLovelace: 2_000_000n },
    { index: 1, beneficiary: ezeEnterpriseAddress, amountLovelace: 2_000_000n },
    { index: 2, beneficiary: contributorAddress("a1"), amountLovelace: 2_000_000n },
    { index: 3, beneficiary: contributorAddress("a2"), amountLovelace: 1_500_000n },
  ];
  const tree = buildMerkleTree(leaves);

  console.log(`[2/${totalSteps}] Publishing 4-leaf Merkle root on Shard 0 (root=${tree.root})...`);
  const pubRes = await contract.publishRoot({
    shardUtxo: shard0Utxo,
    rootHex: tree.root,
  });
  await pubRes.built.sign();
  await pubRes.built.submit();
  const publishTxHash = pubRes.built.txHash;
  await waitForTx(provider, publishTxHash, ezeAddress);
  console.log(`   publish tx: ${cardanoscanPreprodTxUrl(publishTxHash)}`);

  const shard0Published = await contract.findShardUtxo(0);
  if (!shard0Published) throw new Error("Published Shard 0 UTxO not found");

  console.log(`[3/${totalSteps}] Claiming leaf 0 (2 ADA -> Eze base address)...`);
  const claim1Res = await contract.claimShare({
    shardUtxo: shard0Published,
    leaf: leaves[0]!,
    proof: tree.getProof(0),
  });
  await claim1Res.built.sign();
  await claim1Res.built.submit();
  const claim1TxHash = claim1Res.built.txHash;
  await waitForTx(provider, claim1TxHash, ezeAddress);
  console.log(`   claim #1 tx: ${cardanoscanPreprodTxUrl(claim1TxHash)}`);

  let latestShardUtxo = await contract.findShardUtxo(0);
  if (!latestShardUtxo) throw new Error("Shard 0 after claim #1 not found");
  const dAfter1 = decodeMissionShardDatum(latestShardUtxo.output.plutusData!);
  console.log(`   claimed bitmap after #1: 0x${dAfter1.claimedHex}`);

  let claim2TxHash: string | undefined;
  if (spec.claims >= 2) {
    console.log(`[4/${totalSteps}] Claiming leaf 1 (2 ADA -> Eze enterprise address)...`);
    const claim2Res = await contract.claimShare({
      shardUtxo: latestShardUtxo,
      leaf: leaves[1]!,
      proof: tree.getProof(1),
    });
    await claim2Res.built.sign();
    await claim2Res.built.submit();
    claim2TxHash = claim2Res.built.txHash;
    await waitForTx(provider, claim2TxHash, ezeAddress);
    console.log(`   claim #2 tx: ${cardanoscanPreprodTxUrl(claim2TxHash)}`);

    latestShardUtxo = await contract.findShardUtxo(0);
    if (!latestShardUtxo) throw new Error("Shard 0 after claim #2 not found");
    const dAfter2 = decodeMissionShardDatum(latestShardUtxo.output.plutusData!);
    console.log(`   claimed bitmap after #2: 0x${dAfter2.claimedHex}`);
  }

  let duplicateClaimRejected: boolean | undefined;
  if (spec.verifyDuplicate) {
    console.log(
      `[${totalSteps}/${totalSteps}] Attempting duplicate claim for leaf 0 (expecting on-chain rejection)...`,
    );
    try {
      const dupBuilt = await contract.claimShare({
        shardUtxo: latestShardUtxo,
        leaf: leaves[0]!,
        proof: tree.getProof(0),
      });
      await dupBuilt.built.sign();
      await dupBuilt.built.submit();
      throw new Error("UNEXPECTED: duplicate claim succeeded when it must fail on-chain");
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (msg.startsWith("UNEXPECTED:")) throw err;
      duplicateClaimRejected = true;
      console.log("   duplicate claim rejected (verified on-chain).");
    }
  }

  const existing = loadFirstLightDeployment();
  if (!existing) {
    throw new Error("deployment-preprod.json not found; cannot attach missionPool section");
  }
  const record: MissionPoolDeploymentRecord = {
    missionName: spec.id,
    briefPath: spec.briefRelPath,
    currency: "ADA",
    briefHash: briefHashHex,
    seedUtxo: opened.seedUtxo,
    policyId: opened.scripts.policyId,
    address: opened.scripts.address,
    shardCount: 2,
    lovelacePerShard: "10000000",
    deadlineMs: opened.deadlineMs,
    merkleRoot: tree.root,
    openTxHash,
    publishTxHash,
    claim1TxHash,
    ...(claim2TxHash ? { claim2TxHash } : {}),
    ...(duplicateClaimRejected !== undefined ? { duplicateClaimRejected } : {}),
  };
  saveFirstLightDeployment({
    ...existing,
    ...(spec.id === "asteroid-demo" ? { missionPool: record } : {}),
    missionPools: {
      ...(existing.missionPools ?? (existing.missionPool ? { "asteroid-demo": existing.missionPool } : {})),
      [spec.id]: record,
    },
  });
  console.log(`\nUpdated deployment-preprod.json with ${spec.id} missionPools record.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
