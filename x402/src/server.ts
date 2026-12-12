// The mission gateway: briefs are free; data and verification are paid per
// call with x402 on Cardano, in ADA or the network's USDM stablecoin.

import { Hono } from "hono";
import { paymentMiddleware, x402ResourceServer } from "@x402/hono";
import type { FacilitatorClient, RoutesConfig } from "@x402/core/server";
import { HTTPFacilitatorClient } from "@x402/core/server";
import { x402Facilitator } from "@x402/core/facilitator";
import { toFacilitatorCardanoSigner } from "@x402/cardano";
import { ExactCardanoScheme as CardanoServer } from "@x402/cardano/exact/server";
import { ExactCardanoScheme as CardanoFacilitator } from "@x402/cardano/exact/facilitator";
import { catalog, loadMission } from "./missions.js";
import { missions } from "./registry.js";
import type { CardanoNetwork } from "./config.js";
import { provider } from "./config.js";

/** Runs the official Cardano facilitator inside this process. */
export function localFacilitator(net: CardanoNetwork): FacilitatorClient {
  const p = provider();
  const signer = toFacilitatorCardanoSigner({
    network: net,
    provider: p.config,
    // Koios can't report depth, so the signer waits for inclusion itself.
    awaitConfirmation: p.confirmations === 0,
  });
  const facilitator = new x402Facilitator().register(net, new CardanoFacilitator(signer));
  return {
    verify: (payload, requirements) => facilitator.verify(payload, requirements),
    settle: (payload, requirements) => facilitator.settle(payload, requirements),
    getSupported: async () => facilitator.getSupported() as Awaited<ReturnType<FacilitatorClient["getSupported"]>>,
  };
}

export function facilitatorFor(net: CardanoNetwork, url: string): FacilitatorClient {
  return url ? new HTTPFacilitatorClient({ url }) : localFacilitator(net);
}

export interface GatewayOptions {
  network: CardanoNetwork;
  payTo: string;
  facilitator: FacilitatorClient;
  /** Settlement evidence: 0 = in a block, 1 = one block on top. */
  confirmations: 0 | 1;
  acceptUsdm: boolean;
  /** Skip the startup call to the facilitator (tests). */
  syncFacilitatorOnStart?: boolean;
}

export function paidRoutes(o: GatewayOptions): RoutesConfig {
  const extra = { confirmationPolicy: { l1Confirmations: o.confirmations } };
  const accepts = (lovelace: string, usd: string) => [
    { scheme: "exact", network: o.network, payTo: o.payTo, price: { amount: lovelace, asset: "lovelace" }, maxTimeoutSeconds: 600, extra },
    ...(o.acceptUsdm
      ? [{ scheme: "exact", network: o.network, payTo: o.payTo, price: usd, maxTimeoutSeconds: 600, extra }]
      : []),
  ];
  const routes: RoutesConfig = {};
  for (const id of catalog) {
    const m = loadMission(id);
    routes[`GET /missions/${id}/data`] = {
      accepts: accepts(m.prices.data, "$0.05"),
      description: `${m.brief.title}: mission data`,
      mimeType: "application/json",
    };
    routes[`POST /missions/${id}/verify`] = {
      accepts: accepts(m.prices.verify, "$0.10"),
      description: `${m.brief.title}: check one contribution`,
      mimeType: "application/json",
    };
  }
  return routes;
}

export function createGateway(o: GatewayOptions): Hono {
  if (!o.payTo) throw new Error("X402_PAY_TO is required: the address that receives per-call payments");
  const app = new Hono();
  const server = new x402ResourceServer(o.facilitator).register("cardano:*", new CardanoServer());

  app.get("/health", (c) => c.json({ ok: true, network: o.network }));

  app.get("/missions", (c) =>
    c.json(
      catalog.map((id) => {
        const m = loadMission(id);
        return {
          id,
          title: m.brief.title,
          category: m.brief.category,
          fingerprint: m.fingerprint,
          prices: { data: m.prices.data, verify: m.prices.verify, currency: "lovelace" },
        };
      }),
    ),
  );

  app.get("/missions/:id/brief", (c) => {
    const id = c.req.param("id");
    if (!catalog.includes(id)) return c.json({ error: "unknown mission" }, 404);
    const m = loadMission(id);
    // The exact fingerprinted bytes, so anyone can recompute the hash.
    return c.body(m.raw, 200, { "content-type": "application/json", "x-brief-blake2b-256": m.fingerprint });
  });

  app.use(paymentMiddleware(paidRoutes(o), server, undefined, undefined, o.syncFacilitatorOnStart ?? true));

  app.get("/missions/:id/data", (c) => {
    const m = missions[c.req.param("id")];
    return m ? c.json(m.dataset()) : c.json({ error: "unknown mission" }, 404);
  });

  app.post("/missions/:id/verify", async (c) => {
    const m = missions[c.req.param("id")];
    if (!m) return c.json({ error: "unknown mission" }, 404);
    let body: unknown;
    try {
      body = await c.req.json();
    } catch {
      return c.json({ valid: false, reason: "send one contribution as JSON" }, 400);
    }
    return c.json(m.verify(body as never));
  });

  return app;
}
