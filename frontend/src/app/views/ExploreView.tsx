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

export function ExploreView({ chain, role, onOpenProgram }: ExploreViewProps) {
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

      {/* Program directory: one row per program, like the Immunefi / HackerOne directories */}
      <div className="fla-dir" role="table" aria-label="Programs">
        <div className="fla-dir-head" role="row">
          <span role="columnheader">Program</span>
          <span role="columnheader">Status</span>
          <span role="columnheader" className="num">In vault</span>
          <span role="columnheader" className="num">Max reward</span>
          <span role="columnheader" className="num">Total paid</span>
          <span role="columnheader">Payout</span>
          <span role="columnheader" aria-label="Actions" />
        </div>
        {filtered.length === 0 ? (
          <div className="fla-dir-empty">No programs match these filters.</div>
        ) : (
          filtered.map((p) => {
            const max = Math.max(...p.tiers.map((t) => t.ada));
            return (
              <div
                key={p.id}
                role="row"
                tabIndex={0}
                className={`fla-dir-row ${p.id === "rover-bounty" ? "is-bounty" : ""}`}
                onClick={() => onOpenProgram(p.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") onOpenProgram(p.id);
                }}
              >
                <div role="cell" className="fla-dir-name">
                  <span className={`fla-avatar cat-${p.category}`} aria-hidden="true">
                    {p.title.slice(0, 1)}
                  </span>
                  <span>
                    <strong>{p.title}</strong>
                    <small>
                      {p.categoryLabel} ·{" "}
                      <a
                        href={cardanoscanAddress(p.scriptAddress)}
                        target="_blank"
                        rel="noreferrer"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {p.scriptAddress.slice(0, 14)}…
                      </a>
                    </small>
                  </span>
                </div>
                <div role="cell" data-label="Status">{statusPill(p)}</div>
                <div role="cell" className="num" data-label="In vault">
                  {p.vaultRemainingAda.toLocaleString("en-US", { maximumFractionDigits: 1 })} ADA
                </div>
                <div role="cell" className="num" data-label="Max reward">
                  {max.toLocaleString("en-US")} ADA
                </div>
                <div role="cell" className="num" data-label="Total paid">
                  {p.paidAda.toLocaleString("en-US", { maximumFractionDigits: 1 })} ADA
                </div>
                <div role="cell" className="fla-dir-payout" data-label="Payout">
                  {p.kind === "bounty" ? "Committee, or automatic if silent" : "Self-claim (Merkle proof)"}
                </div>
                <div role="cell" className="fla-dir-actions">
                  <button
                    type="button"
                    className="fla-btn fla-btn-gold"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenProgram(p.id);
                    }}
                  >
                    View
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
