import {
  type BuiltTx,
  type Data,
  deserializeAddress,
  deserializeDatum,
  type IFetcher,
  mConStr0,
  mPubKeyAddress,
  mScriptAddress,
  networkConfig,
  type NetworkInput,
  resolveScriptHash,
  serializeAddressObj,
  toMeshUtxo,
  TxBuilder,
  type TxWallet,
  type UTxO,
} from "@meshsdk/core";
import {
  applyParts,
  launchParts,
  proposalTiming,
  proposeParts,
  SETTINGS_TOKEN_NAME,
  type SettingsDatum,
  type SettingsParams,
  settingsScriptAddress,
  settingsTypedScript,
} from "@contracts-library/meshjs";

import { findSettingsUtxo, type GiftCardProvider, type SettingsRef } from "./contract.js";

// Version note: @contracts-library/meshjs (package.json) ships the Settings
// validator that the on-chain code reads through contracts-library-aiken.
//
// First Light uses TWO independent `settings_typed` instances:
//   1. Economic Settings (applyDelay >= 24 h): `{ fee_bps, treasury }` — read by `first_light`.
//   2. Emergency Settings (applyDelay = 0):     `{ paused_at, pause_until }` — read by `rover`.
//
// Legacy GiftCard `ProtocolSettings` helpers remain exported below for backward
// compatibility with existing template tests.

/** How long a propose transaction stays valid (must outlast block production). */
export const PROPOSE_TTL_MS = 180_000;

/** Default 24-hour governance delay for Economic Settings (ms). */
export const ECONOMIC_APPLY_DELAY_MS = 86_400_000;

/** Default 1-hour maximum pause window accepted by Rover (ms). */
export const ROVER_MAX_PAUSE_MS = 3_600_000;

/**
 * The chain's "now": the latest block's time (POSIX ms). Supports Blockfrost,
 * Demeter, Yaci (`blocks/latest`), and Koios (`tip`).
 */
export async function chainTime(fetcher: IFetcher): Promise<number> {
  try {
    const block = await fetcher.get("blocks/latest");
    if (Number.isFinite(Number(block?.time))) {
      return Number(block.time) * 1000;
    }
  } catch {
    // Koios uses /tip instead of /blocks/latest; fall through below.
  }

  const tip = await fetcher.get("tip");
  const latest = Array.isArray(tip) ? tip[0] : tip;
  if (Number.isFinite(Number(latest?.block_time))) {
    return Number(latest.block_time) * 1000;
  }
  throw new Error("Unable to determine latest block time from chain provider");
}

/**
 * Everything needed to re-derive a Settings instance: its one-shot seed UTxO,
 * the key that may propose and apply changes, and the apply delay.
 */
export type SettingsDeployment = {
  seedUtxo: { txHash: string; outputIndex: number };
  /** Payment key hash allowed to propose and apply changes. */
  authKeyHash: string;
  /** Minimum ms between a proposal's validity window and its apply. */
  applyDelay: number;
};

/** Legacy GiftCard Settings state. */
export type SettingsState = {
  paused: boolean;
  pending: { paused: boolean; applyAfter: number } | null;
};

/** Emergency Settings pause window `{ paused_at, pause_until }` (POSIX ms). */
export type PauseWindow = {
  pausedAt: number;
  pauseUntil: number;
};

export type EmergencySettingsState = {
  window: PauseWindow;
  pending: { window: PauseWindow; applyAfter: number } | null;
};

/** Economic Settings `{ fee_bps, treasury }` read by the First Light vault. */
export type Economics = {
  feeBps: number;
  treasuryAddress: string;
};

export type EconomicSettingsState = {
  econ: Economics;
  pending: { econ: Economics; applyAfter: number } | null;
};

/** The contracts-library parameters of a deployment. */
export function settingsParams(deployment: SettingsDeployment): SettingsParams {
  const auth = { kind: "key", hash: deployment.authKeyHash } as const;
  return {
    seedUtxo: deployment.seedUtxo,
    proposeAuth: auth,
    applyAuth: auth,
    applyDelay: deployment.applyDelay,
    settingsTokenName: SETTINGS_TOKEN_NAME,
  };
}

