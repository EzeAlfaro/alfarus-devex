// The whole x402 round trip, offline: a 402 with Cardano requirements, an
// agent that signs a payment, a facilitator that verifies and settles it, and
// the paid response. Only the chain is faked (signer and facilitator).

import { describe, expect, it, vi } from "vitest";
import type { FacilitatorClient } from "@x402/core/server";
import { decodePaymentResponseHeader, wrapFetchWithPayment, x402Client } from "@x402/fetch";
import { ExactCardanoScheme as CardanoClient } from "@x402/cardano/exact/client";
import type { ClientCardanoSigner } from "@x402/cardano";
import { createGateway } from "../src/server.js";
import { dataset, search } from "../src/verifier.js";

const PAY_TO = "addr_test1qr2h8t747t59uj0py5p8890h26vleumrdy3ylg356s2py8fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0j86kq";
const TX = "ab".repeat(32);

function fakeFacilitator() {
  const settle = vi.fn(async (_p: unknown, req: { network: string }) => ({
    success: true,
    transaction: TX,
    network: req.network,
    payer: "addr_test1agent",
  }));
  const verify = vi.fn(async () => ({ isValid: true, payer: "addr_test1agent" }));
  const facilitator = {
    verify,
    settle,
    getSupported: async () => ({
      kinds: [{ x402Version: 2, scheme: "exact", network: "cardano:preprod" }],
      extensions: [],
      signers: {},
    }),
  } as unknown as FacilitatorClient;
  return { facilitator, settle, verify };
}

const signer: ClientCardanoSigner = {
  getAddress: () => "addr_test1agent",
  buildAndSignPaymentTransaction: (input) => {
    expect(input.payTo).toBe(PAY_TO);
    return { transaction: Buffer.from(`signed:${input.amount}:${input.asset}`).toString("base64"), nonce: `${"cd".repeat(32)}#0` };
  },
};

function setup(acceptUsdm = true) {
  const f = fakeFacilitator();
  const app = createGateway({
    network: "cardano:preprod",
    payTo: PAY_TO,
    facilitator: f.facilitator,
    confirmations: 0,
    acceptUsdm,
  });
  const appFetch = ((input: RequestInfo | URL, init?: RequestInit) =>
    app.fetch(new Request(input, init))) as typeof fetch;
  const client = x402Client.fromConfig({
    schemes: [{ network: "cardano:*", client: new CardanoClient(signer) }],
    spendControls: { allowedAssets: [{ network: "cardano:preprod", asset: "lovelace", maxAmountPerPayment: "2000000" }] },
    paymentRequirementsSelector: (_v, reqs) => reqs.find((r) => r.asset === "lovelace") ?? reqs[0]!,
  });
  return { app, appFetch, pay: wrapFetchWithPayment(appFetch, client), ...f };
}

const base = "http://gateway.test/missions/asteroid-demo";

describe("x402 mission gateway", () => {
  it("serves the brief for free with its fingerprint", async () => {
    const { appFetch } = setup();
    const res = await appFetch(`${base}/brief`);
    expect(res.status).toBe(200);
    expect(res.headers.get("x-brief-blake2b-256")).toMatch(/^[0-9a-f]{64}$/);
    const list = await (await appFetch("http://gateway.test/missions")).json();
    expect(list.map((m: { id: string }) => m.id)).toEqual(["crypto-break", "asteroid-demo", "antibiotic-demo"]);
  });

  it("answers 402 with Cardano requirements in ADA and USDM", async () => {
    const { appFetch } = setup();
    const res = await appFetch(`${base}/data`);
    expect(res.status).toBe(402);
    const header = res.headers.get("PAYMENT-REQUIRED");
    expect(header).toBeTruthy();
    const required = JSON.parse(Buffer.from(header!, "base64").toString());
    const accepts = required.accepts as { network: string; asset: string; amount: string; payTo: string }[];
    expect(accepts.every((a) => a.network === "cardano:preprod" && a.payTo === PAY_TO)).toBe(true);
    expect(accepts.find((a) => a.asset === "lovelace")?.amount).toBe("1000000");
    expect(accepts.some((a) => a.asset !== "lovelace")).toBe(true);
  });

  it("an agent pays, gets the data, and the payment is settled once", async () => {
    const { pay, settle, verify } = setup();
    const res = await pay(`${base}/data`);
    expect(res.status).toBe(200);
    const data = await res.json();
    expect(data.frames).toHaveLength(12);
    expect(verify).toHaveBeenCalledTimes(1);
    expect(settle).toHaveBeenCalledTimes(1);
    const receipt = decodePaymentResponseHeader(res.headers.get("PAYMENT-RESPONSE")!) as { transaction: string };
    expect(receipt.transaction).toBe(TX);
  });

  it("an agent pays 1 ADA to verify a detection", async () => {
    const { pay, settle } = setup(false);
    const [d] = search(dataset());
    const res = await pay(`${base}/verify`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(d),
    });
    expect(res.status).toBe(200);
    const v = await res.json();
    expect(v.valid).toBe(true);
    const [, requirements] = settle.mock.calls[0]! as unknown as [unknown, { amount: string; asset: string }];
    expect(requirements).toMatchObject({ amount: "1000000", asset: "lovelace" });
  });

  it("refuses a forged payment the facilitator rejects", async () => {
    const { appFetch, pay, verify, settle } = setup();
    verify.mockResolvedValueOnce({ isValid: false, invalidReason: "invalid_exact_cardano_payload" } as never);
    const res = await pay(`${base}/data`);
    expect(res.status).toBe(402);
    expect(settle).not.toHaveBeenCalled();
    expect((await appFetch(`${base}/data`)).status).toBe(402);
  });

  it("needs a payee", () => {
    expect(() =>
      createGateway({ network: "cardano:preprod", payTo: "", facilitator: fakeFacilitator().facilitator, confirmations: 0, acceptUsdm: false }),
    ).toThrow(/X402_PAY_TO/);
  });
});

describe("every mission is paid per call", () => {
  for (const id of ["crypto-break", "asteroid-demo", "antibiotic-demo"]) {
    it(`${id}: data and verify answer 402 unpaid`, async () => {
      const { appFetch } = setup();
      expect((await appFetch(`http://gateway.test/missions/${id}/data`)).status).toBe(402);
      const res = await appFetch(`http://gateway.test/missions/${id}/verify`, { method: "POST", body: "{}" });
      expect(res.status).toBe(402);
    });
  }

  it("an agent breaks the hash and pays to have it verified", async () => {
    const { pay } = setup(false);
    const { search } = await import("../src/crypto.js");
    const [c] = search();
    const res = await pay("http://gateway.test/missions/crypto-break/verify", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(c),
    });
    expect(res.status).toBe(200);
    expect((await res.json()).valid).toBe(true);
  });
});
