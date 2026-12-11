import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

import {
  DEFAULT_BREAKER_PREFIX_BYTES,
  DEFAULT_ROVER_VERSION,
  deriveBreakerScripts,
  deriveFirstLightScripts,
  deriveRoverScripts,
  FirstLightContract,
} from "./first-light.js";
import {
  cardanoscanPreprodAddressUrl,
  cardanoscanPreprodTxUrl,
  computeProgramId,
  findBreakerCollision,
} from "./hunter.js";
import {
  createWalletFromEnv,
  loadEnv,
  resolveNetwork,
  topupOnDevnet,
  waitForTx,
} from "./node.js";
import {
  ECONOMIC_APPLY_DELAY_MS,
  launchEconomicSettings,
  launchEmergencySettings,
  ROVER_MAX_PAUSE_MS,
  type SettingsDeployment,
  settingsRefFor,
} from "./settings.js";

// Follows the exact 6-step deploy order from `spec/first-light-abi.md`:
//   1. Economic Settings (apply_delay >= 24 h) -> econ_policy / econ_name
//   2. first_light(econ_policy, econ_name)
//   3. breaker(2)
//   4. Emergency Settings (apply_delay = 0, unpaused {0, 0})
//   5. rover(1, emergency_policy, emergency_name, breaker_policy, 3_600_000) + lock rover UTxO
//   6. Create initial First Light program for the rover with a bounty

