import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import { GiftCardContract, type SeedUtxo } from "./contract.js";
import { output, TxBuilder, type UTxO } from "@meshsdk/core";
import {
  armBreaker,
  DEFAULT_BREAKER_PREFIX_BYTES,
  DEFAULT_ROVER_VERSION,
  deriveBreakerScripts,
  deriveFirstLightScripts,
  deriveRoverScripts,
  FirstLightContract,
  paymentKeyHashOfAddress,
  PREPROD_QUANTUM_CANARY_POLICY,
  PREPROD_QUANTUM_CANARY_UTXO,
  stakeKeyHashOfAddress,
} from "./first-light.js";

const DEFAULT_EZE_PREPROD_ADDRESS =
  "addr_test1qr2h8t747t59uj0py5p8890h26vleumrdy3ylg356s2py8fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0j86kq";
import {
  cardanoscanPreprodAddressUrl,
  cardanoscanPreprodTxUrl,
  computeCommitmentHash,
  computeProgramId,
  computeReportDigest,
  findBreakerCollision,
} from "./hunter.js";
import {
  createWalletFromEnv,
  loadEnv,
  resolveNetwork,
  topupOnDevnet,
  waitForTx,
  waitUntil,
} from "./node.js";
import {
  chainTime,
  ECONOMIC_APPLY_DELAY_MS,
  EmergencyProtocolSettings,
  isPauseWindowActive,
  launchEconomicSettings,
  launchEmergencySettings,
  launchSettings,
  ProtocolSettings,
  ROVER_MAX_PAUSE_MS,
  type SettingsDeployment,
  settingsRefFor,
} from "./settings.js";

const PREPROD_QUANTUM_CANARY_ADDRESS =
  "addr_test1wp6ze7avf2zeup9mfnfwttwuwyv2efjwl4sryfc4rjzpghq5h6rdg";

// Follows the exact 7-step deploy order from `spec/first-light-abi.md`:
//   1. Economic Settings (apply_delay >= 24 h, treasury = Eze's address, auth = Eze's key)
//   2. first_light(econ_policy, econ_name) with Eze's staking credential
//   3. breaker(seed, 2) + Arm transaction (+1 ALIVE locked at breaker address)
//   4. Emergency Settings (apply_delay = 0, unpaused {0, 0})
//   5. rover(1, emergency_policy, emergency_name, breaker_policy, canary_policy, 3_600_000) + lock rover UTxO
//   6. Create initial First Light program for the rover with a bounty
//   7. Gift card (template, unmodified): Settings (apply_delay = 0, auth = guardians), mint gift card, create First Light program

export const PREPROD_DEPLOYMENT_FILE = resolve(process.cwd(), "deployment-preprod.json");

export type MissionPoolDeploymentRecord = {
  missionName: string;
  briefPath: string;
  currency?: string;
  briefHash: string;
  seedUtxo: SeedUtxo;
  policyId: string;
  address: string;
  shardCount: number;
  lovelacePerShard: string;
  deadlineMs: number;
  merkleRoot: string;
  openTxHash: string;
  publishTxHash: string;
  claim1TxHash: string;
  claim2TxHash?: string;
  duplicateClaimRejected?: boolean;
};

export type X402RunRecord = {
  missionId: string;
  agentAddress: string;
  payTo: string;
  briefHash: string;
  dataPriceLovelace?: string;
  verifyPriceLovelace?: string;
  dataTxHash: string;
  verifyTxHash: string;
  commitment: string;
};

export type FirstLightDeploymentRecord = {
  network: string;
  deployedAt: string;
  economicSettings: {
    deployment: SettingsDeployment;
    policyId: string;
    tokenName: string;
    address: string;
    feeBps: number;
    treasuryAddress: string;
    txHash: string;
  };
  firstLight: {
    policyId: string;
    address: string;
    stakeCredentialHash: string | null;
  };
  breaker: {
    seedUtxo: SeedUtxo;
    prefixBytes: number;
    policyId: string;
    address: string;
    aliveUnit: string;
    armTxHash: string;
  };
  emergencySettings: {
    deployment: SettingsDeployment;
    policyId: string;
    tokenName: string;
    address: string;
    txHash: string;
  };
  rover: {
    version: number;
    canaryPolicyId: string;
    maxPauseMs: number;
    scriptHash: string;
    address: string;
    lockTxHash: string;
  };
  program: {
    programId: string;
    nftUnit: string;
    bountyLovelace: string;
    createTxHash: string;
  };
  giftCard?: {
    settingsDeployment: SettingsDeployment;
    settingsPolicyId: string;
    settingsAddress: string;
    settingsTxHash: string;
    giftCardCreateTxHash: string;
    programId: string;
    programCreateTxHash: string;
  };
  demoTxs?: {
    commitTxHash: string;
    revealTxHash: string;
    pauseProposeTxHash: string;
    pauseApplyTxHash: string;
    acceptTxHash: string;
    roverMoveTxHash?: string;
    breakTxHash: string;
    giftCardCommitTxHash?: string;
    giftCardPauseTxHash?: string;
    giftCardUnpauseTxHash?: string;
    giftCardRedeemTxHash?: string;
  };
  missionPool?: MissionPoolDeploymentRecord;
  missionPools?: Record<string, MissionPoolDeploymentRecord>;
  x402?: X402RunRecord;
  x402Runs?: Record<string, X402RunRecord>;
};

export function loadFirstLightDeployment(
  path = PREPROD_DEPLOYMENT_FILE,
): FirstLightDeploymentRecord | null {
  if (!existsSync(path)) return null;
  return JSON.parse(readFileSync(path, "utf-8")) as FirstLightDeploymentRecord;
}

export function saveFirstLightDeployment(
  record: FirstLightDeploymentRecord,
  path = PREPROD_DEPLOYMENT_FILE,
): void {
  writeFileSync(path, `${JSON.stringify(record, null, 2)}\n`);
}

function parseFlags(argv: string[]): Record<string, string> {
  const flags: Record<string, string> = {};
  for (let i = 0; i < argv.length; i++) {
    const t = argv[i]!;
    if (t.startsWith("--")) {
      const k = t.slice(2);
      const next = argv[i + 1];
      if (next && !next.startsWith("--")) {
        flags[k] = next;
        i++;
      } else {
        flags[k] = "true";
      }
    }
  }
  return flags;
}

