//// Shared types for First Light (see spec/first-light.md).

use aiken/crypto.{VerificationKeyHash}
use cardano/address.{Address, Credential}
use cardano/assets.{AssetName}
use cardano/transaction.{OutputReference}

// ----------------------------- Settings values -------------------------------

/// Pause window written by the guardians into the *emergency* Settings
/// instance. See spec §4 for the semantics.
pub type PauseWindow {
  paused_at: Int,
  pause_until: Int,
}

/// `current` value of the emergency Settings (single-field record, as
/// `settings_typed` requires).
pub type EmergencySettings {
  window: PauseWindow,
}

/// Protocol economics.
pub type Economics {
  fee_bps: Int,
  treasury: Address,
}

/// `current` value of the economic Settings (single-field record).
pub type EconomicSettings {
  econ: Economics,
}

// ------------------------------ First Light -----------------------------------

pub type ProgramDatum {
  sponsor: Credential,
  committee: Credential,
  min_deposit: Int,
  reveal_window: Int,
  response_window: Int,
  tiers: List<Int>,
  closing_from: Option<Int>,
}

pub type Reveal {
  report_digest: ByteArray,
  revealed_at: Int,
}

pub type ReportDatum {
  program_id: AssetName,
  hunter: VerificationKeyHash,
  commitment: ByteArray,
  severity_claim: Int,
  committed_at: Int,
  reveal: Option<Reveal>,
}

/// Every UTxO at the First Light address is either a program vault or a
/// report.
pub type FirstLightDatum {
  ProgramD(ProgramDatum)
  ReportD(ReportDatum)
}

pub type MintAction {
  /// Open a program: mint its NFT, one-shot through `seed`.
  CreateProgram { seed: OutputReference }
  /// Commit a finding to `program_id`: mint one report token.
  Commit { program_id: AssetName }
  /// Settle a report: burn one report token.
  BurnReport
  /// Close a program: burn its NFT.
  BurnProgram
}

pub type SpendAction {
  // Program redeemers
  TopUp
  Settle
  RequestClose
  Close
  // Report redeemers
  RevealReport { report_digest: ByteArray, salt: ByteArray }
  Accept { severity: Int, share_bps: Int }
  Reject
  Expire
  Claim
}
