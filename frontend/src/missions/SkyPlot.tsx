import { useMemo, useState } from "react";
import { SKY_FRAMES, type SkyFrame } from "./skyData";

interface SkyPlotProps {
  /** Number of archival frames scanned so far (0..12), synced with AgentTerminal. */
  scannedFrames: number;
  verifiedCounted?: boolean;
}

const W = 560;
const H = 300;
const PAD_L = 48;
const PAD_R = 24;
const PAD_T = 24;
const PAD_B = 34;

export function SkyPlot({ scannedFrames, verifiedCounted = false }: SkyPlotProps) {
  const [selectedIdx, setSelectedIdx] = useState<number>(0);

  const bounds = useMemo(() => {
    const ras = SKY_FRAMES.map((f) => f.predicted.ra);
    const decs = SKY_FRAMES.map((f) => f.predicted.dec);
    const raMin = Math.min(...ras) - 0.38;
    const raMax = Math.max(...ras) + 0.38;
    const decMin = Math.min(...decs) - 0.28;
    const decMax = Math.max(...decs) + 0.28;
    return { raMin, raMax, decMin, decMax };
  }, []);

  const toX = (ra: number) =>
    PAD_L + ((ra - bounds.raMin) / (bounds.raMax - bounds.raMin)) * (W - PAD_L - PAD_R);
  const toY = (dec: number) =>
    PAD_T + ((bounds.decMax - dec) / (bounds.decMax - bounds.decMin)) * (H - PAD_T - PAD_B);

  const trackStart = SKY_FRAMES[0]!.predicted;
  const trackEnd = SKY_FRAMES[SKY_FRAMES.length - 1]!.predicted;
  const activeFrame: SkyFrame =
    SKY_FRAMES[selectedIdx] ?? SKY_FRAMES[Math.max(0, Math.min(scannedFrames - 1, SKY_FRAMES.length - 1))]!;

  const foundSoFar = SKY_FRAMES.slice(0, scannedFrames).filter((f) => f.detection !== null).length;

  return (
    <div className="flm-card flm-sky-panel">
      <div className="flm-panel-head">
        <div>
          <span className="flm-kicker">Sky track · 2026-FL4</span>
          <h4>Archival Sweep (RA / Dec)</h4>
        </div>
        <span className="flm-pill flm-pill-teal">
          {foundSoFar} / 8 detections{verifiedCounted ? " · verified" : ""}
        </span>
      </div>

      <svg
        className="flm-sky-svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Predicted sky track of asteroid 2026-FL4 and 12 archival survey frames"
      >
        <defs>
          <radialGradient id="flm-glow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#5ee6c9" stopOpacity="0.6" />
            <stop offset="100%" stopColor="#5ee6c9" stopOpacity="0" />
          </radialGradient>
        </defs>

        {/* RA / Dec graticule */}
        {[153, 154, 155, 156, 157].map((raTick) => {
          const x = toX(raTick);
          return (
            <g key={`ra-${raTick}`}>
              <line x1={x} y1={PAD_T} x2={x} y2={H - PAD_B} className="flm-grid-line" />
              <text x={x} y={H - 12} textAnchor="middle" className="flm-axis-label">
                {raTick}°
              </text>
            </g>
          );
        })}
        {[11.2, 11.8, 12.4].map((decTick) => {
          const y = toY(decTick);
          return (
            <g key={`dec-${decTick}`}>
              <line x1={PAD_L} y1={y} x2={W - PAD_R} y2={y} className="flm-grid-line" />
              <text x={PAD_L - 8} y={y + 3} textAnchor="end" className="flm-axis-label">
                +{decTick.toFixed(1)}°
              </text>
            </g>
          );
        })}

        {/* Axis titles */}
        <text x={W - PAD_R} y={H - 12} textAnchor="end" className="flm-axis-title">
          RA →
        </text>

        {/* Predicted ephemeris track */}
        <line
          x1={toX(trackStart.ra)}
          y1={toY(trackStart.dec)}
          x2={toX(trackEnd.ra)}
          y2={toY(trackEnd.dec)}
          className="flm-track-line"
        />

        {/* Background catalog stars in each frame */}
        {SKY_FRAMES.map((frame) =>
          frame.sources.map((src, si) => {
            const x = toX(src.ra);
            const y = toY(src.dec);
            return <circle key={`${frame.frameId}-s-${si}`} cx={x} cy={y} r={1.2} className="flm-field-star" />;
          }),
        )}

        {/* Survey frame reticles & lit asteroid detections */}
        {SKY_FRAMES.map((frame, i) => {
          const cx = toX(frame.predicted.ra);
          const cy = toY(frame.predicted.dec);
          const isScanned = i < scannedFrames;
          const isCurrent = i === scannedFrames - 1;
          const isHit = isScanned && frame.detection !== null;
          const isDecoy = isScanned && frame.detection === null;
          const isSelected = selectedIdx === i;

          return (
            <g
              key={frame.frameId}
              className={`flm-frame-node ${isHit ? "is-hit" : ""} ${isDecoy ? "is-decoy" : ""} ${isCurrent ? "is-current" : ""} ${isSelected ? "is-selected" : ""}`}
              onClick={() => setSelectedIdx(i)}
              onMouseEnter={() => setSelectedIdx(i)}
              style={{ cursor: "pointer" }}
            >
              <rect x={cx - 11} y={cy - 11} width={22} height={22} rx={3} className="flm-frame-box" />
              {isHit && (
                <>
                  <circle cx={cx} cy={cy} r={12} fill="url(#flm-glow)" />
                  <circle cx={cx} cy={cy} r={3.6} className="flm-hit-dot" />
                </>
              )}
              {isDecoy && (
                <path
                  d={`M ${cx - 3} ${cy - 3} L ${cx + 3} ${cy + 3} M ${cx + 3} ${cy - 3} L ${cx - 3} ${cy + 3}`}
                  className="flm-decoy-x"
                />
              )}
              {!isScanned && <circle cx={cx} cy={cy} r={2} className="flm-unscanned-dot" />}
              <text x={cx} y={cy - 14} textAnchor="middle" className="flm-frame-num">
                {i + 1}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="flm-sky-readout">
        <div className="flm-sky-meta">
          <span className="flm-mono">
            #{activeFrame.index + 1} {activeFrame.archive} · {activeFrame.frameId}
          </span>
          <span className={activeFrame.detection ? "flm-teal-text" : "flm-muted-text"}>
            {activeFrame.detection
              ? `2026-FL4 detected · residual ${activeFrame.detection.residualArcsec.toFixed(3)}"`
              : "Decoy field · 0 sources within 2\" of track"}
          </span>
        </div>
        <div className="flm-sky-coords flm-mono">
          RA {(activeFrame.detection?.ra ?? activeFrame.predicted.ra).toFixed(6)}° · Dec +
          {(activeFrame.detection?.dec ?? activeFrame.predicted.dec).toFixed(6)}° · {activeFrame.time}
        </div>
      </div>
    </div>
  );
}
