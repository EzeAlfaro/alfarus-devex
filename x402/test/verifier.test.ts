import { describe, expect, it } from "vitest";
import { dataset, frames, predict, search, verify } from "../src/verifier.js";
import { fingerprint, loadMission } from "../src/missions.js";
import { commitment } from "../src/agent.js";

describe("asteroid-demo verifier", () => {
  const all = frames();

  it("is deterministic", () => {
    expect(JSON.stringify(frames())).toBe(JSON.stringify(all));
  });

  it("finds the object in 8 of 12 frames and nothing in decoys", () => {
    const found = search(dataset());
    expect(found).toHaveLength(8);
    expect(found.every((d) => verify(d).valid)).toBe(true);
  });

  it("accepts a real detection and returns the report to seal", () => {
    const [d] = search(dataset());
    const v = verify(d!);
    expect(v.valid).toBe(true);
    expect(v.report).toMatch(/^asteroid-demo\|/);
    expect(v.residualArcsec!).toBeLessThan(2);
  });

  it("rejects a position off the predicted track", () => {
    const [d] = search(dataset());
    const v = verify({ ...d!, ra: d!.ra + 10 / 3600 });
    expect(v.valid).toBe(false);
    expect(v.reason).toMatch(/off the predicted track/);
  });

  it("rejects an invented position on the track but with no source", () => {
    const decoy = all[1]!;
    const p = predict(Date.parse(decoy.time));
    const v = verify({ archive: decoy.archive, frameId: decoy.frameId, time: decoy.time, ...p });
    expect(v.valid).toBe(false);
    expect(v.reason).toMatch(/no source/);
  });

  it("rejects unknown frames and wrong times", () => {
    const [d] = search(dataset());
    expect(verify({ ...d!, frameId: "nope" }).valid).toBe(false);
    expect(verify({ ...d!, time: "2026-01-01T00:00:00.000Z" }).valid).toBe(false);
  });
});

describe("mission brief", () => {
  it("fingerprints the exact bytes served", () => {
    const m = loadMission("asteroid-demo");
    expect(m.fingerprint).toBe(fingerprint(m.raw));
    expect(m.fingerprint).toMatch(/^[0-9a-f]{64}$/);
    expect(m.brief.schema).toBe("first-light/mission-brief/v1");
  });

  it("rejects path tricks in mission ids", () => {
    expect(() => loadMission("../package")).toThrow();
  });
});

describe("First Light commitment", () => {
  it("is blake2b_256(blake2b_256(report) ‖ salt), as on-chain", () => {
    // Same vector as a commit built by the off-chain component.
    // Same vector as off-chain computeCommitmentHash("hello", 00…00).
    expect(commitment("hello", "00".repeat(32))).toBe(
      "4adcd5f00c37e8646639fcf77a44752308e442e0303db309542ba1c38fb693ab",
    );
    expect(commitment("hello", "01".repeat(32))).not.toBe(commitment("hello", "00".repeat(32)));
  });
});
