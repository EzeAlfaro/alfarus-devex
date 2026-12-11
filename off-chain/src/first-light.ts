import {
  applyParamsToScript,
  type BuiltTx,
  type Data,
  deserializeAddress,
  deserializeDatum,
  guard,
  integer,
  mConStr,
  mConStr0,
  mConStr1,
  mConStr2,
  mConStr3,
  mOutputReference,
  mint,
  networkConfig,
  type NetworkInput,
  output,
  outputReference,
  referenceInput,
  resolveScriptHash,
  scriptAddress,
  serializeAddressObj,
  spend,
  TxBuilder,
  type TxWallet,
  type UTxO,
  validity,
} from "@meshsdk/core";

import {
  type Blueprint,
  bundledBlueprint,
  findValidator,
  type GiftCardProvider,
  LANGUAGE_VERSION,
  type SeedUtxo,
  type SettingsRef,
} from "./contract.js";
import {
  ALIVE_TOKEN_NAME_HEX,
  computeProgramId,
  normalizeHex,
  programNftNameHex,
  reportTokenNameHex,
} from "./hunter.js";
import { chainTime, ROVER_MAX_PAUSE_MS } from "./settings.js";

// First Light off-chain protocol bindings (spec/first-light-abi.md).
// Browser-safe (no node:fs) so frontends can import types and script derivation.

export const DEFAULT_BREAKER_PREFIX_BYTES = 2;
export const DEFAULT_ROVER_VERSION = 1;
export const TX_VALIDITY_TTL_MS = 180_000;

/** Real v2 quantum canary by cardanobikes on Cardano Preprod. */
export const PREPROD_QUANTUM_CANARY_POLICY =
  "742cfbac4a859e04bb4cd2e5addc7118aca64efd603227151c84145c";

export const PREPROD_QUANTUM_CANARY_UTXO = {
  txHash: "1b057c2797508ae6794f9b7b1924f09b79d0c96694f4cabbc09ef185bacfb46c",
  outputIndex: 0,
} as const;

export type FirstLightCredential =
  | { kind: "key"; hash: string }
  | { kind: "script"; hash: string };

export type ProgramDatumData = {
  sponsor: FirstLightCredential;
  committee: FirstLightCredential;
  minDepositLovelace: bigint;
  revealWindowMs: number;
  responseWindowMs: number;
  tiersLovelace: bigint[];
  closingFromMs: number | null;
};

export type RevealData = {
  reportDigest: string;
  revealedAtMs: number;
};

export type ReportDatumData = {
  programId: string;
  hunterVkh: string;
  commitment: string;
  severityClaim: number;
  committedAtMs: number;
  reveal: RevealData | null;
};

export type RoverStateData = {
  x: number;
  y: number;
  commanderVkh: string;
};

export type FirstLightScripts = {
  mintScript: string;
  spendScript: string;
  policyId: string;
  address: string;
  stakeCredentialHash: string | null;
};

export type BreakerScripts = {
  seedUtxo: SeedUtxo;
  prefixBytes: number;
  mintScript: string;
  spendScript: string;
  policyId: string;
  address: string;
  aliveUnit: string;
};

export type RoverScripts = {
  spendScript: string;
  scriptHash: string;
  address: string;
  canaryPolicyId: string;
};

export type FirstLightValidators = {
  firstLightMint: string;
  firstLightSpend: string;
  breakerMint: string;
  breakerSpend: string;
  roverSpend: string;
};

export function getFirstLightValidators(
  blueprint: Blueprint | null = bundledBlueprint,
): FirstLightValidators {
  if (!blueprint) {
    throw new Error(
      "No blueprint bundled. Build the on-chain component (`just build-on-chain`) " +
        "and run `npm run bundle-blueprint`.",
    );
  }
  return {
    firstLightMint: findValidator(blueprint, "first_light.first_light.mint"),
    firstLightSpend: findValidator(blueprint, "first_light.first_light.spend"),
    breakerMint: findValidator(blueprint, "breaker.breaker.mint"),
    breakerSpend: findValidator(blueprint, "breaker.breaker.spend"),
    roverSpend: findValidator(blueprint, "rover.rover.spend"),
  };
}

/**
 * Derive `first_light(econ_policy, econ_name)` scripts, policyId, and address.
 * Optionally attaches `stakeCredentialHash` so the script address uses that
 * staking credential (e.g. Eze's staking key on Preprod).
 */
export function deriveFirstLightScripts(
  econSettings: Pick<SettingsRef, "policyId" | "tokenName">,
  network: NetworkInput = "preprod",
  blueprint: Blueprint | null = bundledBlueprint,
  options?: { stakeCredentialHash?: string; isStakeScript?: boolean },
): FirstLightScripts {
  const { firstLightMint, firstLightSpend } = getFirstLightValidators(blueprint);
  const params = [
    normalizeHex(econSettings.policyId),
    normalizeHex(econSettings.tokenName),
  ];
  const mintScript = applyParamsToScript(firstLightMint, params);
  const spendScript = applyParamsToScript(firstLightSpend, params);
  const policyId = resolveScriptHash(mintScript, LANGUAGE_VERSION);
  const networkId = networkConfig(network).networkId === 1 ? 1 : 0;
  const stakeCred = options?.stakeCredentialHash
    ? normalizeHex(options.stakeCredentialHash)
    : null;

  const address = stakeCred
    ? serializeAddressObj(
        scriptAddress(policyId, stakeCred, Boolean(options?.isStakeScript)),
        networkId,
      )
    : new TxBuilder({ network }).scriptAddress({
        code: spendScript,
        version: LANGUAGE_VERSION,
      });

  return {
    mintScript,
    spendScript,
    policyId,
    address,
    stakeCredentialHash: stakeCred,
  };
}

