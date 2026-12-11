# First Light — off-chain ABI

Companion to [`first-light.md`](first-light.md). Plutus Data encodings for
transaction builders (blueprint: `blueprint/plutus.json`). Times are POSIX
milliseconds. **Commit, reveal and request-close transactions must have a
validity interval of at most 20 minutes** (`upper − lower ≤ 1_200_000`). `Option`: `Some(x) = Constr 0 [x]`, `None = Constr 1 []`.
`Credential`: `VerificationKey(h) = Constr 0 [h]`, `Script(h) = Constr 1 [h]`.

## Validators and parameters

| Blueprint title | Parameters | Notes |
|---|---|---|
| `first_light.first_light.{mint,spend}` | `econ_policy`, `econ_name` | One hash = script address = policy of program NFTs and report tokens. |
| `breaker.breaker.{mint,spend}` | `seed` (OutputReference), `prefix_bytes` | Demo: `prefix_bytes = 2` (a collision is found in a few hundred tries). |
| `rover.rover.spend` | `version`, `emergency_policy`, `emergency_name`, `breaker_policy`, `canary_policy`, `max_pause` | Demo: `version = 1` (seeded bug), `max_pause = 3_600_000`, `canary_policy` = cardanobikes' real v2 quantum canary on preprod: `742cfbac4a859e04bb4cd2e5addc7118aca64efd603227151c84145c` (UTxO `1b057c27…#0`, see their README). |

## Names

- `program_id = blake2b_224(cbor(OutputReference))` where the seed
  `OutputReference = Constr 0 [tx_hash, output_index]`.
- Program NFT: `"P" ‖ program_id`. Report token: `"R" ‖ program_id`.
- `report_digest = blake2b_256(report_utf8)` (only the digest goes on-chain).
- `commitment = blake2b_256(report_digest ‖ salt)`.

## Datums

```
FirstLightDatum = ProgramD  = Constr 0 [ProgramDatum]
                | ReportD   = Constr 1 [ReportDatum]

ProgramDatum = Constr 0 [sponsor: Credential, committee: Credential,
                         min_deposit, reveal_window, response_window,
                         tiers: List<Int>, closing_from: Option<Int>]

ReportDatum  = Constr 0 [program_id, hunter_vkh, commitment, severity_claim,
                         committed_at, reveal: Option<Reveal>]
Reveal       = Constr 0 [report_digest, revealed_at]

RoverState   = Constr 0 [x, y, commander_vkh]
```

Settings `current` values (contracts-library `settings_typed`):

```
EmergencySettings = Constr 0 [ Constr 0 [paused_at, pause_until] ]
EconomicSettings  = Constr 0 [ Constr 0 [fee_bps, treasury: Address] ]
```

Unpaused emergency value: `paused_at = pause_until = 0`.

## Redeemers

```
MintAction (first_light mint):
  CreateProgram = Constr 0 [OutputReference]
  Commit        = Constr 1 [program_id]
  BurnReport    = Constr 2 []
  BurnProgram   = Constr 3 []

SpendAction (first_light spend):
  TopUp 0 | Settle 1 | RequestClose 2 | Close 3
  RevealReport  = Constr 4 [report_digest, salt]
  Accept        = Constr 5 [severity, share_bps]
  Reject 6 | Expire 7 | Claim 8

BreakerAction (breaker mint): Arm = Constr 0 [] | Break = Constr 1 []
Proof (breaker spend) = Constr 0 [first, second]
Move  (rover spend)  = Constr 0 [dx, dy]
```

## Transactions

| Tx | Inputs | Reference inputs | Mint | Outputs | Validity / signers |
|---|---|---|---|---|---|
| Create program | seed UTxO | – | `+1 P‖id` (`CreateProgram`) | program (NFT + bounty, `ProgramD`, `closing_from = None`) | – |
| Top up | program (`TopUp`) | – | – | program, same datum, more lovelace | – |
| Commit | hunter funds | program | `+1 R‖id` (`Commit`) | report (token + ≥ `min_deposit`, `reveal = None`) | lower bound = `committed_at`; hunter signs |
| Reveal | report (`RevealReport`) | program | – | report, same value, `reveal = Some(Reveal(digest, lower_bound))` | upper bound < `committed_at + reveal_window`; hunter signs |
| Accept | program (`Settle`), report (`Accept`) | economic Settings | `-1 R‖id` (`BurnReport`) | program (same datum, ≥ in − payout − fee), hunter ≥ payout + deposit, treasury ≥ fee | committee signs (or its script withdraws 0) |
| Claim | program (`Settle`), report (`Claim`) | economic Settings | `-1 R‖id` | as Accept with tier 0, 100 % | lower bound ≥ `revealed_at + response_window`; hunter signs |
| Reject | program (`Settle`), report (`Reject`) | – | `-1 R‖id` | program ≥ in + deposit | committee; upper bound < `revealed_at + response_window` |
| Expire | program (`Settle`), report (`Expire`) | – | `-1 R‖id` | program ≥ in + deposit | lower bound ≥ `committed_at + reveal_window` |
| Request close | program (`RequestClose`) | – | – | program, `closing_from = Some(lower_bound)` | sponsor |
| Close | program (`Close`) | – | `-1 P‖id` (`BurnProgram`) | anywhere | lower bound ≥ `closing_from + reveal_window + 2 × response_window`; sponsor |
| Arm breaker | `seed` UTxO | – | `+1 ALIVE` (`Arm`) | ALIVE (+ ada only) locked at breaker address | – |
| Break | ALIVE UTxO (spend redeemer `Proof`) | – | `-1 ALIVE` (`Break`) | anywhere | – |
| Move rover | rover (`Move`) | emergency Settings, the breaker's ALIVE UTxO, the canary UTxO | – | rover, same value, moved datum | finite validity range; a signer |

`payout = tiers[severity] × share_bps / 10000`, `fee = payout × fee_bps / 10000`.

## Deploy order (preprod)

1. Economic Settings (`apply_delay` ≥ 24 h) → its NFT policy/name.
2. `first_light(econ_policy, econ_name)`.
3. `breaker(seed, 2)`, then the Arm transaction (mint ALIVE).
4. Emergency Settings (`apply_delay = 0`, auth = guardians) with the unpaused value.
5. `rover(1, emergency_policy, emergency_name, breaker_policy, canary_policy, 3_600_000)`, then lock the rover UTxO.
6. Create a program for the rover with a bounty.
7. Gift card (template, unmodified): deploy its Settings (`settings_typed`,
   value `ProtocolSettings { pause_protocol }`) with `apply_delay = 0` and the
   guardians as `propose_auth`/`apply_auth`; mint a gift card bound to it; create
   a First Light program for it. Demo: commit a finding against the gift card,
   guardians set `pause_protocol = True`, redeem fails, unpause, redeem works.
