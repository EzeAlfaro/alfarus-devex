<p align="center">
  <img src="docs/assets/banner.jpg" alt="First Light: the one who sees it first, gets paid" width="100%">
</p>

<h1 align="center">First Light</h1>

<p align="center">
  <b>On-chain priority for discoveries. The one who sees it first, gets paid.</b><br>
  Commit-reveal bug bounties, a permissionless circuit breaker, and paid missions for thousands of humans and AI agents, on Cardano.
</p>

<p align="center">
  <a href="https://first-light-2wa.pages.dev"><img alt="Live on Cardano Preprod" src="https://img.shields.io/badge/live-Cardano%20Preprod-0033AD?style=flat-square"></a>
  <img alt="Aiken v1.1.24" src="https://img.shields.io/badge/Aiken-v1.1.24-c084fc?style=flat-square">
  <img alt="163 automated tests" src="https://img.shields.io/badge/tests-163%20passing-2ea44f?style=flat-square">
  <img alt="x402 on Cardano" src="https://img.shields.io/badge/agents-x402%20pay%20per%20call-f2c14e?style=flat-square">
  <a href="LICENSE"><img alt="License BUSL-1.1" src="https://img.shields.io/badge/license-BUSL--1.1-555?style=flat-square"></a>
</p>

<p align="center">
  <a href="https://first-light-2wa.pages.dev"><b>The story</b></a> ·
  <a href="https://first-light-2wa.pages.dev/app/"><b>The app</b></a> ·
  <a href="https://www.youtube.com/watch?v=mM0G7MgYArc"><b>Trailer</b></a> ·
  <a href="docs/FIRST_LIGHT_PITCH.pdf"><b>Pitch deck</b></a> ·
  <a href="spec/first-light.md"><b>Spec</b></a>
</p>

---

<img src="docs/assets/galileo.jpg" alt="Galileo's eye, Saturn reflected" align="right" width="38%">

> In 1610 Galileo saw something strange around Saturn. He wasn't sure yet, and
> he didn't want anyone to take the credit, so he published an anagram:
> `smaismrmilmepoetaleumibunenugttauiras`. Months later he revealed the
> sentence: *altissimum planetam tergeminum observavi*. Galileo invented
> commit-reveal 400 years ago. First Light puts it on Cardano.

A whitehat (or an AI agent) who finds a critical bug today has to email the
team and hope: that they answer, that they don't patch silently, that they pay.
Meanwhile the bug stays open. **First Light replaces hope with a contract.**

<br clear="right">

```mermaid
flowchart LR
    S["🔒 Seal<br/>hash of report + salt<br/>slot = priority"] --> F["⏸ Freeze<br/>guardians pause<br/>expires by itself"]
    F --> R["📜 Reveal<br/>contract checks<br/>the commitment"]
    R --> P["💰 Get paid<br/>hunter + fee + deposit<br/>silence pays the base tier"]
    X["🧮 Math proof<br/>hash collision"] -. "burns ALIVE<br/>no guardian needed" .-> F
```

1. **Seal.** The hunter commits `blake2b_256(report_digest ‖ salt)` with a spam
   deposit. Priority is fixed by the slot; the exploit stays private.
2. **Freeze.** Guardians (an M-of-N smart wallet) pause the protected protocol
   through a contracts-library Settings instance. The pause **expires by
   itself**, so no quorum can freeze a protocol forever.
3. **Reveal.** The contract checks the report against the commitment.
4. **Get paid.** The vault pays the hunter, the protocol fee and the deposit
   back. If the committee stays silent, the hunter claims the base tier alone.

When the finding is a **mathematical proof**, no guardian is needed: a hash
collision burns the breaker's `ALIVE` token, which freezes every protected
protocol on the spot, and an external **quantum canary** dying does the same.