/** Derive `breaker(seed, prefix_bytes)` scripts, policyId, and address. */
export function deriveBreakerScripts(
  seedUtxo: SeedUtxo,
  prefixBytes = DEFAULT_BREAKER_PREFIX_BYTES,
  network: NetworkInput = "preprod",
  blueprint: Blueprint | null = bundledBlueprint,
): BreakerScripts {
  const { breakerMint, breakerSpend } = getFirstLightValidators(blueprint);
  const seed = outputReference(normalizeHex(seedUtxo.txHash), seedUtxo.outputIndex);
  const prefix = integer(prefixBytes);
  const mintScript = applyParamsToScript(breakerMint, [seed, prefix], "JSON");
  const spendScript = applyParamsToScript(breakerSpend, [seed, prefix], "JSON");
  const policyId = resolveScriptHash(mintScript, LANGUAGE_VERSION);
  const builder = new TxBuilder({ network });
  return {
    seedUtxo: {
      txHash: normalizeHex(seedUtxo.txHash),
      outputIndex: seedUtxo.outputIndex,
    },
    prefixBytes,
    mintScript,
    spendScript,
    policyId,
    address: builder.scriptAddress({ code: spendScript, version: LANGUAGE_VERSION }),
    aliveUnit: policyId + ALIVE_TOKEN_NAME_HEX,
  };
}

/**
 * Arm the one-shot `breaker(seed, prefix_bytes)` canary: spends `seed` UTxO,
 * mints `+1 ALIVE` (`Arm = Constr 0 []`), and locks it (with ADA only) at the
 * breaker script address.
 */
export async function armBreaker(input: {
  provider: GiftCardProvider;
  network: NetworkInput;
  wallet: TxWallet;
  prefixBytes?: number;
  lockLovelace?: bigint;
  blueprint?: Blueprint | null;
}): Promise<{ built: BuiltTx; breaker: BreakerScripts; seedUtxo: SeedUtxo }> {
  const builder = new TxBuilder({ network: input.network, provider: input.provider });
  const { utxos } = await builder.readPayer(input.wallet);
  const seed = utxos[0];
  if (seed === undefined) throw new Error("No UTxOs found in wallet to arm Breaker");

  const seedUtxo: SeedUtxo = { txHash: seed.txHash, outputIndex: seed.outputIndex };
  const breaker = deriveBreakerScripts(
    seedUtxo,
    input.prefixBytes ?? DEFAULT_BREAKER_PREFIX_BYTES,
    input.network,
    input.blueprint,
  );
  const built = await builder.build(
    [
      output({
        address: breaker.address,
        value: {
          lovelace: input.lockLovelace ?? 2_000_000n,
          [breaker.aliveUnit]: 1n,
        },
        label: "breakerAlive",
      }),
      mint.plutus({
        script: { code: breaker.mintScript, version: LANGUAGE_VERSION },
        redeemer: { data: mConStr0([]) }, // Arm = Constr 0 []
        assets: { [ALIVE_TOKEN_NAME_HEX]: 1n },
      }),
      spend.pubKey({ utxo: seed, label: "breakerSeed" }),
    ],
    { payer: input.wallet },
  );
  return { built, breaker, seedUtxo };
}

/**
 * Derive `rover(version, emergency_policy, emergency_name, breaker_policy, canary_policy, max_pause)`.
 */
export function deriveRoverScripts(
  params: {
    version?: number;
    emergencySettings: Pick<SettingsRef, "policyId" | "tokenName">;
    breakerPolicyId: string;
    canaryPolicyId?: string;
    maxPauseMs?: number;
  },
  network: NetworkInput = "preprod",
  blueprint: Blueprint | null = bundledBlueprint,
): RoverScripts {
  const { roverSpend } = getFirstLightValidators(blueprint);
  const canaryPolicyId = normalizeHex(
    params.canaryPolicyId ?? PREPROD_QUANTUM_CANARY_POLICY,
  );
  const spendScript = applyParamsToScript(roverSpend, [
    params.version ?? DEFAULT_ROVER_VERSION,
    normalizeHex(params.emergencySettings.policyId),
    normalizeHex(params.emergencySettings.tokenName),
    normalizeHex(params.breakerPolicyId),
    canaryPolicyId,
    params.maxPauseMs ?? ROVER_MAX_PAUSE_MS,
  ]);
  const scriptHash = resolveScriptHash(spendScript, LANGUAGE_VERSION);
  const builder = new TxBuilder({ network });
  return {
    spendScript,
    scriptHash,
    address: builder.scriptAddress({ code: spendScript, version: LANGUAGE_VERSION }),
    canaryPolicyId,
  };
}

// =============================================================================
// Plutus Data Encoders & Decoders (spec/first-light-abi.md)
// =============================================================================

export function credentialData(cred: FirstLightCredential): Data {
  return cred.kind === "key"
    ? mConStr0([normalizeHex(cred.hash)])
    : mConStr1([normalizeHex(cred.hash)]);
}

export function optionIntData(val: number | null): Data {
  return val === null ? mConStr1([]) : mConStr0([BigInt(Math.trunc(val))]);
}