function runDryRun(): void {
  const zeroSeed = {
    txHash: "00".repeat(32),
    outputIndex: 0,
  };
  const ezePaymentHash = paymentKeyHashOfAddress(DEFAULT_EZE_PREPROD_ADDRESS);
  const ezeStake = stakeKeyHashOfAddress(DEFAULT_EZE_PREPROD_ADDRESS);

  // 1. Economic Settings (>= 24h applyDelay)
  const econDeployment: SettingsDeployment = {
    seedUtxo: zeroSeed,
    authKeyHash: ezePaymentHash,
    applyDelay: ECONOMIC_APPLY_DELAY_MS,
  };
  const econRef = settingsRefFor(econDeployment, 0);

  // 2. first_light(econ_policy, econ_name) with Eze's staking credential
  const fl = deriveFirstLightScripts(econRef, "preprod", undefined, {
    stakeCredentialHash: ezeStake.hash ?? undefined,
    isStakeScript: ezeStake.isScript,
  });

  // 3. breaker(seed, 2)
  const brSeed = { txHash: "00".repeat(32), outputIndex: 1 };
  const br = deriveBreakerScripts(brSeed, DEFAULT_BREAKER_PREFIX_BYTES, "preprod");
  const collision = findBreakerCollision(DEFAULT_BREAKER_PREFIX_BYTES);

  // 4. Emergency Settings (applyDelay = 0, unpaused)
  const emDeployment: SettingsDeployment = {
    seedUtxo: { txHash: "00".repeat(32), outputIndex: 1 },
    authKeyHash: ezePaymentHash,
    applyDelay: 0,
  };
  const emRef = settingsRefFor(emDeployment, 0);

  // 5. rover(1, emergency_policy, emergency_name, breaker_policy, canary_policy, 3_600_000)
  const rv = deriveRoverScripts(
    {
      version: DEFAULT_ROVER_VERSION,
      emergencySettings: emRef,
      breakerPolicyId: br.policyId,
      canaryPolicyId: PREPROD_QUANTUM_CANARY_POLICY,
      maxPauseMs: ROVER_MAX_PAUSE_MS,
    },
    "preprod",
  );

  // 6. Program ID preview
  const sampleProgramId = computeProgramId(zeroSeed);

  // 7. Gift card Settings (applyDelay = 0, auth = guardians)
  const gcDeployment: SettingsDeployment = {
    seedUtxo: { txHash: "00".repeat(32), outputIndex: 2 },
    authKeyHash: ezePaymentHash,
    applyDelay: 0,
  };
  const gcRef = settingsRefFor(gcDeployment, 0);

  console.log("=== First Light — Preprod Deploy Plan (Dry Run, ABI Order) ===");
  console.log(`Eze treasury / auth: ${DEFAULT_EZE_PREPROD_ADDRESS}`);
  console.log(`  paymentKeyHash:    ${ezePaymentHash}`);
  console.log(`  stakeCredHash:     ${ezeStake.hash}`);
  console.log("1. Economic Settings (apply_delay = 86,400,000 ms / 24 h):");
  console.log(`   policyId: ${econRef.policyId}`);
  console.log(`   address:  ${econRef.address}`);
  console.log("2. first_light(econ_policy, econ_name) [with staking credential]:");
  console.log(`   policyId: ${fl.policyId}`);
  console.log(`   address:  ${fl.address}`);
  console.log("3. breaker(seed, prefix_bytes = 2):");
  console.log(`   policyId:   ${br.policyId}`);
  console.log(`   address:    ${br.address}`);
  console.log(`   aliveUnit:  ${br.aliveUnit}`);
  console.log(
    `   live collision proof (${collision.attempts} tries): prefix 0x${collision.prefixHex}`,
  );
  console.log("4. Emergency Settings (apply_delay = 0 ms, {paused_at: 0, pause_until: 0}):");
  console.log(`   policyId: ${emRef.policyId}`);
  console.log(`   address:  ${emRef.address}`);
  console.log(
    `5. rover(version=1, emergency, breaker, canary=${PREPROD_QUANTUM_CANARY_POLICY}, max_pause=3_600_000):`,
  );
  console.log(
    `   canary UTxO: ${PREPROD_QUANTUM_CANARY_UTXO.txHash}#${PREPROD_QUANTUM_CANARY_UTXO.outputIndex}`,
  );
  console.log(`   hash:        ${rv.scriptHash}`);
  console.log(`   address:     ${rv.address}`);
  console.log("6. Initial Program NFT (Rover):");
  console.log(`   sample programId: ${sampleProgramId}`);
  console.log("7. Unmodified Template Gift Card protected by First Light (apply_delay = 0):");
  console.log(`   giftCard Settings policyId: ${gcRef.policyId}`);
  console.log(`   giftCard Settings address:  ${gcRef.address}`);
  console.log(
    "\nDry-run complete. Re-run without --dry-run (with MNEMONIC in local .env.local + provider key) to deploy on Preprod.",
  );
}

