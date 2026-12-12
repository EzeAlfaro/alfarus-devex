import { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  ClipboardList,
  Compass,
  FilePlus2,
  Gavel,
  Info,
  Moon,
  RefreshCw,
  Shield,
  Sun,
  Trophy,
  Wallet,
  X,
} from "lucide-react";
import { APP_SNAPSHOT, fetchAppChainState, type AppChainState } from "./chainData";
import {
  connectCip30Wallet,
  listAvailableCip30Wallets,
  type AppRole,
  type Cip30ProviderMeta,
  type ConnectedWallet,
} from "./cip30";
import { AboutView } from "./views/AboutView";
import { ExploreView } from "./views/ExploreView";
import { GuardiansView } from "./views/GuardiansView";
import { HuntersView } from "./views/HuntersView";
import { MyReportsView } from "./views/MyReportsView";
import { ProgramDetailView } from "./views/ProgramDetailView";
import { SubmitReportView } from "./views/SubmitReportView";
import { TriageView } from "./views/TriageView";
import "./app.css";

type AppTab =
  | "explore"
  | "program"
  | "submit"
  | "my-reports"
  | "triage"
  | "guardians"
  | "hunters"
  | "about";

const ROLES: AppRole[] = ["Sponsor", "Hunter", "Committee", "Guardian"];

const NAV_ITEMS: { id: AppTab; label: string; shortLabel: string; icon: typeof Compass }[] = [
  { id: "explore", label: "Explore", shortLabel: "Explore", icon: Compass },
  { id: "submit", label: "Submit", shortLabel: "Submit", icon: FilePlus2 },
  { id: "my-reports", label: "My reports", shortLabel: "Reports", icon: ClipboardList },
  { id: "triage", label: "Triage", shortLabel: "Triage", icon: Gavel },
  { id: "guardians", label: "Guardians", shortLabel: "Guard", icon: Shield },
  { id: "hunters", label: "Hunters", shortLabel: "Hunters", icon: Trophy },
  { id: "about", label: "About", shortLabel: "About", icon: Info },
];

