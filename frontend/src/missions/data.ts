/// <reference types="vite/client" />
import { blake2b } from "@noble/hashes/blake2b";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils";
import asteroidDemoRawJson from "./asteroid-demo.json?raw";

export type MissionCategory = "planetary-defense" | "security" | "science" | "medicine";

export interface MissionBriefRecord {
  schema: "first-light/mission-brief/v1";
  id: string;
  title: string;
  category: MissionCategory;
  summary: string;
  organizer?: { name: string; contact?: string };
  unit: {
    description: string;
    format: string;
    duplicates: string;
  };
  verification: {
    kind: string;
    script?: string;
    judges?: string[];
    x402?: { url: string; price: string; currency: string };
  };
  rewards: {
    currency: string;
    tiers: { name: string; amount: number }[];
    pool: number;
  };
  deposit: number;
  timeline?: { opens: string; reveal_until: string; deadline: string };
  resources?: { label: string; url: string; x402?: string }[];
  license?: string;
}

export interface MissionCatalogItem {
  id: string;
  category: MissionCategory;
  categoryLabel: string;
  status: "live" | "example";
  brief: MissionBriefRecord;
  briefNormalizedJson?: string;
  browserBriefHash?: string;
}

export const ASTEROID_BRIEF_NORMALIZED = asteroidDemoRawJson.replace(/\r\n/g, "\n");
export const ASTEROID_BROWSER_BRIEF_HASH = bytesToHex(
  blake2b(utf8ToBytes(ASTEROID_BRIEF_NORMALIZED), { dkLen: 32 }),
);
export const ASTEROID_BRIEF = JSON.parse(ASTEROID_BRIEF_NORMALIZED) as MissionBriefRecord;

export const ASTEROID_PREPROD = {
  missionId: "asteroid-demo",
  network: "Cardano Preprod",
  currency: "ADA",
  policyId: "a2ff60b76394be5b42abc18bd15b83963a782d112758d9ce87e3cbfa",
  address: "addr_test1wz307c9hvw2tuk6z40qch52mswtr57pdzyn43kwwsl3uh7sx4lfx2",
  seedUtxo: "901e6d24bacde9942e080014a93654f923d64ab989b585daaa2c23403cb9aec9#0",
  merkleRoot: "0fa65fed173934d77023c233ff69382dd44220dccd08aeed29d8317cd5192ea2",
  expectedBriefHash: "835d29fc8c037e8cff50c37e5c70d696e8d9d622bd17322c7424c4730e0eaeda",
  shardCount: 2,
  publishedLeavesShard0: 4,
  lovelacePerShard: 10_000_000n,
  deadlineMs: 1797647549000,
  txs: {
    open: "799e7174acbad37b417bca20cd71b5a422ca4c48269708a13081941c85ead818",
    publish: "f71debcc4607cb7e624262827d03510b01e72710de0cf514c4054e87dce2f433",
    claim1: "82f9f4957bd167e4299c053a6b603b753be887494e425641f76458c67c4c2e5c",
    claim2: "93d9b47f27856a8cb84c781931e921a0a2b7d070561f8a51a8d462be9b513c6e",
  },
  x402: {
    agentAddress:
      "addr_test1qpk64adz3pp3lyjld9dmvus2zz3w7lplt80l75cmj0tez9es272gz4ddna3r98zr9prt2kt3wy2wa84qwlmsy9fuvywq77jfmr",
    payTo:
      "addr_test1qr2h8t747t59uj0py5p8890h26vleumrdy3ylg356s2py8fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0j86kq",
    dataPriceAda: "1 ADA",
    verifyPriceAda: "1 ADA",
    dataTxHash: "0040d34be700d25d31eb1770ca4285e2a0114fe5a3e006f6514ebc2555cd5aa3",
    verifyTxHash: "16ea16fb22ffdddb2f0bd306d36a20d52e279469b921f108d905a3cb91ae3d72",
    report: "asteroid-demo|PanSTARRS-DR2|panstarrs-1000|2026-01-01T11:00:00.000Z|152.537457|12.704864",
    salt: "b7edf2655614f9137973407b14242d40535b231f70f3562ff06607e2fd2eade0",
    commitment: "2bd8d611e69175ab6e526f02656ae3a4f317d38d7b8cdee7a15d0ba777c76e0f",
  },
} as const;