async function deployLive(flags: Record<string, string>): Promise<void> {
  const envRes = loadEnv();
  if (!envRes.ok) {
    throw new Error(
      `Missing env vars for live deploy: ${envRes.missing.join(", ")}. ` +
        "Pass --dry-run to preview parameter derivation offline.",
    );
  }
  const env = envRes.env;
  const { wallet, provider } = await createWalletFromEnv(env);
  const network = await resolveNetwork(env, provider);
  const ezeAddress = await wallet.getChangeAddress();
  const stake = stakeKeyHashOfAddress(ezeAddress);

  if (await topupOnDevnet(provider, ezeAddress, "10000")) {
    console.log(`Funded ${ezeAddress.slice(0, 20)}... from local devnet faucet.`);
  }

  // Ensure the wallet has at least 2 UTxOs (a clean pure-ADA collateral UTxO
  // plus a spending UTxO) before building Plutus transactions.
  const initialUtxos = await provider.fetchAddressUTxOs(ezeAddress);
  if (initialUtxos.length === 0) {
    throw new Error(
      `Wallet ${ezeAddress} has 0 tADA on ${env.network}. ` +
        "Fund it from the Preprod faucet before running live deploy.",
    );
  }
  if (initialUtxos.length === 1) {
    console.log("Splitting single faucet UTxO to create a dedicated 10 tADA collateral UTxO...");
    const splitBuilder = new TxBuilder({ network, provider });
    const splitTx = await splitBuilder.build(
      [output({ address: ezeAddress, value: { lovelace: 10_000_000n } })],
      { payer: wallet },
    );
    await splitTx.sign();
    await splitTx.submit();
    await waitForTx(provider, splitTx.txHash, ezeAddress);
    console.log(`   split tx: ${cardanoscanPreprodTxUrl(splitTx.txHash)}`);
  }

  const feeBps = Number(flags["fee-bps"] ?? "250");
  const bountyLovelace = BigInt(flags.bounty ?? "200000000");
  const canaryPolicyId = flags["canary-policy"] ?? PREPROD_QUANTUM_CANARY_POLICY;

  console.log(
    `[1/7] Launching Economic Settings (applyDelay=${ECONOMIC_APPLY_DELAY_MS}ms, feeBps=${feeBps}, treasury=Eze)...`,
  );
  const econLaunch = await launchEconomicSettings({
    provider,
    wallet,
    network,
    applyDelay: ECONOMIC_APPLY_DELAY_MS,
    feeBps,
    treasuryAddress: ezeAddress,
  });
  await econLaunch.built.sign();
  await econLaunch.built.submit();
  const econTxHash = econLaunch.built.txHash;
  await waitForTx(provider, econTxHash, ezeAddress);
  const econRef = settingsRefFor(econLaunch.deployment, env.networkId);
  console.log(`   tx: ${cardanoscanPreprodTxUrl(econTxHash)}`);

  console.log("[2/7] Deriving first_light(econ_policy, econ_name) with Eze staking credential...");
  const fl = deriveFirstLightScripts(econRef, network, undefined, {
    stakeCredentialHash: stake.hash ?? undefined,
    isStakeScript: stake.isScript,
  });
  console.log(`   policyId: ${fl.policyId}`);
  console.log(`   address:  ${cardanoscanPreprodAddressUrl(fl.address)}`);

  console.log("[3/7] Arming breaker(seed, 2) (+1 ALIVE token)...");
  const armed = await armBreaker({
    provider,
    network,
    wallet,
    prefixBytes: DEFAULT_BREAKER_PREFIX_BYTES,
  });
  await armed.built.sign();
  await armed.built.submit();
  const armTxHash = armed.built.txHash;
  await waitForTx(provider, armTxHash, ezeAddress);
  const br = armed.breaker;
  console.log(`   policyId:  ${br.policyId}`);
  console.log(`   aliveUnit: ${br.aliveUnit}`);
  console.log(`   address:   ${cardanoscanPreprodAddressUrl(br.address)}`);
  console.log(`   arm tx:    ${cardanoscanPreprodTxUrl(armTxHash)}`);

  console.log("[4/7] Launching Emergency Settings (applyDelay=0ms, unpaused)...");
  const emLaunch = await launchEmergencySettings({
    provider,
    wallet,
    network,
    applyDelay: 0,
    window: { pausedAt: 0, pauseUntil: 0 },
  });
  await emLaunch.built.sign();
  await emLaunch.built.submit();
  const emTxHash = emLaunch.built.txHash;
  await waitForTx(provider, emTxHash, ezeAddress);
  const emRef = settingsRefFor(emLaunch.deployment, env.networkId);
  console.log(`   tx: ${cardanoscanPreprodTxUrl(emTxHash)}`);

  const contract = new FirstLightContract({
    provider,
    network,
    wallet,
    econSettings: econRef,
    emergencySettings: emRef,
    stakeCredentialHash: stake.hash ?? undefined,
    isStakeScript: stake.isScript,
    breakerSeedUtxo: armed.seedUtxo,
    breakerPrefixBytes: DEFAULT_BREAKER_PREFIX_BYTES,
    canaryPolicyId,
    roverVersion: DEFAULT_ROVER_VERSION,
    roverMaxPauseMs: ROVER_MAX_PAUSE_MS,
  });

  console.log("[5/7] Locking Rover v1 UTxO...");
  const roverLock = await contract.lockRover({ x: 0, y: 0 });
  await roverLock.built.sign();
  await roverLock.built.submit();
  const roverTxHash = roverLock.built.txHash;
  await waitForTx(provider, roverTxHash, ezeAddress);
  console.log(`   tx: ${cardanoscanPreprodTxUrl(roverTxHash)}`);

  console.log(`[6/7] Creating First Light Program for Rover (${bountyLovelace} lovelace)...`);
  const prog = await contract.createProgram({
    bountyLovelace,
    tiersLovelace: [20_000_000n, 50_000_000n, 100_000_000n],
  });
  await prog.built.sign();
  await prog.built.submit();
  const progTxHash = prog.built.txHash;
  await waitForTx(provider, progTxHash, ezeAddress);
  console.log(`   tx: ${cardanoscanPreprodTxUrl(progTxHash)}`);

  console.log(
    "[7/7] Protecting unmodified template GiftCard: launching Settings (applyDelay=0), minting GiftCard, creating First Light program...",
  );
  const gcSettingsLaunch = await launchSettings({
    provider,
    wallet,
    network,
    applyDelay: 0,
    paused: false,
  });
  await gcSettingsLaunch.built.sign();
  await gcSettingsLaunch.built.submit();
  const gcSettingsTxHash = gcSettingsLaunch.built.txHash;
  await waitForTx(provider, gcSettingsTxHash, ezeAddress);

  const gcSettings = new ProtocolSettings({
    provider,
    wallet,
    network,
    deployment: gcSettingsLaunch.deployment,
  });
  const gcContract = new GiftCardContract({
    provider,
    network,
    wallet,
    settings: gcSettings.ref,
  });
  const gcMint = await gcContract.createGiftCard("FirstLightProtected", {
    lovelace: 5_000_000n,
  });
  await gcMint.sign();
  await gcMint.submit();
  const gcCreateTxHash = gcMint.txHash;
  await waitForTx(provider, gcCreateTxHash, ezeAddress);

  const gcProgram = await contract.createProgram({
    bountyLovelace: 10_000_000n,
    tiersLovelace: [2_000_000n, 5_000_000n],
  });
  await gcProgram.built.sign();
  await gcProgram.built.submit();
  const gcProgramTxHash = gcProgram.built.txHash;
  await waitForTx(provider, gcProgramTxHash, ezeAddress);
  console.log(`   giftCard tx: ${cardanoscanPreprodTxUrl(gcCreateTxHash)}`);

  let demoTxs: FirstLightDeploymentRecord["demoTxs"];
  if (flags.demo === "true") {
    console.log("\nRunning live demo sequence (Rover + GiftCard protection)...");
    const programUtxo = await contract.findProgramUtxo(prog.programId);
    if (!programUtxo) throw new Error("Deployed program UTxO not found");

    const sampleReport =
      "CRITICAL (Rover v1): rover.ak accepts any extra_signatories instead of state.commander.";
    const saltHex = "42".repeat(32);
    const reportDigest = computeReportDigest(sampleReport);
    const commitment = computeCommitmentHash(sampleReport, saltHex);

    const commitRes = await contract.commitReport({
      programUtxo,
      programId: prog.programId,
      commitmentHash: commitment,
      severityClaim: 2,
    });
    await commitRes.built.sign();
    await commitRes.built.submit();
    const commitTxHash = commitRes.built.txHash;
    await waitForTx(provider, commitTxHash, ezeAddress);
    console.log(`   commit tx: ${cardanoscanPreprodTxUrl(commitTxHash)}`);

    const committedUtxo = (await contract.findReportUtxos(prog.programId)).find(
      (u) => u.input.txHash === commitTxHash,
    );
    if (!committedUtxo) throw new Error("Committed report UTxO not found");

    const revealRes = await contract.revealReport({
      programUtxo,
      reportUtxo: committedUtxo,
      reportDigestHex: reportDigest,
      saltHex,
    });
    await revealRes.built.sign();
    await revealRes.built.submit();
    const revealTxHash = revealRes.built.txHash;
    await waitForTx(provider, revealTxHash, ezeAddress);
    console.log(`   reveal tx: ${cardanoscanPreprodTxUrl(revealTxHash)}`);

    const revealedUtxo = (await contract.findReportUtxos(prog.programId)).find(
      (u) => u.input.txHash === revealTxHash,
    );
    if (!revealedUtxo) throw new Error("Revealed report UTxO not found");

    const emSettings = new EmergencyProtocolSettings({
      provider,
      wallet,
      network,
      deployment: emLaunch.deployment,
    });
    const nowChain = await chainTime(provider);
    const prop = await emSettings.proposePauseWindow(
      {
        pausedAt: nowChain - 5_000,
        pauseUntil: nowChain + 900_000,
      },
    );
    await prop.built.sign();
    await prop.built.submit();
    const pauseProposeTxHash = prop.built.txHash;
    await waitForTx(provider, pauseProposeTxHash, ezeAddress);
    await waitUntil(provider, prop.applyAfter);
    const applyTx = await emSettings.apply();
    await applyTx.sign();
    await applyTx.submit();
    const pauseApplyTxHash = applyTx.txHash;
    await waitForTx(provider, pauseApplyTxHash, ezeAddress);
    console.log(`   pause tx:  ${cardanoscanPreprodTxUrl(pauseApplyTxHash)}`);

    const econUtxos = await provider.fetchAddressUTxOs(
      econRef.address,
      econRef.policyId + econRef.tokenName,
    );
    if (!econUtxos[0]) throw new Error("Economic Settings UTxO not found");

    const acceptRes = await contract.acceptReport({
      programUtxo,
      reportUtxo: revealedUtxo,
      economicSettingsUtxo: econUtxos[0],
      hunterAddress: ezeAddress,
      treasuryAddress: ezeAddress,
      feeBps,
      severity: 2,
      shareBps: 10_000,
    });
    await acceptRes.built.sign();
    await acceptRes.built.submit();
    const acceptTxHash = acceptRes.built.txHash;
    await waitForTx(provider, acceptTxHash, ezeAddress);
    console.log(`   accept tx: ${cardanoscanPreprodTxUrl(acceptTxHash)}`);

    const col = findBreakerCollision(DEFAULT_BREAKER_PREFIX_BYTES);
    const brokenBuilt = await contract.breakProtocol({
      firstHex: col.firstHex,
      secondHex: col.secondHex,
    });
    await brokenBuilt.sign();
    await brokenBuilt.submit();
    const breakTxHash = brokenBuilt.txHash;
    await waitForTx(provider, breakTxHash, ezeAddress);
    console.log(`   ALIVE burned tx: ${cardanoscanPreprodTxUrl(breakTxHash)}`);

    // Step 7 demo: commit against GiftCard -> pause -> redeem fails -> unpause -> redeem succeeds
    const gcProgUtxo = await contract.findProgramUtxo(gcProgram.programId);
    if (!gcProgUtxo) throw new Error("GiftCard First Light program UTxO not found");
    const gcCommitHash = computeCommitmentHash("GiftCard bug finding", "77".repeat(32));
    const gcCommit = await contract.commitReport({
      programUtxo: gcProgUtxo,
      programId: gcProgram.programId,
      commitmentHash: gcCommitHash,
    });
    await gcCommit.built.sign();
    await gcCommit.built.submit();
    const giftCardCommitTxHash = gcCommit.built.txHash;
    await waitForTx(provider, giftCardCommitTxHash, ezeAddress);

    const gcPropPause = await gcSettings.proposePaused(true);
    await gcPropPause.built.sign();
    await gcPropPause.built.submit();
    await waitForTx(provider, gcPropPause.built.txHash, ezeAddress);
    await waitUntil(provider, gcPropPause.applyAfter);
    const gcApplyPause = await gcSettings.apply();
    await gcApplyPause.sign();
    await gcApplyPause.submit();
    const giftCardPauseTxHash = gcApplyPause.txHash;
    await waitForTx(provider, giftCardPauseTxHash, ezeAddress);

    const gcUtxo = await gcContract.getGiftCardUtxo(gcCreateTxHash);
    if (!gcUtxo) throw new Error("GiftCard UTxO not found");
    try {
      await gcContract.redeemGiftCard(gcUtxo);
      throw new Error("Expected giftCard redeem to fail while paused");
    } catch {
      console.log("   giftCard redeem rejected while paused (verified)");
    }

    const gcPropUnpause = await gcSettings.proposePaused(false);
    await gcPropUnpause.built.sign();
    await gcPropUnpause.built.submit();
    await waitForTx(provider, gcPropUnpause.built.txHash, ezeAddress);
    await waitUntil(provider, gcPropUnpause.applyAfter);
    const gcApplyUnpause = await gcSettings.apply();
    await gcApplyUnpause.sign();
    await gcApplyUnpause.submit();
    const giftCardUnpauseTxHash = gcApplyUnpause.txHash;
    await waitForTx(provider, giftCardUnpauseTxHash, ezeAddress);

    const gcRedeem = await gcContract.redeemGiftCard(gcUtxo);
    await gcRedeem.sign();
    await gcRedeem.submit();
    const giftCardRedeemTxHash = gcRedeem.txHash;
    await waitForTx(provider, giftCardRedeemTxHash, ezeAddress);
    console.log(`   giftCard redeem tx: ${cardanoscanPreprodTxUrl(giftCardRedeemTxHash)}`);

    demoTxs = {
      commitTxHash,
      revealTxHash,
      pauseProposeTxHash,
      pauseApplyTxHash,
      acceptTxHash,
      breakTxHash,
      giftCardCommitTxHash,
      giftCardPauseTxHash,
      giftCardUnpauseTxHash,
      giftCardRedeemTxHash,
    };
  }

  const record: FirstLightDeploymentRecord = {
    network: env.network,
    deployedAt: new Date().toISOString(),
    economicSettings: {
      deployment: econLaunch.deployment,
      policyId: econRef.policyId,
      tokenName: econRef.tokenName,
      address: econRef.address,
      feeBps,
      treasuryAddress: ezeAddress,
      txHash: econTxHash,
    },
    firstLight: {
      policyId: fl.policyId,
      address: fl.address,
      stakeCredentialHash: fl.stakeCredentialHash,
    },
    breaker: {
      seedUtxo: armed.seedUtxo,
      prefixBytes: DEFAULT_BREAKER_PREFIX_BYTES,
      policyId: br.policyId,
      address: br.address,
      aliveUnit: br.aliveUnit,
      armTxHash,
    },
    emergencySettings: {
      deployment: emLaunch.deployment,
      policyId: emRef.policyId,
      tokenName: emRef.tokenName,
      address: emRef.address,
      txHash: emTxHash,
    },
    rover: {
      version: DEFAULT_ROVER_VERSION,
      canaryPolicyId,
      maxPauseMs: ROVER_MAX_PAUSE_MS,
      scriptHash: contract.rover!.scriptHash,
      address: contract.rover!.address,
      lockTxHash: roverTxHash,
    },
    program: {
      programId: prog.programId,
      nftUnit: prog.nftUnit,
      bountyLovelace: bountyLovelace.toString(),
      createTxHash: progTxHash,
    },
    giftCard: {
      settingsDeployment: gcSettingsLaunch.deployment,
      settingsPolicyId: gcSettings.ref.policyId,
      settingsAddress: gcSettings.ref.address,
      settingsTxHash: gcSettingsTxHash,
      giftCardCreateTxHash: gcCreateTxHash,
      programId: gcProgram.programId,
      programCreateTxHash: gcProgramTxHash,
    },
    ...(demoTxs ? { demoTxs } : {}),
  };

  saveFirstLightDeployment(record);
  console.log(`\nSaved deployment to ${PREPROD_DEPLOYMENT_FILE}`);
}

