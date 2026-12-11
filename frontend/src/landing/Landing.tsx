import type { ReactNode } from "react";
import { App as MissionControl } from "../App";
import { Anagram } from "./Anagram";
import { Constellation } from "./Constellation";
import { RoverSim } from "./RoverSim";
import { Starfield } from "./Starfield";
import { Swarm } from "./Swarm";

const ART: Record<string, ReactNode> = {
  security: (
    <svg viewBox="0 0 100 100">
      <path d="M50 8 L84 20 V48 C84 70 68 86 50 94 C32 86 16 70 16 48 V20 Z" />
      <circle cx="50" cy="44" r="9" />
      <path d="M50 53 V68" />
      <path d="M26 30 H40 M60 30 H74 M24 58 H36 M64 58 H76" opacity=".5" />
    </svg>
  ),
  astronomy: (
    <svg viewBox="0 0 100 100">
      <circle cx="56" cy="40" r="14" />
      <ellipse cx="56" cy="40" rx="30" ry="7" transform="rotate(-18 56 40)" />
      <path d="M14 86 L40 60 M40 60 l8 -3 l3 8 l-8 3 Z M30 70 L18 92 M30 70 L42 92" />
      <circle cx="20" cy="22" r="1.4" /><circle cx="86" cy="76" r="1.4" /><circle cx="82" cy="14" r="1" />
    </svg>
  ),
  medicine: (
    <svg viewBox="0 0 100 100">
      <path d="M36 10 C64 30 36 50 64 70 C80 82 64 92 64 92" />
      <path d="M64 10 C36 30 64 50 36 70 C20 82 36 92 36 92" />
      <path d="M40 22 H60 M38 40 H62 M40 58 H60 M38 76 H62" opacity=".6" />
    </svg>
  ),
  missions: (
    <svg viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="5" />
      {[...Array(14)].map((_, i) => {
        const a = (i / 14) * Math.PI * 2;
        const r = 22 + (i % 3) * 10;
        const x = 50 + Math.cos(a) * r;
        const y = 50 + Math.sin(a) * r;
        return (
          <g key={i}>
            <circle cx={x} cy={y} r="1.6" />
            <path d={`M${x} ${y} L50 50`} opacity=".35" />
          </g>
        );
      })}
    </svg>
  ),
};


const MOVES = [
  {
    name: "Seal",
    body: "Commit a salted hash of the finding with a small deposit. The slot proves you were first; nobody sees the exploit.",
  },
  {
    name: "Freeze",
    body: "Guardians write a pause window into the protocol’s Settings. It closes by itself, so nobody can hold a protocol hostage.",
  },
  {
    name: "Reveal",
    body: "Publish the digest and salt. The contract recomputes the seal; a different report simply doesn’t match.",
  },
  {
    name: "Get paid",
    body: "The vault pays the bounty and returns the deposit. If the committee goes silent, the hunter claims the base tier alone.",
  },
];

const WORLD = [
  {
    id: "security",
    title: "Security",
    body: "Bug bounties without emails, without “we already knew”, without trusting anyone to pay. Cardano has no on-chain bounty platform running today.",
  },
  {
    id: "astronomy",
    title: "Astronomy",
    body: "Seal an exoplanet candidate from TESS data before confirming it. Priority is on-chain, and a committee of astronomers releases the prize.",
  },
  {
    id: "medicine",
    title: "Medicine",
    body: "Seal a clinical trial’s protocol before it starts. If the published paper measures something else, everyone can see the switch.",
  },
  {
    id: "missions",
    title: "Missions",
    body: "A fund posts a goal, thousands of agents split the search, and every verified contribution is paid by the contract.",
  },
];

