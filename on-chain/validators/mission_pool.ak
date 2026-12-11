//// Mission pool: pay thousands of contributors at once (spec/first-light.md §9).
////
//// A mission is a public call ("an asteroid may hit; here is the brief") with
//// money behind it. When the work is done, the committee does not pay people
//// one by one. It publishes one Merkle root per shard: the fingerprint of a
//// list of (index, beneficiary, amount). Each contributor, or anyone relaying
//// for them, then withdraws their own line with a proof. A bitmap in the shard
//// datum marks each line as claimed, so nobody is paid twice.
////
//// Every claim spends one shard UTxO, so claims on the same shard queue up one
//// per block; claims on different shards run in parallel. With 256 shards and
//// a block every ~20 s that is more than 10 000 payouts in a quarter of an hour.
////
//// Shards are authentic: each carries a token of this policy, minted once
//// through `seed` in a transaction the committee authorizes. A UTxO someone
//// else sends to the address has no token and can only pay out its own money.

use aiken/cbor
use aiken/collection/dict
use aiken/collection/list
use aiken/crypto.{blake2b_256}
use aiken/interval
use aiken/math
use aiken/primitive/bytearray
use cardano/address.{Address, Credential, Script, VerificationKey}
use cardano/assets.{AssetName, Assets, PolicyId, lovelace_of, quantity_of}
use cardano/transaction.{
  InlineDatum, Input, Output, OutputReference, Transaction,
}
use contracts_library/authorization.{is_authorized}
use first_light/guards

/// What a mission pays in: ADA, or any native token (a dollar stablecoin
/// keeps a contributor's reward from swinging with the market).
pub type Currency {
  Ada
  Token { policy: PolicyId, name: AssetName }
}

pub type MissionShard {
  /// blake2b_256 of the public mission brief (what to do, where the data is).
  brief: ByteArray,
  currency: Currency,
  /// Merkle root of this shard's payout list; zero until the committee sets it.
  root: ByteArray,
  shard: Int,
  /// Bit i set = line i already claimed. Bit 0 is the top bit of byte 0.
  claimed: ByteArray,
  committee: Credential,
  /// POSIX ms. Claims stop here; after it the committee may sweep what's left.
  deadline: Int,
}

/// One line of the payout list; `amount` is in the mission's currency.
pub type Leaf {
  index: Int,
  beneficiary: Address,
  amount: Int,
}

pub type Step {
  sibling: ByteArray,
  sibling_on_left: Bool,
}

pub type PoolMint {
  /// Mint one token per shard, once, through `seed`.
  Open
  /// Burn shard tokens (sweep).
  Retire
}

pub type PoolSpend {
  /// Anyone adds money; nothing else changes.
  Fund
  /// The committee publishes the payout root, once, before the deadline.
  Publish { root: ByteArray }
  /// Pay one line of the list to its beneficiary.
  ClaimShare { leaf: Leaf, proof: List<Step> }
  /// After the deadline the committee takes back what nobody claimed.
  Sweep
}

pub const no_root: ByteArray =
  #"0000000000000000000000000000000000000000000000000000000000000000"

// ------------------------------- Merkle --------------------------------------

/// Leaves and nodes are hashed with different prefixes, so an inner node can
/// never be passed off as a leaf.
pub fn leaf_hash(leaf: Leaf) -> ByteArray {
  blake2b_256(bytearray.push(cbor.serialise(leaf), 0))
}

pub fn node_hash(left: ByteArray, right: ByteArray) -> ByteArray {
  blake2b_256(bytearray.push(bytearray.concat(left, right), 1))
}

pub fn merkle_root(leaf: Leaf, proof: List<Step>) -> ByteArray {
  list.foldl(
    proof,
    leaf_hash(leaf),
    fn(step, acc) {
      if step.sibling_on_left {
        node_hash(step.sibling, acc)
      } else {
        node_hash(acc, step.sibling)
      }
    },
  )
}

// ------------------------------- Bitmap --------------------------------------

