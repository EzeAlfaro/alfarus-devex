import { blake2b } from "@noble/hashes/blake2b";
import { bytesToHex, hexToBytes, utf8ToBytes } from "@noble/hashes/utils";

export type ProviderKind = "koios" | "demeter" | "blockfrost";

export type ChainConfig = {
  provider: ProviderKind;
  blockfrostKey: string;
  demeterKey: string;
  koiosKey: string;
  vaultAddress: string;
  emergencyAddress: string;
  emergencyPolicy: string;
  econAddress: string;
  econPolicy: string;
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
  programId: string;
  reportDigest: string;
  commitmentHash: string;
  hunterAddress: string;
  phase: "COMMITTED" | "REVEALED" | "ACCEPTED" | "CLAIMED";
  committedAt: string;
  commitTxHash: string;
  revealTxHash: string | null;
  settleTxHash: string | null;
  isLiveOnChain: boolean;
};

export type EmergencyPauseState = {
  pausedAt: number;
  pauseUntil: number;
  maxPauseMs: number;
  applyDelayMs: number;
  settingsPolicyId: string;
  settingsAddress: string;
  settingsTxHash: string | null;
  source: "preprod-live" | "awaiting-deploy" | "simulated";
};

export type EconomicSettingsState = {
  feeBps: number;
  treasuryAddress: string;
  applyDelayMs: number;
  settingsPolicyId: string;
  settingsAddress: string;
  settingsTxHash: string | null;
  source: "preprod-live" | "awaiting-deploy";
};

export type BreakerCollisionResult = {
  prefixBytes: number;
  prefixHex: string;
  firstHex: string;
  secondHex: string;
  digest1Hex: string;
  digest2Hex: string;
  attempts: number;
  elapsedMs: number;
};

export const PREPROD_QUANTUM_CANARY_POLICY =
  "742cfbac4a859e04bb4cd2e5addc7118aca64efd603227151c84145c";

export const PREPROD_QUANTUM_CANARY_TX =
  "1b057c2797508ae6794f9b7b1924f09b79d0c96694f4cabbc09ef185bacfb46c";

