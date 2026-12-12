/// <reference types="vite/client" />
import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { LIVE_MISSIONS, type LiveMissionId, cardanoscanTx } from "./data";
import { SKY_FRAMES } from "./skyData";

interface AgentTerminalProps {
  missionId: LiveMissionId;
  onSelectMission: (id: LiveMissionId) => void;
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

export function AgentTerminal({
  missionId,
  onSelectMission,
  onScanFrame,
  onVerified,
}: AgentTerminalProps) {
  const [gatewayMode, setGatewayMode] = useState<"checking" | "live" | "replay">(
    configuredGateway ? "checking" : "replay",
  );
  const [liveBriefSummary, setLiveBriefSummary] = useState<string | null>(null);
  const [live402Summary, setLive402Summary] = useState<string | null>(null);
  const [playing, setPlaying] = useState(true);
  const [step, setStep] = useState(1);
  const logRef = useRef<HTMLDivElement | null>(null);

  const mission = LIVE_MISSIONS[missionId];

  useEffect(() => {
    setStep(1);
    setPlaying(true);
    setLiveBriefSummary(null);
    setLive402Summary(null);
    if (!configuredGateway) {
      setGatewayMode("replay");
      return;
    }
    setGatewayMode("checking");
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 3500);
    (async () => {
      try {
        const base = `${configuredGateway.replace(/\/+$/, "")}/missions/${missionId}`;
        const res = await fetch(`${base}/brief`, { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const hash = res.headers.get("x-brief-blake2b-256") ?? mission.expectedBriefHash;
        setLiveBriefSummary(`HTTP 200 from ${configuredGateway} · x-brief-blake2b-256 ${hash.slice(0, 16)}…`);

        const dataChallenge = await fetch(`${base}/data`, { signal: controller.signal });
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
  }, [missionId, mission.expectedBriefHash]);

  const lines: TerminalLine[] = useMemo(() => {
    const out: TerminalLine[] = [
      {
        id: `${missionId}-cmd`,
        tag: "$",
        tone: "gold",
        text: `just -f x402/Justfile agent ${missionId}  # Cardano Preprod`,
        scanCount: 0,
      },
      {
        id: `${missionId}-wallet`,
        tag: "agent",
        tone: "dim",
        text: mission.x402.agentAddress,
        scanCount: 0,
      },
      {
        id: `${missionId}-brief`,
        tag: "200",
        tone: "teal",
        text:
          liveBriefSummary ??
          `GET /missions/${missionId}/brief (free) -> ${mission.brief.title} (blake2b_256 ${mission.expectedBriefHash.slice(0, 16)}…)`,
        scanCount: 0,
      },
      {
        id: `${missionId}-d402`,
        tag: "402",
        tone: "alarm",
        text:
          live402Summary ??
          `GET /data -> Payment Required: 1 ADA (1,000,000 lovelace) -> ${mission.x402.payTo.slice(0, 18)}…`,
        scanCount: 0,
      },
      {
        id: `${missionId}-dpaid`,
        tag: "data",
        tone: "teal",
        text: `${mission.x402.dataSummary} (paid 1 ADA, tx ${mission.x402.dataTxHash.slice(0, 18)}…)`,
        txHash: mission.x402.dataTxHash,
        scanCount: 0,
      },
    ];

    if (missionId === "asteroid-demo") {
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
    } else {
      out.push({
        id: `${missionId}-search`,
        tag: "search",
        tone: "gold",
        text: mission.x402.searchSummary,
        scanCount: 12,
      });
    }

    out.push(
      {
        id: `${missionId}-v402`,
        tag: "402",
        tone: "alarm",
        text: `POST /missions/${missionId}/verify -> Payment Required: 1 ADA (1,000,000 lovelace)`,
        scanCount: 12,
      },
      {
        id: `${missionId}-vpaid`,
        tag: "verify",
        tone: "teal",
        text: `${mission.x402.verifySummary} (paid 1 ADA, tx ${mission.x402.verifyTxHash.slice(0, 18)}…)`,
        txHash: mission.x402.verifyTxHash,
        scanCount: 12,
        verified: true,
      },
      {
        id: `${missionId}-seal`,
        tag: "seal",
        tone: "gold",
        text: `report ${mission.x402.report}`,
        scanCount: 12,
        verified: true,
      },
      {
        id: `${missionId}-commit`,
        tag: "commit",
        tone: "parchment",
        text: `commitment ${mission.x402.commitment}  (salt held locally until reveal)`,
        scanCount: 12,
        verified: true,
      },
    );
    return out;
  }, [missionId, mission, liveBriefSummary, live402Summary]);

  useEffect(() => {
    if (!playing) return;
    if (step >= lines.length) {
      const resetDelay = window.setTimeout(() => {
        setStep(1);
      }, 4200);
      return () => window.clearTimeout(resetDelay);
    }
    const current = lines[step];
    const delayMs = current?.id.startsWith("scan-") ? 240 : current?.tag === "402" ? 750 : 620;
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
          <h4>Autonomous agent, paid per call (x402)</h4>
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

      {/* Mission selector synced with MissionsSection */}
      <div className="flm-term-selector" role="tablist" aria-label="Select x402 mission run">
        {(Object.keys(LIVE_MISSIONS) as LiveMissionId[]).map((id) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={id === missionId}
            onClick={() => onSelectMission(id)}
            className={`flm-filter-btn ${id === missionId ? "is-active" : ""}`}
          >
            {id}
          </button>
        ))}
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
          Source: <code>{mission.x402.sourceDoc}</code>
        </span>
        <div className="flm-term-links">
          <a href={cardanoscanTx(mission.x402.dataTxHash)} target="_blank" rel="noreferrer">
            data tx ↗
          </a>
          <a href={cardanoscanTx(mission.x402.verifyTxHash)} target="_blank" rel="noreferrer">
            verify tx ↗
          </a>
        </div>
      </div>
    </div>
  );
}
