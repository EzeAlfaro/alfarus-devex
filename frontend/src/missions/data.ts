/// <reference types="vite/client" />
import { blake2b } from "@noble/hashes/blake2b";
import { bytesToHex, utf8ToBytes } from "@noble/hashes/utils";
import antibioticDemoRawJson from "./antibiotic-demo.json?raw";
import asteroidDemoRawJson from "./asteroid-demo.json?raw";
import cryptoBreakRawJson from "./crypto-break.json?raw";

export type MissionCategory = "planetary-defense" | "security" | "science" | "medicine";
export type LiveMissionId = "crypto-break" | "asteroid-demo" | "antibiotic-demo";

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
  featured?: boolean;
  brief: MissionBriefRecord;
  browserBriefHash?: string;
}

export interface LiveMissionDeployment {
  missionId: LiveMissionId;
  policyId: string;
  address: string;
  seedUtxo: string;
  merkleRoot: string;
  expectedBriefHash: string;
  browserBriefHash: string;
  brief: MissionBriefRecord;
  shardCount: number;
  publishedLeavesShard0: number;
  lovelacePerShard: bigint;
  fallbackRemainingLovelace: bigint;
  fallbackShard0Lovelace: bigint;
  fallbackClaimedHex: string;
  fallbackClaimedCount: number;
  deadlineMs: number;
  openTxHash: string;
  publishTxHash: string;
  claim1TxHash: string;
  claim2TxHash?: string;
  duplicateClaimRejected?: boolean;
  x402: {
    agentAddress: string;
    payTo: string;
    dataTxHash: string;
    verifyTxHash: string;
    report: string;
    salt: string;
    commitment: string;
    sourceDoc: string;
    dataSummary: string;
    searchSummary: string;
    verifySummary: string;
  };
}

function parseNormalizedBrief(raw: string): { brief: MissionBriefRecord; hash: string } {
  const normalized = raw.replace(/\r\n/g, "\n");
  return {
    brief: JSON.parse(normalized) as MissionBriefRecord,
    hash: bytesToHex(blake2b(utf8ToBytes(normalized), { dkLen: 32 })),
  };
}

const CRYPTO_PARSED = parseNormalizedBrief(cryptoBreakRawJson);
const ASTEROID_PARSED = parseNormalizedBrief(asteroidDemoRawJson);
const ANTIBIOTIC_PARSED = parseNormalizedBrief(antibioticDemoRawJson);

const AGENT_WALLET =
  "addr_test1qpk64adz3pp3lyjld9dmvus2zz3w7lplt80l75cmj0tez9es272gz4ddna3r98zr9prt2kt3wy2wa84qwlmsy9fuvywq77jfmr";
const TREASURY_PAYEE =
  "addr_test1qr2h8t747t59uj0py5p8890h26vleumrdy3ylg356s2py8fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0j86kq";
const SHARED_MERKLE_ROOT = "0fa65fed173934d77023c233ff69382dd44220dccd08aeed29d8317cd5192ea2";

