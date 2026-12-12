// Deterministic mirror of `x402/src/verifier.ts` so the browser sky plot renders the
// exact 12 archival frames, ephemeris track, and 8 detections for 2026-FL4.

export const TARGET = "2026-FL4";
export const TOLERANCE_DEG = 2 / 3600;

const EPOCH_MS = Date.parse("2026-01-01T00:00:00Z");
const HOUR_MS = 3_600_000;

export const ephemeris = {
  target: TARGET,
  epoch: new Date(EPOCH_MS).toISOString(),
  ra0: 152.4,
  dec0: 12.75,
  raRatePerHour: 0.0125,
  decRatePerHour: -0.0041,
};

export function predict(timeMs: number): { ra: number; dec: number } {
  const h = (timeMs - EPOCH_MS) / HOUR_MS;
  return {
    ra: ephemeris.ra0 + ephemeris.raRatePerHour * h,
    dec: ephemeris.dec0 + ephemeris.decRatePerHour * h,
  };
}

export interface SkyFrame {
  index: number;
  archive: string;
  frameId: string;
  time: string;
  predicted: { ra: number; dec: number };
  sources: { ra: number; dec: number }[];
  detection: {
    ra: number;
    dec: number;
    residualArcsec: number;
    report: string;
  } | null;
}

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

const round = (x: number) => Math.round(x * 1e6) / 1e6;

const separationDeg = (a: { ra: number; dec: number }, b: { ra: number; dec: number }) => {
  const dra = (a.ra - b.ra) * Math.cos(((a.dec + b.dec) / 2) * (Math.PI / 180));
  return Math.hypot(dra, a.dec - b.dec);
};

export function buildSkyFrames(): SkyFrame[] {
  const rand = rng(2026);
  const archives = ["PanSTARRS-DR2", "ZTF-DR21", "DECam-LS10"];
  const out: SkyFrame[] = [];

  for (let k = 0; k < 12; k++) {
    const timeMs = EPOCH_MS + (k * 37 + 11) * HOUR_MS;
    const p = predict(timeMs);
    const sources: { ra: number; dec: number }[] = [];
    for (let s = 0; s < 6; s++) {
      sources.push({
        ra: round(p.ra + (rand() - 0.5) * 0.05),
        dec: round(p.dec + (rand() - 0.5) * 0.05),
      });
    }
    if (k % 3 !== 1) {
      const jitter = () => ((rand() - 0.5) * 0.4) / 3600;
      sources.splice(Math.floor(rand() * sources.length), 0, {
        ra: round(p.ra + jitter()),
        dec: round(p.dec + jitter()),
      });
    }

    const archive = archives[k % archives.length]!;
    const frameId = `${archive.split("-")[0]!.toLowerCase()}-${1000 + k * 7}`;
    const time = new Date(timeMs).toISOString();
    const hit = sources.find((s) => separationDeg(s, p) <= TOLERANCE_DEG);

    out.push({
      index: k,
      archive,
      frameId,
      time,
      predicted: p,
      sources,
      detection: hit
        ? {
            ra: hit.ra,
            dec: hit.dec,
            residualArcsec: Math.round(separationDeg(hit, p) * 3600 * 1000) / 1000,
            report: ["asteroid-demo", archive, frameId, time, hit.ra.toFixed(6), hit.dec.toFixed(6)].join("|"),
          }
        : null,
    });
  }

  return out;
}

export const SKY_FRAMES = buildSkyFrames();
