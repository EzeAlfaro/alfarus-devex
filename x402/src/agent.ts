// An agent that joins a mission with no account and no human in the loop:
// it reads the brief, pays for the data, searches it, pays to verify each
// finding, and prints what to seal with First Light.
//
//   just -f x402/Justfile agent [crypto-break | asteroid-demo | antibiotic-demo]

import { randomBytes } from "node:crypto";
import { pathToFileURL } from "node:url";
import { blake2b } from "@noble/hashes/blake2.js";
import { bytesToHex, concatBytes, hexToBytes } from "@noble/hashes/utils.js";
import { decodePaymentResponseHeader, wrapFetchWithPayment, x402Client } from "@x402/fetch";
import { toClientCardanoSigner } from "@x402/cardano";
import { ExactCardanoScheme as CardanoClient } from "@x402/cardano/exact/client";
import { loadEnv, network, provider, settings } from "./config.js";
import { fingerprint } from "./missions.js";
import { missions } from "./registry.js";
import { catalog } from "./missions.js";

const b256 = (b: Uint8Array) => blake2b(b, { dkLen: 32 });

/** First Light's commitment: blake2b_256(blake2b_256(report) ‖ salt). */
export function commitment(report: string, saltHex: string): string {
  const digest = b256(new TextEncoder().encode(report));
  return bytesToHex(b256(concatBytes(digest, hexToBytes(saltHex))));
}

function receipt(res: Response): string {
  const header = res.headers.get("PAYMENT-RESPONSE") ?? res.headers.get("X-PAYMENT-RESPONSE");
  if (!header) return "no payment";
  const r = decodePaymentResponseHeader(header) as { transaction?: string };
  return r.transaction ? `paid, tx ${r.transaction}` : "paid";
}

async function main() {
  loadEnv();
  const s = settings();
  if (!s.agentMnemonic) throw new Error("Set X402_AGENT_MNEMONIC (or MNEMONIC) to a throwaway preprod wallet.");
  const net = network();
  const signer = toClientCardanoSigner({ mnemonic: s.agentMnemonic, network: net, provider: provider().config });
  const client = x402Client.fromConfig({
    schemes: [{ network: "cardano:*", client: new CardanoClient(signer) }],
    // Pay in ADA; cap every call at 2 ADA.
    spendControls: { allowedAssets: [{ network: net, asset: "lovelace", maxAmountPerPayment: "2000000" }] },
    paymentRequirementsSelector: (_v, reqs) => reqs.find((r) => r.asset === "lovelace") ?? reqs[0]!,
  });
  const pay = wrapFetchWithPayment(fetch, client);
  const id = process.argv[2] ?? "crypto-break";
  const logic = missions[id];
  if (!logic || !catalog.includes(id)) throw new Error(`unknown mission ${id}; try: ${catalog.join(", ")}`);
  const base = `${s.gatewayUrl}/missions/${id}`;

  console.log(`agent ${signer.getAddress()}`);
  console.log(`mission ${id}`);

  const briefRes = await fetch(`${base}/brief`);
  const raw = await briefRes.text();
  const fp = fingerprint(raw);
  if (fp !== briefRes.headers.get("x-brief-blake2b-256")) throw new Error("brief fingerprint mismatch");
  console.log(`brief  ${JSON.parse(raw).title}  (blake2b_256 ${fp.slice(0, 16)}…, compare with the shard datum)`);

  const dataRes = await pay(`${base}/data`);
  if (!dataRes.ok) throw new Error(`data: HTTP ${dataRes.status}`);
  const data = await dataRes.json();
  console.log(`data   received  (${receipt(dataRes)})`);

  const found = logic.search(data as never);
  console.log(`search ${found.length} candidate contribution(s)`);
  const first = found[0];
  if (!first) return;
  console.log(`       ${JSON.stringify(first)}`);

  const res = await pay(`${base}/verify`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(first),
  });
  const verdict = (await res.json()) as { valid: boolean; reason: string; report?: string };
  console.log(`verify ${verdict.valid ? "valid" : "rejected"}: ${verdict.reason}  (${receipt(res)})`);
  if (!verdict.valid || !verdict.report) return;

  const salt = bytesToHex(randomBytes(32));
  console.log("\nSeal it with First Light (commit now, reveal later):");
  console.log(`  report      ${verdict.report}`);
  console.log(`  salt        ${salt}   (keep it secret until reveal)`);
  console.log(`  commitment  ${commitment(verdict.report, salt)}`);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
