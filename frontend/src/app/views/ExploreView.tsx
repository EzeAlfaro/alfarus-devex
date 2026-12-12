import { useMemo, useState } from "react";
import { Flame, PauseCircle, ShieldCheck } from "lucide-react";
import { cardanoscanAddress } from "../../missions/data";
import type { AppChainState, ProgramEntry, ProgramStatus } from "../chainData";
import type { AppRole } from "../cip30";

interface ExploreViewProps {
  chain: AppChainState;
  role: AppRole;
  onOpenProgram: (programId: string) => void;
  onStartSubmit: (programId: string) => void;
}

type CategoryFilter = "all" | "security" | "planetary-defense" | "medicine";
type StatusFilter = "all" | ProgramStatus;

export function ExploreView({ chain, role, onOpenProgram, onStartSubmit }: ExploreViewProps) {
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [status, setStatus] = useState<StatusFilter>("all");

  const filtered = useMemo(() => {
    return chain.programs.filter((p) => {
      if (category !== "all" && p.category !== category) return false;
      if (status !== "all" && p.status !== status) return false;
      return true;
    });
  }, [chain.programs, category, status]);

  const statusPill = (p: ProgramEntry) => {
    if (p.status === "frozen") {
      return (
        <span className="fla-pill fla-pill-alarm">
          <Flame size={12} /> frozen · ALIVE burned
        </span>
      );
    }
    if (p.status === "paused") {
      return (
        <span className="fla-pill fla-pill-gold">
          <PauseCircle size={12} /> paused
        </span>
      );
    }
    return (
      <span className="fla-pill fla-pill-teal">
        <ShieldCheck size={12} /> open
      </span>
    );
  };

  return (
    <div className="fla-view">
      <div className="fla-view-head">
        <div>
          <span className="fla-kicker">Explore Programs · Cardano Preprod</span>
          <h1>Bug Bounties &amp; Discovery Pools</h1>
          <p>
            Every vault, breaker lock, and payout shard lives on Cardano Preprod.{" "}
            {role === "Hunter"
              ? "Pick a program to inspect scope or seal a commitment."
              : `Inspecting as ${role}.`}
          </p>
        </div>
        <div className="fla-summary-strip">
          <div className="fla-stat">
            <span>Programs</span>
            <strong>{chain.programs.length}</strong>
          </div>
          <div className="fla-stat">
            <span>Locked now</span>
            <strong>
              {chain.programs.reduce((s, p) => s + p.vaultRemainingAda, 0).toLocaleString("en-US", {
                maximumFractionDigits: 1,
              })}{" "}
              ADA
            </strong>
          </div>
          <div className="fla-stat">
            <span>Paid out</span>
            <strong>
              {chain.programs.reduce((s, p) => s + p.paidAda, 0).toLocaleString("en-US", {
                maximumFractionDigits: 1,
              })}{" "}
              ADA
            </strong>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="fla-filters">
        <div className="fla-filter-row" role="group" aria-label="Filter by category">
          {(["all", "security", "planetary-defense", "medicine"] as CategoryFilter[]).map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => setCategory(c)}
              className={`fla-chip ${category === c ? "is-active" : ""}`}
            >
              {c === "all" ? "All categories" : c}
            </button>
          ))}
        </div>
        <div className="fla-filter-row" role="group" aria-label="Filter by status">
          {(["all", "open", "paused", "frozen"] as StatusFilter[]).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatus(st)}
              className={`fla-chip ${status === st ? "is-active" : ""}`}
            >
              {st === "all" ? "All statuses" : st}
            </button>
          ))}
        </div>
      </div>

      {/* Program cards */}
      <div className="fla-program-grid">
        {filtered.length === 0 ? (
          <div className="fla-card">No programs match the selected category and status filters.</div>
        ) : (
          filtered.map((p) => (
            <article key={p.id} className={`fla-card fla-program-card ${p.id === "rover-bounty" ? "is-bounty" : ""}`}>
              <div className="fla-card-top">
                <span className="fla-mono fla-mist" style={{ fontSize: "0.73rem", textTransform: "uppercase" }}>
                  {p.categoryLabel}
                </span>
                {statusPill(p)}
              </div>

              <h2>{p.title}</h2>
              <p className="fla-card-tagline">{p.tagline}</p>

              <div className="fla-metrics-grid">
                <div>
                  <span>In Vault</span>
                  <strong>{p.vaultRemainingAda.toLocaleString("en-US", { maximumFractionDigits: 2 })} ADA</strong>
                </div>
                <div>
                  <span>Tiers</span>
                  <strong>
                    {p.tiers.length === 1
                      ? `${p.tiers[0]!.ada} ADA`
                      : `${p.tiers.map((t) => t.ada).join(" / ")} ADA`}
                  </strong>
                </div>
                <div>
                  <span>{p.kind === "bounty" ? "Reports" : "Claims"}</span>
                  <strong>{p.reportsCount}</strong>
                </div>
                <div>
                  <span>Paid</span>
                  <strong>{p.paidAda} ADA</strong>
                </div>
              </div>

              <div className="fla-card-meta fla-mono">
                <a href={cardanoscanAddress(p.scriptAddress)} target="_blank" rel="noreferrer">
                  {p.scriptAddress.slice(0, 20)}… ↗
                </a>
                <span>{p.statusReason}</span>
              </div>

              <div className="fla-card-actions">
                <button type="button" className="fla-btn fla-btn-gold" onClick={() => onOpenProgram(p.id)}>
                  Program details
                </button>
                <button type="button" className="fla-btn fla-btn-ghost" onClick={() => onStartSubmit(p.id)}>
                  Submit report
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
