import { existsSync } from "node:fs";

import { config as loadDotenv } from "dotenv";
import { type BuiltTx, MeshWallet, YaciProvider } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { hasBundledBlueprint } from "./contract.js";
import {
  decodeRoverState,
  FirstLightContract,
  paymentKeyHashOfAddress,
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
  ROVER_MAX_PAUSE_MS,
} from "./settings.js";

// End-to-end integration test for First Light on a real Yaci DevKit devnet:
//   (1) Deploy Economic Settings (24h delay), Emergency Settings (0 delay),
//       first_light(econ), breaker(2), and rover(1, ...).
//   (2) Create a First Light bounty program.
//   (3) Execute commit -> reveal -> accept and verify hunter + treasury payouts.
//   (4) Move Rover while unpaused, verify move fails under active Emergency
//       pause window, unpause, trigger Breaker(2) BROKEN token, and verify
//       move fails with BROKEN as reference input.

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
): Promise<{ wallet: MeshWallet; address: string; vkh: string }> {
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
  return { wallet, address, vkh: paymentKeyHashOfAddress(address) };
}

(canRun ? describe : describe.skip)("First Light E2E on Yaci DevKit", () => {
  it("runs full deploy, commit-reveal-accept payouts, pause window, and breaker(2)", async () => {
    const provider = new YaciProvider(indexerUrl, adminUrl);

    const admin = await createFundedWallet(provider, ["10", "10000", "10000"]);
    const hunter = await createFundedWallet(provider, ["10", "1000"]);
    const treasury = await createFundedWallet(provider, ["5"]);

    const network = await resolveNetwork(
      {
        network: "preprod",
        networkId: 0,
        provider: { kind: "yaci", url: indexerUrl, adminUrl },
      },
      provider,
    );

    // -------------------------------------------------------------------------
    // (1) Deploy Economic Settings (24h delay), Emergency Settings (0 delay),
    //     first_light(econ), breaker(2), and rover(1, ...)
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

    const adminContract = new FirstLightContract({
      provider,
      network,
      wallet: admin.wallet,
      econSettings: econSettings.ref,
      emergencySettings: emSettings.ref,
      breakerPrefixBytes: 2,
      roverVersion: 1,
      roverMaxPauseMs: ROVER_MAX_PAUSE_MS,
    });

    const hunterContract = new FirstLightContract({
      provider,
      network,
      wallet: hunter.wallet,
      econSettings: econSettings.ref,
      emergencySettings: emSettings.ref,
      breakerPrefixBytes: 2,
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
    const roverUtxos0 = await provider.fetchAddressUTxOs(adminContract.rover!.address);
    const roverUtxo0 = roverUtxos0.find((u) => u.input.txHash === roverLockTx);
    expect(roverUtxo0).toBeDefined();

    // -------------------------------------------------------------------------
    // (2) Create a First Light bounty program (50 ADA, tier0 = 20 ADA)
    // -------------------------------------------------------------------------
    const bountyLovelace = 50_000_000n;
    const minDepositLovelace = 2_000_000n;
    const tier0 = 20_000_000n;

    const progRes = await adminContract.createProgram({
      bountyLovelace,
      sponsorVkh: admin.vkh,
      committeeVkh: admin.vkh,
      minDepositLovelace,
      revealWindowMs: 300_000,
      responseWindowMs: 300_000,
      tiersLovelace: [tier0, 10_000_000n, 5_000_000n],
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
      severityClaim: 0,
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
      severity: 0,
      shareBps: 10_000,
    });
    expect(acceptRes.payoutLovelace).toBe(20_000_000n);
    expect(acceptRes.feeLovelace).toBe(1_000_000n);

    const acceptTx = await signAndSubmit(acceptRes.built);
    await waitForTx(provider, acceptTx, admin.address);

    // Verify outputs of acceptTx: hunter got payout+deposit, treasury got fee, program kept remainder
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
    // (4) Rover: moves when unpaused, fails under Emergency pause window,
    //     unpauses, and fails when BROKEN token is referenced.
    // -------------------------------------------------------------------------
    const move1 = await adminContract.moveRover({
      roverUtxo: roverUtxo0!,
      emergencySettingsUtxo: emInitial.utxo,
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

    // Helper to update Emergency Settings with fast 15s proposal TTL on 1s-slot devnet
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

    // While paused, moveRover MUST fail script evaluation
    await expect(
      adminContract.moveRover({
        roverUtxo: roverUtxo1!,
        emergencySettingsUtxo: emPaused.utxo,
        dx: 0,
        dy: 1,
      }),
    ).rejects.toThrow();

    // Unpause Emergency Settings -> Rover moves again
    const emUnpaused = await setPauseWindow(0, 0);
    const move2 = await adminContract.moveRover({
      roverUtxo: roverUtxo1!,
      emergencySettingsUtxo: emUnpaused.utxo,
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

    // Trigger Breaker(2) collision -> mint BROKEN -> moveRover referencing BROKEN MUST fail
    const collision = findBreakerCollision(2);
    const breakBuilt = await adminContract.breakProtocol({
      firstHex: collision.firstHex,
      secondHex: collision.secondHex,
    });
    const breakTx = await signAndSubmit(breakBuilt);
    await waitForTx(provider, breakTx, admin.address);

    const brokenUtxo = (
      await provider.fetchAddressUTxOs(
        adminContract.breaker.address,
        adminContract.breaker.brokenUnit,
      )
    ).find((u) => u.input.txHash === breakTx);
    expect(brokenUtxo).toBeDefined();

    await expect(
      adminContract.moveRover({
        roverUtxo: roverUtxo2!,
        emergencySettingsUtxo: emUnpaused.utxo,
        brokenUtxo: brokenUtxo!,
        dx: -1,
        dy: 0,
      }),
    ).rejects.toThrow();
  }, 600_000);
});
