// Start the mission gateway: `just -f x402/Justfile dev`.

import { serve } from "@hono/node-server";
import { loadEnv, network, provider, settings } from "./config.js";
import { createGateway, facilitatorFor } from "./server.js";

loadEnv();
const s = settings();
const net = network();
const p = provider();

const app = createGateway({
  network: net,
  payTo: s.payTo,
  facilitator: facilitatorFor(net, s.facilitatorUrl),
  confirmations: p.confirmations,
  acceptUsdm: s.acceptUsdm,
});

serve({ fetch: app.fetch, port: s.port }, () => {
  console.log(`First Light x402 gateway on http://localhost:${s.port}`);
  console.log(`  network ${net} · provider ${p.name} · facilitator ${s.facilitatorUrl || "local"}`);
  console.log(`  payments to ${s.payTo}`);
});