export function Landing() {
  return (
    <div className="fl">
      <header className="fl-hero">
        <Starfield />
        <div className="fl-hero-art" aria-hidden="true" />
        <nav className="fl-nav" aria-label="Main">
          <span className="fl-wordmark">First Light</span>
          <div className="fl-nav-links">
            <a href="#rover">Demo</a>
            <a href="#world">For the world</a>
            <a href="#mission-control">Mission control</a>
          </div>
        </nav>
        <div className="fl-hero-inner">
          <Anagram />
          <h1 className="fl-title">The one who sees it first, gets paid.</h1>
          <p className="fl-lede">
            First Light lets anyone, human or AI agent, prove they found something first
            without revealing it, freeze what’s at risk, and get paid by a contract on Cardano.
          </p>
          <div className="fl-hero-actions">
            <a className="fl-btn fl-btn-primary" href="#rover">
              Try the rover demo
            </a>
            <a className="fl-btn fl-btn-ghost" href="#mission-control">
              Open mission control
            </a>
          </div>
        </div>
      </header>

      <main>
        <section className="fl-section fl-moves" aria-labelledby="moves-title">
          <h2 id="moves-title" className="fl-h2">
            Four moves, each one a transaction
          </h2>
          <ol className="fl-moves-list">
            {MOVES.map((m, i) => (
              <li key={m.name}>
                <span className="fl-move-n" aria-hidden="true">
                  {i + 1}
                </span>
                <h3>{m.name}</h3>
                <p>{m.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <section id="rover" className="fl-section fl-rover-section" aria-labelledby="rover-title">
          <div className="fl-section-head">
            <h2 id="rover-title" className="fl-h2">
              Stop a hijacked rover
            </h2>
            <p>
              The same steps ran on Cardano preprod: commit, guardian pause, a blocked attack,
              reveal, payout. Every transaction is linked in mission control below.
            </p>
          </div>
          <RoverSim />
        </section>

        <section className="fl-section fl-alarm" aria-labelledby="alarm-title">
          <div className="fl-section-head">
            <h2 id="alarm-title" className="fl-h2">
              Every protocol has a switch. First Light is the alarm.
            </h2>
            <p>
              Each project in this hackathon ships with an emergency pause. None ships with a way
              to decide who pulls it, when, and on what evidence. On preprod, First Light froze the
              template’s own gift card without changing a line of its code.
            </p>
          </div>
          <Constellation />
        </section>

        <section id="world" className="fl-section fl-world" aria-labelledby="world-title">
          <div className="fl-section-head">
            <h2 id="world-title" className="fl-h2">
              One contract, every kind of discovery
            </h2>
            <p>
              The fight over who saw it first is as old as science. The same primitive that pays a
              bug hunter can give a scientist priority, keep a trial honest, or pay a swarm of agents.
            </p>
          </div>
          <div className="fl-world-grid">
            {WORLD.map((w) => (
              <article key={w.id} className={`fl-world-item fl-world-${w.id}`}>
                <div className="fl-world-art" aria-hidden="true">
                  {ART[w.id]}
                  <img
                    src={`/art/world-${w.id}.webp`}
                    alt=""
                    loading="lazy"
                    onError={(e) => e.currentTarget.remove()}
                  />
                </div>
                <h3>{w.title}</h3>
                <p>{w.body}</p>
              </article>
            ))}
          </div>
          <figure className="fl-swarm-figure">
            <Swarm />
            <figcaption>
              A mission in miniature: agents sweep the field, one finds the signal, it’s sealed,
              and the search moves on.
            </figcaption>
          </figure>
        </section>

        <section className="fl-section fl-econ" aria-labelledby="econ-title">
          <h2 id="econ-title" className="fl-h2">
            How it sustains itself
          </h2>
          <dl className="fl-econ-list">
            <div>
              <dt>Protocol fee</dt>
              <dd>A share of every bounty paid, enforced by the contract and changeable only after a 24-hour delay.</dd>
            </div>
            <div>
              <dt>Idle bounties earn</dt>
              <dd>Vault addresses carry a staking credential, so funds waiting for a bug earn delegation rewards.</dd>
            </div>
            <div>
              <dt>Guardians as a service</dt>
              <dd>A seat in the pause quorum, watched around the clock by people who do incident response for a living.</dd>
            </div>
          </dl>
        </section>
      </main>

      <section id="mission-control" className="fl-mission" aria-label="Mission control: live preprod data">
        <MissionControl />
      </section>

      <footer className="fl-footer">
        <p className="fl-footer-quote">
          Galileo had to hide what he saw. Nobody should have to anymore.
        </p>
        <p>
          Built by Eze Alfaro (team Alfarus) for the Cardano DevX Hackathon 2026 ·{" "}
          <a href="https://github.com/EzeAlfaro/alfarus-devex">Source on GitHub</a> · Business Source License 1.1
        </p>
      </footer>
    </div>
  );
}
