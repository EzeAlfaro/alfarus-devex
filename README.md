# First Light

**On-chain priority for discoveries. The one who sees it first, gets paid.**

> In 1610 Galileo saw something strange around Saturn. He wasn't sure yet, and
> he didn't want anyone to take the credit, so he published an anagram:
> `smaismrmilmepoetaleumibunenugttauiras`. Months later he revealed the
> sentence. Galileo invented commit-reveal 400 years ago. First Light puts it
> on Cardano.

First Light is a bug-bounty protocol and, more generally, a registry of
priority for any discovery, built on `cardano-init` and IOG's
contracts-library for the **Cardano DevX Hackathon 2026**.

A whitehat (or an AI agent) who finds a critical bug today has to email the
team and hope: that they answer, that they don't patch silently, that they pay.
Meanwhile the bug stays open. First Light replaces hope with a contract:

1. **Seal.** The hunter commits `blake2b_256(report_digest ‖ salt)` with a spam
   deposit. Priority is fixed by the slot; the exploit stays private.
2. **Freeze.** Guardians (an M-of-N smart wallet) pause the protected protocol
   through a contracts-library Settings instance. The pause **expires by
   itself**, so no quorum can freeze a protocol forever.
3. **Reveal.** The contract checks the report against the commitment.
4. **Get paid.** The vault pays the hunter, the protocol fee and the deposit
   back. If the committee stays silent, the hunter claims the base tier alone.

And when the finding is a **mathematical proof**, no guardian is needed: a
hash collision mints a `BROKEN` token that freezes the protocol on the spot,
and an external **quantum canary** dying does the same.

