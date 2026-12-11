import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";

import {
  buildCommitDatum,
  buildRevealRedeemer,
  computeCommitmentHash,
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

  it("computes deterministic blake2b_256 commitments and rejects wrong salt or report", () => {
    const report = "Reentrancy-equivalent datum spoofing in Vault v1";
    const salt = "ab".repeat(32);
    const otherSalt = "cd".repeat(32);

    const h1 = computeCommitmentHash(report, salt);
    const h2 = computeCommitmentHash(report, salt);

    expect(h1).toMatch(/^[0-9a-f]{64}$/);
    expect(h1).toBe(h2);
    expect(verifyCommitment(report, salt, h1)).toBe(true);
    expect(verifyCommitment(report, otherSalt, h1)).toBe(false);
    expect(verifyCommitment(`${report}!`, salt, h1)).toBe(false);
  });

  it("builds Plutus Data commit datum and reveal redeemer", () => {
    const hash = computeCommitmentHash("poc", "11".repeat(32));
    const datum = buildCommitDatum({
      vaultId: "vault-01",
      commitmentHash: hash,
      committedAtMs: 1_700_000_000_000,
    });
    const redeemer = buildRevealRedeemer({
      reportPayload: "poc",
      saltHex: "11".repeat(32),
    });

    expect(datum).toEqual({
      alternative: 0,
      fields: ["7661756c742d3031", hash, 1_700_000_000_000n],
    });
    expect(redeemer).toEqual({
      alternative: 1,
      fields: ["706f63", "11".repeat(32)],
    });
  });

  it("stages commit and completes verified reveal round-trip", async () => {
    const storeDir = makeTempDir();
    const { record } = await createHunterCommit({
      vaultId: "vault-preprod-01",
      reportPayload: "Missing signer check on admin emergency withdrawal",
      hunterAddress: "addr_test1qzdemo",
      storeDir,
    });

    expect(record.commitId).toMatch(/^commit-[0-9a-f]{12}$/);
    expect(listCommitRecords(storeDir)).toHaveLength(1);

    const reveal = await revealHunterCommit({
      commitId: record.commitId,
      storeDir,
    });
    expect(reveal.verified).toBe(true);
    expect(reveal.record.revealedAt).not.toBeNull();
    expect(reveal.record.status).toBe("revealed_staged");
  });

  it("degrades gracefully when blueprint does not contain First Light validators yet", () => {
    const status = inspectBlueprintForFirstLight(null);
    expect(status.hasBlueprint).toBe(false);
    expect(status.hasFirstLightValidators).toBe(false);

    const templateOnly = inspectBlueprintForFirstLight({
      validators: [
        { title: "giftcard.gift_card.mint", compiledCode: "aa" },
        { title: "giftcard.redeem.spend", compiledCode: "bb" },
      ],
    });
    expect(templateOnly.hasBlueprint).toBe(true);
    expect(templateOnly.hasFirstLightValidators).toBe(false);
  });
});
