# End-to-End Devnet Tests (Yaci DevKit)

The First Light end-to-end suite runs live against an ephemeral **Yaci DevKit** local Cardano node + Yaci Store indexer + faucet, wired into `just test` / `just test-integration` via [`devnet/scripts/devnet-test.sh`](../devnet/scripts/devnet-test.sh).

## What is covered

1. **Devnet smoke test (`devnet/integration.test.mjs`)**
   - Verifies Yaci Store Blockfrost-compatible indexing (`blocks/latest`) and confirms all 12 CIP-57 Plutus validators from `blueprint/plutus.json` are ready for deployment.
2. **First Light full protocol E2E (`off-chain/src/first-light.integration.test.ts`)**
   - Mints a local native-script test canary token on the devnet (because the external Preprod `cardanobikes` canary does not exist on a fresh devnet).
   - Deploys **Economic Settings** (`apply_delay = 86_400_000` ms / 24 h, `fee_bps = 500`, treasury output check), **Emergency Settings** (`apply_delay = 0`, `{paused_at, pause_until}`), `first_light(econ)` with staking credential, arms **`breaker(seed, prefix_bytes = 2)`** (`Arm` mints `+1 ALIVE` locked at the breaker address), and deploys `rover(version = 1, emergency_settings, breaker_policy, test_canary_policy, max_pause = 3_600_000)` locked at `(0, 0)`.
   - Verifies that `createProgram` rejects non-ascending `tiers` on-chain (`[20, 10] ADA` fails), then creates a 50 ADA bounty program with strictly ascending tiers `[5, 10, 20] ADA` (tight 3-min validity window `<= 20 min`).
   - Executes `commit` (tier index 2) → `reveal` → `accept`, asserting exact payouts: hunter receives `22+ ADA` (`20 ADA` payout + `2 ADA` deposit return), treasury delta equals `1 ADA` (5% fee), and the program vault retains `29 ADA`.
   - Verifies `rover` movement (`(0,0) -> (1,0)` and `(1,0) -> (1,1)`) when unpaused with the `ALIVE` + canary reference UTxOs, and asserts script rejection when:
     - the canary reference UTxO is omitted,
     - the breaker `ALIVE` reference UTxO is omitted,
     - the Emergency pause window `{paused_at, pause_until}` is active, or
     - a live `breaker(seed, 2)` prefix collision spends the `ALIVE` UTxO (`Proof`) and burns `-1 ALIVE` (`Break`), confirming `findBreakerAliveUtxo()` is `undefined` and `rover` can no longer move.
   - Deploys the **unmodified template `giftcard`** alongside its `ProtocolSettings` (`apply_delay = 0`) and a First Light bounty program protecting it: hunter commits a finding → guardians pause → `redeemGiftCard` fails on-chain → guardians unpause → `redeemGiftCard` succeeds.
3. **Template GiftCard baseline (`off-chain/src/contract.integration.test.ts`)**
   - Deploys `ProtocolSettings` + `GiftCardContract`, verifies pause rejection and post-unpause redemption.
4. **Off-chain unit & ABI tests (`off-chain/src/*.test.ts`)**
   - Validates blueprint loading, 6-parameter `rover` & staking-credential `first_light` script derivation, `EconomicSettings` / `EmergencySettings` datum codecs, `blake2b_256` commitment digest computation, live `breaker(2)` collision generation, Koios/Blockfrost provider resolution, and the `hunter-agent` commit-reveal round-trip.

## How to run

On **Linux (x64)** or **macOS (arm64)** with `just`, `aiken`, and `@bloxbean/yaci-devkit` installed:

```bash
# Full aggregated test suite (build on-chain, Aiken tests, off-chain tests, devnet integration)
just test

# Ephemeral devnet + devnet integration tests only
just test-integration

# Require the devnet to be live (turns graceful skips into hard failures)
CARDANO_INIT_REQUIRE_DEVNET=1 just test-integration
```

`devnet/scripts/devnet-test.sh` exports `INDEXER_URL="http://localhost:8080/api/v1/"` and `YACI_ADMIN_URL="http://localhost:10000"`. [`off-chain/vitest.config.ts`](../off-chain/vitest.config.ts) automatically disables parallel test-file execution (`fileParallelism: false`) whenever `INDEXER_URL` is non-empty so integration files run sequentially against the single local devnet without requiring platform-specific flags.

> On Windows hosts, run `devnet` inside WSL2 Ubuntu (x64 Linux) because `yaci-devkit` does not support native Windows.

## Latest Verified Result (Linux, blueprint commit `675ae9d`)

Executed live on Linux (WSL2 Ubuntu x64) with `yaci-devkit` (`0.12.0`), `INDEXER_URL="http://localhost:8080/api/v1/"`, `YACI_ADMIN_URL="http://localhost:10000"`, and `CARDANO_INIT_REQUIRE_DEVNET=1`, running the unmodified `npm test` script (`vitest run --passWithNoTests`) with zero skips:

- **`devnet/integration.test.mjs`**: passed (block height `35`, slot `1828`, 12 validators loaded)
- **`src/first-light.integration.test.ts`**: 1 passed (`111,446 ms`)
- **`src/first-light.test.ts`**: 7 passed (`160 ms`)
- **`src/contract.integration.test.ts`**: 1 passed (`373,639 ms`)
- **`src/node.test.ts`**: 7 passed (`6 ms`)
- **`src/hunter-agent.test.ts`**: 4 passed (`11 ms`)
- **`src/contract.test.ts`**: 3 passed (`90 ms`)
- **`src/settings.test.ts`**: 6 passed (`71 ms`)
- **Total (`off-chain`)**: **7/7 test files passed, 29/29 tests passed, 0 skipped** (`Duration: 491.52s`).
