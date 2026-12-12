import { useMemo, useState } from "react";
import { CONCENTRATIONS, EVALUATED_COMPOUNDS, type CompoundOutcome, type EvaluatedCompound } from "./antibioticData";

type FilterKind = "all" | "hit" | "traps";

const W = 560;
const H = 290;
const PAD_L = 48;
const PAD_R = 22;
const PAD_T = 22;
const PAD_B = 38;

const X_BINS = [...CONCENTRATIONS, 128]; // 128 slot represents ">64" (no inhibition)

export function AntibioticScreen() {
  const [filter, setFilter] = useState<FilterKind>("all");
  const [selectedId, setSelectedId] = useState<string>("AB-2039");

  const stats = useMemo(() => {
    const hits = EVALUATED_COMPOUNDS.filter((c) => c.outcome === "hit");
    const toxic = EVALUATED_COMPOUNDS.filter((c) => c.outcome === "trap-toxic");
    const lipinski = EVALUATED_COMPOUNDS.filter((c) => c.outcome === "trap-lipinski");
    return { hits, toxic, lipinski };
  }, []);

  const visibleCompounds = useMemo(() => {
    if (filter === "hit") return EVALUATED_COMPOUNDS.filter((c) => c.outcome === "hit");
    if (filter === "traps") {
      return EVALUATED_COMPOUNDS.filter((c) => c.outcome === "trap-toxic" || c.outcome === "trap-lipinski");
    }
    return EVALUATED_COMPOUNDS;
  }, [filter]);

  const selected: EvaluatedCompound =
    EVALUATED_COMPOUNDS.find((c) => c.id === selectedId) ?? stats.hits[0] ?? EVALUATED_COMPOUNDS[0]!;

  const toX = (micVal: number | null, idxSeed: number) => {
    const binIdx = micVal === null ? X_BINS.length - 1 : Math.max(0, X_BINS.indexOf(micVal));
    const colW = (W - PAD_L - PAD_R) / (X_BINS.length - 1);
    const jitter = (((idxSeed * 7) % 11) - 5) * 1.4;
    return PAD_L + binIdx * colW + jitter;
  };

  const maxSi = 180;
  const toY = (si: number | null) => {
    const val = Math.min(maxSi, Math.max(0, si ?? 0.5));
    return PAD_T + (1 - val / maxSi) * (H - PAD_T - PAD_B);
  };

  const micCutX = PAD_L + (4.45 / (X_BINS.length - 1)) * (W - PAD_L - PAD_R);
  const siCutY = toY(10);

  const outcomeBadge = (o: CompoundOutcome) => {
    if (o === "hit") return <span className="flm-pill flm-pill-teal">valid hit</span>;
    if (o === "trap-toxic") return <span className="flm-pill flm-pill-alarm">trap · toxic</span>;
    if (o === "trap-lipinski") return <span className="flm-pill flm-pill-gold">trap · Lipinski</span>;
    return <span className="flm-pill flm-pill-muted">inactive</span>;
  };

  return (
    <div className="flm-card flm-ab-panel">
      <div className="flm-panel-head">
        <div>
          <span className="flm-kicker">Simulated screen, not real assay data · 40 compounds</span>
          <h4>Acinetobacter Plate Screen (MIC vs Selectivity)</h4>
        </div>
        <div className="flm-term-controls">
          <span className="flm-pill flm-pill-teal">{stats.hits.length} valid hits</span>
          <span className="flm-pill flm-pill-alarm">{stats.toxic.length} toxic</span>
          <span className="flm-pill flm-pill-gold">{stats.lipinski.length} Lipinski</span>
        </div>
      </div>

      {/* SVG Scatter Plot */}
      <svg
        className="flm-sky-svg"
        viewBox={`0 0 ${W} ${H}`}
        role="img"
        aria-label="Scatter plot of MIC versus selectivity index across 40 simulated compounds"
      >
        {/* Hit quadrant shading: MIC <= 4 AND SI >= 10 */}
        <rect
          x={PAD_L - 8}
          y={PAD_T}
          width={micCutX - (PAD_L - 8)}
          height={siCutY - PAD_T}
          fill="rgba(94, 230, 201, 0.08)"
        />
        <text x={PAD_L + 6} y={PAD_T + 14} className="flm-axis-label" style={{ fill: "#5ee6c9" }}>
          Hit zone (MIC ≤ 4, SI ≥ 10)
        </text>

        {/* Grid & ticks */}
        {X_BINS.map((conc, i) => {
          const x = PAD_L + (i / (X_BINS.length - 1)) * (W - PAD_L - PAD_R);
          return (
            <g key={conc}>
              <line x1={x} y1={PAD_T} x2={x} y2={H - PAD_B} className="flm-grid-line" />
              <text x={x} y={H - 14} textAnchor="middle" className="flm-axis-label">
                {conc === 128 ? ">64" : conc}
              </text>
            </g>
          );
        })}
        {[10, 50, 100, 150].map((siTick) => {
          const y = toY(siTick);
          return (
            <g key={siTick}>
              <line x1={PAD_L} y1={y} x2={W - PAD_R} y2={y} className="flm-grid-line" />
              <text x={PAD_L - 8} y={y + 3} textAnchor="end" className="flm-axis-label">
                {siTick}
              </text>
            </g>
          );
        })}

        {/* Threshold cutoffs */}
        <line x1={micCutX} y1={PAD_T} x2={micCutX} y2={H - PAD_B} className="flm-cutoff-line" />
        <line x1={PAD_L} y1={siCutY} x2={W - PAD_R} y2={siCutY} className="flm-cutoff-line" />

        <text x={W - PAD_R} y={H - 2} textAnchor="end" className="flm-axis-title">
          MIC (µg/mL) → lower is more potent
        </text>

        {/* 40 compounds */}
        {EVALUATED_COMPOUNDS.map((c, idx) => {
          const cx = toX(c.mic, idx);
          const cy = toY(c.selectivity);
          const isSelected = c.id === selected.id;
          const color =
            c.outcome === "hit"
              ? "#5ee6c9"
              : c.outcome === "trap-toxic"
                ? "#ff5a5f"
                : c.outcome === "trap-lipinski"
                  ? "#f2c14e"
                  : "#9aa3c7";
          const radius = c.outcome === "inactive" ? 3.5 : 5.5;
          const opacity = c.outcome === "inactive" ? 0.45 : 0.95;

          return (
            <g
              key={c.id}
              onClick={() => setSelectedId(c.id)}
              onMouseEnter={() => setSelectedId(c.id)}
              style={{ cursor: "pointer" }}
            >
              {isSelected && <circle cx={cx} cy={cy} r={10} fill="none" stroke="#f2c14e" strokeWidth={1.5} />}
              {c.outcome === "trap-lipinski" ? (
                <polygon
                  points={`${cx},${cy - 6} ${cx + 6},${cy + 5} ${cx - 6},${cy + 5}`}
                  fill={color}
                  stroke="#0a0f2c"
                  strokeWidth={1}
                />
              ) : (
                <circle
                  cx={cx}
                  cy={cy}
                  r={radius}
                  fill={color}
                  fillOpacity={opacity}
                  stroke={isSelected ? "#f2c14e" : "#0a0f2c"}
                  strokeWidth={1}
                />
              )}
            </g>
          );
        })}
      </svg>

      {/* Active compound inspector */}
      <div className="flm-sky-readout">
        <div className="flm-sky-meta">
          <span className="flm-mono">
            <strong>{selected.id}</strong> · MIC {selected.mic !== null ? `${selected.mic} µg/mL` : ">64 µg/mL"} · SI{" "}
            {selected.selectivity !== null ? selected.selectivity : "—"} · CC50 {selected.cc50} µg/mL
          </span>
          {outcomeBadge(selected.outcome)}
        </div>
        <div className="flm-sky-coords flm-mono">
          MW {selected.mw} · logP {selected.logP} · HBD {selected.hbd} · HBA {selected.hba} — {selected.reason}
        </div>
      </div>

      {/* Compact filterable table */}
      <div className="flm-ab-toolbar">
        <div className="flm-filter-group" role="tablist" aria-label="Filter compounds">
          <button
            type="button"
            className={`flm-filter-btn ${filter === "all" ? "is-active" : ""}`}
            onClick={() => setFilter("all")}
          >
            All (40)
          </button>
          <button
            type="button"
            className={`flm-filter-btn ${filter === "hit" ? "is-active" : ""}`}
            onClick={() => setFilter("hit")}
          >
            Hits ({stats.hits.length})
          </button>
          <button
            type="button"
            className={`flm-filter-btn ${filter === "traps" ? "is-active" : ""}`}
            onClick={() => setFilter("traps")}
          >
            Traps ({stats.toxic.length + stats.lipinski.length})
          </button>
        </div>
        <span className="flm-mono flm-muted-text" style={{ fontSize: "0.73rem" }}>
          simulated screen, not real assay data
        </span>
      </div>

      <div className="flm-ab-table-wrap">
        <table className="flm-ab-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>MIC</th>
              <th>SI</th>
              <th>MW / logP</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            {visibleCompounds.map((c) => (
              <tr
                key={c.id}
                onClick={() => setSelectedId(c.id)}
                className={c.id === selected.id ? "is-selected" : ""}
              >
                <td className="flm-mono">{c.id}</td>
                <td className="flm-mono">{c.mic !== null ? `${c.mic}` : ">64"}</td>
                <td className="flm-mono">{c.selectivity !== null ? c.selectivity.toFixed(2) : "—"}</td>
                <td className="flm-mono">
                  {c.mw} / {c.logP}
                </td>
                <td>{outcomeBadge(c.outcome)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
