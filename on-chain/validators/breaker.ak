//// Breaker: a guardian-free pause triggered by a mathematical proof
//// (spec/first-light.md §5.c). Anyone presenting two different inputs whose
//// blake2b_256 digests share the first `prefix_bytes` bytes mints a BROKEN
//// token, locked forever at this script's address. Consumers that see it as
//// a reference input stop. Without a valid proof nothing happens, so the
//// trigger cannot be spammed.

use aiken/collection/dict
use aiken/collection/list
use aiken/crypto.{blake2b_256}
use aiken/primitive/bytearray
use cardano/address.{Script}
use cardano/assets.{PolicyId}
use cardano/transaction.{OutputReference, Transaction}
use first_light/guards.{broken_name}

pub type Proof {
  first: ByteArray,
  second: ByteArray,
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

validator breaker(prefix_bytes: Int) {
  mint(proof: Proof, own_policy: PolicyId, tx: Transaction) {
    expect [Pair(name, 1)] = tx.mint
      |> assets.tokens(own_policy)
      |> dict.to_pairs()
    and {
      name == broken_name,
      collides(proof, prefix_bytes),
      // The token is locked at this script, whose spend handler always fails.
      list.any(
        tx.outputs,
        fn(o) {
          o.address.payment_credential == Script(own_policy) && assets.quantity_of(
            o.value,
            own_policy,
            broken_name,
          ) == 1
        },
      ),
    }
  }

  spend(_d: Option<Data>, _r: Data, _o: OutputReference, _tx: Transaction) {
    fail @"BROKEN is permanent"
  }

  else(_) {
    fail
  }
}

// ---------------------------------- Tests -------------------------------------

const breaker_hash: ByteArray =
  #"bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb"

fn break_tx(locked_here: Bool, amount: Int) -> Transaction {
  let target = if locked_here {
    address.from_script(breaker_hash)
  } else {
    address.from_verification_key(
      #"00000000000000000000000000000000000000000000000000000000",
    )
  }
  Transaction {
    ..transaction.placeholder,
    mint: assets.from_asset(breaker_hash, broken_name, amount),
    outputs: [
      transaction.Output {
        address: target,
        value: assets.from_lovelace(2_000_000)
          |> assets.add(breaker_hash, broken_name, amount),
        datum: transaction.NoDatum,
        reference_script: None,
      },
    ],
  }
}

/// Brute-force a 1-byte prefix collision among "first-light-<n>" inputs.
fn find_collision(n: Int, limit: Int) -> Option<Proof> {
  if n > limit {
    None
  } else {
    let first = bytearray.concat(
      "first-light-",
      bytearray.from_int_big_endian(n, 2),
    )
    let target = bytearray.take(blake2b_256(first), 1)
    let hit = list.find(
      list.range(n + 1, limit),
      fn(m) {
        bytearray.take(
          blake2b_256(
            bytearray.concat(
              "first-light-",
              bytearray.from_int_big_endian(m, 2),
            ),
          ),
          1,
        ) == target
      },
    )
    when hit is {
      Some(m) ->
        Some(
          Proof {
            first,
            second: bytearray.concat(
              "first-light-",
              bytearray.from_int_big_endian(m, 2),
            ),
          },
        )
      None -> find_collision(n + 1, limit)
    }
  }
}

test collision_found_and_accepted() {
  expect Some(proof) = find_collision(0, 64)
  breaker.mint(1, proof, breaker_hash, break_tx(True, 1))
}

test same_input_twice_is_not_a_proof() fail {
  breaker.mint(
    1,
    Proof { first: "a", second: "a" },
    breaker_hash,
    break_tx(True, 1),
  )
}

test non_colliding_inputs_rejected() fail {
  // Full 32-byte digests of different inputs never match.
  breaker.mint(
    32,
    Proof { first: "a", second: "b" },
    breaker_hash,
    break_tx(True, 1),
  )
}

test broken_token_must_stay_locked() fail {
  expect Some(proof) = find_collision(0, 64)
  breaker.mint(1, proof, breaker_hash, break_tx(False, 1))
}

test broken_can_never_be_spent() fail {
  breaker.spend(
    1,
    None,
    "",
    transaction.OutputReference(#"00", 0),
    transaction.placeholder,
  )
}
