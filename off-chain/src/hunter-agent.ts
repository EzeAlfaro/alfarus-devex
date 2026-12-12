import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import { loadFirstLightDeployment } from "./deploy-preprod.js";
import { FirstLightContract, paymentKeyHashOfAddress } from "./first-light.js";
import {
  cardanoscanPreprodTxUrl,
  type CommitRecord,
  computeCommitmentHash,
  computeReportDigest,
  findBreakerCollision,
  inspectBlueprintForFirstLight,
  verifyCommitment,
} from "./hunter.js";
import {
  createProvider,
  createWalletFromEnv,
  loadEnv,
  loadReadOnlyEnv,
  resolveNetwork,
  waitForTx,
} from "./node.js";
import {
  chainTime,
  EmergencyProtocolSettings,
  isPauseWindowActive,
} from "./settings.js";

const DEFAULT_STORE_DIR = resolve(process.cwd(), ".hunter-commits");

function parseArgs(argv: string[]): { command: string; flags: Record<string, string> } {
  const [command = "help", ...rest] = argv;
  const flags: Record<string, string> = {};
  for (let i = 0; i < rest.length; i++) {
    const token = rest[i]!;
    if (token.startsWith("--")) {
      const key = token.slice(2);
      const next = rest[i + 1];
      if (next !== undefined && !next.startsWith("--")) {
        flags[key] = next;
        i++;
      } else {
        flags[key] = "true";
      }
    }
  }
  return { command, flags };
}

function readReportInput(raw: string): string {
  if (raw.startsWith("@")) {
    const filePath = resolve(process.cwd(), raw.slice(1));
    if (!existsSync(filePath)) {
      throw new Error(`Report file not found: ${filePath}`);
    }
    return readFileSync(filePath, "utf-8");
  }
  return raw;
}

export function saveCommitRecord(record: CommitRecord, dir = DEFAULT_STORE_DIR): string {
  mkdirSync(dir, { recursive: true });
  const filePath = join(dir, `${record.commitId}.json`);
  writeFileSync(filePath, `${JSON.stringify(record, null, 2)}\n`);
  return filePath;
}

export function loadCommitRecord(commitId: string, dir = DEFAULT_STORE_DIR): CommitRecord {
  const safeId = commitId.replace(/[^a-zA-Z0-9_-]/g, "");
  const filePath = join(dir, `${safeId}.json`);
  if (!existsSync(filePath)) {
    throw new Error(`Commit record "${commitId}" not found in ${dir}`);
  }
  return JSON.parse(readFileSync(filePath, "utf-8")) as CommitRecord;
}

export function listCommitRecords(dir = DEFAULT_STORE_DIR): CommitRecord[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(dir, f), "utf-8")) as CommitRecord);
}

