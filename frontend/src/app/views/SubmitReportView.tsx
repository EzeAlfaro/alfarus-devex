import { useEffect, useMemo, useState } from "react";
import { Check, Copy, Download, KeyRound, ShieldCheck } from "lucide-react";
import { computeCommitmentHex, formatCountdown, randomSaltHex } from "../../lib/cardano";
import { PREPROD_DEPLOY, type AppChainState } from "../chainData";
import type { AppRole } from "../cip30";
import { addLocalReport, type LocalReportEntry } from "../localReports";

interface SubmitReportViewProps {
  chain: AppChainState;
  initialProgramId: string;
  role: AppRole;
  onSubmitted: () => void;
}

const DEFAULT_REPORT =
  "CRITICAL (Rover v1): example finding text kept strictly in your browser until you run reveal.";

export function SubmitReportView({ chain, initialProgramId, role, onSubmitted }: SubmitReportViewProps) {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [programId, setProgramId] = useState(initialProgramId);
  const [title, setTitle] = useState("Browser-sealed finding draft");
  const [reportText, setReportText] = useState(DEFAULT_REPORT);
  const [saltHex, setSaltHex] = useState(() => randomSaltHex(32));
  const [copiedCli, setCopiedCli] = useState(false);
  const [downloadedBackup, setDownloadedBackup] = useState(false);
  const [savedEntry, setSavedEntry] = useState<LocalReportEntry | null>(null);

  useEffect(() => {
    setProgramId(initialProgramId);
  }, [initialProgramId]);

  const selectedProgram = chain.programs.find((p) => p.id === programId) ?? chain.programs[0]!;

  const hashes = useMemo(() => {
    try {
      const res = computeCommitmentHex(reportText, saltHex);
      return {
        ok: true as const,
        error: "",
        reportDigestHex: res.reportDigest,
        commitmentHex: res.commitment,
      };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : "Invalid salt or report",
        reportDigestHex: "",
        commitmentHex: "",
      };
    }
  }, [reportText, saltHex]);

  const revealDeadlineMs = useMemo(() => {
    const base = savedEntry?.revealDeadlineMs ?? Date.now() + 24 * 60 * 60 * 1000;
    return base;
  }, [savedEntry]);

  const cliCommitCmd = useMemo(() => {
    if (selectedProgram.kind === "bounty") {
      const file = `first-light-seal-${hashes.commitmentHex ? hashes.commitmentHex.slice(0, 12) : "<id>"}.json`;
      return [
        "# 1. Download the seal backup below and move it into off-chain/",
        "# 2. Seal it on-chain with your wallet (MNEMONIC in off-chain/.env):",
        `cd off-chain && npx tsx src/hunter-agent.ts commit --backup ${file}`,
        "# Add --stage to only compute and save it locally, without a transaction.",
      ].join("\n");
    }
    return [
      `# Mission '${selectedProgram.id}' (x402 verified -> First Light seal):`,
      `just -f x402/Justfile agent ${selectedProgram.id}`,
      `# Commitment to seal on-chain: ${hashes.commitmentHex || "<commitment>"}`,
    ].join("\n");
  }, [selectedProgram, hashes.commitmentHex]);

  const handleDownloadBackup = () => {
    if (!hashes.ok) return;
    const payload = {
      schema: "first-light/hunter-seal-backup/v1",
      warning: "KEEP THIS FILE SAFE. Without the exact reportText and saltHex you cannot reveal on-chain.",
      programId: selectedProgram.id,
      programIdHex: selectedProgram.kind === "bounty" ? PREPROD_DEPLOY.roverProgram.programId : undefined,
      programTitle: selectedProgram.title,
      title,
      reportText,
      saltHex,
      reportDigestHex: hashes.reportDigestHex,
      commitmentHex: hashes.commitmentHex,
      revealDeadlineIso: new Date(revealDeadlineMs).toISOString(),
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `first-light-seal-${hashes.commitmentHex.slice(0, 12)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    setDownloadedBackup(true);
  };

  const handleCopyCli = async () => {
    try {
      await navigator.clipboard.writeText(cliCommitCmd);
      setCopiedCli(true);
      window.setTimeout(() => setCopiedCli(false), 1800);
    } catch {
      // Clipboard blocked in non-HTTPS contexts; text remains selectable in UI.
    }
  };

  const handleSaveToLocal = () => {
    if (!hashes.ok) return;
    const now = Date.now();
    const entry: LocalReportEntry = {
      id: `local-${now}`,
      programId: selectedProgram.id,
      programTitle: selectedProgram.title,
      title: title.trim() || "Untitled finding",
      reportText,
      saltHex,
      reportDigestHex: hashes.reportDigestHex,
      commitmentHex: hashes.commitmentHex,
      status: "Sealed",
      createdAtMs: now,
      revealDeadlineMs: now + 24 * 60 * 60 * 1000,
      responseDeadlineMs: now + 48 * 60 * 60 * 1000,
      cliCommitCmd,
      submittedByRole: role,
    };
    addLocalReport(entry);
    setSavedEntry(entry);
    setStep(4);
  };

  return (
    <div className="fla-view">
      <div className="fla-view-head">
        <div>
          <span className="fla-kicker">Hunter Wizard · 4 Steps · Zero Plaintext Leak</span>
          <h1>Submit &amp; Seal Report</h1>
          <p>
            Write your finding locally, blind it with a random 32-byte salt, back up the secret preimage,
            and seal only the commitment hash on-chain.
          </p>
        </div>
      </div>

      {/* Stepper bar */}
      <div className="fla-stepper" role="tablist" aria-label="Submission steps">
        {[
          { n: 1 as const, label: "1. Write report" },
          { n: 2 as const, label: "2. Salt & commitment" },
          { n: 3 as const, label: "3. Commit command" },
          { n: 4 as const, label: "4. Reveal deadline" },
        ].map((s) => (
          <button
            key={s.n}
            type="button"
            role="tab"
            aria-selected={step === s.n}
            className={`fla-step-pill ${step === s.n ? "is-active" : step > s.n ? "is-done" : ""}`}
            onClick={() => setStep(s.n)}
          >
            {s.label}
          </button>
        ))}
      </div>

      {/* Step 1: Write report */}
      {step === 1 && (
        <article className="fla-card fla-wizard-card">
          <span className="fla-kicker">Step 1 of 4 · Stays strictly in your browser</span>
          <h2>Choose target program &amp; write the report</h2>

          <div className="fla-form-grid">
            <label className="fla-field">
              <span>Target Program</span>
              <select value={programId} onChange={(e) => setProgramId(e.target.value)} className="fla-input">
                {chain.programs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} ({p.status})
                  </option>
                ))}
              </select>
            </label>

            <label className="fla-field">
              <span>Short Title (local label only)</span>
              <input
                type="text"
                className="fla-input"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Auth bypass in validator X"
              />
            </label>
          </div>

          <label className="fla-field" style={{ marginTop: "1rem" }}>
            <span>Report Body (UTF-8 — never sent in Step 1 or Commit tx)</span>
            <textarea
              className="fla-textarea"
              rows={5}
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
            />
          </label>

          <div className="fla-wizard-actions">
            <button
              type="button"
              className="fla-btn fla-btn-gold"
              disabled={!reportText.trim()}
              onClick={() => setStep(2)}
            >
              Compute commitment →
            </button>
          </div>
        </article>
      )}

      {/* Step 2: Salt & commitment */}
      {step === 2 && (
        <article className="fla-card fla-wizard-card">
          <span className="fla-kicker">Step 2 of 4 · blake2b_256(blake2b_256(report) ‖ salt)</span>
          <h2>Blind your finding &amp; download the secret backup</h2>

          <div className="fla-salt-row">
            <label className="fla-field" style={{ flex: 1 }}>
              <span>32-byte Secret Salt (hex)</span>
              <input
                type="text"
                className="fla-input fla-mono"
                value={saltHex}
                onChange={(e) => setSaltHex(e.target.value)}
              />
            </label>
            <button
              type="button"
              className="fla-btn fla-btn-ghost"
              style={{ alignSelf: "end" }}
              onClick={() => setSaltHex(randomSaltHex(32))}
            >
              <KeyRound size={15} /> New random salt
            </button>
          </div>

          {hashes.ok ? (
            <div className="fla-hash-stack">
              <div>
                <span>report_digest = blake2b_256(report_utf8)</span>
                <code>{hashes.reportDigestHex}</code>
              </div>
              <div>
                <span>commitment = blake2b_256(report_digest ‖ salt) — goes on-chain</span>
                <code className="fla-teal">{hashes.commitmentHex}</code>
              </div>
            </div>
          ) : (
            <p className="fla-alarm">{hashes.error}</p>
          )}

          <div className="fla-warning-box">
            <strong>Save this backup before sealing:</strong> without the exact report text and salt,
            nobody—including the committee or contract—can reveal your finding on-chain, and your{" "}
            {selectedProgram.depositAda} ADA deposit stays locked until the reveal window closes.
            <div style={{ marginTop: "0.7rem" }}>
              <button
                type="button"
                className="fla-btn fla-btn-gold"
                disabled={!hashes.ok}
                onClick={handleDownloadBackup}
              >
                <Download size={15} />{" "}
                {downloadedBackup ? "Backup downloaded ✓" : "Download report + salt (.json)"}
              </button>
            </div>
          </div>

          <div className="fla-wizard-actions">
            <button type="button" className="fla-btn fla-btn-ghost" onClick={() => setStep(1)}>
              ← Edit report
            </button>
            <button type="button" className="fla-btn fla-btn-gold" disabled={!hashes.ok} onClick={() => setStep(3)}>
              Continue to Commit →
            </button>
          </div>
        </article>
      )}

      {/* Step 3: Submit commit */}
      {step === 3 && (
        <article className="fla-card fla-wizard-card">
          <span className="fla-kicker">Step 3 of 4 · Seal commitment on Preprod</span>
          <h2>Submit commit transaction ({selectedProgram.depositAda} ADA refundable deposit)</h2>

          <p className="fla-dim">
            <strong>Phase A (CLI):</strong> run the exact off-chain command below to lock only the
            commitment hash on Cardano Preprod. (Phase B adds direct CIP-30 Lace signing.)
          </p>

          <div className="fla-code-box">
            <pre>{cliCommitCmd}</pre>
            <button type="button" className="fla-icon-btn" onClick={() => void handleCopyCli()} title="Copy command">
              {copiedCli ? <Check size={14} /> : <Copy size={14} />}
            </button>
          </div>

          <div className="fla-wizard-actions">
            <button type="button" className="fla-btn fla-btn-ghost" onClick={() => setStep(2)}>
              ← Back to backup
            </button>
            <button type="button" className="fla-btn fla-btn-gold" onClick={handleSaveToLocal}>
              <ShieldCheck size={15} /> Save sealed report in browser &amp; set deadline →
            </button>
          </div>
        </article>
      )}

      {/* Step 4: Reveal reminder */}
      {step === 4 && (
        <article className="fla-card fla-wizard-card">
          <span className="fla-kicker">Step 4 of 4 · Reveal Schedule</span>
          <h2>Commitment sealed in local tracker</h2>
          <p>
            Reveal before <strong>{new Date(revealDeadlineMs).toLocaleString()}</strong> (remaining:{" "}
            <code className="fla-gold">{formatCountdown(revealDeadlineMs - Date.now())}</code>) so the
            committee can verify your digest in their response window—or claim Tier 0 on-chain if they stay
            silent.
          </p>

          <div className="fla-hash-stack">
            <div>
              <span>Tracked Commitment</span>
              <code className="fla-teal">{savedEntry?.commitmentHex ?? hashes.commitmentHex}</code>
            </div>
          </div>

          <div className="fla-wizard-actions">
            <button type="button" className="fla-btn fla-btn-ghost" onClick={() => setStep(1)}>
              Seal another finding
            </button>
            <button type="button" className="fla-btn fla-btn-gold" onClick={onSubmitted}>
              Go to My reports →
            </button>
          </div>
        </article>
      )}
    </div>
  );
}