export function encodeProgramDatum(program: ProgramDatumData): Data {
  return mConStr0([
    mConStr0([
      credentialData(program.sponsor),
      credentialData(program.committee),
      program.minDepositLovelace,
      BigInt(Math.trunc(program.revealWindowMs)),
      BigInt(Math.trunc(program.responseWindowMs)),
      program.tiersLovelace,
      optionIntData(program.closingFromMs),
    ]),
  ]);
}

export function encodeRevealData(reveal: RevealData | null): Data {
  if (reveal === null) return mConStr1([]);
  return mConStr0([
    mConStr0([normalizeHex(reveal.reportDigest), BigInt(Math.trunc(reveal.revealedAtMs))]),
  ]);
}

export function encodeReportDatum(report: ReportDatumData): Data {
  return mConStr1([
    mConStr0([
      normalizeHex(report.programId),
      normalizeHex(report.hunterVkh),
      normalizeHex(report.commitment),
      BigInt(report.severityClaim),
      BigInt(Math.trunc(report.committedAtMs)),
      encodeRevealData(report.reveal),
    ]),
  ]);
}

export function encodeRoverState(state: RoverStateData): Data {
  return mConStr0([
    BigInt(state.x),
    BigInt(state.y),
    normalizeHex(state.commanderVkh),
  ]);
}

type PlutusJson = {
  constructor?: number | bigint;
  fields?: PlutusJson[];
  int?: number | bigint;
  bytes?: string;
  list?: PlutusJson[];
};

function decodeCredential(obj: PlutusJson | undefined): FirstLightCredential {
  const idx = Number(obj?.constructor ?? -1);
  const hash = obj?.fields?.[0]?.bytes;
  if ((idx !== 0 && idx !== 1) || !hash) {
    throw new Error("Invalid FirstLight Credential datum");
  }
  return { kind: idx === 0 ? "key" : "script", hash };
}

export function decodeProgramDatum(datumCbor: string): ProgramDatumData {
  const root = deserializeDatum<PlutusJson>(datumCbor);
  if (Number(root.constructor) !== 0) {
    throw new Error("Expected ProgramD (Constr 0)");
  }
  const inner = root.fields?.[0];
  const f = inner?.fields ?? [];
  if (Number(inner?.constructor) !== 0 || f.length < 7) {
    throw new Error("Malformed ProgramDatum");
  }
  const closingOpt = f[6]!;
  const closingFromMs =
    Number(closingOpt.constructor) === 0 ? Number(closingOpt.fields?.[0]?.int) : null;
  return {
    sponsor: decodeCredential(f[0]),
    committee: decodeCredential(f[1]),
    minDepositLovelace: BigInt(f[2]!.int!),
    revealWindowMs: Number(f[3]!.int!),
    responseWindowMs: Number(f[4]!.int!),
    tiersLovelace: (f[5]!.list ?? []).map((item) => BigInt(item.int!)),
    closingFromMs,
  };
}

export function decodeReportDatum(datumCbor: string): ReportDatumData {
  const root = deserializeDatum<PlutusJson>(datumCbor);
  if (Number(root.constructor) !== 1) {
    throw new Error("Expected ReportD (Constr 1)");
  }
  const inner = root.fields?.[0];
  const f = inner?.fields ?? [];
  if (Number(inner?.constructor) !== 0 || f.length < 6) {
    throw new Error("Malformed ReportDatum");
  }
  const revOpt = f[5]!;
  let reveal: RevealData | null = null;
  if (Number(revOpt.constructor) === 0) {
    const revInner = revOpt.fields?.[0];
    reveal = {
      reportDigest: String(revInner?.fields?.[0]?.bytes),
      revealedAtMs: Number(revInner?.fields?.[1]?.int),
    };
  }
  return {
    programId: String(f[0]!.bytes),
    hunterVkh: String(f[1]!.bytes),
    commitment: String(f[2]!.bytes),
    severityClaim: Number(f[3]!.int),
    committedAtMs: Number(f[4]!.int),
    reveal,
  };
}

export function decodeRoverState(datumCbor: string): RoverStateData {
  const root = deserializeDatum<PlutusJson>(datumCbor);
  const f = root.fields ?? [];
  if (Number(root.constructor) !== 0 || f.length < 3) {
    throw new Error("Malformed RoverState datum");
  }
  return {
    x: Number(f[0]!.int),
    y: Number(f[1]!.int),
    commanderVkh: String(f[2]!.bytes),
  };
}

export function utxoLovelace(utxo: UTxO): bigint {
  const entry = utxo.output.amount.find((a) => a.unit === "lovelace");
  return BigInt(entry?.quantity ?? "0");
}

export function paymentKeyHashOfAddress(bech32Address: string): string {
  const { pubKeyHash } = deserializeAddress(bech32Address);
  if (!pubKeyHash) throw new Error(`Address has no payment key hash: ${bech32Address}`);
  return pubKeyHash;
}

export function stakeKeyHashOfAddress(bech32Address: string): {
  hash: string | null;
  isScript: boolean;
} {
  const parsed = deserializeAddress(bech32Address);
  if (parsed.stakeScriptCredentialHash) {
    return { hash: parsed.stakeScriptCredentialHash, isScript: true };
  }
  if (parsed.stakeCredentialHash) {
    return { hash: parsed.stakeCredentialHash, isScript: false };
  }
  return { hash: null, isScript: false };
}

