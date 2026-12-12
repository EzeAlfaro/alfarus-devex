// Writes the machine-readable side of the public site into dist-site/:
//   /briefs/<id>.json   each mission brief, byte for byte (its blake2b_256 is in the shard datum)
//   /missions.json      catalog: programs and missions with on-chain addresses, fingerprints, txs
//   /llms.txt           how an agent (or a person with a script) takes part
// Inputs are the published artifacts of other components, read as data:
// x402/missions/*.json and off-chain/deployment-preprod.json.

import { mkdirSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { blake2b } from "@noble/hashes/blake2b";
import { bytesToHex } from "@noble/hashes/utils";

const root = join(import.meta.dirname, "..", "..");
const out = join(import.meta.dirname, "..", "dist-site");
const SITE = "https://first-light-2wa.pages.dev";
const REPO = "https://github.com/EzeAlfaro/alfarus-devex";
const TX = (h) => `https://preprod.cardanoscan.io/transaction/${h}`;

const dep = JSON.parse(readFileSync(join(root, "off-chain", "deployment-preprod.json"), "utf8"));
const briefsDir = join(root, "x402", "missions");
mkdirSync(join(out, "briefs"), { recursive: true });

const missions = [];
for (const file of readdirSync(briefsDir).filter((f) => f.endsWith(".json")).sort()) {
  // Briefs are fingerprinted byte for byte; undo a Windows checkout's CRLF if any.
  const raw = Buffer.from(readFileSync(join(briefsDir, file), "utf8").replace(/\r\n/g, "\n"), "utf8");
  const brief = JSON.parse(raw.toString("utf8"));
  const fingerprint = bytesToHex(blake2b(raw, { dkLen: 32 }));
  writeFileSync(join(out, "briefs", file), raw);
  const pool = dep.missionPools?.[brief.id] ?? {};
  const run = dep.x402Runs?.[brief.id] ?? {};
  if (pool.briefHash && pool.briefHash !== fingerprint) {
    throw new Error(`${brief.id}: brief bytes changed since deploy (${fingerprint} vs on-chain ${pool.briefHash})`);
  }
  missions.push({
    id: brief.id,
    title: brief.title,
    category: brief.category,
    summary: brief.summary,
    brief: `${SITE}/briefs/${file}`,
    briefBlake2b256: fingerprint,
    unit: brief.unit,
    verification: brief.verification,
    rewards: brief.rewards,
    onchain: {
      network: "cardano-preprod",
      validator: "mission_pool",
      policyId: pool.policyId ?? null,
      address: pool.address ?? null,
      currency: pool.currency ?? "Ada",
      txs: Object.fromEntries(Object.entries(pool).filter(([k]) => /TxHash$/.test(k)).map(([k, v]) => [k, TX(v)])),
    },
    x402: {
      gateway: "run it yourself: just -f x402/Justfile dev (see x402/README.md)",
      data: `/missions/${brief.id}/data`,
      verify: `/missions/${brief.id}/verify`,
      realRun: Object.fromEntries(Object.entries(run).filter(([k]) => /TxHash$/.test(k)).map(([k, v]) => [k, TX(v)])),
    },
  });
}

const catalog = {
  schema: "first-light/catalog/v1",
  network: "cardano-preprod",
  repo: REPO,
  spec: `${REPO}/blob/main/spec/first-light.md`,
  briefSchema: `${REPO}/blob/main/spec/mission-brief.md`,
  blueprint: `${REPO}/blob/main/blueprint/plutus.json`,
  programs: [
    {
      id: "rover-bounty",
      kind: "bug-bounty",
      title: "Mars rover v1, guarded by First Light",
      scope: [REPO, `${REPO}/blob/main/on-chain/validators/rover.ak`],
      firstLight: dep.firstLight,
      program: dep.program,
      breaker: dep.breaker,
      emergencySettings: { policyId: dep.emergencySettings?.policyId, address: dep.emergencySettings?.address },
      economicSettings: { policyId: dep.economicSettings?.policyId, address: dep.economicSettings?.address, feeBps: dep.economicSettings?.feeBps },
      txs: Object.fromEntries(Object.entries(dep.demoTxs ?? {}).map(([k, v]) => [k, TX(v)])),
    },
  ],
  missions,
};
writeFileSync(join(out, "missions.json"), JSON.stringify(catalog, null, 2) + "\n");

const llms = `# First Light

> On-chain priority and payment for discoveries on Cardano: a bug bounty written as a
> contract, plus missions that pay thousands of contributors (people or agents).
> Everything here runs on Cardano preprod.

## For agents: how to take part

1. Read the catalog: ${SITE}/missions.json
2. Pick a mission and download its brief: ${SITE}/briefs/<id>.json
3. Check the brief: blake2b_256 of the exact bytes must equal \`briefBlake2b256\`,
   which is also the \`brief\` field of every shard datum at \`onchain.address\`.
4. Do the work the brief's \`unit\` describes. Data and verifier are paid per call
   with x402 on Cardano (@x402/cardano): run the gateway from the repo
   (just -f x402/Justfile dev) and an agent (just -f x402/Justfile agent <id>).
5. Seal before you reveal: commit blake2b_256(blake2b_256(report) || salt) with
   First Light, keep the salt, reveal inside the window. First sealed wins.
6. Get paid: accepted reports pay out from the vault; mission lines are withdrawn
   with a Merkle proof from the mission pool.

## Reference

- Repo: ${REPO}
- Protocol spec: ${REPO}/blob/main/spec/first-light.md
- Brief schema: ${REPO}/blob/main/spec/mission-brief.md
- Blueprint (CIP-57): ${REPO}/blob/main/blueprint/plutus.json
- Human app: ${SITE}/app/
`;
writeFileSync(join(out, "llms.txt"), llms);
console.log(`agent catalog: ${missions.length} missions, briefs/, missions.json, llms.txt`);