export async function createHunterCommit(params: {
  programId: string;
  reportPayload: string;
  severityClaim?: number;
  hunterAddress?: string;
  hunterVkh?: string;
  storeDir?: string;
  submitOnChain?: boolean;
  /** Reuse a salt chosen elsewhere (the web app), so the commitment matches. */
  saltHex?: string;
}): Promise<{ record: CommitRecord; filePath: string }> {
  const saltHex = (params.saltHex ?? randomBytes(32).toString("hex")).trim().toLowerCase().replace(/^0x/, "");
  if (!saltHex || saltHex.length % 2 !== 0 || !/^[0-9a-f]+$/.test(saltHex)) {
    throw new Error("salt must be an even-length hex string");
  }
  const reportDigest = computeReportDigest(params.reportPayload);
  const commitmentHash = computeCommitmentHash(params.reportPayload, saltHex);
  const commitId = `commit-${commitmentHash.slice(0, 12)}`;

  let hunterAddress = params.hunterAddress ?? "addr_test1_hunter_pending_wallet";
  let hunterVkh = params.hunterVkh ?? "00".repeat(28);
  let committedAtMs = Date.now();
  let commitTxHash: string | null = null;
  let status: CommitRecord["status"] = "staged";

  const envRes = loadEnv();
  const deployed = loadFirstLightDeployment();

  if (envRes.ok && !params.hunterAddress) {
    try {
      const { wallet, provider } = await createWalletFromEnv(envRes.env);
      hunterAddress = await wallet.getChangeAddress();
      hunterVkh = paymentKeyHashOfAddress(hunterAddress);

      if (params.submitOnChain !== false && deployed) {
        const network = await resolveNetwork(envRes.env, provider);
        const contract = new FirstLightContract({
          provider,
          network,
          wallet,
          econSettings: {
            policyId: deployed.economicSettings.policyId,
            tokenName: deployed.economicSettings.tokenName,
            address: deployed.economicSettings.address,
          },
          emergencySettings: {
            policyId: deployed.emergencySettings.policyId,
            tokenName: deployed.emergencySettings.tokenName,
            address: deployed.emergencySettings.address,
          },
        });
        const programUtxo = await contract.findProgramUtxo(params.programId);
        if (programUtxo) {
          const builtRes = await contract.commitReport({
            programUtxo,
            programId: params.programId,
            commitmentHash,
            severityClaim: params.severityClaim ?? 0,
          });
          await builtRes.built.sign();
          await builtRes.built.submit();
          commitTxHash = builtRes.built.txHash;
          committedAtMs = builtRes.committedAtMs;
          status = "committed_onchain";
          await waitForTx(provider, commitTxHash, hunterAddress);
        }
      }
    } catch (err) {
      if (params.submitOnChain) throw err;
    }
  }

  const record: CommitRecord = {
    commitId,
    programId: params.programId,
    hunterAddress,
    hunterVkh,
    severityClaim: params.severityClaim ?? 0,
    reportPayload: params.reportPayload,
    reportDigest,
    saltHex,
    commitmentHash,
    committedAtMs,
    revealedAtMs: null,
    createdAt: new Date().toISOString(),
    revealedAt: null,
    status,
    commitTxHash,
    revealTxHash: null,
    settleTxHash: null,
  };

  const filePath = saveCommitRecord(record, params.storeDir);
  return { record, filePath };
}

export async function revealHunterCommit(params: {
  commitId: string;
  storeDir?: string;
  submitOnChain?: boolean;
}): Promise<{
  record: CommitRecord;
  verified: boolean;
  emergencyPaused: boolean | null;
  blueprintReady: boolean;
}> {
  const record = loadCommitRecord(params.commitId, params.storeDir);
  const verified = verifyCommitment(
    record.reportPayload,
    record.saltHex,
    record.commitmentHash,
  );
  if (!verified) {
    throw new Error(
      `Commitment verification failed for ${record.commitId}: report/salt mismatch`,
    );
  }

  let emergencyPaused: boolean | null = null;
  let revealTxHash = record.revealTxHash;
  let revealedAtMs = record.revealedAtMs;
  let status: CommitRecord["status"] = "revealed_staged";

  const deployed = loadFirstLightDeployment();
  const envRes = loadEnv();
  if (deployed && envRes.ok) {
    try {
      const { wallet, provider } = await createWalletFromEnv(envRes.env);
      const network = await resolveNetwork(envRes.env, provider);
      const emergency = new EmergencyProtocolSettings({
        provider,
        wallet,
        network,
        deployment: deployed.emergencySettings.deployment,
      });
      const emState = await emergency.read();
      emergencyPaused = isPauseWindowActive(emState.window, await chainTime(provider));

      if (params.submitOnChain !== false && record.commitTxHash) {
        const contract = new FirstLightContract({
          provider,
          network,
          wallet,
          econSettings: {
            policyId: deployed.economicSettings.policyId,
            tokenName: deployed.economicSettings.tokenName,
            address: deployed.economicSettings.address,
          },
          emergencySettings: emergency.ref,
        });
        const programUtxo = await contract.findProgramUtxo(record.programId);
        const reportUtxos = await contract.findReportUtxos(record.programId);
        const reportUtxo = reportUtxos.find((u) => u.input.txHash === record.commitTxHash);
        if (programUtxo && reportUtxo) {
          const builtRes = await contract.revealReport({
            programUtxo,
            reportUtxo,
            reportDigestHex: record.reportDigest,
            saltHex: record.saltHex,
          });
          await builtRes.built.sign();
          await builtRes.built.submit();
          revealTxHash = builtRes.built.txHash;
          revealedAtMs = builtRes.revealedAtMs;
          status = "revealed_onchain";
          await waitForTx(provider, revealTxHash, await wallet.getChangeAddress());
        }
      }
    } catch (err) {
      if (params.submitOnChain) throw err;
    }
  }

  const bp = inspectBlueprintForFirstLight();
  const updated: CommitRecord = {
    ...record,
    revealedAtMs,
    revealedAt: new Date().toISOString(),
    revealTxHash,
    status,
  };
  saveCommitRecord(updated, params.storeDir);

  return {
    record: updated,
    verified,
    emergencyPaused,
    blueprintReady: bp.hasFirstLightValidators,
  };
}

