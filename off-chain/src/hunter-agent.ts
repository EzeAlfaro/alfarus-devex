import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

import {
  cardanoscanPreprodTxUrl,
  type CommitRecord,
  computeCommitmentHash,
  computeReportDigest,
  inspectBlueprintForFirstLight,
  verifyCommitment,
} from "./hunter.js";
import {
  createProvider,
  createWalletFromEnv,
  loadDeployment,
  loadEnv,
  loadReadOnlyEnv,
  resolveNetwork,
} from "./node.js";
import { chainTime, ProtocolSettings } from "./settings.js";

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
  vaultId: string;
  reportPayload: string;
  hunterAddress?: string;
  storeDir?: string;
}): Promise<{ record: CommitRecord; filePath: string }> {
  const saltHex = randomBytes(32).toString("hex");
  const commitmentHash = computeCommitmentHash(params.reportPayload, saltHex);
  const reportHash = computeReportDigest(params.reportPayload);
  const commitId = `commit-${commitmentHash.slice(0, 12)}`;

  let hunterAddress = params.hunterAddress ?? "addr_test1_hunter_pending_wallet";
  const envRes = loadEnv();
  if (envRes.ok && !params.hunterAddress) {
    try {
      const { wallet } = await createWalletFromEnv(envRes.env);
      hunterAddress = await wallet.getChangeAddress();
    } catch {
      // Keep fallback label when wallet cannot initialize offline
    }
  }

  const record: CommitRecord = {
    commitId,
    vaultId: params.vaultId,
    hunterAddress,
    reportPayload: params.reportPayload,
    reportHash,
    saltHex,
    commitmentHash,
    createdAt: new Date().toISOString(),
    revealedAt: null,
    status: "staged",
    commitTxHash: null,
    revealTxHash: null,
  };

  const filePath = saveCommitRecord(record, params.storeDir);
  return { record, filePath };
}

