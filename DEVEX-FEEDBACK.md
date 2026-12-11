# DevEx Feedback — `cardano-init` & `ContractsLibrary` (First Light / `alfarus-devex`)

This document records concrete developer-experience friction encountered while building **First Light** (`alfarus-devex`) on Windows 11 with `cardano-init` (Aiken + MeshJS + Yaci DevKit + `contracts-library` v0.2.0).

> **On-chain feedback (Aiken & `contracts-library`):** See [`docs/DEVEX-FEEDBACK-ONCHAIN.md`](docs/DEVEX-FEEDBACK-ONCHAIN.md) for 10 additional findings from the validator side (single `apply_delay` per Settings instance, non-expiring `pause_protocol`, proxy domain blocking, and silent unused `let` bindings in Aiken).

---

## Summary Table

| # | Area | Severity | Summary | Status in `alfarus-devex` |
|---|------|----------|---------|---------------------------|
| 1 | Network Defaults | High | `cardano-init` generates `.env` and `off-chain` defaults for `preview` instead of `preprod` | Switched default to `preprod` + added root `.env.example` |
| 2 | Chain Provider Lock-in | High | `off-chain` template hardwires `DEMETER_API_KEY` and ignores official Blockfrost project IDs & keyless Koios | Added Blockfrost (`BLOCKFROST_API_KEY`) + Koios (`KOIOS_API_KEY` / `CHAIN_PROVIDER=koios`) |
| 3 | Missing Frontend Scaffold | Medium | `cardano-init` scaffolds `on-chain/`, `off-chain/`, and `devnet/`, with no `frontend/` role or browser dashboard | Added Vite + React + TS `frontend/` with `just frontend` |
| 4 | Windows Toolchain & `Justfile` Ergonomics | High | Missing `aiken`/`just`/`yaci-devkit` binaries and POSIX-only shell syntax inside generated `Justfile`s | Documented workarounds + kept npm scripts directly runnable |
| 5 | Blueprint Coupling & `@contracts-library/meshjs` `minUtxoLovelace` | Medium | `launchParts` defaults `minUtxoLovelace` to `1_500_000n` (fails for `EconomicSettings` holding a Bech32 `Address`: needs `1_508_500` lovelace) | Passed `minUtxoLovelace: 2_500_000n` in `launchEconomicSettings` & `launchEmergencySettings` |

---

## Detailed Findings

### 1. `cardano-init` generates for `preview` instead of `preprod`
- **Observed behavior:**
  - Root `.env` is generated with `CARDANO_NETWORK=preview`.
  - `off-chain/src/node.ts` falls back to `"preview"` in two places (`process.env.CARDANO_NETWORK ?? "preview"` and when validating `NETWORK_IDS`).
  - `README.md` explicitly documents the generated project as targeting `preview`.
- **Why it creates friction:**
  - Ecosystem hackathons, public test faucets, and explorer links (`preprod.cardanoscan.io`, `preprod.koios.rest`, Blockfrost Preprod) overwhelmingly standardize on **Preprod** because Preprod mirrors Mainnet epoch/protocol parameters more closely than Preview.
  - A developer who only swaps `BLOCKFROST_API_KEY` with a `preprod...` key without noticing root `.env` (`CARDANO_NETWORK=preview`) gets silent network mismatches or 403/invalid-network failures.
- **Workaround implemented:**
  - Updated `.env` and `off-chain/src/node.ts` to default to `preprod`, and added a root `.env.example` clearly documenting `CARDANO_NETWORK=preprod`.
- **Recommended upstream fix:**
  - Add `--network preprod|preview` flag to `cardano-init` (defaulting to `preprod` for DeFi/hackathon templates) and generate a root `.env.example` alongside `.env`.

---

### 2. `off-chain` template hardwires Demeter (`DEMETER_API_KEY`) instead of Blockfrost or Koios
- **Observed behavior:**
  - `off-chain/.env.example` and `off-chain/src/node.ts` only accept `DEMETER_API_KEY` when `INDEXER_URL` is empty, constructing `https://${apiKey}.cardano-${network}.blockfrost-m1.demeter.run/api/v0`.
  - Passing an official Blockfrost project ID (`preprod...`) into `DEMETER_API_KEY` fails because `node.ts` interpolates it into a Demeter subdomain URL rather than calling `new BlockfrostProvider(projectId)`.
  - There is no support for `KoiosProvider`, even though `@meshsdk/core` ships `KoiosProvider` out of the box and Koios Preprod works **without an API key** for read-only dashboards and lightweight testing.