export function FirstLightApp() {
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    try {
      const saved = localStorage.getItem("fl-app-theme");
      if (saved === "dark" || saved === "light") return saved;
    } catch {
      /* storage unavailable */
    }
    return window.matchMedia?.("(prefers-color-scheme: light)").matches ? "light" : "dark";
  });
  const toggleTheme = () => {
    const next = theme === "dark" ? "light" : "dark";
    setTheme(next);
    try {
      localStorage.setItem("fl-app-theme", next);
    } catch {
      /* storage unavailable */
    }
  };
  const [tab, setTab] = useState<AppTab>("explore");
  const [selectedProgramId, setSelectedProgramId] = useState<string>("rover-bounty");
  const [submitProgramId, setSubmitProgramId] = useState<string>("rover-bounty");
  const [role, setRole] = useState<AppRole>("Hunter");

  const [chain, setChain] = useState<AppChainState>(APP_SNAPSHOT);
  const [syncing, setSyncing] = useState<boolean>(true);

  const [walletDrawer, setWalletDrawer] = useState<boolean>(false);
  const [availableWallets, setAvailableWallets] = useState<Cip30ProviderMeta[]>([]);
  const [wallet, setWallet] = useState<ConnectedWallet | null>(null);
  const [walletError, setWalletError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setSyncing(true);
    const snap = await fetchAppChainState();
    setChain(snap);
    setSyncing(false);
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  useEffect(() => {
    setAvailableWallets(listAvailableCip30Wallets());
  }, [walletDrawer]);

  const handleConnect = async (key: string) => {
    setWalletError(null);
    try {
      const conn = await connectCip30Wallet(key);
      setWallet(conn);
      setRole(conn.detectedRole);
      setWalletDrawer(false);
    } catch (err) {
      setWalletError(err instanceof Error ? err.message : "Failed to connect CIP-30 wallet");
    }
  };

  const selectedProgram =
    chain.programs.find((p) => p.id === selectedProgramId) ?? chain.programs[0]!;

  const openProgram = (id: string) => {
    setSelectedProgramId(id);
    setTab("program");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const startSubmit = (id: string) => {
    setSubmitProgramId(id);
    setRole("Hunter");
    setTab("submit");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  return (
    <div className="fla-root" data-theme={theme}>
      {/* Top sticky bar */}
      <header className="fla-topbar">
        <div className="fla-brand-wrap">
          <a
            href={import.meta.env.BASE_URL === "/" ? "#" : "/"}
            className="fla-landing-link"
            title="Back to the story"
            onClick={(e) => {
              // On the combined site the story is a separate page at "/": plain navigation.
              if (import.meta.env.BASE_URL !== "/") return;
              if (window.location.pathname !== "/") {
                e.preventDefault();
                window.history.pushState({}, "", "/");
                window.dispatchEvent(new PopStateEvent("popstate"));
              }
            }}
          >
            <ArrowLeft size={14} /> <span className="fla-hide-xs">Landing</span>
          </a>
          <span className="fla-wordmark">First Light</span>
          <span className="fla-pill fla-pill-gold fla-hide-mobile">App · Preprod</span>
        </div>

        <nav className="fla-nav" aria-label="App sections">
          {NAV_ITEMS.map((item) => {
            const active = tab === item.id || (item.id === "explore" && tab === "program");
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`fla-nav-btn ${active ? "is-active" : ""}`}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="fla-topbar-right">
          <button
            type="button"
            className="fla-theme-btn"
            onClick={toggleTheme}
            aria-label={theme === "dark" ? "Switch to light mode" : "Switch to dark mode"}
            title={theme === "dark" ? "Light mode" : "Dark mode"}
          >
            {theme === "dark" ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <span className={`fla-pill fla-status-pill ${chain.source === "koios-preprod" ? "fla-pill-teal" : "fla-pill-gold"}`}>
            {chain.source === "koios-preprod" ? "Koios live" : "snapshot"}
          </span>
          <button
            type="button"
            className="fla-icon-btn"
            onClick={() => void refresh()}
            disabled={syncing}
            title={`Sync Preprod (${chain.syncedAt})`}
            aria-label="Refresh Preprod state"
          >
            <RefreshCw size={14} className={syncing ? "fla-spin" : ""} />
          </button>

          {wallet ? (
            <button
              type="button"
              className="fla-wallet-pill"
              onClick={() => setWalletDrawer((v) => !v)}
              title={wallet.addressBech32}
            >
              <Wallet size={14} />
              <span className="fla-wallet-label">
                {wallet.providerName}: {wallet.addressBech32.slice(0, 10)}… ({wallet.detectedRole})
              </span>
            </button>
          ) : (
            <button
              type="button"
              className="fla-btn fla-btn-gold"
              style={{ padding: "0.42rem 0.9rem", fontSize: "0.82rem" }}
              onClick={() => setWalletDrawer((v) => !v)}
            >
              <Wallet size={14} /> <span className="fla-hide-xs">Connect </span>Lace
            </button>
          )}
        </div>
      </header>

      {/* CIP-30 wallet selector drawer */}
      {walletDrawer && (
        <div className="fla-wallet-drawer" role="dialog" aria-label="CIP-30 Cardano Wallet Connection">
          <div className="fla-wallet-box">
            <div className="fla-panel-head">
              <div>
                <span className="fla-kicker">Read-only CIP-30 · No signatures in Phase A</span>
                <h3>{wallet ? "Connected Preprod Identity" : "Connect a Cardano Preprod Wallet"}</h3>
              </div>
              <button type="button" className="fla-icon-btn" onClick={() => setWalletDrawer(false)} aria-label="Close">
                <X size={14} />
              </button>
            </div>

            {wallet ? (
              <div className="fla-wallet-info">
                <p className="fla-mono" style={{ wordBreak: "break-all" }}>
                  Address: {wallet.addressBech32}
                </p>
                <p className="fla-dim">
                  Network: {wallet.networkId === 0 ? "Preprod / Testnet (0)" : "Mainnet (1 — switch to Preprod)"} ·
                  On-chain credential roles: <strong>{wallet.matchedRoles.join(", ")}</strong>
                </p>
                <button
                  type="button"
                  className="fla-btn fla-btn-ghost"
                  onClick={() => {
                    setWallet(null);
                    setWalletDrawer(false);
                  }}
                >
                  Disconnect wallet
                </button>
              </div>
            ) : (
              <>
                <p className="fla-dim">
                  Connecting reads only your address via CIP-30 and auto-detects Sponsor, Committee,
                  Guardian, or Hunter from on-chain credentials. No transactions are signed in Phase A.
                </p>
                {availableWallets.length > 0 ? (
                  <div className="fla-wallet-list">
                    {availableWallets.map((w) => (
                      <button
                        key={w.key}
                        type="button"
                        className="fla-btn fla-btn-gold"
                        onClick={() => void handleConnect(w.key)}
                      >
                        {w.icon && <img src={w.icon} alt="" width={18} height={18} />} Connect {w.name}
                      </button>
                    ))}
                  </div>
                ) : (
                  <p className="fla-gold" style={{ fontSize: "0.86rem", margin: "0.5rem 0 0" }}>
                    No CIP-30 browser wallet detected (Lace, Eternl, Nami, Vespr). Use the{" "}
                    <strong>View as</strong> selector below to explore all 4 on-chain roles without a wallet.
                  </p>
                )}
                {walletError && <p className="fla-alarm">{walletError}</p>}
              </>
            )}
          </div>
        </div>
      )}

      {/* Persistent View-as role switcher */}
      <div className="fla-role-bar">
        <div className="fla-role-inner">
          <span className="fla-role-label">
            <Shield size={13} /> View as:
          </span>
          <div className="fla-role-pills" role="radiogroup" aria-label="View app as role">
            {ROLES.map((r) => (
              <button
                key={r}
                type="button"
                role="radio"
                aria-checked={role === r}
                onClick={() => setRole(r)}
                className={`fla-role-btn ${role === r ? "is-active" : ""}`}
              >
                {r}
              </button>
            ))}
          </div>
          <span className="fla-role-hint">
            {role === "Sponsor" && "Funding vaults, staking credentials & economic settings"}
            {role === "Hunter" && "Seal findings locally, reveal within window & claim rewards"}
            {role === "Committee" && "Verify revealed digests against commitments & adjudicate"}
            {role === "Guardian" && "Monitor zero-delay pause windows, ALIVE breaker & canary"}
          </span>
        </div>
      </div>

      {/* Main screen content */}
      <main className="fla-main">
        {chain.note && (
          <div className="fla-snapshot-banner">
            <strong>Snapshot mode:</strong> {chain.note}
          </div>
        )}

        {tab === "explore" && (
          <ExploreView chain={chain} role={role} onOpenProgram={openProgram} onStartSubmit={startSubmit} />
        )}
        {tab === "program" && (
          <ProgramDetailView
            chain={chain}
            program={selectedProgram}
            onBack={() => setTab("explore")}
            onStartSubmit={startSubmit}
            onSelectMission={openProgram}
          />
        )}
        {tab === "submit" && (
          <SubmitReportView
            chain={chain}
            initialProgramId={submitProgramId}
            role={role}
            onSubmitted={() => setTab("my-reports")}
          />
        )}
        {tab === "my-reports" && (
          <MyReportsView
            chain={chain}
            onGoSubmit={() => setTab("submit")}
            onGoTriage={() => {
              setRole("Committee");
              setTab("triage");
            }}
          />
        )}
        {tab === "triage" && <TriageView chain={chain} role={role} />}
        {tab === "guardians" && <GuardiansView chain={chain} />}
        {tab === "hunters" && <HuntersView chain={chain} />}
        {tab === "about" && <AboutView />}
      </main>

      <footer
        className="fla-footer"
        style={{
          maxWidth: 1180,
          margin: "0 auto",
          padding: "1.2rem clamp(1rem, 3.5vw, 2rem) 2.4rem",
          borderTop: "1px solid rgba(255, 255, 255, 0.08)",
          display: "flex",
          flexWrap: "wrap",
          justifyContent: "space-between",
          gap: "0.75rem",
          fontSize: "0.78rem",
          opacity: 0.75,
        }}
      >
        <span>
          First Light · Created by{" "}
          <a href="https://ezequiel-alfaro.pages.dev" target="_blank" rel="noreferrer">
            Ezequiel Alfaro
          </a>{" "}
          (Team Alfarus) ·{" "}
          <a href="https://github.com/EzeAlfaro" target="_blank" rel="noreferrer">
            GitHub
          </a>{" "}
          ·{" "}
          <a href="https://www.instagram.com/ezeeequiel90/" target="_blank" rel="noreferrer">
            Instagram
          </a>{" "}
          · Cardano DevX Hackathon 2026
        </span>
        <span>Cardano Preprod reference client</span>
      </footer>

      <nav className="fla-bottom-nav" aria-label="Mobile sections">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id || (item.id === "explore" && tab === "program");
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setTab(item.id);
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
              className={`fla-bnav-btn ${active ? "is-active" : ""}`}
              aria-current={active ? "page" : undefined}
            >
              <Icon size={18} />
              <span>{item.shortLabel}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