export type QuantumCanaryStatus = {
  alive: boolean;
  policyId: string;
  txHash: string;
  address: string | null;
  checkedVia: ProviderKind;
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

/**
 * First Light commitment per spec/first-light-abi.md:
 *   report_digest = blake2b_256(report_utf8)
 *   commitment    = blake2b_256(report_digest || salt)
 */
export function computeCommitmentHex(
  reportPayload: string,
  saltHex: string,
): { reportDigest: string; commitment: string } {
  const cleanSalt = saltHex.trim().toLowerCase().replace(/^0x/, "");
  if (!cleanSalt || cleanSalt.length % 2 !== 0 || !/^[0-9a-f]+$/.test(cleanSalt)) {
    throw new Error("Salt must be an even-length hex string");
  }
  const digestBytes = blake2b(utf8ToBytes(reportPayload), { dkLen: 32 });
  const saltBytes = hexToBytes(cleanSalt);
  const preimage = new Uint8Array(digestBytes.length + saltBytes.length);
  preimage.set(digestBytes, 0);
  preimage.set(saltBytes, digestBytes.length);
  return {
    reportDigest: bytesToHex(digestBytes),
    commitment: bytesToHex(blake2b(preimage, { dkLen: 32 })),
  };
}

export function findBreakerCollisionBrowser(
  prefixBytes = 2,
): BreakerCollisionResult {
  const t0 = performance.now();
  const seen = new Map<string, { input: Uint8Array; digestHex: string }>();
  const prefixChars = prefixBytes * 2;

  for (let i = 0; i < 500_000; i++) {
    const input = utf8ToBytes(`first-light-breaker-${i}`);
    const digestHex = bytesToHex(blake2b(input, { dkLen: 32 }));
    const prefixHex = digestHex.slice(0, prefixChars);
    const prev = seen.get(prefixHex);
    if (prev) {
      return {
        prefixBytes,
        prefixHex,
        firstHex: bytesToHex(prev.input),
        secondHex: bytesToHex(input),
        digest1Hex: prev.digestHex,
        digest2Hex: digestHex,
        attempts: i + 1,
        elapsedMs: Math.max(1, Math.round(performance.now() - t0)),
      };
    }
    seen.set(prefixHex, { input, digestHex });
  }
  throw new Error("No collision found within search limit");
}

export function isPauseWindowActive(
  pausedAt: number,
  pauseUntil: number,
  nowMs: number,
  maxPauseMs = 3_600_000,
): boolean {
  const length = pauseUntil - pausedAt;
  if (length <= 0 || length > maxPauseMs) return false;
  return nowMs >= pausedAt && nowMs < pauseUntil;
}

export function formatHHMM(epochMs: number): string {
  return new Date(epochMs).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
}

export function formatCountdown(remainingMs: number): string {
  const totalSec = Math.max(0, Math.floor(remainingMs / 1000));
  const hrs = Math.floor(totalSec / 3600);
  const mins = Math.floor((totalSec % 3600) / 60);
  const secs = totalSec % 60;
  const pad = (n: number) => String(n).padStart(2, "0");
  return hrs > 0 ? `${pad(hrs)}:${pad(mins)}:${pad(secs)}` : `${pad(mins)}:${pad(secs)}`;
}

export function randomSaltHex(bytesLen = 32): string {
  const buf = new Uint8Array(bytesLen);
  crypto.getRandomValues(buf);
  return bytesToHex(buf);
}

export function defaultChainConfig(): ChainConfig {
  const envProvider = (import.meta.env.VITE_CHAIN_PROVIDER ?? "koios").toLowerCase();
  const blockfrostKey = import.meta.env.VITE_BLOCKFROST_API_KEY ?? "";
  const demeterKey = import.meta.env.VITE_DEMETER_API_KEY ?? "";
  let provider: ProviderKind = "koios";
  if (envProvider === "demeter" || (demeterKey && envProvider !== "koios" && envProvider !== "blockfrost")) {
    provider = "demeter";
  } else if (
    envProvider === "blockfrost" ||
    (blockfrostKey && envProvider !== "koios" && envProvider !== "demeter")
  ) {
    provider = "blockfrost";
  }
  return {
    provider,
    blockfrostKey,
    demeterKey,
    koiosKey: import.meta.env.VITE_KOIOS_API_KEY ?? "",
    vaultAddress: import.meta.env.VITE_FIRST_LIGHT_VAULT_ADDRESS ?? "",
    emergencyAddress: import.meta.env.VITE_FIRST_LIGHT_SETTINGS_ADDRESS ?? "",
    emergencyPolicy: import.meta.env.VITE_FIRST_LIGHT_SETTINGS_POLICY ?? "",
    econAddress: import.meta.env.VITE_FIRST_LIGHT_ECON_ADDRESS ?? "",
    econPolicy: import.meta.env.VITE_FIRST_LIGHT_ECON_POLICY ?? "",
  };
}

function blockfrostEndpoint(config: ChainConfig): {
  kind: "blockfrost" | "demeter";
  label: string;
  baseUrl: string;
  headers: Record<string, string>;
} | null {
  if (config.provider === "demeter") {
    const key = config.demeterKey.trim();
    if (!key) {
      throw new Error("Demeter Preprod key (blockfrost1...) required when provider is Demeter");
    }
    return {
      kind: "demeter",
      label: "Demeter Preprod",
      baseUrl: "https://cardano-preprod.blockfrost-m1.dmtr.host",
      headers: { "dmtr-api-key": key },
    };
  }
  if (config.provider === "blockfrost") {
    const key = config.blockfrostKey.trim();
    if (!key) {
      throw new Error("Blockfrost Preprod key required when provider is Blockfrost");
    }
    return {
      kind: "blockfrost",
      label: "Blockfrost Preprod",
      baseUrl: "https://cardano-preprod.blockfrost.io/api/v0",
      headers: { project_id: key },
    };
  }
  return null;
}

export async function fetchPreprodTip(config: ChainConfig): Promise<PreprodTip> {
  const bf = blockfrostEndpoint(config);
  if (bf) {
    const res = await fetch(`${bf.baseUrl}/blocks/latest`, { headers: bf.headers });
    if (!res.ok) {
      throw new Error(`${bf.label} error (${res.status})`);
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
      provider: bf.kind,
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

  const bf = blockfrostEndpoint(config);
  if (bf) {
    const res = await fetch(
      `${bf.baseUrl}/addresses/${encodeURIComponent(cleanAddr)}/utxos`,
      { headers: bf.headers },
    );
    if (res.status === 404) return { count: 0, totalLovelace: 0n, latestTxHash: null };
    if (!res.ok) throw new Error(`${bf.label} UTxO fetch failed (${res.status})`);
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

export async function fetchQuantumCanaryStatus(
  config: ChainConfig,
): Promise<QuantumCanaryStatus> {
  if (config.provider === "demeter" || config.provider === "blockfrost") {
    const bf = blockfrostEndpoint(config)!;
    const res = await fetch(
      `${bf.baseUrl}/assets/policy/${PREPROD_QUANTUM_CANARY_POLICY}`,
      { headers: bf.headers },
    );
    if (!res.ok) throw new Error(`${bf.label} canary check failed (${res.status})`);
    const list = (await res.json()) as Array<{ asset: string; quantity: string }>;
    const alive = list.some((a) => BigInt(a.quantity || "0") > 0n);
    return {
      alive,
      policyId: PREPROD_QUANTUM_CANARY_POLICY,
      txHash: PREPROD_QUANTUM_CANARY_TX,
      address: null,
      checkedVia: bf.kind,
    };
  }

  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (config.koiosKey.trim()) {
    headers.Authorization = `Bearer ${config.koiosKey.trim()}`;
  }
  const assetsRes = await fetch(
    `https://preprod.koios.rest/api/v1/policy_asset_list?_asset_policy=${PREPROD_QUANTUM_CANARY_POLICY}`,
    { headers },
  );
  if (!assetsRes.ok) throw new Error(`Koios canary check failed (${assetsRes.status})`);
  const assets = (await assetsRes.json()) as Array<{
    asset_name: string;
    total_supply: string;
  }>;
  const active = assets.find((a) => BigInt(a.total_supply || "0") > 0n);
  if (!active) {
    return {
      alive: false,
      policyId: PREPROD_QUANTUM_CANARY_POLICY,
      txHash: PREPROD_QUANTUM_CANARY_TX,
      address: null,
      checkedVia: "koios",
    };
  }
  const utxoRes = await fetch("https://preprod.koios.rest/api/v1/asset_utxos", {
    method: "POST",
    headers,
    body: JSON.stringify({
      _asset_list: [[PREPROD_QUANTUM_CANARY_POLICY, active.asset_name]],
    }),
  });
  const utxos = utxoRes.ok
    ? ((await utxoRes.json()) as Array<{ tx_hash: string; address: string }>)
    : [];
  return {
    alive: utxos.length > 0,
    policyId: PREPROD_QUANTUM_CANARY_POLICY,
    txHash: utxos[0]?.tx_hash ?? PREPROD_QUANTUM_CANARY_TX,
    address: utxos[0]?.address ?? null,
    checkedVia: "koios",
  };
}

export const STAGED_EMERGENCY_STATE: EmergencyPauseState = {
  pausedAt: 0,
  pauseUntil: 0,
  maxPauseMs: 3_600_000,
  applyDelayMs: 0,
  settingsPolicyId: "staged_emergency_settings_policy",
  settingsAddress: "addr_test1w_awaiting_preprod_deploy",
  settingsTxHash: null,
  source: "awaiting-deploy",
};

export const STAGED_ECONOMIC_STATE: EconomicSettingsState = {
  feeBps: 250,
  treasuryAddress: "addr_test1q_treasury_pending_deploy",
  applyDelayMs: 86_400_000,
  settingsPolicyId: "staged_economic_settings_policy",
  settingsAddress: "addr_test1w_awaiting_preprod_deploy",
  settingsTxHash: null,
  source: "awaiting-deploy",
};

export const STAGED_VAULTS: BountyVault[] = [
  {
    id: "vault-rover-v1",
    protocol: "Rover v1 (Demo Consumer)",
    scope: "rover.ak v1 — commander signature check + EmergencySettings + Breaker(2)",
    rewardAda: 20,
    minSeverity: "Critical",
    commitDeadline: "Active window (1h reveal)",
    revealWindowHours: 1,
    status: "OPEN",
    scriptAddress: "addr_test1w_first_light_preprod",
    utxoRef: "Run deploy-preprod for live UTxO",
    txHash: "",
    isLiveOnChain: false,
  },
  {
    id: "vault-first-light-core",
    protocol: "First Light Vault Pool",
    scope: "EconomicSettings (24h delay) + multi-purpose P/R token settlement",
    rewardAda: 100,
    minSeverity: "High",
    commitDeadline: "2026-12-13 18:00 UTC",
    revealWindowHours: 24,
    status: "OPEN",
    scriptAddress: "addr_test1w_first_light_preprod",
    utxoRef: "Staged program template",
    txHash: "",
    isLiveOnChain: false,
  },
];

export const STAGED_COMMITS: CommitEntry[] = [
  {
    commitId: "commit-78e9b433d07e",
    programId: "rover-v1",
    reportDigest:
      "d0898e97d180e1df56cb218da26a5375a0311dfe15d767faeb73666751b9d699",
    commitmentHash:
      "78e9b433d07e1b7a0e2345994fb5da9a5e293e9a50c5d41464f26befc723152b",
    hunterAddress: "addr_test1qz_hunter_agent_01",
    phase: "COMMITTED",
    committedAt: "2026-12-11T00:47:07.000Z",
    commitTxHash: "",
    revealTxHash: null,
    settleTxHash: null,
    isLiveOnChain: false,
  },
  {
    commitId: "commit-41c0a92e881f",
    programId: "rover-v1",
    reportDigest:
      "94f023c89a21f1be781e044162cf7210bd2bb0cf6bb7a6de93f3fa50f9f8e1a2",
    commitmentHash:
      "41c0a92e881f09b22d84a6739f44ce8104a8e3b972cc5d0194885bc9d20b67a4",
    hunterAddress: "addr_test1qz_hunter_agent_02",
    phase: "ACCEPTED",
    committedAt: "2026-12-10T22:15:00.000Z",
    commitTxHash: "",
    revealTxHash: "",
    settleTxHash: "",
    isLiveOnChain: false,
  },
];
