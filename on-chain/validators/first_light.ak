//// First Light: program vaults and reports in one multi-purpose validator
//// (spec/first-light.md §5.a–§5.b). Programs and reports share the script
//// hash, which is also the policy of program NFTs ("P" ‖ id) and report
//// tokens ("R" ‖ id); the datum tells them apart.

use aiken/cbor
use aiken/collection/dict
use aiken/collection/list
use aiken/crypto.{blake2b_224, blake2b_256}
use aiken/interval
use aiken/primitive/bytearray
use cardano/address.{Address, Credential, Script, VerificationKey}
use cardano/assets.{AssetName, Assets, PolicyId, lovelace_of, quantity_of}
use cardano/transaction.{
  InlineDatum, Input, Output, OutputReference, Transaction,
}
use contracts_library/authorization.{is_authorized}
use contracts_library/settings/types.{SettingsDatum} as settings_types
use first_light/guards
use first_light/types.{
  Accept, BurnProgram, BurnReport, Claim, Close, Commit, CreateProgram,
  EconomicSettings, Economics, Expire, FirstLightDatum, MintAction, ProgramD,
  ProgramDatum, Reject, ReportD, ReportDatum, RequestClose, Reveal, RevealReport,
  Settle, SpendAction, TopUp,
}

// ------------------------------- Naming --------------------------------------

pub fn program_id_of(seed: OutputReference) -> ByteArray {
  blake2b_224(cbor.serialise(seed))
}

pub fn program_nft_name(program_id: ByteArray) -> AssetName {
  bytearray.concat("P", program_id)
}

pub fn report_token_name(program_id: ByteArray) -> AssetName {
  bytearray.concat("R", program_id)
}

pub fn commitment_of(report_digest: ByteArray, salt: ByteArray) -> ByteArray {
  blake2b_256(bytearray.concat(report_digest, salt))
}

// ------------------------------- Helpers -------------------------------------

fn tokens_of(value: Assets, policy: PolicyId) -> Pairs<AssetName, Int> {
  value |> assets.tokens(policy) |> dict.to_pairs()
}

fn find_holding(
  items: List<Input>,
  policy: PolicyId,
  name: AssetName,
) -> Option<Input> {
  list.find(items, fn(i) { quantity_of(i.output.value, policy, name) == 1 })
}

fn outputs_holding(
  outputs: List<Output>,
  policy: PolicyId,
  name: AssetName,
) -> List<Output> {
  list.filter(outputs, fn(o) { quantity_of(o.value, policy, name) > 0 })
}

fn program_of(input: Input) -> ProgramDatum {
  expect InlineDatum(data) = input.output.datum
  expect ProgramD(program): FirstLightDatum = data
  program
}

fn paid_to_key(outputs: List<Output>, key: ByteArray) -> Int {
  list.foldl(
    outputs,
    0,
    fn(o, acc) {
      if o.address.payment_credential == VerificationKey(key) {
        acc + lovelace_of(o.value)
      } else {
        acc
      }
    },
  )
}

fn paid_to_address(outputs: List<Output>, addr: Address) -> Int {
  list.foldl(
    outputs,
    0,
    fn(o, acc) {
      if o.address == addr {
        acc + lovelace_of(o.value)
      } else {
        acc
      }
    },
  )
}

/// The value holds only ada and exactly one `name` token of `policy`.
fn only_ada_and(value: Assets, policy: PolicyId, name: AssetName) -> Bool {
  assets.without_lovelace(value) == assets.from_asset(policy, name, 1)
}

fn strictly_ascending(xs: List<Int>) -> Bool {
  when xs is {
    [a, b, ..rest] -> a < b && strictly_ascending([b, ..rest])
    _ -> True
  }
}

fn authorized(cred: Credential, tx: Transaction) -> Bool {
  is_authorized(cred, tx.extra_signatories, tx.withdrawals)
}

/// The single continuing output that carries `name` back to the script, with
/// the expected datum and the same non-ada value as `input`.
fn continuing(
  tx: Transaction,
  input: Input,
  policy: PolicyId,
  name: AssetName,
  datum: FirstLightDatum,
) -> Output {
  expect [out] = outputs_holding(tx.outputs, policy, name)
  expect out.address == input.output.address
  expect InlineDatum(data) = out.datum
  expect got: FirstLightDatum = data
  expect got == datum
  expect
    assets.without_lovelace(out.value) == assets.without_lovelace(
      input.output.value,
    )
  out
}

