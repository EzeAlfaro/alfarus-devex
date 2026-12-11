# Mission brief

A mission is a public call for work with money behind it: a bug bounty, a
search through telescope archives, a clinical question, an asteroid alert.
The chain holds the money and the rules ([`first-light.md`](first-light.md)
§5 and §9). Everything a person or an agent needs to decide whether to join
lives in the **brief**: a JSON file published anywhere (IPFS, GitHub, a web
page). The chain stores only its fingerprint, `blake2b_256` of the exact
bytes, in each mission shard's datum (`brief`). Anyone can check that the
brief they downloaded is the one the money is locked behind; if someone edits
it, the fingerprint no longer matches. First Light programs deployed today
don't carry the fingerprint yet: their brief points to the program id in its
`onchain` section, and adding `brief` to the program datum is roadmap.

## What a participant sees

1. **Find** a mission in a list, filtered by category.
2. **Read** the brief: what counts as a valid contribution, how it is
   checked, what it pays and until when.
3. **Work**, alone or with agents.
4. **Seal** each contribution (commit). From this moment it has a date and
   nobody can copy it, because only its fingerprint is public.
5. **Reveal** it when the brief says, so it can be checked.
6. **Get paid** automatically once it is accepted, or by withdrawing a line
   of the payout list for missions with many contributors.

## Lifecycle

```mermaid
stateDiagram-v2
  [*] --> Open: committee opens, money locked
  Open --> Open: seal / reveal contributions, anyone funds
  Open --> Reviewing: reveal window ends
  Reviewing --> Paying: accepted (or committee silent, so the contributor wins)
  Reviewing --> Open: rejected
  Paying --> Closing: payout list published, contributors withdraw
  Closing --> [*]: deadline passed, unclaimed money back to the funder
```

A mission **cannot be deleted**: nobody can erase it or leave with the money.
It can only be **closed** after a public notice period, and only what nobody
claimed goes back to the funder.

**Judging.** The contract does not understand science or code. It
guarantees who sealed first, that nobody copied, and that the money moves
as promised. Quality is decided by the verifier the brief names: a script
when the result is mechanically checkable (a crash that reproduces, an orbit
that fits, a molecule that docks), or the committee when it needs judgment.
Appeals and reputation are roadmap.

**Who contributed.** A contributor is anyone with a sealed, dated,
revealed contribution that passed verification. Someone who did not seal,
revealed something that doesn't match their seal, arrived later with a
duplicate, or sent noise gets nothing; the deposit makes noise expensive.

## Schema

```json
{
  "schema": "first-light/mission-brief/v1",
  "id": "string, short slug",
  "title": "string",
  "category": "security | science | medicine | planetary-defense | other",
  "summary": "string, two or three sentences",
  "organizer": { "name": "string", "contact": "url or email" },
  "unit": {
    "description": "what one valid contribution is (a 'block' of work)",
    "format": "what the revealed text must contain",
    "duplicates": "first-sealed | split | all"
  },
  "verification": {
    "kind": "script | committee | both",
    "script": "url to the checker, if any",
    "judges": ["name or on-chain credential"],
    "x402": { "url": "verifier endpoint", "price": "integer, smallest unit", "currency": "ADA | <policy id>.<asset name hex>" }
  },
  "rewards": {
    "currency": "ADA | <policy id>.<asset name hex>",
    "tiers": [{ "name": "string", "amount": "integer, smallest unit" }],
    "pool": "integer, total locked"
  },
  "deposit": "integer, ADA lovelace to seal",
  "timeline": {
    "opens": "ISO 8601",
    "reveal_until": "ISO 8601",
    "deadline": "ISO 8601"
  },
  "resources": [{ "label": "string", "url": "repo, dataset, paper", "x402": "optional price per call" }],
  "license": "terms for revealed contributions",
  "onchain": {
    "network": "preprod | mainnet",
    "program_or_pool": "policy id",
    "settings": "emergency / economic Settings policy ids, if any"
  }
}
```

`currency` sets the mission's `Currency` on-chain: `Ada`, or
`Token { policy, name }` for a native token such as a dollar stablecoin, so
a contributor's reward doesn't swing with the market.

