// Same-origin read proxy to Koios preprod for the public site.
// Koios rejects browser requests from this origin (no CORS header), so the
// story and the app would only ever show their snapshot. This Cloudflare Pages
// Function forwards the few read-only endpoints they use, and nothing else.

const UPSTREAM = "https://preprod.koios.rest/api/v1/";
const ALLOWED = new Set(["tip", "tx_status", "tx_info", "address_info", "address_utxos", "asset_utxos", "policy_asset_list"]);
const MAX_BODY = 16 * 1024;

export async function onRequest({ request, params }) {
  const path = Array.isArray(params.path) ? params.path.join("/") : String(params.path || "");
  if (!ALLOWED.has(path)) return new Response("not found", { status: 404 });
  if (request.method !== "GET" && request.method !== "POST") {
    return new Response(null, { status: 405, headers: { allow: "GET, POST" } });
  }

  const init = { method: request.method, headers: { accept: "application/json", "content-type": "application/json" } };
  if (request.method === "POST") {
    const body = await request.text();
    if (body.length > MAX_BODY) return new Response("too large", { status: 413 });
    init.body = body;
  }

  const search = new URL(request.url).search;
  const res = await fetch(UPSTREAM + path + search, init);
  return new Response(res.body, {
    status: res.status,
    headers: {
      "content-type": res.headers.get("content-type") || "application/json",
      "cache-control": "public, max-age=15",
    },
  });
}
