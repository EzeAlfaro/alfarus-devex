import { useMemo } from "react";
import { blake2b } from "@noble/hashes/blake2b";
import { bytesToHex, hexToBytes } from "@noble/hashes/utils";
import { Flame, Lock, ShieldAlert, ArrowRight } from "lucide-react";
import { LIVE_MISSIONS, cardanoscanTx } from "./data";

const BREAKER_BURN_TX = "dab4abf50d3dece852122249b91d14a5d711157e87f07490e37532541c42faab";
const ROVER_MOVE_OK_TX = "1b448c3dfd18959d9ca9e06fe803d4b6ad542cbeaf54c596a1e346a5f0c19fa3";

function decodeAscii(hex: string): string {
  const bytes = hexToBytes(hex);
  return new TextDecoder().decode(bytes);
}

export function CryptoBreakVisual() {
  const record = LIVE_MISSIONS["crypto-break"];

  const pair = useMemo(() => {
    const firstHex = "66697273742d6c696768742d32383337";
    const secondHex = "66697273742d6c696768742d34363430";
    const d1 = bytesToHex(blake2b(hexToBytes(firstHex), { dkLen: 32 }));
    const d2 = bytesToHex(blake2b(hexToBytes(secondHex), { dkLen: 32 }));
    return {
      firstAscii: decodeAscii(firstHex),
      secondAscii: decodeAscii(secondHex),
      firstHex,
      secondHex,
      d1Prefix: d1.slice(0, 6),
      d1Rest: d1.slice(6),
      d2Prefix: d2.slice(0, 6),
      d2Rest: d2.slice(6),
    };
  }, []);

  return (
    <div className="flm-card flm-crypto-panel">
      <div className="flm-panel-head">
        <div>
          <span className="flm-kicker">Prefix Collision · Verified in browser</span>
          <h4>Two Inputs, Shared First 3 Bytes</h4>
        </div>
        <span className="flm-pill flm-pill-alarm">
          prefix = 0x{pair.d1Prefix}
        </span>
      </div>

      {/* Colliding digests */}
      <div className="flm-collision-box">
        <div className="flm-digest-row">
          <div className="flm-digest-meta">
            <span className="flm-mono flm-gold-text">Input A: "{pair.firstAscii}"</span>
            <span className="flm-mono flm-muted-text">0x{pair.firstHex}</span>
          </div>
          <code className="flm-digest-hex">
            <mark className="flm-prefix-match">{pair.d1Prefix}</mark>
            <span className="flm-digest-rest">{pair.d1Rest}</span>
          </code>
        </div>

        <div className="flm-digest-row">
          <div className="flm-digest-meta">
            <span className="flm-mono flm-gold-text">Input B: "{pair.secondAscii}"</span>
            <span className="flm-mono flm-muted-text">0x{pair.secondHex}</span>
          </div>
          <code className="flm-digest-hex">
            <mark className="flm-prefix-match">{pair.d2Prefix}</mark>
            <span className="flm-digest-rest">{pair.d2Rest}</span>
          </code>
        </div>
      </div>

      {/* Chain of consequences */}
      <div className="flm-conseq-wrap" aria-label="Chain of consequences">
        <span className="flm-kicker" style={{ marginBottom: "0.45rem" }}>
          Why a hash break freezes protocols &amp; pays its finder
        </span>
        <div className="flm-conseq-chain">
          <a
            href={cardanoscanTx(record.x402.verifyTxHash)}
            target="_blank"
            rel="noreferrer"
            className="flm-conseq-step"
          >
            <ShieldAlert size={14} className="flm-gold-text" />
            <span>
              <strong>same kind of proof</strong>
              <small className="flm-mono">x402 verified ({record.x402.verifyTxHash.slice(0, 8)}…)</small>
            </span>
          </a>

          <ArrowRight size={14} className="flm-conseq-arrow" aria-hidden="true" />

          <a
            href={cardanoscanTx(BREAKER_BURN_TX)}
            target="_blank"
            rel="noreferrer"
            className="flm-conseq-step is-alarm"
          >
            <Flame size={14} />
            <span>
              <strong>breaker burns ALIVE</strong>
              <small className="flm-mono">{BREAKER_BURN_TX.slice(0, 12)}… ↗</small>
            </span>
          </a>

          <ArrowRight size={14} className="flm-conseq-arrow" aria-hidden="true" />

          <a
            href={cardanoscanTx(ROVER_MOVE_OK_TX)}
            target="_blank"
            rel="noreferrer"
            className="flm-conseq-step is-locked"
          >
            <Lock size={14} />
            <span>
              <strong>rover frozen (move rejected)</strong>
              <small className="flm-mono">ALIVE missing → listener halts</small>
            </span>
          </a>
        </div>

        <p className="flm-conseq-note">
          Preprod <code>ALIVE</code> was burned earlier with a 2-byte collision (<code>first-light-breaker-…</code>);{" "}
          the breaker accepts this proof too (on-chain test{" "}
          <code>x402_mission_proof_is_a_breaker_proof</code>), while{" "}
          <a href={cardanoscanTx(record.claim1TxHash)} target="_blank" rel="noreferrer" className="flm-teal-text">
            claim tx {record.claim1TxHash.slice(0, 12)}… ↗
          </a>{" "}
          pays the hunter on-chain from the mission shard.
        </p>
      </div>
    </div>
  );
}