pub fn set_bit(bits: ByteArray, ix: Int) -> ByteArray {
  let byte_ix = ix / 8
  let old = bytearray.at(bits, byte_ix)
  let rest = bytearray.push(
    bytearray.drop(bits, byte_ix + 1),
    old + math.pow2(7 - ix % 8),
  )
  bytearray.concat(bytearray.take(bits, byte_ix), rest)
}

pub fn shard_name(shard: Int) -> ByteArray {
  bytearray.from_int_big_endian(shard, 2)
}

// ------------------------------- Helpers -------------------------------------

fn own_tokens(value: Assets, policy: PolicyId) -> Pairs<ByteArray, Int> {
  value |> assets.tokens(policy) |> dict.to_pairs()
}

pub fn amount_of(value: Assets, currency: Currency) -> Int {
  when currency is {
    Ada -> lovelace_of(value)
    Token { policy, name } -> quantity_of(value, policy, name)
  }
}

/// Everything in a value except ADA and the mission's currency.
fn others(value: Assets, currency: Currency) -> Assets {
  let rest = assets.without_lovelace(value)
  when currency is {
    Ada -> rest
    Token { policy, name } ->
      assets.add(rest, policy, name, -quantity_of(value, policy, name))
  }
}

fn authorized(cred: Credential, tx: Transaction) -> Bool {
  is_authorized(cred, tx.extra_signatories, tx.withdrawals)
}

fn shard_datum(out: Output) -> MissionShard {
  expect InlineDatum(data) = out.datum
  expect d: MissionShard = data
  d
}

/// The one output that carries this shard's token on, with the expected datum.
fn continuing(
  tx: Transaction,
  input: Input,
  policy: PolicyId,
  datum: MissionShard,
) -> Output {
  expect [out] = list.filter(
    tx.outputs,
    fn(o) { own_tokens(o.value, policy) != [] },
  )
  expect out.address == input.output.address
  expect
    others(out.value, datum.currency) == others(
      input.output.value,
      datum.currency,
    )
  expect shard_datum(out) == datum
  out
}

fn paid(tx: Transaction, to: Address, currency: Currency) -> Int {
  list.foldl(
    tx.outputs,
    0,
    fn(o, acc) {
      if o.address == to {
        acc + amount_of(o.value, currency)
      } else {
        acc
      }
    },
  )
}

// ------------------------------- Validator -----------------------------------