// ------------------------------ Validator ------------------------------------

validator first_light(econ_policy: PolicyId, econ_name: AssetName) {
  mint(action: MintAction, own_policy: PolicyId, tx: Transaction) {
    let minted = tokens_of(tx.mint, own_policy)
    when action is {
      CreateProgram { seed } -> {
        let nft = program_nft_name(program_id_of(seed))
        expect [Pair(name, 1)] = minted
        expect name == nft
        expect list.any(tx.inputs, fn(i) { i.output_reference == seed })
        expect [out] = outputs_holding(tx.outputs, own_policy, nft)
        expect out.address.payment_credential == Script(own_policy)
        expect only_ada_and(out.value, own_policy, nft)
        let program = program_of(Input { output_reference: seed, output: out })
        and {
          program.closing_from == None,
          program.min_deposit > 0,
          program.reveal_window > 0,
          program.response_window > 0,
          program.tiers != [],
          list.all(program.tiers, fn(t) { t > 0 }),
          // Tier 0 is what a hunter gets when the committee stays silent
          // (`Claim`), so tiers must be strictly ascending.
          strictly_ascending(program.tiers),
        }
      }

      Commit { program_id } -> {
        let rt = report_token_name(program_id)
        expect [Pair(name, 1)] = minted
        expect name == rt
        expect Some(prog_in) = find_holding(
          tx.reference_inputs,
          own_policy,
          program_nft_name(program_id),
        )
        let program = program_of(prog_in)
        expect [out] = outputs_holding(tx.outputs, own_policy, rt)
        expect out.address.payment_credential == Script(own_policy)
        expect InlineDatum(data) = out.datum
        expect ReportD(report): FirstLightDatum = data
        and {
          program.closing_from == None,
          only_ada_and(out.value, own_policy, rt),
          report.program_id == program_id,
          report.reveal == None,
          report.committed_at == guards.lower_bound(tx),
          // Without a tight window the commit could be back-dated to fake
          // priority.
          guards.tight(tx),
          bytearray.length(report.commitment) == 32,
          report.severity_claim >= 0,
          report.severity_claim < list.length(program.tiers),
          lovelace_of(out.value) >= program.min_deposit,
          list.has(tx.extra_signatories, report.hunter),
        }
      }

      BurnReport ->
        when minted is {
          [Pair(name, -1)] -> bytearray.take(name, 1) == "R"
          _ -> False
        }

      BurnProgram ->
        when minted is {
          [Pair(name, -1)] -> bytearray.take(name, 1) == "P"
          _ -> False
        }
    }
  }

  spend(
    datum: Option<FirstLightDatum>,
    action: SpendAction,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(fl_datum) = datum
    expect Some(own_input) = transaction.find_input(tx.inputs, own_ref)
    expect Script(own_hash) = own_input.output.address.payment_credential
    when fl_datum is {
      ProgramD(program) ->
        spend_program(program, action, own_input, own_hash, tx)
      ReportD(report) ->
        spend_report(
          report,
          action,
          own_input,
          own_hash,
          tx,
          econ_policy,
          econ_name,
        )
    }
  }

  else(_) {
    fail
  }
}

// ------------------------------ Programs -------------------------------------

