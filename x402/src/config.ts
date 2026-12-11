// Configuration from the environment. Reads the shared root `.env` (the
// project's connection seam) and then this component's own `.env`; every key
// may be blank, and blank means "use the public default".

import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { CardanoProviderConfig } from "@x402/cardano";

const here = dirname(fileURLToPath(import.meta.url));

export function loadEnv(): void {
  for (const file of [join(here, "..", "..", ".env"), join(here, "..", ".env")]) {
    if (existsSync(file)) process.loadEnvFile(file);
  }
}

const env = (key: string) => (process.env[key] ?? "").trim();

export type CardanoNetwork = "cardano:preprod" | "cardano:preview" | "cardano:mainnet";

export function network(): CardanoNetwork {
  const n = env("CARDANO_NETWORK") || "preprod";
  if (n !== "preprod" && n !== "preview" && n !== "mainnet") {
    throw new Error(`x402 supports preprod, preview or mainnet, not "${n}"`);
  }
  return `cardano:${n}`;
}

/**
 * Same precedence as the off-chain component: Blockfrost or Demeter when a key
 * is set (they can read confirmation depth), otherwise Koios with no key.
 */
export function provider(requestTimeoutMs = 120_000): {
  config: CardanoProviderConfig;
  confirmations: 0 | 1;
  name: string;
} {
  const n = network().split(":")[1]!;
  const blockfrost = env("BLOCKFROST_API_KEY");
  const demeter = env("DEMETER_API_KEY");
  const choice = env("CHAIN_PROVIDER");
  if (blockfrost && choice !== "koios" && choice !== "demeter") {
    return {
      config: { blockfrost: { baseUrl: `https://cardano-${n}.blockfrost.io/api/v0`, projectId: blockfrost }, requestTimeoutMs },
      confirmations: 1,
      name: "blockfrost",
    };
  }
  if (demeter && choice !== "koios") {
    return {
      config: { blockfrost: { baseUrl: `https://${demeter}.cardano-${n}.blockfrost-m1.demeter.run/api/v0` }, requestTimeoutMs },
      confirmations: 1,
      name: "demeter",
    };
  }
  const koiosHost = n === "mainnet" ? "api.koios.rest" : `${n}.koios.rest`;
  const token = env("KOIOS_API_KEY");
  return {
    config: { koios: { baseUrl: `https://${koiosHost}/api/v1`, ...(token ? { token } : {}) }, requestTimeoutMs },
    // Koios can't read confirmation depth: settle on block inclusion.
    confirmations: 0,
    name: "koios",
  };
}

export function settings() {
  return {
    port: Number(env("X402_PORT") || 4402),
    /** Where per-call payments go: the mission's verifier / data operator. */
    payTo: env("X402_PAY_TO"),
    facilitatorUrl: env("X402_FACILITATOR_URL"),
    /** Also accept the network's USDM stablecoin ("$0.10" per verification). */
    acceptUsdm: env("X402_ACCEPT_USDM") !== "0",
    gatewayUrl: env("X402_GATEWAY_URL") || `http://localhost:${Number(env("X402_PORT") || 4402)}`,
    agentMnemonic: env("X402_AGENT_MNEMONIC") || env("MNEMONIC"),
  };
}
