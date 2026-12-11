import { existsSync } from "node:fs";

import { config as loadDotenv } from "dotenv";
import {
  type BuiltTx,
  MeshWallet,
  mint,
  output,
  resolveNativeScriptHash,
  TxBuilder,
  YaciProvider,
} from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { GiftCardContract, hasBundledBlueprint } from "./contract.js";
import {
  armBreaker,
  decodeRoverState,
  FirstLightContract,
  paymentKeyHashOfAddress,
  stakeKeyHashOfAddress,
  utxoLovelace,
} from "./first-light.js";
import {
  computeCommitmentHash,
  computeReportDigest,
  findBreakerCollision,
} from "./hunter.js";
import { resolveNetwork, waitForTx, waitUntil } from "./node.js";
import {
  chainTime,
  ECONOMIC_APPLY_DELAY_MS,
  EconomicProtocolSettings,
  EmergencyProtocolSettings,
  isPauseWindowActive,
  launchEconomicSettings,
  launchEmergencySettings,
  launchSettings,
  ProtocolSettings,
  ROVER_MAX_PAUSE_MS,
} from "./settings.js";

// End-to-end integration test for First Light on a real Yaci DevKit devnet:
//   (1) Mint a local test canary token, deploy Economic Settings (24h delay),
//       Emergency Settings (0 delay), first_light(econ), arm breaker(seed, 2)
//       (+1 ALIVE), and rover(1, ..., testCanaryPolicy, 3_600_000).
//   (2) Create a First Light bounty program.
//   (3) Execute commit -> reveal -> accept and verify hunter + treasury payouts.
//   (4) Move Rover while unpaused + ALIVE + canary present; verify failure when:
//         a) canary reference input is omitted,
//         b) Emergency pause window is active,
//         c) collision spends ALIVE UTxO & burns -1 ALIVE (rover fails without ALIVE).

for (const path of ["../.env", ".env.local", ".env"]) {
  if (existsSync(path)) loadDotenv({ path, override: false });
}

const indexerUrl = (process.env.INDEXER_URL ?? "").trim();
const adminUrl = (process.env.YACI_ADMIN_URL ?? "http://localhost:10000").trim();
const canRun = indexerUrl !== "" && hasBundledBlueprint();
const requireDevnet = (process.env.CARDANO_INIT_REQUIRE_DEVNET ?? "").trim() !== "";

if (requireDevnet && indexerUrl !== "" && !hasBundledBlueprint()) {
  describe("First Light E2E on Yaci DevKit", () => {
    it("must run under CARDANO_INIT_REQUIRE_DEVNET (devnet is live)", () => {
      throw new Error("Devnet is live but no bundled blueprint — run `just build-on-chain`.");
    });
  });
}

const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function signAndSubmit(built: BuiltTx): Promise<string> {
  await built.sign();
  await built.submit();
  return built.txHash;
}

async function poll<T>(
  fn: () => Promise<T>,
  ok: (v: T) => boolean,
  tries = 60,
  ms = 1000,
): Promise<T> {
  let last!: T;
  for (let i = 0; i < tries; i++) {
    last = await fn();
    if (ok(last)) return last;
    await wait(ms);
  }
  throw new Error("timed out waiting for devnet state");
}

async function createFundedWallet(
  provider: YaciProvider,
  topupsAda: string[],
): Promise<{
  wallet: MeshWallet;
  address: string;
  vkh: string;
  stakeHash: string | null;
}> {
  const brewed = MeshWallet.brew();
  const words = Array.isArray(brewed) ? brewed : String(brewed).split(" ");
  const wallet = new MeshWallet({
    networkId: 0,
    fetcher: provider,
    submitter: provider,
    key: { type: "mnemonic", words },
  });
  await wallet.init();
  const address = await wallet.getChangeAddress();
  for (const ada of topupsAda) {
    await provider.addressTopup(address, ada);
  }
  await poll(
    () => provider.fetchAddressUTxOs(address),
    (utxos) => utxos.length >= topupsAda.length,
  );
  const stake = stakeKeyHashOfAddress(address);
  return {
    wallet,
    address,
    vkh: paymentKeyHashOfAddress(address),
    stakeHash: stake.hash,
  };
}

