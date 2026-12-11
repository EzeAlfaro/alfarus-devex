import { useEffect, useMemo, useState } from "react";
import { computeCommitmentHex, randomSaltHex, shortenHex } from "../lib/cardano";

/**
 * A playable simulation of the First Light flow on the demo protocol: a rover
 * on Mars whose v1 contract accepts anyone's signature. Each step mirrors a
 * real transaction that ran on preprod.
 */
const SIZE = 9;
const CLIFF = { x: 8, y: 4 };
const START = { x: 2, y: 4 };

const REPORT = "rover v1: authorization checks extra_signatories != [] instead of the commander";

type Phase = "idle" | "hijack" | "sealed" | "paused" | "blocked" | "revealed" | "paid";

const STEPS: { phase: Phase; action: string; title: string; body: string }[] = [
  {
    phase: "hijack",
    action: "Let the attacker drive",
    title: "Anyone can steer it",
    body: "Rover v1 only checks that someone signed, not that the commander did. The attacker heads for the cliff.",
  },
  {
    phase: "sealed",
    action: "Seal the finding",
    title: "A hunter seals the bug",
    body: "Only the hash goes on-chain, with a spam deposit. Priority is fixed by the slot; the exploit stays private.",
  },
  {
    phase: "paused",
    action: "Guardians freeze it",
    title: "Guardians pull the brake",
    body: "An M-of-N quorum writes a pause window into the Settings the rover reads. It expires on its own.",
  },
  {
    phase: "blocked",
    action: "Attacker tries again",
    title: "The attack bounces",
    body: "While the window is open every move is rejected by the validator, bug or no bug.",
  },
  {
    phase: "revealed",
    action: "Reveal the report",
    title: "The report matches",
    body: "The hunter reveals digest and salt. The contract recomputes the hash and compares it with the seal.",
  },
  {
    phase: "paid",
    action: "Pay the hunter",
    title: "Paid by the contract",
    body: "The vault pays the bounty and returns the deposit; the protocol fee goes to the treasury in the same transaction.",
  },
];

export function RoverSim() {
  const [phase, setPhase] = useState<Phase>("idle");
  const [rover, setRover] = useState(START);
  const [shake, setShake] = useState(false);
  const salt = useMemo(() => randomSaltHex(32), []);
  const seal = useMemo(() => computeCommitmentHex(REPORT, salt), [salt]);
  const stepIndex = STEPS.findIndex((s) => s.phase === phase);
  const next = STEPS[stepIndex + 1];

  // The hijack animates the rover toward the cliff, one cell at a time.
  useEffect(() => {
    if (phase !== "hijack") return;
    const id = window.setInterval(() => {
      setRover((r) => (r.x < CLIFF.x - 2 ? { ...r, x: r.x + 1 } : r));
    }, 520);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    if (phase !== "blocked") return;
    setShake(true);
    const id = window.setTimeout(() => setShake(false), 650);
    return () => window.clearTimeout(id);
  }, [phase]);

  const reset = () => {
    setPhase("idle");
    setRover(START);
  };

  const paused = phase === "paused" || phase === "blocked";
  const current = STEPS[stepIndex];

  return (
    <div className="fl-sim">
      <div className={`fl-mars${paused ? " is-paused" : ""}${shake ? " is-shake" : ""}`}>
        <div className="fl-mars-art" aria-hidden="true" />
        <div
          className="fl-grid"
          style={{ gridTemplateColumns: `repeat(${SIZE}, 1fr)` }}
          role="img"
          aria-label={`Rover at column ${rover.x + 1}, ${paused ? "frozen by the guardians" : "moving"}`}
        >
          {Array.from({ length: SIZE * SIZE }, (_, i) => {
            const x = i % SIZE;
            const y = Math.floor(i / SIZE);
            void y;
            return <div key={i} className={`fl-cell${x === CLIFF.x ? " is-cliff" : ""}`} />;
          })}
        </div>
        <svg
          className="fl-rover"
          viewBox="0 0 40 32"
          aria-hidden="true"
          style={{
            width: `${(100 / SIZE) * 1.7}%`,
            transform: `translate(${(rover.x - 0.35) * (100 / 1.7)}%, ${(rover.y - 0.2) * (100 / 1.7) * (40 / 32)}%)`,
          }}
        >
          <rect x="6" y="8" width="28" height="12" rx="3" />
          <rect x="16" y="2" width="8" height="7" rx="1.5" className="fl-rover-mast" />
          <circle cx="11" cy="25" r="5" />
          <circle cx="29" cy="25" r="5" />
          <circle cx="20" cy="25" r="5" />
        </svg>
        {paused && (
          <div className="fl-pause-banner" role="status">
            Paused by guardians · window closes on its own
          </div>
        )}
      </div>

      <div className="fl-sim-panel">
        <ol className="fl-steps">
          {STEPS.map((s, i) => (
            <li
              key={s.phase}
              className={i < stepIndex ? "is-done" : i === stepIndex ? "is-now" : ""}
            >
              {s.title}
            </li>
          ))}
        </ol>

        <div className="fl-sim-now" aria-live="polite">
          {current ? (
            <>
              <h4>{current.title}</h4>
              <p>{current.body}</p>
            </>
          ) : (
            <>
              <h4>A rover on Mars</h4>
              <p>
                It takes commands from a contract on preprod, and its first version has a bug.
                Walk through what happens when someone finds it.
              </p>
            </>
          )}
          {stepIndex >= 1 && (
            <dl className="fl-seal">
              <dt>Seal on-chain</dt>
              <dd className="fl-hash">{shortenHex(seal.commitment, 14, 10)}</dd>
              {stepIndex >= 4 && (
                <>
                  <dt>Revealed digest</dt>
                  <dd className="fl-hash">{shortenHex(seal.reportDigest, 14, 10)}</dd>
                  <dt>Match</dt>
                  <dd className="fl-ok">blake2b-256(digest ‖ salt) = seal</dd>
                </>
              )}
              {phase === "paid" && (
                <>
                  <dt>Hunter</dt>
                  <dd>100 ₳ bounty + 5 ₳ deposit back</dd>
                  <dt>Treasury</dt>
                  <dd>2.5 ₳ protocol fee</dd>
                </>
              )}
            </dl>
          )}
        </div>

        <div className="fl-sim-actions">
          {next ? (
            <button className="fl-btn fl-btn-primary" onClick={() => setPhase(next.phase)}>
              {next.action}
            </button>
          ) : (
            <button className="fl-btn fl-btn-primary" onClick={reset}>
              Run it again
            </button>
          )}
          {phase !== "idle" && next && (
            <button className="fl-btn fl-btn-quiet" onClick={reset}>
              Start over
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