fn spend_program(
  program: ProgramDatum,
  action: SpendAction,
  own_input: Input,
  own_hash: PolicyId,
  tx: Transaction,
) -> Bool {
  expect [Pair(nft, 1)] = tokens_of(own_input.output.value, own_hash)
  expect bytearray.take(nft, 1) == "P"
  let program_id = bytearray.drop(nft, 1)
  let same = ProgramD(program)
  when action is {
    TopUp -> {
      let out = continuing(tx, own_input, own_hash, nft, same)
      and {
        lovelace_of(out.value) >= lovelace_of(own_input.output.value),
        tokens_of(tx.mint, own_hash) == [],
      }
    }

    // Amounts are checked by the report being settled in the same tx.
    Settle -> {
      expect _out = continuing(tx, own_input, own_hash, nft, same)
      tokens_of(tx.mint, own_hash) == [Pair(report_token_name(program_id), -1)]
    }

    RequestClose -> {
      expect None = program.closing_from
      let next = ProgramD(
        ProgramDatum { ..program, closing_from: Some(guards.lower_bound(tx)) },
      )
      let out = continuing(tx, own_input, own_hash, nft, next)
      and {
        authorized(program.sponsor, tx),
        // closing_from starts the notice period: it can't be back-dated.
        guards.tight(tx),
        lovelace_of(out.value) >= lovelace_of(own_input.output.value),
        tokens_of(tx.mint, own_hash) == [],
      }
    }

    Close -> {
      expect Some(from) = program.closing_from
      and {
        authorized(program.sponsor, tx),
        // One extra response window of grace, so a pending `Claim` can
        // always land before the vault disappears.
        guards.at_or_after(
          tx,
          from + program.reveal_window + 2 * program.response_window,
        ),
        tokens_of(tx.mint, own_hash) == [Pair(nft, -1)],
      }
    }

    _ -> False
  }
}

// ------------------------------- Reports -------------------------------------

fn spend_report(
  report: ReportDatum,
  action: SpendAction,
  own_input: Input,
  own_hash: PolicyId,
  tx: Transaction,
  econ_policy: PolicyId,
  econ_name: AssetName,
) -> Bool {
  let rt = report_token_name(report.program_id)
  let nft = program_nft_name(report.program_id)
  expect quantity_of(own_input.output.value, own_hash, rt) == 1
  let deposit = lovelace_of(own_input.output.value)
  when action is {
    RevealReport { report_digest, salt } -> {
      expect None = report.reveal
      // The program is only read here.
      expect Some(prog_in) = find_holding(tx.reference_inputs, own_hash, nft)
      let program = program_of(prog_in)
      let next = ReportD(
        ReportDatum {
          ..report,
          reveal: Some(
            Reveal { report_digest, revealed_at: guards.lower_bound(tx) },
          ),
        },
      )
      let out = continuing(tx, own_input, own_hash, rt, next)
      and {
        list.has(tx.extra_signatories, report.hunter),
        // revealed_at starts the committee's clock: it can't be back-dated.
        guards.tight(tx),
        guards.before(tx, report.committed_at + program.reveal_window),
        commitment_of(report_digest, salt) == report.commitment,
        lovelace_of(out.value) >= deposit,
        tokens_of(tx.mint, own_hash) == [],
      }
    }

    Accept { severity, share_bps } -> {
      expect Some(_) = report.reveal
      expect share_bps > 0 && share_bps <= 10000
      let (program, change) = settle(tx, own_hash, rt, nft)
      expect authorized(program.committee, tx)
      pay(
        tx,
        report,
        program,
        severity,
        share_bps,
        deposit,
        econ_policy,
        econ_name,
        change,
      )
    }

    Claim -> {
      expect Some(Reveal { revealed_at, .. }) = report.reveal
      let (program, change) = settle(tx, own_hash, rt, nft)
      and {
        list.has(tx.extra_signatories, report.hunter),
        guards.at_or_after(tx, revealed_at + program.response_window),
        pay(
          tx,
          report,
          program,
          0,
          10000,
          deposit,
          econ_policy,
          econ_name,
          change,
        ),
      }
    }

    Reject -> {
      expect Some(Reveal { revealed_at, .. }) = report.reveal
      let (program, change) = settle(tx, own_hash, rt, nft)
      and {
        authorized(program.committee, tx),
        // A silent committee can't wait for the hunter's claim and then
        // reject at the last moment: rejecting closes with the window.
        guards.before(tx, revealed_at + program.response_window),
        // The deposit is slashed into the bounty.
        change >= deposit,
      }
    }

    Expire -> {
      expect None = report.reveal
      let (program, change) = settle(tx, own_hash, rt, nft)
      and {
        guards.at_or_after(tx, report.committed_at + program.reveal_window),
        change >= deposit,
      }
    }

    _ -> False
  }
}