export const X402_AGENT_RUN_REPLAY = [
  "agent addr_test1qpk64adz3pp3lyjld9dmvus2zz3w7lplt80l75cmj0tez9es272gz4ddna3r98zr9prt2kt3wy2wa84qwlmsy9fuvywq77jfmr",
  "brief  Find 2026-FL4 in the archives  (blake2b_256 835d29fc8c037e8c…, compare with the shard datum)",
  "data   12 frames  (paid, tx 0040d34be700d25d31eb1770ca4285e2a0114fe5a3e006f6514ebc2555cd5aa3)",
  "search 8 candidate detections",
  "verify valid: detection matches the predicted track  (paid, tx 16ea16fb22ffdddb2f0bd306d36a20d52e279469b921f108d905a3cb91ae3d72)",
  "",
  "Seal it with First Light (commit now, reveal later):",
  "  report      asteroid-demo|PanSTARRS-DR2|panstarrs-1000|2026-01-01T11:00:00.000Z|152.537457|12.704864",
  "  salt        b7edf2655614f9137973407b14242d40535b231f70f3562ff06607e2fd2eade0   (keep it secret until reveal)",
  "  commitment  2bd8d611e69175ab6e526f02656ae3a4f317d38d7b8cdee7a15d0ba777c76e0f",
] as const;

export const MISSION_CATALOG: MissionCatalogItem[] = [
  {
    id: "asteroid-demo",
    category: "planetary-defense",
    categoryLabel: "Planetary defense",
    status: "live",
    brief: ASTEROID_BRIEF,
    briefNormalizedJson: ASTEROID_BRIEF_NORMALIZED,
    browserBriefHash: ASTEROID_BROWSER_BRIEF_HASH,
  },
  {
    id: "rover-v1",
    category: "security",
    categoryLabel: "Security",
    status: "example",
    brief: {
      schema: "first-light/mission-brief/v1",
      id: "rover-v1",
      title: "Break the Mars rover",
      category: "security",
      summary: "Find a way to move the rover without the commander's key.",
      unit: {
        description: "one vulnerability with a transaction that exploits it",
        format: "description + unsigned transaction CBOR",
        duplicates: "first-sealed",
      },
      verification: {
        kind: "both",
        script: "replay the transaction on a devnet fork",
        judges: ["Alfarus committee"],
      },
      rewards: {
        currency: "ADA",
        tiers: [
          { name: "low", amount: 5_000_000 },
          { name: "medium", amount: 25_000_000 },
          { name: "critical", amount: 100_000_000 },
        ],
        pool: 100_000_000,
      },
      deposit: 2_000_000,
      resources: [{ label: "source", url: "https://github.com/EzeAlfaro/alfarus-devex" }],
    },
  },
  {
    id: "tess-candidates",
    category: "science",
    categoryLabel: "Science",
    status: "example",
    brief: {
      schema: "first-light/mission-brief/v1",
      id: "tess-candidates",
      title: "Unannounced transit candidates",
      category: "science",
      summary: "Seal a candidate before anyone announces it.",
      unit: {
        description: "one transit candidate",
        format: "TIC id, period, epoch, depth, light-curve plot hash",
        duplicates: "first-sealed",
      },
      verification: {
        kind: "both",
        script: "box least squares re-fit",
        judges: ["astronomy committee"],
      },
      rewards: {
        currency: "ADA",
        tiers: [
          { name: "candidate", amount: 10_000_000 },
          { name: "confirmed", amount: 200_000_000 },
        ],
        pool: 1_000_000_000,
      },
      deposit: 2_000_000,
    },
  },
  {
    id: "trial-preregistration",
    category: "medicine",
    categoryLabel: "Medicine",
    status: "example",
    brief: {
      schema: "first-light/mission-brief/v1",
      id: "trial-preregistration",
      title: "Seal the primary outcome before unblinding",
      category: "medicine",
      summary: "A dated seal proves the outcome was chosen before the data was seen.",
      unit: {
        description: "one pre-registered analysis plan",
        format: "protocol document hash and primary endpoint",
        duplicates: "all",
      },
      verification: {
        kind: "committee",
        judges: ["trial steering committee"],
      },
      rewards: {
        currency: "ADA",
        tiers: [{ name: "registered", amount: 5_000_000 }],
        pool: 500_000_000,
      },
      deposit: 2_000_000,
    },
  },
];

export function cardanoscanTx(hash: string): string {
  return `https://preprod.cardanoscan.io/transaction/${hash}`;
}

export function cardanoscanAddress(address: string): string {
  return `https://preprod.cardanoscan.io/address/${address}`;
}

export function cardanoscanPolicy(policyId: string): string {
  return `https://preprod.cardanoscan.io/tokenPolicy/${policyId}`;
}

export function formatAda(lovelace: bigint | number): string {
  const n = typeof lovelace === "bigint" ? Number(lovelace) : lovelace;
  return `${(n / 1_000_000).toLocaleString("en-US", { maximumFractionDigits: 2 })} ADA`;
}
