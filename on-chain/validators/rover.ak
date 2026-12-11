//// Rover: the demo protocol First Light protects (spec/first-light.md §5.d).
//// A rover on Mars moves one cell per command. Every move is refused while
//// the guardians' pause window is active (emergency Settings), or the
//// breaker's ALIVE token was burned by a collision proof, or an external
//// canary (e.g. a quantum canary) has died. Both "alive" checks require the
//// token as a reference input: a transaction can always leave a token *out*,
//// so only presence can be enforced. `version = 1` ships a realistic, seeded bug: it only checks
//// that *someone* signed, not that the commander did. `version = 2` fixes it.

use aiken/collection/list
use aiken/crypto.{VerificationKeyHash}
use aiken/interval
use cardano/address
use cardano/assets.{AssetName, PolicyId}
use cardano/transaction.{InlineDatum, OutputReference, Transaction}
use contracts_library/settings/types.{SettingsDatum} as settings_types
use first_light/guards.{alive_name}
use first_light/types.{EmergencySettings, PauseWindow}

pub type RoverState {
  x: Int,
  y: Int,
  commander: VerificationKeyHash,
}

pub type Command {
  Move { dx: Int, dy: Int }
}

fn step_ok(d: Int) -> Bool {
  d >= -1 && d <= 1
}

validator rover(
  version: Int,
  emergency_policy: PolicyId,
  emergency_name: AssetName,
  breaker_policy: PolicyId,
  canary_policy: PolicyId,
  max_pause: Int,
) {
  spend(
    datum: Option<RoverState>,
    command: Command,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(state) = datum
    let Move { dx, dy } = command
    expect Some(own_input) = transaction.find_input(tx.inputs, own_ref)
    expect [out] = list.filter(
      tx.outputs,
      fn(o) { o.address == own_input.output.address },
    )
    expect InlineDatum(data) = out.datum
    expect next: RoverState = data
    let authorized = if version == 1 {
      // BUG (seeded for the demo): any signature is accepted.
      tx.extra_signatories != []
    } else {
      list.has(tx.extra_signatories, state.commander)
    }
    and {
      !guards.paused_by_guardians(
        tx,
        emergency_policy,
        emergency_name,
        max_pause,
      ),
      guards.canary_alive(tx, breaker_policy),
      guards.canary_alive(tx, canary_policy),
      authorized,
      step_ok(dx),
      step_ok(dy),
      next == RoverState { ..state, x: state.x + dx, y: state.y + dy },
      out.value == own_input.output.value,
    }
  }

  else(_) {
    fail
  }
}

// ---------------------------------- Tests -------------------------------------

const rover_hash: ByteArray =
  #"0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f0f"

const em_policy: ByteArray =
  #"eeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeeee"

const br_policy: ByteArray =
  #"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"

const canary_policy_t: ByteArray =
  #"cacacacacacacacacacacacacacacacacacacacacacacacacacacaca"

const commander_key: ByteArray =
  #"cccccccccccccccccccccccccccccccccccccccccccccccccccccccc"

const attacker_key: ByteArray =
  #"66666666666666666666666666666666666666666666666666666666"

const max_pause = 86_400_000

fn rover_out(x: Int, y: Int) -> transaction.Output {
  transaction.Output {
    address: address.from_script(rover_hash),
    value: assets.from_lovelace(3_000_000),
    datum: InlineDatum(RoverState { x, y, commander: commander_key }),
    reference_script: None,
  }
}

fn emergency_ref(window: PauseWindow) -> transaction.Input {
  let current: Data = EmergencySettings { window }
  transaction.Input {
    output_reference: OutputReference(#"aa", 9),
    output: transaction.Output {
      address: address.from_script(em_policy),
      value: assets.from_lovelace(2_000_000)
        |> assets.add(em_policy, "settings", 1),
      datum: InlineDatum(
        SettingsDatum { current, next: None, next_apply: None },
      ),
      reference_script: None,
    },
  }
}

fn alive_ref() -> transaction.Input {
  transaction.Input {
    output_reference: OutputReference(#"bb", 0),
    output: transaction.Output {
      address: address.from_script(br_policy),
      value: assets.from_lovelace(2_000_000)
        |> assets.add(br_policy, alive_name, 1),
      datum: transaction.NoDatum,
      reference_script: None,
    },
  }
}

fn canary_ref() -> transaction.Input {
  transaction.Input {
    output_reference: OutputReference(#"cc", 0),
    output: transaction.Output {
      address: address.from_script(canary_policy_t),
      value: assets.from_lovelace(10_000_000)
        |> assets.add(canary_policy_t, "canary", 1),
      datum: transaction.NoDatum,
      reference_script: None,
    },
  }
}

fn no_pause() -> PauseWindow {
  PauseWindow { paused_at: 0, pause_until: 0 }
}

fn move_tx(
  signer: ByteArray,
  window: PauseWindow,
  is_broken: Bool,
  to_x: Int,
) -> Transaction {
  Transaction {
    ..transaction.placeholder,
    inputs: [
      transaction.Input {
        output_reference: OutputReference(#"01", 0),
        output: rover_out(0, 0),
      },
    ],
    // After a collision proof the ALIVE token is burned: no transaction
    // can show it any more.
    reference_inputs: if is_broken {
      [emergency_ref(window), canary_ref()]
    } else {
      [emergency_ref(window), alive_ref(), canary_ref()]
    },
    outputs: [rover_out(to_x, 0)],
    extra_signatories: [signer],
    validity_range: interval.between(1000, 1100),
  }
}

fn drive(version: Int, tx: Transaction, dx: Int) -> Bool {
  rover.spend(
    version,
    em_policy,
    "settings",
    br_policy,
    canary_policy_t,
    max_pause,
    Some(RoverState { x: 0, y: 0, commander: commander_key }),
    Move { dx, dy: 0 },
    OutputReference(#"01", 0),
    tx,
  )
}

test commander_moves_rover() {
  drive(2, move_tx(commander_key, no_pause(), False, 1), 1)
}

test v1_bug_lets_attacker_drive() {
  // The seeded bug the hunter finds: v1 accepts the attacker's signature.
  drive(1, move_tx(attacker_key, no_pause(), False, 1), 1)
}

test v2_fix_stops_attacker() fail {
  drive(2, move_tx(attacker_key, no_pause(), False, 1), 1)
}

test guardians_pause_stops_even_the_bug() fail {
  // While paused, the v1 bug can't be exploited.
  drive(1, move_tx(attacker_key, PauseWindow(500, 5000), False, 1), 1)
}

test pause_expires_by_itself() {
  drive(2, move_tx(commander_key, PauseWindow(100, 900), False, 1), 1)
}

test endless_pause_is_ignored() {
  // A window longer than max_pause (a hijacked quorum) does not freeze it.
  drive(2, move_tx(commander_key, PauseWindow(0, 999_999_999_999), False, 1), 1)
}

test burned_alive_freezes_rover() fail {
  drive(2, move_tx(commander_key, no_pause(), True, 1), 1)
}

test teleport_fails() fail {
  drive(2, move_tx(commander_key, no_pause(), False, 5), 5)
}

test datum_must_match_the_move() fail {
  drive(2, move_tx(commander_key, no_pause(), False, 1), -1)
}

test dead_canary_freezes_rover() fail {
  // The canary was claimed (cryptography broken): its UTxO is gone, so the
  // move can't show it and the rover stops.
  let tx = move_tx(commander_key, no_pause(), False, 1)
  drive(
    2,
    Transaction {
      ..tx,
      reference_inputs: [emergency_ref(no_pause()), alive_ref()],
    },
    1,
  )
}