// =============================================================================
// FirstLightContract — MeshJS TxBuilder Transactions
// =============================================================================

export type FirstLightContractInput = {
  provider: GiftCardProvider;
  network: NetworkInput;
  wallet: TxWallet;
  econSettings: SettingsRef;
  emergencySettings?: SettingsRef;
  stakeCredentialHash?: string;
  isStakeScript?: boolean;
  breakerSeedUtxo?: SeedUtxo;
  breakerPrefixBytes?: number;
  canaryPolicyId?: string;
  roverVersion?: number;
  roverMaxPauseMs?: number;
};

export class FirstLightContract {
  readonly scripts: FirstLightScripts;
  readonly breaker: BreakerScripts | null;
  readonly rover: RoverScripts | null;
  readonly econSettings: SettingsRef;
  readonly emergencySettings?: SettingsRef;

  private readonly provider: GiftCardProvider;
  private readonly wallet: TxWallet;
  private readonly builder: TxBuilder;

  constructor(input: FirstLightContractInput) {
    this.provider = input.provider;
    this.wallet = input.wallet;
    this.econSettings = input.econSettings;
    this.emergencySettings = input.emergencySettings;
    this.builder = new TxBuilder({ network: input.network, provider: input.provider });
    this.scripts = deriveFirstLightScripts(input.econSettings, input.network, bundledBlueprint, {
      stakeCredentialHash: input.stakeCredentialHash,
      isStakeScript: input.isStakeScript,
    });
    this.breaker = input.breakerSeedUtxo
      ? deriveBreakerScripts(
          input.breakerSeedUtxo,
          input.breakerPrefixBytes ?? DEFAULT_BREAKER_PREFIX_BYTES,
          input.network,
        )
      : null;
    this.rover =
      input.emergencySettings && this.breaker
        ? deriveRoverScripts(
            {
              version: input.roverVersion ?? DEFAULT_ROVER_VERSION,
              emergencySettings: input.emergencySettings,
              breakerPolicyId: this.breaker.policyId,
              canaryPolicyId: input.canaryPolicyId ?? PREPROD_QUANTUM_CANARY_POLICY,
              maxPauseMs: input.roverMaxPauseMs ?? ROVER_MAX_PAUSE_MS,
            },
            input.network,
          )
        : null;
  }

  /** Align a POSIX ms timestamp down to the exact slot boundary used by Plutus. */
  alignSlotTimeMs(ms: number): number {
    return this.builder.timeAt(this.builder.slotAt(ms));
  }

  /**
   * Create a First Light bug bounty program vault.
   * Mints `+1 P‖program_id` and locks `bountyLovelace` at `this.scripts.address`.
   */
  async createProgram(params: {
    bountyLovelace: bigint;
    sponsorVkh?: string;
    committeeVkh?: string;
    minDepositLovelace?: bigint;
    revealWindowMs?: number;
    responseWindowMs?: number;
    tiersLovelace?: bigint[];
  }): Promise<{ built: BuiltTx; programId: string; nftUnit: string }> {
    const { utxos, changeAddress } = await this.builder.readPayer(this.wallet);
    const seed = utxos[0];
    if (seed === undefined) throw new Error("No UTxOs found in wallet");

    const ownerVkh = paymentKeyHashOfAddress(changeAddress);
    const programId = computeProgramId({
      txHash: seed.txHash,
      outputIndex: seed.outputIndex,
    });
    const nftNameHex = programNftNameHex(programId);
    const nftUnit = this.scripts.policyId + nftNameHex;

    const datum: ProgramDatumData = {
      sponsor: { kind: "key", hash: params.sponsorVkh ?? ownerVkh },
      committee: { kind: "key", hash: params.committeeVkh ?? ownerVkh },
      minDepositLovelace: params.minDepositLovelace ?? 2_000_000n,
      revealWindowMs: params.revealWindowMs ?? 3_600_000,
      responseWindowMs: params.responseWindowMs ?? 3_600_000,
      tiersLovelace: params.tiersLovelace ?? [2_000_000n, 5_000_000n, 10_000_000n],
      closingFromMs: null,
    };

    const built = await this.builder.build(
      [
        spend.pubKey({ utxo: seed, label: "programSeed" }),
        mint.plutus({
          script: { code: this.scripts.mintScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr0([mOutputReference(seed.txHash, seed.outputIndex)]) },
          assets: { [nftNameHex]: 1n },
        }),
        output({
          address: this.scripts.address,
          value: { lovelace: params.bountyLovelace, [nftUnit]: 1n },
          datum: { type: "inline", data: encodeProgramDatum(datum) },
          label: "programVault",
        }),
      ],
      { payer: this.wallet },
    );
    return { built, programId, nftUnit };
  }