export async function revealHunterCommit(params: {
  commitId: string;
  storeDir?: string;
}): Promise<{
  record: CommitRecord;
  verified: boolean;
  protocolPaused: boolean | null;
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

  let protocolPaused: boolean | null = null;
  const deployment = loadDeployment();
  const envRes = loadEnv();
  if (deployment && envRes.ok) {
    try {
      const { wallet, provider } = await createWalletFromEnv(envRes.env);
      const network = await resolveNetwork(envRes.env, provider);
      const settings = new ProtocolSettings({ provider, wallet, network, deployment });
      const state = await settings.read();
      protocolPaused = state.paused;
      if (state.paused) {
        throw new Error(
          "ProtocolSettings pause_protocol = true (emergency pause active; reveal blocked).",
        );
      }
    } catch (err) {
      if (err instanceof Error && err.message.includes("emergency pause active")) {
        throw err;
      }
      // Settings UTxO may not be deployed yet on Preprod; continue gracefully.
    }
  }

  const bp = inspectBlueprintForFirstLight();
  const updated: CommitRecord = {
    ...record,
    revealedAt: new Date().toISOString(),
    status: bp.hasFirstLightValidators ? "revealed_staged" : "revealed_staged",
  };
  saveCommitRecord(updated, params.storeDir);

  return {
    record: updated,
    verified,
    protocolPaused,
    blueprintReady: bp.hasFirstLightValidators,
  };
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
      const vaultId = flags.vault ?? "vault-01";
      const rawReport = flags.report;
      if (!rawReport) {
        throw new Error("Usage: hunter commit --vault <id> --report <text|@file>");
      }
      const reportPayload = readReportInput(rawReport);
      const { record, filePath } = await createHunterCommit({
        vaultId,
        reportPayload,
        hunterAddress: flags.hunter,
      });
      console.log("[First Light Hunter Agent] Commit generated");
      console.log(`  commitId:       ${record.commitId}`);
      console.log(`  vaultId:        ${record.vaultId}`);
      console.log(`  commitmentHash: ${record.commitmentHash}`);
      console.log(`  saltHex:        ${record.saltHex.slice(0, 12)}... (stored securely)`);
      console.log(`  savedTo:        ${filePath}`);
      if (!bp.hasFirstLightValidators) {
        console.log(
          "  onChainStatus:  Staged — awaiting First Light validators in on-chain/plutus.json (branch onchain)",
        );
      } else {
        console.log(`  validators:     ${bp.firstLightValidators.join(", ")}`);
      }
      break;
    }

    case "reveal": {
      const commitId = flags["commit-id"] ?? flags.id;
      if (!commitId) {
        throw new Error("Usage: hunter reveal --commit-id <id>");
      }
      const res = await revealHunterCommit({ commitId });
      console.log("[First Light Hunter Agent] Reveal verified & staged");
      console.log(`  commitId:       ${res.record.commitId}`);
      console.log(`  verifiedMatch:  ${res.verified}`);
      console.log(`  protocolPaused: ${res.protocolPaused ?? "not deployed yet"}`);
      console.log(`  commitmentHash: ${res.record.commitmentHash}`);
      console.log(`  revealedAt:     ${res.record.revealedAt}`);
      if (!res.blueprintReady) {
        console.log(
          "  onChainStatus:  Staged — awaiting First Light validators in on-chain/plutus.json (branch onchain)",
        );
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
          `${r.commitId} | ${r.vaultId} | ${r.status} | ${r.commitmentHash.slice(0, 16)}...${txNote}`,
        );
      }
      break;
    }

    case "demo": {
      console.log("=== First Light — Autonomous Hunter Agent (Commit-Reveal Demo) ===");
      console.log(
        "Blueprint status:",
        bp.hasFirstLightValidators
          ? `First Light validators ready (${bp.firstLightValidators.join(", ")})`
          : bp.hasBlueprint
            ? `Template blueprint only (${bp.validators.join(", ")}); awaiting First Light validators from branch onchain`
            : "No plutus.json bundled yet; running in cryptographic staging mode",
      );
      if (flags["skip-network"] !== "true") {
        console.log("Chain check:     ", await checkPreprodConnectivity());
      }

      const sampleReport =
        "CRITICAL: Double-satisfaction vulnerability in reward withdrawal validator when multiple script inputs share output datum.";
      const saltHex = randomBytes(32).toString("hex");
      const commitmentHash = computeCommitmentHash(sampleReport, saltHex);
      const reportDigest = computeReportDigest(sampleReport);

      console.log("\n[Phase 1: COMMIT — Blind Proof of Discovery (Galileo Anagram)]");
      console.log(`  vaultId:        vault-preprod-01`);
      console.log(`  reportDigest:   ${reportDigest}`);
      console.log(`  salt (secret):  ${saltHex.slice(0, 16)}... (kept private by Hunter)`);
      console.log(`  commitmentHash: ${commitmentHash}`);

      console.log("\n[Phase 2: REVEAL — Cryptographic Verification]");
      const valid = verifyCommitment(sampleReport, saltHex, commitmentHash);
      const tampered = verifyCommitment(`${sampleReport} (edited)`, saltHex, commitmentHash);
      console.log(`  original report + salt matches commitment: ${valid}`);
      console.log(`  tampered report + salt rejected:           ${!tampered}`);
      console.log("Demo complete.");
      break;
    }

    default:
      console.log("First Light Hunter Agent (Commit-Reveal CLI)");
      console.log("Commands:");
      console.log("  demo                                        Run end-to-end commit-reveal demo");
      console.log("  commit --vault <id> --report <text|@file>   Generate & stage blake2b_256 commit");
      console.log("  reveal --commit-id <id>                     Verify commit & prepare reveal");
      console.log("  verify --commit-id <id>                     Verify stored commit-reveal match");
      console.log("  list                                        List staged hunter commits");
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