/** The parameterised settings script (`settings_typed`). */
export function settingsScriptFor(deployment: SettingsDeployment) {
  return settingsTypedScript(settingsParams(deployment));
}

/** The settings NFT and address read by validators as a reference input. */
export function settingsRefFor(
  deployment: SettingsDeployment,
  networkId: number,
): SettingsRef {
  const script = settingsScriptFor(deployment);
  return {
    policyId: resolveScriptHash(script.code, script.version),
    tokenName: SETTINGS_TOKEN_NAME,
    address: settingsScriptAddress(script, networkId),
  };
}

type PlutusJson = {
  constructor?: number | bigint;
  fields?: PlutusJson[];
  int?: number | bigint;
  bytes?: string;
};

function constrIndex(value: PlutusJson | undefined): number | null {
  const index = value?.constructor;
  return typeof index === "number" || typeof index === "bigint" ? Number(index) : null;
}

/** Plutus `Option`: `Constr 0 [x]` is Some(x), `Constr 1 []` is None. */
function decodeOption(value: PlutusJson | undefined): PlutusJson | null {
  return constrIndex(value) === 0 ? (value?.fields?.[0] ?? null) : null;
}

/** The payment key hash behind a change address. */
function paymentKeyHash(address: string): string {
  const { pubKeyHash } = deserializeAddress(address);
  if (!pubKeyHash) throw new Error("The wallet's change address has no payment key");
  return pubKeyHash;
}

// =============================================================================
// First Light — Emergency Settings ({ paused_at, pause_until }, delay 0)
// =============================================================================

/**
 * `EmergencySettings = Constr 0 [ Constr 0 [paused_at, pause_until] ]`.
 * Unpaused value: `pausedAt = 0, pauseUntil = 0`.
 */
export function emergencySettingsData(window: PauseWindow): Data {
  return mConStr0([
    mConStr0([BigInt(Math.trunc(window.pausedAt)), BigInt(Math.trunc(window.pauseUntil))]),
  ]);
}

function decodePauseWindow(value: PlutusJson | undefined): PauseWindow {
  const inner = value?.fields?.[0];
  const pausedAt = inner?.fields?.[0]?.int;
  const pauseUntil = inner?.fields?.[1]?.int;
  if (
    constrIndex(value) !== 0 ||
    constrIndex(inner) !== 0 ||
    pausedAt === undefined ||
    pauseUntil === undefined
  ) {
    throw new Error("Settings value is not an EmergencySettings record");
  }
  return { pausedAt: Number(pausedAt), pauseUntil: Number(pauseUntil) };
}

export function decodeEmergencySettings(datumCbor: string): {
  state: EmergencySettingsState;
  datum: SettingsDatum;
} {
  const json = deserializeDatum<PlutusJson>(datumCbor);
  const [current, next, nextApply] = json.fields ?? [];
  const window = decodePauseWindow(current);
  const nextValue = decodeOption(next);
  const nextApplyValue = decodeOption(nextApply);
  const pending =
    nextValue && nextApplyValue?.int !== undefined
      ? { window: decodePauseWindow(nextValue), applyAfter: Number(nextApplyValue.int) }
      : null;

  return {
    state: { window, pending },
    datum: {
      current: emergencySettingsData(window),
      next: pending ? emergencySettingsData(pending.window) : null,
      nextApply: pending ? pending.applyAfter : null,
    },
  };
}

/** Matches Aiken's `guards.window_active(window, tx, max_pause)` at instant `nowMs`. */
export function isPauseWindowActive(
  window: PauseWindow,
  nowMs = Date.now(),
  maxPauseMs = ROVER_MAX_PAUSE_MS,
): boolean {
  const length = window.pauseUntil - window.pausedAt;
  if (length <= 0 || length > maxPauseMs) return false;
  return nowMs >= window.pausedAt && nowMs < window.pauseUntil;
}

