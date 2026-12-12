import { useCallback, useEffect, useState } from "react";
import { CheckCircle2, ExternalLink, RefreshCw, ShieldAlert, ShieldCheck, Sparkles } from "lucide-react";
import { AgentTerminal } from "./AgentTerminal";
import { AntibioticScreen } from "./AntibioticScreen";
import { CryptoBreakVisual } from "./CryptoBreakVisual";
import { SkyPlot } from "./SkyPlot";
import {
  LIVE_MISSIONS,
  type LiveMissionId,
  MISSION_CATALOG,
  cardanoscanAddress,
  cardanoscanPolicy,
  cardanoscanTx,
  formatAda,
  isLiveMissionId,
  type MissionCatalogItem,
} from "./data";
import {
  buildFallbackSnapshot,
  fetchMissionChainState,
  isBitSetMsb,
  type MissionChainSnapshot,
  type MissionStage,
} from "./preprod";
import "./missions.css";

const STAGES: { stage: MissionStage; note: string }[] = [
  { stage: "Open", note: "Shards funded with brief hash" },
  { stage: "Reviewing", note: "Submissions verified & Merkle tree built" },
  { stage: "Paying", note: "Merkle root published; contributors claim shares" },
  { stage: "Closing", note: "Post-deadline sweep reclaims unclaimed funds" },
];

