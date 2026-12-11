import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { BlockfrostProvider, KoiosProvider, YaciProvider } from "@meshsdk/core";

import { createProvider, loadEnv, loadReadOnlyEnv } from "./node.js";

const ENV_KEYS = [
  "CARDANO_NETWORK",
  "INDEXER_URL",
  "YACI_ADMIN_URL",
  "CHAIN_PROVIDER",
  "BLOCKFROST_API_KEY",
  "KOIOS_API_KEY",
  "DEMETER_API_KEY",
  "MNEMONIC",
] as const;

const TEST_MNEMONIC =
  "test walk nut penalty hip pave soap entry language right filter choice";

describe("node env and provider resolution", () => {
  const saved: Record<string, string | undefined> = {};

  beforeEach(() => {
    for (const k of ENV_KEYS) {
      saved[k] = process.env[k];
      delete process.env[k];
    }
  });

  afterEach(() => {
    for (const k of ENV_KEYS) {
      if (saved[k] === undefined) delete process.env[k];
      else process.env[k] = saved[k];
    }
  });

  it("defaults CARDANO_NETWORK to preprod and supports BLOCKFROST_API_KEY", () => {
    process.env.BLOCKFROST_API_KEY = "preprodTestKey123";
    process.env.MNEMONIC = TEST_MNEMONIC;

    const res = loadEnv([]);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.env.network).toBe("preprod");
    expect(res.env.networkId).toBe(0);
    expect(res.env.provider).toEqual({
      kind: "blockfrost",
      projectId: "preprodTestKey123",
    });
    expect(createProvider(res.env.provider)).toBeInstanceOf(BlockfrostProvider);
  });

  it("supports keyless Koios on preprod via CHAIN_PROVIDER=koios", () => {
    process.env.CHAIN_PROVIDER = "koios";
    process.env.MNEMONIC = TEST_MNEMONIC;

    const res = loadEnv([]);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.env.network).toBe("preprod");
    expect(res.env.provider).toEqual({
      kind: "koios",
      network: "preprod",
      token: undefined,
    });
    expect(createProvider(res.env.provider)).toBeInstanceOf(KoiosProvider);
  });

  it("supports KOIOS_API_KEY automatically without CHAIN_PROVIDER", () => {
    process.env.KOIOS_API_KEY = "koios-bearer-token";

    const res = loadReadOnlyEnv([]);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.env.provider).toEqual({
      kind: "koios",
      network: "preprod",
      token: "koios-bearer-token",
    });
    expect(createProvider(res.env.provider)).toBeInstanceOf(KoiosProvider);
  });

  it("retains DEMETER_API_KEY as fallback and supports explicit CHAIN_PROVIDER=demeter", () => {
    process.env.DEMETER_API_KEY = "dmtr_key";
    process.env.MNEMONIC = TEST_MNEMONIC;

    const fallbackRes = loadEnv([]);
    expect(fallbackRes.ok).toBe(true);
    if (!fallbackRes.ok) return;
    expect(fallbackRes.env.provider).toEqual({
      kind: "blockfrost",
      url: "https://dmtr_key.cardano-preprod.blockfrost-m1.demeter.run/api/v0",
    });

    process.env.CHAIN_PROVIDER = "demeter";
    const explicitRes = loadEnv([]);
    expect(explicitRes.ok).toBe(true);
    if (!explicitRes.ok) return;
    expect(explicitRes.env.provider).toEqual({
      kind: "blockfrost",
      url: "https://dmtr_key.cardano-preprod.blockfrost-m1.demeter.run/api/v0",
    });
    expect(createProvider(explicitRes.env.provider)).toBeInstanceOf(BlockfrostProvider);
  });

  it("requires DEMETER_API_KEY when CHAIN_PROVIDER=demeter", () => {
    process.env.CHAIN_PROVIDER = "demeter";
    process.env.MNEMONIC = TEST_MNEMONIC;
    const res = loadEnv([]);
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.missing.some((m) => m.includes("DEMETER_API_KEY"))).toBe(true);
  });

  it("prioritizes INDEXER_URL (local devnet) over public keys", () => {
    process.env.INDEXER_URL = "http://localhost:8080/api/v1";
    process.env.BLOCKFROST_API_KEY = "preprodIgnored";
    process.env.MNEMONIC = TEST_MNEMONIC;

    const res = loadEnv([]);
    expect(res.ok).toBe(true);
    if (!res.ok) return;

    expect(res.env.provider.kind).toBe("yaci");
    expect(createProvider(res.env.provider)).toBeInstanceOf(YaciProvider);
  });

  it("defaults to keyless Koios on preprod when no provider keys are set", () => {
    const ro = loadReadOnlyEnv([]);
    expect(ro.ok).toBe(true);
    if (ro.ok) {
      expect(ro.env.network).toBe("preprod");
      expect(ro.env.provider).toEqual({
        kind: "koios",
        network: "preprod",
        token: undefined,
      });
    }

    const res = loadEnv([]);
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.missing).toEqual(["MNEMONIC"]);
  });

  it("requires BLOCKFROST_API_KEY only when CHAIN_PROVIDER=blockfrost", () => {
    process.env.CHAIN_PROVIDER = "blockfrost";
    process.env.MNEMONIC = TEST_MNEMONIC;
    const res = loadEnv([]);
    expect(res.ok).toBe(false);
    if (res.ok) return;
    expect(res.missing.some((m) => m.includes("BLOCKFROST_API_KEY"))).toBe(true);
  });
});
