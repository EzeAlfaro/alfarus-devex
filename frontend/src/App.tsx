import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Coins,
  ExternalLink,
  Eye,
  Flame,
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
  type BreakerCollisionResult,
  cardanoscanAddressUrl,
  cardanoscanPolicyUrl,
  cardanoscanTxUrl,
  type ChainConfig,
  type CommitEntry,
  computeCommitmentHex,
  defaultChainConfig,
  type EconomicSettingsState,
  type EmergencyPauseState,
  fetchAddressUtxoCount,
  fetchPreprodTip,
  fetchQuantumCanaryStatus,
  findBreakerCollisionBrowser,
  formatCountdown,
  formatHHMM,
  isPauseWindowActive,
  type PreprodTip,
  type QuantumCanaryStatus,
  randomSaltHex,
  shortenHex,
  STAGED_COMMITS,
  STAGED_ECONOMIC_STATE,
  STAGED_EMERGENCY_STATE,
  STAGED_VAULTS,
} from "./lib/cardano";

export function App() {
  const [config, setConfig] = useState<ChainConfig>(defaultChainConfig);
  const [showConfig, setShowConfig] = useState(false);

  const [tip, setTip] = useState<PreprodTip | null>(null);
  const [canary, setCanary] = useState<QuantumCanaryStatus | null>(null);
  const [tipError, setTipError] = useState<string | null>(null);
  const [loadingTip, setLoadingTip] = useState(false);

  const [vaults, setVaults] = useState<BountyVault[]>(STAGED_VAULTS);
  const [commits] = useState<CommitEntry[]>(STAGED_COMMITS);
  const [emergencyState, setEmergencyState] =
    useState<EmergencyPauseState>(STAGED_EMERGENCY_STATE);
  const [economicState, setEconomicState] =
    useState<EconomicSettingsState>(STAGED_ECONOMIC_STATE);

  // Live clock for auto-expiring emergency pause window countdown
  const [nowMs, setNowMs] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const pauseActive = isPauseWindowActive(
    emergencyState.pausedAt,
    emergencyState.pauseUntil,
    nowMs,
    emergencyState.maxPauseMs,
  );
  const remainingPauseMs = Math.max(0, emergencyState.pauseUntil - nowMs);

  // Interactive Galileo Commit-Reveal Lab state
  const [labReport, setLabReport] = useState(
    "CRITICAL (Rover v1): rover.ak accepts any extra_signatories instead of state.commander.",
  );
  const [labSalt, setLabSalt] = useState(() => randomSaltHex(32));
  const [breakerResult, setBreakerResult] = useState<BreakerCollisionResult | null>(null);

  const labCommitment = useMemo(() => {
    try {
      return { ok: true as const, ...computeCommitmentHex(labReport, labSalt) };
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

      try {
        setCanary(await fetchQuantumCanaryStatus(config));
      } catch {
        // Ignore canary check errors if rate-limited
      }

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
            revealWindowHours: 1,
            status: pauseActive ? "PAUSED" : "OPEN",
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

      if (config.emergencyAddress.trim() || config.emergencyPolicy.trim()) {
        const emRes = config.emergencyAddress.trim()
          ? await fetchAddressUtxoCount(config, config.emergencyAddress)
          : { count: 0, totalLovelace: 0n, latestTxHash: null };
        setEmergencyState((prev) => ({
          ...prev,
          settingsAddress: config.emergencyAddress.trim() || prev.settingsAddress,
          settingsPolicyId: config.emergencyPolicy.trim() || prev.settingsPolicyId,
          settingsTxHash: emRes.latestTxHash,
          source: emRes.count > 0 ? "preprod-live" : prev.source,
        }));
      }

      if (config.econAddress.trim() || config.econPolicy.trim()) {
        const ecRes = config.econAddress.trim()
          ? await fetchAddressUtxoCount(config, config.econAddress)
          : { count: 0, totalLovelace: 0n, latestTxHash: null };
        setEconomicState((prev) => ({
          ...prev,
          settingsAddress: config.econAddress.trim() || prev.settingsAddress,
          settingsPolicyId: config.econPolicy.trim() || prev.settingsPolicyId,
          settingsTxHash: ecRes.latestTxHash,
          source: ecRes.count > 0 ? "preprod-live" : prev.source,
        }));
      }
    } catch (err) {
      setTipError(err instanceof Error ? err.message : "Failed to query Preprod");
    } finally {
      setLoadingTip(false);
    }
  }, [config, pauseActive]);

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
              {config.provider === "demeter"
                ? "Demeter Blockfrost API"
                : config.provider === "blockfrost"
                  ? "Blockfrost API"
                  : "Koios Public API"}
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
            Commit-reveal bug bounty vaults + Rover demo, governed by dual{" "}
            <span className="mono" style={{ color: "#e2e8f0" }}>
              ContractsLibrary::Settings
            </span>{" "}
            &amp; <span className="mono" style={{ color: "#fbbf24" }}>Breaker(2)</span>.
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
          <a
            className="btn btn-primary"
            href="#app"
            style={{ textDecoration: "none" }}
            title="Open the First Light App client"
          >
            Open the app →
          </a>
          <a
            className="btn"
            href="#missions"
            style={{ textDecoration: "none" }}
            title="Jump to Sharded Mission Pools & x402 terminal"
          >
            Missions
          </a>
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
                    provider: e.target.value as "koios" | "demeter" | "blockfrost",
                  }))
                }
              >
                <option value="koios">Koios Preprod (Primary · Free / Optional Token)</option>
                <option value="demeter">Demeter Preprod (Blockfrost-compatible · devx-2026)</option>
                <option value="blockfrost">Blockfrost Preprod (Existing Key Only)</option>
              </select>
            </div>

            <div>
              <label style={{ display: "block", fontSize: 12, color: "var(--text-muted)", marginBottom: 6 }}>
                {config.provider === "demeter"
                  ? "DEMETER_API_KEY (blockfrost1...)"
                  : config.provider === "blockfrost"
                    ? "BLOCKFROST_API_KEY (preprod...)"
                    : "KOIOS_API_KEY (optional)"}
              </label>
              <input
                className="input mono"
                type="password"
                placeholder={
                  config.provider === "demeter"
                    ? "blockfrost1..."
                    : config.provider === "blockfrost"
                      ? "preprodXXXX..."
                      : "Leave blank for public Koios"
                }
                value={
                  config.provider === "demeter"
                    ? config.demeterKey
                    : config.provider === "blockfrost"
                      ? config.blockfrostKey
                      : config.koiosKey
                }
                onChange={(e) =>
                  setConfig((c) =>
                    c.provider === "demeter"
                      ? { ...c, demeterKey: e.target.value }
                      : c.provider === "blockfrost"
                        ? { ...c, blockfrostKey: e.target.value }
                        : { ...c, koiosKey: e.target.value },
                  )
                }
              />
            </div>

            <div>
              <label style={{ display: "block", fontSize: 12, color: "var(--text-muted)", marginBottom: 6 }}>
                First Light Vault Address (Preprod)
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
                Emergency Settings Address (Preprod)
              </label>
              <input
                className="input mono"
                placeholder="addr_test1w..."
                value={config.emergencyAddress}
                onChange={(e) => setConfig((c) => ({ ...c, emergencyAddress: e.target.value }))}
              />
            </div>
          </div>
        </section>
      )}

      {/* Emergency Pause Banner (Rover · { paused_at, pause_until } window) */}
      <section
        className="panel"
        style={{
          padding: "16px 20px",
          marginBottom: 18,
          borderColor: pauseActive
            ? "rgba(244, 63, 94, 0.55)"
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
              width: 42,
              height: 42,
              borderRadius: 10,
              display: "grid",
              placeItems: "center",
              background: pauseActive ? "var(--rose-soft)" : "var(--emerald-soft)",
              color: pauseActive ? "#fb7185" : "#34d399",
            }}
          >
            {pauseActive ? <PauseOctagon size={22} /> : <CheckCircle2 size={22} />}
          </div>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
              <strong style={{ fontSize: 15 }}>
                {pauseActive
                  ? `Pausado hasta ${formatHHMM(emergencyState.pauseUntil)}`
                  : "Rover Operational (Sin pausa de emergencia)"}
              </strong>
              {pauseActive ? (
                <span className="badge badge-rose mono">
                  <Clock size={12} /> {formatCountdown(remainingPauseMs)}
                </span>
              ) : (
                <span className="badge badge-emerald mono">
                  paused_at = 0 · pause_until = 0
                </span>
              )}
            </div>
            <div style={{ fontSize: 12.5, color: "var(--text-muted)", marginTop: 4 }}>
              Emergency Settings (leída por <span className="mono">rover</span>) ·{" "}
              <span className="mono">applyDelay: 0 ms</span> ·{" "}
              <span className="mono">max_pause: 1 h</span> (auto-expira al vencer{" "}
              <span className="mono">pause_until</span>)
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12.5 }}>
          {pauseActive ? (
            <button
              className="btn"
              onClick={() =>
                setEmergencyState((prev) => ({
                  ...prev,
                  pausedAt: 0,
                  pauseUntil: 0,
                }))
              }
            >
              Restaurar ventana
            </button>
          ) : (
            <button
              className="btn"
              onClick={() => {
                const start = Date.now();
                setEmergencyState((prev) => ({
                  ...prev,
                  pausedAt: start,
                  pauseUntil: start + 15 * 60_000,
                  source: "simulated",
                }));
              }}
            >
              Simular pausa (15 min)
            </button>
          )}
          {emergencyState.settingsTxHash ? (
            <a
              className="tx-link mono"
              href={cardanoscanTxUrl(emergencyState.settingsTxHash)}
              target="_blank"
              rel="noreferrer"
            >
              Emergency Tx <ExternalLink size={13} />
            </a>
          ) : config.emergencyPolicy.trim() ? (
            <a
              className="tx-link mono"
              href={cardanoscanPolicyUrl(config.emergencyPolicy.trim())}
              target="_blank"
              rel="noreferrer"
            >
              Policy {shortenHex(config.emergencyPolicy.trim())} <ExternalLink size={13} />
            </a>
          ) : null}
        </div>
      </section>

      {/* Dual Settings Strip: Economic (Vault · 24h) vs Emergency (Rover · 0ms) */}
      <section className="grid-2" style={{ marginBottom: 18 }}>
        <div className="panel" style={{ padding: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <Coins size={16} color="#fbbf24" />
              <strong style={{ fontSize: 14 }}>Economic Settings (Vault)</strong>
            </div>
            <span className="badge badge-amber mono">apply_delay = 24 h</span>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "auto 1fr",
              gap: "6px 14px",
              fontSize: 12.5,
              marginTop: 12,
            }}
          >
            <span style={{ color: "var(--text-muted)" }}>Protocol Fee:</span>
            <span className="mono">{economicState.feeBps} bps ({economicState.feeBps / 100}%)</span>
            <span style={{ color: "var(--text-muted)" }}>Treasury:</span>
            <span className="mono">{shortenHex(economicState.treasuryAddress, 14, 10)}</span>
            <span style={{ color: "var(--text-muted)" }}>Consumer:</span>
            <span className="mono">first_light.ak (Accept / Claim payouts)</span>
          </div>
        </div>

        <div className="panel" style={{ padding: 16 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <PauseOctagon size={16} color="#38bdf8" />
              <strong style={{ fontSize: 14 }}>Emergency Settings (Rover)</strong>
            </div>
            <span className="badge badge-sky mono">apply_delay = 0 ms</span>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "auto 1fr",
              gap: "6px 14px",
              fontSize: 12.5,
              marginTop: 12,
            }}
          >
            <span style={{ color: "var(--text-muted)" }}>Window:</span>
            <span className="mono">
              {`{ paused_at: ${emergencyState.pausedAt}, pause_until: ${emergencyState.pauseUntil} }`}
            </span>
            <span style={{ color: "var(--text-muted)" }}>Max Pause:</span>
            <span className="mono">3,600,000 ms (1 hour cap enforced on-chain)</span>
            <span style={{ color: "var(--text-muted)" }}>Quantum Canary:</span>
            <span className="mono">
              {canary ? (
                <a
                  className="tx-link"
                  href={cardanoscanTxUrl(canary.txHash)}
                  target="_blank"
                  rel="noreferrer"
                >
                  {canary.alive ? "ALIVE" : "DEAD"} ({shortenHex(canary.txHash, 8, 4)}#0){" "}
                  <ExternalLink size={11} />
                </a>
              ) : (
                "Checking Preprod canary 742cfbac…145c"
              )}
            </span>
            <span style={{ color: "var(--text-muted)" }}>Consumer:</span>
            <span className="mono">rover.ak + Breaker(prefix_bytes = 2)</span>
          </div>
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
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Commit-Reveal Reports</div>
          <div style={{ fontSize: 26, fontWeight: 700, marginTop: 6 }}>{commits.length}</div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 4 }}>
            Only digest revealed on-chain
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
          <div style={{ fontSize: 12, color: "var(--text-muted)" }}>Double-Hash Commit</div>
          <div className="mono" style={{ fontSize: 17, fontWeight: 600, marginTop: 10, color: "#fbbf24" }}>
            blake2b_256(digest ‖ salt)
          </div>
          <div style={{ fontSize: 11.5, color: "var(--text-muted)", marginTop: 5 }}>
            digest = blake2b_256(report)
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
            Each vault reads EconomicSettings; payouts split automatically to Hunter + Treasury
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

      {/* Bottom 2-Column Section: Commits Feed + Interactive Galileo & Breaker Lab */}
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
            <strong style={{ fontSize: 15 }}>Commit-Reveal Ledger</strong>
          </div>

          <table>
            <thead>
              <tr>
                <th>Commit</th>
                <th>Phase</th>
                <th>Commitment / Digest</th>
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
                    <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>{c.programId}</div>
                  </td>
                  <td>
                    <span
                      className={`badge ${
                        c.phase === "ACCEPTED" || c.phase === "CLAIMED" || c.phase === "REVEALED"
                          ? "badge-emerald"
                          : "badge-sky"
                      }`}
                    >
                      {c.phase === "COMMITTED" ? <Lock size={11} /> : <Eye size={11} />}
                      {c.phase}
                    </span>
                  </td>
                  <td className="mono" style={{ fontSize: 11.5 }}>
                    <div>C: {shortenHex(c.commitmentHash, 8, 6)}</div>
                    <div style={{ color: "var(--text-muted)" }}>
                      D: {shortenHex(c.reportDigest, 8, 6)}
                    </div>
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

        {/* Interactive Galileo Commit-Reveal + Live Breaker(2) Lab */}
        <section className="panel" style={{ padding: 18 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
            <Sparkles size={16} color="#fbbf24" />
            <strong style={{ fontSize: 15 }}>Galileo Commit-Reveal &amp; Breaker(2) Lab</strong>
          </div>
          <p style={{ margin: "0 0 12px", fontSize: 12.5, color: "var(--text-muted)", lineHeight: 1.5 }}>
            Only <span className="mono">report_digest</span> is written on-chain during reveal.
            The commitment hashes <span className="mono">blake2b_256(report_digest ‖ salt)</span>:
          </p>

          <textarea
            className="input mono"
            rows={2}
            value={labReport}
            onChange={(e) => setLabReport(e.target.value)}
            style={{ resize: "vertical", marginBottom: 10 }}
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
            style={{ marginBottom: 12 }}
          />

          <div
            style={{
              padding: 11,
              borderRadius: 10,
              background: "#070b13",
              border: "1px solid var(--border-amber)",
              marginBottom: 12,
              fontSize: 12,
            }}
          >
            <div style={{ fontSize: 11, color: "#38bdf8", textTransform: "uppercase" }}>
              1. report_digest = blake2b_256(report_utf8) (on-chain at Reveal)
            </div>
            <div className="mono" style={{ wordBreak: "break-all", margin: "4px 0 8px" }}>
              {labCommitment.ok ? labCommitment.reportDigest : labCommitment.error}
            </div>
            <div style={{ fontSize: 11, color: "#fbbf24", textTransform: "uppercase" }}>
              2. commitment = blake2b_256(report_digest ‖ salt) (on-chain at Commit)
            </div>
            <div className="mono" style={{ wordBreak: "break-all", marginTop: 4 }}>
              {labCommitment.ok ? labCommitment.commitment : labCommitment.error}
            </div>
          </div>

          {/* Live Breaker(prefix_bytes = 2) collision finder */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 10 }}>
            <button
              className="btn"
              onClick={() => setBreakerResult(findBreakerCollisionBrowser(2))}
            >
              <Flame size={14} color="#fb7185" /> Run Live Breaker (prefix_bytes = 2)
            </button>
            {breakerResult ? (
              <span className="badge badge-rose mono">
                Collision 0x{breakerResult.prefixHex} in {breakerResult.attempts} tries ({breakerResult.elapsedMs}ms)
              </span>
            ) : null}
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
              cd off-chain && npm run deploy:preprod -- --dry-run
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}
