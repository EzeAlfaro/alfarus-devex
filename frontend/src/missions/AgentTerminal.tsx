/// <reference types="vite/client" />
import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { ASTEROID_PREPROD, cardanoscanTx } from "./data";
import { SKY_FRAMES } from "./skyData";

interface AgentTerminalProps {
  onScanFrame: (count: number) => void;
  onVerified: (verified: boolean) => void;
}

interface TerminalLine {
  id: string;
  tag: string;
  tone: "dim" | "gold" | "teal" | "alarm" | "parchment";
  text: string;
  txHash?: string;
  scanCount?: number;
  verified?: boolean;
}

const configuredGateway = (import.meta.env.VITE_X402_GATEWAY_URL as string | undefined)?.trim() ?? "";

export function AgentTerminal({ onScanFrame, onVerified }: AgentTerminalProps) {
  const [gatewayMode, setGatewayMode] = useState<"checking" | "live" | "replay">(
    configuredGateway ? "checking" : "replay",
  );
  const [liveBriefSummary, setLiveBriefSummary] = useState<string | null>(null);
  const [live402Summary, setLive402Summary] = useState<string | null>(null);
  const [playing, setPlaying] = useState(true);
  const [step, setStep] = useState(1);
  const logRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!configuredGateway) {
      setGatewayMode("replay");
      return;
    }
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    (async () => {
      try {
        const res = await fetch(`${configuredGateway.replace(/\/+$/, "")}/missions/asteroid-demo/brief`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const hash = res.headers.get("x-brief-blake2b-256") ?? ASTEROID_PREPROD.expectedBriefHash;
        setLiveBriefSummary(`HTTP 200 from ${configuredGateway} · x-brief-blake2b-256 ${hash.slice(0, 16)}…`);

        const dataChallenge = await fetch(`${configuredGateway.replace(/\/+$/, "")}/missions/asteroid-demo/data`, {
          signal: controller.signal,
        });
        if (dataChallenge.status === 402) {
          setLive402Summary(`HTTP 402 challenge received live from ${configuredGateway}`);
        }
        setGatewayMode("live");
      } catch {
        setGatewayMode("replay");
      } finally {
        window.clearTimeout(timer);
      }
    })();
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
  }, []);

  const lines: TerminalLine[] = useMemo(() => {
    const out: TerminalLine[] = [
      {
        id: "cmd",
        tag: "$",
        tone: "gold",
        text: "just -f x402/Justfile agent  # asteroid-demo on Cardano Preprod",
        scanCount: 0,
      },
      {
        id: "wallet",
        tag: "agent",
        tone: "dim",
        text: ASTEROID_PREPROD.x402.agentAddress,
        scanCount: 0,
      },
      {
        id: "brief",
        tag: "200",
        tone: "teal",
        text:
          liveBriefSummary ??
          "GET /missions/asteroid-demo/brief (free) -> blake2b_256 835d29fc8c037e8c… matches shard datum",
        scanCount: 0,
      },
      {
        id: "d402",
        tag: "402",
        tone: "alarm",
        text:
          live402Summary ??
          `GET /data -> Payment Required: 1 ADA (1,000,000 lovelace; bumped from 0.5 ADA for Cardano 0.97 ADA min-UTxO) -> ${ASTEROID_PREPROD.x402.payTo.slice(0, 18)}…`,
        scanCount: 0,
      },
      {
        id: "dpaid",
        tag: "data",
        tone: "teal",
        text: `12 frames unlocked (paid 1 ADA, tx ${ASTEROID_PREPROD.x402.dataTxHash.slice(0, 18)}…)`,
        txHash: ASTEROID_PREPROD.x402.dataTxHash,
        scanCount: 0,
      },
    ];

    SKY_FRAMES.forEach((frame, idx) => {
      out.push({
        id: `scan-${frame.frameId}`,
        tag: `f${String(idx + 1).padStart(2, "0")}`,
        tone: frame.detection ? "gold" : "dim",
        text: frame.detection
          ? `${frame.archive} ${frame.frameId} -> HIT 2026-FL4 (${frame.detection.ra.toFixed(4)}°, +${frame.detection.dec.toFixed(4)}°, Δ ${frame.detection.residualArcsec.toFixed(2)}")`
          : `${frame.archive} ${frame.frameId} -> 6 field stars, no source on predicted track`,
        scanCount: idx + 1,
      });
    });

    out.push(
      {
        id: "search",
        tag: "search",
        tone: "parchment",
        text: "8 candidate detections isolated across PanSTARRS-DR2, ZTF-DR21, DECam-LS10",
        scanCount: 12,
      },
      {
        id: "v402",
        tag: "402",
        tone: "alarm",
        text: "POST /verify -> Payment Required: 1 ADA (1,000,000 lovelace)",
        scanCount: 12,
      },
      {
        id: "vpaid",
        tag: "verify",
        tone: "teal",
        text: `valid: detection matches the predicted track (paid 1 ADA, tx ${ASTEROID_PREPROD.x402.verifyTxHash.slice(0, 18)}…)`,
        txHash: ASTEROID_PREPROD.x402.verifyTxHash,
        scanCount: 12,
        verified: true,
      },
      {
        id: "seal",
        tag: "seal",
        tone: "gold",
        text: `report ${ASTEROID_PREPROD.x402.report}`,
        scanCount: 12,
        verified: true,
      },
      {
        id: "commit",
        tag: "commit",
        tone: "parchment",
        text: `commitment ${ASTEROID_PREPROD.x402.commitment}  (salt held locally until reveal)`,
        scanCount: 12,
        verified: true,
      },
    );
    return out;
  }, [liveBriefSummary, live402Summary]);

  useEffect(() => {
    if (!playing) return;
    if (step >= lines.length) {
      const resetDelay = window.setTimeout(() => {
        setStep(1);
      }, 4200);
      return () => window.clearTimeout(resetDelay);
    }
    const current = lines[step];
    const delayMs = current?.id.startsWith("scan-") ? 260 : current?.tag === "402" ? 750 : 620;
    const id = window.setTimeout(() => {
      setStep((s) => Math.min(s + 1, lines.length));
    }, delayMs);
    return () => window.clearTimeout(id);
  }, [playing, step, lines]);

  const visibleLines = useMemo(() => lines.slice(0, step), [lines, step]);

  useEffect(() => {
    const last = lines[step - 1];
    if (last?.scanCount !== undefined) onScanFrame(last.scanCount);
    onVerified(Boolean(last?.verified));
  }, [step, lines, onScanFrame, onVerified]);

  useEffect(() => {
    if (logRef.current) {
      logRef.current.scrollTop = logRef.current.scrollHeight;
    }
  }, [step]);

  return (
    <div className="flm-card flm-term-panel">
      <div className="flm-panel-head">
        <div>
          <span className="flm-kicker">Agent via x402</span>
          <h4>Pay-per-frame Autonomous Hunter</h4>
        </div>
        <div className="flm-term-controls">
          <span className={`flm-pill ${gatewayMode === "live" ? "flm-pill-teal" : "flm-pill-gold"}`}>
            {gatewayMode === "live"
              ? "live gateway"
              : gatewayMode === "checking"
                ? "checking gateway"
                : "replay of a real preprod run"}
          </span>
          <button
            type="button"
            className="flm-icon-btn"
            onClick={() => setPlaying((p) => !p)}
            aria-label={playing ? "Pause terminal playback" : "Resume terminal playback"}
            title={playing ? "Pause" : "Play"}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
          </button>
          <button
            type="button"
            className="flm-icon-btn"
            onClick={() => {
              setStep(1);
              setPlaying(true);
            }}
            aria-label="Replay agent terminal"
            title="Replay"
          >
            <RotateCcw size={14} />
          </button>
        </div>
      </div>

      <div className="flm-terminal" ref={logRef} aria-live="polite">
        {visibleLines.map((line) => (
          <div key={line.id} className={`flm-term-line tone-${line.tone}`}>
            <span className="flm-term-tag">{line.tag}</span>
            <span className="flm-term-text">
              {line.text}
              {line.txHash && (
                <>
                  {" "}
                  <a
                    href={cardanoscanTx(line.txHash)}
                    target="_blank"
                    rel="noreferrer"
                    className="flm-tx-inline"
                  >
                    [cardanoscan ↗]
                  </a>
                </>
              )}
            </span>
          </div>
        ))}
      </div>

      <div className="flm-term-foot flm-mono">
        <span>
          Source: <code>docs/x402-agent-run.txt</code>
        </span>
        <div className="flm-term-links">
          <a href={cardanoscanTx(ASTEROID_PREPROD.x402.dataTxHash)} target="_blank" rel="noreferrer">
            data tx ↗
          </a>
          <a href={cardanoscanTx(ASTEROID_PREPROD.x402.verifyTxHash)} target="_blank" rel="noreferrer">
            verify tx ↗
          </a>
        </div>
      </div>
    </div>
  );
}
