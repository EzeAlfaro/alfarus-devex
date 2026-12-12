// Deterministic copy of `x402/src/antibiotic.ts` (simulated screen, not real assay data).
// Copied locally into `frontend/src/missions/` so the frontend never imports `x402/`.

export const ANTIBIOTIC_TARGET = "Acinetobacter baumannii (carbapenem-resistant, simulated)";
export const CONCENTRATIONS = [0.25, 0.5, 1, 2, 4, 8, 16, 32, 64]; // ug/mL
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
  growth: number[];
  cc50: number;
}

export type CompoundOutcome = "hit" | "trap-toxic" | "trap-lipinski" | "inactive";

export interface EvaluatedCompound extends Compound {
  mic: number | null;
  selectivity: number | null;
  lipinskiPass: boolean;
  outcome: CompoundOutcome;
  reason: string;
}

function buildRawLibrary(): Compound[] {
  const rand = rng(1928);
  const out: Compound[] = [];
  for (let k = 0; k < 40; k++) {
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

export function computeMic(c: Compound): number | null {
  const i = c.growth.findIndex((g) => g < 10);
  return i === -1 ? null : CONCENTRATIONS[i]!;
}

export const EVALUATED_COMPOUNDS: EvaluatedCompound[] = buildRawLibrary().map((c) => {
  const micVal = computeMic(c);
  const selectivity = micVal !== null ? r2(c.cc50 / micVal) : null;
  const lipinskiPass = c.mw <= 500 && c.logP <= 5 && c.hbd <= 5 && c.hba <= 10;

  let outcome: CompoundOutcome = "inactive";
  let reason = micVal === null ? "No <10% growth inhibition up to 64 µg/mL" : `MIC ${micVal} µg/mL > 4`;

  if (micVal !== null && micVal <= MIC_HIT) {
    if (selectivity !== null && selectivity < SELECTIVITY_HIT) {
      outcome = "trap-toxic";
      reason = `Trap: potent (MIC ${micVal}) but toxic to human cells (SI ${selectivity} < 10)`;
    } else if (!lipinskiPass) {
      outcome = "trap-lipinski";
      reason = `Trap: potent & selective, fails Lipinski (MW ${c.mw}, logP ${c.logP})`;
    } else {
      outcome = "hit";
      reason = `Valid hit: MIC ${micVal} µg/mL, SI ${selectivity}, Lipinski pass`;
    }
  }

  return {
    ...c,
    mic: micVal,
    selectivity,
    lipinskiPass,
    outcome,
    reason,
  };
});
