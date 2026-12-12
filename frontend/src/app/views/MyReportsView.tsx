import { useEffect, useState } from "react";
import { Clock, Eye, ShieldCheck } from "lucide-react";
import { formatCountdown } from "../../lib/cardano";
import { cardanoscanTx } from "../../missions/data";
import type { AppChainState } from "../chainData";
import { loadLocalReports, updateLocalReport, type LocalReportEntry } from "../localReports";

interface MyReportsViewProps {
  chain: AppChainState;
  onGoSubmit: () => void;
  onGoTriage: () => void;
}

export function MyReportsView({ chain, onGoSubmit, onGoTriage }: MyReportsViewProps) {
  const [localReports, setLocalReports] = useState<LocalReportEntry[]>(() => loadLocalReports());
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    setLocalReports(loadLocalReports());
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, []);

  const handleRevealLocally = (entry: LocalReportEntry) => {
    const now = Date.now();
    const updated = updateLocalReport(entry.id, {
      status: "In review",
      revealedAtMs: now,
      responseDeadlineMs: now + 3_600_000,
    });
    setLocalReports(updated);
  };

  const badgeClass = (status: string) => {
    if (status === "Accepted") return "fla-pill fla-pill-teal";
    if (status === "Rejected" || status === "Expired") return "fla-pill fla-pill-alarm";
    if (status === "Revealed" || status === "In review") return "fla-pill fla-pill-gold";
    return "fla-pill fla-pill-muted";
  };

  return (
    <div className="fla-view">
      <div className="fla-view-head">
        <div>
          <span className="fla-kicker">Hunter Console · Sealed → Revealed → In review → Settled</span>
          <h1>My Reports</h1>
          <p>
            Verified Preprod submissions alongside findings sealed in this browser. Revealed reports become
            visible in <strong>Triage</strong> with a live committee response-window countdown.
          </p>
        </div>
        <button type="button" className="fla-btn fla-btn-gold" onClick={onGoSubmit}>
          + Submit new report
        </button>
      </div>

      {/* On-chain Preprod reports */}
      <article className="fla-card">
        <div className="fla-panel-head">
          <div>
            <span className="fla-kicker">Cardano Preprod · {chain.source}</span>
            <h2>On-chain Bug Bounty Reports</h2>
          </div>
        </div>

        <div className="fla-report-list">
          {chain.onChainReports.map((r) => (
            <div key={r.id} className="fla-report-row">
              <div className="fla-report-main">
                <div className="fla-report-top">
                  <strong>{r.programTitle}</strong>
                  <span className={badgeClass(r.status)}>
                    <ShieldCheck size={12} /> {r.status}
                  </span>
                </div>
                <p className="fla-dim">{r.note}</p>
                <div className="fla-report-meta fla-mono">
                  <span>{r.severity}</span>
                  <span>
                    {r.status === "Accepted"
                      ? `Paid ${r.payoutAda} ADA (+${r.feeAda} ADA treasury fee)`
                      : `Deposit locked: ${r.depositAda} ADA`}
                  </span>
                </div>
              </div>
              <div className="fla-report-links fla-mono">
                <a href={cardanoscanTx(r.commitTxHash)} target="_blank" rel="noreferrer">
                  commit tx ↗
                </a>
                {r.revealTxHash && (
                  <a href={cardanoscanTx(r.revealTxHash)} target="_blank" rel="noreferrer">
                    reveal tx ↗
                  </a>
                )}
                {r.settleTxHash && (
                  <a href={cardanoscanTx(r.settleTxHash)} target="_blank" rel="noreferrer">
                    accept payout tx ↗
                  </a>
                )}
              </div>
            </div>
          ))}
        </div>
      </article>

      {/* Browser localStorage reports */}
      <article className="fla-card">
        <div className="fla-panel-head">
          <div>
            <span className="fla-kicker">Browser Session · localStorage</span>
            <h2>Your Sealed &amp; Revealed Drafts ({localReports.length})</h2>
          </div>
          {localReports.length > 0 && (
            <button type="button" className="fla-btn fla-btn-ghost" onClick={onGoTriage}>
              Open Committee Triage →
            </button>
          )}
        </div>

        {localReports.length === 0 ? (
          <p className="fla-dim">
            No browser-sealed drafts yet. Use <strong>Submit report</strong> to seal one with a 32-byte salt
            and test the Reveal → Committee Triage cycle.
          </p>
        ) : (
          <div className="fla-report-list">
            {localReports.map((entry) => {
              const expired = entry.status === "Sealed" && nowMs > entry.revealDeadlineMs;
              const effectiveStatus = expired ? "Expired" : entry.status;
              const responseRemaining = entry.responseDeadlineMs - nowMs;

              return (
                <div key={entry.id} className="fla-report-row">
                  <div className="fla-report-main">
                    <div className="fla-report-top">
                      <strong>{entry.title}</strong>
                      <span className={badgeClass(effectiveStatus)}>{effectiveStatus}</span>
                    </div>
                    <p className="fla-dim" style={{ marginBottom: "0.35rem" }}>
                      {entry.programTitle} · <code>commit {entry.commitmentHex.slice(0, 18)}…</code>
                    </p>
                    <div className="fla-report-meta fla-mono">
                      {effectiveStatus === "In review" && (
                        <span className="fla-gold">
                          <Clock size={12} style={{ display: "inline" }} /> Response window:{" "}
                          {responseRemaining > 0
                            ? `${formatCountdown(responseRemaining)} left`
                            : "Expired -> Hunter can Claim Tier 0"}
                        </span>
                      )}
                      {effectiveStatus === "Accepted" && (
                        <span className="fla-teal">
                          Accepted: {entry.decisionTierLabel} ({((entry.decisionShareBps ?? 10000) / 100).toFixed(0)}%)
                        </span>
                      )}
                      {effectiveStatus === "Sealed" && (
                        <span>
                          Reveal window remaining: {formatCountdown(entry.revealDeadlineMs - nowMs)}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="fla-report-links">
                    {effectiveStatus === "Sealed" && (
                      <button
                        type="button"
                        className="fla-btn fla-btn-gold"
                        onClick={() => handleRevealLocally(entry)}
                      >
                        <Eye size={14} /> Reveal plaintext
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </article>
    </div>
  );
}