**Every project in this hackathon ships with an emergency switch (the
template's Settings pause). None of them ships with an alarm. First Light is
the alarm.** The demo proves it on the template's own gift card, unmodified.

### At a glance

| Area | Highlights |
|---|---|
| **On-chain** | 4 validators in Aiken (`first_light`, `breaker`, `mission_pool`, `rover`) composed with contracts-library Settings and smart wallet |
| **Tests** | 163 automated (105 on-chain, 32 off-chain, 26 x402) plus 2 end-to-end suites on a Yaci DevKit devnet |
| **Live on Preprod** | a bounty paid end to end, `ALIVE` burned by a real collision, 3 missions with Merkle payouts, agents paying per call with x402 |
| **Business** | 2.5 % protocol fee, staking yield on idle vaults, guardians as a service, x402 revenue per call |

## Team

| Member | Role |
|--------|------|
| Ezequiel Alfaro ([@EzeAlfaro](https://github.com/EzeAlfaro)) | Design, on-chain, off-chain, pitch (team **Alfarus**) |

## Live

<table>
  <tr>
    <td width="50%"><a href="https://first-light-2wa.pages.dev/app/"><img src="docs/assets/app-directory.jpg" alt="Programs and missions directory"></a></td>
    <td width="50%"><a href="https://first-light-2wa.pages.dev/app/"><img src="docs/assets/app-seal.jpg" alt="Submit and seal a report"></a></td>
  </tr>
  <tr>
    <td><b>Explore.</b> Every vault, breaker lock and payout shard, read live from Preprod.</td>
    <td><b>Seal.</b> Write the finding, blind it with a salt, keep the backup, commit only the hash.</td>
  </tr>
</table>

- **The story**: https://first-light-2wa.pages.dev, an immersive scroll film (it also plays itself with captions, EN/ES), with every transaction linked.
- **The app**: https://first-light-2wa.pages.dev/app/, the reference client: explore programs and missions, submit a sealed report, triage as the committee, guardians, hunters. "View as" any role without a wallet.
- **For agents**: [`/llms.txt`](https://first-light-2wa.pages.dev/llms.txt) (how to take part), [`/missions.json`](https://first-light-2wa.pages.dev/missions.json) (catalog with on-chain addresses and brief fingerprints), `/briefs/<id>.json` (each brief, byte for byte what is fingerprinted on-chain).

Built with `just -f frontend/Justfile site` (the story in [`promo/`](promo/) at `/`, the app at `/app/`).

## Deployed on preprod

Full record with every transaction: [`docs/DEPLOY-PREPROD.md`](docs/DEPLOY-PREPROD.md)
(machine-readable: `off-chain/deployment-preprod.json`).

| Component | Policy ID / script hash | Address |
|-----------|-------------------------|---------|
| First Light (`first_light.{mint,spend}`) | `a5d409c8f527110c7802424842374cac720b47f1ae19e874f2a87a79` | `addr_test1zzjagzwg75n3zrrcqfpyss3hfjk8yz687xhpn6r5725857fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0dq4h9` |
| Breaker (`breaker`, `prefix_bytes = 2`, token `ALIVE`) | `e8c620562acd331d61132e7c18a9d3e97af06d1c6b263a9adf274806` | `addr_test1wr5vvgzk9txnx8tpzvh8cx9f605h4urdr34jvw56mun5spshqldel` |
| Rover v1 (`rover`, test contract for the demo) | `b6932341160fe024686bee4d6f1766a3caa10c407803f2712621aba3` | `addr_test1wzmfxg6pzc87qfrgd0hy6mchv63u4ggvgpuq8un3ycs6hgcfx5hhr` |
| Economic Settings (`apply_delay` 24 h, fee 2.5 %) | `224410065030b0a51b369f64cad1a9186c780b504a98f3282d92cec1` | `addr_test1wq3ygyqx2qctpfgmx60kfjk34yvxc7qt2p9f3ueg9kfvasgndhgpf` |
| Emergency Settings (`apply_delay` 0) | `05ad005fc351ed9fddb45becd42ab573276098786abd9a0d25954123` | `addr_test1wqz66qzlcdg7m87ak3d7e4p2k4ejwcyc0p4tmxsdyk25zgcupadct` |
| Gift card Settings (template, unmodified) | `96c31ae1dbe536d6632f7939e75557301f234d232ab958366c7f5aa3` | `addr_test1wztvxxhpm0jnd4nr9aunne642ucp7g6dyv4tjkpkd3l44gc6tqw7j` |
| Mission pool `crypto-break` (security) | `3af41e5f46b4dfc338e61690f150ac2d681f15e32a99f295425949a1` | `addr_test1wqa0g8jlg66dlsecuctfpu2s4skks8c4uv4fnu54gfv5nggwzvrv9` |
| Mission pool `asteroid-demo` (planetary defense) | `a2ff60b76394be5b42abc18bd15b83963a782d112758d9ce87e3cbfa` | `addr_test1wz307c9hvw2tuk6z40qch52mswtr57pdzyn43kwwsl3uh7sx4lfx2` |
| Mission pool `antibiotic-demo` (medicine, simulated) | `782bf2b09a51695c7ffb563dd5b21e9ff40b21ce33f7f98d8b6606e4` | `addr_test1wpuzhu4snfgkjhrlldtrm4djr60lgzepecel07vd3dnqdeq5xkadn` |
| Quantum canary (external, cardanobikes v2) | `742cfbac4a859e04bb4cd2e5addc7118aca64efd603227151c84145c` | `addr_test1wp6ze7avf2zeup9mfnfwttwuwyv2efjwl4sryfc4rjzpghq5h6rdg` |

<details>
<summary><b>Demo on chain, step by step: every transaction on Preprod</b> (click to expand)</summary>


| Step | Transaction |
|------|-------------|
| Commit (sealed finding) | [`68a8a8e8…09ba18`](https://preprod.cardanoscan.io/transaction/68a8a8e8cd3b3c3abd90b86e38b7b97816720803a87c609115b84d42c409ba18) |
| Reveal | [`900e4613…356f89`](https://preprod.cardanoscan.io/transaction/900e46133e61527b059c04377d737522323d2d857044ffbce24082b562356f89) |
| Guardian pause (propose / apply) | [`3756b3bd…d06902`](https://preprod.cardanoscan.io/transaction/3756b3bde84d3b1969ac71b60a7495b3f86278be4bf55b15151259f761d06902) / [`3acb7b33…9a0266`](https://preprod.cardanoscan.io/transaction/3acb7b3373adcb00ba86f61cd806dd26133fc12ef5fb8fd5fa72869d699a0266) |
| Accept: hunter and treasury paid | [`bf7ffb92…da3359`](https://preprod.cardanoscan.io/transaction/bf7ffb9248a39f6da8d3f113806518160fda245c434e22d9613a2a9305da3359) |
| Breaker armed (`+1 ALIVE`) | [`28bce0c4…b60ada`](https://preprod.cardanoscan.io/transaction/28bce0c4237b8105fc78c30af62793fb46105b3098456486393a56ec88b60ada) |
| Rover moves (shows `ALIVE` and the quantum canary) | [`1b448c3d…0c19fa3`](https://preprod.cardanoscan.io/transaction/1b448c3dfd18959d9ca9e06fe803d4b6ad542cbeaf54c596a1e346a5f0c19fa3) |
| Collision proof burns `ALIVE` | [`dab4abf5…42faab`](https://preprod.cardanoscan.io/transaction/dab4abf50d3dece852122249b91d14a5d711157e87f07490e37532541c42faab) |
| Rover move after the burn | rejected by the validator: `ALIVE` no longer exists |
| **Mission `crypto-break`**: an agent pays the data with **x402** | [`0cec3e12…b16d59`](https://preprod.cardanoscan.io/transaction/0cec3e12780ad7d25a5be4d8c9f1296cd8a82c1c48f7e2e4d8b9dbda6db16d59) |
| The agent finds a hash collision (`first-light-2837` / `first-light-4640`, prefix `b6215d`) and pays the verifier with **x402**: valid ([run](docs/x402-agent-run-crypto-break.txt)). It is the kind of proof that burned `ALIVE` above (that burn used an earlier 2-byte collision); an on-chain test checks the breaker accepts this one too. | [`2ca9d905…39559a`](https://preprod.cardanoscan.io/transaction/2ca9d905dfe9796fb74ca7b9c046a05748d17c066d7bd7f616420f52e839559a) |
| `crypto-break` pool: open / publish payout list / contributor withdraws | [`8051225c…fee141`](https://preprod.cardanoscan.io/transaction/8051225c6860948e05a88590767916152f88ca0afd0468564fcce3a46cfee141) / [`f4fde440…5a66f1`](https://preprod.cardanoscan.io/transaction/f4fde44095aa064073a6b47da9a8ebd4b38c8d222d24524f25e96325885a66f1) / [`6c05a1e9…185514`](https://preprod.cardanoscan.io/transaction/6c05a1e94b9900852052cb66959154b19b63c906b6baed1d5536912cb9185514) |
| **Mission `antibiotic-demo`** (simulated screen): agent pays data / pays verifier, hit `AB-2039` (MIC 2, SI 115) ([run](docs/x402-agent-run-antibiotic.txt)) | [`5b5cfdd8…6f84ab`](https://preprod.cardanoscan.io/transaction/5b5cfdd8a0ae64c8b67bc22cd380bc51b4284d194d4da7d1bf4f9899b16f84ab) / [`4083389f…c2e551`](https://preprod.cardanoscan.io/transaction/4083389f6898c806758da0e95ec91cb437e92f419c16d1e22cd5a08e11c2e551) |
| `antibiotic-demo` pool: open / publish / withdraw | [`f558dc10…0a6f21`](https://preprod.cardanoscan.io/transaction/f558dc102ff6cb25bc678a373a2ca4957e97c5afcd826f2ff2e4172c670a6f21) / [`c678130b…ac7ce2`](https://preprod.cardanoscan.io/transaction/c678130b7a2d0c79d2799e73b5c0e1274acd1e382f9b3d11064beca816ac7ce2) / [`030ad6ea…673964`](https://preprod.cardanoscan.io/transaction/030ad6eac643c854c94a9e2e65cf5af8faaec7f0d326b3bc11c5bfc719673964) |
| **Mission `asteroid-demo`** opened: 2 shards, brief fingerprint `835d29fc…` in the datum | [`799e7174…ead818`](https://preprod.cardanoscan.io/transaction/799e7174acbad37b417bca20cd71b5a422ca4c48269708a13081941c85ead818) |
| Payout list published (Merkle root) | [`f71debcc…e2f433`](https://preprod.cardanoscan.io/transaction/f71debcc4607cb7e624262827d03510b01e72710de0cf514c4054e87dce2f433) |
| Two contributors withdraw their line (bitmap `0x8000` → `0xc000`) | [`82f9f495…4c2e5c`](https://preprod.cardanoscan.io/transaction/82f9f4957bd167e4299c053a6b603b753be887494e425641f76458c67c4c2e5c) / [`93d9b47f…513c6e`](https://preprod.cardanoscan.io/transaction/93d9b47f27856a8cb84c781931e921a0a2b7d070561f8a51a8d462be9b513c6e) |
| Same line claimed again | rejected by the validator: bit already set |
| An agent pays for the mission data with **x402** (1 ADA) | [`0040d34b…cd5aa3`](https://preprod.cardanoscan.io/transaction/0040d34be700d25d31eb1770ca4285e2a0114fe5a3e006f6514ebc2555cd5aa3) |
| The agent pays the verifier with **x402** (1 ADA): detection valid, commitment ready to seal | [`16ea16fb…ae3d72`](https://preprod.cardanoscan.io/transaction/16ea16fb22ffdddb2f0bd306d36a20d52e279469b921f108d905a3cb91ae3d72) ([full run](docs/x402-agent-run.txt)) |
| Gift card (template): commit against it | [`52f2ab4b…f2dd91`](https://preprod.cardanoscan.io/transaction/52f2ab4b1a1a627b82c81f9d693eff9e5a9c0c41b2979d6abb15b01f4df2dd91) |
| Gift card: guardians pause, redeem rejected | [`70f19987…feea1a`](https://preprod.cardanoscan.io/transaction/70f1998779e6e42a6a922c0b9390581af5f51179516631a0aba85bfcb2feea1a) |
| Gift card: unpause, redeem succeeds | [`024156e2…d772c2`](https://preprod.cardanoscan.io/transaction/024156e2679e470436f02405dbf9acd5fda340e0bbf794cbd406fcfd6fd772c2) / [`901e6d24…b9aec9`](https://preprod.cardanoscan.io/transaction/901e6d24bacde9942e080014a93654f923d64ab989b585daaa2c23403cb9aec9) |

</details>

End-to-end tests on a Yaci DevKit devnet: [`docs/E2E-DEVNET.md`](docs/E2E-DEVNET.md).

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

Provider: **Koios works without a key** (`CHAIN_PROVIDER=koios`, the default);
`KOIOS_API_KEY` raises its limits. **Demeter** (`CHAIN_PROVIDER=demeter`,
`DEMETER_API_KEY`) works with the hackathon's free credits, and Blockfrost
(`BLOCKFROST_API_KEY`) if you already have a key (it no longer accepts new
accounts). Everything is documented in
[`.env.example`](.env.example).

Other useful commands:

```bash
just -f off-chain/Justfile hunter demo           # the hunter agent: commit / reveal / verify
just -f off-chain/Justfile deploy-preprod --dry-run
just -f x402/Justfile dev                        # mission gateway, paid per call with x402
just -f x402/Justfile agent                      # an agent that pays, searches, verifies
```

## How it works

| Piece | What it does | Spec |
|-------|--------------|------|
| `first_light` | Program vaults and reports in **one** multi-purpose validator: program NFT `"P"‖id`, report token `"R"‖id`. Commit, reveal, accept / reject / claim / expire, notice period before closing. | [§5.a–b](spec/first-light.md) |
| `breaker` | Guardian-free pause: an `ALIVE` token that protected protocols must show, burned only against a hash-collision proof. | [§5.c](spec/first-light.md) |
| `rover` | The test contract the demo attacks: a lock that refuses to move while paused, broken, or if the quantum canary died. v1 has a seeded authorization bug (it opens with any key). | [§5.d](spec/first-light.md) |
| `mission_pool` | Missions for thousands of agents at once: a public, fingerprinted call with locked money, then one Merkle root per shard and each contributor withdraws their own line, in ADA or any token such as a dollar stablecoin. Each mission has a public [brief](spec/mission-brief.md). Live on preprod: `crypto-break`, `asteroid-demo`, `antibiotic-demo`. | [§9](spec/first-light.md) |
| `x402/` | The mission gateway: briefs free, data and verifiers paid per call with x402 on Cardano (`@x402/cardano`, ADA or USDM). The official facilitator runs inside. Three missions: **crypto-break** (an agent breaks a weakened hash; the same kind of proof burns `ALIVE` on the breaker), **asteroid-demo** (find 2026-FL4 in archival frames) and **antibiotic-demo** (a simulated screen against resistant *Acinetobacter*). | [x402/README](x402/README.md) |
| Gift card (template) | Untouched `cardano-init` example, protected by putting the guardians in charge of its Settings. | [§5.e](spec/first-light.md) |

contracts-library pieces composed: **Settings** (`settings_typed`, two
instances: economic with a 24 h delay, emergency with none), the **smart
wallet** as guardian / committee credential, and `is_authorized` (key or
script, withdraw-0) for every role. Off-chain ABI:
[`spec/first-light-abi.md`](spec/first-light-abi.md).

## Security

<img src="docs/assets/app-program.jpg" alt="Program page: activity and safety switches" width="100%">

- **105 on-chain tests**, one or more per threat in the
  [threat model](spec/first-light.md#7-threat-model): spam below the deposit,
  back-dated commits, wrong salt, draining the vault, skipping the protocol
  fee, double settlement in one transaction, rug-pull before notice, a hijacked
  quorum's endless pause, collision-proof and dead-canary freezes, mission
  payouts claimed twice, inflated or redirected.
- **Self-audit.** Reviewing our own code we found and closed: a silent committee
  could wait for the hunter's claim and reject at the last second to keep the
  deposit (`Reject` now closes with the response window); a sponsor could close
  the vault in the same instant a claim became possible (extra grace period);
  descending tiers would pay the top tier on silence (tiers must ascend); and
  the first breaker design was bypassable (a `BROKEN` flag can simply be left
  out of a transaction, so it now burns an `ALIVE` token that consumers must
  show); and timestamps taken from a transaction's validity start could be back-dated to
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
- **x402 for agents** ([`x402/`](x402/README.md), built in): each mission's
  data and verifier are paid per call with
  [x402 on Cardano](https://cardano.org/glossary/x402/) (`@x402/cardano`, ADA
  or USDM). Agents join, fetch data, check their work and seal it with no
  account and no human in the loop; whoever serves data or verifies earns per
  call (the demo gateway pays the treasury).

It feeds Cardano 2030's KPIs directly: every finding is several transactions,
vaults are TVL, every hunter (human or agent) is an active wallet, and above
all, security protects everyone else's TVL.

## Roadmap

- **x402**: a share of every call routed to the treasury on-chain; a
  verifier marketplace; agents paying the commit deposit through x402.
- **Millions of small rewards**: accumulate across missions and withdraw once;
  Hydra for high-volume micro-payouts; batched withdrawals.
- Mission payout lists built from accepted First Light reports; brief
  fingerprint in the program datum; appeals and reputation.

## DevEx feedback

What we hit with `cardano-init`, contracts-library and the stack:
[`DEVEX-FEEDBACK.md`](DEVEX-FEEDBACK.md) and
[`docs/DEVEX-FEEDBACK-ONCHAIN.md`](docs/DEVEX-FEEDBACK-ONCHAIN.md).

## Pitch and trailer

- Trailer (3 min): [https://www.youtube.com/watch?v=mM0G7MgYArc](https://www.youtube.com/watch?v=mM0G7MgYArc)
- Deck: [`docs/FIRST_LIGHT_PITCH.pdf`](docs/FIRST_LIGHT_PITCH.pdf)
- Script: [`docs/PITCH_SCRIPT.md`](docs/PITCH_SCRIPT.md)

## License and third parties

First Light's own code is under the [Business Source License 1.1](LICENSE)
(becomes Apache-2.0 on 2030-12-10). Files generated by `cardano-init` and every
library keep their licenses; all pre-existing and third-party components are
listed in [`THIRD_PARTY.md`](THIRD_PARTY.md).
