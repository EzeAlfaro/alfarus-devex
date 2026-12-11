//// Time, pause and Settings helpers shared by First Light validators.

use aiken/collection/dict
use aiken/collection/list
use aiken/interval.{Finite, Interval, IntervalBound}
use cardano/assets.{AssetName, PolicyId}
use cardano/transaction.{Transaction}
use contracts_library/settings/utils.{get_settings_datum}
use first_light/types.{
  EconomicSettings, Economics, EmergencySettings, PauseWindow,
}

// ----------------------------------- Time -------------------------------------

/// Finite lower bound of the validity interval (fails if unbounded).
pub fn lower_bound(tx: Transaction) -> Int {
  let Interval { lower_bound: IntervalBound { bound_type, .. }, .. } = tx.validity_range
  expect Finite(t) = bound_type
  t
}

/// Finite upper bound of the validity interval (fails if unbounded).
pub fn upper_bound(tx: Transaction) -> Int {
  let Interval { upper_bound: IntervalBound { bound_type, .. }, .. } = tx.validity_range
  expect Finite(t) = bound_type
  t
}

/// Longest validity interval accepted when a transaction *records* a time
/// (commit, reveal, close request): 20 minutes. The ledger only requires the
/// lower bound to be in the past, with no limit, so without this cap a
/// timestamp taken from it could be back-dated arbitrarily.
pub const max_validity: Int = 1_200_000

/// The validity interval is finite and at most `max_validity` long, so its
/// lower bound is within `max_validity` of the real time.
pub fn tight(tx: Transaction) -> Bool {
  upper_bound(tx) - lower_bound(tx) <= max_validity
}

/// The whole validity interval is strictly before `deadline`.
pub fn before(tx: Transaction, deadline: Int) -> Bool {
  upper_bound(tx) < deadline
}

/// The whole validity interval is at or after `moment`.
pub fn at_or_after(tx: Transaction, moment: Int) -> Bool {
  lower_bound(tx) >= moment
}

// ---------------------------------- Pause -------------------------------------

/// Is a pause window in force for any instant of the transaction?
/// Windows longer than `max_pause` (or empty) are ignored, so no quorum can
/// freeze a consumer forever with a single write (spec §4). A transaction
/// whose interval may overlap a valid window is treated as paused; an
/// unbounded side counts as overlapping.
pub fn window_active(
  window: PauseWindow,
  tx: Transaction,
  max_pause: Int,
) -> Bool {
  let PauseWindow { paused_at, pause_until } = window
  let length = pause_until - paused_at
  if length <= 0 || length > max_pause {
    False
  } else {
    let Interval { lower_bound, upper_bound } = tx.validity_range
    let starts_after_window = when lower_bound.bound_type is {
      Finite(lo) -> lo >= pause_until
      _ -> False
    }
    let ends_before_window = when upper_bound.bound_type is {
      Finite(hi) -> hi < paused_at
      _ -> False
    }
    !(starts_after_window || ends_before_window)
  }
}

/// Read the emergency Settings and tell whether the protocol is paused.
pub fn paused_by_guardians(
  tx: Transaction,
  emergency_policy: PolicyId,
  emergency_name: AssetName,
  max_pause: Int,
) -> Bool {
  let datum = get_settings_datum(tx, emergency_policy, emergency_name)
  expect EmergencySettings { window }: EmergencySettings = datum.current
  window_active(window, tx, max_pause)
}

/// Is a BROKEN token (proof of a hash collision) among the reference inputs?
pub fn broken(tx: Transaction, breaker_policy: PolicyId) -> Bool {
  list.any(
    tx.reference_inputs,
    fn(input) {
      assets.quantity_of(input.output.value, breaker_policy, broken_name) > 0
    },
  )
}

pub const broken_name: ByteArray = "BROKEN"

/// Is an external canary still alive? A canary (e.g. cardanobikes'
/// quantum canary on preprod) is a UTxO holding a token that is burned when
/// someone breaks the cryptography it guards. While alive, a transaction can
/// show it as a reference input; once claimed, nobody can. Consumers that
/// require it therefore freeze automatically on a break.
pub fn canary_alive(tx: Transaction, canary_policy: PolicyId) -> Bool {
  list.any(
    tx.reference_inputs,
    fn(input) { assets.tokens(input.output.value, canary_policy) != dict.empty },
  )
}

/// Read the protocol economics from the economic Settings.
pub fn economics(
  tx: Transaction,
  econ_policy: PolicyId,
  econ_name: AssetName,
) -> Economics {
  let datum = get_settings_datum(tx, econ_policy, econ_name)
  expect EconomicSettings { econ }: EconomicSettings = datum.current
  econ
}

// ---------------------------------- Tests -------------------------------------

fn tx_between(lo: Int, hi: Int) -> Transaction {
  Transaction {
    ..transaction.placeholder,
    validity_range: interval.between(lo, hi),
  }
}

test tight_window_ok() {
  tight(tx_between(1000, 1000 + max_validity))
}

test wide_window_is_not_tight() {
  !tight(tx_between(0, 1000 + max_validity))
}

test window_active_inside() {
  window_active(PauseWindow(100, 200), tx_between(150, 160), 1000)
}

test window_inactive_before() {
  !window_active(PauseWindow(100, 200), tx_between(10, 99), 1000)
}

test window_inactive_after() {
  !window_active(PauseWindow(100, 200), tx_between(200, 300), 1000)
}

test window_active_when_overlapping_start() {
  window_active(PauseWindow(100, 200), tx_between(50, 100), 1000)
}

test window_ignored_when_too_long() {
  !window_active(PauseWindow(100, 5000), tx_between(150, 160), 1000)
}

test window_ignored_when_empty() {
  !window_active(PauseWindow(200, 100), tx_between(150, 160), 1000)
}

test window_active_when_unbounded() {
  window_active(
    PauseWindow(100, 200),
    Transaction {
      ..transaction.placeholder,
      validity_range: interval.everything,
    },
    1000,
  )
}
