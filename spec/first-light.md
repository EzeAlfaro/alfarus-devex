# First Light — on-chain priority for discoveries

> "smaismrmilmepoetaleumibunenugttauiras" — Galileo, 1610. He published an
> anagram to prove he had seen something first without revealing it. First
> Light does the same on Cardano: seal a finding now, prove priority, get paid
> automatically once it is verified.

## 1. Overview

First Light is a bug-bounty protocol (and, more generally, a registry of
priority for any discovery) built on `cardano-init` and the
contracts-library:

1. A **sponsor** (a protocol team, a science fund) opens a **program**: a vault
   that holds the bounty and the rules (deposit, deadlines, payout tiers).
2. A **hunter** (a person or an AI agent) **commits** a finding: only
   `blake2b_256(report_digest ‖ salt)` goes on-chain, with a spam deposit.
   Priority is fixed by the commit's slot; the exploit stays private.
3. If the finding is critical, the **guardians** (an M-of-N smart wallet)
   **pause** the protected protocol through an *emergency* Settings instance.
   The pause **expires by itself**.
4. The hunter **reveals** `(report_digest, salt)`; the contract checks it
   against the commitment.
5. The **committee** accepts (pays the hunter, the protocol fee, and returns
   the deposit) or rejects (the deposit is slashed into the vault). If the
   committee stays silent past its deadline, the hunter can claim the lowest
   tier on their own.

A second, guardian-free path exists for findings that are **mathematical
proofs**: anyone who presents a hash collision for the configured hash mints a
breaker's single `ALIVE` token to be burned, which freezes every protocol that
requires it.

## 2. Actors

| Actor     | Role |
|-----------|------|
| Sponsor   | Opens and funds a program. Can request closing; closes after a notice period. |
| Hunter    | Commits, reveals, gets paid. Identified by a verification key hash. Can be an AI agent. |
| Committee | Judges revealed reports (`Accept` / `Reject`). Any `Credential`: a key or an M-of-N smart wallet. |
| Guardians | `propose_auth` / `apply_auth` of the **emergency** Settings: write the pause window. |
| Governor  | `propose_auth` / `apply_auth` of the **economic** Settings (fee, treasury), with a long `apply_delay`. |
| Anyone    | Tops up programs, expires stale commits, submits collision proofs. |

## 3. Assets

- **Program NFT**: one-shot token (policy `program_nft`, seed UTxO) that
  identifies a program vault. Its asset name is the program id.
- **Report token**: minted by `report_token` on every valid commit, burned when
  the report settles. It authenticates report UTxOs (a UTxO at the report
  address without it is ignored).
- **ALIVE token**: one per breaker, minted when it is armed and burned only
  against a valid collision proof
  and locked forever at the `breaker` address.
- **Settings NFTs**: one per Settings instance (contracts-library
  `settings_typed`): `emergency` and `economic`.

## 4. Settings (contracts-library, composed)

Two independent instances, because the two kinds of change need opposite
timing:

| Instance  | `current` value | `apply_delay` | Auth |
|-----------|-----------------|---------------|------|
| emergency | `EmergencySettings { window: PauseWindow { paused_at, pause_until } }` | 0 (emergencies cannot wait) | guardians (M-of-N smart wallet) |
| economic  | `EconomicSettings { econ: Economics { fee_bps, treasury } }` | ≥ 24 h (nobody changes fees overnight) | governor |

Both values are single-field records, the shape `settings_typed` requires.

**Pause semantics** (enforced by every consumer, not by Settings):
the protocol is paused at time `t` iff
`paused_at ≤ t < pause_until` **and** `pause_until − paused_at ≤ max_pause`,
where `max_pause` is a consumer parameter. A window longer than `max_pause` is
ignored, so a malicious or compromised guardian quorum cannot freeze the
protocol forever: renewing requires writing a new window, which is public and
attributable on-chain. "Now" is the transaction validity interval: a consumer
treats the protocol as paused if **any** instant of the interval may fall in
the window (it requires a finite upper bound when `t < pause_until` matters).

## 5. Validators

### 5.a `program_nft` (mint) and `program` (spend)

Parameters (`program`): `report_policy`, economic Settings NFT
(`econ_policy`, `econ_name`).

Datum `ProgramDatum`:

| Field | Type | Meaning |
|-------|------|---------|
| `sponsor` | `Credential` | Can request closing and close. |
| `committee` | `Credential` | Judges reports. |
| `min_deposit` | `Int` | Minimum spam deposit (lovelace). |
| `reveal_window` | `Int` | ms after the commit to reveal. |
| `response_window` | `Int` | ms after the reveal for the committee to judge. |
| `tiers` | `List<Int>` | Payout per severity, strictly ascending, enforced at creation (lovelace). Tier 0 is what `Claim` pays. |
| `closing_from` | `Option<Int>` | Set by `RequestClose`; `Close` is allowed only after `closing_from + reveal_window + 2 × response_window` (one extra window of grace so a pending `Claim` always lands first). |

Redeemers: `TopUp`, `Settle`, `RequestClose`, `Close`.

- `TopUp`: the continuing output keeps the NFT and datum, and its lovelace
  only grows.