`x402` (optional) marks a verifier or a dataset that is paid per
call over HTTP with [x402 on Cardano](https://cardano.org/glossary/x402/)
(`@x402/cardano`). An agent gets `402 Payment Required`, pays in ADA or a
stablecoin, and retries: no account, no API key, no human. Whoever runs the
verifier or serves the data earns per call. The gateway that does this for
`asteroid-demo` is the [`x402/`](../x402/README.md) component. Amounts are always in
the token's smallest unit.

## Examples

### Security: the Mars rover

```json
{
  "schema": "first-light/mission-brief/v1",
  "id": "rover-v1",
  "title": "Break the Mars rover",
  "category": "security",
  "summary": "Find a way to move the rover without the commander's key.",
  "unit": {
    "description": "one vulnerability with a transaction that exploits it",
    "format": "description + unsigned transaction CBOR",
    "duplicates": "first-sealed"
  },
  "verification": { "kind": "both", "script": "replay the transaction on a devnet fork", "judges": ["Alfarus committee"] },
  "rewards": { "currency": "ADA", "tiers": [
    { "name": "low", "amount": 5000000 },
    { "name": "medium", "amount": 25000000 },
    { "name": "critical", "amount": 100000000 } ], "pool": 100000000 },
  "deposit": 2000000,
  "resources": [{ "label": "source", "url": "https://github.com/EzeAlfaro/alfarus-devex" }]
}
```

### Planetary defense: an approaching asteroid

```json
{
  "schema": "first-light/mission-brief/v1",
  "id": "asteroid-demo",
  "title": "Find the object in the archives",
  "category": "planetary-defense",
  "summary": "Pre-discovery images refine the orbit. Each archival detection counts.",
  "unit": {
    "description": "one archival image where the object appears",
    "format": "archive, image id, time, RA/Dec of the detection",
    "duplicates": "first-sealed"
  },
  "verification": { "kind": "script", "script": "checks the detection against the predicted ephemeris" },
  "rewards": { "currency": "<stablecoin policy>.<name>", "tiers": [
    { "name": "detection", "amount": 20000000 } ], "pool": 200000000000 },
  "deposit": 2000000,
  "resources": [{ "label": "ephemeris", "url": "public orbit service" }]
}
```

### Science: a transit in TESS data

```json
{
  "schema": "first-light/mission-brief/v1",
  "id": "tess-candidates",
  "title": "Unannounced transit candidates",
  "category": "science",
  "summary": "Seal a candidate before anyone announces it.",
  "unit": {
    "description": "one transit candidate",
    "format": "TIC id, period, epoch, depth, light-curve plot hash",
    "duplicates": "first-sealed"
  },
  "verification": { "kind": "both", "script": "box least squares re-fit", "judges": ["astronomy committee"] },
  "rewards": { "currency": "ADA", "tiers": [
    { "name": "candidate", "amount": 10000000 },
    { "name": "confirmed", "amount": 200000000 } ], "pool": 1000000000 },
  "deposit": 2000000
}
```

### Medicine: pre-registered trial outcome

```json
{
  "schema": "first-light/mission-brief/v1",
  "id": "trial-preregistration",
  "title": "Seal the primary outcome before unblinding",
  "category": "medicine",
  "summary": "A dated seal proves the outcome was chosen before the data was seen.",
  "unit": {
    "description": "one pre-registered analysis plan",
    "format": "protocol document hash and primary endpoint",
    "duplicates": "all"
  },
  "verification": { "kind": "committee", "judges": ["trial steering committee"] },
  "rewards": { "currency": "ADA", "tiers": [{ "name": "registered", "amount": 5000000 }], "pool": 500000000 },
  "deposit": 2000000
}
```

## Scale

| Contributors | How they are paid |
|---|---|
| Up to a few hundred | One accepted report each, paid by the program (§5) |
| Thousands to tens of thousands | Payout list per shard, each withdraws their line (§9) |
| Millions of small rewards | Roadmap: accumulate across missions and withdraw once; Hydra for high-volume micro-payouts; batched withdrawals |
