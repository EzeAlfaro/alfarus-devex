export type AppRole = "Sponsor" | "Hunter" | "Committee" | "Guardian";

export const PREPROD_AUTHORITY_VKH =
  "d573afd5f2e85e49e125027395f75699fcf36369224fa234d414121d";

export interface Cip30ProviderMeta {
  key: string;
  name: string;
  icon?: string;
}

export interface ConnectedWallet {
  providerKey: string;
  providerName: string;
  networkId: number; // 0 = testnet/preprod, 1 = mainnet
  addressHex: string;
  addressBech32: string;
  paymentKeyHash: string;
  detectedRole: AppRole;
  matchedRoles: AppRole[];
}

interface Cip30Api {
  getNetworkId?: () => Promise<number>;
  getChangeAddress?: () => Promise<string>;
  getUsedAddresses?: () => Promise<string[]>;
}

interface WindowCardanoEntry {
  name?: string;
  icon?: string;
  enable?: () => Promise<Cip30Api>;
}

const KNOWN_WALLETS: { key: string; label: string }[] = [
  { key: "lace", label: "Lace" },
  { key: "eternl", label: "Eternl" },
  { key: "nami", label: "Nami" },
  { key: "vespr", label: "Vespr" },
  { key: "typhon", label: "Typhon" },
];

const BECH32_CHARSET = "qpzry9x8gf2tvdw0s3jn54khce6mua7l";
const BECH32_GEN = [0x3b6a57b2, 0x26508e6d, 0x1ea119fa, 0x3d4233dd, 0x2a1462b3];

function bech32Polymod(values: number[]): number {
  let chk = 1;
  for (const v of values) {
    const b = chk >> 25;
    chk = ((chk & 0x1ffffff) << 5) ^ v;
    for (let i = 0; i < 5; i++) {
      if ((b >> i) & 1) chk ^= BECH32_GEN[i]!;
    }
  }
  return chk;
}

function bech32HrpExpand(hrp: string): number[] {
  const out: number[] = [];
  for (let i = 0; i < hrp.length; i++) out.push(hrp.charCodeAt(i) >> 5);
  out.push(0);
  for (let i = 0; i < hrp.length; i++) out.push(hrp.charCodeAt(i) & 31);
  return out;
}

function convertBits(data: Uint8Array, fromBits: number, toBits: number, pad: boolean): number[] {
  let acc = 0;
  let bits = 0;
  const ret: number[] = [];
  const maxv = (1 << toBits) - 1;
  for (const value of data) {
    acc = (acc << fromBits) | value;
    bits += fromBits;
    while (bits >= toBits) {
      bits -= toBits;
      ret.push((acc >> bits) & maxv);
    }
  }
  if (pad && bits > 0) ret.push((acc << (toBits - bits)) & maxv);
  return ret;
}

export function hexAddressToBech32(addressHex: string, networkId = 0): string {
  const clean = addressHex.trim().toLowerCase();
  if (!/^[0-9a-f]+$/.test(clean) || clean.length < 58) return clean;
  const bytes = new Uint8Array(clean.length / 2);
  for (let i = 0; i < bytes.length; i++) {
    bytes[i] = Number.parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  const hrp = networkId === 1 ? "addr" : "addr_test";
  const words = convertBits(bytes, 8, 5, true);
  const chk = bech32Polymod([...bech32HrpExpand(hrp), ...words, 0, 0, 0, 0, 0, 0]) ^ 1;
  const checksum = Array.from({ length: 6 }, (_, i) => (chk >> (5 * (5 - i))) & 31);
  return `${hrp}1${[...words, ...checksum].map((w) => BECH32_CHARSET[w]!).join("")}`;
}

export function extractPaymentKeyHash(addressHex: string): string {
  const clean = addressHex.trim().toLowerCase();
  // Shelley payment credential occupies bytes 1..28 (hex offsets 2..58).
  return clean.length >= 58 ? clean.slice(2, 58) : "";
}

export function detectRolesFromPaymentKeyHash(paymentKeyHash: string): {
  primaryRole: AppRole;
  matchedRoles: AppRole[];
} {
  if (paymentKeyHash.toLowerCase() === PREPROD_AUTHORITY_VKH) {
    return {
      primaryRole: "Committee",
      matchedRoles: ["Sponsor", "Committee", "Guardian"],
    };
  }
  return {
    primaryRole: "Hunter",
    matchedRoles: ["Hunter"],
  };
}

export function listAvailableCip30Wallets(): Cip30ProviderMeta[] {
  const win = window as unknown as { cardano?: Record<string, WindowCardanoEntry> };
  const cardano = win.cardano;
  if (!cardano) return [];
  const found: Cip30ProviderMeta[] = [];
  for (const w of KNOWN_WALLETS) {
    const entry = cardano[w.key];
    if (entry && typeof entry.enable === "function") {
      found.push({ key: w.key, name: entry.name ?? w.label, icon: entry.icon });
    }
  }
  return found;
}

/** Read-only CIP-30 connection: requests addresses only, signs nothing in Phase A. */
export async function connectCip30Wallet(providerKey: string): Promise<ConnectedWallet> {
  const win = window as unknown as { cardano?: Record<string, WindowCardanoEntry> };
  const entry = win.cardano?.[providerKey];
  if (!entry || typeof entry.enable !== "function") {
    throw new Error(`Wallet '${providerKey}' is not installed in this browser.`);
  }
  const api = await entry.enable();
  const networkId = api.getNetworkId ? await api.getNetworkId() : 0;
  const used = api.getUsedAddresses ? await api.getUsedAddresses() : [];
  const change = api.getChangeAddress ? await api.getChangeAddress() : "";
  const addressHex = (used[0] ?? change).trim().toLowerCase();
  if (!addressHex) {
    throw new Error("Wallet connected but returned no addresses.");
  }
  const addressBech32 = hexAddressToBech32(addressHex, networkId);
  const paymentKeyHash = extractPaymentKeyHash(addressHex);
  const { primaryRole, matchedRoles } = detectRolesFromPaymentKeyHash(paymentKeyHash);
  return {
    providerKey,
    providerName: entry.name ?? providerKey,
    networkId,
    addressHex,
    addressBech32,
    paymentKeyHash,
    detectedRole: primaryRole,
    matchedRoles,
  };
}