/// Common settlement checks: exactly one report token burned (one settlement
/// per transaction), exactly one matching program input. Returns the program
/// and a the program's lovelace change (`out - in`).
fn settle(
  tx: Transaction,
  own_hash: PolicyId,
  rt: AssetName,
  nft: AssetName,
) -> (ProgramDatum, Int) {
  expect tokens_of(tx.mint, own_hash) == [Pair(rt, -1)]
  expect [prog_in] = list.filter(
    tx.inputs,
    fn(i) { quantity_of(i.output.value, own_hash, nft) == 1 },
  )
  let program = program_of(prog_in)
  expect [prog_out] = outputs_holding(tx.outputs, own_hash, nft)
  let change = lovelace_of(prog_out.value) - lovelace_of(prog_in.output.value)
  (program, change)
}

fn pay(
  tx: Transaction,
  report: ReportDatum,
  program: ProgramDatum,
  severity: Int,
  share_bps: Int,
  deposit: Int,
  econ_policy: PolicyId,
  econ_name: AssetName,
  change: Int,
) -> Bool {
  expect Some(tier) = list.at(program.tiers, severity)
  let payout = tier * share_bps / 10000
  let econ = guards.economics(tx, econ_policy, econ_name)
  let fee = payout * econ.fee_bps / 10000
  and {
    paid_to_key(tx.outputs, report.hunter) >= payout + deposit,
    fee == 0 || paid_to_address(tx.outputs, econ.treasury) >= fee,
    change >= -(payout + fee),
  }
}

// =============================================================================
// TESTS (spec §5–§7). Each attack in the threat model has a failing test.
// =============================================================================

const fl_hash: ByteArray =
  #"f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1f1"

const econ_policy_t: ByteArray =
  #"e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0e0"

const econ_name_t: ByteArray = "settings"

const sponsor_key: ByteArray =
  #"a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1a1"

const committee_key: ByteArray =
  #"c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1c1"

const hunter_key: ByteArray =
  #"b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1b1"

const treasury_key: ByteArray =
  #"d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1d1"

const ada = 1_000_000

fn t_ref(i: Int) -> OutputReference {
  OutputReference {
    transaction_id: #"0000000000000000000000000000000000000000000000000000000000000001",
    output_index: i,
  }
}

fn t_seed() -> OutputReference {
  t_ref(42)
}

fn t_id() -> ByteArray {
  program_id_of(t_seed())
}

fn t_nft() -> AssetName {
  program_nft_name(t_id())
}

fn t_rt() -> AssetName {
  report_token_name(t_id())
}

fn fl_address() -> Address {
  address.from_script(fl_hash)
}

fn t_program(closing_from: Option<Int>) -> ProgramDatum {
  ProgramDatum {
    sponsor: VerificationKey(sponsor_key),
    committee: VerificationKey(committee_key),
    min_deposit: 5 * ada,
    reveal_window: 1000,
    response_window: 1000,
    tiers: [10 * ada, 100 * ada],
    closing_from,
  }
}

fn program_output(program: ProgramDatum, lovelace: Int) -> Output {
  Output {
    address: fl_address(),
    value: assets.from_lovelace(lovelace) |> assets.add(fl_hash, t_nft(), 1),
    datum: InlineDatum(ProgramD(program)),
    reference_script: None,
  }
}

fn program_input(program: ProgramDatum, lovelace: Int) -> Input {
  Input {
    output_reference: t_ref(1),
    output: program_output(program, lovelace),
  }
}

const salt: ByteArray = "pepper"

const digest: ByteArray = "report: rover accepts unsigned commands"

fn t_report(reveal: Option<Reveal>) -> ReportDatum {
  ReportDatum {
    program_id: t_id(),
    hunter: hunter_key,
    commitment: commitment_of(digest, salt),
    severity_claim: 1,
    committed_at: 100,
    reveal,
  }
}

fn revealed() -> Option<Reveal> {
  Some(Reveal { report_digest: digest, revealed_at: 500 })
}

fn report_output(report: ReportDatum, lovelace: Int) -> Output {
  Output {
    address: fl_address(),
    value: assets.from_lovelace(lovelace) |> assets.add(fl_hash, t_rt(), 1),
    datum: InlineDatum(ReportD(report)),
    reference_script: None,
  }
}

fn report_input(report: ReportDatum) -> Input {
  Input { output_reference: t_ref(2), output: report_output(report, 5 * ada) }
}