- `Settle`: exactly one report token is burned in the transaction (so the
  report validator ran and checked every amount). The program output keeps the
  NFT and datum.
- `RequestClose`: signed by `sponsor`; only `closing_from` changes (set to the
  validity lower bound).
- `Close`: signed by `sponsor`, after the notice period (`closing_from + reveal_window + 2 × response_window`); burns the NFT.

### 5.b `report_token` (mint) and `report` (spend)

Datum `ReportDatum`:

| Field | Type | Meaning |
|-------|------|---------|
| `program_id` | `AssetName` | Program NFT asset name. |
| `hunter` | `VerificationKeyHash` | Who gets paid; must sign reveals. |
| `commitment` | `ByteArray` | `blake2b_256(report_digest ‖ salt)`. |
| `severity_claim` | `Int` | Index into `tiers`, informative. |
| `committed_at` | `Int` | Validity lower bound of the commit tx. |
| `reveal` | `Option<Reveal>` | `Reveal { report_digest, revealed_at }` once revealed. |

**Commit** (`report_token` mint, `+1`): the program is a reference input
(found by its NFT, and not closing); exactly one report output at the report
address holds the token, a well-formed datum with `reveal = None`,
`committed_at` equal to the validity lower bound, and at least `min_deposit`
lovelace; the hunter signs.

Spend redeemers:

| Redeemer | Who | When | Effect |
|----------|-----|------|--------|
| `Reveal { report_digest, salt }` | hunter signs | before `committed_at + reveal_window` | `blake2b_256(report_digest ‖ salt) == commitment`; continuing output identical except `reveal = Some(..)` with `revealed_at` = lower bound. |
| `Accept { severity, share_bps }` | committee | revealed | Hunter receives `tiers[severity] × share_bps / 10000` plus the deposit; treasury receives `payout × fee_bps / 10000` (economic Settings); the program output keeps NFT and datum and loses at most `payout + fee`; the report token is burned. |
| `Reject` | committee | revealed, before `revealed_at + response_window` | Deposit goes to the program output (slashed into the bounty); token burned. |
| `Expire` | anyone | not revealed after the deadline | Same as `Reject`. |
| `Claim` | hunter signs | revealed, committee silent past `revealed_at + response_window` | As `Accept` with `severity = 0`, `share_bps = 10000`. |

`share_bps` lets the committee split one bug between co-discoverers or pay a
duplicate a fraction: the basis of multi-agent **missions**.

### 5.c `breaker` (mint + spend): proof-of-break pause

`prefix_bytes` is how many leading bytes of `blake2b_256` must
collide. **Why ALIVE and not BROKEN:** a validator can only see the reference
inputs the transaction builder chose, so it can require a token to be present
but can never prove one is absent; a `BROKEN` token would simply be left out.
The breaker therefore works like a canary (parameters: `seed`, `prefix_bytes`).
`Arm` mints one `ALIVE` (one-shot through `seed`) locked at the breaker.
The ALIVE UTxO can be spent (and ALIVE must be burned) iff the redeemer
carries `(a, b)` with `a ≠ b` and
`take(blake2b_256(a), n) == take(blake2b_256(b), n)`. ALIVE can never leave the
breaker any other way. Once burned, no transaction can show it, so every
consumer that requires it stops, permanently. No guardian, no committee, no
DDoS: without a valid proof nothing happens.

Production would use the full digest (a real break). The demo uses a short
prefix so a collision can be found live.

### 5.d `rover` (spend): the protected demo protocol

A rover on Mars takes commands from a UTxO. Datum `{ x, y, commander }`,
redeemer `Move { dx, dy }`. Every move requires: not paused (emergency
Settings, §4), the breaker's `ALIVE` token among reference inputs, and an external
**canary** still alive: a reference input holding a token of
`canary_policy`. On preprod this is cardanobikes' quantum canary, whose token
is burned if anyone solves the discrete log behind it; from then on no
transaction can show it, so the rover freezes by itself. Version 1 has a
**seeded bug**: it never checks the commander's signature. Version 2 fixes it.

### 5.e The template gift card, unmodified: any project can plug in

