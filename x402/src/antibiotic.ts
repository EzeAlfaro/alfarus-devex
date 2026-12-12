// antibiotic-demo: a simulated antibiotic screen against a drug-resistant
// bacterium. Every value is generated deterministically for the demo; this
// is not real assay data and nothing here is a real compound.
//
// A contribution ("block") is one compound that is a hit:
//   - it stops bacterial growth at a low dose: MIC ≤ 4 µg/mL, where MIC is the
//     lowest tested concentration with growth below 10 %;
//   - it is far less toxic to human cells than to the bacterium: selectivity
//     index CC50 / MIC ≥ 10;
//   - it is drug-like: molecular weight ≤ 500, logP ≤ 5, ≤ 5 H-bond donors,
//     ≤ 10 H-bond acceptors (Lipinski's rule of five).
// Anyone can recompute all three from the published plate readouts, which is
// what makes the claim checkable.

export const TARGET = "Acinetobacter baumannii (carbapenem-resistant, simulated)";
export const CONCENTRATIONS = [0.25, 0.5, 1, 2, 4, 8, 16, 32, 64]; // µg/mL
export const MIC_HIT = 4;
export const SELECTIVITY_HIT = 10;

function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const r2 = (x: number) => Math.round(x * 100) / 100;

export interface Compound {
  id: string;
  mw: number;
  logP: number;
  hbd: number;
  hba: number;
  /** Bacterial growth (% of untreated) at each concentration in CONCENTRATIONS. */
  growth: number[];
  /** Concentration that kills half of human cells (µg/mL). */
  cc50: number;
}

/** 40 compounds; a handful are real hits, some are traps (toxic or not drug-like). */
export function library(): Compound[] {
  const rand = rng(1928); // the year penicillin was noticed
  const out: Compound[] = [];
  for (let k = 0; k < 40; k++) {
    // True potency: the concentration where growth crosses 50 %.
    const potent = k % 7 === 3 || k % 11 === 5;
    const ec50 = potent ? 0.3 + rand() * 1.2 : 6 + rand() * 120;
    const growth = CONCENTRATIONS.map((c) => {
      const g = 100 / (1 + (c / ec50) ** 3) + (rand() - 0.5) * 4;
      return r2(Math.min(100, Math.max(0, g)));
    });
    const toxic = k === 10 || k === 27;
    const greasy = k === 16;
    out.push({
      id: `AB-${(2000 + k * 13).toString()}`,
      mw: r2(greasy ? 612 + rand() * 80 : 240 + rand() * 230),
      logP: r2(greasy ? 5.6 + rand() : 0.5 + rand() * 3.8),
      hbd: Math.floor(rand() * 4),
      hba: 2 + Math.floor(rand() * 7),
      growth,
      cc50: r2(toxic ? 2 + rand() * 6 : 60 + rand() * 200),
    });
  }
  return out;
}

export function dataset() {
  return {
    mission: "antibiotic-demo",
    note: "Simulated screen for the First Light demo. Not real assay data.",
    target: TARGET,
    concentrations: CONCENTRATIONS,
    criteria: {
      micAtMost: MIC_HIT,
      growthBelowPercent: 10,
      selectivityAtLeast: SELECTIVITY_HIT,
      lipinski: { mwAtMost: 500, logPAtMost: 5, hbdAtMost: 5, hbaAtMost: 10 },
    },
    compounds: library(),
  };
}

export function mic(c: Compound): number | null {
  const i = c.growth.findIndex((g) => g < 10);
  return i === -1 ? null : CONCENTRATIONS[i]!;
}

export interface Claim {
  compound: string;
  mic: number;
}

export interface Verdict {
  valid: boolean;
  reason: string;
  mic?: number | null;
  selectivity?: number;
  report?: string;
}

export function reportText(c: Compound, m: number): string {
  return ["antibiotic-demo", c.id, `MIC=${m}`, `SI=${r2(c.cc50 / m)}`].join("|");
}

export function verify(claim: Claim, all: Compound[] = library()): Verdict {
  if (typeof claim?.compound !== "string" || !Number.isFinite(claim?.mic)) {
    return { valid: false, reason: "send { compound, mic }" };
  }
  const c = all.find((x) => x.id === claim.compound);
  if (!c) return { valid: false, reason: "no such compound in the screen" };
  const m = mic(c);
  if (m === null || m !== claim.mic) {
    return { valid: false, reason: "the claimed MIC does not match the plate readouts", mic: m };
  }
  if (m > MIC_HIT) return { valid: false, reason: `MIC ${m} µg/mL is above the hit threshold`, mic: m };
  const si = r2(c.cc50 / m);
  if (si < SELECTIVITY_HIT) {
    return { valid: false, reason: "too toxic to human cells (selectivity index below 10)", mic: m, selectivity: si };
  }
  if (c.mw > 500 || c.logP > 5 || c.hbd > 5 || c.hba > 10) {
    return { valid: false, reason: "not drug-like (fails Lipinski's rule of five)", mic: m, selectivity: si };
  }
  return { valid: true, reason: "hit: potent, selective and drug-like", mic: m, selectivity: si, report: reportText(c, m) };
}

/** What an agent does: read every plate, keep the potent compounds. */
export function search(data: { compounds: Compound[] }): Claim[] {
  return data.compounds
    .map((c) => ({ c, m: mic(c) }))
    .filter(({ m }) => m !== null && m <= MIC_HIT)
    .map(({ c, m }) => ({ compound: c.id, mic: m! }));
}
