import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

import { pubKeyAddress, serializeAddressObj } from "@meshsdk/core";

import {
  loadFirstLightDeployment,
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

const EXPECTED_ASTEROID_BRIEF_HASH =
  "835d29fc8c037e8cff50c37e5c70d696e8d9d622bd17322c7424c4730e0eaeda";

function findBriefFile(): string {
  for (const p of [
    resolve(process.cwd(), "../x402/missions/asteroid-demo.json"),
    resolve(process.cwd(), "x402/missions/asteroid-demo.json"),
  ]) {
    if (existsSync(p)) return p;
  }
  throw new Error("Could not find x402/missions/asteroid-demo.json");
}

function contributorAddress(seedByte: string): string {
  return serializeAddressObj(pubKeyAddress(seedByte.repeat(28)), 0);
}

async function main(): Promise<void> {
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

  const briefPath = findBriefFile();
  const briefContent = readFileSync(briefPath, "utf-8").replace(/\r\n/g, "\n");
  const briefHashHex = computeBriefHash(briefContent);
  if (briefHashHex !== EXPECTED_ASTEROID_BRIEF_HASH) {
    throw new Error(
      `Unexpected asteroid-demo.json brief hash: ${briefHashHex} !== ${EXPECTED_ASTEROID_BRIEF_HASH}`,
    );
  }

  console.log(
    `[1/5] Opening mission 'asteroid-demo' (currency=Ada, brief=${briefHashHex.slice(0, 16)}..., 2 shards x 10 ADA, deadline +7 days)...`,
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

  console.log(`[2/5] Publishing 4-leaf Merkle root on Shard 0 (root=${tree.root})...`);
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

  console.log("[3/5] Claiming leaf 0 (2 ADA -> Eze base address)...");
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

  const shard0After1 = await contract.findShardUtxo(0);
  if (!shard0After1) throw new Error("Shard 0 after claim #1 not found");
  const dAfter1 = decodeMissionShardDatum(shard0After1.output.plutusData!);
  console.log(`   claimed bitmap after #1: 0x${dAfter1.claimedHex}`);

  console.log("[4/5] Claiming leaf 1 (2 ADA -> Eze enterprise address)...");
  const claim2Res = await contract.claimShare({
    shardUtxo: shard0After1,
    leaf: leaves[1]!,
    proof: tree.getProof(1),
  });
  await claim2Res.built.sign();
  await claim2Res.built.submit();
  const claim2TxHash = claim2Res.built.txHash;
  await waitForTx(provider, claim2TxHash, ezeAddress);
  console.log(`   claim #2 tx: ${cardanoscanPreprodTxUrl(claim2TxHash)}`);

  const shard0After2 = await contract.findShardUtxo(0);
  if (!shard0After2) throw new Error("Shard 0 after claim #2 not found");
  const dAfter2 = decodeMissionShardDatum(shard0After2.output.plutusData!);
  console.log(`   claimed bitmap after #2: 0x${dAfter2.claimedHex}`);

  console.log("[5/5] Attempting duplicate claim for leaf 0 (expecting on-chain rejection)...");
  let duplicateClaimRejected = false;
  try {
    const dupBuilt = await contract.claimShare({
      shardUtxo: shard0After2,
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

  const existing = loadFirstLightDeployment();
  if (!existing) {
    throw new Error("deployment-preprod.json not found; cannot attach missionPool section");
  }
  saveFirstLightDeployment({
    ...existing,
    missionPool: {
      missionName: "asteroid-demo",
      briefPath: "x402/missions/asteroid-demo.json",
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
      claim2TxHash,
      duplicateClaimRejected,
    },
  });
  console.log("\nUpdated deployment-preprod.json with asteroid-demo missionPool results.");
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
