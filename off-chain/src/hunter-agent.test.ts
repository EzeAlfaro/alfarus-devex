import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  buildCommitDatum,
  buildRevealRedeemer,
  computeCommitmentFromDigest,
  computeCommitmentHash,
  computeReportDigest,
  inspectBlueprintForFirstLight,
  verifyCommitment,
} from "./hunter.js";
import {
  createHunterCommit,
  listCommitRecords,
  revealHunterCommit,
} from "./hunter-agent.js";

describe("First Light Hunter Agent commit-reveal", () => {
  const tempDirs: string[] = [];

  function makeTempDir(): string {
    const dir = mkdtempSync(join(tmpdir(), "first-light-hunter-"));
    tempDirs.push(dir);
    return dir;
  }

  afterEach(() => {
    while (tempDirs.length > 0) {
      const dir = tempDirs.pop()!;
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("computes blake2b_256(report_digest || salt) and rejects wrong salt or report", () => {
    const report = "Reentrancy-equivalent datum spoofing in Vault v1";
    const salt = "ab".repeat(32);
    const otherSalt = "cd".repeat(32);

    const digest = computeReportDigest(report);
    const h1 = computeCommitmentHash(report, salt);
    const h2 = computeCommitmentFromDigest(digest, salt);

    expect(digest).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).toBe(h2);
    expect(verifyCommitment(report, salt, h1)).toBe(true);
    expect(verifyCommitment(report, otherSalt, h1)).toBe(false);
    expect(verifyCommitment(`${report}!`, salt, h1)).toBe(false);
  });

  it("builds Plutus Data ReportD datum and RevealReport redeemer matching ABI", () => {
    const digest = computeReportDigest("poc");
    const salt = "11".repeat(32);
    const hash = computeCommitmentFromDigest(digest, salt);
    const programId = "22".repeat(28);
    const hunterVkh = "33".repeat(28);

    const datum = buildCommitDatum({
      programId,
      hunterVkh,
      commitmentHash: hash,
      severityClaim: 0,
      committedAtMs: 1_700_000_000_000,
    });
    const redeemer = buildRevealRedeemer({
      reportDigestHex: digest,
      saltHex: salt,
    });

    expect(datum).toEqual({
      alternative: 1,
      fields: [
        {
          alternative: 0,
          fields: [
            programId,
            hunterVkh,
            hash,
            0n,
            1_700_000_000_000n,
            { alternative: 1, fields: [] },
          ],
        },
      ],
    });
    expect(redeemer).toEqual({
      alternative: 4,
      fields: [digest, salt],
    });
  });

  it("stages commit and completes verified reveal round-trip", async () => {
    const storeDir = makeTempDir();
    const { record } = await createHunterCommit({
      programId: "aa".repeat(28),
      reportPayload: "Missing signer check on rover commander",
      hunterAddress: "addr_test1qzdemo",
      hunterVkh: "bb".repeat(28),
      storeDir,
      submitOnChain: false,
    });

    expect(record.commitId).toMatch(/^commit-[0-9a-f]{12}$/);
    expect(listCommitRecords(storeDir)).toHaveLength(1);

    const reveal = await revealHunterCommit({
      commitId: record.commitId,
      storeDir,
      submitOnChain: false,
    });
    expect(reveal.verified).toBe(true);
    expect(reveal.record.revealedAt).not.toBeNull();
    expect(reveal.record.status).toBe("revealed_staged");
  });

  it("inspects blueprint for First Light validators", () => {
    const empty = inspectBlueprintForFirstLight(null);
    expect(empty.hasBlueprint).toBe(false);
    expect(empty.hasFirstLightValidators).toBe(false);

    const real = inspectBlueprintForFirstLight();
    expect(real.hasBlueprint).toBe(true);
    expect(real.hasFirstLightValidators).toBe(true);
  });
});