// =============================================================================
// First Light — Economic Settings ({ fee_bps, treasury }, delay >= 24 h)
// =============================================================================

/** Encode a Bech32 Cardano address as Mesh `Data` matching Plutus `Address`. */
export function addressToPlutusData(bech32Address: string): Data {
  const parsed = deserializeAddress(bech32Address);
  if (parsed.pubKeyHash) {
    return mPubKeyAddress(
      parsed.pubKeyHash,
      parsed.stakeCredentialHash || parsed.stakeScriptCredentialHash || "",
      Boolean(parsed.stakeScriptCredentialHash),
    );
  }
  if (parsed.scriptHash) {
    return mScriptAddress(
      parsed.scriptHash,
      parsed.stakeCredentialHash || parsed.stakeScriptCredentialHash || "",
      Boolean(parsed.stakeScriptCredentialHash),
    );
  }
  throw new Error(`Invalid Cardano address: ${bech32Address}`);
}

/** `EconomicSettings = Constr 0 [ Constr 0 [fee_bps, treasury: Address] ]`. */
export function economicSettingsData(econ: Economics): Data {
  return mConStr0([
    mConStr0([BigInt(Math.trunc(econ.feeBps)), addressToPlutusData(econ.treasuryAddress)]),
  ]);
}

function decodeEconomics(
  value: PlutusJson | undefined,
  networkId: 0 | 1,
): Economics {
  const inner = value?.fields?.[0];
  const feeBps = inner?.fields?.[0]?.int;
  const treasuryObj = inner?.fields?.[1];
  if (
    constrIndex(value) !== 0 ||
    constrIndex(inner) !== 0 ||
    feeBps === undefined ||
    !treasuryObj
  ) {
    throw new Error("Settings value is not an EconomicSettings record");
  }
  const treasuryAddress = serializeAddressObj(treasuryObj as never, networkId);
  return { feeBps: Number(feeBps), treasuryAddress };
}

export function decodeEconomicSettings(
  datumCbor: string,
  networkId: 0 | 1 = 0,
): {
  state: EconomicSettingsState;
  datum: SettingsDatum;
} {
  const json = deserializeDatum<PlutusJson>(datumCbor);
  const [current, next, nextApply] = json.fields ?? [];
  const econ = decodeEconomics(current, networkId);
  const nextValue = decodeOption(next);
  const nextApplyValue = decodeOption(nextApply);
  const pending =
    nextValue && nextApplyValue?.int !== undefined
      ? {
          econ: decodeEconomics(nextValue, networkId),
          applyAfter: Number(nextApplyValue.int),
        }
      : null;

  return {
    state: { econ, pending },
    datum: {
      current: economicSettingsData(econ),
      next: pending ? economicSettingsData(pending.econ) : null,
      nextApply: pending ? pending.applyAfter : null,
    },
  };
}

export type SettingsInput = {
  provider: GiftCardProvider;
  wallet: TxWallet;
  network: NetworkInput;
};

/** Launch the Emergency Settings instance (`applyDelay = 0`, unpaused `{0, 0}`). */
export async function launchEmergencySettings(
  input: SettingsInput & { applyDelay?: number; window?: PauseWindow },
): Promise<{ built: BuiltTx; deployment: SettingsDeployment }> {
  const builder = new TxBuilder({ network: input.network, provider: input.provider });
  const { utxos, changeAddress } = await builder.readPayer(input.wallet);
  const seed = utxos[0];
  if (seed === undefined) throw new Error("No UTxOs found in wallet");

  const authKeyHash = paymentKeyHash(changeAddress);
  const deployment: SettingsDeployment = {
    seedUtxo: { txHash: seed.txHash, outputIndex: seed.outputIndex },
    authKeyHash,
    applyDelay: input.applyDelay ?? 0,
  };
  const initialWindow = input.window ?? { pausedAt: 0, pauseUntil: 0 };

  const parts = launchParts({
    script: settingsScriptFor(deployment),
    seedUtxo: toMeshUtxo(seed),
    datum: {
      current: emergencySettingsData(initialWindow),
      next: null,
      nextApply: null,
    },
    applyAuth: { kind: "key", hash: authKeyHash },
    minUtxoLovelace: 2_500_000n,
    networkId: networkConfig(input.network).networkId === 1 ? 1 : 0,
  });
  const built = await builder.build(parts, { payer: input.wallet });
  return { built, deployment };
}

