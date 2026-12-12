//// Breaker: a guardian-free pause triggered by a mathematical proof
//// (spec/first-light.md §5.c).
////
//// On-chain code can't prove that something does *not* exist: a transaction
//// builder chooses its own reference inputs, so a "BROKEN" token could simply
//// be left out. The breaker therefore works like a canary. When armed it mints
//// a single ALIVE token, locked at this script. Protected protocols must show
//// ALIVE as a reference input. Anyone who presents two different inputs whose
//// blake2b_256 digests share the first `prefix_bytes` bytes may spend that
//// UTxO and must burn ALIVE; from then on no transaction can show it, so every
//// protocol that requires it stops. Without a valid proof nothing happens, so
//// the trigger cannot be spammed.

use aiken/collection/dict
use aiken/collection/list
use aiken/crypto.{blake2b_256}
use aiken/primitive/bytearray
use cardano/address.{Script}
use cardano/assets.{PolicyId}
use cardano/transaction.{OutputReference, Transaction}
use first_light/guards.{alive_name}

pub type Proof {
  first: ByteArray,
  second: ByteArray,
}

pub type BreakerAction {
  /// Mint the single ALIVE token, one-shot through `seed`.
  Arm
  /// Burn ALIVE (the spend handler checks the proof).
  Break
}

pub fn collides(proof: Proof, prefix_bytes: Int) -> Bool {
  let Proof { first, second } = proof
  and {
    first != second,
    bytearray.take(blake2b_256(first), prefix_bytes) == bytearray.take(
      blake2b_256(second),
      prefix_bytes,
    ),
  }
}

fn minted(tx: Transaction, policy: PolicyId) -> Pairs<ByteArray, Int> {
  tx.mint |> assets.tokens(policy) |> dict.to_pairs()
}

validator breaker(seed: OutputReference, prefix_bytes: Int) {
  mint(action: BreakerAction, own_policy: PolicyId, tx: Transaction) {
    when action is {
      Arm -> and {
          list.any(tx.inputs, fn(i) { i.output_reference == seed }),
          minted(tx, own_policy) == [Pair(alive_name, 1)],
          list.any(
            tx.outputs,
            fn(o) {
              o.address.payment_credential == Script(own_policy) && assets.without_lovelace(
                o.value,
              ) == assets.from_asset(own_policy, alive_name, 1)
            },
          ),
        }
      Break -> minted(tx, own_policy) == [Pair(alive_name, -1)]
    }
  }

  spend(
    _datum: Option<Data>,
    proof: Proof,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(own_input) = transaction.find_input(tx.inputs, own_ref)
    expect Script(own_hash) = own_input.output.address.payment_credential
    and {
      collides(proof, prefix_bytes),
      // ALIVE can only leave this script by being burned.
      minted(tx, own_hash) == [Pair(alive_name, -1)],
    }
  }

  else(_) {
    fail
  }
}

// ---------------------------------- Tests -------------------------------------

const breaker_hash: ByteArray =
  #"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"

fn t_seed() -> OutputReference {
  OutputReference(#"5eed", 0)
}

fn alive_utxo() -> transaction.Input {
  transaction.Input {
    output_reference: OutputReference(#"a1", 0),
    output: transaction.Output {
      address: address.from_script(breaker_hash),
      value: assets.from_lovelace(2_000_000)
        |> assets.add(breaker_hash, alive_name, 1),
      datum: transaction.NoDatum,
      reference_script: None,
    },
  }
}

fn arm_tx(with_seed: Bool, amount: Int, locked_here: Bool) -> Transaction {
  let target = if locked_here {
    address.from_script(breaker_hash)
  } else {
    address.from_verification_key(
      #"00000000000000000000000000000000000000000000000000000000",
    )
  }
  Transaction {
    ..transaction.placeholder,
    inputs: if with_seed {
      [
        transaction.Input {
          output_reference: t_seed(),
          output: transaction.Output {
            address: address.from_verification_key(
              #"11111111111111111111111111111111111111111111111111111111",
            ),
            value: assets.from_lovelace(10_000_000),
            datum: transaction.NoDatum,
            reference_script: None,
          },
        },
      ]
    } else {
      []
    },
    mint: assets.from_asset(breaker_hash, alive_name, amount),
    outputs: [
      transaction.Output {
        address: target,
        value: assets.from_lovelace(2_000_000)
          |> assets.add(breaker_hash, alive_name, amount),
        datum: transaction.NoDatum,
        reference_script: None,
      },
    ],
  }
}

fn break_tx(burn: Int) -> Transaction {
  Transaction {
    ..transaction.placeholder,
    inputs: [alive_utxo()],
    mint: assets.from_asset(breaker_hash, alive_name, burn),
  }
}

fn tag(k: Int) -> ByteArray {
  bytearray.concat("first-light-", bytearray.from_int_big_endian(k, 2))
}

/// Brute-force a 1-byte prefix collision among "first-light-<n>" inputs.
fn find_collision(n: Int, limit: Int) -> Option<Proof> {
  if n > limit {
    None
  } else {
    let target = bytearray.take(blake2b_256(tag(n)), 1)
    when
      list.find(
        list.range(n + 1, limit),
        fn(m) { bytearray.take(blake2b_256(tag(m)), 1) == target },
      )
    is {
      Some(m) -> Some(Proof { first: tag(n), second: tag(m) })
      None -> find_collision(n + 1, limit)
    }
  }
}

fn arm(tx: Transaction) -> Bool {
  breaker.mint(t_seed(), 1, Arm, breaker_hash, tx)
}

fn break_with(proof: Proof, tx: Transaction) -> Bool {
  breaker.spend(t_seed(), 1, None, proof, OutputReference(#"a1", 0), tx) && breaker.mint(
    t_seed(),
    1,
    Break,
    breaker_hash,
    tx,
  )
}

test arm_mints_one_alive_locked_here() {
  arm(arm_tx(True, 1, True))
}

test arm_without_seed_fails() fail {
  arm(arm_tx(False, 1, True))
}

test arm_twice_the_supply_fails() fail {
  arm(arm_tx(True, 2, True))
}

test arm_sending_alive_away_fails() fail {
  arm(arm_tx(True, 1, False))
}

test collision_burns_alive() {
  expect Some(proof) = find_collision(0, 64)
  break_with(proof, break_tx(-1))
}

test same_input_twice_is_not_a_proof() fail {
  break_with(Proof { first: "a", second: "a" }, break_tx(-1))
}

test non_colliding_inputs_rejected() fail {
  // Full 32-byte digests of different inputs never match.
  breaker.spend(
    t_seed(),
    32,
    None,
    Proof { first: "a", second: "b" },
    OutputReference(#"a1", 0),
    break_tx(-1),
  )
}

test alive_cannot_be_moved_without_burning() fail {
  // A valid proof but ALIVE is kept (e.g. moved elsewhere): rejected.
  expect Some(proof) = find_collision(0, 64)
  breaker.spend(
    t_seed(),
    1,
    None,
    proof,
    OutputReference(#"a1", 0),
    break_tx(0),
  )
}

/// The x402 crypto-break mission's agent finds this pair (x402/src/crypto.ts):
/// the off-chain verifier and this validator agree it is a collision.
test x402_mission_proof_is_a_breaker_proof() {
  let proof = Proof { first: "first-light-2837", second: "first-light-4640" }
  and {
    collides(proof, 3),
    collides(proof, 2),
  }
}
