import { blake2b } from "@noble/hashes/blake2b";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils";

export type ProviderKind = "koios" | "blockfrost";

export type ChainConfig = {
  provider: ProviderKind;
  blockfrostKey: string;
  koiosKey: string;
  vaultAddress: string;
  settingsAddress: string;
  settingsPolicy: string;
};

export type PreprodTip = {
  blockNo: number;
  epochNo: number;
  slotNo: number;
  blockHash: string;
  blockTimeIso: string;
  provider: ProviderKind;
};

export type BountyVault = {
  id: string;
  protocol: string;
  scope: string;
  rewardAda: number;
  minSeverity: "Critical" | "High" | "Medium";
  commitDeadline: string;
  revealWindowHours: number;
  status: "OPEN" | "REVEAL_ONLY" | "PAUSED";
  scriptAddress: string;
  utxoRef: string;
  txHash: string;
  isLiveOnChain: boolean;
};

export type CommitEntry = {
  commitId: string;
  vaultId: string;
  commitmentHash: string;
  hunterAddress: string;
  phase: "COMMITTED" | "REVEALED" | "PAID";
  committedAt: string;
  commitTxHash: string;
  revealTxHash: string | null;
  isLiveOnChain: boolean;
};

export type PauseState = {
  paused: boolean;
  applyDelayMs: number;
  pendingPaused: boolean | null;
  settingsPolicyId: string;
  settingsAddress: string;
  settingsTxHash: string | null;
  source: "preprod-live" | "awaiting-deploy";
};

export function cardanoscanTxUrl(txHash: string): string {
  return `https://preprod.cardanoscan.io/transaction/${txHash}`;
}

export function cardanoscanAddressUrl(address: string): string {
  return `https://preprod.cardanoscan.io/address/${address}`;
}

export function cardanoscanPolicyUrl(policyId: string): string {
  return `https://preprod.cardanoscan.io/tokenPolicy/${policyId}`;
}

export function shortenHex(value: string, head = 10, tail = 8): string {
  if (value.length <= head + tail + 3) return value;
  return `${value.slice(0, head)}…${value.slice(-tail)}`;
}

export function computeCommitmentHex(reportPayload: string, saltHex: string): string {
  const cleanSalt = saltHex.trim().toLowerCase().replace(/^0x/, "");
  if (!cleanSalt || cleanSalt.length % 2 !== 0 || !/^[0-9a-f]+$/.test(cleanSalt)) {
    throw new Error("Salt must be an even-length hex string");
  }
  const reportBytes = utf8ToBytes(reportPayload);
  const saltBytes = hexToBytes(cleanSalt);
  const preimage = new Uint8Array(reportBytes.length + saltBytes.length);
  preimage.set(reportBytes, 0);
  preimage.set(saltBytes, reportBytes.length);
  return bytesToHex(blake2b(preimage, { dkLen: 32 }));
}