- **Why it creates friction:**
  - First-time Cardano builders almost universally grab a free **Blockfrost** project ID or test against **Koios** before provisioning a Demeter workspace. Requiring Demeter as the sole non-devnet path creates an unnecessary account/billing wall during onboarding.
- **Workaround implemented:**
  - Refactored `off-chain/src/node.ts` (`loadEnv`, `loadReadOnlyEnv`, `createProvider`) to support:
    1. `INDEXER_URL` → `YaciProvider` (local devnet seam preserved).
    2. `BLOCKFROST_API_KEY` → official `BlockfrostProvider(projectId)`.
    3. `KOIOS_API_KEY` or `CHAIN_PROVIDER=koios` → `KoiosProvider(network, token)`.
    4. `DEMETER_API_KEY` → legacy Demeter URL fallback.
- **Recommended upstream fix:**
  - Ship multi-provider resolution (`BLOCKFROST_API_KEY`, `KOIOS_API_KEY` / keyless Koios, `DEMETER_API_KEY`) in the default `cardano-init` MeshJS template.

---

### 3. No `frontend/` role/scaffold in `cardano-init`
- **Observed behavior:**
  - `cardano-init` scaffolds `on-chain/`, `off-chain/`, and `devnet/`, and explicitly marks `off-chain/src/index.ts` as browser-safe (`"importable from a backend or a frontend"`), yet provides no `frontend/` directory, no `just frontend` target, and no example UI connecting to Preprod or linking tx hashes to Cardanoscan.
- **Why it creates friction:**
  - Every hackathon and production dApp needs a browser UI to inspect UTxOs, display `ContractsLibrary` `Settings` pause state, and render Cardanoscan links. Teams end up wiring Vite/React/Next.js polyfills (`Buffer`, `node:fs` exclusions, explorer URL builders) from scratch under time pressure.
- **Workaround implemented:**
  - Added a standalone `frontend/` Vite + React + TypeScript dashboard wired to `just frontend` in the root `Justfile`, reading live Preprod telemetry via Koios (keyless) or Blockfrost and linking every tx hash/address to `https://preprod.cardanoscan.io`.
- **Recommended upstream fix:**
  - Add an optional `frontend` role (`vite-react` / `nextjs`) to `cardano-init` with pre-wired browser-safe imports from `off-chain` and Preprod explorer helpers.

---

### 4. Windows toolchain gaps (`aiken`, `just`, `yaci-devkit`) and POSIX-only `Justfile` recipes
- **Observed behavior:**
  - On a standard Windows 11 development machine with Git, Node.js, Python, and GitHub CLI installed, none of `aiken`, `just`, or `yaci-devkit` were pre-installed or auto-bootstrapped.
  - Several generated `Justfile` recipes use POSIX-specific shell syntax without `set shell` / cross-platform guards:
    - `off-chain/Justfile`: `@if [ ! -d node_modules ] || [ package.json -nt node_modules ]; then ...; fi` and `@rm -rf node_modules dist`.
    - `on-chain/Justfile`: `@cp -f plutus.json ../blueprint/plutus.json` and `@rm -rf build/`.
    - `devnet/Justfile`: `@sh scripts/devnet-test.sh` and `ps -p` / `pkill`.
- **Why it creates friction:**
  - Even after installing `just` on Windows, `just` defaults to `cmd.exe` / PowerShell unless configured otherwise, causing `[ ! -d ... ]`, `cp -f`, and `rm -rf` recipes to fail immediately on native Windows terminals.
- **Workaround implemented:**
  - Kept standard `npm` scripts (`npm run build`, `npm test`, `npm run hunter`, `npm run dev`) runnable directly without `just`, and used Node/cross-platform scripts in `frontend/Justfile` where appropriate.
- **Recommended upstream fix:**
  - Add `set windows-shell := ["powershell.exe", "-NoLogo", "-Command"]` or delegate file/install checks in `Justfile` recipes to tiny cross-platform `node -e` one-liners, and expand `cardano-init doctor` with one-line `winget` / `scoop` / `cargo` install commands for Windows.

---

### 5. Positive Highlights (What worked well)
- **Clean `blueprint/` + `.env` separation:** Keeping `on-chain/` and `off-chain/` decoupled via `blueprint/plutus.json` and `.env` let two developers/agents work in parallel (`onchain` and `offchain` branches) without blocking each other.
- **`ContractsLibrary` `Settings` integration:** Having `@contracts-library/meshjs` provide `launchParts`, `proposeParts`, and `applyParts` out of the box saved significant boilerplate for the emergency pause mechanism.
- **`hasBundledBlueprint()` graceful degradation:** Checking for `bundledBlueprint !== null` allows off-chain tests and CLI tooling to run and degrade gracefully even before the final `on-chain/plutus.json` is built.