validator mission_pool(seed: OutputReference) {
  mint(action: PoolMint, own_policy: PolicyId, tx: Transaction) {
    let minted = own_tokens(tx.mint, own_policy)
    when action is {
      Open -> {
        expect list.any(tx.inputs, fn(i) { i.output_reference == seed })
        expect minted != []
        list.all(
          minted,
          fn(Pair(name, qty)) {
            expect qty == 1
            expect [out] = list.filter(
              tx.outputs,
              fn(o) {
                own_tokens(o.value, own_policy) != [] && own_tokens(
                  o.value,
                  own_policy,
                ) == [Pair(name, 1)]
              },
            )
            let d = shard_datum(out)
            and {
              out.address.payment_credential == Script(own_policy),
              others(out.value, d.currency) == assets.from_asset(
                own_policy,
                name,
                1,
              ),
              shard_name(d.shard) == name,
              d.root == no_root,
              d.claimed == bytearray.from_int_big_endian(
                0,
                bytearray.length(d.claimed),
              ),
              authorized(d.committee, tx),
            }
          },
        )
      }
      Retire -> list.all(minted, fn(Pair(_, qty)) { qty < 0 })
    }
  }

  spend(
    datum: Option<MissionShard>,
    action: PoolSpend,
    own_ref: OutputReference,
    tx: Transaction,
  ) {
    expect Some(d) = datum
    expect Some(input) = transaction.find_input(tx.inputs, own_ref)
    expect Script(policy) = input.output.address.payment_credential
    // Only real shards, and one per transaction: one output can't be counted
    // as the payment for two claims.
    expect [Pair(name, 1)] = own_tokens(input.output.value, policy)
    expect shard_name(d.shard) == name
    expect [_] = list.filter(
      tx.inputs,
      fn(i) { i.output.address.payment_credential == Script(policy) },
    )
    let before_in = amount_of(input.output.value, d.currency)
    // The shard never gives away its own ADA (min-UTxO) on a token mission.
    let keeps_ada = fn(out: Output) {
      lovelace_of(out.value) >= lovelace_of(input.output.value) || d.currency == Ada
    }
    when action is {
      Fund -> {
        let out = continuing(tx, input, policy, d)
        and {
          amount_of(out.value, d.currency) > before_in,
          keeps_ada(out),
        }
      }
      Publish { root } -> {
        let out = continuing(tx, input, policy, MissionShard { ..d, root })
        and {
          d.root == no_root,
          root != no_root,
          authorized(d.committee, tx),
          guards.before(tx, d.deadline),
          amount_of(out.value, d.currency) >= before_in,
          keeps_ada(out),
        }
      }
      ClaimShare { leaf, proof } -> {
        let Leaf { index, beneficiary, amount } = leaf
        expect d.root != no_root
        expect index >= 0 && index < 8 * bytearray.length(d.claimed)
        expect !bytearray.test_bit(d.claimed, index)
        let out = continuing(
          tx,
          input,
          policy,
          MissionShard { ..d, claimed: set_bit(d.claimed, index) },
        )
        and {
          amount > 0,
          merkle_root(leaf, proof) == d.root,
          guards.before(tx, d.deadline),
          paid(tx, beneficiary, d.currency) >= amount,
          amount_of(out.value, d.currency) >= before_in - amount,
          keeps_ada(out),
        }
      }
      Sweep -> and {
          authorized(d.committee, tx),
          guards.at_or_after(tx, d.deadline),
          own_tokens(tx.mint, policy) == [Pair(name, -1)],
        }
    }
  }

  else(_) {
    fail
  }
}

// ================================ Tests ======================================

const pool: ByteArray =
  #"0000000000000000000000000000000000000000000000000000aa01"

const committee_key: ByteArray =
  #"0000000000000000000000000000000000000000000000000000cc01"

const relayer_key: ByteArray =
  #"0000000000000000000000000000000000000000000000000000ee01"

const deadline: Int = 10_000

fn agent(n: Int) -> Address {
  address.from_verification_key(bytearray.from_int_big_endian(n, 28))
}

fn leaves() -> List<Leaf> {
  [
    Leaf { index: 0, beneficiary: agent(1), amount: 2_000_000 },
    Leaf { index: 1, beneficiary: agent(2), amount: 3_000_000 },
    Leaf { index: 2, beneficiary: agent(3), amount: 5_000_000 },
    Leaf { index: 3, beneficiary: agent(4), amount: 1_500_000 },
  ]
}

fn h(i: Int) -> ByteArray {
  expect Some(l) = list.at(leaves(), i)
  leaf_hash(l)
}

fn root4() -> ByteArray {
  node_hash(node_hash(h(0), h(1)), node_hash(h(2), h(3)))
}

/// Proof for leaf 2: its sibling 3 on the right, then node(0,1) on the left.
fn proof2() -> List<Step> {
  [
    Step { sibling: h(3), sibling_on_left: False },
    Step { sibling: node_hash(h(0), h(1)), sibling_on_left: True },
  ]
}

fn leaf2() -> Leaf {
  expect Some(l) = list.at(leaves(), 2)
  l
}

fn shard(root: ByteArray, claimed: ByteArray) -> MissionShard {
  MissionShard {
    brief: #"a5",
    currency: Ada,
    root,
    shard: 0,
    claimed,
    committee: VerificationKey(committee_key),
    deadline,
  }
}

fn shard_out(d: MissionShard, lovelace: Int) -> Output {
  Output {
    address: address.from_script(pool),
    value: assets.from_lovelace(lovelace)
      |> assets.add(pool, shard_name(d.shard), 1),
    datum: InlineDatum(d),
    reference_script: None,
  }
}

