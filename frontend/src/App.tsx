import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  ExternalLink,
  Eye,
  Lock,
  PauseOctagon,
  Radio,
  RefreshCw,
  Settings2,
  ShieldAlert,
  Sparkles,
  Terminal,
} from "lucide-react";

import {
  type BountyVault,
  cardanoscanAddressUrl,
  cardanoscanPolicyUrl,
  cardanoscanTxUrl,
  type ChainConfig,
  type CommitEntry,
  computeCommitmentHex,
  defaultChainConfig,
  fetchAddressUtxoCount,
  fetchPreprodTip,
  type PauseState,
  type PreprodTip,
  randomSaltHex,
  shortenHex,
  STAGED_COMMITS,
  STAGED_PAUSE_STATE,
  STAGED_VAULTS,
} from "./lib/cardano";

export function App() {
  const [config, setConfig] = useState<ChainConfig>(defaultChainConfig);
  const [showConfig, setShowConfig] = useState(false);

  const [tip, setTip] = useState<PreprodTip | null>(null);
  const [tipError, setTipError] = useState<string | null>(null);
  const [loadingTip, setLoadingTip] = useState(false);

  const [vaults, setVaults] = useState<BountyVault[]>(STAGED_VAULTS);
  const [commits] = useState<CommitEntry[]>(STAGED_COMMITS);
  const [pauseState, setPauseState] = useState<PauseState>(STAGED_PAUSE_STATE);

  // Interactive Galileo Commit-Reveal Lab state
  const [labReport, setLabReport] = useState(
    "CRITICAL: Unchecked datum reference allows duplicate bounty claim in vault withdrawal.",
  );
  const [labSalt, setLabSalt] = useState(() => randomSaltHex(32));

  const labCommitment = useMemo(() => {
    try {
      return { ok: true as const, hash: computeCommitmentHex(labReport, labSalt) };
    } catch (err) {
      return {
        ok: false as const,
        error: err instanceof Error ? err.message : "Invalid salt",
      };
    }
  }, [labReport, labSalt]);

  const refreshChain = useCallback(async () => {
    setLoadingTip(true);
    setTipError(null);
    try {
      const nextTip = await fetchPreprodTip(config);
      setTip(nextTip);

      if (config.vaultAddress.trim()) {
        const res = await fetchAddressUtxoCount(config, config.vaultAddress);
        setVaults([
          {
            id: "vault-live-01",
            protocol: "First Light Deployed Vault",
            scope: "Live Cardano Preprod Script UTxO",
            rewardAda: Number(res.totalLovelace / 1_000_000n),
            minSeverity: "Critical",
            commitDeadline: "Active on Preprod",
            revealWindowHours: 24,
            status: pauseState.paused ? "PAUSED" : "OPEN",
            scriptAddress: config.vaultAddress.trim(),
            utxoRef: `${res.count} UTxO(s) locked`,
            txHash: res.latestTxHash ?? "",
            isLiveOnChain: true,
          },
          ...STAGED_VAULTS.slice(1),
        ]);
      } else {
        setVaults(STAGED_VAULTS);
      }

      if (config.settingsAddress.trim() || config.settingsPolicy.trim()) {
        const settingsRes = config.settingsAddress.trim()
          ? await fetchAddressUtxoCount(config, config.settingsAddress)
          : { count: 0, totalLovelace: 0n, latestTxHash: null };
        setPauseState((prev) => ({
          ...prev,
          settingsAddress: config.settingsAddress.trim() || prev.settingsAddress,
          settingsPolicyId: config.settingsPolicy.trim() || prev.settingsPolicyId,
          settingsTxHash: settingsRes.latestTxHash,
          source: settingsRes.count > 0 ? "preprod-live" : "awaiting-deploy",
        }));
      }
    } catch (err) {
      setTipError(err instanceof Error ? err.message : "Failed to query Preprod");
    } finally {
      setLoadingTip(false);
    }
  }, [config, pauseState.paused]);

  useEffect(() => {
    void refreshChain();
  }, [refreshChain]);

  const totalAda = vaults.reduce((acc, v) => acc + v.rewardAda, 0);

  return (
    <div className="shell">
      {/* Top Bar */}
      <header
        style={{
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 16,
          marginBottom: 22,
        }}
      >
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
            <span className="badge badge-amber">
              <Radio size={12} /> CARDANO PREPROD
            </span>
            <span className="badge badge-sky">
              {config.provider === "blockfrost" ? "Blockfrost API" : "Koios Public API"}
            </span>
            {tip ? (
              <span className="badge badge-emerald">
                <Activity size={12} /> Block #{tip.blockNo.toLocaleString()} · Epoch{" "}
                {tip.epochNo}
              </span>
            ) : tipError ? (
              <span className="badge badge-rose">
                <AlertTriangle size={12} /> {tipError}
              </span>
            ) : null}
          </div>
          <h1 className="serif-title" style={{ margin: 0, fontSize: 42, lineHeight: 1.05 }}>
            First Light
          </h1>
          <p style={{ margin: "4px 0 0", color: "var(--text-muted)", fontSize: 14 }}>
            Commit-reveal bug bounty vaults on Cardano eUTxO, gated by{" "}
            <span className="mono" style={{ color: "#e2e8f0" }}>
              ContractsLibrary::Settings
            </span>{" "}
            emergency pause.
          </p>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            className="btn"
            onClick={() => setShowConfig((v) => !v)}
            title="Configure Preprod provider & contract addresses"
          >
            <Settings2 size={15} /> Provider &amp; Preprod Config
          </button>
          <button
            className="btn btn-primary"
            onClick={() => void refreshChain()}
            disabled={loadingTip}
          >
            <RefreshCw size={14} /> {loadingTip ? "Syncing..." : "Sync Preprod"}
          </button>
        </div>
      </header>

      {/* Provider & Preprod Address Config Drawer */}
      {showConfig && (
        <section className="panel" style={{ padding: 18, marginBottom: 18 }}>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 14,
            }}
          >
            <div>
              <label style={{ display: "block", fontSize: 12, color: "var(--text-muted)", marginBottom: 6 }}>
                Preprod Provider
              </label>
              <select
                className="input"
                value={config.provider}
                onChange={(e) =>
                  setConfig((c) => ({
                    ...c,
                    provider: e.target.value as "koios" | "blockfrost",
                  }))
                }
              >
                <option value="koios">Koios Preprod (Keyless / Optional Bearer)</option>
                <option value="blockfrost">Blockfrost Preprod (Project ID)</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: 12, color: "var(--text-muted)", marginBottom: 6 }}>
                {config.provider === "blockfrost"
                  ? "BLOCKFROST_API_KEY (preprod...)"
                  : "KOIOS_API_KEY (optional)"}
              </label>
              <input
                className="input mono"
                type="password"
                placeholder={
                  config.provider === "blockfrost" ? "preprodXXXX..." : "Leave blank for public Koios"
                }
                value={config.provider === "blockfrost" ? config.blockfrostKey : config.koiosKey}
                onChange={(e) =>
                  setConfig((c) =>
                    c.provider === "blockfrost"
                      ? { ...c, blockfrostKey: e.target.value }
                      : { ...c, koiosKey: e.target.value },
                  )
                }
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: 12, color: "var(--text-muted)", marginBottom: 6 }}>
                Vault Script Address (Preprod)
              </label>
              <input
                className="input mono"
                placeholder="addr_test1w..."
                value={config.vaultAddress}
                onChange={(e) => setConfig((c) => ({ ...c, vaultAddress: e.target.value }))}
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: 12, color: "var(--text-muted)", marginBottom: 6 }}>
                Settings Script Address (Preprod)
              </label>
              <input
                className="input mono"
                placeholder="addr_test1w..."
                value={config.settingsAddress}
                onChange={(e) => setConfig((c) => ({ ...c, settingsAddress: e.target.value }))}
              />
            </div>
          </div>
        </section>
      )}

      {/* Emergency Pause Banner (ContractsLibrary Settings) */}
      <section
        className="panel"
        style={{
          padding: "16px 20px",
          marginBottom: 18,
          borderColor: pauseState.paused
            ? "rgba(244, 63, 94, 0.45)"
            : "rgba(16, 185, 129, 0.3)",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 14,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 14 }}>
          <div
            style={{
              width: 40,
              height: 40,
              borderRadius: 10,
              display: "grid",
              placeItems: "center",
              background: pauseState.paused ? "var(--rose-soft)" : "var(--emerald-soft)",
              color: pauseState.paused ? "#fb7185" : "#34d399",
            }}
          >
            {pauseState.paused ? <PauseOctagon size={20} /> : <CheckCircle2 size={20} />}
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <strong style={{ fontSize: 14 }}>
                Protocol Gate:{" "}
                {pauseState.paused ? "EMERGENCY PAUSED (Reveals & Claims Locked)" : "ACTIVE"}
              </strong>
              <span className="badge badge-amber">
                pause_protocol = {String(pauseState.paused)}
              </span>
            </div>
            <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 3 }}>
              Controlled by <span className="mono">ContractsLibrary</span> Settings UTxO ·{" "}
              <span className="mono">applyDelay: {pauseState.applyDelayMs} ms</span> ·{" "}
              {pauseState.source === "preprod-live" ? (
                <span style={{ color: "#34d399" }}>Live Preprod UTxO</span>
              ) : (
                <span>Awaiting on-chain Settings deploy (`just -f off-chain/Justfile settings-init`)</span>
              )}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 12.5 }}>
          {pauseState.settingsTxHash ? (
            <a
              className="tx-link mono"
              href={cardanoscanTxUrl(pauseState.settingsTxHash)}
              target="_blank"
              rel="noreferrer"
            >
              Settings Tx <ExternalLink size={13} />
            </a>
          ) : null}
          {config.settingsAddress.trim() ? (
            <a
              className="tx-link mono"
              href={cardanoscanAddressUrl(config.settingsAddress.trim())}
              target="_blank"
              rel="noreferrer"
            >
              {shortenHex(config.settingsAddress.trim())} <ExternalLink size={13} />
            </a>
          ) : config.settingsPolicy.trim() ? (
            <a
              className="tx-link mono"
              href={cardanoscanPolicyUrl(config.settingsPolicy.trim())}
              target="_blank"
              rel="noreferrer"
            >
              Policy {shortenHex(config.settingsPolicy.trim())} <ExternalLink size={13} />
            </a>
          ) : (
            <span className="mono" style={{ color: "var(--text-muted)" }}>
              preprod.cardanoscan.io ready
            </span>
          )}
        </div>
      </section>

      {/* KPI Strip */}
      <section className="grid-kpis" style={{ marginBottom: 18 }}>
        <div className="panel" style={{ padding: 16 }}>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Bounty Vault Liquidity</div>
          <div style={{ fontSize: 26, fontWeight: 700, marginTop: 6 }}>
            {totalAda.toLocaleString()} <span style={{ fontSize: 14, color: "#fbbf24" }}>ADA</span>
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
            Across {vaults.length} Preprod vaults
          </div>
        </div>

        <div className="panel" style={{ padding: 16 }}>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Commit-Reveal Submissions</div>
          <div style={{ fontSize: 26, fontWeight: 700, marginTop: 6 }}>{commits.length}</div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
            Zero front-running leakage
          </div>
        </div>

        <div className="panel" style={{ padding: 16 }}>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Preprod Tip Slot</div>
          <div className="mono" style={{ fontSize: 22, fontWeight: 600, marginTop: 8 }}>
            {tip ? tip.slotNo.toLocaleString() : "—"}
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
            {tip ? `Updated ${new Date(tip.blockTimeIso).toLocaleTimeString()}` : "Syncing Preprod..."}
          </div>
        </div>

        <div className="panel" style={{ padding: 16 }}>
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Commitment Primitive</div>
          <div className="mono" style={{ fontSize: 20, fontWeight: 600, marginTop: 9, color: "#fbbf24" }}>
            blake2b_256
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 5 }}>
            report_utf8 || 32-byte salt
          </div>
        </div>
      </section>

      {/* Vaults Table */}
      <section className="panel" style={{ marginBottom: 18, overflowX: "auto" }}>
        <div
          style={{
            padding: "16px 18px",
            borderBottom: "1px solid var(--border-subtle)",
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ShieldAlert size={16} color="#fbbf24" />
            <strong style={{ fontSize: 15 }}>Bug Bounty Vaults (Preprod)</strong>
          </div>
          <span style={{ fontSize: 12, color: "var(--text-muted)" }}>
            Each vault locks ADA rewards until a verified reveal or emergency pause
          </span>
        </div>

        <table>
          <thead>
            <tr>
              <th>Vault / Protocol</th>
              <th>Reward Pool</th>
              <th>Commit Deadline</th>
              <th>Status</th>
              <th>UTxO / Explorer</th>
            </tr>
          </thead>
          <tbody>
            {vaults.map((v) => (
              <tr key={v.id}>
                <td>
                  <div style={{ fontWeight: 600 }}>{v.protocol}</div>
                  <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 2 }}>
                    {v.scope}
                  </div>
                </td>
                <td>
                  <span style={{ fontWeight: 700, color: "#fbbf24" }}>
                    {v.rewardAda.toLocaleString()} ADA
                  </span>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                    Min: {v.minSeverity}
                  </div>
                </td>
                <td>
                  <div>{v.commitDeadline}</div>
                  <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
                    +{v.revealWindowHours}h reveal window
                  </div>
                </td>
                <td>
                  <span
                    className={`badge ${
                      v.status === "OPEN"
                        ? "badge-emerald"
                        : v.status === "PAUSED"
                          ? "badge-rose"
                          : "badge-amber"
                    }`}
                  >
                    {v.status}
                  </span>
                </td>
                <td className="mono" style={{ fontSize: 12 }}>
                  {v.isLiveOnChain && v.txHash ? (
                    <a
                      className="tx-link"
                      href={cardanoscanTxUrl(v.txHash)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {shortenHex(v.txHash)} <ExternalLink size={12} />
                    </a>
                  ) : v.isLiveOnChain ? (
                    <a
                      className="tx-link"
                      href={cardanoscanAddressUrl(v.scriptAddress)}
                      target="_blank"
                      rel="noreferrer"
                    >
                      {v.utxoRef} <ExternalLink size={12} />
                    </a>
                  ) : (
                    <span style={{ color: "var(--text-muted)" }}>{v.utxoRef}</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Bottom 2-Column Section: Commits Feed + Interactive Galileo Commit-Reveal Lab */}
      <div className="grid-2">
        {/* Commit-Reveal Feed */}
        <section className="panel" style={{ overflowX: "auto" }}>
          <div
            style={{
              padding: "16px 18px",
              borderBottom: "1px solid var(--border-subtle)",
              display: "flex",
              alignItems: "center",
              gap: 8,
            }}
          >
            <Lock size={16} color="#38bdf8" />
            <strong style={{ fontSize: 15 }}>Commit-Reveal Activity</strong>
          </div>

          <table>
            <thead>
              <tr>
                <th>Commit</th>
                <th>Phase</th>
                <th>blake2b_256 Hash</th>
                <th>Preprod Tx</th>
              </tr>
            </thead>
            <tbody>
              {commits.map((c) => (
                <tr key={c.commitId}>
                  <td>
                    <div className="mono" style={{ fontWeight: 600, fontSize: 12.5 }}>
                      {c.commitId}
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{c.vaultId}</div>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        c.phase === "REVEALED" || c.phase === "PAID"
                          ? "badge-emerald"
                          : "badge-sky"
                      }`}
                    >
                      {c.phase === "REVEALED" ? <Eye size={11} /> : <Lock size={11} />}
                      {c.phase}
                    </span>
                  </td>
                  <td className="mono" style={{ fontSize: 12 }}>
                    {shortenHex(c.commitmentHash, 10, 8)}
                  </td>
                  <td className="mono" style={{ fontSize: 12 }}>
                    {c.commitTxHash ? (
                      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                        <a
                          className="tx-link"
                          href={cardanoscanTxUrl(c.commitTxHash)}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Commit {shortenHex(c.commitTxHash, 6, 6)} <ExternalLink size={11} />
                        </a>
                        {c.revealTxHash ? (
                          <a
                            className="tx-link"
                            href={cardanoscanTxUrl(c.revealTxHash)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Reveal {shortenHex(c.revealTxHash, 6, 6)} <ExternalLink size={11} />
                          </a>
                        ) : null}
                      </div>
                    ) : (
                      <span style={{ color: "var(--text-muted)" }}>Staged (CLI ready)</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Interactive Galileo Commit-Reveal Lab */}
        <section className="panel" style={{ padding: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <Sparkles size={16} color="#fbbf24" />
            <strong style={{ fontSize: 15 }}>Galileo Commit-Reveal Lab</strong>
          </div>
          <p style={{ margin: "0 0 14px", fontSize: 12.5, color: "var(--text-muted)", lineHeight: 1.5 }}>
            In 1610 Galileo published an anagram to prove discovery priority without leaking his
            data. Test the exact on-chain <span className="mono">blake2b_256</span> commitment
            computed by the Hunter Agent:
          </p>

          <label style={{ display: "block", fontSize: 12, color: "var(--text-muted)", marginBottom: 5 }}>
            Vulnerability PoC Payload (kept private during Commit phase)
          </label>
          <textarea
            className="input mono"
            rows={3}
            value={labReport}
            onChange={(e) => setLabReport(e.target.value)}
            style={{ resize: "vertical", marginBottom: 12 }}
          />

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 5 }}>
            <label style={{ fontSize: 12, color: "var(--text-muted)" }}>
              32-Byte Secret Salt (hex)
            </label>
            <button
              className="btn"
              style={{ padding: "4px 10px", fontSize: 11.5 }}
              onClick={() => setLabSalt(randomSaltHex(32))}
            >
              Rotate Salt
            </button>
          </div>
          <input
            className="input mono"
            value={labSalt}
            onChange={(e) => setLabSalt(e.target.value)}
            style={{ marginBottom: 14 }}
          />

          <div
            style={{
              padding: 12,
              borderRadius: 10,
              background: "#070b13",
              border: "1px solid var(--border-amber)",
              marginBottom: 12,
            }}
          >
            <div style={{ fontSize: 11, color: "#fbbf24", textTransform: "uppercase", letterSpacing: "0.06em" }}>
              On-Chain Commitment Hash (blake2b_256)
            </div>
            <div className="mono" style={{ fontSize: 12.5, wordBreak: "break-all", marginTop: 6 }}>
              {labCommitment.ok ? labCommitment.hash : labCommitment.error}
            </div>
          </div>

          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 8,
              fontSize: 12,
              color: "var(--text-muted)",
              background: "rgba(148,163,184,0.06)",
              padding: "9px 11px",
              borderRadius: 8,
            }}
          >
            <Terminal size={14} color="#38bdf8" />
            <span className="mono" style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              cd off-chain && npm run hunter -- commit --vault vault-preprod-01 --report &quot;...&quot;
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
