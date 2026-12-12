import { useState } from "react";
import { ArrowLeft, ExternalLink, Flame, Lock, ShieldCheck } from "lucide-react";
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

  const maxReward = Math.max(...program.tiers.map((t) => t.ada));
  const fee = program.feeBps / 10000;
  const isBounty = program.kind === "bounty";
  const live = chain.source === "koios-preprod";
  const statusClass =
    program.status === "frozen" ? "fla-pill-alarm" : program.status === "paused" ? "fla-pill-gold" : "fla-pill-teal";

  return (
    <div className="fla-view fla-program">
      <button type="button" className="fla-back-link" onClick={onBack}>
        <ArrowLeft size={15} /> All programs
      </button>

      {/* Header: identity on the left, the one action on the right */}
      <header className="fla-prog-head">
        <span className={`fla-avatar fla-avatar-lg cat-${program.category}`} aria-hidden="true">
          {program.title.slice(0, 1)}
        </span>
        <div className="fla-prog-title">
          <h1>{program.title}</h1>
          <div className="fla-prog-tags">
            <span className={`fla-pill ${statusClass}`}>
              {program.status === "frozen" ? <Flame size={12} /> : <ShieldCheck size={12} />} {program.status}
            </span>
            <span className="fla-tag">{program.categoryLabel}</span>
            <span className="fla-tag">Aiken</span>
            <span className="fla-tag">Cardano preprod</span>
          </div>
        </div>
        <button type="button" className="fla-btn fla-btn-gold" onClick={() => onStartSubmit(program.id)}>
          Submit report
        </button>
      </header>

      <div className="fla-prog-layout">
        {/* Main column */}
        <div className="fla-prog-main">
          <section className="fla-sec">
            <h2>Program overview</h2>
            <p>{program.tagline}</p>
            <p className="fla-dim">Protected by: {program.protectedBy}.</p>
          </section>

          <section className="fla-sec">
            <h2>Rewards by severity</h2>
            <p className="fla-dim">
              Paid in ADA by the contract from the vault, in the same transaction that settles the report.
              {isBounty ? " If the committee does not answer in time, the hunter claims the base tier alone." : ""}
            </p>
            <div className="fla-table-wrap">
              <table className="fla-table">
                <thead>
                  <tr>
                    <th>Severity</th>
                    <th className="num">Reward</th>
                    <th className="num">Protocol fee</th>
                  </tr>
                </thead>
                <tbody>
                  {[...program.tiers].reverse().map((t) => (
                    <tr key={t.name}>
                      <td>
                        <span className={`fla-sev sev-${(["critical", "high", "medium", "low"].find((k) => t.name.toLowerCase().includes(k)) ?? "low")}`}>{t.name}</span>
                      </td>
                      <td className="num">{t.ada.toLocaleString("en-US")} ADA</td>
                      <td className="num fla-dim">{(t.ada * fee).toLocaleString("en-US", { maximumFractionDigits: 2 })} ADA</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className="fla-sec">
            <h2>Assets in scope</h2>
            <div className="fla-table-wrap">
              <table className="fla-table">
                <thead>
                  <tr>
                    <th>Type</th>
                    <th>Target</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td>Smart contract</td>
                    <td>
                      <a href={cardanoscanAddress(program.scriptAddress)} target="_blank" rel="noreferrer" className="fla-mono">
                        {program.scriptAddress.slice(0, 28)}… <ExternalLink size={11} />
                      </a>
                    </td>
                  </tr>
                  <tr>
                    <td>Minting policy</td>
                    <td>
                      <a href={cardanoscanPolicy(program.policyId)} target="_blank" rel="noreferrer" className="fla-mono">
                        {program.policyId.slice(0, 28)}… <ExternalLink size={11} />
                      </a>
                    </td>
                  </tr>
                  {program.scopeRepos.map((r) => (
                    <tr key={r.url}>
                      <td>Source code</td>
                      <td>
                        <a href={r.url} target="_blank" rel="noreferrer">
                          {r.label} <ExternalLink size={11} />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {program.inScope.length > 0 && (
              <>
                <h3>Impacts in scope</h3>
                <ul className="fla-list">
                  {program.inScope.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </>
            )}
          </section>

          <section className="fla-sec">
            <h2>Rules</h2>
            <ol className="fla-list fla-list-num">
              <li>
                <strong>Seal.</strong> Compute <code>blake2b_256(blake2b_256(report) ‖ salt)</code> locally and commit it
                with a {program.depositAda} ADA deposit. {program.commitWindowNote}.
              </li>
              <li>
                <strong>Reveal.</strong> Publish the report and salt before the deadline. {program.revealWindowNote}.
              </li>
              <li>
                <strong>Settle.</strong> {program.responseWindowNote}
              </li>
              <li>
                <strong>Duplicates.</strong> {program.duplicatesRule}.
              </li>
            </ol>
            {program.outOfScope.length > 0 && (
              <>
                <h3>Out of scope</h3>
                <ul className="fla-list fla-dim">
                  {program.outOfScope.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              </>
            )}
          </section>

          {program.missionId && (
            <section className="fla-sec">
              <h2>Live demo</h2>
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
            </section>
          )}

          <section className="fla-sec">
            <h2>Activity</h2>
            <div className="fla-table-wrap">
              <table className="fla-table">
                <thead>
                  <tr>
                    <th>Event</th>
                    <th>By</th>
                    <th>Transaction</th>
                  </tr>
                </thead>
                <tbody>
                  {program.activity.map((ev) => (
                    <tr key={ev.txHash}>
                      <td>
                        <strong className="fla-ev">{ev.label}</strong>
                        <span className="fla-ev-detail">{ev.detail}</span>
                      </td>
                      <td className="fla-dim">{ev.actor}</td>
                      <td>
                        <a href={cardanoscanTx(ev.txHash)} target="_blank" rel="noreferrer" className="fla-mono">
                          {ev.txHash.slice(0, 10)}… <ExternalLink size={11} />
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Sidebar: the facts a researcher checks first */}
        <aside className="fla-prog-side">
          <div className="fla-side-card">
            <span className="fla-side-label">Maximum reward</span>
            <strong className="fla-side-big">{maxReward.toLocaleString("en-US")} ADA</strong>
            <dl className="fla-side-dl">
              <div>
                <dt>Payout</dt>
                <dd>{isBounty ? "Committee, or automatic if silent" : "Self-claim (Merkle proof)"}</dd>
              </div>
              <div>
                <dt>Deposit to seal</dt>
                <dd>{program.depositAda} ADA</dd>
              </div>
              <div>
                <dt>Protocol fee</dt>
                <dd>{(program.feeBps / 100).toFixed(1)}%</dd>
              </div>
              <div>
                <dt>Sponsor</dt>
                <dd>{program.sponsorLabel}</dd>
              </div>
              <div>
                <dt>Network</dt>
                <dd>Cardano preprod</dd>
              </div>
            </dl>
            <ul className="fla-badges">
              <li>On-chain vault</li>
              <li>First sealed wins</li>
              <li>No KYC</li>
              <li>{isBounty ? "Committee triage" : "Script verifier (x402)"}</li>
            </ul>
          </div>

          <div className="fla-side-card">
            <span className="fla-side-label">Vault {live ? "· live" : "· snapshot"}</span>
            <strong className="fla-side-big">
              {program.vaultRemainingAda.toLocaleString("en-US", { maximumFractionDigits: 2 })} ADA
            </strong>
            <dl className="fla-side-dl">
              <div>
                <dt>Funded</dt>
                <dd>{program.vaultInitialAda} ADA</dd>
              </div>
              <div>
                <dt>Paid out</dt>
                <dd>{program.paidAda} ADA</dd>
              </div>
              <div>
                <dt>{isBounty ? "Reports" : "Claims"}</dt>
                <dd>{program.reportsCount}</dd>
              </div>
              <div>
                <dt>Vault address</dt>
                <dd>
                  <a href={cardanoscanAddress(program.scriptAddress)} target="_blank" rel="noreferrer" className="fla-mono">
                    {program.scriptAddress.slice(0, 16)}… <ExternalLink size={11} />
                  </a>
                </dd>
              </div>
            </dl>
          </div>

          <div className="fla-side-card">
            <span className="fla-side-label">
              <Lock size={12} /> Safety switches
            </span>
            <ul className="fla-switches">
              <li>
                <span>Guardian pause</span>
                <span className={`fla-pill ${chain.emergencyPauseActive ? "fla-pill-gold" : "fla-pill-teal"}`}>
                  {chain.emergencyPauseActive ? "active" : "clear"}
                </span>
              </li>
              <li>
                <span>Breaker (ALIVE)</span>
                <span className={`fla-pill ${chain.breakerAlive ? "fla-pill-teal" : "fla-pill-alarm"}`}>
                  {chain.breakerAlive ? "armed" : "burned"}
                </span>
              </li>
              <li>
                <span>Quantum canary</span>
                <span className={`fla-pill ${chain.canary.alive ? "fla-pill-teal" : "fla-pill-alarm"}`}>
                  {chain.canary.alive ? "alive" : "spent"}
                </span>
              </li>
            </ul>
            <a
              href={cardanoscanTx(PREPROD_DEPLOY.economicSettings.txHash)}
              target="_blank"
              rel="noreferrer"
              className="fla-side-link"
            >
              Economic settings tx <ExternalLink size={11} />
            </a>
          </div>
        </aside>
      </div>
    </div>
  );
}