/** Launch the Economic Settings instance (`applyDelay >= 24 h`). */
export async function launchEconomicSettings(
  input: SettingsInput & {
    applyDelay?: number;
    feeBps?: number;
    treasuryAddress?: string;
  },
): Promise<{ built: BuiltTx; deployment: SettingsDeployment }> {
  const builder = new TxBuilder({ network: input.network, provider: input.provider });
  const { utxos, changeAddress } = await builder.readPayer(input.wallet);
  const seed = utxos[0];
  if (seed === undefined) throw new Error("No UTxOs found in wallet");

  const authKeyHash = paymentKeyHash(changeAddress);
  const deployment: SettingsDeployment = {
    seedUtxo: { txHash: seed.txHash, outputIndex: seed.outputIndex },
    authKeyHash,
    applyDelay: input.applyDelay ?? ECONOMIC_APPLY_DELAY_MS,
  };
  const econ: Economics = {
    feeBps: input.feeBps ?? 250,
    treasuryAddress: input.treasuryAddress ?? changeAddress,
  };

  const parts = launchParts({
    script: settingsScriptFor(deployment),
    seedUtxo: toMeshUtxo(seed),
    datum: {
      current: economicSettingsData(econ),
      next: null,
      nextApply: null,
    },
    applyAuth: { kind: "key", hash: authKeyHash },
    minUtxoLovelace: 2_500_000n,
    networkId: networkConfig(input.network).networkId === 1 ? 1 : 0,
  });
  const built = await builder.build(parts, { payer: input.wallet });
  return { built, deployment };
}

export class EmergencyProtocolSettings {
  readonly ref: SettingsRef;
  private readonly input: SettingsInput;
  private readonly deployment: SettingsDeployment;
  private readonly builder: TxBuilder;

  constructor(input: SettingsInput & { deployment: SettingsDeployment }) {
    this.input = input;
    this.deployment = input.deployment;
    this.ref = settingsRefFor(input.deployment, networkConfig(input.network).networkId);
    this.builder = new TxBuilder({ network: input.network, provider: input.provider });
  }

  async fetch(): Promise<{
    utxo: UTxO;
    state: EmergencySettingsState;
    datum: SettingsDatum;
  }> {
    const utxo = await findSettingsUtxo(this.input.provider, this.ref);
    if (utxo === undefined) {
      throw new Error(`Emergency Settings UTxO not found at ${this.ref.address}.`);
    }
    return { utxo, ...decodeEmergencySettings(utxo.output.plutusData!) };
  }

  async read(): Promise<EmergencySettingsState> {
    return (await this.fetch()).state;
  }

  async proposePauseWindow(
    window: PauseWindow,
    now?: number,
    ttlMs = PROPOSE_TTL_MS,
  ): Promise<{ built: BuiltTx; applyAfter: number }> {
    const validFrom = now ?? (await chainTime(this.input.provider));
    const { utxo, datum } = await this.fetch();
    const timing = {
      validFrom,
      applyDelay: this.deployment.applyDelay,
      ttlMs,
    };
    const parts = proposeParts({
      ...timing,
      script: settingsScriptFor(this.deployment),
      settingsUtxo: utxo,
      datum,
      newValue: emergencySettingsData(window),
      proposeAuth: { kind: "key", hash: this.deployment.authKeyHash },
    });
    const built = await this.builder.build(parts, { payer: this.input.wallet });
    return { built, applyAfter: proposalTiming(timing).nextApply };
  }