fn pay(to: Address, lovelace: Int) -> Output {
  Output {
    address: to,
    value: assets.from_lovelace(lovelace),
    datum: transaction.NoDatum,
    reference_script: None,
  }
}

fn spend_tx(
  input: MissionShard,
  in_lovelace: Int,
  outputs: List<Output>,
  signer: ByteArray,
  from: Int,
) -> Transaction {
  Transaction {
    ..transaction.placeholder,
    inputs: [
      Input {
        output_reference: OutputReference(#"01", 0),
        output: shard_out(input, in_lovelace),
      },
    ],
    outputs,
    extra_signatories: [signer],
    validity_range: interval.between(from, from + 100),
  }
}

fn run(d: MissionShard, action: PoolSpend, tx: Transaction) -> Bool {
  mission_pool.spend(
    OutputReference(#"00", 0),
    Some(d),
    action,
    OutputReference(#"01", 0),
    tx,
  )
}

test merkle_proof_rebuilds_root() {
  merkle_root(leaf2(), proof2()) == root4()
}

test set_bit_marks_one_line() {
  and {
    set_bit(#"0000", 2) == #"2000",
    set_bit(#"2000", 9) == #"2040",
    bytearray.test_bit(set_bit(#"0000", 13), 13),
  }
}

test agent_claims_its_line() {
  let d = shard(root4(), #"00")
  let after = shard(root4(), set_bit(#"00", 2))
  run(
    d,
    ClaimShare { leaf: leaf2(), proof: proof2() },
    spend_tx(
      d,
      20_000_000,
      [shard_out(after, 15_000_000), pay(agent(3), 5_000_000)],
      relayer_key,
      1000,
    ),
  )
}

test same_line_twice_fails() fail {
  let d = shard(root4(), set_bit(#"00", 2))
  let after = shard(root4(), set_bit(set_bit(#"00", 2), 2))
  run(
    d,
    ClaimShare { leaf: leaf2(), proof: proof2() },
    spend_tx(
      d,
      15_000_000,
      [shard_out(after, 10_000_000), pay(agent(3), 5_000_000)],
      relayer_key,
      1000,
    ),
  )
}

test inflated_amount_fails() fail {
  let d = shard(root4(), #"00")
  let fake = Leaf { ..leaf2(), amount: 15_000_000 }
  let after = shard(root4(), set_bit(#"00", 2))
  run(
    d,
    ClaimShare { leaf: fake, proof: proof2() },
    spend_tx(
      d,
      20_000_000,
      [shard_out(after, 5_000_000), pay(agent(3), 15_000_000)],
      relayer_key,
      1000,
    ),
  )
}

test redirected_payout_fails() fail {
  let d = shard(root4(), #"00")
  let after = shard(root4(), set_bit(#"00", 2))
  run(
    d,
    ClaimShare { leaf: leaf2(), proof: proof2() },
    spend_tx(
      d,
      20_000_000,
      [shard_out(after, 15_000_000), pay(agent(9), 5_000_000)],
      relayer_key,
      1000,
    ),
  )
}

test claim_that_drains_the_shard_fails() fail {
  let d = shard(root4(), #"00")
  let after = shard(root4(), set_bit(#"00", 2))
  run(
    d,
    ClaimShare { leaf: leaf2(), proof: proof2() },
    spend_tx(
      d,
      20_000_000,
      [
        shard_out(after, 2_000_000),
        pay(agent(3), 5_000_000),
        pay(agent(9), 13_000_000),
      ],
      relayer_key,
      1000,
    ),
  )
}

test claim_that_clears_other_bits_fails() fail {
  let d = shard(root4(), set_bit(#"00", 0))
  let after = shard(root4(), set_bit(#"00", 2))
  run(
    d,
    ClaimShare { leaf: leaf2(), proof: proof2() },
    spend_tx(
      d,
      20_000_000,
      [shard_out(after, 15_000_000), pay(agent(3), 5_000_000)],
      relayer_key,
      1000,
    ),
  )
}

test claim_after_deadline_fails() fail {
  let d = shard(root4(), #"00")
  let after = shard(root4(), set_bit(#"00", 2))
  run(
    d,
    ClaimShare { leaf: leaf2(), proof: proof2() },
    spend_tx(
      d,
      20_000_000,
      [shard_out(after, 15_000_000), pay(agent(3), 5_000_000)],
      relayer_key,
      deadline,
    ),
  )
}

test claim_before_root_fails() fail {
  let d = shard(no_root, #"00")
  let after = shard(no_root, set_bit(#"00", 2))
  run(
    d,
    ClaimShare { leaf: leaf2(), proof: proof2() },
    spend_tx(
      d,
      20_000_000,
      [shard_out(after, 15_000_000), pay(agent(3), 5_000_000)],
      relayer_key,
      1000,
    ),
  )
}

test two_shards_one_payment_fails() fail {
  let d = shard(root4(), #"00")
  let after = shard(root4(), set_bit(#"00", 2))
  let tx = spend_tx(
    d,
    20_000_000,
    [shard_out(after, 15_000_000), pay(agent(3), 5_000_000)],
    relayer_key,
    1000,
  )
  let other = Input {
    output_reference: OutputReference(#"02", 0),
    output: shard_out(MissionShard { ..d, shard: 1 }, 20_000_000),
  }
  run(
    d,
    ClaimShare { leaf: leaf2(), proof: proof2() },
    Transaction { ..tx, inputs: [other, ..tx.inputs] },
  )
}

test committee_publishes_root() {
  let d = shard(no_root, #"00")
  run(
    d,
    Publish { root: root4() },
    spend_tx(
      d,
      20_000_000,
      [shard_out(shard(root4(), #"00"), 20_000_000)],
      committee_key,
      1000,
    ),
  )
}

test stranger_publishes_root_fails() fail {
  let d = shard(no_root, #"00")
  run(
    d,
    Publish { root: root4() },
    spend_tx(
      d,
      20_000_000,
      [shard_out(shard(root4(), #"00"), 20_000_000)],
      relayer_key,
      1000,
    ),
  )
}

test root_cannot_be_replaced() fail {
  let d = shard(root4(), #"00")
  run(
    d,
    Publish { root: h(0) },
    spend_tx(
      d,
      20_000_000,
      [shard_out(shard(h(0), #"00"), 20_000_000)],
      committee_key,
      1000,
    ),
  )
}

test anyone_funds() {
  let d = shard(no_root, #"00")
  run(
    d,
    Fund,
    spend_tx(d, 20_000_000, [shard_out(d, 25_000_000)], relayer_key, 1000),
  )
}

test sweep_after_deadline() {
  let d = shard(root4(), #"00")
  let tx = spend_tx(
    d,
    20_000_000,
    [pay(agent(7), 20_000_000)],
    committee_key,
    deadline,
  )
  run(
    d,
    Sweep,
    Transaction { ..tx, mint: assets.from_asset(pool, shard_name(0), -1) },
  )
}

test sweep_before_deadline_fails() fail {
  let d = shard(root4(), #"00")
  let tx = spend_tx(
    d,
    20_000_000,
    [pay(agent(7), 20_000_000)],
    committee_key,
    1000,
  )
  run(
    d,
    Sweep,
    Transaction { ..tx, mint: assets.from_asset(pool, shard_name(0), -1) },
  )
}

test stranger_sweep_fails() fail {
  let d = shard(root4(), #"00")
  let tx = spend_tx(
    d,
    20_000_000,
    [pay(agent(7), 20_000_000)],
    relayer_key,
    deadline,
  )
  run(
    d,
    Sweep,
    Transaction { ..tx, mint: assets.from_asset(pool, shard_name(0), -1) },
  )
}

fn open_tx(spend_seed: Bool, signer: ByteArray, to_pool: Bool) -> Transaction {
  let d = shard(no_root, #"0000")
  let out = if to_pool {
    shard_out(d, 20_000_000)
  } else {
    Output { ..shard_out(d, 20_000_000), address: agent(9) }
  }
  Transaction {
    ..transaction.placeholder,
    inputs: if spend_seed {
      [
        Input {
          output_reference: OutputReference(#"00", 0),
          output: pay(agent(7), 50_000_000),
        },
      ]
    } else {
      []
    },
    outputs: [out],
    mint: assets.from_asset(pool, shard_name(0), 1),
    extra_signatories: [signer],
  }
}

test committee_opens_mission() {
  mission_pool.mint(
    OutputReference(#"00", 0),
    Open,
    pool,
    open_tx(True, committee_key, True),
  )
}

test open_without_seed_fails() fail {
  mission_pool.mint(
    OutputReference(#"00", 0),
    Open,
    pool,
    open_tx(False, committee_key, True),
  )
}

test open_by_stranger_fails() fail {
  mission_pool.mint(
    OutputReference(#"00", 0),
    Open,
    pool,
    open_tx(True, relayer_key, True),
  )
}

test shard_token_sent_away_fails() fail {
  mission_pool.mint(
    OutputReference(#"00", 0),
    Open,
    pool,
    open_tx(True, committee_key, False),
  )
}

// ---- Token missions (e.g. a dollar stablecoin) ----

const usd: ByteArray =
  #"0000000000000000000000000000000000000000000000000000dd01"

fn usd_shard(claimed: ByteArray) -> MissionShard {
  MissionShard { ..shard(root4(), claimed), currency: Token(usd, "USD") }
}

fn usd_out(d: MissionShard, ada: Int, dollars: Int) -> Output {
  Output {
    ..shard_out(d, ada),
    value: assets.from_lovelace(ada)
      |> assets.add(pool, shard_name(d.shard), 1)
      |> assets.add(usd, "USD", dollars),
  }
}

fn usd_pay(to: Address, dollars: Int) -> Output {
  Output {
    ..pay(to, 1_500_000),
    value: assets.from_lovelace(1_500_000) |> assets.add(usd, "USD", dollars),
  }
}

fn usd_tx(outputs: List<Output>) -> Transaction {
  let d = usd_shard(#"00")
  Transaction {
    ..spend_tx(d, 2_000_000, outputs, relayer_key, 1000),
    inputs: [
      Input {
        output_reference: OutputReference(#"01", 0),
        output: usd_out(d, 2_000_000, 20_000_000),
      },
    ],
  }
}

test agent_claims_in_stablecoin() {
  let after = usd_shard(set_bit(#"00", 2))
  run(
    usd_shard(#"00"),
    ClaimShare { leaf: leaf2(), proof: proof2() },
    usd_tx(
      [usd_out(after, 2_000_000, 15_000_000), usd_pay(agent(3), 5_000_000)],
    ),
  )
}

test stablecoin_claim_paid_in_ada_fails() fail {
  let after = usd_shard(set_bit(#"00", 2))
  run(
    usd_shard(#"00"),
    ClaimShare { leaf: leaf2(), proof: proof2() },
    usd_tx([usd_out(after, 2_000_000, 15_000_000), pay(agent(3), 5_000_000)]),
  )
}

test stablecoin_claim_taking_shard_ada_fails() fail {
  let after = usd_shard(set_bit(#"00", 2))
  run(
    usd_shard(#"00"),
    ClaimShare { leaf: leaf2(), proof: proof2() },
    usd_tx(
      [usd_out(after, 1_000_000, 15_000_000), usd_pay(agent(3), 5_000_000)],
    ),
  )
}

test stablecoin_claim_overpaying_fails() fail {
  let after = usd_shard(set_bit(#"00", 2))
  run(
    usd_shard(#"00"),
    ClaimShare { leaf: leaf2(), proof: proof2() },
    usd_tx(
      [usd_out(after, 2_000_000, 10_000_000), usd_pay(agent(3), 10_000_000)],
    ),
  )
}
