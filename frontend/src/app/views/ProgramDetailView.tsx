import { useState } from "react";
import { ArrowLeft, ExternalLink, Flame, Lock, ShieldCheck, Sparkles } from "lucide-react";
import { AgentTerminal } from "../../missions/AgentTerminal";
import { AntibioticScreen } from "../../missions/AntibioticScreen";
import { CryptoBreakVisual } from "../../missions/CryptoBreakVisual";
import { SkyPlot } from "../../missions/SkyPlot";
import { cardanoscanAddress, cardanoscanPolicy, cardanoscanTx } from "../../missions/data";
import { PREPROD_DEPLOY, type AppChainState, type ProgramEntry } from "../chainData";

interface ProgramDetailViewProps {
  chain: AppChainState;
  program: ProgramEntry;
  onBack: () => void;
  onStartSubmit: (programId: string) => void;
  onSelectMission: (programId: string) => void;
}

export function ProgramDetailView({
  chain,
  program,
  onBack,
  onStartSubmit,
  onSelectMission,
}: ProgramDetailViewProps) {
  const [scannedFrames, setScannedFrames] = useState(0);
  const [verifiedDetection, setVerifiedDetection] = useState(false);

  return (
    <div className="fla-view">
      <button type="button" className="fla-back-link" onClick={onBack}>
        <ArrowLeft size={15} /> Back to Explore
      </button>

      {/* Immunefi-style header */}
      <article className="fla-card">
        <div className="fla-detail-head">
          <div>
            <span className="fla-kicker">{program.categoryLabel}</span>
            <h1>{program.title}</h1>
            <p className="fla-card-tagline" style={{ maxWidth: "70ch" }}>
              {program.tagline}
            </p>
          </div>
          <div className="fla-detail-cta">
            <span
              className={`fla-pill ${
                program.status === "frozen"
                  ? "fla-pill-alarm"
                  : program.status === "paused"
                    ? "fla-pill-gold"
                    : "fla-pill-teal"
              }`}
            >
              {program.status === "frozen" ? <Flame size={13} /> : <ShieldCheck size={13} />} {program.status}
            </span>
            <button type="button" className="fla-btn fla-btn-gold" onClick={() => onStartSubmit(program.id)}>
              Submit report →
            </button>
          </div>
        </div>

        <dl className="fla-detail-stats">
          <div>
            <dt>Sponsor</dt>
            <dd>
              {program.sponsorLabel}{" "}
              <a
                href={cardanoscanAddress(program.sponsorAddress)}
                target="_blank"
                rel="noreferrer"
                className="fla-mono fla-teal"
              >
                ({program.sponsorAddress.slice(0, 14)}… ↗)
              </a>
            </dd>
          </div>
          <div>
            <dt>Vault balance ({chain.source === "koios-preprod" ? "live" : "snapshot"})</dt>
            <dd>
              <strong>{program.vaultRemainingAda.toLocaleString("en-US", { maximumFractionDigits: 2 })} ADA</strong>{" "}
              <span className="fla-mist">/ {program.vaultInitialAda} ADA initial</span>
            </dd>
          </div>
          <div>
            <dt>Severity Tiers</dt>
            <dd>{program.tiers.map((t) => `${t.name}: ${t.ada} ADA`).join(" · ")}</dd>
          </div>
          <div>
            <dt>Protocol Fee (Economic Settings)</dt>
            <dd>{(program.feeBps / 100).toFixed(1)}% ({program.feeBps} bps) · 24h timelock</dd>
          </div>
        </dl>
      </article>

      {/* Scope & Rules */}
      <div className="fla-two-col">
        <article className="fla-card">
          <span className="fla-kicker">Scope &amp; Contracts</span>
          <h3>Assets in scope</h3>

          <div className="fla-kv-list">
            <div>
              <span>Policy ID</span>
              <a href={cardanoscanPolicy(program.policyId)} target="_blank" rel="noreferrer" className="fla-mono fla-teal">
                {program.policyId.slice(0, 24)}… <ExternalLink size={11} style={{ display: "inline" }} />
              </a>
            </div>
            <div>
              <span>Script Address</span>
              <a
                href={cardanoscanAddress(program.scriptAddress)}
                target="_blank"
                rel="noreferrer"
                className="fla-mono fla-teal"
              >
                {program.scriptAddress.slice(0, 24)}… <ExternalLink size={11} style={{ display: "inline" }} />
              </a>
            </div>
            <div>
              <span>Web Client</span>
              <span className="fla-mono">https://first-light.pages.dev/#app</span>
            </div>
          </div>

          <h4 className="fla-subhead">Repositories</h4>
          <ul className="fla-clean-list">
            {program.scopeRepos.map((r) => (
              <li key={r.url}>
                <a href={r.url} target="_blank" rel="noreferrer" className="fla-teal">
                  {r.label} ↗
                </a>
              </li>
            ))}
          </ul>

          <h4 className="fla-subhead">In Scope</h4>
          <ul className="fla-clean-list">
            {program.inScope.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>

          <h4 className="fla-subhead" style={{ color: "var(--a-alarm)" }}>
            Out of Scope
          </h4>
          <ul className="fla-clean-list">
            {program.outOfScope.map((item) => (
              <li key={item} className="fla-dim">
                {item}
              </li>
            ))}
          </ul>
        </article>

        <article className="fla-card">
          <span className="fla-kicker">On-chain Rules &amp; Windows</span>
          <h3>Commit → Reveal → Adjudication</h3>

          <ol className="fla-rules-list">
            <li>
              <strong>1. Commit (Seal):</strong> Compute{" "}
              <code>blake2b_256(blake2b_256(report) ‖ salt)</code> locally. Lock{" "}
              <strong>{program.depositAda} ADA</strong> deposit ({program.commitWindowNote}).
            </li>
            <li>
              <strong>2. Reveal:</strong> Publish the digest + salt before deadline ({program.revealWindowNote}).
            </li>
            <li>
              <strong>3. Committee Triage or Permissionless Claim:</strong>{" "}
              <span className="fla-gold">{program.responseWindowNote}</span>
            </li>
            <li>
              <strong>4. Duplicates:</strong> {program.duplicatesRule}.
            </li>
          </ol>

          <div className="fla-security-box">
            <span className="fla-kicker">
              <Lock size={12} style={{ display: "inline" }} /> Live Security Controls (
              {chain.source === "koios-preprod" ? "Koios Preprod" : "snapshot"})
            </span>
            <div className="fla-sec-pills">
              <span className={`fla-pill ${chain.emergencyPauseActive ? "fla-pill-gold" : "fla-pill-teal"}`}>
                Guardian Pause: {chain.emergencyPauseActive ? "ACTIVE" : "clear"}
              </span>
              <span className={`fla-pill ${chain.breakerAlive ? "fla-pill-teal" : "fla-pill-alarm"}`}>
                Breaker ALIVE: {chain.breakerAlive ? "minted / armed" : "BURNED (dab4abf5…)"}
              </span>
              <span className={`fla-pill ${chain.canary.alive ? "fla-pill-teal" : "fla-pill-alarm"}`}>
                Quantum Canary: {chain.canary.alive ? "active" : "spent"}
              </span>
            </div>
            <p className="fla-dim" style={{ margin: "0.55rem 0 0", fontSize: "0.84rem" }}>
              Protected by: {program.protectedBy}. Economic fee tx:{" "}
              <a
                href={cardanoscanTx(PREPROD_DEPLOY.economicSettings.txHash)}
                target="_blank"
                rel="noreferrer"
                className="fla-mono fla-teal"
              >
                {PREPROD_DEPLOY.economicSettings.txHash.slice(0, 12)}… ↗
              </a>
            </p>
          </div>
        </article>
      </div>

      {/* Mission-specific live visual when inspecting one of the 3 live missions */}
      {program.missionId && (
        <div className="fla-two-col">
          <AgentTerminal
            missionId={program.missionId}
            onSelectMission={(id) => onSelectMission(id)}
            onScanFrame={setScannedFrames}
            onVerified={setVerifiedDetection}
          />
          {program.missionId === "crypto-break" ? (
            <CryptoBreakVisual />
          ) : program.missionId === "antibiotic-demo" ? (
            <AntibioticScreen />
          ) : (
            <SkyPlot scannedFrames={scannedFrames} verifiedCounted={verifiedDetection} />
          )}
        </div>
      )}

      {/* Real Preprod activity timeline */}
      <article className="fla-card">
        <div className="fla-panel-head">
          <div>
            <span className="fla-kicker">On-chain Activity</span>
            <h3>Verified Preprod Transactions</h3>
          </div>
          <span className="fla-pill fla-pill-muted">
            <Sparkles size={12} /> {program.activity.length} txs
          </span>
        </div>

        <div className="fla-timeline">
          {program.activity.map((ev) => (
            <div key={ev.txHash} className="fla-timeline-item">
              <div className="fla-tl-dot" />
              <div className="fla-tl-body">
                <div className="fla-tl-top">
                  <strong>{ev.label}</strong>
                  <span className="fla-pill fla-pill-muted">{ev.actor}</span>
                </div>
                <p>{ev.detail}</p>
                <a href={cardanoscanTx(ev.txHash)} target="_blank" rel="noreferrer" className="fla-mono fla-teal">
                  tx {ev.txHash} ↗
                </a>
              </div>
            </div>
          ))}
        </div>
      </article>
    </div>
  );
}
