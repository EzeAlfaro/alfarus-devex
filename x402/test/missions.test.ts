import { describe, expect, it } from "vitest";
import * as crypto from "../src/crypto.js";
import * as antibiotic from "../src/antibiotic.js";
import { catalog, loadMission } from "../src/missions.js";
import { missions } from "../src/registry.js";

describe("crypto-break", () => {
  it("the agent finds a 3-byte collision, and it is the pair the on-chain breaker test uses", () => {
    const [c] = crypto.search();
    const v = crypto.verify(c!);
    expect(v.valid).toBe(true);
    const text = (h: string) => Buffer.from(h, "hex").toString();
    expect([text(c!.first), text(c!.second)]).toEqual(["first-light-2837", "first-light-4640"]);
  });

  it("rejects the same input twice, non-colliding pairs and oversized inputs", () => {
    const [c] = crypto.search();
    expect(crypto.verify({ first: c!.first, second: c!.first }).valid).toBe(false);
    expect(crypto.verify({ first: "00", second: "01" }).valid).toBe(false);
    expect(crypto.verify({ first: "00".repeat(65), second: "01" }).valid).toBe(false);
    expect(crypto.verify({ first: "zz", second: "01" } as never).valid).toBe(false);
  });
});

describe("antibiotic-demo", () => {
  it("9 compounds stop growth, only 6 are valid hits", () => {
    const found = antibiotic.search(antibiotic.dataset());
    expect(found).toHaveLength(9);
    expect(found.filter((c) => antibiotic.verify(c).valid)).toHaveLength(6);
  });

  it("catches the traps: toxic and not drug-like", () => {
    const verdicts = antibiotic.search(antibiotic.dataset()).map((c) => antibiotic.verify(c).reason);
    expect(verdicts.filter((r) => r.includes("toxic"))).toHaveLength(2);
    expect(verdicts.filter((r) => r.includes("Lipinski"))).toHaveLength(1);
  });

  it("rejects a lie about the MIC and unknown compounds", () => {
    const [c] = antibiotic.search(antibiotic.dataset());
    expect(antibiotic.verify({ ...c!, mic: 0.25 }).valid).toBe(false);
    expect(antibiotic.verify({ compound: "AB-9999", mic: 1 }).valid).toBe(false);
  });
});

describe("catalog", () => {
  it("every mission has a brief, a verifier, and security comes first", () => {
    expect(catalog[0]).toBe("crypto-break");
    for (const id of catalog) {
      expect(loadMission(id).brief.id).toBe(id);
      expect(missions[id]).toBeDefined();
    }
    expect(loadMission("crypto-break").brief.category).toBe("security");
    expect(loadMission("antibiotic-demo").brief.category).toBe("medicine");
  });

  it("fingerprints are pinned (they go in the mission_pool datum)", () => {
    expect(loadMission("asteroid-demo").fingerprint).toBe("835d29fc8c037e8cff50c37e5c70d696e8d9d622bd17322c7424c4730e0eaeda");
  });
});