export const PREPROD_DEPLOYMENT_FILE = resolve(process.cwd(), "deployment-preprod.json");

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
  };
  breaker: {
    prefixBytes: number;
    policyId: string;
    address: string;
    brokenUnit: string;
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
  const zeroAuth = "11".repeat(28);

  // 1. Economic Settings (>= 24h applyDelay)
  const econDeployment: SettingsDeployment = {
    seedUtxo: zeroSeed,
    authKeyHash: zeroAuth,
    applyDelay: ECONOMIC_APPLY_DELAY_MS,
  };
  const econRef = settingsRefFor(econDeployment, 0);

  // 2. first_light(econ_policy, econ_name)
  const fl = deriveFirstLightScripts(econRef, "preprod");

  // 3. breaker(2)
  const br = deriveBreakerScripts(DEFAULT_BREAKER_PREFIX_BYTES, "preprod");
  const collision = findBreakerCollision(DEFAULT_BREAKER_PREFIX_BYTES);

  // 4. Emergency Settings (applyDelay = 0, unpaused)
  const emDeployment: SettingsDeployment = {
    seedUtxo: { txHash: "00".repeat(32), outputIndex: 1 },
    authKeyHash: zeroAuth,
    applyDelay: 0,
  };
  const emRef = settingsRefFor(emDeployment, 0);

  // 5. rover(1, emergency_policy, emergency_name, breaker_policy, 3_600_000)
  const rv = deriveRoverScripts(
    {
      version: DEFAULT_ROVER_VERSION,
      emergencySettings: emRef,
      breakerPolicyId: br.policyId,
      maxPauseMs: ROVER_MAX_PAUSE_MS,
    },
    "preprod",
  );

  // 6. Program ID preview
  const sampleProgramId = computeProgramId(zeroSeed);

  console.log("=== First Light — Preprod Deploy Plan (Dry Run, ABI Order) ===");
  console.log("1. Economic Settings (apply_delay = 86,400,000 ms / 24 h):");
  console.log(`   policyId: ${econRef.policyId}`);
  console.log(`   address:  ${econRef.address}`);
  console.log("2. first_light(econ_policy, econ_name):");
  console.log(`   policyId: ${fl.policyId}`);
  console.log(`   address:  ${fl.address}`);
  console.log("3. breaker(prefix_bytes = 2):");
  console.log(`   policyId: ${br.policyId}`);
  console.log(`   address:  ${br.address}`);
  console.log(
    `   live collision proof (${collision.attempts} tries): prefix 0x${collision.prefixHex}`,
  );
  console.log("4. Emergency Settings (apply_delay = 0 ms, {paused_at: 0, pause_until: 0}):");
  console.log(`   policyId: ${emRef.policyId}`);
  console.log(`   address:  ${emRef.address}`);
  console.log("5. rover(version=1, emergency, breaker, max_pause=3_600_000):");
  console.log(`   hash:     ${rv.scriptHash}`);
  console.log(`   address:  ${rv.address}`);
  console.log("6. Initial Program NFT:");
  console.log(`   sample programId: ${sampleProgramId}`);
  console.log("\nDry-run complete. Re-run without --dry-run (with funded MNEMONIC + provider key) to deploy on Preprod.");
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
  const address = await wallet.getChangeAddress();

  if (await topupOnDevnet(provider, address, "10000")) {
    console.log(`Funded ${address.slice(0, 20)}... from local devnet faucet.`);
  }

  const feeBps = Number(flags["fee-bps"] ?? "250");
  const bountyLovelace = BigInt(flags.bounty ?? "20000000");

  console.log(`[1/6] Launching Economic Settings (applyDelay=${ECONOMIC_APPLY_DELAY_MS}ms, feeBps=${feeBps})...`);
  const econLaunch = await launchEconomicSettings({
    provider,
    wallet,
    network,
    applyDelay: ECONOMIC_APPLY_DELAY_MS,
    feeBps,
    treasuryAddress: flags.treasury ?? address,
  });
  await econLaunch.built.sign();
  await econLaunch.built.submit();
  const econTxHash = econLaunch.built.txHash;
  await waitForTx(provider, econTxHash, address);
  const econRef = settingsRefFor(econLaunch.deployment, env.networkId);
  console.log(`   tx: ${cardanoscanPreprodTxUrl(econTxHash)}`);

  console.log("[2/6] Deriving first_light(econ_policy, econ_name)...");
  const fl = deriveFirstLightScripts(econRef, network);
  console.log(`   address: ${cardanoscanPreprodAddressUrl(fl.address)}`);

  console.log("[3/6] Deriving breaker(2)...");
  const br = deriveBreakerScripts(DEFAULT_BREAKER_PREFIX_BYTES, network);
  console.log(`   address: ${cardanoscanPreprodAddressUrl(br.address)}`);

  console.log("[4/6] Launching Emergency Settings (applyDelay=0ms, unpaused)...");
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
  await waitForTx(provider, emTxHash, address);
  const emRef = settingsRefFor(emLaunch.deployment, env.networkId);
  console.log(`   tx: ${cardanoscanPreprodTxUrl(emTxHash)}`);

  const contract = new FirstLightContract({
    provider,
    network,
    wallet,
    econSettings: econRef,
    emergencySettings: emRef,
    breakerPrefixBytes: DEFAULT_BREAKER_PREFIX_BYTES,
    roverVersion: DEFAULT_ROVER_VERSION,
    roverMaxPauseMs: ROVER_MAX_PAUSE_MS,
  });

  console.log("[5/6] Locking Rover v1 UTxO...");
  const roverLock = await contract.lockRover({ x: 0, y: 0 });
  await roverLock.built.sign();
  await roverLock.built.submit();
  const roverTxHash = roverLock.built.txHash;
  await waitForTx(provider, roverTxHash, address);
  console.log(`   tx: ${cardanoscanPreprodTxUrl(roverTxHash)}`);

  console.log(`[6/6] Creating First Light Program for Rover (${bountyLovelace} lovelace)...`);
  const prog = await contract.createProgram({ bountyLovelace });
  await prog.built.sign();
  await prog.built.submit();
  const progTxHash = prog.built.txHash;
  await waitForTx(provider, progTxHash, address);
  console.log(`   tx: ${cardanoscanPreprodTxUrl(progTxHash)}`);

  const record: FirstLightDeploymentRecord = {
    network: env.network,
    deployedAt: new Date().toISOString(),
    economicSettings: {
      deployment: econLaunch.deployment,
      policyId: econRef.policyId,
      tokenName: econRef.tokenName,
      address: econRef.address,
      feeBps,
      treasuryAddress: flags.treasury ?? address,
      txHash: econTxHash,
    },
    firstLight: {
      policyId: fl.policyId,
      address: fl.address,
    },
    breaker: {
      prefixBytes: DEFAULT_BREAKER_PREFIX_BYTES,
      policyId: br.policyId,
      address: br.address,
      brokenUnit: br.brokenUnit,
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
  };

  saveFirstLightDeployment(record);
  console.log(`\nSaved deployment to ${PREPROD_DEPLOYMENT_FILE}`);
  console.log("Frontend .env.local values:");
  console.log(`VITE_FIRST_LIGHT_VAULT_ADDRESS=${fl.address}`);
  console.log(`VITE_FIRST_LIGHT_SETTINGS_ADDRESS=${emRef.address}`);
  console.log(`VITE_FIRST_LIGHT_SETTINGS_POLICY=${emRef.policyId}`);
  console.log(`VITE_FIRST_LIGHT_ECON_ADDRESS=${econRef.address}`);
  console.log(`VITE_FIRST_LIGHT_ECON_POLICY=${econRef.policyId}`);
  console.log(`VITE_FIRST_LIGHT_ROVER_ADDRESS=${contract.rover!.address}`);
  console.log(`VITE_FIRST_LIGHT_BREAKER_ADDRESS=${br.address}`);
}

async function main(): Promise<void> {
  const flags = parseFlags(process.argv.slice(2));
  if (flags["dry-run"] === "true") {
    runDryRun();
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