  /**
   * Commit a finding to `programUtxo`: mints `+1 R‖program_id`, locks deposit
   * `>= min_deposit`, sets `lower_bound == committed_at`, and hunter signs.
   */
  async commitReport(params: {
    programUtxo: UTxO;
    programId: string;
    commitmentHash: string;
    severityClaim?: number;
    depositLovelace?: bigint;
    nowMs?: number;
  }): Promise<{
    built: BuiltTx;
    committedAtMs: number;
    hunterVkh: string;
    reportUnit: string;
  }> {
    const program = decodeProgramDatum(params.programUtxo.output.plutusData!);
    const { changeAddress } = await this.builder.readPayer(this.wallet);
    const hunterVkh = paymentKeyHashOfAddress(changeAddress);

    const rawNow = params.nowMs ?? (await chainTime(this.provider));
    const committedAtMs = this.alignSlotTimeMs(rawNow);
    const deposit = params.depositLovelace ?? program.minDepositLovelace;
    const rtNameHex = reportTokenNameHex(params.programId);
    const reportUnit = this.scripts.policyId + rtNameHex;

    const reportDatum: ReportDatumData = {
      programId: params.programId,
      hunterVkh,
      commitment: normalizeHex(params.commitmentHash),
      severityClaim: params.severityClaim ?? 0,
      committedAtMs,
      reveal: null,
    };

    const built = await this.builder.build(
      [
        guard.pubKey({ keyHash: hunterVkh }),
        referenceInput({ utxo: params.programUtxo, label: "program" }),
        mint.plutus({
          script: { code: this.scripts.mintScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr1([normalizeHex(params.programId)]) },
          assets: { [rtNameHex]: 1n },
        }),
        output({
          address: this.scripts.address,
          value: { lovelace: deposit, [reportUnit]: 1n },
          datum: { type: "inline", data: encodeReportDatum(reportDatum) },
          label: "report",
        }),
        validity({ from: committedAtMs, until: committedAtMs + TX_VALIDITY_TTL_MS }),
      ],
      { payer: this.wallet },
    );

    return { built, committedAtMs, hunterVkh, reportUnit };
  }

  /**
   * Reveal a previously committed finding: spends `reportUtxo` with
   * `RevealReport(report_digest, salt)`, updates inline datum with `Some(Reveal)`,
   * and keeps `upper_bound < committed_at + reveal_window`.
   */
  async revealReport(params: {
    programUtxo: UTxO;
    reportUtxo: UTxO;
    reportDigestHex: string;
    saltHex: string;
    nowMs?: number;
  }): Promise<{ built: BuiltTx; revealedAtMs: number }> {
    const program = decodeProgramDatum(params.programUtxo.output.plutusData!);
    const report = decodeReportDatum(params.reportUtxo.output.plutusData!);
    const rtNameHex = reportTokenNameHex(report.programId);
    const reportUnit = this.scripts.policyId + rtNameHex;

    const rawNow = params.nowMs ?? (await chainTime(this.provider));
    const revealedAtMs = this.alignSlotTimeMs(rawNow);
    const deadline = report.committedAtMs + program.revealWindowMs;
    const until = Math.min(revealedAtMs + TX_VALIDITY_TTL_MS, deadline - 1000);
    if (until <= revealedAtMs) {
      throw new Error(
        `Reveal window already expired (committedAt=${report.committedAtMs}, deadline=${deadline})`,
      );
    }

    const updatedDatum: ReportDatumData = {
      ...report,
      reveal: {
        reportDigest: normalizeHex(params.reportDigestHex),
        revealedAtMs,
      },
    };

    const built = await this.builder.build(
      [
        guard.pubKey({ keyHash: report.hunterVkh }),
        referenceInput({ utxo: params.programUtxo, label: "program" }),
        spend.plutus({
          utxo: params.reportUtxo,
          script: { code: this.scripts.spendScript, version: LANGUAGE_VERSION },
          redeemer: {
            data: mConStr(4, [normalizeHex(params.reportDigestHex), normalizeHex(params.saltHex)]),
          },
          label: "report",
        }),
        output({
          address: this.scripts.address,
          value: { lovelace: utxoLovelace(params.reportUtxo), [reportUnit]: 1n },
          datum: { type: "inline", data: encodeReportDatum(updatedDatum) },
          label: "revealedReport",
        }),
        validity({ from: revealedAtMs, until }),
      ],
      { payer: this.wallet },
    );

    return { built, revealedAtMs };
  }

