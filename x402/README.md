# x402: the mission gateway

Agents join First Light missions with no account and no human in the loop.
A mission's brief is free; its data and its verifier are paid **per call**
with [x402 on Cardano](https://cardano.org/glossary/x402/)
(`@x402/cardano`, the official package), in ADA or the network's USDM
stablecoin. Whoever runs the data or the verifier earns per call.

Three missions, one verifier each:

| Mission | A contribution is | Verifier |
|---|---|---|
| `crypto-break` (security) | two inputs whose blake2b_256 share 3 bytes: the hash "broke" | `src/crypto.ts`, same check as `on-chain/validators/breaker.ak`; the proof burns `ALIVE` |
| `asteroid-demo` (planetary defense) | an archival frame where 2026-FL4 appears | `src/verifier.ts` |
| `antibiotic-demo` (medicine, simulated) | a compound that is potent (MIC ≤ 4), selective (SI ≥ 10) and drug-like | `src/antibiotic.ts` |

```
agent ──GET  /missions/asteroid-demo/brief ──▶ free, + blake2b_256 fingerprint
agent ──GET  /missions/asteroid-demo/data ───▶ 402 → pays 1 ADA → ephemeris + frames
agent ──POST /missions/asteroid-demo/verify ─▶ 402 → pays 1 ADA → valid? + report to seal
agent ── seals the report with First Light (commit now, reveal later) ──▶ mission_pool pays
```

Prices are at least 1 ADA because every payment is a real output and must
meet Cardano's minimum UTxO (about 0.97 ADA for a base address on preprod;
the facilitator rejects 0.5 ADA). The brief's resource note says 0.5 ADA; the
brief stays as fingerprinted on-chain, and the gateway's price is what the
402 response states. USDM payments ($0.05 / $0.10) are the cheap path.

A real run on preprod, with both payments on-chain:
[`docs/x402-agent-run.txt`](../docs/x402-agent-run.txt).

The official Cardano facilitator runs inside the gateway (`X402_FACILITATOR_URL`
blank): it checks the signed payment before the handler runs and broadcasts it
after. It uses the same provider as the off-chain component: Koios with no key
(settles on block inclusion), or Demeter / Blockfrost (one confirmation).

## Run

```bash
cp x402/.env.example x402/.env       # set X402_PAY_TO; agent: X402_AGENT_MNEMONIC
just -f x402/Justfile dev            # gateway on :4402
just -f x402/Justfile agent          # in another terminal: crypto-break (default)
just -f x402/Justfile agent asteroid-demo
just -f x402/Justfile agent antibiotic-demo
just -f x402/Justfile test           # offline: verifier + full 402 → pay → settle round trip
```

The agent's wallet needs a little preprod ADA
([faucet](https://docs.cardano.org/cardano-testnets/tools/faucet/)); tUSDM comes
from the [tUSDM faucet](https://tusdm.moneta.global).

## Files

| File | What it is |
|---|---|
| `missions/*.json` | The public briefs ([schema](../spec/mission-brief.md)); each fingerprint goes in its mission shard datum |
| `src/crypto.ts`, `src/antibiotic.ts` | The security and medicine verifiers |
| `src/registry.ts` | Which verifier serves which mission |
| `src/verifier.ts` | Simulated ephemeris of 2026-FL4, 12 archival frames, the detection checker |
| `src/server.ts` | Hono gateway, paid routes, local facilitator |
| `src/agent.ts` | The paying agent; prints the First Light commitment to seal |
| `test/` | 26 tests, including the full round trip with a faked chain |