  async apply(now?: number): Promise<BuiltTx> {
    const validFrom = now ?? (await chainTime(this.input.provider));
    const { utxo, datum } = await this.fetch();
    const parts = applyParts({
      script: settingsScriptFor(this.deployment),
      settingsUtxo: utxo,
      datum,
      validFrom,
      applyAuth: { kind: "key", hash: this.deployment.authKeyHash },
    });
    return this.builder.build(parts, { payer: this.input.wallet });
  }
}

export class EconomicProtocolSettings {
  readonly ref: SettingsRef;
  private readonly input: SettingsInput;
  private readonly deployment: SettingsDeployment;
  private readonly builder: TxBuilder;
  private readonly networkId: 0 | 1;

  constructor(input: SettingsInput & { deployment: SettingsDeployment }) {
    this.input = input;
    this.deployment = input.deployment;
    this.networkId = networkConfig(input.network).networkId === 1 ? 1 : 0;
    this.ref = settingsRefFor(input.deployment, this.networkId);
    this.builder = new TxBuilder({ network: input.network, provider: input.provider });
  }

  async fetch(): Promise<{
    utxo: UTxO;
    state: EconomicSettingsState;
    datum: SettingsDatum;
  }> {
    const utxo = await findSettingsUtxo(this.input.provider, this.ref);
    if (utxo === undefined) {
      throw new Error(`Economic Settings UTxO not found at ${this.ref.address}.`);
    }
    return {
      utxo,
      ...decodeEconomicSettings(utxo.output.plutusData!, this.networkId),
    };
  }

  async read(): Promise<EconomicSettingsState> {
    return (await this.fetch()).state;
  }

  async proposeEconomics(
    econ: Economics,
    now?: number,
  ): Promise<{ built: BuiltTx; applyAfter: number }> {
    const validFrom = now ?? (await chainTime(this.input.provider));
    const { utxo, datum } = await this.fetch();
    const timing = {
      validFrom,
      applyDelay: this.deployment.applyDelay,
      ttlMs: PROPOSE_TTL_MS,
    };
    const parts = proposeParts({
      ...timing,
      script: settingsScriptFor(this.deployment),
      settingsUtxo: utxo,
      datum,
      newValue: economicSettingsData(econ),
      proposeAuth: { kind: "key", hash: this.deployment.authKeyHash },
    });
    const built = await this.builder.build(parts, { payer: this.input.wallet });
    return { built, applyAfter: proposalTiming(timing).nextApply };
  }

  async apply(now?: number): Promise<BuiltTx> {
    const validFrom = now ?? (await chainTime(this.input.provider));
    const { utxo, datum } = await this.fetch();
    const parts = applyParts({
      script: settingsScriptFor(this.deployment),
      settingsUtxo: utxo,
      datum,
      validFrom,
      applyAuth: { kind: "key", hash: this.deployment.authKeyHash },
    });
    return this.builder.build(parts, { payer: this.input.wallet });
  }
}

// =============================================================================
// Legacy GiftCard ProtocolSettings (kept for template compatibility)
// =============================================================================

export function protocolSettingsData(paused: boolean): Data {
  return mConStr0([{ alternative: paused ? 1 : 0, fields: [] }]);
}

function decodePaused(value: PlutusJson | undefined): boolean {
  const flag = constrIndex(value?.fields?.[0]);
  if (constrIndex(value) !== 0 || (flag !== 0 && flag !== 1)) {
    throw new Error("Settings value is not a ProtocolSettings record");
  }
  return flag === 1;
}

export function decodeSettings(datumCbor: string): {
  state: SettingsState;
  datum: SettingsDatum;
} {
  const json = deserializeDatum<PlutusJson>(datumCbor);
  const [current, next, nextApply] = json.fields ?? [];
  const paused = decodePaused(current);
  const nextValue = decodeOption(next);
  const nextApplyValue = decodeOption(nextApply);
  const pending =
    nextValue && nextApplyValue?.int !== undefined
      ? { paused: decodePaused(nextValue), applyAfter: Number(nextApplyValue.int) }
      : null;
  return {
    state: { paused, pending },
    datum: {
      current: protocolSettingsData(paused),
      next: pending ? protocolSettingsData(pending.paused) : null,
      nextApply: pending ? pending.applyAfter : null,
    },
  };
}

