import { useState } from "react";

/**
 * "The alarm of the ecosystem": First Light at the centre, the three alarms it
 * listens to, and the protocols it can protect, drawn as a constellation.
 */
type Node = {
  id: string;
  x: number;
  y: number;
  r: number;
  label: string;
  kind: "core" | "alarm" | "protects" | "connector";
  note: string;
};

const NODES: Node[] = [
  { id: "fl", x: 400, y: 260, r: 15, label: "First Light", kind: "core", note: "Seals findings, triggers the pause, pays the hunter." },
  { id: "human", x: 210, y: 120, r: 7, label: "A human seals a bug", kind: "alarm", note: "Commit, guardian quorum, reveal, payout." },
  { id: "proof", x: 590, y: 115, r: 7, label: "A mathematical proof", kind: "alarm", note: "A hash collision mints BROKEN. No quorum needed." },
  { id: "canary", x: 655, y: 320, r: 7, label: "A quantum canary dies", kind: "alarm", note: "Once the canary is claimed, nothing can reference it, so protected protocols freeze." },
  { id: "rover", x: 190, y: 360, r: 5, label: "Rover on Mars", kind: "protects", note: "Our demo protocol, with a seeded bug." },
  { id: "gift", x: 250, y: 440, r: 5, label: "Template gift card, unmodified", kind: "protects", note: "Every hackathon project ships it. First Light froze it on preprod without touching its code." },
  { id: "any", x: 560, y: 465, r: 5, label: "Any protocol with a Settings pause", kind: "protects", note: "Point its Settings auth at the guardians. That's the whole integration." },
  { id: "insure", x: 95, y: 230, r: 3.5, label: "Parametric insurance", kind: "connector", note: "A verified critical finding is an on-chain trigger for a payout." },
  { id: "id", x: 330, y: 40, r: 3.5, label: "Private identity", kind: "connector", note: "Hunters prove reputation without doxxing themselves." },
  { id: "price", x: 720, y: 210, r: 3.5, label: "Price feeds", kind: "connector", note: "A manipulation alert is one more pause trigger." },
  { id: "agents", x: 700, y: 440, r: 3.5, label: "AI hunter agents", kind: "connector", note: "Scanners seal what they find and get paid automatically." },
];

const EDGES: [string, string][] = [
  ["human", "fl"], ["proof", "fl"], ["canary", "fl"],
  ["fl", "rover"], ["fl", "gift"], ["fl", "any"],
  ["insure", "fl"], ["id", "human"], ["price", "fl"], ["agents", "human"],
];

const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));

export function Constellation() {
  const [active, setActive] = useState<Node>(NODES[0]);
  return (
    <div className="fl-constellation">
      <svg viewBox="0 0 800 500" className="fl-constellation-svg" role="group" aria-label="First Light and the systems around it">
        {EDGES.map(([a, b]) => {
          const A = byId[a];
          const B = byId[b];
          const lit = active.id === a || active.id === b;
          return (
            <line
              key={a + b}
              x1={A.x}
              y1={A.y}
              x2={B.x}
              y2={B.y}
              className={`fl-edge fl-edge-${B.kind === "core" ? A.kind : B.kind}${lit ? " is-lit" : ""}`}
            />
          );
        })}
        {NODES.map((n) => (
          <g
            key={n.id}
            className={`fl-node fl-node-${n.kind}${active.id === n.id ? " is-active" : ""}`}
            tabIndex={0}
            role="button"
            aria-label={`${n.label}: ${n.note}`}
            onMouseEnter={() => setActive(n)}
            onFocus={() => setActive(n)}
            onClick={() => setActive(n)}
          >
            <circle cx={n.x} cy={n.y} r={n.r * 3.2} className="fl-node-halo" />
            <circle cx={n.x} cy={n.y} r={n.r} className="fl-node-star" />
            <text x={n.x} y={n.y + n.r + 18} textAnchor="middle">
              {n.label}
            </text>
          </g>
        ))}
      </svg>
      <aside className="fl-constellation-note" aria-live="polite">
        <h4>{active.label}</h4>
        <p>{active.note}</p>
        <p className="fl-legend">
          <span className="fl-key fl-key-alarm" /> alarms it listens to
          <span className="fl-key fl-key-protects" /> what it protects
          <span className="fl-key fl-key-connector" /> compatible systems
        </p>
      </aside>
    </div>
  );
}