fn econ_input(fee_bps: Int) -> Input {
  let current: Data = EconomicSettings {
    econ: Economics {
      fee_bps,
      treasury: address.from_verification_key(treasury_key),
    },
  }
  Input {
    output_reference: t_ref(9),
    output: Output {
      address: address.from_script(econ_policy_t),
      value: assets.from_lovelace(2 * ada)
        |> assets.add(econ_policy_t, econ_name_t, 1),
      datum: InlineDatum(
        SettingsDatum { current, next: None, next_apply: None },
      ),
      reference_script: None,
    },
  }
}

fn to_key(key: ByteArray, lovelace: Int) -> Output {
  Output {
    address: address.from_verification_key(key),
    value: assets.from_lovelace(lovelace),
    datum: transaction.NoDatum,
    reference_script: None,
  }
}

fn run_spend(d: FirstLightDatum, a: SpendAction, ref: OutputReference, tx) {
  first_light.spend(econ_policy_t, econ_name_t, Some(d), a, ref, tx)
}

fn run_mint(a: MintAction, tx: Transaction) {
  first_light.mint(econ_policy_t, econ_name_t, a, fl_hash, tx)
}

// ------------------------------ Create program -------------------------------

fn create_tx(minted: Int, with_seed: Bool) -> Transaction {
  Transaction {
    ..transaction.placeholder,
    inputs: if with_seed {
      [
        Input {
          output_reference: t_seed(),
          output: to_key(sponsor_key, 500 * ada),
        },
      ]
    } else {
      []
    },
    outputs: [program_output(t_program(None), 300 * ada)],
    mint: assets.from_asset(fl_hash, t_nft(), minted),
  }
}

test create_program_ok() {
  run_mint(CreateProgram { seed: t_seed() }, create_tx(1, True))
}

test create_program_without_seed_fails() fail {
  run_mint(CreateProgram { seed: t_seed() }, create_tx(1, False))
}

test create_program_minting_two_fails() fail {
  run_mint(CreateProgram { seed: t_seed() }, create_tx(2, True))
}

// ---------------------------------- Commit -----------------------------------

fn commit_tx(
  report: ReportDatum,
  deposit: Int,
  signer: ByteArray,
  lo: Int,
  program: ProgramDatum,
) -> Transaction {
  Transaction {
    ..transaction.placeholder,
    reference_inputs: [program_input(program, 300 * ada)],
    outputs: [report_output(report, deposit)],
    mint: assets.from_asset(fl_hash, t_rt(), 1),
    extra_signatories: [signer],
    validity_range: interval.between(lo, lo + 50),
  }
}

test commit_ok() {
  run_mint(
    Commit { program_id: t_id() },
    commit_tx(t_report(None), 5 * ada, hunter_key, 100, t_program(None)),
  )
}

test commit_spam_below_deposit_fails() fail {
  run_mint(
    Commit { program_id: t_id() },
    commit_tx(t_report(None), 1 * ada, hunter_key, 100, t_program(None)),
  )
}

test commit_not_signed_by_hunter_fails() fail {
  run_mint(
    Commit { program_id: t_id() },
    commit_tx(t_report(None), 5 * ada, sponsor_key, 100, t_program(None)),
  )
}

test commit_backdated_fails() fail {
  // committed_at = 100 but the tx is valid from 200: priority can't be faked.
  run_mint(
    Commit { program_id: t_id() },
    commit_tx(t_report(None), 5 * ada, hunter_key, 200, t_program(None)),
  )
}

test commit_to_closing_program_fails() fail {
  run_mint(
    Commit { program_id: t_id() },
    commit_tx(t_report(None), 5 * ada, hunter_key, 100, t_program(Some(50))),
  )
}

test commit_already_revealed_fails() fail {
  run_mint(
    Commit { program_id: t_id() },
    commit_tx(t_report(revealed()), 5 * ada, hunter_key, 100, t_program(None)),
  )
}

// ---------------------------------- Reveal -----------------------------------

fn reveal_tx(lo: Int, hi: Int, signer: ByteArray, at: Int) -> Transaction {
  Transaction {
    ..transaction.placeholder,
    inputs: [report_input(t_report(None))],
    reference_inputs: [program_input(t_program(None), 300 * ada)],
    outputs: [
      report_output(
        t_report(Some(Reveal { report_digest: digest, revealed_at: at })),
        5 * ada,
      ),
    ],
    extra_signatories: [signer],
    validity_range: interval.between(lo, hi),
  }
}