async function settleCommit(
  mode: "accept" | "claim",
  commitId: string,
  severity: number,
  shareBps: number,
): Promise<void> {
  const record = loadCommitRecord(commitId);
  const deployed = loadFirstLightDeployment();
  const envRes = loadEnv();
  if (!deployed || !envRes.ok) {
    throw new Error(
      "On-chain settle requires deployment-preprod.json and configured wallet/provider env.",
    );
  }
  const { wallet, provider } = await createWalletFromEnv(envRes.env);
  const network = await resolveNetwork(envRes.env, provider);
  const contract = new FirstLightContract({
    provider,
    network,
    wallet,
    econSettings: {
      policyId: deployed.economicSettings.policyId,
      tokenName: deployed.economicSettings.tokenName,
      address: deployed.economicSettings.address,
    },
  });

  const programUtxo = await contract.findProgramUtxo(record.programId);
  const reportUtxos = await contract.findReportUtxos(record.programId);
  const reportUtxo = reportUtxos.find(
    (u) => u.input.txHash === (record.revealTxHash ?? record.commitTxHash),
  );
  if (!programUtxo || !reportUtxo) {
    throw new Error("Could not locate live Program or Report UTxO on-chain.");
  }

  const econUtxos = await provider.fetchAddressUTxOs(
    deployed.economicSettings.address,
    deployed.economicSettings.policyId + deployed.economicSettings.tokenName,
  );
  const econUtxo = econUtxos[0];
  if (!econUtxo) throw new Error("Economic Settings UTxO not found on-chain.");

  const res =
    mode === "accept"
      ? await contract.acceptReport({
          programUtxo,
          reportUtxo,
          economicSettingsUtxo: econUtxo,
          hunterAddress: record.hunterAddress,
          treasuryAddress: deployed.economicSettings.treasuryAddress,
          feeBps: deployed.economicSettings.feeBps,
          severity,
          shareBps,
        })
      : await contract.claimReport({
          programUtxo,
          reportUtxo,
          economicSettingsUtxo: econUtxo,
          hunterAddress: record.hunterAddress,
          treasuryAddress: deployed.economicSettings.treasuryAddress,
          feeBps: deployed.economicSettings.feeBps,
        });

  await res.built.sign();
  await res.built.submit();
  await waitForTx(provider, res.built.txHash, await wallet.getChangeAddress());

  const updated: CommitRecord = {
    ...record,
    settleTxHash: res.built.txHash,
    status: mode === "accept" ? "accepted_onchain" : "claimed_onchain",
  };
  saveCommitRecord(updated);
  console.log(`[First Light] Report ${mode}ed on-chain!`);
  console.log(`  payout: ${res.payoutLovelace} lovelace | fee: ${res.feeLovelace} lovelace`);
  console.log(`  tx:     ${cardanoscanPreprodTxUrl(res.built.txHash)}`);
}

async function checkPreprodConnectivity(): Promise<string> {
  const ro = loadReadOnlyEnv();
  const providerConfig = ro.ok
    ? ro.env.provider
    : { kind: "koios" as const, network: "preprod" as const };
  try {
    const provider = createProvider(providerConfig);
    const ms = await chainTime(provider);
    return `Connected to ${providerConfig.kind} (preprod), latest block time: ${new Date(ms).toISOString()}`;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return `Offline / skipped chain tip check (${providerConfig.kind}: ${msg})`;
  }
}

