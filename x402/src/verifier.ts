// asteroid-demo: a simulated near-Earth object, its ephemeris, a set of
// archival frames to search, and the script that checks a detection.
//
// Everything here is deterministic and simulated, so the demo is the same on
// every machine. A real mission would point its brief at a real ephemeris
// service and real survey archives.

export const TARGET = "2026-FL4";
/** Two arcseconds, in degrees. */
export const TOLERANCE_DEG = 2 / 3600;

const EPOCH_MS = Date.parse("2026-01-01T00:00:00Z");
const HOUR_MS = 3_600_000;

/** Linear sky motion: plenty for a demo, and easy to audit. */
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

export interface Frame {
  archive: string;
  frameId: string;
  time: string;
  sources: { ra: number; dec: number }[];
}

/** Tiny deterministic generator (mulberry32). */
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

/**
 * Twelve archival frames. The object is in frames where `k % 3 !== 1`; the
 * rest are decoys whose field happens to have stars near the prediction.
 */
export function frames(): Frame[] {
  const rand = rng(2026);
  const archives = ["PanSTARRS-DR2", "ZTF-DR21", "DECam-LS10"];
  const out: Frame[] = [];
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
      const jitter = () => (rand() - 0.5) * 0.4 / 3600;
      sources.splice(Math.floor(rand() * sources.length), 0, {
        ra: round(p.ra + jitter()),
        dec: round(p.dec + jitter()),
      });
    }
    out.push({
      archive: archives[k % archives.length]!,
      frameId: `${archives[k % archives.length]!.split("-")[0]!.toLowerCase()}-${1000 + k * 7}`,
      time: new Date(timeMs).toISOString(),
      sources,
    });
  }
  return out;
}

export function dataset() {
  return {
    mission: "asteroid-demo",
    note: "Simulated data for the First Light demo.",
    toleranceArcsec: TOLERANCE_DEG * 3600,
    ephemeris,
    frames: frames(),
  };
}

export interface Detection {
  archive: string;
  frameId: string;
  time: string;
  ra: number;
  dec: number;
}

export interface Verdict {
  valid: boolean;
  reason: string;
  residualArcsec?: number;
  /** The text to seal with First Light (commit its digest, reveal it later). */
  report?: string;
}

const separationDeg = (a: { ra: number; dec: number }, b: { ra: number; dec: number }) => {
  const dra = (a.ra - b.ra) * Math.cos(((a.dec + b.dec) / 2) * (Math.PI / 180));
  return Math.hypot(dra, a.dec - b.dec);
};

export function reportText(d: Detection): string {
  return ["asteroid-demo", d.archive, d.frameId, d.time, d.ra.toFixed(6), d.dec.toFixed(6)].join("|");
}

export function verify(d: Detection, all: Frame[] = frames()): Verdict {
  if (![d.archive, d.frameId, d.time].every((s) => typeof s === "string")) {
    return { valid: false, reason: "archive, frameId and time are required" };
  }
  if (!Number.isFinite(d.ra) || !Number.isFinite(d.dec)) {
    return { valid: false, reason: "ra and dec must be numbers (degrees)" };
  }
  const frame = all.find((f) => f.archive === d.archive && f.frameId === d.frameId);
  if (!frame) return { valid: false, reason: "no such frame in the mission archives" };
  if (frame.time !== d.time) return { valid: false, reason: "time does not match the frame" };
  const p = predict(Date.parse(frame.time));
  const residual = separationDeg(d, p);
  if (residual > TOLERANCE_DEG) {
    return { valid: false, reason: "position is off the predicted track", residualArcsec: residual * 3600 };
  }
  const onFrame = frame.sources.some((s) => separationDeg(s, d) <= 0.1 / 3600);
  if (!onFrame) return { valid: false, reason: "no source at that position in the frame" };
  return {
    valid: true,
    reason: "detection matches the predicted track",
    residualArcsec: Math.round(residual * 3600 * 1000) / 1000,
    report: reportText(d),
  };
}

/** What an agent does with the data: look for a source on the predicted track. */
export function search(data: { frames: Frame[] }): Detection[] {
  const found: Detection[] = [];
  for (const f of data.frames) {
    const p = predict(Date.parse(f.time));
    const hit = f.sources.find((s) => separationDeg(s, p) <= TOLERANCE_DEG);
    if (hit) found.push({ archive: f.archive, frameId: f.frameId, time: f.time, ra: hit.ra, dec: hit.dec });
  }
  return found;
}