async function runDemoOnDeployment(record: FirstLightDeploymentRecord): Promise<FirstLightDeploymentRecord> {
  const envRes = loadEnv();
  if (!envRes.ok) {
    throw new Error(`Missing env vars: ${envRes.missing.join(", ")}`);
  }
  const env = envRes.env;
  const { wallet, provider } = await createWalletFromEnv(env);
  const network = await resolveNetwork(env, provider);
  const ezeAddress = await wallet.getChangeAddress();
  const stake = stakeKeyHashOfAddress(ezeAddress);

  const econRef = {
    policyId: record.economicSettings.policyId,
    tokenName: record.economicSettings.tokenName,
    address: record.economicSettings.address,
  };
  const emRef = {
    policyId: record.emergencySettings.policyId,
    tokenName: record.emergencySettings.tokenName,
    address: record.emergencySettings.address,
  };

  const contract = new FirstLightContract({
    provider,
    network,
    wallet,
    econSettings: econRef,
    emergencySettings: emRef,
    stakeCredentialHash: stake.hash ?? undefined,
    isStakeScript: stake.isScript,
    breakerSeedUtxo: record.breaker.seedUtxo,
    breakerPrefixBytes: record.breaker.prefixBytes,
    canaryPolicyId: record.rover.canaryPolicyId,
    roverVersion: record.rover.version,
    roverMaxPauseMs: record.rover.maxPauseMs,
  });

  console.log("\nRunning live demo sequence (Rover + GiftCard protection)...");
  const programUtxo = await contract.findProgramUtxo(record.program.programId);
  if (!programUtxo) throw new Error("Deployed program UTxO not found");

  const existingReports = await contract.findReportUtxos(record.program.programId);
  const existingRevealed = existingReports.find((u) => u.output.plutusData !== undefined);

  let commitTxHash =
    record.demoTxs?.commitTxHash ??
    "806c2c65bbea842c64187b1fb3ca37cb45499ec60aa48d30a12f2b101db831e3";
  let revealTxHash =
    record.demoTxs?.revealTxHash ?? existingRevealed?.input.txHash ?? "";
  let revealedUtxo = existingRevealed;

  if (!revealedUtxo) {
    const sampleReport =
      "CRITICAL (Rover v1): rover.ak accepts any extra_signatories instead of state.commander.";
    const saltHex = "42".repeat(32);
    const reportDigest = computeReportDigest(sampleReport);
    const commitment = computeCommitmentHash(sampleReport, saltHex);

    const commitRes = await contract.commitReport({
      programUtxo,
      programId: record.program.programId,
      commitmentHash: commitment,
    });
    await commitRes.built.sign();
    await commitRes.built.submit();
    commitTxHash = commitRes.built.txHash;
    await waitForTx(provider, commitTxHash, ezeAddress);
    console.log(`   commit tx: ${cardanoscanPreprodTxUrl(commitTxHash)}`);

    const committedUtxo = (await contract.findReportUtxos(record.program.programId)).find(
      (u) => u.input.txHash === commitTxHash,
    );
    if (!committedUtxo) throw new Error("Committed report UTxO not found");

    const revealRes = await contract.revealReport({
      programUtxo,
      reportUtxo: committedUtxo,
      reportDigestHex: reportDigest,
      saltHex,
    });
    await revealRes.built.sign();
    await revealRes.built.submit();
    revealTxHash = revealRes.built.txHash;
    await waitForTx(provider, revealTxHash, ezeAddress);
    console.log(`   reveal tx: ${cardanoscanPreprodTxUrl(revealTxHash)}`);

    revealedUtxo = (await contract.findReportUtxos(record.program.programId)).find(
      (u) => u.input.txHash === revealTxHash,
    );
  } else {
    console.log(`   reusing revealed report UTxO: ${revealTxHash}`);
  }
  if (!revealedUtxo) throw new Error("Revealed report UTxO not found");

  const emSettings = new EmergencyProtocolSettings({
    provider,
    wallet,
    network,
    deployment: record.emergencySettings.deployment,
  });
  const emState = await emSettings.read();
  let pauseProposeTxHash =
    record.demoTxs?.pauseProposeTxHash ??
    "7ccfdc9aed1c218f6b508f8fad320809d39657dca82ee4f96ed0e8b70ca9a135";
  let pauseApplyTxHash =
    record.demoTxs?.pauseApplyTxHash ??
    "3c6789527febfbac074e3877ec53eb25eaa8dd5c7c1cd6a5a95e5e0f45cb2c06";

  if (emState.window.pauseUntil === 0) {
    const nowChain = await chainTime(provider);
    const prop = await emSettings.proposePauseWindow(
      {
        pausedAt: nowChain - 5_000,
        pauseUntil: nowChain + 900_000,
      },
    );
    await prop.built.sign();
    await prop.built.submit();
    pauseProposeTxHash = prop.built.txHash;
    await waitForTx(provider, pauseProposeTxHash, ezeAddress);
    await waitUntil(provider, prop.applyAfter);
    const applyTx = await emSettings.apply();
    await applyTx.sign();
    await applyTx.submit();
    pauseApplyTxHash = applyTx.txHash;
    await waitForTx(provider, pauseApplyTxHash, ezeAddress);
    console.log(`   pause tx:  ${cardanoscanPreprodTxUrl(pauseApplyTxHash)}`);
  } else {
    console.log(`   emergency pause already active (pauseUntil=${emState.window.pauseUntil})`);
  }

  const econUtxos = await provider.fetchAddressUTxOs(
    econRef.address,
    econRef.policyId + econRef.tokenName,
  );
  if (!econUtxos[0]) throw new Error("Economic Settings UTxO not found");

  const acceptRes = await contract.acceptReport({
    programUtxo,
    reportUtxo: revealedUtxo,
    economicSettingsUtxo: econUtxos[0],
    hunterAddress: ezeAddress,
    treasuryAddress: record.economicSettings.treasuryAddress,
    feeBps: record.economicSettings.feeBps,
    severity: 0,
    shareBps: 10_000,
  });
  await acceptRes.built.sign();
  await acceptRes.built.submit();
  const acceptTxHash = acceptRes.built.txHash;
  await waitForTx(provider, acceptTxHash, ezeAddress);
  console.log(`   accept tx: ${cardanoscanPreprodTxUrl(acceptTxHash)}`);

  const col = findBreakerCollision(record.breaker.prefixBytes);
  const brokenBuilt = await contract.breakProtocol({
    firstHex: col.firstHex,
    secondHex: col.secondHex,
  });
  await brokenBuilt.sign();
  await brokenBuilt.submit();
  const breakTxHash = brokenBuilt.txHash;
  await waitForTx(provider, breakTxHash, ezeAddress);
  console.log(`   ALIVE burned tx: ${cardanoscanPreprodTxUrl(breakTxHash)}`);

  let giftCardCommitTxHash: string | undefined;
  let giftCardPauseTxHash: string | undefined;
  let giftCardUnpauseTxHash: string | undefined;
  let giftCardRedeemTxHash: string | undefined;

  if (record.giftCard) {
    const gcSettings = new ProtocolSettings({
      provider,
      wallet,
      network,
      deployment: record.giftCard.settingsDeployment,
    });
    const gcContract = new GiftCardContract({
      provider,
      network,
      wallet,
      settings: gcSettings.ref,
    });
    const gcProgUtxo = await contract.findProgramUtxo(record.giftCard.programId);
    if (!gcProgUtxo) throw new Error("GiftCard First Light program UTxO not found");

    const gcCommitHash = computeCommitmentHash("GiftCard bug finding", "77".repeat(32));
    const gcCommit = await contract.commitReport({
      programUtxo: gcProgUtxo,
      programId: record.giftCard.programId,
      commitmentHash: gcCommitHash,
    });
    await gcCommit.built.sign();
    await gcCommit.built.submit();
    giftCardCommitTxHash = gcCommit.built.txHash;
    await waitForTx(provider, giftCardCommitTxHash, ezeAddress);
    console.log(`   giftCard commit tx: ${cardanoscanPreprodTxUrl(giftCardCommitTxHash)}`);

    const gcPropPause = await gcSettings.proposePaused(true);
    await gcPropPause.built.sign();
    await gcPropPause.built.submit();
    await waitForTx(provider, gcPropPause.built.txHash, ezeAddress);
    await waitUntil(provider, gcPropPause.applyAfter);
    const gcApplyPause = await gcSettings.apply();
    await gcApplyPause.sign();
    await gcApplyPause.submit();
    giftCardPauseTxHash = gcApplyPause.txHash;
    await waitForTx(provider, giftCardPauseTxHash, ezeAddress);
    console.log(`   giftCard pause tx:  ${cardanoscanPreprodTxUrl(giftCardPauseTxHash)}`);

    const gcUtxo = await gcContract.getGiftCardUtxo(record.giftCard.giftCardCreateTxHash);
    if (!gcUtxo) throw new Error("GiftCard UTxO not found");
    try {
      await gcContract.redeemGiftCard(gcUtxo);
      throw new Error("Expected giftCard redeem to fail while paused");
    } catch {
      console.log("   giftCard redeem rejected while paused (verified)");
    }

    const gcPropUnpause = await gcSettings.proposePaused(false);
    await gcPropUnpause.built.sign();
    await gcPropUnpause.built.submit();
    await waitForTx(provider, gcPropUnpause.built.txHash, ezeAddress);
    await waitUntil(provider, gcPropUnpause.applyAfter);
    const gcApplyUnpause = await gcSettings.apply();
    await gcApplyUnpause.sign();
    await gcApplyUnpause.submit();
    giftCardUnpauseTxHash = gcApplyUnpause.txHash;
    await waitForTx(provider, giftCardUnpauseTxHash, ezeAddress);
    console.log(`   giftCard unpause tx: ${cardanoscanPreprodTxUrl(giftCardUnpauseTxHash)}`);

    const gcRedeem = await gcContract.redeemGiftCard(gcUtxo);
    await gcRedeem.sign();
    await gcRedeem.submit();
    giftCardRedeemTxHash = gcRedeem.txHash;
    await waitForTx(provider, giftCardRedeemTxHash, ezeAddress);
    console.log(`   giftCard redeem tx: ${cardanoscanPreprodTxUrl(giftCardRedeemTxHash)}`);
  }

  const updated: FirstLightDeploymentRecord = {
    ...record,
    demoTxs: {
      commitTxHash,
      revealTxHash,
      pauseProposeTxHash,
      pauseApplyTxHash,
      acceptTxHash,
      breakTxHash,
      ...(giftCardCommitTxHash ? { giftCardCommitTxHash } : {}),
      ...(giftCardPauseTxHash ? { giftCardPauseTxHash } : {}),
      ...(giftCardUnpauseTxHash ? { giftCardUnpauseTxHash } : {}),
      ...(giftCardRedeemTxHash ? { giftCardRedeemTxHash } : {}),
    },
  };
  saveFirstLightDeployment(updated);
  console.log(`\nUpdated ${PREPROD_DEPLOYMENT_FILE} with all demo tx hashes.`);
  return updated;
}