test reveal_ok() {
  run_spend(
    ReportD(t_report(None)),
    RevealReport { report_digest: digest, salt },
    t_ref(2),
    reveal_tx(500, 600, hunter_key, 500),
  )
}

test reveal_wrong_salt_fails() fail {
  run_spend(
    ReportD(t_report(None)),
    RevealReport { report_digest: digest, salt: "salt" },
    t_ref(2),
    reveal_tx(500, 600, hunter_key, 500),
  )
}

test reveal_different_report_fails() fail {
  run_spend(
    ReportD(t_report(None)),
    RevealReport { report_digest: "another bug", salt },
    t_ref(2),
    reveal_tx(500, 600, hunter_key, 500),
  )
}

test reveal_after_deadline_fails() fail {
  // committed_at 100 + reveal_window 1000 = 1100
  run_spend(
    ReportD(t_report(None)),
    RevealReport { report_digest: digest, salt },
    t_ref(2),
    reveal_tx(1050, 1150, hunter_key, 1050),
  )
}

test reveal_by_someone_else_fails() fail {
  run_spend(
    ReportD(t_report(None)),
    RevealReport { report_digest: digest, salt },
    t_ref(2),
    reveal_tx(500, 600, sponsor_key, 500),
  )
}

// --------------------------------- Settlement --------------------------------

/// Accept severity 1 (100 ada), fee 10% => hunter 100 + 5 deposit, treasury 10,
/// program 300 -> 190.
fn settle_tx(
  report: ReportDatum,
  hunter_gets: Int,
  treasury_gets: Int,
  program_after: Int,
  signer: ByteArray,
  burned: Int,
  lo: Int,
) -> Transaction {
  Transaction {
    ..transaction.placeholder,
    inputs: [program_input(t_program(None), 300 * ada), report_input(report)],
    reference_inputs: [econ_input(1000)],
    outputs: [
      program_output(t_program(None), program_after),
      to_key(hunter_key, hunter_gets),
      to_key(treasury_key, treasury_gets),
    ],
    mint: assets.from_asset(fl_hash, t_rt(), burned),
    extra_signatories: [signer],
    validity_range: interval.between(lo, lo + 50),
  }
}

fn settles(report: ReportDatum, action: SpendAction, tx: Transaction) -> Bool {
  run_spend(ProgramD(t_program(None)), Settle, t_ref(1), tx) && run_spend(
    ReportD(report),
    action,
    t_ref(2),
    tx,
  ) && run_mint(BurnReport, tx)
}

test accept_ok() {
  settles(
    t_report(revealed()),
    Accept { severity: 1, share_bps: 10000 },
    settle_tx(
      t_report(revealed()),
      105 * ada,
      10 * ada,
      190 * ada,
      committee_key,
      -1,
      600,
    ),
  )
}

test accept_duplicate_quarter_share_ok() {
  // A second hunter for the same bug: 25% of the tier.
  settles(
    t_report(revealed()),
    Accept { severity: 1, share_bps: 2500 },
    settle_tx(
      t_report(revealed()),
      30 * ada,
      2_500_000,
      272_500_000,
      committee_key,
      -1,
      600,
    ),
  )
}

test accept_underpaying_hunter_fails() fail {
  settles(
    t_report(revealed()),
    Accept { severity: 1, share_bps: 10000 },
    settle_tx(
      t_report(revealed()),
      50 * ada,
      10 * ada,
      245 * ada,
      committee_key,
      -1,
      600,
    ),
  )
}

test accept_skipping_protocol_fee_fails() fail {
  settles(
    t_report(revealed()),
    Accept { severity: 1, share_bps: 10000 },
    settle_tx(
      t_report(revealed()),
      105 * ada,
      0,
      200 * ada,
      committee_key,
      -1,
      600,
    ),
  )
}

test accept_draining_the_vault_fails() fail {
  // Hunter and treasury paid, but the program keeps only 100 instead of 190.
  settles(
    t_report(revealed()),
    Accept { severity: 1, share_bps: 10000 },
    settle_tx(
      t_report(revealed()),
      105 * ada,
      10 * ada,
      100 * ada,
      committee_key,
      -1,
      600,
    ),
  )
}