(canRun ? describe : describe.skip)("First Light E2E on Yaci DevKit", () => {
  it("runs full deploy with test canary, commit-reveal-accept payouts, pause, breaker, and missing-canary checks", async () => {
    const provider = new YaciProvider(indexerUrl, adminUrl);

    const admin = await createFundedWallet(provider, ["10", "10000", "10000"]);
    const hunter = await createFundedWallet(provider, ["10", "1000"]);
    const treasury = await createFundedWallet(provider, ["5"]);
    const canaryHolder = await createFundedWallet(provider, ["5"]);

    const network = await resolveNetwork(
      {
        network: "preprod",
        networkId: 0,
        provider: { kind: "yaci", url: indexerUrl, adminUrl },
      },
      provider,
    );

    // -------------------------------------------------------------------------
    // (0) Mint a test canary token on the devnet (native sig script)
    // -------------------------------------------------------------------------
    const canaryScript = { type: "sig" as const, keyHash: admin.vkh };
    const testCanaryPolicyId = resolveNativeScriptHash(canaryScript);
    const canaryBuilder = new TxBuilder({ network, provider });
    const mintCanaryBuilt = await canaryBuilder.build(
      [
        mint.native({
          script: canaryScript,
          assets: { "": 1n },
        }),
        output({
          address: canaryHolder.address,
          value: { lovelace: 2_000_000n, [testCanaryPolicyId]: 1n },
        }),
      ],
      { payer: admin.wallet },
    );
    const canaryTx = await signAndSubmit(mintCanaryBuilt);
    await waitForTx(provider, canaryTx, canaryHolder.address);
    const canaryUtxo = (
      await provider.fetchAddressUTxOs(canaryHolder.address, testCanaryPolicyId)
    ).find((u) => u.input.txHash === canaryTx);
    expect(canaryUtxo).toBeDefined();

    // -------------------------------------------------------------------------
    // (1) Deploy Economic Settings (24h delay), Emergency Settings (0 delay),
    //     first_light(econ), breaker(2), and rover(1, ..., testCanaryPolicy)
    // -------------------------------------------------------------------------
    const feeBps = 500; // 5%
    const econLaunch = await launchEconomicSettings({
      provider,
      wallet: admin.wallet,
      network,
      applyDelay: ECONOMIC_APPLY_DELAY_MS,
      feeBps,
      treasuryAddress: treasury.address,
    });
    const econTx = await signAndSubmit(econLaunch.built);
    await waitForTx(provider, econTx, admin.address);

    const econSettings = new EconomicProtocolSettings({
      provider,
      wallet: admin.wallet,
      network,
      deployment: econLaunch.deployment,
    });
    const econFetched = await econSettings.fetch();
    expect(econFetched.state.econ.feeBps).toBe(feeBps);
    expect(econFetched.state.econ.treasuryAddress).toBe(treasury.address);

    const emLaunch = await launchEmergencySettings({
      provider,
      wallet: admin.wallet,
      network,
      applyDelay: 0,
      window: { pausedAt: 0, pauseUntil: 0 },
    });
    const emTx = await signAndSubmit(emLaunch.built);
    await waitForTx(provider, emTx, admin.address);

    const emSettings = new EmergencyProtocolSettings({
      provider,
      wallet: admin.wallet,
      network,
      deployment: emLaunch.deployment,
    });
    const emInitial = await emSettings.fetch();
    expect(emInitial.state.window).toEqual({ pausedAt: 0, pauseUntil: 0 });

    const armed = await armBreaker({
      provider,
      network,
      wallet: admin.wallet,
      prefixBytes: 2,
    });
    const armTx = await signAndSubmit(armed.built);
    await waitForTx(provider, armTx, admin.address);

    const adminContract = new FirstLightContract({
      provider,
      network,
      wallet: admin.wallet,
      econSettings: econSettings.ref,
      emergencySettings: emSettings.ref,
      stakeCredentialHash: admin.stakeHash ?? undefined,
      breakerSeedUtxo: armed.seedUtxo,
      breakerPrefixBytes: 2,
      canaryPolicyId: testCanaryPolicyId,
      roverVersion: 1,
      roverMaxPauseMs: ROVER_MAX_PAUSE_MS,
    });

    const aliveUtxo = await adminContract.findBreakerAliveUtxo();
    expect(aliveUtxo).toBeDefined();

    const hunterContract = new FirstLightContract({
      provider,
      network,
      wallet: hunter.wallet,
      econSettings: econSettings.ref,
      emergencySettings: emSettings.ref,
      stakeCredentialHash: admin.stakeHash ?? undefined,
      breakerSeedUtxo: armed.seedUtxo,
      breakerPrefixBytes: 2,
      canaryPolicyId: testCanaryPolicyId,
      roverVersion: 1,
      roverMaxPauseMs: ROVER_MAX_PAUSE_MS,
    });

    // Lock initial Rover UTxO (x=0, y=0)
    const lockRes = await adminContract.lockRover({
      x: 0,
      y: 0,
      commanderVkh: admin.vkh,
    });
    const roverLockTx = await signAndSubmit(lockRes.built);
    await waitForTx(provider, roverLockTx, admin.address);
    const roverUtxo0 = (await provider.fetchAddressUTxOs(adminContract.rover!.address)).find(
      (u) => u.input.txHash === roverLockTx,
    );
    expect(roverUtxo0).toBeDefined();

    // -------------------------------------------------------------------------
    // (2) Create a First Light bounty program (50 ADA, ascending tiers [5, 10, 20] ADA)
    //     First verify non-ascending tiers are rejected on-chain (commit 79e5b8a).
    // -------------------------------------------------------------------------
    const bountyLovelace = 50_000_000n;
    const minDepositLovelace = 2_000_000n;

    await expect(
      adminContract.createProgram({
        bountyLovelace,
        sponsorVkh: admin.vkh,
        committeeVkh: admin.vkh,
        minDepositLovelace,
        revealWindowMs: 300_000,
        responseWindowMs: 300_000,
        tiersLovelace: [20_000_000n, 10_000_000n],
      }),
    ).rejects.toThrow();

    const progRes = await adminContract.createProgram({
      bountyLovelace,
      sponsorVkh: admin.vkh,
      committeeVkh: admin.vkh,
      minDepositLovelace,
      revealWindowMs: 300_000,
      responseWindowMs: 300_000,
      tiersLovelace: [5_000_000n, 10_000_000n, 20_000_000n],
    });
    const progTx = await signAndSubmit(progRes.built);
    await waitForTx(provider, progTx, admin.address);
    const programUtxo = await adminContract.findProgramUtxo(progRes.programId);
    expect(programUtxo).toBeDefined();

    // -------------------------------------------------------------------------
    // (3) Commit -> Reveal -> Accept, verifying payouts to hunter and treasury
    // -------------------------------------------------------------------------
    const reportText = "CRITICAL: Rover v1 allows any signatory instead of state.commander";
    const saltHex = "42".repeat(32);
    const reportDigest = computeReportDigest(reportText);
    const commitment = computeCommitmentHash(reportText, saltHex);

    const commitRes = await hunterContract.commitReport({
      programUtxo: programUtxo!,
      programId: progRes.programId,
      commitmentHash: commitment,
      severityClaim: 2,
      depositLovelace: minDepositLovelace,
    });
    const commitTx = await signAndSubmit(commitRes.built);
    await waitForTx(provider, commitTx, hunter.address);

    const committedUtxo = (await hunterContract.findReportUtxos(progRes.programId)).find(
      (u) => u.input.txHash === commitTx,
    );
    expect(committedUtxo).toBeDefined();

    const revealRes = await hunterContract.revealReport({
      programUtxo: programUtxo!,
      reportUtxo: committedUtxo!,
      reportDigestHex: reportDigest,
      saltHex,
    });
    const revealTx = await signAndSubmit(revealRes.built);
    await waitForTx(provider, revealTx, hunter.address);

    const revealedUtxo = (await adminContract.findReportUtxos(progRes.programId)).find(
      (u) => u.input.txHash === revealTx,
    );
    expect(revealedUtxo).toBeDefined();

    const treasuryBefore = (await provider.fetchAddressUTxOs(treasury.address)).reduce(
      (sum, u) => sum + utxoLovelace(u),
      0n,
    );

    const acceptRes = await adminContract.acceptReport({
      programUtxo: programUtxo!,
      reportUtxo: revealedUtxo!,
      economicSettingsUtxo: econFetched.utxo,
      hunterAddress: hunter.address,
      treasuryAddress: treasury.address,
      feeBps,
      severity: 2,
      shareBps: 10_000,
    });
    expect(acceptRes.payoutLovelace).toBe(20_000_000n);
    expect(acceptRes.feeLovelace).toBe(1_000_000n);

    const acceptTx = await signAndSubmit(acceptRes.built);
    await waitForTx(provider, acceptTx, admin.address);

    const acceptOutputs = await provider.fetchUTxOs(acceptTx);
    const hunterOut = acceptOutputs.find(
      (u) => u.output.address === hunter.address && utxoLovelace(u) >= 22_000_000n,
    );
    const treasuryOut = acceptOutputs.find(
      (u) => u.output.address === treasury.address && utxoLovelace(u) >= 1_000_000n,
    );
    const programAfter = await adminContract.findProgramUtxo(progRes.programId);

    expect(hunterOut).toBeDefined();
    expect(treasuryOut).toBeDefined();
    expect(programAfter).toBeDefined();
    expect(utxoLovelace(programAfter!)).toBe(29_000_000n);

    const treasuryAfter = (await provider.fetchAddressUTxOs(treasury.address)).reduce(
      (sum, u) => sum + utxoLovelace(u),
      0n,
    );
    expect(treasuryAfter - treasuryBefore).toBe(1_000_000n);

    // -------------------------------------------------------------------------
    // (4) Rover: moves with ALIVE + canary, FAILS without canary, FAILS without
    //     ALIVE, FAILS when paused, and FAILS once collision burns ALIVE.
    // -------------------------------------------------------------------------
    const move1 = await adminContract.moveRover({
      roverUtxo: roverUtxo0!,
      emergencySettingsUtxo: emInitial.utxo,
      breakerAliveUtxo: aliveUtxo!,
      canaryUtxo: canaryUtxo!,
      dx: 1,
      dy: 0,
    });
    const move1Tx = await signAndSubmit(move1.built);
    await waitForTx(provider, move1Tx, admin.address);
    const roverUtxo1 = (await provider.fetchAddressUTxOs(adminContract.rover!.address)).find(
      (u) => u.input.txHash === move1Tx,
    );
    expect(roverUtxo1).toBeDefined();
    expect(decodeRoverState(roverUtxo1!.output.plutusData!)).toMatchObject({ x: 1, y: 0 });

    // Missing canary reference input MUST fail script evaluation
    await expect(
      adminContract.moveRover({
        roverUtxo: roverUtxo1!,
        emergencySettingsUtxo: emInitial.utxo,
        breakerAliveUtxo: aliveUtxo!,
        dx: 0,
        dy: 1,
      }),
    ).rejects.toThrow();

    // Missing ALIVE reference input MUST fail script evaluation
    await expect(
      adminContract.moveRover({
        roverUtxo: roverUtxo1!,
        emergencySettingsUtxo: emInitial.utxo,
        canaryUtxo: canaryUtxo!,
        dx: 0,
        dy: 1,
      }),
    ).rejects.toThrow();

    // Activate Emergency Pause window -> moveRover MUST fail even with ALIVE + canary
    const setPauseWindow = async (pausedAt: number, pauseUntil: number) => {
      const prop = await emSettings.proposePauseWindow(
        { pausedAt, pauseUntil },
        undefined,
        15_000,
      );
      await waitForTx(provider, await signAndSubmit(prop.built), admin.address);
      await waitUntil(provider, prop.applyAfter);
      await waitForTx(provider, await signAndSubmit(await emSettings.apply()), admin.address);
      return emSettings.fetch();
    };

    const nowChain = await chainTime(provider);
    const pausedWindow = { pausedAt: nowChain - 5_000, pauseUntil: nowChain + 600_000 };
    expect(isPauseWindowActive(pausedWindow, nowChain)).toBe(true);
    const emPaused = await setPauseWindow(pausedWindow.pausedAt, pausedWindow.pauseUntil);

    await expect(
      adminContract.moveRover({
        roverUtxo: roverUtxo1!,
        emergencySettingsUtxo: emPaused.utxo,
        breakerAliveUtxo: aliveUtxo!,
        canaryUtxo: canaryUtxo!,
        dx: 0,
        dy: 1,
      }),
    ).rejects.toThrow();

    // Unpause -> Rover moves again when ALIVE + canary are present
    const emUnpaused = await setPauseWindow(0, 0);
    const move2 = await adminContract.moveRover({
      roverUtxo: roverUtxo1!,
      emergencySettingsUtxo: emUnpaused.utxo,
      breakerAliveUtxo: aliveUtxo!,
      canaryUtxo: canaryUtxo!,
      dx: 0,
      dy: 1,
    });
    const move2Tx = await signAndSubmit(move2.built);
    await waitForTx(provider, move2Tx, admin.address);
    const roverUtxo2 = (await provider.fetchAddressUTxOs(adminContract.rover!.address)).find(
      (u) => u.input.txHash === move2Tx,
    );
    expect(roverUtxo2).toBeDefined();
    expect(decodeRoverState(roverUtxo2!.output.plutusData!)).toMatchObject({ x: 1, y: 1 });

    // Trigger Breaker(2) collision -> spend ALIVE UTxO and burn -1 ALIVE ->
    // ALIVE no longer exists and moveRover MUST fail
    const collision = findBreakerCollision(2);
    const breakBuilt = await adminContract.breakProtocol({
      firstHex: collision.firstHex,
      secondHex: collision.secondHex,
      aliveUtxo: aliveUtxo!,
    });
    const breakTx = await signAndSubmit(breakBuilt);
    await waitForTx(provider, breakTx, admin.address);

    const aliveAfterBreak = await adminContract.findBreakerAliveUtxo();
    expect(aliveAfterBreak).toBeUndefined();

    await expect(
      adminContract.moveRover({
        roverUtxo: roverUtxo2!,
        emergencySettingsUtxo: emUnpaused.utxo,
        canaryUtxo: canaryUtxo!,
        dx: -1,
        dy: 0,
      }),
    ).rejects.toThrow();

    // -------------------------------------------------------------------------
    // (5) Unmodified template Gift Card protected by First Light (ABI Step 7):
    //     Settings (applyDelay=0, guardians=admin), mint gift card, create
    //     First Light program, hunter commits finding -> guardians pause ->
    //     redeem FAILS -> unpause -> redeem SUCCEEDS.
    // -------------------------------------------------------------------------
    const gcSettingsLaunch = await launchSettings({
      provider,
      wallet: admin.wallet,
      network,
      applyDelay: 0,
      paused: false,
    });
    const gcSettingsTx = await signAndSubmit(gcSettingsLaunch.built);
    await waitForTx(provider, gcSettingsTx, admin.address);

    const gcSettings = new ProtocolSettings({
      provider,
      wallet: admin.wallet,
      network,
      deployment: gcSettingsLaunch.deployment,
    });
    const giftCard = new GiftCardContract({
      provider,
      network,
      wallet: admin.wallet,
      settings: gcSettings.ref,
    });

    const gcCreate = await giftCard.createGiftCard("ProtectedGift", {
      lovelace: 5_000_000n,
    });
    const gcCreateTx = await signAndSubmit(gcCreate);
    await waitForTx(provider, gcCreateTx, admin.address);
    const giftUtxo = await giftCard.getGiftCardUtxo(gcCreateTx);
    expect(giftUtxo).toBeDefined();

    const gcProg = await adminContract.createProgram({
      bountyLovelace: 15_000_000n,
      sponsorVkh: admin.vkh,
      committeeVkh: admin.vkh,
      minDepositLovelace: 2_000_000n,
      revealWindowMs: 300_000,
      responseWindowMs: 300_000,
      tiersLovelace: [4_000_000n, 8_000_000n],
    });
    const gcProgTx = await signAndSubmit(gcProg.built);
    await waitForTx(provider, gcProgTx, admin.address);
    const gcProgUtxo = await adminContract.findProgramUtxo(gcProg.programId);
    expect(gcProgUtxo).toBeDefined();

    const gcCommitHash = computeCommitmentHash(
      "GiftCard finding: unauthorized drain vector reported",
      "77".repeat(32),
    );
    const gcCommit = await hunterContract.commitReport({
      programUtxo: gcProgUtxo!,
      programId: gcProg.programId,
      commitmentHash: gcCommitHash,
      severityClaim: 0,
      depositLovelace: 2_000_000n,
    });
    const gcCommitTx = await signAndSubmit(gcCommit.built);
    await waitForTx(provider, gcCommitTx, hunter.address);

    const setGiftCardPaused = async (paused: boolean) => {
      const prop = await gcSettings.proposePaused(paused, undefined, 15_000);
      await waitForTx(provider, await signAndSubmit(prop.built), admin.address);
      await waitUntil(provider, prop.applyAfter);
      await waitForTx(provider, await signAndSubmit(await gcSettings.apply()), admin.address);
      expect((await gcSettings.read()).paused).toBe(paused);
    };

    await setGiftCardPaused(true);
    await expect(giftCard.redeemGiftCard(giftUtxo!)).rejects.toThrow();

    await setGiftCardPaused(false);
    const gcRedeem = await giftCard.redeemGiftCard(giftUtxo!);
    const gcRedeemTx = await signAndSubmit(gcRedeem);
    await waitForTx(provider, gcRedeemTx, admin.address);
    expect(gcRedeemTx).toMatch(/^[0-9a-f]{64}$/);
  }, 600_000);
});
