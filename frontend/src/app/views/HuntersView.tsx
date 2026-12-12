import { useState } from "react";
import { Award, Bot, ExternalLink } from "lucide-react";
import { cardanoscanAddress, cardanoscanTx } from "../../missions/data";
import type { AppChainState, HunterProfile } from "../chainData";

interface HuntersViewProps {
  chain: AppChainState;
}

export function HuntersView({ chain }: HuntersViewProps) {
  const [selectedAddr, setSelectedAddr] = useState<string>(chain.hunters[0]?.address ?? "");

  const selectedProfile: HunterProfile =
    chain.hunters.find((h) => h.address === selectedAddr) ?? chain.hunters[0]!;

  return (
    <div className="fla-view">
      <div className="fla-view-head">
        <div>
          <span className="fla-kicker">On-chain Payouts · Zero Invented Addresses</span>
          <h1>Hunters &amp; Contributors Ranking</h1>
          <p>
            Every address recorded in Preprod settlements across First Light bug bounty payouts,
            Merkle mission claims, and paid <code>x402</code> autonomous agent calls.
          </p>
        </div>
      </div>

      {/* Ranking cards */}
      <div className="fla-hunter-grid">
        {chain.hunters.map((h, idx) => {
          const active = h.address === selectedProfile.address;
          return (
            <button
              key={h.address}
              type="button"
              onClick={() => setSelectedAddr(h.address)}
              className={`fla-card fla-hunter-card ${active ? "is-active" : ""}`}
            >
              <div className="fla-card-top">
                <span className="fla-pill fla-pill-gold">
                  {h.x402CallsPaid > 0 && h.totalEarnedAda === 0 ? (
                    <>
                      <Bot size={12} /> Agent x402
                    </>
                  ) : (
                    <>
                      <Award size={12} /> Rank #{idx + 1}
                    </>
                  )}
                </span>
                <span className="fla-mono fla-teal">
                  {h.totalEarnedAda > 0 ? `+${h.totalEarnedAda} ADA` : `${h.x402CallsPaid} paid calls`}
                </span>
              </div>
              <h3 style={{ margin: "0.45rem 0 0.25rem", textAlign: "left" }}>{h.label}</h3>
              <div className="fla-mono fla-mist" style={{ fontSize: "0.74rem", wordBreak: "break-all", textAlign: "left" }}>
                {h.address}
              </div>
              <div className="fla-hunter-stats">
                <span>Bounties: {h.reportsAccepted}</span>
                <span>Mission claims: {h.missionClaims}</span>
                <span>x402 txs: {h.x402CallsPaid}</span>
              </div>
            </button>
          );
        })}
      </div>

      {/* Selected Hunter Profile */}
      <article className="fla-card">
        <div className="fla-detail-head">
          <div>
            <span className="fla-kicker">Address Profile</span>
            <h2>{selectedProfile.label}</h2>
            <a
              href={cardanoscanAddress(selectedProfile.address)}
              target="_blank"
              rel="noreferrer"
              className="fla-mono fla-teal"
              style={{ wordBreak: "break-all", fontSize: "0.82rem" }}
            >
              {selectedProfile.address} <ExternalLink size={12} style={{ display: "inline" }} />
            </a>
          </div>
          <div className="fla-detail-cta">
            {selectedProfile.roles.map((r) => (
              <span key={r} className="fla-pill fla-pill-muted">
                {r}
              </span>
            ))}
          </div>
        </div>

        <div className="fla-metrics-grid" style={{ marginTop: "1rem" }}>
          <div>
            <span>Total Settled Rewards</span>
            <strong className="fla-teal">{selectedProfile.totalEarnedAda} ADA</strong>
          </div>
          <div>
            <span>Accepted Bounty Reports</span>
            <strong>{selectedProfile.reportsAccepted}</strong>
          </div>
          <div>
            <span>Mission Merkle Claims</span>
            <strong>{selectedProfile.missionClaims}</strong>
          </div>
          <div>
            <span>x402 Paid Agent Calls</span>
            <strong>{selectedProfile.x402CallsPaid}</strong>
          </div>
        </div>

        <h3 className="fla-subhead" style={{ marginTop: "1.2rem" }}>
          Verified Preprod Transactions
        </h3>
        <div className="fla-table-wrap">
          <table className="fla-table">
            <thead>
              <tr>
                <th>Program / Mission</th>
                <th>Type</th>
                <th>ADA Flow</th>
                <th>Transaction Hash</th>
              </tr>
            </thead>
            <tbody>
              {selectedProfile.payouts.map((row) => (
                <tr key={row.txHash}>
                  <td>{row.programTitle}</td>
                  <td>
                    <span className="fla-pill fla-pill-muted">{row.kind}</span>
                  </td>
                  <td className="fla-mono">
                    {row.amountAda >= 0 ? `+${row.amountAda} ADA` : `${row.amountAda} ADA`}
                    {row.feeAda > 0 ? ` (+${row.feeAda} fee)` : ""}
                  </td>
                  <td className="fla-mono">
                    <a href={cardanoscanTx(row.txHash)} target="_blank" rel="noreferrer" className="fla-teal">
                      {row.txHash.slice(0, 18)}… ↗
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}
