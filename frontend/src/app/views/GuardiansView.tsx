import { Flame, PauseCircle, Radio, ShieldCheck } from "lucide-react";
import { formatCountdown, formatHHMM } from "../../lib/cardano";
import { cardanoscanAddress, cardanoscanPolicy, cardanoscanTx } from "../../missions/data";
import { PREPROD_DEPLOY, type AppChainState } from "../chainData";

interface GuardiansViewProps {
  chain: AppChainState;
}

export function GuardiansView({ chain }: GuardiansViewProps) {
  const pauseRemaining = chain.emergencyPauseUntil - Date.now();

  return (
    <div className="fla-view">
      <div className="fla-view-head">
        <div>
          <span className="fla-kicker">Emergency Interrupts, Breaker &amp; Canary</span>
          <h1>Guardians &amp; Circuit Breakers</h1>
          <p>
            Every protected protocol listens to an expiry-bounded Guardian Settings window, the{" "}
            <code>Breaker(2)</code> ALIVE token, or a third-party Quantum Canary UTxO.
          </p>
        </div>
      </div>

      {/* Live trio: Emergency Settings, Breaker ALIVE, Quantum Canary */}
      <div className="fla-three-col">
        <article className="fla-card">
          <span className="fla-kicker">Emergency Settings · delay = 0 ms</span>
          <h3>Guardian Pause Window</h3>
          <div style={{ margin: "0.6rem 0" }}>
            {chain.emergencyPauseActive ? (
              <span className="fla-pill fla-pill-gold">
                <PauseCircle size={13} /> paused until {formatHHMM(chain.emergencyPauseUntil)} (
                {formatCountdown(pauseRemaining)})
              </span>
            ) : (
              <span className="fla-pill fla-pill-teal">
                <ShieldCheck size={13} /> Clear / Expired window
              </span>
            )}
          </div>
          <p className="fla-dim">
            Separate from the 24h Economic Settings instance so Guardians can freeze listeners with
            zero proposal delay, and the pause auto-expires (`max_pause = 3,600,000 ms`).
          </p>
          <div className="fla-links-compact fla-mono">
            <a href={cardanoscanPolicy(PREPROD_DEPLOY.emergencySettings.policyId)} target="_blank" rel="noreferrer">
              policy {PREPROD_DEPLOY.emergencySettings.policyId.slice(0, 12)}… ↗
            </a>
            <a href={cardanoscanTx(PREPROD_DEPLOY.emergencySettings.proposeTxHash)} target="_blank" rel="noreferrer">
              propose tx ↗
            </a>
            <a href={cardanoscanTx(PREPROD_DEPLOY.emergencySettings.applyTxHash)} target="_blank" rel="noreferrer">
              apply tx ↗
            </a>
          </div>
        </article>

        <article className="fla-card">
          <span className="fla-kicker">Breaker(2) · One-way Kill Switch</span>
          <h3>ALIVE Token State</h3>
          <div style={{ margin: "0.6rem 0" }}>
            {chain.breakerAlive ? (
              <span className="fla-pill fla-pill-teal">
                <ShieldCheck size={13} /> ALIVE locked at breaker
              </span>
            ) : (
              <span className="fla-pill fla-pill-alarm">
                <Flame size={13} /> ALIVE BURNED (0 UTxOs)
              </span>
            )}
          </div>
          <p className="fla-dim">
            Armed by minting <code>+1 ALIVE</code> into the breaker script. Anyone presenting two distinct
            inputs with colliding 2-byte prefixes burns <code>-1 ALIVE</code>—making every Move fail.
          </p>
          <div className="fla-links-compact fla-mono">
            <a href={cardanoscanAddress(PREPROD_DEPLOY.breaker.address)} target="_blank" rel="noreferrer">
              breaker script ↗
            </a>
            <a href={cardanoscanTx(PREPROD_DEPLOY.breaker.armTxHash)} target="_blank" rel="noreferrer">
              arm (+1 ALIVE) ↗
            </a>
            <a href={cardanoscanTx(PREPROD_DEPLOY.breaker.breakTxHash)} target="_blank" rel="noreferrer">
              break (-1 ALIVE) ↗
            </a>
          </div>
        </article>

        <article className="fla-card">
          <span className="fla-kicker">External Preprod Dependency</span>
          <h3>Quantum Canary</h3>
          <div style={{ margin: "0.6rem 0" }}>
            {chain.canary.alive ? (
              <span className="fla-pill fla-pill-teal">
                <Radio size={13} /> Alive (ref UTxO #0)
              </span>
            ) : (
              <span className="fla-pill fla-pill-alarm">Spent / Broken</span>
            )}
          </div>
          <p className="fla-dim">
            External Cardano cryptography canary UTxO (cardanobikes). Included as a mandatory reference
            input in every Rover movement transaction.
          </p>
          <div className="fla-links-compact fla-mono">
            <a href={cardanoscanPolicy(PREPROD_DEPLOY.rover.canaryPolicyId)} target="_blank" rel="noreferrer">
              policy {PREPROD_DEPLOY.rover.canaryPolicyId.slice(0, 12)}… ↗
            </a>
            <a
              href={cardanoscanTx(chain.canary.txHash || PREPROD_DEPLOY.rover.canaryTxHash)}
              target="_blank"
              rel="noreferrer"
            >
              canary tx ↗
            </a>
          </div>
        </article>
      </div>

      {/* Which protocols freeze */}
      <article className="fla-card">
        <span className="fla-kicker">Downstream Listeners · Protected Protocols</span>
        <h2>What Freezes When an Alarm Fires</h2>
        <div className="fla-table-wrap">
          <table className="fla-table">
            <thead>
              <tr>
                <th>Protocol / Validator</th>
                <th>Contract Mechanism</th>
                <th>Alarm Inputs Checked</th>
                <th>Preprod State</th>
                <th>Proof</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>
                  <strong>Mars Rover v1</strong>
                </td>
                <td className="fla-mono">rover.ak</td>
                <td>Emergency Settings + Breaker ALIVE + Quantum Canary</td>
                <td>
                  <span className={`fla-pill ${chain.breakerAlive ? "fla-pill-teal" : "fla-pill-alarm"}`}>
                    {chain.breakerAlive ? "operational" : "frozen (ALIVE burned)"}
                  </span>
                </td>
                <td className="fla-mono">
                  <a href={cardanoscanTx(PREPROD_DEPLOY.breaker.breakTxHash)} target="_blank" rel="noreferrer">
                    break tx ↗
                  </a>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>cardano-init GiftCard</strong> (unmodified)
                </td>
                <td className="fla-mono">giftcard.ak</td>
                <td>Guardian Settings (`pause_protocol` propose + apply delay 0)</td>
                <td>
                  <span className="fla-pill fla-pill-teal">paused → blocked → unpaused → redeemed</span>
                </td>
                <td className="fla-mono">
                  <a href={cardanoscanTx(PREPROD_DEPLOY.giftCardProgram.pauseTxHash)} target="_blank" rel="noreferrer">
                    pause ↗
                  </a>{" "}
                  ·{" "}
                  <a href={cardanoscanTx(PREPROD_DEPLOY.giftCardProgram.redeemTxHash)} target="_blank" rel="noreferrer">
                    redeem ↗
                  </a>
                </td>
              </tr>
              <tr>
                <td>
                  <strong>First Light Vault Fee</strong>
                </td>
                <td className="fla-mono">Economic Settings</td>
                <td>`apply_delay = 24 h` prevents instant fee hikes during live payout</td>
                <td>
                  <span className="fla-pill fla-pill-gold">2.5% fee · 24h timelock</span>
                </td>
                <td className="fla-mono">
                  <a href={cardanoscanTx(PREPROD_DEPLOY.economicSettings.txHash)} target="_blank" rel="noreferrer">
                    settings tx ↗
                  </a>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </article>
    </div>
  );
}
