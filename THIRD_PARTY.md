# Third-party and pre-existing components

First Light is a new project started during the Cardano DevX Hackathon 2026.
This file identifies every open-source or pre-existing component it uses, so
that the new work is easy to tell apart from what already existed. Each component keeps its own
license.

## Pre-existing code in this repository

| Component | Where | License | What we did with it |
|-----------|-------|---------|---------------------|
| [cardano-init](https://github.com/input-output-hk/cardano-init) project template | First commit (`b6f9eeb`): `Justfile`s, `AGENTS.md`, `CLAUDE.md`, `devnet/`, the off-chain scaffold, the gift-card example and `on-chain/lib/helpers.ak`, `on-chain/lib/protocol_settings.ak` | Apache-2.0 | Generated as required by the rules. The gift-card example is a template sample, not our work. |

## Libraries and tools

| Component | Used for | License |
|-----------|----------|---------|
| [contracts-library-aiken](https://github.com/input-output-hk/contracts-library-aiken) v0.1.0 (beta) | Settings read helpers (`get_settings_datum`), pluggable authorization (`is_authorized`) | Apache-2.0 |
| [contracts-library](https://github.com/input-output-hk/contracts-library) Settings (`settings_typed`) and smart wallet | Emergency and economic Settings instances; guardian M-of-N credential | Apache-2.0 |
| [@contracts-library/meshjs](https://www.npmjs.com/package/@contracts-library/meshjs) | Deploying and updating Settings off-chain | Apache-2.0 |
| [Aiken](https://aiken-lang.org) compiler and [stdlib](https://github.com/aiken-lang/stdlib) v4.0.0, [fuzz](https://github.com/aiken-lang/fuzz) | On-chain language and standard library | Apache-2.0 |
| [MeshJS](https://meshjs.dev) (`@meshsdk/core`) | Transaction building | Apache-2.0 |
| [Yaci DevKit](https://devkit.yaci.xyz) (`@bloxbean/yaci-devkit`) | Local devnet for end-to-end tests | MIT |
| [React](https://react.dev), [Vite](https://vite.dev) | Frontend | MIT |
| [@noble/hashes](https://github.com/paulmillr/noble-hashes) | Browser/Node `blake2b_256` & `blake2b_224` commitments and Breaker search | MIT |
| [lucide-react](https://lucide.dev) | Frontend UI icons | ISC |
| Blockfrost / Koios | Preprod chain providers (external services, user-supplied key) | – |

## Deployed artifacts we compose with (no code copied)

| Artifact | How we use it |
|----------|---------------|
| [cardanobikes/cardano-quantum-canary](https://github.com/cardanobikes/cardano-quantum-canary) real v2 canary on preprod (policy `742cfbac…145c`) | The rover requires it as a reference input, so a quantum break freezes the rover. We only read their on-chain UTxO. |

## Our work

Everything listed under "Scope" in [`LICENSE`](LICENSE): the First Light
validators (`first_light`, `breaker`, `rover`), their library code and tests,
the specification, and the First Light off-chain, frontend and pitch
material. Licensed under the Business Source License 1.1.

## Prior art (ideas, no code)

Commit-reveal disclosure for bug bounties exists on Ethereum (Hats Finance),
emergency whitehat frameworks exist as SEAL Safe Harbor, and Peter Todd's hash
collision bounties (Bitcoin, 2013) inspired the proof-of-break pause. No code
from these projects is used.

## Music (immersive story)

- **"Infinite Perspective"** by Kevin MacLeod ([incompetech.com](https://incompetech.com)),
  licensed under [Creative Commons Attribution 3.0](https://creativecommons.org/licenses/by/3.0/).
  Edited into a loop for the immersive story (`audio/score.mp3`). Credited in the
  story's last scene.