export function randomSaltHex(bytesLen = 32): string {
  const buf = new Uint8Array(bytesLen);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

export function defaultChainConfig(): ChainConfig {
  const envProvider = (import.meta.env.VITE_CHAIN_PROVIDER ?? "koios").toLowerCase();
  const blockfrostKey = import.meta.env.VITE_BLOCKFROST_API_KEY ?? "";
  return {
    provider: blockfrostKey && envProvider !== "koios" ? "blockfrost" : "koios",
    blockfrostKey,
    koiosKey: import.meta.env.VITE_KOIOS_API_KEY ?? "",
    vaultAddress: import.meta.env.VITE_FIRST_LIGHT_VAULT_ADDRESS ?? "",
    settingsAddress: import.meta.env.VITE_FIRST_LIGHT_SETTINGS_ADDRESS ?? "",
    settingsPolicy: import.meta.env.VITE_FIRST_LIGHT_SETTINGS_POLICY ?? "",
  };
}

export async function fetchPreprodTip(config: ChainConfig): Promise<PreprodTip> {
  if (config.provider === "blockfrost") {
    if (!config.blockfrostKey.trim()) {
      throw new Error("Blockfrost Preprod key required when provider is Blockfrost");
    }
    const res = await fetch("https://cardano-preprod.blockfrost.io/api/v0/blocks/latest", {
      headers: { project_id: config.blockfrostKey.trim() },
    });
    if (!res.ok) {
      throw new Error(`Blockfrost Preprod error (${res.status})`);
    }
    const data = (await res.json()) as {
      height: number;
      epoch: number;
      slot: number;
      hash: string;
      time: number;
    };
    return {
      blockNo: data.height,
      epochNo: data.epoch,
      slotNo: data.slot,
      blockHash: data.hash,
      blockTimeIso: new Date(data.time * 1000).toISOString(),
      provider: "blockfrost",
    };
  }

  const headers: Record<string, string> = {};
  if (config.koiosKey.trim()) {
    headers.Authorization = `Bearer ${config.koiosKey.trim()}`;
  }
  const res = await fetch("https://preprod.koios.rest/api/v1/tip", { headers });
  if (!res.ok) {
    throw new Error(`Koios Preprod error (${res.status})`);
  }
  const list = (await res.json()) as Array<{
    block_no: number;
    epoch_no: number;
    abs_slot: number;
    hash: string;
    block_time: number;
  }>;
  const tip = list[0];
  if (!tip) throw new Error("Empty tip response from Koios Preprod");
  return {
    blockNo: tip.block_no,
    epochNo: tip.epoch_no,
    slotNo: tip.abs_slot,
    blockHash: tip.hash,
    blockTimeIso: new Date(tip.block_time * 1000).toISOString(),
    provider: "koios",
  };
}

export async function fetchAddressUtxoCount(
  config: ChainConfig,
  address: string,
): Promise<{ count: number; totalLovelace: bigint; latestTxHash: string | null }> {
  const cleanAddr = address.trim();
  if (!cleanAddr) {
    return { count: 0, totalLovelace: 0n, latestTxHash: null };
  }

  if (config.provider === "blockfrost") {
    const res = await fetch(
      `https://cardano-preprod.blockfrost.io/api/v0/addresses/${encodeURIComponent(cleanAddr)}/utxos`,
      { headers: { project_id: config.blockfrostKey.trim() } },
    );
    if (res.status === 404) return { count: 0, totalLovelace: 0n, latestTxHash: null };
    if (!res.ok) throw new Error(`Blockfrost UTxO fetch failed (${res.status})`);
    const utxos = (await res.json()) as Array<{
      tx_hash: string;
      amount: Array<{ unit: string; quantity: string }>;
    }>;
    let total = 0n;
    for (const u of utxos) {
      const lovelace = u.amount.find((a) => a.unit === "lovelace")?.quantity ?? "0";
      total += BigInt(lovelace);
    }
    return {
      count: utxos.length,
      totalLovelace: total,
      latestTxHash: utxos[0]?.tx_hash ?? null,
    };
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.koiosKey.trim()) {
    headers.Authorization = `Bearer ${config.koiosKey.trim()}`;
  }
  const res = await fetch("https://preprod.koios.rest/api/v1/address_utxos", {
    method: "POST",
    headers,
    body: JSON.stringify({ _addresses: [cleanAddr] }),
  });
  if (!res.ok) throw new Error(`Koios UTxO fetch failed (${res.status})`);
  const utxos = (await res.json()) as Array<{ tx_hash: string; value: string }>;
  let total = 0n;
  for (const u of utxos) {
    total += BigInt(u.value ?? "0");
  }
  return {
    count: utxos.length,
    totalLovelace: total,
    latestTxHash: utxos[0]?.tx_hash ?? null,
  };
}

// Staged Preprod baseline shown until `onchain` branch deploys final plutus.json vaults.
export const STAGED_PAUSE_STATE: PauseState = {
  paused: false,
  applyDelayMs: 60_000,
  pendingPaused: null,
  settingsPolicyId: "staged_contracts_library_settings_policy",
  settingsAddress: "addr_test1w_awaiting_onchain_settings_deploy",
  settingsTxHash: null,
  source: "awaiting-deploy",
};

export const STAGED_VAULTS: BountyVault[] = [
  {
    id: "vault-preprod-01",
    protocol: "Alfarus Core Vault",
    scope: "Aiken v1.1 spending validators & ContractsLibrary Settings gate",
    rewardAda: 15_000,
    minSeverity: "Critical",
    commitDeadline: "2026-12-13 18:00 UTC",
    revealWindowHours: 24,
    status: "OPEN",
    scriptAddress: "addr_test1w_awaiting_onchain_plutus_json",
    utxoRef: "pending-onchain-deploy#0",
    txHash: "",
    isLiveOnChain: false,
  },
  {
    id: "vault-preprod-02",
    protocol: "Cardano x402 Escrow",
    scope: "HTTP 402 settlement & double-satisfaction guards",
    rewardAda: 8_500,
    minSeverity: "High",
    commitDeadline: "2026-12-14 12:00 UTC",
    revealWindowHours: 12,
    status: "OPEN",
    scriptAddress: "addr_test1w_awaiting_onchain_plutus_json",
    utxoRef: "pending-onchain-deploy#1",
    txHash: "",
    isLiveOnChain: false,
  },
];

export const STAGED_COMMITS: CommitEntry[] = [
  {
    commitId: "commit-78e9b433d07e",
    vaultId: "vault-preprod-01",
    commitmentHash:
      "78e9b433d07e1b7a0e2345994fb5da9a5e293e9a50c5d41464f26befc723152b",
    hunterAddress: "addr_test1qz_hunter_agent_01",
    phase: "COMMITTED",
    committedAt: "2026-12-11T00:47:07.000Z",
    commitTxHash: "",
    revealTxHash: null,
    isLiveOnChain: false,
  },
  {
    commitId: "commit-41c0a92e881f",
    vaultId: "vault-preprod-02",
    commitmentHash:
      "41c0a92e881f09b22d84a6739f44ce8104a8e3b972cc5d0194885bc9d20b67a4",
    hunterAddress: "addr_test1qz_hunter_agent_02",
    phase: "REVEALED",
    committedAt: "2026-12-10T22:15:00.000Z",
    commitTxHash: "",
    revealTxHash: "",
    isLiveOnChain: false,
  },
];