`cardano-init` ships every project with a gift card whose `redeem` validator
refuses to release funds while its contracts-library Settings says
`pause_protocol = True`. We keep it **exactly as generated** and deploy its
Settings with `apply_delay = 0` and the **guardians** as `propose_auth` /
`apply_auth`. When a hunter commits a critical finding against it, the
guardians flip `pause_protocol` and the gift card stops. This is the claim "every
project has a switch, First Light is the alarm" shown with zero code changes to
the protected protocol (its pause cannot expire on its own: that is the
template's design; see `docs/DEVEX-FEEDBACK-ONCHAIN.md`).

## 6. Invariants

1. A bounty is paid only for a commitment that existed **before** the reveal,
   and only to the hunter in its datum.
2. Exactly one report settles per transaction (no double satisfaction).
3. The program vault can only lose `payout + fee` per settlement, and only
   when a report token is burned.
4. The sponsor cannot withdraw while a report could still be revealed or
   judged (notice period).
5. A pause never lasts longer than `max_pause` per write, and every write is
   public.
6. `ALIVE` disappears only if someone produced a collision; protected
   protocols require its presence, so they cannot be made to ignore it.

## 7. Threat model

| Threat | Mitigation |
|--------|------------|
| **Spam/DDoS of commits** to drown the committee or force pauses | A commit never pauses anything; pausing needs the guardian quorum. Each commit costs `min_deposit` plus fees and is slashed if not revealed or rejected. |
| Front-running a finding | Only a salted hash is public until reveal. |
| **Back-dated timestamps** (the ledger only bounds the validity start from above) | Every transaction that records a time (commit, reveal, close request) must have a validity interval of at most 20 minutes (`max_validity`), so the recorded lower bound is within 20 minutes of the real time. Without it a hunter could fake priority or skip the committee, and a sponsor could skip the notice period. |
| Copying a revealed report into a new commit | The original commit's slot is earlier; the committee pays priority (and `share_bps` handles honest duplicates). |
| Committee never answers | `Claim` after `response_window` pays the lowest tier, and from then on the committee can no longer `Reject` (no last-second rejection to keep the deposit). |
| Sponsor rug-pulls the bounty | `RequestClose` → notice period → `Close`; the notice includes an extra response window so closing can't race a pending `Claim`. |
| Malicious guardians freeze the protocol | `max_pause` caps each window; writes are public; renewals are visible. |
| A consumer "forgets" a BROKEN flag | Absence can't be enforced on-chain, so the breaker uses the inverse: consumers require the `ALIVE` token as a reference input, which only a collision proof can burn. Found in review; the first design used a BROKEN token and was bypassable. |
| Fake report UTxO without a token | Ignored; settlement requires burning a report token. |
| Wrong/missing datum strands funds | Commits are validated at mint time by `report_token`. |
| Fee changed overnight | Economic Settings has a long `apply_delay`. |

## 8. Revenue (protocol level)

- **Protocol fee** on every payout, read from the economic Settings, paid to
  the treasury in the same transaction.
- **Staking**: program vault addresses carry a staking credential; idle bounty
  ADA earns delegation rewards without touching principal (shared with the
  sponsor, off-chain policy).
- Slashed deposits strengthen the bounty.

## 9. Missions: paying thousands at once

**Scenario.** An asteroid with a possible impact is announced. A space agency
opens a mission: refine the orbit from public telescope data, find every
archival image of the object. Thousands of agents and people work at once,
and all of them must be paid quickly and correctly.

**Validator** `mission_pool(seed)` (`on-chain/validators/mission_pool.ak`).

- **Open** (mint): the committee mints one token per shard (name = 2-byte
  shard index), once through `seed`, each locked at the script with datum
  `MissionShard { brief, currency, root = 0, shard, claimed = 0…0, committee,
  deadline }`. `currency` is `Ada` or `Token { policy, name }` (for example a
  dollar stablecoin); every amount is in it. On a token mission the shard
  never gives away its own ADA and the claimer adds the beneficiary output's
  minimum ADA.
  `brief` is the blake2b_256 of the public mission brief: anyone watching the
  chain sees the call and can check the brief they downloaded is the real one.
- **Fund**: anyone adds ADA; datum unchanged.
- **Publish { root }**: the committee sets the shard's Merkle root once,
  before the deadline. Leaves are `Leaf { index, beneficiary, amount }`,
  hashed as `blake2b_256(0x00 ‖ cbor(leaf))`; nodes as
  `blake2b_256(0x01 ‖ left ‖ right)` (domain separation).
- **ClaimShare { leaf, proof }**: anyone (the agent or a relayer paying the
  fee) withdraws one line: proof rebuilds the root, bit `index` of `claimed`
  was 0 and is now 1 with every other bit unchanged, `beneficiary` receives
  at least `amount`, the shard keeps the rest, before the deadline.
- **Sweep**: after the deadline the committee burns the shard token and takes
  back what nobody claimed.

**Invariants.** One shard input per transaction (an output can't pay two
claims); no line is paid twice (bitmap); nobody can change an amount or a
beneficiary (Merkle proof); only real shards (token) count; the root can't
be replaced once published.

**Throughput.** Claims on one shard queue one per block; shards run in
parallel. 256 shards × one claim per ~20 s block ≈ 10 000 payouts in about
15 minutes. Each line should be above Cardano's minimum UTxO (~1 ADA).

**Brief.** What a mission asks for, how a contribution is checked, and what
it pays: [`mission-brief.md`](mission-brief.md).

**Diffusion.** The chain doesn't push alerts. It gives a call that can't be
censored or faked: the mission is public, its money is visible and locked,
and its brief is fingerprinted. Off-chain relays (indexers, webhooks, agent
networks) amplify it.

**Status.** 26 tests; deployed on preprod as `asteroid-demo` (see
`docs/DEPLOY-PREPROD.md`), with its data and verifier paid per call over x402
(`x402/`). Integration with First
Light reports (a mission's payout list built from accepted reports) is
roadmap.

## 10. Out of scope (hackathon)

Encrypted delivery of the report to the committee (off-chain, as Hats Finance
does) and reputation are roadmap items.