export const LIVE_MISSIONS: Record<LiveMissionId, LiveMissionDeployment> = {
  "crypto-break": {
    missionId: "crypto-break",
    policyId: "3af41e5f46b4dfc338e61690f150ac2d681f15e32a99f295425949a1",
    address: "addr_test1wqa0g8jlg66dlsecuctfpu2s4skks8c4uv4fnu54gfv5nggwzvrv9",
    seedUtxo: "28bce0c4237b8105fc78c30af62793fb46105b3098456486393a56ec88b60ada#1",
    merkleRoot: SHARED_MERKLE_ROOT,
    expectedBriefHash: "94cd775880b80702d4ef8e0f7580e73b9543ddbf0e118d847946798579a31c4d",
    browserBriefHash: CRYPTO_PARSED.hash,
    brief: CRYPTO_PARSED.brief,
    shardCount: 2,
    publishedLeavesShard0: 4,
    lovelacePerShard: 10_000_000n,
    fallbackRemainingLovelace: 18_000_000n,
    fallbackShard0Lovelace: 8_000_000n,
    fallbackClaimedHex: "8000",
    fallbackClaimedCount: 1,
    deadlineMs: 1797650231000,
    openTxHash: "8051225c6860948e05a88590767916152f88ca0afd0468564fcce3a46cfee141",
    publishTxHash: "f4fde44095aa064073a6b47da9a8ebd4b38c8d222d24524f25e96325885a66f1",
    claim1TxHash: "6c05a1e94b9900852052cb66959154b19b63c906b6baed1d5536912cb9185514",
    x402: {
      agentAddress: AGENT_WALLET,
      payTo: TREASURY_PAYEE,
      dataTxHash: "0cec3e12780ad7d25a5be4d8c9f1296cd8a82c1c48f7e2e4d8b9dbda6db16d59",
      verifyTxHash: "2ca9d905dfe9796fb74ca7b9c046a05748d17c066d7bd7f616420f52e839559a",
      report: "crypto-break|66697273742d6c696768742d32383337|66697273742d6c696768742d34363430|b6215d",
      salt: "b22d09978cbc2aeb6fa0c28ecda1ee7ba21958a899952c6556a0948e17175f72",
      commitment: "6cb86bf92986aaa736ea287cdf36ec46f9e6b298b7cae4733d7c7da7bbafdb09",
      sourceDoc: "docs/x402-agent-run-crypto-break.txt",
      dataSummary: "challenge parameters unlocked (blake2b_256, prefixBytes = 3)",
      searchSummary:
        '1 collision found: {"first":"66697273742d6c696768742d32383337","second":"66697273742d6c696768742d34363430"}',
      verifySummary: "valid: collision: both digests start with b6215d",
    },
  },
  "asteroid-demo": {
    missionId: "asteroid-demo",
    policyId: "a2ff60b76394be5b42abc18bd15b83963a782d112758d9ce87e3cbfa",
    address: "addr_test1wz307c9hvw2tuk6z40qch52mswtr57pdzyn43kwwsl3uh7sx4lfx2",
    seedUtxo: "901e6d24bacde9942e080014a93654f923d64ab989b585daaa2c23403cb9aec9#0",
    merkleRoot: SHARED_MERKLE_ROOT,
    expectedBriefHash: "835d29fc8c037e8cff50c37e5c70d696e8d9d622bd17322c7424c4730e0eaeda",
    browserBriefHash: ASTEROID_PARSED.hash,
    brief: ASTEROID_PARSED.brief,
    shardCount: 2,
    publishedLeavesShard0: 4,
    lovelacePerShard: 10_000_000n,
    fallbackRemainingLovelace: 16_000_000n,
    fallbackShard0Lovelace: 6_000_000n,
    fallbackClaimedHex: "c000",
    fallbackClaimedCount: 2,
    deadlineMs: 1797647549000,
    openTxHash: "799e7174acbad37b417bca20cd71b5a422ca4c48269708a13081941c85ead818",
    publishTxHash: "f71debcc4607cb7e624262827d03510b01e72710de0cf514c4054e87dce2f433",
    claim1TxHash: "82f9f4957bd167e4299c053a6b603b753be887494e425641f76458c67c4c2e5c",
    claim2TxHash: "93d9b47f27856a8cb84c781931e921a0a2b7d070561f8a51a8d462be9b513c6e",
    duplicateClaimRejected: true,
    x402: {
      agentAddress: AGENT_WALLET,
      payTo: TREASURY_PAYEE,
      dataTxHash: "0040d34be700d25d31eb1770ca4285e2a0114fe5a3e006f6514ebc2555cd5aa3",
      verifyTxHash: "16ea16fb22ffdddb2f0bd306d36a20d52e279469b921f108d905a3cb91ae3d72",
      report: "asteroid-demo|PanSTARRS-DR2|panstarrs-1000|2026-01-01T11:00:00.000Z|152.537457|12.704864",
      salt: "b7edf2655614f9137973407b14242d40535b231f70f3562ff06607e2fd2eade0",
      commitment: "2bd8d611e69175ab6e526f02656ae3a4f317d38d7b8cdee7a15d0ba777c76e0f",
      sourceDoc: "docs/x402-agent-run.txt",
      dataSummary: "12 archival frames received (ephemeris + PanSTARRS/ZTF/DECam sources)",
      searchSummary: "8 candidate detections of 2026-FL4 isolated on predicted track",
      verifySummary: "valid: detection matches the predicted track",
    },
  },
  "antibiotic-demo": {
    missionId: "antibiotic-demo",
    policyId: "782bf2b09a51695c7ffb563dd5b21e9ff40b21ce33f7f98d8b6606e4",
    address: "addr_test1wpuzhu4snfgkjhrlldtrm4djr60lgzepecel07vd3dnqdeq5xkadn",
    seedUtxo: "dab4abf50d3dece852122249b91d14a5d711157e87f07490e37532541c42faab#0",
    merkleRoot: SHARED_MERKLE_ROOT,
    expectedBriefHash: "6ac91ef82a262dbfd8803f06e8654ea625a31737c7fb72cc1a1190c359a2cc37",
    browserBriefHash: ANTIBIOTIC_PARSED.hash,
    brief: ANTIBIOTIC_PARSED.brief,
    shardCount: 2,
    publishedLeavesShard0: 4,
    lovelacePerShard: 10_000_000n,
    fallbackRemainingLovelace: 18_000_000n,
    fallbackShard0Lovelace: 8_000_000n,
    fallbackClaimedHex: "8000",
    fallbackClaimedCount: 1,
    deadlineMs: 1797650326000,
    openTxHash: "f558dc102ff6cb25bc678a373a2ca4957e97c5afcd826f2ff2e4172c670a6f21",
    publishTxHash: "c678130b7a2d0c79d2799e73b5c0e1274acd1e382f9b3d11064beca816ac7ce2",
    claim1TxHash: "030ad6eac643c854c94a9e2e65cf5af8faaec7f0d326b3bc11c5bfc719673964",
    x402: {
      agentAddress: AGENT_WALLET,
      payTo: TREASURY_PAYEE,
      dataTxHash: "5b5cfdd8a0ae64c8b67bc22cd380bc51b4284d194d4da7d1bf4f9899b16f84ab",
      verifyTxHash: "4083389f6898c806758da0e95ec91cb437e92f419c16d1e22cd5a08e11c2e551",
      report: "antibiotic-demo|AB-2039|MIC=2|SI=115.62",
      salt: "5ff9cd0b70f9647950ec18ebdba361ba6c2c85153188d32bb4c1d9b708f70691",
      commitment: "13007d5fa160f07d7d952946f0600c1e160044ebba65cde850cfd090f0203eb6",
      sourceDoc: "docs/x402-agent-run-antibiotic.txt",
      dataSummary: "40 simulated Acinetobacter plate readouts received",
      searchSummary: '9 potent candidates (MIC <= 4 ug/mL), top pick {"compound":"AB-2039","mic":2}',
      verifySummary: "valid: hit: potent, selective and drug-like (AB-2039, SI=115.62)",
    },
  },
};

export const MISSION_CATALOG: MissionCatalogItem[] = [
  {
    id: "crypto-break",
    category: "security",
    categoryLabel: "Security",
    status: "live",
    featured: true,
    brief: CRYPTO_PARSED.brief,
    browserBriefHash: CRYPTO_PARSED.hash,
  },
  {
    id: "asteroid-demo",
    category: "planetary-defense",
    categoryLabel: "Planetary defense",
    status: "live",
    brief: ASTEROID_PARSED.brief,
    browserBriefHash: ASTEROID_PARSED.hash,
  },
  {
    id: "antibiotic-demo",
    category: "medicine",
    categoryLabel: "Medicine",
    status: "live",
    brief: ANTIBIOTIC_PARSED.brief,
    browserBriefHash: ANTIBIOTIC_PARSED.hash,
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

export function isLiveMissionId(id: string): id is LiveMissionId {
  return id === "crypto-break" || id === "asteroid-demo" || id === "antibiotic-demo";
}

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