async function runCli(): Promise<void> {
  const { command, flags } = parseArgs(process.argv.slice(2));
  const bp = inspectBlueprintForFirstLight();

  switch (command) {
    case "commit": {
      const deployed = loadFirstLightDeployment();
      // --backup <file.json>: the seal backup downloaded from the web app
      // (reportText + saltHex + programIdHex), so the on-chain commitment is
      // exactly the one the app showed.
      let backup: { reportText?: string; saltHex?: string; programIdHex?: string; commitmentHex?: string } = {};
      if (flags.backup) {
        const backupPath = resolve(process.cwd(), flags.backup);
        if (!existsSync(backupPath)) {
          throw new Error(`Backup file not found: ${backupPath}`);
        }
        backup = JSON.parse(readFileSync(backupPath, "utf-8"));
      }
      const programId =
        flags.program ?? flags.vault ?? backup.programIdHex ?? deployed?.program.programId ?? "00".repeat(28);
      const rawReport = flags.report;
      if (!rawReport && backup.reportText === undefined) {
        throw new Error(
          "Usage: hunter commit --backup <seal-backup.json> | --program <hexId> --report <text|@file> [--salt <hex>]",
        );
      }
      const reportPayload = rawReport ? readReportInput(rawReport) : backup.reportText!;
      const { record, filePath } = await createHunterCommit({
        programId,
        reportPayload,
        severityClaim: Number(flags.severity ?? "0"),
        hunterAddress: flags.hunter,
        submitOnChain: flags.stage !== "true",
        saltHex: flags.salt ?? backup.saltHex,
      });
      if (backup.commitmentHex && backup.commitmentHex !== record.commitmentHash) {
        throw new Error("Commitment differs from the backup file: the report or salt was changed");
      }
      console.log("[First Light Hunter Agent] Commit generated");
      console.log(`  commitId:       ${record.commitId}`);
      console.log(`  programId:      ${record.programId}`);
      console.log(`  reportDigest:   ${record.reportDigest}`);
      console.log(`  commitmentHash: ${record.commitmentHash}`);
      console.log(`  status:         ${record.status}`);
      console.log(`  savedTo:        ${filePath}`);
      if (record.commitTxHash) {
        console.log(`  tx:             ${cardanoscanPreprodTxUrl(record.commitTxHash)}`);
      }
      break;
    }

    case "reveal": {
      const commitId = flags["commit-id"] ?? flags.id;
      if (!commitId) {
        throw new Error("Usage: hunter reveal --commit-id <id>");
      }
      const res = await revealHunterCommit({
        commitId,
        submitOnChain: flags.stage !== "true",
      });
      console.log("[First Light Hunter Agent] Reveal verified");
      console.log(`  commitId:        ${res.record.commitId}`);
      console.log(`  verifiedMatch:   ${res.verified}`);
      console.log(`  emergencyPaused: ${res.emergencyPaused ?? "not deployed yet"}`);
      console.log(`  reportDigest:    ${res.record.reportDigest}`);
      console.log(`  status:          ${res.record.status}`);
      if (res.record.revealTxHash) {
        console.log(`  tx:              ${cardanoscanPreprodTxUrl(res.record.revealTxHash)}`);
      }
      break;
    }

    case "accept": {
      const commitId = flags["commit-id"] ?? flags.id;
      if (!commitId) {
        throw new Error("Usage: hunter accept --commit-id <id> [--severity 0] [--share-bps 10000]");
      }
      await settleCommit(
        "accept",
        commitId,
        Number(flags.severity ?? "0"),
        Number(flags["share-bps"] ?? "10000"),
      );
      break;
    }

    case "claim": {
      const commitId = flags["commit-id"] ?? flags.id;
      if (!commitId) {
        throw new Error("Usage: hunter claim --commit-id <id>");
      }
      await settleCommit("claim", commitId, 0, 10_000);
      break;
    }

    case "break": {
      const prefixBytes = Number(flags["prefix-bytes"] ?? "2");
      const collision = findBreakerCollision(prefixBytes);
      console.log(`[First Light Breaker (prefix_bytes=${prefixBytes})] Collision found in ${collision.attempts} attempts!`);
      console.log(`  prefixHex: 0x${collision.prefixHex}`);
      console.log(`  firstHex:  ${collision.firstHex}`);
      console.log(`  secondHex: ${collision.secondHex}`);
      console.log(`  digest1:   ${collision.digest1Hex}`);
      console.log(`  digest2:   ${collision.digest2Hex}`);

      const deployed = loadFirstLightDeployment();
      const envRes = loadEnv();
      if (flags.submit === "true" && deployed && envRes.ok) {
        if (!deployed.breaker.seedUtxo) {
          throw new Error("deployment-preprod.json is missing breaker.seedUtxo");
        }
        const { wallet, provider } = await createWalletFromEnv(envRes.env);
        const network = await resolveNetwork(envRes.env, provider);
        const contract = new FirstLightContract({
          provider,
          network,
          wallet,
          econSettings: {
            policyId: deployed.economicSettings.policyId,
            tokenName: deployed.economicSettings.tokenName,
            address: deployed.economicSettings.address,
          },
          breakerSeedUtxo: deployed.breaker.seedUtxo,
          breakerPrefixBytes: deployed.breaker.prefixBytes ?? prefixBytes,
        });
        const built = await contract.breakProtocol({
          firstHex: collision.firstHex,
          secondHex: collision.secondHex,
        });
        await built.sign();
        await built.submit();
        await waitForTx(provider, built.txHash, await wallet.getChangeAddress());
        console.log(`  ALIVE burned tx: ${cardanoscanPreprodTxUrl(built.txHash)}`);
      }
      break;
    }

    case "verify": {
      if (flags["commit-id"]) {
        const rec = loadCommitRecord(flags["commit-id"]);
        const ok = verifyCommitment(rec.reportPayload, rec.saltHex, rec.commitmentHash);
        console.log(`Verified ${rec.commitId}: ${ok}`);
        if (!ok) process.exit(1);
      } else if (flags.report && flags.salt && flags.hash) {
        const ok = verifyCommitment(readReportInput(flags.report), flags.salt, flags.hash);
        console.log(`Verified commitment: ${ok}`);
        if (!ok) process.exit(1);
      } else {
        throw new Error(
          "Usage: hunter verify --commit-id <id> | --report <text> --salt <hex> --hash <hex>",
        );
      }
      break;
    }

    case "list": {
      const records = listCommitRecords();
      if (records.length === 0) {
        console.log("No hunter commits staged in .hunter-commits/");
        return;
      }
      for (const r of records) {
        const txNote = r.commitTxHash
          ? ` | tx: ${cardanoscanPreprodTxUrl(r.commitTxHash)}`
          : "";
        console.log(
          `${r.commitId} | prog=${r.programId.slice(0, 10)}... | ${r.status} | ${r.commitmentHash.slice(0, 16)}...${txNote}`,
        );
      }
      break;
    }

    case "demo": {
      console.log("=== First Light — Autonomous Hunter Agent (Commit-Reveal + Breaker Demo) ===");
      console.log(
        "Blueprint status:",
        bp.hasFirstLightValidators
          ? `First Light validators ready (${bp.firstLightValidators.join(", ")})`
          : "Missing First Light validators",
      );
      if (flags["skip-network"] !== "true") {
        console.log("Chain check:     ", await checkPreprodConnectivity());
      }

      const sampleReport =
        "CRITICAL (Rover v1): rover.ak accepts any extra_signatories instead of checking state.commander.";
      const saltHex = randomBytes(32).toString("hex");
      const reportDigest = computeReportDigest(sampleReport);
      const commitmentHash = computeCommitmentHash(sampleReport, saltHex);

      console.log("\n[Phase 1: COMMIT — blake2b_256(report_digest || salt)]");
      console.log(`  report_digest:  ${reportDigest} (only digest goes on-chain on reveal)`);
      console.log(`  salt (secret):  ${saltHex.slice(0, 16)}... (kept private by Hunter)`);
      console.log(`  commitment:     ${commitmentHash}`);

      console.log("\n[Phase 2: REVEAL — Cryptographic Verification]");
      const valid = verifyCommitment(sampleReport, saltHex, commitmentHash);
      const tampered = verifyCommitment(`${sampleReport} (edited)`, saltHex, commitmentHash);
      console.log(`  original report + salt matches commitment: ${valid}`);
      console.log(`  tampered report + salt rejected:           ${!tampered}`);

      const collision = findBreakerCollision(2);
      console.log("\n[Phase 3: BREAKER(prefix_bytes=2) — Live Collision Proof]");
      console.log(
        `  found in ${collision.attempts} tries | shared 2-byte prefix: 0x${collision.prefixHex}`,
      );
      console.log("Demo complete.");
      break;
    }

    default:
      console.log("First Light Hunter Agent (Commit-Reveal + Breaker CLI)");
      console.log("Commands: demo | commit | reveal | accept | claim | break | verify | list");
  }
}

const isEntrypoint =
  process.argv[1] &&
  (process.argv[1].endsWith("hunter-agent.ts") ||
    process.argv[1].endsWith("hunter-agent.js"));

if (isEntrypoint) {
  runCli().catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exit(1);
  });
}