**Every project in this hackathon ships with an emergency switch (the
template's Settings pause). None of them ships with an alarm. First Light is
the alarm.** The demo proves it on the template's own gift card, unmodified.

## Team

| Member | Role |
|--------|------|
| Eze Alfaro ([@EzeAlfaro](https://github.com/EzeAlfaro)) | Design, on-chain, off-chain, pitch (team **Alfarus**) |

## Deployed on preprod

Full record with every transaction: [`docs/DEPLOY-PREPROD.md`](docs/DEPLOY-PREPROD.md)
(machine-readable: `off-chain/deployment-preprod.json`).

| Component | Policy ID / script hash | Address |
|-----------|-------------------------|---------|
| First Light (`first_light.{mint,spend}`) | `9e785e49e930080be4b23b49ea4bac0e66eee3c80ff8a26655ded0c0` | `addr_test1zz08shjfaycqszlykga5n6jt4s8xdmhreq8l3gnx2h0dpspwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hqjulmxa` |
| Breaker (`breaker`, `prefix_bytes = 2`) | `725ce74b04cea5f49b323dd36a84ade42841ff846e4ecb0725ba9707` | `addr_test1wpe9ee6tqn82taymxg7ax65y4hjzss0ls3hyajc8ykafwpc3cdhw6` |
| Rover v1 (`rover`, demo protocol) | `bee81e4dcee35ccb6e281cf0b29c0302ad21f1c8a87add2c5ed3a7cc` | `addr_test1wzlws8jdem34ejmw9qw0pv5uqvp26g03ez584hfvtmf60nqq0uhqw` |
| Economic Settings (`apply_delay` 24 h, fee 2.5 %) | `eecad37d390992b5e29bcd372989dcafa6e57bf596026a05dc0ce748` | `addr_test1wrhv45ma8yye9d0zn0xnw2vfmjh6detm7ktqy6s9msxwwjqx59yff` |
| Emergency Settings (`apply_delay` 0) | `28798ba652f4aed02340760f86c2a2481c3418e133024d88710c86be` | `addr_test1wq58nzax2t62a5prgpmqlpkz5fypcdqcuyesynvgwyxgd0scf0elz` |
| Gift card Settings (template, unmodified) | `5510291ce9f5f26a5e1695c1664be3e3cdd3f535ad125daa4a129f88` | `addr_test1wp23q2gua86ly6j7z62uzejtu03um5l4xkk3yhd2fgfflzqd65220` |
| Quantum canary (external, cardanobikes v2) | `742cfbac4a859e04bb4cd2e5addc7118aca64efd603227151c84145c` | `addr_test1wp6ze7avf2zeup9mfnfwttwuwyv2efjwl4sryfc4rjzpghq5h6rdg` |

Demo on chain, step by step: commit → reveal → guardian pause → accept (hunter
and treasury paid) → `BROKEN` minted → gift card frozen (redeem rejected) →
unpaused → redeemed. Links in `docs/DEPLOY-PREPROD.md`.

## Quick start

Requirements: [`just`](https://just.systems), Node 20+, [Aiken](https://aiken-lang.org)
v1.1.24, and for end-to-end tests [Yaci DevKit](https://devkit.yaci.xyz)
(`npm i -g @bloxbean/yaci-devkit`, Linux/macOS or WSL).

```bash
cp .env.example .env          # preprod provider settings (see below)
just build                    # blueprint + off-chain library
just test                     # validators, off-chain and devnet end-to-end tests
just frontend                 # the dashboard against preprod: http://localhost:5173
```

**Single command for the frontend: `just frontend`.**

Provider: **Koios works without a key** (`CHAIN_PROVIDER=koios`); add
`KOIOS_API_KEY` for higher limits, or `BLOCKFROST_API_KEY` if you already have
one (Blockfrost no longer accepts new accounts). Everything is documented in
[`.env.example`](.env.example).

Other useful commands:

```bash
just -f off-chain/Justfile hunter demo           # the hunter agent: commit / reveal / verify
just -f off-chain/Justfile deploy-preprod --dry-run
```

## How it works

| Piece | What it does | Spec |
|-------|--------------|------|
| `first_light` | Program vaults and reports in **one** multi-purpose validator: program NFT `"P"‖id`, report token `"R"‖id`. Commit, reveal, accept / reject / claim / expire, notice period before closing. | [§5.a–b](spec/first-light.md) |
| `breaker` | Guardian-free pause: mints a permanent `BROKEN` token only against a hash-collision proof. | [§5.c](spec/first-light.md) |
| `rover` | The demo protocol: a rover on Mars that refuses to move while paused, broken, or if the quantum canary died. v1 has a seeded authorization bug. | [§5.d](spec/first-light.md) |
| Gift card (template) | Untouched `cardano-init` example, protected by putting the guardians in charge of its Settings. | [§5.e](spec/first-light.md) |

contracts-library pieces composed: **Settings** (`settings_typed`, two
instances: economic with a 24 h delay, emergency with none), the **smart
wallet** as guardian / committee credential, and `is_authorized` (key or
script, withdraw-0) for every role. Off-chain ABI:
[`spec/first-light-abi.md`](spec/first-light-abi.md).

## Security

- **75 on-chain tests**, one or more per threat in the
  [threat model](spec/first-light.md#7-threat-model): spam below the deposit,
  back-dated commits, wrong salt, draining the vault, skipping the protocol
  fee, double settlement in one transaction, rug-pull before notice, a hijacked
  quorum's endless pause, BROKEN and dead-canary freezes.
- **Self-audit.** Reviewing our own code we found and closed: a silent committee
  could wait for the hunter's claim and reject at the last second to keep the
  deposit (`Reject` now closes with the response window); a sponsor could close
  the vault in the same instant a claim became possible (extra grace period);
  descending tiers would pay the top tier on silence (tiers must ascend); and
  timestamps taken from a transaction's validity start could be back-dated to
  fake priority, skip the committee or skip the closing notice (time-recording
  transactions now need a validity window of at most 20 minutes). Each fix has a
  failing-attack test.
- **DDoS of pause requests is impossible by design:** a commit never pauses
  anything; pausing needs the guardian quorum or a valid mathematical proof.
- Known limitation: a protocol fee below Cardano's minimum UTxO (~1 ADA) can't
  be sent alone; the transaction builder tops it up (never from the vault).

## Business model

- **Protocol fee** on every bounty paid, enforced by the contract and read from
  the economic Settings (Immunefi's model, 10 % there; 2.5 % in the demo).
- **Staking of idle bounties**: vault addresses carry a staking credential, so
  bounties earn delegation rewards while they wait (shared with sponsors).
- **Guardian as a service**: a 24/7 SOC seat in the M-of-N quorum, monthly.
- **Beyond Cardano DeFi**: any open-source project can fund a bounty settled on
  Cardano; and the same contract registers priority for science (exoplanet
  candidates, pre-registered clinical trials) and for agent **missions**.

It feeds Cardano 2030's KPIs directly: every finding is several transactions,
vaults are TVL, every hunter (human or agent) is an active wallet, and above
all, security protects everyone else's TVL.

## DevEx feedback

What we hit with `cardano-init`, contracts-library and the stack:
[`DEVEX-FEEDBACK.md`](DEVEX-FEEDBACK.md) and
[`docs/DEVEX-FEEDBACK-ONCHAIN.md`](docs/DEVEX-FEEDBACK-ONCHAIN.md).

## Pitch

[`docs/FIRST_LIGHT_PITCH.pdf`](docs/FIRST_LIGHT_PITCH.pdf) ·
script: [`docs/PITCH_SCRIPT.md`](docs/PITCH_SCRIPT.md)

## License and third parties

First Light's own code is under the [Business Source License 1.1](LICENSE)
(becomes Apache-2.0 on 2030-12-10). Files generated by `cardano-init` and every
library keep their licenses; all pre-existing and third-party components are
listed in [`THIRD_PARTY.md`](THIRD_PARTY.md).
