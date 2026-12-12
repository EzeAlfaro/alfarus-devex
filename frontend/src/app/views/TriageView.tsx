import { useEffect, useState } from "react";
import { Check, Clock, Copy, ShieldAlert, ShieldCheck } from "lucide-react";
import { computeCommitmentHex, formatCountdown } from "../../lib/cardano";
import { cardanoscanTx } from "../../missions/data";
import { PREPROD_DEPLOY, type AppChainState } from "../chainData";
import type { AppRole } from "../cip30";
import { loadLocalReports, updateLocalReport, type LocalReportEntry } from "../localReports";

interface TriageViewProps {
  chain: AppChainState;
  role: AppRole;
}

const TIERS = [
  { label: "Tier 0 · Low (20 ADA)", ada: 20, index: 0 },
  { label: "Tier 1 · High (50 ADA)", ada: 50, index: 1 },
  { label: "Tier 2 · Critical (100 ADA)", ada: 100, index: 2 },
];

export function TriageView({ chain, role }: TriageViewProps) {
  const [localReports, setLocalReports] = useState<LocalReportEntry[]>(() => loadLocalReports());
  const [tierIdx, setTierIdx] = useState<number>(2);
  const [sharePct, setSharePct] = useState<number>(100);
  const [decision, setDecision] = useState<"accept" | "reject">("accept");
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setLocalReports(loadLocalReports());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const triageCandidates = localReports.filter((r) => r.status !== "Sealed");

  const handleLocalDecision = (entry: LocalReportEntry, action: "Accepted" | "Rejected") => {
    const chosenTier = TIERS[tierIdx] ?? TIERS[2]!;
    const updated = updateLocalReport(entry.id, {
      status: action,
      decisionTierLabel: chosenTier.label,
      decisionShareBps: sharePct * 100,
    });
    setLocalReports(updated);
  };

  const buildCommitteeCli = (commitRef: string, digestHex: string) => {
    const chosenTier = TIERS[tierIdx] ?? TIERS[2]!;
    if (decision === "accept") {
      return [
        "cd off-chain && npx tsx src/committee.ts accept \\",
        `  --program ${PREPROD_DEPLOY.roverProgram.programId} \\`,
        `  --digest ${digestHex} \\`,
        `  --tier ${chosenTier.index} --share-bps ${sharePct * 100} # ${commitRef}`,
      ].join("\n");
    }
    return [
      "cd off-chain && npx tsx src/committee.ts reject \\",
      `  --program ${PREPROD_DEPLOY.roverProgram.programId} \\`,
      `  --digest ${digestHex} # requires upper validity < revealed_at + response_window`,
    ].join("\n");
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Clipboard blocked in restricted contexts; text remains selectable.
    }
  };

  return (
    <div className="fla-view">
      <div className="fla-view-head">
        <div>
          <span className="fla-kicker">Committee Triage · Digest Verification &amp; Payout</span>
          <h1>Revealed Reports Queue</h1>
          <p>
            Active perspective: <strong>{role}</strong>. Verify that the revealed plaintext hashes to
            the on-chain digest, choose severity and share before the response window closes, and run
            Accept or Reject (Phase A: CLI; Phase B: CIP-30 signing).
          </p>
        </div>
      </div>

      {/* Interactive Triage Controls */}
      <article className="fla-card">
        <span className="fla-kicker">Adjudication Parameters</span>
        <div className="fla-triage-controls">
          <label className="fla-field">
            <span>Severity Tier</span>
            <select
              className="fla-input"
              value={tierIdx}
              onChange={(e) => setTierIdx(Number(e.target.value))}
            >
              {TIERS.map((t) => (
                <option key={t.index} value={t.index}>
                  {t.label}
                </option>
              ))}
            </select>
          </label>

          <label className="fla-field">
            <span>Share of Tier (%)</span>
            <select
              className="fla-input"
              value={sharePct}
              onChange={(e) => setSharePct(Number(e.target.value))}
            >
              <option value={100}>100% (10,000 bps)</option>
              <option value={50}>50% (5,000 bps)</option>
              <option value={25}>25% (2,500 bps)</option>
            </select>
          </label>

          <label className="fla-field">
            <span>Action</span>
            <select
              className="fla-input"
              value={decision}
              onChange={(e) => setDecision(e.target.value as "accept" | "reject")}
            >
              <option value="accept">Accept &amp; Pay (+2.5% fee)</option>
              <option value="reject">Reject (upper &lt; revealed_at + response_window)</option>
            </select>
          </label>
        </div>
      </article>

      {/* Revealed drafts from browser session */}
      <article className="fla-card">
        <div className="fla-panel-head">
          <div>
            <span className="fla-kicker">Session Queue ({triageCandidates.length})</span>
            <h2>Revealed in This Browser</h2>
          </div>
        </div>

        {triageCandidates.length === 0 ? (
          <p className="fla-dim">
            No newly revealed browser reports in queue. Seal a draft in <strong>Submit report</strong> and
            click <strong>Reveal plaintext</strong> inside <strong>My reports</strong> to inspect live
            digest verification here.
          </p>
        ) : (
          <div className="fla-report-list">
            {triageCandidates.map((entry) => {
              let verified = false;
              let computedDigest = "";
              try {
                const res = computeCommitmentHex(entry.reportText, entry.saltHex);
                computedDigest = res.reportDigest;
                verified =
                  res.reportDigest === entry.reportDigestHex &&
                  res.commitment === entry.commitmentHex;
              } catch {
                verified = false;
              }
              const cli = buildCommitteeCli(entry.id, computedDigest || entry.reportDigestHex);
              const remaining = entry.responseDeadlineMs - nowMs;

              return (
                <div key={entry.id} className="fla-triage-item">
                  <div className="fla-report-top">
                    <strong>{entry.title}</strong>
                    <div style={{ display: "flex", gap: "0.45rem", flexWrap: "wrap" }}>
                      {verified ? (
                        <span className="fla-pill fla-pill-teal">
                          <ShieldCheck size={12} /> blake2b_256 digest matches
                        </span>
                      ) : (
                        <span className="fla-pill fla-pill-alarm">
                          <ShieldAlert size={12} /> digest mismatch
                        </span>
                      )}
                      <span className="fla-pill fla-pill-gold">{entry.status}</span>
                    </div>
                  </div>

                  <p className="fla-dim" style={{ margin: "0.35rem 0" }}>
                    {entry.programTitle} ·{" "}
                    <span className="fla-mono">
                      <Clock size={12} style={{ display: "inline" }} /> Response deadline:{" "}
                      {new Date(entry.responseDeadlineMs).toLocaleString()} (
                      {remaining > 0 ? `${formatCountdown(remaining)} left` : "window elapsed"})
                    </span>
                  </p>

                  <pre className="fla-plaintext-box">{entry.reportText}</pre>

                  <div className="fla-code-box" style={{ marginTop: "0.65rem" }}>
                    <pre>{cli}</pre>
                    <button
                      type="button"
                      className="fla-icon-btn"
                      onClick={() => void handleCopy(entry.id, cli)}
                      title="Copy Committee CLI command"
                    >
                      {copiedId === entry.id ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  </div>

                  <div className="fla-wizard-actions" style={{ marginTop: "0.65rem" }}>
                    <button
                      type="button"
                      className="fla-btn fla-btn-gold"
                      onClick={() => handleLocalDecision(entry, "Accepted")}
                    >
                      Mark Accepted (local)
                    </button>
                    <button
                      type="button"
                      className="fla-btn fla-btn-ghost"
                      onClick={() => handleLocalDecision(entry, "Rejected")}
                    >
                      Mark Rejected (local)
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </article>

      {/* Historical Preprod settled reveal */}
      <article className="fla-card">
        <div className="fla-panel-head">
          <div>
            <span className="fla-kicker">Cardano Preprod · {chain.source}</span>
            <h2>Settled Preprod Adjudication Reference</h2>
          </div>
          <span className="fla-pill fla-pill-teal">100 ADA Accepted</span>
        </div>
        <p className="fla-dim">
          The Mars Rover bug bounty reveal was verified on Preprod and accepted by the committee for{" "}
          <strong>100 ADA</strong> (+ <strong>2.5 ADA</strong> treasury fee), leaving{" "}
          <strong>97.5 ADA</strong> in the vault.
        </p>
        <div className="fla-report-links fla-mono" style={{ flexDirection: "row", flexWrap: "wrap" }}>
          <a href={cardanoscanTx(PREPROD_DEPLOY.roverProgram.revealTxHash)} target="_blank" rel="noreferrer">
            reveal tx {PREPROD_DEPLOY.roverProgram.revealTxHash.slice(0, 14)}… ↗
          </a>
          <a href={cardanoscanTx(PREPROD_DEPLOY.roverProgram.acceptTxHash)} target="_blank" rel="noreferrer">
            accept tx {PREPROD_DEPLOY.roverProgram.acceptTxHash.slice(0, 14)}… ↗
          </a>
        </div>
      </article>
    </div>
  );
}