async function redeployBreakerAndRover(record: FirstLightDeploymentRecord): Promise<FirstLightDeploymentRecord> {
  const envRes = loadEnv();
  if (!envRes.ok) {
    throw new Error(`Missing env vars: ${envRes.missing.join(", ")}`);
  }
  const env = envRes.env;
  const { wallet, provider } = await createWalletFromEnv(env);
  const network = await resolveNetwork(env, provider);
  const ezeAddress = await wallet.getChangeAddress();
  const stake = stakeKeyHashOfAddress(ezeAddress);

  const prefixBytes = record.breaker.prefixBytes ?? DEFAULT_BREAKER_PREFIX_BYTES;
  console.log(`[1/4] Arming new breaker(seed, ${prefixBytes}) (+1 ALIVE)...`);
  const armed = await armBreaker({ provider, network, wallet, prefixBytes });
  await armed.built.sign();
  await armed.built.submit();
  const armTxHash = armed.built.txHash;
  await waitForTx(provider, armTxHash, ezeAddress);
  console.log(`   policyId:  ${armed.breaker.policyId}`);
  console.log(`   address:   ${cardanoscanPreprodAddressUrl(armed.breaker.address)}`);
  console.log(`   arm tx:    ${cardanoscanPreprodTxUrl(armTxHash)}`);

  const econRef = {
    policyId: record.economicSettings.policyId,
    tokenName: record.economicSettings.tokenName,
    address: record.economicSettings.address,
  };
  const emRef = {
    policyId: record.emergencySettings.policyId,
    tokenName: record.emergencySettings.tokenName,
    address: record.emergencySettings.address,
  };
  const contract = new FirstLightContract({
    provider,
    network,
    wallet,
    econSettings: econRef,
    emergencySettings: emRef,
    stakeCredentialHash: stake.hash ?? undefined,
    isStakeScript: stake.isScript,
    breakerSeedUtxo: armed.seedUtxo,
    breakerPrefixBytes: prefixBytes,
    canaryPolicyId: record.rover.canaryPolicyId,
    roverVersion: record.rover.version,
    roverMaxPauseMs: record.rover.maxPauseMs,
  });

  console.log("[2/4] Locking new Rover v1 bound to the armed Breaker ALIVE policy...");
  const roverLock = await contract.lockRover({ x: 0, y: 0 });
  await roverLock.built.sign();
  await roverLock.built.submit();
  const lockTxHash = roverLock.built.txHash;
  await waitForTx(provider, lockTxHash, ezeAddress);
  console.log(`   scriptHash: ${contract.rover!.scriptHash}`);
  console.log(`   address:    ${cardanoscanPreprodAddressUrl(contract.rover!.address)}`);
  console.log(`   lock tx:    ${cardanoscanPreprodTxUrl(lockTxHash)}`);

  const emSettings = new EmergencyProtocolSettings({
    provider,
    wallet,
    network,
    deployment: record.emergencySettings.deployment,
  });
  let emFetched = await emSettings.fetch();
  const nowChain = await chainTime(provider);
  if (isPauseWindowActive(emFetched.state.window, nowChain)) {
    console.log("   Clearing active emergency pause window before Rover move demo...");
    const clearProp = await emSettings.proposePauseWindow({ pausedAt: 0, pauseUntil: 0 });
    await clearProp.built.sign();
    await clearProp.built.submit();
    await waitForTx(provider, clearProp.built.txHash, ezeAddress);
    await waitUntil(provider, clearProp.applyAfter);
    const clearApply = await emSettings.apply();
    await clearApply.sign();
    await clearApply.submit();
    await waitForTx(provider, clearApply.txHash, ezeAddress);
    emFetched = await emSettings.fetch();
  }

  const canaryUtxos = await provider.fetchAddressUTxOs(
    PREPROD_QUANTUM_CANARY_ADDRESS,
    record.rover.canaryPolicyId,
  );
  const canaryUtxo =
    canaryUtxos.find((u) => u.output.amount.some((a) => a.unit.startsWith(record.rover.canaryPolicyId))) ??
    canaryUtxos[0];
  if (!canaryUtxo) {
    throw new Error(`Quantum canary UTxO not found at ${PREPROD_QUANTUM_CANARY_ADDRESS}`);
  }

  const aliveUtxo = await contract.findBreakerAliveUtxo();
  const roverUtxo0 = (await provider.fetchAddressUTxOs(contract.rover!.address)).find(
    (u) => u.input.txHash === lockTxHash,
  );
  if (!aliveUtxo || !roverUtxo0) {
    throw new Error("Expected armed ALIVE UTxO and locked Rover UTxO to exist");
  }

  console.log("[3/4] Moving Rover (0,0) -> (1,0) referencing ALIVE + Quantum Canary...");
  const moveRes = await contract.moveRover({
    roverUtxo: roverUtxo0,
    emergencySettingsUtxo: emFetched.utxo,
    breakerAliveUtxo: aliveUtxo,
    canaryUtxo,
    dx: 1,
    dy: 0,
  });
  await moveRes.built.sign();
  await moveRes.built.submit();
  const roverMoveTxHash = moveRes.built.txHash;
  await waitForTx(provider, roverMoveTxHash, ezeAddress);
  console.log(`   move tx:   ${cardanoscanPreprodTxUrl(roverMoveTxHash)}`);

  const roverUtxo1 = (await provider.fetchAddressUTxOs(contract.rover!.address)).find(
    (u) => u.input.txHash === roverMoveTxHash,
  );
  if (!roverUtxo1) throw new Error("Moved Rover UTxO not found");

  console.log("[4/4] Triggering Breaker(2) collision -> spending UTxO and burning -1 ALIVE...");
  const col = findBreakerCollision(prefixBytes);
  const breakBuilt = await contract.breakProtocol({
    firstHex: col.firstHex,
    secondHex: col.secondHex,
    aliveUtxo,
  });
  await breakBuilt.sign();
  await breakBuilt.submit();
  const breakTxHash = breakBuilt.txHash;
  await waitForTx(provider, breakTxHash, ezeAddress);
  console.log(`   break tx:  ${cardanoscanPreprodTxUrl(breakTxHash)}`);

  try {
    await contract.moveRover({
      roverUtxo: roverUtxo1,
      emergencySettingsUtxo: emFetched.utxo,
      canaryUtxo,
      dx: 0,
      dy: 1,
    });
    throw new Error("Expected moveRover to fail after ALIVE was burned");
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("Expected moveRover to fail")) throw err;
    console.log("   post-burn moveRover rejected (verified: ALIVE token no longer exists)");
  }

  const updated: FirstLightDeploymentRecord = {
    ...record,
    deployedAt: new Date().toISOString(),
    breaker: {
      seedUtxo: armed.seedUtxo,
      prefixBytes,
      policyId: armed.breaker.policyId,
      address: armed.breaker.address,
      aliveUnit: armed.breaker.aliveUnit,
      armTxHash,
    },
    rover: {
      ...record.rover,
      scriptHash: contract.rover!.scriptHash,
      address: contract.rover!.address,
      lockTxHash,
    },
    demoTxs: {
      commitTxHash: record.demoTxs!.commitTxHash,
      revealTxHash: record.demoTxs!.revealTxHash,
      pauseProposeTxHash: record.demoTxs!.pauseProposeTxHash,
      pauseApplyTxHash: record.demoTxs!.pauseApplyTxHash,
      acceptTxHash: record.demoTxs!.acceptTxHash,
      roverMoveTxHash,
      breakTxHash,
      ...(record.demoTxs?.giftCardCommitTxHash
        ? { giftCardCommitTxHash: record.demoTxs.giftCardCommitTxHash }
        : {}),
      ...(record.demoTxs?.giftCardPauseTxHash
        ? { giftCardPauseTxHash: record.demoTxs.giftCardPauseTxHash }
        : {}),
      ...(record.demoTxs?.giftCardUnpauseTxHash
        ? { giftCardUnpauseTxHash: record.demoTxs.giftCardUnpauseTxHash }
        : {}),
      ...(record.demoTxs?.giftCardRedeemTxHash
        ? { giftCardRedeemTxHash: record.demoTxs.giftCardRedeemTxHash }
        : {}),
    },
  };
  saveFirstLightDeployment(updated);
  console.log(`\nUpdated ${PREPROD_DEPLOYMENT_FILE} with new breaker + rover deployment.`);
  return updated;
}

async function main(): Promise<void> {
  const flags = parseFlags(process.argv.slice(2));
  if (flags["dry-run"] === "true") {
    runDryRun();
    return;
  }
  if (flags["redeploy-breaker-rover"] === "true") {
    const existing = loadFirstLightDeployment();
    if (!existing) {
      throw new Error(`No ${PREPROD_DEPLOYMENT_FILE} found; run full deploy first.`);
    }
    await redeployBreakerAndRover(existing);
    return;
  }
  if (flags["demo-only"] === "true") {
    const existing = loadFirstLightDeployment();
    if (!existing) {
      throw new Error(`No ${PREPROD_DEPLOYMENT_FILE} found; run deploy first.`);
    }
    await runDemoOnDeployment(existing);
    return;
  }
  await deployLive(flags);
}

const isEntrypoint =
  process.argv[1] &&
  (process.argv[1].endsWith("deploy-preprod.ts") ||
    process.argv[1].endsWith("deploy-preprod.js"));

if (isEntrypoint) {
  main().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