export async function launchSettings(
  input: SettingsInput & { applyDelay?: number; paused?: boolean },
): Promise<{ built: BuiltTx; deployment: SettingsDeployment }> {
  const builder = new TxBuilder({ network: input.network, provider: input.provider });
  const { utxos, changeAddress } = await builder.readPayer(input.wallet);
  const seed = utxos[0];
  if (seed === undefined) throw new Error("No UTxOs found in wallet");

  const authKeyHash = paymentKeyHash(changeAddress);
  const deployment: SettingsDeployment = {
    seedUtxo: { txHash: seed.txHash, outputIndex: seed.outputIndex },
    authKeyHash,
    applyDelay: input.applyDelay ?? 0,
  };

  const parts = launchParts({
    script: settingsScriptFor(deployment),
    seedUtxo: toMeshUtxo(seed),
    datum: {
      current: protocolSettingsData(input.paused ?? false),
      next: null,
      nextApply: null,
    },
    applyAuth: { kind: "key", hash: authKeyHash },
    minUtxoLovelace: 2_000_000n,
    networkId: networkConfig(input.network).networkId === 1 ? 1 : 0,
  });
  const built = await builder.build(parts, { payer: input.wallet });
  return { built, deployment };
}

export class ProtocolSettings {
  readonly ref: SettingsRef;
  private readonly input: SettingsInput;
  private readonly deployment: SettingsDeployment;
  private readonly builder: TxBuilder;

  constructor(input: SettingsInput & { deployment: SettingsDeployment }) {
    this.input = input;
    this.deployment = input.deployment;
    this.ref = settingsRefFor(input.deployment, networkConfig(input.network).networkId);
    this.builder = new TxBuilder({ network: input.network, provider: input.provider });
  }

  async fetch(): Promise<{ utxo: UTxO; state: SettingsState; datum: SettingsDatum }> {
    const utxo = await findSettingsUtxo(this.input.provider, this.ref);
    if (utxo === undefined) {
      throw new Error(
        `Settings UTxO not found at ${this.ref.address}. ` +
          "Launch it first (`just settings-init`).",
      );
    }
    return { utxo, ...decodeSettings(utxo.output.plutusData!) };
  }

  async read(): Promise<SettingsState> {
    return (await this.fetch()).state;
  }

  async proposePaused(
    paused: boolean,
    now?: number,
    ttlMs = PROPOSE_TTL_MS,
  ): Promise<{ built: BuiltTx; applyAfter: number }> {
    const validFrom = now ?? (await chainTime(this.input.provider));
    const { utxo, datum } = await this.fetch();
    const timing = {
      validFrom,
      applyDelay: this.deployment.applyDelay,
      ttlMs,
    };
    const parts = proposeParts({
      ...timing,
      script: settingsScriptFor(this.deployment),
      settingsUtxo: utxo,
      datum,
      newValue: protocolSettingsData(paused),
      proposeAuth: { kind: "key", hash: this.deployment.authKeyHash },
    });
    const built = await this.builder.build(parts, { payer: this.input.wallet });
    return { built, applyAfter: proposalTiming(timing).nextApply };
  }

  async apply(now?: number): Promise<BuiltTx> {
    const validFrom = now ?? (await chainTime(this.input.provider));
    const { utxo, datum } = await this.fetch();
    const parts = applyParts({
      script: settingsScriptFor(this.deployment),
      settingsUtxo: utxo,
      datum,
      validFrom,
      applyAuth: { kind: "key", hash: this.deployment.authKeyHash },
    });
    return this.builder.build(parts, { payer: this.input.wallet });
  }
}
