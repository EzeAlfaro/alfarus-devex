import { pubKeyAddress, serializeAddressObj, serializeData } from "@meshsdk/core";
import { describe, expect, it } from "vitest";

import { hasBundledBlueprint } from "./contract.js";
import {
  buildMerkleTree,
  computeBriefHash,
  decodeMissionShardDatum,
  deriveMissionPoolScripts,
  encodeMissionShardDatum,
  hashLeaf,
  hashNode,
  isBitClaimed,
  type MissionLeaf,
  MISSION_NO_ROOT_HEX,
  setClaimedBit,
  shardNameHex,
  verifyMerkleProof,
} from "./mission.js";

const bundled = hasBundledBlueprint();

/** Match Aiken `mission_pool.ak` helper `agent(n)` = enterprise key hash of int n padded to 28 bytes. */
function aikenAgentAddress(n: number): string {
  const hash = n.toString(16).padStart(56, "0");
  return serializeAddressObj(pubKeyAddress(hash), 0);
}

describe("First Light mission_pool off-chain", () => {
  it("matches Aiken mission_pool.ak 4-leaf Merkle root and proof2 verbatim", () => {
    const leaves: MissionLeaf[] = [
      { index: 0, beneficiary: aikenAgentAddress(1), amountLovelace: 2_000_000n },
      { index: 1, beneficiary: aikenAgentAddress(2), amountLovelace: 3_000_000n },
      { index: 2, beneficiary: aikenAgentAddress(3), amountLovelace: 5_000_000n },
      { index: 3, beneficiary: aikenAgentAddress(4), amountLovelace: 1_500_000n },
    ];

    const h = leaves.map((l) => hashLeaf(l));
    const expectedRoot4 = hashNode(hashNode(h[0]!, h[1]!), hashNode(h[2]!, h[3]!));

    const tree = buildMerkleTree(leaves);
    expect(tree.root).toBe(expectedRoot4);
    expect(tree.leafHashes).toEqual(h);

    // Proof for leaf 2: sibling h3 on right (false), then node(h0, h1) on left (true)
    const proof2 = tree.getProof(2);
    expect(proof2).toEqual([
      { sibling: h[3]!, siblingOnLeft: false },
      { sibling: hashNode(h[0]!, h[1]!), siblingOnLeft: true },
    ]);
    expect(verifyMerkleProof(leaves[2]!, proof2)).toBe(expectedRoot4);

    for (let i = 0; i < leaves.length; i++) {
      expect(verifyMerkleProof(leaves[i]!, tree.getProof(i))).toBe(expectedRoot4);
    }
  });

  it("matches Aiken set_bit MSB bitmap behavior", () => {
    expect(setClaimedBit("0000", 2)).toBe("2000");
    expect(setClaimedBit("2000", 9)).toBe("2040");
    expect(isBitClaimed(setClaimedBit("0000", 13), 13)).toBe(true);
    expect(isBitClaimed("2040", 0)).toBe(false);
    expect(isBitClaimed("2040", 2)).toBe(true);
    expect(isBitClaimed("2040", 9)).toBe(true);
    // Idempotent so duplicate-claim txs reach on-chain validator and reject there.
    expect(setClaimedBit("2000", 2)).toBe("2000");
  });

  it("round-trips MissionShard datum (Ada and native Token), shard names, and brief hashes", () => {
    const adaDatum = {
      brief: computeBriefHash("Asteroid 2026-FL4 orbital refinement mission brief"),
      currency: { kind: "ada" as const },
      root: MISSION_NO_ROOT_HEX,
      shard: 1,
      claimedHex: "0000",
      committee: { kind: "key" as const, hash: "ab".repeat(28) },
      deadlineMs: 1_800_000_000_000,
    };
    const adaDecoded = decodeMissionShardDatum(
      serializeData(encodeMissionShardDatum(adaDatum), "Mesh"),
    );
    expect(adaDecoded).toEqual(adaDatum);

    const tokenDatum = {
      brief: adaDatum.brief,
      currency: { kind: "token" as const, policy: "cd".repeat(28), name: "5553444d" },
      root: MISSION_NO_ROOT_HEX,
      shard: 0,
      claimedHex: "0000",
      committee: { kind: "key" as const, hash: "ab".repeat(28) },
      deadlineMs: 1_800_000_000_000,
    };
    const tokenDecoded = decodeMissionShardDatum(
      serializeData(encodeMissionShardDatum(tokenDatum), "Mesh"),
    );
    expect(tokenDecoded).toEqual(tokenDatum);
    expect(shardNameHex(0)).toBe("0000");
    expect(shardNameHex(1)).toBe("0001");
  });

  it.runIf(bundled)("derives mission_pool scripts from bundled blueprint", () => {
    const scripts = deriveMissionPoolScripts(
      { txHash: "12".repeat(32), outputIndex: 0 },
      "preprod",
    );
    expect(scripts.policyId).toMatch(/^[0-9a-f]{56}$/);
    expect(scripts.address.startsWith("addr_test1w")).toBe(true);
  });
});