  /**
   * Accept a revealed report (committee action): spends program (`Settle`) +
   * report (`Accept(severity, share_bps)`), burns `-1 R‖id`, pays hunter & treasury.
   */
  async acceptReport(params: {
    programUtxo: UTxO;
    reportUtxo: UTxO;
    economicSettingsUtxo: UTxO;
    hunterAddress: string;
    treasuryAddress: string;
    feeBps: number;
    severity: number;
    shareBps?: number;
  }): Promise<{ built: BuiltTx; payoutLovelace: bigint; feeLovelace: bigint }> {
    const shareBps = params.shareBps ?? 10_000;
    const program = decodeProgramDatum(params.programUtxo.output.plutusData!);
    const report = decodeReportDatum(params.reportUtxo.output.plutusData!);

    const tier = program.tiersLovelace[params.severity];
    if (tier === undefined) {
      throw new Error(`Invalid severity tier ${params.severity}`);
    }
    const payoutLovelace = (tier * BigInt(shareBps)) / 10_000n;
    const feeLovelace = (payoutLovelace * BigInt(params.feeBps)) / 10_000n;
    const deposit = utxoLovelace(params.reportUtxo);
    const programIn = utxoLovelace(params.programUtxo);
    const programRemaining = programIn - payoutLovelace - feeLovelace;
    if (programRemaining < 1_500_000n) {
      throw new Error("Program vault lacks sufficient lovelace for payout + minUTxO");
    }

    const nftNameHex = programNftNameHex(report.programId);
    const nftUnit = this.scripts.policyId + nftNameHex;
    const rtNameHex = reportTokenNameHex(report.programId);

    const outputs = [
      output({
        address: this.scripts.address,
        value: { lovelace: programRemaining, [nftUnit]: 1n },
        datum: { type: "inline", data: encodeProgramDatum(program) },
        label: "programAfterSettle",
      }),
      output({
        address: params.hunterAddress,
        value: { lovelace: payoutLovelace + deposit },
        label: "hunterPayout",
      }),
    ];
    if (feeLovelace > 0n) {
      const treasuryOutputLovelace = feeLovelace < 1_000_000n ? 1_000_000n : feeLovelace;
      outputs.push(
        output({
          address: params.treasuryAddress,
          value: { lovelace: treasuryOutputLovelace },
          label: "treasuryFee",
        }),
      );
    }

    const parts = [
      ...(program.committee.kind === "key"
        ? [guard.pubKey({ keyHash: program.committee.hash })]
        : []),
      referenceInput({ utxo: params.economicSettingsUtxo, label: "economicSettings" }),
      spend.plutus({
        utxo: params.programUtxo,
        script: { code: this.scripts.spendScript, version: LANGUAGE_VERSION },
        redeemer: { data: mConStr1([]) },
        label: "program",
      }),
      spend.plutus({
        utxo: params.reportUtxo,
        script: { code: this.scripts.spendScript, version: LANGUAGE_VERSION },
        redeemer: {
          data: mConStr(5, [BigInt(params.severity), BigInt(shareBps)]),
        },
        label: "report",
      }),
      mint.plutus({
        script: { code: this.scripts.mintScript, version: LANGUAGE_VERSION },
        redeemer: { data: mConStr2([]) },
        assets: { [rtNameHex]: -1n },
      }),
      ...outputs,
    ];

    const built = await this.builder.build(parts, { payer: this.wallet });
    return { built, payoutLovelace, feeLovelace };
  }

  /**
   * Reject a revealed report (committee action, slashed deposit -> bounty).
   * Must satisfy `upper_bound < revealed_at + response_window`.
   */
  async rejectReport(params: {
    programUtxo: UTxO;
    reportUtxo: UTxO;
    nowMs?: number;
  }): Promise<{ built: BuiltTx }> {
    const program = decodeProgramDatum(params.programUtxo.output.plutusData!);
    const report = decodeReportDatum(params.reportUtxo.output.plutusData!);
    if (!report.reveal) throw new Error("Cannot reject an unrevealed report");

    const rawNow = params.nowMs ?? (await chainTime(this.provider));
    const fromMs = this.alignSlotTimeMs(rawNow);
    const deadline = report.reveal.revealedAtMs + program.responseWindowMs;
    const until = Math.min(fromMs + TX_VALIDITY_TTL_MS, deadline - 1000);
    if (until <= fromMs) {
      throw new Error("Response window expired; committee can no longer Reject");
    }

    const deposit = utxoLovelace(params.reportUtxo);
    const programOutLovelace = utxoLovelace(params.programUtxo) + deposit;
    const nftNameHex = programNftNameHex(report.programId);
    const nftUnit = this.scripts.policyId + nftNameHex;
    const rtNameHex = reportTokenNameHex(report.programId);

    const built = await this.builder.build(
      [
        ...(program.committee.kind === "key"
          ? [guard.pubKey({ keyHash: program.committee.hash })]
          : []),
        spend.plutus({
          utxo: params.programUtxo,
          script: { code: this.scripts.spendScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr1([]) },
          label: "program",
        }),
        spend.plutus({
          utxo: params.reportUtxo,
          script: { code: this.scripts.spendScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr(6, []) }, // Reject = Constr 6 []
          label: "report",
        }),
        mint.plutus({
          script: { code: this.scripts.mintScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr2([]) },
          assets: { [rtNameHex]: -1n },
        }),
        output({
          address: this.scripts.address,
          value: { lovelace: programOutLovelace, [nftUnit]: 1n },
          datum: { type: "inline", data: encodeProgramDatum(program) },
          label: "programSlashed",
        }),
        validity({ from: fromMs, until }),
      ],
      { payer: this.wallet },
    );
    return { built };
  }