test accept_by_non_committee_fails() fail {
  settles(
    t_report(revealed()),
    Accept { severity: 1, share_bps: 10000 },
    settle_tx(
      t_report(revealed()),
      105 * ada,
      10 * ada,
      190 * ada,
      hunter_key,
      -1,
      600,
    ),
  )
}

test accept_unrevealed_fails() fail {
  settles(
    t_report(None),
    Accept { severity: 1, share_bps: 10000 },
    settle_tx(
      t_report(None),
      105 * ada,
      10 * ada,
      190 * ada,
      committee_key,
      -1,
      600,
    ),
  )
}

test accept_without_burning_token_fails() fail {
  settles(
    t_report(revealed()),
    Accept { severity: 1, share_bps: 10000 },
    settle_tx(
      t_report(revealed()),
      105 * ada,
      10 * ada,
      190 * ada,
      committee_key,
      0,
      600,
    ),
  )
}

test accept_share_above_100_percent_fails() fail {
  settles(
    t_report(revealed()),
    Accept { severity: 1, share_bps: 20000 },
    settle_tx(
      t_report(revealed()),
      205 * ada,
      20 * ada,
      75 * ada,
      committee_key,
      -1,
      600,
    ),
  )
}

test reject_slashes_deposit_into_vault() {
  settles(
    t_report(revealed()),
    Reject,
    settle_tx(t_report(revealed()), 0, 0, 305 * ada, committee_key, -1, 600),
  )
}

test reject_keeping_the_deposit_fails() fail {
  settles(
    t_report(revealed()),
    Reject,
    settle_tx(
      t_report(revealed()),
      5 * ada,
      0,
      300 * ada,
      committee_key,
      -1,
      600,
    ),
  )
}

test expire_after_reveal_deadline_ok() {
  // Anyone can expire: the signer is irrelevant.
  settles(
    t_report(None),
    Expire,
    settle_tx(t_report(None), 0, 0, 305 * ada, sponsor_key, -1, 1100),
  )
}

test expire_before_deadline_fails() fail {
  settles(
    t_report(None),
    Expire,
    settle_tx(t_report(None), 0, 0, 305 * ada, sponsor_key, -1, 900),
  )
}

test claim_when_committee_is_silent_ok() {
  // revealed_at 500 + response_window 1000 = 1500; lowest tier 10 ada, fee 1.
  settles(
    t_report(revealed()),
    Claim,
    settle_tx(
      t_report(revealed()),
      15 * ada,
      1 * ada,
      289 * ada,
      hunter_key,
      -1,
      1500,
    ),
  )
}

test claim_too_early_fails() fail {
  settles(
    t_report(revealed()),
    Claim,
    settle_tx(
      t_report(revealed()),
      15 * ada,
      1 * ada,
      289 * ada,
      hunter_key,
      -1,
      1400,
    ),
  )
}

test double_settlement_in_one_tx_fails() fail {
  // Two reports burned at once: one payment could satisfy both checks.
  settles(
    t_report(revealed()),
    Accept { severity: 1, share_bps: 10000 },
    settle_tx(
      t_report(revealed()),
      105 * ada,
      10 * ada,
      190 * ada,
      committee_key,
      -2,
      600,
    ),
  )
}

// --------------------------------- Programs ----------------------------------

fn program_tx(
  after: Int,
  before_program: ProgramDatum,
  after_program: ProgramDatum,
  signer,
  lo,
  mint,
) {
  Transaction {
    ..transaction.placeholder,
    inputs: [program_input(before_program, 300 * ada)],
    outputs: [program_output(after_program, after)],
    extra_signatories: [signer],
    validity_range: interval.between(lo, lo + 50),
    mint,
  }
}

test top_up_ok() {
  run_spend(
    ProgramD(t_program(None)),
    TopUp,
    t_ref(1),
    program_tx(
      400 * ada,
      t_program(None),
      t_program(None),
      hunter_key,
      10,
      assets.zero,
    ),
  )
}

test top_up_that_withdraws_fails() fail {
  run_spend(
    ProgramD(t_program(None)),
    TopUp,
    t_ref(1),
    program_tx(
      100 * ada,
      t_program(None),
      t_program(None),
      hunter_key,
      10,
      assets.zero,
    ),
  )
}