export function MissionsSection() {
  const [selectedId, setSelectedId] = useState<string>("crypto-break");
  const [snapshots, setSnapshots] = useState<Record<LiveMissionId, MissionChainSnapshot>>(() => ({
    "crypto-break": buildFallbackSnapshot("crypto-break"),
    "asteroid-demo": buildFallbackSnapshot("asteroid-demo"),
    "antibiotic-demo": buildFallbackSnapshot("antibiotic-demo"),
  }));
  const [loading, setLoading] = useState<boolean>(true);
  const [scannedFrames, setScannedFrames] = useState<number>(0);
  const [verifiedDetection, setVerifiedDetection] = useState<boolean>(false);

  const activeLiveId: LiveMissionId = isLiveMissionId(selectedId) ? selectedId : "crypto-break";

  const loadPreprodFor = useCallback(async (id: LiveMissionId) => {
    setLoading(true);
    const snap = await fetchMissionChainState(id);
    setSnapshots((prev) => ({ ...prev, [id]: snap }));
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadPreprodFor(activeLiveId);
  }, [activeLiveId, loadPreprodFor]);

  const selected: MissionCatalogItem =
    MISSION_CATALOG.find((m) => m.id === selectedId) ?? MISSION_CATALOG[0]!;

  const liveRecord = LIVE_MISSIONS[activeLiveId];
  const chain = snapshots[activeLiveId];
  const stageOrder = STAGES.map((s) => s.stage);
  const currentStageIndex = stageOrder.indexOf(chain.stage);

  return (
    <section id="missions" className="fl-missions-section" aria-labelledby="missions-title">
      <div className="flm-wrap">
        <div className="flm-header">
          <div>
            <span className="flm-kicker">Sharded Mission Pools · §9</span>
            <h2 id="missions-title">Missions</h2>
          </div>
          <div>
            <p style={{ marginBottom: "0.85rem" }}>
              One mission pool can pay thousands of contributors across Merkle-sharded UTxOs. Three
              missions are live on Cardano Preprod—led by <strong>crypto-break</strong> alongside{" "}
              <code>x402</code> pay-per-call data and verification—plus illustrative brief templates.
            </p>
            <a
              href="#app"
              className="fl-btn fl-btn-primary"
              style={{ padding: "0.52rem 1.05rem", fontSize: "0.88rem" }}
            >
              Open the app →
            </a>
          </div>
        </div>

        {/* 3.1 Catalog cards: crypto-break featured first, then asteroid-demo, antibiotic-demo, then examples */}
        <div className="flm-catalog" role="list" aria-label="Mission catalog">
          {MISSION_CATALOG.map((item) => {
            const active = item.id === selected.id;
            const liveMeta = isLiveMissionId(item.id) ? snapshots[item.id] : null;
            return (
              <button
                key={item.id}
                type="button"
                role="listitem"
                onClick={() => setSelectedId(item.id)}
                className={`flm-cat-card ${item.featured ? "is-featured" : ""} ${active ? "is-active" : ""}`}
              >
                <div className="flm-cat-top">
                  <span className="flm-cat-name">
                    {item.categoryLabel}
                    {item.featured ? " · flagship" : ""}
                  </span>
                  {item.status === "live" ? (
                    <span className="flm-pill flm-pill-teal">live · preprod</span>
                  ) : (
                    <span className="flm-pill flm-pill-muted">example</span>
                  )}
                </div>
                <h3>{item.brief.title}</h3>
                <p className="flm-cat-summary">{item.brief.summary}</p>
                <div className="flm-cat-foot">
                  <span>{formatAda(item.brief.rewards.pool)} pool</span>
                  <span>
                    {liveMeta ? `${formatAda(liveMeta.totalRemainingLovelace)} left` : "spec template"}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Selected mission detail */}
        {selected.status === "live" ? (
          <div className="flm-detail">
            {/* Readable brief + blake2b_256 verification badge (honest live vs snapshot) + lifecycle */}
            <article className="flm-card">
              <div className="flm-detail-head">
                <div>
                  <span className="flm-kicker">
                    {liveRecord.brief.category} · {liveRecord.missionId}
                  </span>
                  <h3>{liveRecord.brief.title}</h3>
                  <p style={{ margin: 0, color: "var(--m-dim)", maxWidth: "66ch" }}>
                    {liveRecord.brief.summary}
                  </p>
                </div>
                <div className="flm-detail-badges">
                  {chain.briefMatches ? (
                    chain.source === "koios-preprod" ? (
                      <span className="flm-pill flm-pill-teal">
                        <ShieldCheck size={14} /> brief verified on-chain
                      </span>
                    ) : (
                      <span className="flm-pill flm-pill-gold">
                        <ShieldCheck size={14} /> brief verified (snapshot)
                      </span>
                    )
                  ) : (
                    <span className="flm-pill flm-pill-alarm">
                      <ShieldAlert size={14} /> brief mismatch
                    </span>
                  )}
                  <span className="flm-pill flm-pill-gold">
                    {chain.source === "koios-preprod" ? "Koios Preprod live" : "Preprod snapshot"}
                  </span>
                  <button
                    type="button"
                    className="flm-icon-btn"
                    onClick={() => void loadPreprodFor(activeLiveId)}
                    disabled={loading}
                    title="Refresh shards from Koios Preprod"
                    aria-label="Refresh shards from Koios Preprod"
                  >
                    <RefreshCw size={14} />
                  </button>
                </div>
              </div>

              {chain.note && (
                <p className="flm-muted-text" style={{ fontSize: "0.82rem", margin: "0.75rem 0 0" }}>
                  {chain.note}
                </p>
              )}

              {/* Browser blake2b_256 vs shard datum brief hash */}
              <div className="flm-hash-box">
                <div className="flm-hash-item">
                  <span>Browser blake2b_256 (x402/missions/{liveRecord.missionId}.json)</span>
                  <code>{liveRecord.browserBriefHash}</code>
                </div>
                <div className="flm-hash-item">
                  <span>
                    {chain.source === "koios-preprod"
                      ? "Live shard datum .brief (Koios Preprod)"
                      : "Recorded shard datum .brief (snapshot)"}
                  </span>
                  <code>{chain.shards[0]?.briefHash ?? liveRecord.expectedBriefHash}</code>
                </div>
              </div>

              {/* Brief key fields */}
              <dl className="flm-brief-grid">
                <div className="flm-brief-cell">
                  <dt>Work unit</dt>
                  <dd>
                    {liveRecord.brief.unit.description}
                    <div className="flm-mono flm-muted-text" style={{ fontSize: "0.73rem", marginTop: "0.25rem" }}>
                      {liveRecord.brief.unit.format}
                    </div>
                  </dd>
                </div>
                <div className="flm-brief-cell">
                  <dt>Verification</dt>
                  <dd>
                    {liveRecord.brief.verification.kind} · <code>{liveRecord.brief.verification.script}</code>
                  </dd>
                </div>
                <div className="flm-brief-cell">
                  <dt>Pool &amp; payout tier</dt>
                  <dd>
                    {formatAda(liveRecord.brief.rewards.pool)} total ·{" "}
                    {formatAda(liveRecord.brief.rewards.tiers[0]?.amount ?? 2_000_000)} per{" "}
                    {liveRecord.brief.rewards.tiers[0]?.name ?? "claim"}
                  </dd>
                </div>
                <div className="flm-brief-cell">
                  <dt>Duplicate rule &amp; deposit</dt>
                  <dd>
                    <code>{liveRecord.brief.unit.duplicates}</code> · {formatAda(liveRecord.brief.deposit)} deposit
                  </dd>
                </div>
              </dl>

              {/* Lifecycle Open -> Reviewing -> Paying -> Closing */}
              <div className="flm-lifecycle" aria-label="Mission lifecycle">
                {STAGES.map((entry, idx) => {
                  const isCurrent = entry.stage === chain.stage;
                  const isDone = idx < currentStageIndex;
                  return (
                    <div
                      key={entry.stage}
                      className={`flm-stage ${isCurrent ? "is-current" : ""} ${isDone ? "is-done" : ""}`}
                    >
                      <div className="flm-stage-head">
                        <span>{entry.stage}</span>
                        {isCurrent && <span className="flm-pill flm-pill-gold">active</span>}
                        {isDone && <CheckCircle2 size={14} />}
                      </div>
                      <p>{entry.note}</p>
                    </div>
                  );
                })}
              </div>
            </article>

            {/* Shards bitmap & Cardanoscan links */}
            <div className="flm-split">
              <article className="flm-card">
                <div className="flm-panel-head">
                  <div>
                    <span className="flm-kicker">Shards &amp; bitmap · Synced {chain.syncedAt}</span>
                    <h4>Mission Pool Shards</h4>
                  </div>
                  <span className="flm-pill flm-pill-gold">
                    {formatAda(chain.totalRemainingLovelace)} remaining
                  </span>
                </div>

                <div className="flm-shards-list">
                  {chain.shards.map((shard) => {
                    const totalSlots = shard.publishedLines > 0 ? shard.publishedLines : 4;
                    return (
                      <div key={shard.shardAssetHex} className="flm-shard-box">
                        <div className="flm-shard-top">
                          <strong className="flm-mono">
                            Shard #{shard.shardIndex} (<code>{shard.shardAssetHex}</code>)
                          </strong>
                          <span className="flm-pill flm-pill-teal">
                            {shard.claimedCount} / {shard.publishedLines || "0"} claimed ·{" "}
                            {formatAda(shard.lovelace)} left
                          </span>
                        </div>

                        <div className="flm-bitmap" aria-label={`Shard ${shard.shardIndex} claim bitmap`}>
                          {Array.from({ length: totalSlots }, (_, idx) => {
                            const bitSet = isBitSetMsb(shard.claimedHex, idx);
                            return (
                              <span
                                key={idx}
                                className={`flm-bit ${bitSet ? "is-claimed" : ""}`}
                                title={`Leaf #${idx}: ${bitSet ? "claimed" : "unclaimed"}`}
                              >
                                {idx}
                              </span>
                            );
                          })}
                          <span
                            className="flm-mono flm-muted-text"
                            style={{ fontSize: "0.75rem", marginLeft: "0.35rem", alignSelf: "center" }}
                          >
                            claimed=0x{shard.claimedHex}
                          </span>
                        </div>

                        <div className="flm-mono flm-muted-text" style={{ fontSize: "0.75rem", wordBreak: "break-all" }}>
                          root: {shard.rootPublished ? `${shard.merkleRoot.slice(0, 24)}…` : "unpublished (00…00)"} ·{" "}
                          <a
                            href={cardanoscanTx(shard.txHash)}
                            target="_blank"
                            rel="noreferrer"
                            className="flm-teal-text"
                          >
                            current UTxO {shard.utxoRef.slice(0, 12)}…#
                            {shard.utxoRef.split("#")[1]} ↗
                          </a>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </article>

              <article className="flm-card">
                <div className="flm-panel-head">
                  <div>
                    <span className="flm-kicker">Cardanoscan Preprod</span>
                    <h4>On-chain Proofs</h4>
                  </div>
                </div>

                <div className="flm-links-list">
                  <div className="flm-tx-row">
                    <span>Mission Policy ID</span>
                    <a href={cardanoscanPolicy(liveRecord.policyId)} target="_blank" rel="noreferrer">
                      {liveRecord.policyId.slice(0, 14)}… <ExternalLink size={11} style={{ display: "inline" }} />
                    </a>
                  </div>
                  <div className="flm-tx-row">
                    <span>Script Address</span>
                    <a href={cardanoscanAddress(liveRecord.address)} target="_blank" rel="noreferrer">
                      {liveRecord.address.slice(0, 16)}… <ExternalLink size={11} style={{ display: "inline" }} />
                    </a>
                  </div>
                  <div className="flm-tx-row">
                    <span>Open (2 shards × 10 ADA)</span>
                    <a href={cardanoscanTx(liveRecord.openTxHash)} target="_blank" rel="noreferrer">
                      {liveRecord.openTxHash.slice(0, 14)}… ↗
                    </a>
                  </div>
                  <div className="flm-tx-row">
                    <span>Publish (4-leaf Merkle root)</span>
                    <a href={cardanoscanTx(liveRecord.publishTxHash)} target="_blank" rel="noreferrer">
                      {liveRecord.publishTxHash.slice(0, 14)}… ↗
                    </a>
                  </div>
                  <div className="flm-tx-row">
                    <span>ClaimShare leaf #0 (2 ADA)</span>
                    <a href={cardanoscanTx(liveRecord.claim1TxHash)} target="_blank" rel="noreferrer">
                      {liveRecord.claim1TxHash.slice(0, 14)}… ↗
                    </a>
                  </div>
                  {liveRecord.claim2TxHash && (
                    <div className="flm-tx-row">
                      <span>ClaimShare leaf #1 (2 ADA)</span>
                      <a href={cardanoscanTx(liveRecord.claim2TxHash)} target="_blank" rel="noreferrer">
                        {liveRecord.claim2TxHash.slice(0, 14)}… ↗
                      </a>
                    </div>
                  )}
                  {liveRecord.duplicateClaimRejected && (
                    <div className="flm-tx-row">
                      <span>Duplicate Claim leaf #0</span>
                      <span className="flm-pill flm-pill-alarm">rejected on-chain</span>
                    </div>
                  )}
                </div>
              </article>
            </div>

            {/* Agent via x402 + mission-specific live visual */}
            <div className="flm-x402-grid">
              <AgentTerminal
                missionId={activeLiveId}
                onSelectMission={(id) => setSelectedId(id)}
                onScanFrame={setScannedFrames}
                onVerified={setVerifiedDetection}
              />
              {activeLiveId === "crypto-break" ? (
                <CryptoBreakVisual />
              ) : activeLiveId === "antibiotic-demo" ? (
                <AntibioticScreen />
              ) : (
                <SkyPlot scannedFrames={scannedFrames} verifiedCounted={verifiedDetection} />
              )}
            </div>
          </div>
        ) : (
          /* Example briefs from spec/mission-brief.md */
          <article className="flm-card">
            <div className="flm-detail-head">
              <div>
                <span className="flm-kicker">
                  {selected.categoryLabel} · {selected.brief.id}
                </span>
                <h3>{selected.brief.title}</h3>
                <p style={{ margin: 0, color: "var(--m-dim)", maxWidth: "66ch" }}>
                  {selected.brief.summary}
                </p>
              </div>
              <span className="flm-pill flm-pill-muted">
                <Sparkles size={13} /> example · spec/mission-brief.md
              </span>
            </div>

            <div className="flm-example-banner">
              This brief is an illustrative template from <code>spec/mission-brief.md</code> using schema{" "}
              <code>{selected.brief.schema}</code>. It is not deployed as a live pool on Preprod—select{" "}
              <button
                type="button"
                onClick={() => setSelectedId("crypto-break")}
                style={{
                  background: "none",
                  border: 0,
                  padding: 0,
                  color: "var(--m-gold)",
                  textDecoration: "underline",
                  cursor: "pointer",
                  font: "inherit",
                }}
              >
                Break the hash before an attacker does
              </button>{" "}
              to inspect live Preprod shards and x402 settlements.
            </div>

            <dl className="flm-brief-grid">
              <div className="flm-brief-cell">
                <dt>Work unit</dt>
                <dd>
                  {selected.brief.unit.description}
                  <div className="flm-mono flm-muted-text" style={{ fontSize: "0.73rem", marginTop: "0.25rem" }}>
                    {selected.brief.unit.format}
                  </div>
                </dd>
              </div>
              <div className="flm-brief-cell">
                <dt>Verification</dt>
                <dd>
                  {selected.brief.verification.kind}
                  {selected.brief.verification.script ? ` · ${selected.brief.verification.script}` : ""}
                  {selected.brief.verification.judges?.length
                    ? ` · ${selected.brief.verification.judges.join(", ")}`
                    : ""}
                </dd>
              </div>
              <div className="flm-brief-cell">
                <dt>Pool &amp; tiers ({selected.brief.rewards.currency})</dt>
                <dd>
                  {formatAda(selected.brief.rewards.pool)} pool ·{" "}
                  {selected.brief.rewards.tiers.map((t) => `${t.name} (${formatAda(t.amount)})`).join(", ")}
                </dd>
              </div>
              <div className="flm-brief-cell">
                <dt>Duplicates &amp; deposit</dt>
                <dd>
                  <code>{selected.brief.unit.duplicates}</code> · {formatAda(selected.brief.deposit)} deposit
                </dd>
              </div>
            </dl>
          </article>
        )}
      </div>
    </section>
  );
}