  /**
   * Permissionless hunter Claim after `response_window` passes without committee
   * action: pays tier 0 at 100% (`share_bps = 10000`).
   */
  async claimReport(params: {
    programUtxo: UTxO;
    reportUtxo: UTxO;
    economicSettingsUtxo: UTxO;
    hunterAddress: string;
    treasuryAddress: string;
    feeBps: number;
    nowMs?: number;
  }): Promise<{ built: BuiltTx; payoutLovelace: bigint; feeLovelace: bigint }> {
    const program = decodeProgramDatum(params.programUtxo.output.plutusData!);
    const report = decodeReportDatum(params.reportUtxo.output.plutusData!);
    if (!report.reveal) {
      throw new Error("Cannot claim an unrevealed report");
    }

    const tier0 = program.tiersLovelace[0];
    if (tier0 === undefined) throw new Error("Program has no tier 0");
    const payoutLovelace = tier0;
    const feeLovelace = (payoutLovelace * BigInt(params.feeBps)) / 10_000n;
    const deposit = utxoLovelace(params.reportUtxo);
    const programRemaining = utxoLovelace(params.programUtxo) - payoutLovelace - feeLovelace;

    const rawNow = params.nowMs ?? (await chainTime(this.provider));
    const claimFromMs = this.alignSlotTimeMs(
      Math.max(rawNow, report.reveal.revealedAtMs + program.responseWindowMs),
    );

    const nftNameHex = programNftNameHex(report.programId);
    const nftUnit = this.scripts.policyId + nftNameHex;
    const rtNameHex = reportTokenNameHex(report.programId);

    const outputs = [
      output({
        address: this.scripts.address,
        value: { lovelace: programRemaining, [nftUnit]: 1n },
        datum: { type: "inline", data: encodeProgramDatum(program) },
        label: "programAfterClaim",
      }),
      output({
        address: params.hunterAddress,
        value: { lovelace: payoutLovelace + deposit },
        label: "hunterClaim",
      }),
    ];
    if (feeLovelace > 0n) {
      const treasuryOutputLovelace = feeLovelace < 1_000_000n ? 1_000_000n : feeLovelace;
      outputs.push(
        output({
          address: params.treasuryAddress,
          value: { lovelace: treasuryOutputLovelace },
          label: "treasuryFee",
        }),
      );
    }

    const built = await this.builder.build(
      [
        guard.pubKey({ keyHash: report.hunterVkh }),
        referenceInput({ utxo: params.economicSettingsUtxo, label: "economicSettings" }),
        spend.plutus({
          utxo: params.programUtxo,
          script: { code: this.scripts.spendScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr1([]) },
          label: "program",
        }),
        spend.plutus({
          utxo: params.reportUtxo,
          script: { code: this.scripts.spendScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr(8, []) },
          label: "report",
        }),
        mint.plutus({
          script: { code: this.scripts.mintScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr2([]) },
          assets: { [rtNameHex]: -1n },
        }),
        ...outputs,
        validity({ from: claimFromMs, until: claimFromMs + TX_VALIDITY_TTL_MS }),
      ],
      { payer: this.wallet },
    );

    return { built, payoutLovelace, feeLovelace };
  }

  /** Sponsor requests vault closure (`closing_from = Some(lower_bound)`). */
  async requestCloseProgram(params: {
    programUtxo: UTxO;
    programId: string;
    nowMs?: number;
  }): Promise<{ built: BuiltTx; closingFromMs: number }> {
    const program = decodeProgramDatum(params.programUtxo.output.plutusData!);
    const rawNow = params.nowMs ?? (await chainTime(this.provider));
    const closingFromMs = this.alignSlotTimeMs(rawNow);
    const nftUnit = this.scripts.policyId + programNftNameHex(params.programId);

    const built = await this.builder.build(
      [
        ...(program.sponsor.kind === "key"
          ? [guard.pubKey({ keyHash: program.sponsor.hash })]
          : []),
        spend.plutus({
          utxo: params.programUtxo,
          script: { code: this.scripts.spendScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr2([]) }, // RequestClose = Constr 2 []
          label: "program",
        }),
        output({
          address: this.scripts.address,
          value: { lovelace: utxoLovelace(params.programUtxo), [nftUnit]: 1n },
          datum: {
            type: "inline",
            data: encodeProgramDatum({ ...program, closingFromMs }),
          },
          label: "programClosing",
        }),
        validity({ from: closingFromMs, until: closingFromMs + TX_VALIDITY_TTL_MS }),
      ],
      { payer: this.wallet },
    );
    return { built, closingFromMs };
  }

  /**
   * Sponsor closes program after grace period:
   * `lower_bound >= closing_from + reveal_window + 2 * response_window`.
   */
  async closeProgram(params: {
    programUtxo: UTxO;
    programId: string;
    nowMs?: number;
  }): Promise<{ built: BuiltTx }> {
    const program = decodeProgramDatum(params.programUtxo.output.plutusData!);
    if (program.closingFromMs === null) {
      throw new Error("Program has not requested closure yet");
    }
    const minCloseMs =
      program.closingFromMs + program.revealWindowMs + 2 * program.responseWindowMs;
    const rawNow = params.nowMs ?? (await chainTime(this.provider));
    const fromMs = this.alignSlotTimeMs(Math.max(rawNow, minCloseMs));
    const nftNameHex = programNftNameHex(params.programId);

    const built = await this.builder.build(
      [
        ...(program.sponsor.kind === "key"
          ? [guard.pubKey({ keyHash: program.sponsor.hash })]
          : []),
        spend.plutus({
          utxo: params.programUtxo,
          script: { code: this.scripts.spendScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr3([]) }, // Close = Constr 3 []
          label: "program",
        }),
        mint.plutus({
          script: { code: this.scripts.mintScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr3([]) }, // BurnProgram = Constr 3 []
          assets: { [nftNameHex]: -1n },
        }),
        validity({ from: fromMs, until: fromMs + TX_VALIDITY_TTL_MS }),
      ],
      { payer: this.wallet },
    );
    return { built };
  }

  /** Fetch the armed `ALIVE` UTxO at `this.breaker.address`, if still unburned. */
  async findBreakerAliveUtxo(): Promise<UTxO | undefined> {
    if (!this.breaker) {
      throw new Error("Breaker scripts require breakerSeedUtxo in FirstLightContract");
    }
    const utxos = await this.provider.fetchAddressUTxOs(
      this.breaker.address,
      this.breaker.aliveUnit,
    );
    return utxos[0];
  }