test settle_without_report_fails() fail {
  // The sponsor tries to pull funds pretending to settle a report.
  run_spend(
    ProgramD(t_program(None)),
    Settle,
    t_ref(1),
    program_tx(
      100 * ada,
      t_program(None),
      t_program(None),
      sponsor_key,
      10,
      assets.zero,
    ),
  )
}

test request_close_ok() {
  run_spend(
    ProgramD(t_program(None)),
    RequestClose,
    t_ref(1),
    program_tx(
      300 * ada,
      t_program(None),
      t_program(Some(10)),
      sponsor_key,
      10,
      assets.zero,
    ),
  )
}

test request_close_backdated_fails() fail {
  run_spend(
    ProgramD(t_program(None)),
    RequestClose,
    t_ref(1),
    program_tx(
      300 * ada,
      t_program(None),
      t_program(Some(0)),
      sponsor_key,
      10,
      assets.zero,
    ),
  )
}

fn close_tx(lo: Int, signer: ByteArray) -> Transaction {
  Transaction {
    ..transaction.placeholder,
    inputs: [program_input(t_program(Some(10)), 300 * ada)],
    outputs: [to_key(sponsor_key, 300 * ada)],
    extra_signatories: [signer],
    validity_range: interval.between(lo, lo + 50),
    mint: assets.from_asset(fl_hash, t_nft(), -1),
  }
}

test close_after_notice_ok() {
  // closing_from 10 + reveal 1000 + 2 * response 1000 = 3010
  run_spend(
    ProgramD(t_program(Some(10))),
    Close,
    t_ref(1),
    close_tx(3010, sponsor_key),
  )
}

test close_rug_pull_before_notice_fails() fail {
  run_spend(
    ProgramD(t_program(Some(10))),
    Close,
    t_ref(1),
    close_tx(2500, sponsor_key),
  )
}

test close_by_stranger_fails() fail {
  run_spend(
    ProgramD(t_program(Some(10))),
    Close,
    t_ref(1),
    close_tx(3010, hunter_key),
  )
}

test late_reject_after_response_window_fails() fail {
  // revealed_at 500 + response_window 1000 = 1500: too late to reject.
  settles(
    t_report(revealed()),
    Reject,
    settle_tx(t_report(revealed()), 0, 0, 305 * ada, committee_key, -1, 1500),
  )
}

test close_racing_a_pending_claim_fails() fail {
  // At 2010 a claim may just have become possible: the vault must stay.
  run_spend(
    ProgramD(t_program(Some(10))),
    Close,
    t_ref(1),
    close_tx(2010, sponsor_key),
  )
}

test create_program_with_descending_tiers_fails() fail {
  // [100, 10] would pay the top tier to a hunter the committee ignores.
  let tx = create_tx(1, True)
  let bad = program_output(
    ProgramDatum { ..t_program(None), tiers: [100 * ada, 10 * ada] },
    300 * ada,
  )
  run_mint(
    CreateProgram { seed: t_seed() },
    Transaction { ..tx, outputs: [bad] },
  )
}

test commit_with_backdated_wide_window_fails() fail {
  // Valid "from" a day ago: priority would be faked.
  let tx = commit_tx(t_report(None), 5 * ada, hunter_key, 100, t_program(None))
  run_mint(
    Commit { program_id: t_id() },
    Transaction {
      ..tx,
      validity_range: interval.between(100, 100 + 86_400_000),
    },
  )
}

test reveal_backdated_to_skip_the_committee_fails() fail {
  // revealed_at would be 100 while the real time is much later, so the
  // response window would look already elapsed.
  let tx = reveal_tx(100, 1050, hunter_key, 100)
  run_spend(
    ReportD(t_report(None)),
    RevealReport { report_digest: digest, salt },
    t_ref(2),
    Transaction {
      ..tx,
      validity_range: interval.between(100, 100 + 2 * 1_200_000),
    },
  )
}

test request_close_backdated_wide_window_fails() fail {
  let tx = program_tx(
    300 * ada,
    t_program(None),
    t_program(Some(10)),
    sponsor_key,
    10,
    assets.zero,
  )
  run_spend(
    ProgramD(t_program(None)),
    RequestClose,
    t_ref(1),
    Transaction {
      ..tx,
      validity_range: interval.between(10, 10 + 2 * 1_200_000),
    },
  )
}
