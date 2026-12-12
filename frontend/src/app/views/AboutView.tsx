import { ExternalLink } from "lucide-react";
import { LIVE_MISSIONS, cardanoscanTx } from "../../missions/data";
import { PREPROD_DEPLOY } from "../chainData";

const REPO = "https://github.com/EzeAlfaro/alfarus-devex";

const FIVE_STEPS = [
  {
    n: "01",
    title: "Fund a Program Vault or Mission Shard",
    body: "Sponsors lock ADA (with their own staking credential) into First Light vaults or Merkle-sharded Mission Pools pinned to a blake2b_256 brief.",
  },
  {
    n: "02",
    title: "Compute & Seal Priority Blinded on-chain",
    body: "Hunters or x402 agents hash blake2b_256(blake2b_256(report) ‖ salt) locally and publish only the 32-byte digest commitment with a refundable deposit.",
  },
  {
    n: "03",
    title: "Guardians Hold Emergency Interrupts",
    body: "A zero-delay Emergency Settings window pauses listeners immediately, and a 2-byte prefix collision on Breaker(2) burns ALIVE to freeze downstream contracts.",
  },
  {
    n: "04",
    title: "Reveal & Verify Deterministically",
    body: "After priority is locked on-chain, the hunter reveals the report + salt so any committee or verification script recomputes the digest.",
  },
  {
    n: "05",
    title: "Settle Payouts Without Trust",
    body: "Committee Accept pays tier rewards + 2.5% protocol fee; silence lets the hunter claim Tier 0 on-chain; missions pay thousands via Merkle ClaimShare.",
  },
];

const FIVE_ROLES = [
  {
    role: "Sponsor",
    summary: "Funds bug bounty vaults & opens mission shard pools with custom severity tiers.",
    txLabel: "Create Rover Vault (200 ADA)",
    txHash: PREPROD_DEPLOY.roverProgram.createTxHash,
  },
  {
    role: "Hunter",
    summary: "Seals commitment digests without leaking zero-days, reveals within window, claims rewards.",
    txLabel: "Commit Sealed Finding",
    txHash: PREPROD_DEPLOY.roverProgram.commitTxHash,
  },
  {
    role: "Committee",
    summary: "Verifies revealed preimages against on-chain digests and settles tier shares or publishes Merkle roots.",
    txLabel: "Accept Tier 2 Payout (100 ADA)",
    txHash: PREPROD_DEPLOY.roverProgram.acceptTxHash,
  },
  {
    role: "Guardian",
    summary: "Controls the zero-delay Emergency Settings pause window protecting downstream validators.",
    txLabel: "Apply Emergency Pause",
    txHash: PREPROD_DEPLOY.emergencySettings.applyTxHash,
  },
  {
    role: "Agent x402",
    summary: "Autonomous agent with no account: pays per data & verification HTTP 402 call in ADA.",
    txLabel: "x402 Collision Verified",
    txHash: LIVE_MISSIONS["crypto-break"].x402.verifyTxHash,
  },
];

export function AboutView() {
  return (
    <div className="fla-view">
      <div className="fla-view-head">
        <div>
          <span className="fla-kicker">Reference Client Architecture · Galileo 1610 → Cardano Preprod</span>
          <h1>About First Light</h1>
          <p>
            First Light turns commit-reveal priority proofs, emergency circuit breakers, and{" "}
            <code>x402</code> pay-per-call AI verification into a unified on-chain discovery platform.
          </p>
        </div>
      </div>

      {/* 5 steps */}
      <article className="fla-card">
        <span className="fla-kicker">Protocol Lifecycle</span>
        <h2>How It Works in 5 Steps</h2>
        <div className="fla-steps-grid">
          {FIVE_STEPS.map((s) => (
            <div key={s.n} className="fla-step-card">
              <span className="fla-step-num">{s.n}</span>
              <h3>{s.title}</h3>
              <p>{s.body}</p>
            </div>
          ))}
        </div>
      </article>

      {/* 5 roles each backed by a real Preprod tx */}
      <article className="fla-card">
        <span className="fla-kicker">Verifiable Actors · Zero Mock Data</span>
        <h2>The 5 Roles (Each With a Real Preprod Tx)</h2>
        <div className="fla-roles-grid">
          {FIVE_ROLES.map((item) => (
            <div key={item.role} className="fla-role-box">
              <div className="fla-card-top">
                <strong>{item.role}</strong>
                <span className="fla-pill fla-pill-teal">Preprod</span>
              </div>
              <p className="fla-dim">{item.summary}</p>
              <a href={cardanoscanTx(item.txHash)} target="_blank" rel="noreferrer" className="fla-mono fla-teal">
                {item.txLabel} ({item.txHash.slice(0, 12)}…) ↗
              </a>
            </div>
          ))}
        </div>
      </article>

      {/* Protocol docs & gateway links */}
      <article className="fla-card">
        <span className="fla-kicker">Documentation &amp; Source</span>
        <h2>Specifications, Ledger Proofs &amp; x402 Gateway</h2>
        <div className="fla-doc-links">
          {[
            { label: "GitHub Repository (EzeAlfaro/alfarus-devex)", url: REPO },
            { label: "Protocol Specification (spec/first-light.md)", url: `${REPO}/blob/main/spec/first-light.md` },
            { label: "Contract ABI (spec/first-light-abi.md)", url: `${REPO}/blob/main/spec/first-light-abi.md` },
            { label: "Mission Brief Schema (spec/mission-brief.md)", url: `${REPO}/blob/main/spec/mission-brief.md` },
            { label: "Project README & Judges Guide (README.md)", url: `${REPO}/blob/main/README.md` },
            { label: "Preprod Deploy Ledger (docs/DEPLOY-PREPROD.md)", url: `${REPO}/blob/main/docs/DEPLOY-PREPROD.md` },
            { label: "x402 Cardano Gateway (x402/README.md)", url: `${REPO}/blob/main/x402/README.md` },
          ].map((d) => (
            <a key={d.url} href={d.url} target="_blank" rel="noreferrer" className="fla-doc-link">
              <span>{d.label}</span>
              <ExternalLink size={14} />
            </a>
          ))}
        </div>
      </article>

      <article className="fla-card">
        <span className="fla-kicker">Author &amp; Team</span>
        <h2>Ezequiel Alfaro · Team Alfarus</h2>
        <p className="fla-dim" style={{ marginBottom: "0.85rem" }}>
          Created for the Cardano DevX Hackathon 2026 on Cardano Preprod.
        </p>
        <div className="fla-doc-links">
          <a href="https://ezequiel-alfaro.pages.dev" target="_blank" rel="noreferrer" className="fla-doc-link">
            <span>Portfolio (ezequiel-alfaro.pages.dev)</span>
            <ExternalLink size={14} />
          </a>
          <a href="https://github.com/EzeAlfaro" target="_blank" rel="noreferrer" className="fla-doc-link">
            <span>GitHub Profile (@EzeAlfaro)</span>
            <ExternalLink size={14} />
          </a>
          <a href="https://www.instagram.com/ezeeequiel90/" target="_blank" rel="noreferrer" className="fla-doc-link">
            <span>Instagram (@ezeeequiel90)</span>
            <ExternalLink size={14} />
          </a>
          <a href={REPO} target="_blank" rel="noreferrer" className="fla-doc-link">
            <span>Repository (alfarus-devex)</span>
            <ExternalLink size={14} />
          </a>
        </div>
      </article>
    </div>
  );
}