  /**
   * Breaker trigger: spend the armed `ALIVE` UTxO at `this.breaker.address` with
   * a `blake2b_256` prefix collision `Proof(first, second)` and burn `-1 ALIVE`
   * (`Break = Constr 1 []`). Once burned, any consumer requiring `ALIVE` freezes.
   */
  async breakProtocol(params: {
    firstHex: string;
    secondHex: string;
    aliveUtxo?: UTxO;
  }): Promise<BuiltTx> {
    if (!this.breaker) {
      throw new Error("Breaker scripts require breakerSeedUtxo in FirstLightContract");
    }
    const aliveUtxo = params.aliveUtxo ?? (await this.findBreakerAliveUtxo());
    if (!aliveUtxo) {
      throw new Error(
        `Breaker ALIVE UTxO not found at ${this.breaker.address} (already burned or not armed yet)`,
      );
    }
    return this.builder.build(
      [
        spend.plutus({
          utxo: aliveUtxo,
          script: { code: this.breaker.spendScript, version: LANGUAGE_VERSION },
          redeemer: {
            data: mConStr0([normalizeHex(params.firstHex), normalizeHex(params.secondHex)]),
          },
          label: "breakerAlive",
        }),
        mint.plutus({
          script: { code: this.breaker.mintScript, version: LANGUAGE_VERSION },
          redeemer: { data: mConStr1([]) }, // Break = Constr 1 []
          assets: { [ALIVE_TOKEN_NAME_HEX]: -1n },
        }),
      ],
      { payer: this.wallet },
    );
  }

  /** Lock the initial Rover UTxO (`x = 0, y = 0, commanderVkh`). */
  async lockRover(params?: {
    x?: number;
    y?: number;
    commanderVkh?: string;
    lovelace?: bigint;
  }): Promise<{ built: BuiltTx; state: RoverStateData }> {
    if (!this.rover) {
      throw new Error(
        "Rover scripts require emergencySettings and breakerSeedUtxo in FirstLightContract",
      );
    }
    const { changeAddress } = await this.builder.readPayer(this.wallet);
    const state: RoverStateData = {
      x: params?.x ?? 0,
      y: params?.y ?? 0,
      commanderVkh: params?.commanderVkh ?? paymentKeyHashOfAddress(changeAddress),
    };
    const built = await this.builder.build(
      [
        output({
          address: this.rover.address,
          value: { lovelace: params?.lovelace ?? 3_000_000n },
          datum: { type: "inline", data: encodeRoverState(state) },
          label: "roverInit",
        }),
      ],
      { payer: this.wallet },
    );
    return { built, state };
  }

  /**
   * Move the Rover `(dx, dy)` while referencing Emergency Settings, the
   * breaker's armed `ALIVE` UTxO, and the live quantum canary UTxO.
   */
  async moveRover(params: {
    roverUtxo: UTxO;
    emergencySettingsUtxo: UTxO;
    breakerAliveUtxo?: UTxO;
    canaryUtxo?: UTxO;
    dx: number;
    dy: number;
    nowMs?: number;
  }): Promise<{ built: BuiltTx; nextState: RoverStateData }> {
    if (!this.rover) {
      throw new Error(
        "Rover scripts require emergencySettings and breakerSeedUtxo in FirstLightContract",
      );
    }
    const state = decodeRoverState(params.roverUtxo.output.plutusData!);
    const nextState: RoverStateData = {
      ...state,
      x: state.x + params.dx,
      y: state.y + params.dy,
    };
    const { changeAddress } = await this.builder.readPayer(this.wallet);
    const signerVkh = paymentKeyHashOfAddress(changeAddress);
    const rawNow = params.nowMs ?? (await chainTime(this.provider));
    const fromMs = this.alignSlotTimeMs(rawNow);

    const parts = [
      guard.pubKey({ keyHash: signerVkh }),
      referenceInput({ utxo: params.emergencySettingsUtxo, label: "emergencySettings" }),
      ...(params.breakerAliveUtxo
        ? [referenceInput({ utxo: params.breakerAliveUtxo, label: "breakerAlive" })]
        : []),
      ...(params.canaryUtxo
        ? [referenceInput({ utxo: params.canaryUtxo, label: "canary" })]
        : []),
      spend.plutus({
        utxo: params.roverUtxo,
        script: { code: this.rover.spendScript, version: LANGUAGE_VERSION },
        redeemer: { data: mConStr0([BigInt(params.dx), BigInt(params.dy)]) },
        label: "rover",
      }),
      output({
        address: this.rover.address,
        value: params.roverUtxo.output.amount,
        datum: { type: "inline", data: encodeRoverState(nextState) },
        label: "roverNext",
      }),
      validity({ from: fromMs, until: fromMs + TX_VALIDITY_TTL_MS }),
    ];

    const built = await this.builder.build(parts, { payer: this.wallet });
    return { built, nextState };
  }

  /** Fetch UTxOs at `this.scripts.address` matching a given `programId`. */
  async findProgramUtxo(programId: string): Promise<UTxO | undefined> {
    const nftUnit = this.scripts.policyId + programNftNameHex(programId);
    const utxos = await this.provider.fetchAddressUTxOs(this.scripts.address, nftUnit);
    return utxos.find((u) => u.output.plutusData !== undefined);
  }

  /** Fetch UTxOs at `this.scripts.address` holding the Report token for `programId`. */
  async findReportUtxos(programId: string): Promise<UTxO[]> {
    const rtUnit = this.scripts.policyId + reportTokenNameHex(programId);
    return this.provider.fetchAddressUTxOs(this.scripts.address, rtUnit);
  }
}
