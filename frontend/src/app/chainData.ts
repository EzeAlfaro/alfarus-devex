import {
  defaultChainConfig,
  fetchQuantumCanaryStatus,
  PREPROD_QUANTUM_CANARY_POLICY,
  PREPROD_QUANTUM_CANARY_TX,
  type QuantumCanaryStatus,
} from "../lib/cardano";
import { LIVE_MISSIONS, type LiveMissionId, type MissionCategory } from "../missions/data";
import { KOIOS_BASE } from "../lib/koios";

export type ProgramKind = "bounty" | "mission";
export type ProgramStatus = "open" | "paused" | "frozen";

export interface ProgramActivityItem {
  label: string;
  actor: string;
  txHash: string;
  detail: string;
}

export interface ProgramEntry {
  id: string;
  kind: ProgramKind;
  missionId?: LiveMissionId;
  category: MissionCategory;
  categoryLabel: string;
  title: string;
  tagline: string;
  sponsorAddress: string;
  sponsorLabel: string;
  committeeVkh: string;
  policyId: string;
  scriptAddress: string;
  vaultInitialAda: number;
  vaultRemainingAda: number;
  paidAda: number;
  reportsCount: number;
  feeBps: number;
  depositAda: number;
  tiers: { name: string; ada: number }[];
  duplicatesRule: string;
  commitWindowNote: string;
  revealWindowNote: string;
  responseWindowNote: string;
  status: ProgramStatus;
  statusReason: string;
  scopeRepos: { label: string; url: string }[];
  inScope: string[];
  outOfScope: string[];
  protectedBy: string;
  activity: ProgramActivityItem[];
}

export interface OnChainReportRecord {
  id: string;
  programId: string;
  programTitle: string;
  hunterAddress: string;
  status: "Accepted" | "Sealed";
  severity: string;
  payoutAda: number;
  feeAda: number;
  depositAda: number;
  reportDigestHex?: string;
  revealedReportText?: string;
  saltHex?: string;
  commitmentHex: string;
  commitTxHash: string;
  revealTxHash?: string;
  settleTxHash?: string;
  utxoRef?: string;
  note: string;
}

export interface HunterPayoutRow {
  txHash: string;
  programId: string;
  programTitle: string;
  kind: "Accept payout" | "Mission claim" | "x402 gateway call";
  amountAda: number;
  feeAda: number;
}

export interface HunterProfile {
  address: string;
  label: string;
  roles: string[];
  totalEarnedAda: number;
  reportsAccepted: number;
  missionClaims: number;
  x402CallsPaid: number;
  payouts: HunterPayoutRow[];
}

export interface AppChainState {
  source: "koios-preprod" | "snapshot";
  syncedAt: string;
  note?: string;
  breakerAlive: boolean;
  emergencyPauseActive: boolean;
  emergencyPausedAt: number;
  emergencyPauseUntil: number;
  canary: QuantumCanaryStatus;
  programs: ProgramEntry[];
  onChainReports: OnChainReportRecord[];
  hunters: HunterProfile[];
}

export const PREPROD_DEPLOY = {
  sponsorAddress:
    "addr_test1qr2h8t747t59uj0py5p8890h26vleumrdy3ylg356s2py8fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0j86kq",
  enterpriseEzeAddress:
    "addr_test1vr2h8t747t59uj0py5p8890h26vleumrdy3ylg356s2py8cd0y77q",
  x402AgentAddress:
    "addr_test1qpk64adz3pp3lyjld9dmvus2zz3w7lplt80l75cmj0tez9es272gz4ddna3r98zr9prt2kt3wy2wa84qwlmsy9fuvywq77jfmr",
  authorityVkh: "d573afd5f2e85e49e125027395f75699fcf36369224fa234d414121d",
  stakingCredHash: "2e920d44eb093dc59a752565402b4d3c1c556839b8fc1e682c994c6e",
  firstLight: {
    policyId: "a5d409c8f527110c7802424842374cac720b47f1ae19e874f2a87a79",
    address: "addr_test1zzjagzwg75n3zrrcqfpyss3hfjk8yz687xhpn6r5725857fwjgx5f6cf8hze5af9v4qzknfur32kswdcls0xstyef3hq0dq4h9",
  },
  roverProgram: {
    programId: "5bcb6a08568846627438edc0e825b6b6ab496e00bca7dc3b8352a290",
    createTxHash: "f36e481fd994fc240d5cfef759f0bfd0f811e729ff2070ddb499e62761b0b87d",
    commitTxHash: "68a8a8e8cd3b3c3abd90b86e38b7b97816720803a87c609115b84d42c409ba18",
    revealTxHash: "900e46133e61527b059c04377d737522323d2d857044ffbce24082b562356f89",
    acceptTxHash: "bf7ffb9248a39f6da8d3f113806518160fda245c434e22d9613a2a9305da3359",
  },
  giftCardProgram: {
    programId: "ffbebf8906327f446ac63079df13134bb03b758f0a2e80f865671a5a",
    settingsPolicyId: "96c31ae1dbe536d6632f7939e75557301f234d232ab958366c7f5aa3",
    settingsAddress: "addr_test1wztvxxhpm0jnd4nr9aunne642ucp7g6dyv4tjkpkd3l44gc6tqw7j",
    settingsTxHash: "43fefb16933a544f171d1997f05b6ad450a64f60505b03c2632b2d6d59adc62f",
    createTxHash: "886354921d91f02b55f5a573bae41aed106b0203261107ae675da984f55e7ae4",
    commitTxHash: "52f2ab4b1a1a627b82c81f9d693eff9e5a9c0c41b2979d6abb15b01f4df2dd91",
    pauseTxHash: "70f1998779e6e42a6a922c0b9390581af5f51179516631a0aba85bfcb2feea1a",
    unpauseTxHash: "024156e2679e470436f02405dbf9acd5fda340e0bbf794cbd406fcfd6fd772c2",
    redeemTxHash: "901e6d24bacde9942e080014a93654f923d64ab989b585daaa2c23403cb9aec9",
  },
  economicSettings: {
    policyId: "224410065030b0a51b369f64cad1a9186c780b504a98f3282d92cec1",
    address: "addr_test1wq3ygyqx2qctpfgmx60kfjk34yvxc7qt2p9f3ueg9kfvasgndhgpf",
    txHash: "de187a8146b75d42c820dd201a65db67d72b51fa157308ba9fc8089c3156ce19",
    applyDelayMs: 86_400_000,
    feeBps: 250,
  },
  emergencySettings: {
    policyId: "05ad005fc351ed9fddb45becd42ab573276098786abd9a0d25954123",
    address: "addr_test1wqz66qzlcdg7m87ak3d7e4p2k4ejwcyc0p4tmxsdyk25zgcupadct",
    txHash: "96471433696cbf4c7afdee7d1d2f9e45030795790c2644e3257c93394bc55a74",
    proposeTxHash: "3756b3bde84d3b1969ac71b60a7495b3f86278be4bf55b15151259f761d06902",
    applyTxHash: "3acb7b3373adcb00ba86f61cd806dd26133fc12ef5fb8fd5fa72869d699a0266",
    applyDelayMs: 0,
  },
  breaker: {
    policyId: "e8c620562acd331d61132e7c18a9d3e97af06d1c6b263a9adf274806",
    address: "addr_test1wr5vvgzk9txnx8tpzvh8cx9f605h4urdr34jvw56mun5spshqldel",
    aliveUnit: "e8c620562acd331d61132e7c18a9d3e97af06d1c6b263a9adf274806414c495645",
    prefixBytes: 2,
    armTxHash: "28bce0c4237b8105fc78c30af62793fb46105b3098456486393a56ec88b60ada",
    breakTxHash: "dab4abf50d3dece852122249b91d14a5d711157e87f07490e37532541c42faab",
  },
  rover: {
    version: 1,
    scriptHash: "b6932341160fe024686bee4d6f1766a3caa10c407803f2712621aba3",
    address: "addr_test1wzmfxg6pzc87qfrgd0hy6mchv63u4ggvgpuq8un3ycs6hgcfx5hhr",
    canaryPolicyId: PREPROD_QUANTUM_CANARY_POLICY,
    canaryTxHash: PREPROD_QUANTUM_CANARY_TX,
    lockTxHash: "7696b79c3bd65c90f003f5cf2b701fc54f10197dcb9fe6b9b5984a20979b11bd",
    moveTxHash: "1b448c3dfd18959d9ca9e06fe803d4b6ad542cbeaf54c596a1e346a5f0c19fa3",
  },
} as const;

const REPO_URL = "https://github.com/EzeAlfaro/alfarus-devex";

function buildBasePrograms(overrides?: {
  roverVaultAda?: number;
  breakerAlive?: boolean;
  emergencyPauseActive?: boolean;
  missionVaults?: Partial<Record<LiveMissionId, { remainingAda: number; claimedCount: number }>>;
}): ProgramEntry[] {
  const breakerAlive = overrides?.breakerAlive ?? false;
  const paused = overrides?.emergencyPauseActive ?? false;
  const roverStatus: ProgramStatus = !breakerAlive ? "frozen" : paused ? "paused" : "open";
  const roverVaultAda = overrides?.roverVaultAda ?? 97.5;

  const cryptoLeft = overrides?.missionVaults?.["crypto-break"]?.remainingAda ?? 18;
  const cryptoClaims = overrides?.missionVaults?.["crypto-break"]?.claimedCount ?? 1;

  const astLeft = overrides?.missionVaults?.["asteroid-demo"]?.remainingAda ?? 16;
  const astClaims = overrides?.missionVaults?.["asteroid-demo"]?.claimedCount ?? 2;

  const abLeft = overrides?.missionVaults?.["antibiotic-demo"]?.remainingAda ?? 18;
  const abClaims = overrides?.missionVaults?.["antibiotic-demo"]?.claimedCount ?? 1;

  return [
    {
      id: "rover-bounty",
      kind: "bounty",
      category: "security",
      categoryLabel: "Bug Bounty · Security",
      title: "Mars Rover v1 + Dual Settings Vault",
      tagline:
        "Flagship on-chain bug bounty protecting the Mars Rover validator. Guardians hold an emergency pause window; Breaker(2) freezes moves if ALIVE burns.",
      sponsorAddress: PREPROD_DEPLOY.sponsorAddress,
      sponsorLabel: "Eze Alfaro (Alfarus)",
      committeeVkh: PREPROD_DEPLOY.authorityVkh,
      policyId: PREPROD_DEPLOY.firstLight.policyId,
      scriptAddress: PREPROD_DEPLOY.firstLight.address,
      vaultInitialAda: 200,
      vaultRemainingAda: roverVaultAda,
      paidAda: 100,
      reportsCount: 1,
      feeBps: 250,
      depositAda: 2,
      tiers: [
        { name: "Tier 0 · Low", ada: 20 },
        { name: "Tier 1 · High", ada: 50 },
        { name: "Tier 2 · Critical", ada: 100 },
      ],
      duplicatesRule: "first-sealed (commit digest checked on-chain)",
      commitWindowNote: "Upper - Lower <= 1,200,000 ms (20 min tight validity window)",
      revealWindowNote: "Reveal open until commit reveal_deadline; reveals check blake2b_256(digest || salt)",
      responseWindowNote:
        "If the committee does not respond before revealed_at + response_window, the hunter claims Tier 0 (20 ADA) on-chain via Claim.",
      status: roverStatus,
      statusReason: !breakerAlive
        ? "Breaker ALIVE burned in dab4abf5… -> Rover moves frozen on-chain"
        : paused
          ? "Emergency Settings pause window active"
          : "Accepting commits",
      scopeRepos: [
        { label: "GitHub Repository", url: REPO_URL },
        { label: "on-chain/validators/first_light.ak", url: `${REPO_URL}/blob/main/on-chain/validators/first_light.ak` },
        { label: "on-chain/validators/rover.ak", url: `${REPO_URL}/blob/main/on-chain/validators/rover.ak` },
        { label: "spec/first-light-abi.md", url: `${REPO_URL}/blob/main/spec/first-light-abi.md` },
      ],
      inScope: [
        "first_light.ak — commit, reveal, accept, reject, claim, close state transitions",
        "rover.ak — emergency Settings pause window, ALIVE ref input, Quantum Canary ref input",
        "breaker.ak — hash prefix collision proof & ALIVE burn logic",
      ],
      outOfScope: [
        "DoS / rate-limiting against public Koios or Blockfrost endpoints",
        "Social engineering of Committee / Guardian keys or local .env files",
        "Findings submitted after ALIVE burn without a valid commit-reveal seal",
      ],
      protectedBy: "Emergency Settings (0 delay) + Breaker(2) ALIVE + Quantum Canary",
      activity: [
        {
          label: "Vault Created (200 ADA)",
          actor: "Sponsor",
          txHash: PREPROD_DEPLOY.roverProgram.createTxHash,
          detail: "Program NFT minted, staking credential attached",
        },
        {
          label: "Rover Move (ALIVE + Canary)",
          actor: "Commander",
          txHash: PREPROD_DEPLOY.rover.moveTxHash,
          detail: "Position updated (0,0) -> (1,0)",
        },
        {
          label: "Commit Sealed (2 ADA deposit)",
          actor: "Hunter",
          txHash: PREPROD_DEPLOY.roverProgram.commitTxHash,
          detail: "Sealed finding digest on-chain",
        },
        {
          label: "Emergency Pause Applied",
          actor: "Guardian",
          txHash: PREPROD_DEPLOY.emergencySettings.applyTxHash,
          detail: "Paused rover while triage ran",
        },
        {
          label: "Report Revealed",
          actor: "Hunter",
          txHash: PREPROD_DEPLOY.roverProgram.revealTxHash,
          detail: "Preimage verified against sealed commitment",
        },
        {
          label: "Accepted (100 ADA + 2.5 ADA fee)",
          actor: "Committee",
          txHash: PREPROD_DEPLOY.roverProgram.acceptTxHash,
          detail: "Paid Tier 2 Critical + treasury fee; 97.5 ADA left in vault",
        },
        {
          label: "Breaker ALIVE Burned",
          actor: "Security Proof",
          txHash: PREPROD_DEPLOY.breaker.breakTxHash,
          detail: "2-byte prefix collision spent & burned ALIVE; rover moves now fail",
        },
      ],
    },
    {
      id: "crypto-break",
      kind: "mission",
      missionId: "crypto-break",
      category: "security",
      categoryLabel: "Mission Pool · Security",
      title: LIVE_MISSIONS["crypto-break"].brief.title,
      tagline: LIVE_MISSIONS["crypto-break"].brief.summary,
      sponsorAddress: PREPROD_DEPLOY.sponsorAddress,
      sponsorLabel: "Alfarus (demo)",
      committeeVkh: PREPROD_DEPLOY.authorityVkh,
      policyId: LIVE_MISSIONS["crypto-break"].policyId,
      scriptAddress: LIVE_MISSIONS["crypto-break"].address,
      vaultInitialAda: 20,
      vaultRemainingAda: cryptoLeft,
      paidAda: 20 - cryptoLeft,
      reportsCount: cryptoClaims,
      feeBps: 250,
      depositAda: 2,
      tiers: [{ name: "collision", ada: 5 }],
      duplicatesRule: "first-sealed (bitmap claim bit per Merkle leaf)",
      commitWindowNote: "Mission shards open 7 days; x402 verifier checks collision in 1 call",
      revealWindowNote: "Seal x402 verification report & claim published Merkle leaf",
      responseWindowNote:
        "Deterministic Merkle root published on Shard 0; contributors self-claim via ClaimShare with bitmap deduplication.",
      status: paused ? "paused" : "open",
      statusReason: paused ? "Emergency Settings paused" : "Shards open · Paying published Merkle leaves",
      scopeRepos: [
        { label: "x402/missions/crypto-break.json", url: `${REPO_URL}/blob/main/x402/missions/crypto-break.json` },
        { label: "x402/src/crypto.ts", url: `${REPO_URL}/blob/main/x402/src/crypto.ts` },
        { label: "on-chain/validators/mission_pool.ak", url: `${REPO_URL}/blob/main/on-chain/validators/mission_pool.ak` },
      ],
      inScope: [
        "Two distinct byte strings (<= 64 bytes) whose blake2b_256 digests share the first 3 bytes",
      ],
      outOfScope: ["Identical inputs", "Inputs longer than 64 bytes"],
      protectedBy: "Merkle shard bitmap + x402 verifier",
      activity: [
        {
          label: "Open Mission (2 shards × 10 ADA)",
          actor: "Sponsor",
          txHash: LIVE_MISSIONS["crypto-break"].openTxHash,
          detail: "Brief hash 94cd7758… pinned in datum",
        },
        {
          label: "Publish 4-leaf Merkle Root",
          actor: "Committee",
          txHash: LIVE_MISSIONS["crypto-break"].publishTxHash,
          detail: "Shard 0 payout tree committed",
        },
        {
          label: "ClaimShare Leaf #0 (2 ADA)",
          actor: "Hunter",
          txHash: LIVE_MISSIONS["crypto-break"].claim1TxHash,
          detail: "Bitmap 0x0000 -> 0x8000",
        },
        {
          label: "x402 Verify Collision (1 ADA)",
          actor: "Agent x402",
          txHash: LIVE_MISSIONS["crypto-break"].x402.verifyTxHash,
          detail: "first-light-2837 vs first-light-4640 -> prefix b6215d",
        },
      ],
    },
    {
      id: "asteroid-demo",
      kind: "mission",
      missionId: "asteroid-demo",
      category: "planetary-defense",
      categoryLabel: "Mission Pool · Planetary Defense",
      title: LIVE_MISSIONS["asteroid-demo"].brief.title,
      tagline: LIVE_MISSIONS["asteroid-demo"].brief.summary,
      sponsorAddress: PREPROD_DEPLOY.sponsorAddress,
      sponsorLabel: "Alfarus (demo)",
      committeeVkh: PREPROD_DEPLOY.authorityVkh,
      policyId: LIVE_MISSIONS["asteroid-demo"].policyId,
      scriptAddress: LIVE_MISSIONS["asteroid-demo"].address,
      vaultInitialAda: 20,
      vaultRemainingAda: astLeft,
      paidAda: 20 - astLeft,
      reportsCount: astClaims,
      feeBps: 250,
      depositAda: 2,
      tiers: [{ name: "detection", ada: 2 }],
      duplicatesRule: "first-sealed (bitmap duplicate claim rejected on-chain)",
      commitWindowNote: "Archival survey ephemeris checked within 2 arcseconds",
      revealWindowNote: "Detection report sealed after x402 verification",
      responseWindowNote: "Published Merkle shards allow permissionless ClaimShare withdrawals.",
      status: paused ? "paused" : "open",
      statusReason: "Shards open · 2 claims settled, duplicate claim rejected on-chain",
      scopeRepos: [
        { label: "x402/missions/asteroid-demo.json", url: `${REPO_URL}/blob/main/x402/missions/asteroid-demo.json` },
        { label: "x402/src/verifier.ts", url: `${REPO_URL}/blob/main/x402/src/verifier.ts` },
      ],
      inScope: ["Archival telescope frames containing 2026-FL4 within 2\" of ephemeris track"],
      outOfScope: ["Decoy stars outside 2\" residual radius"],
      protectedBy: "Merkle shard bitmap + x402 ephemeris verifier",
      activity: [
        {
          label: "Open Mission (2 shards × 10 ADA)",
          actor: "Sponsor",
          txHash: LIVE_MISSIONS["asteroid-demo"].openTxHash,
          detail: "Brief hash 835d29fc… pinned in datum",
        },
        {
          label: "Publish 4-leaf Merkle Root",
          actor: "Committee",
          txHash: LIVE_MISSIONS["asteroid-demo"].publishTxHash,
          detail: "Shard 0 payout tree committed",
        },
        {
          label: "ClaimShare Leaf #0 (2 ADA)",
          actor: "Hunter",
          txHash: LIVE_MISSIONS["asteroid-demo"].claim1TxHash,
          detail: "Paid to base address",
        },
        {
          label: "ClaimShare Leaf #1 (2 ADA)",
          actor: "Hunter",
          txHash: LIVE_MISSIONS["asteroid-demo"].claim2TxHash!,
          detail: "Bitmap 0x8000 -> 0xc000; duplicate leaf 0 rejected on-chain",
        },
        {
          label: "x402 Verify Detection (1 ADA)",
          actor: "Agent x402",
          txHash: LIVE_MISSIONS["asteroid-demo"].x402.verifyTxHash,
          detail: "PanSTARRS-DR2 panstarrs-1000 verified on track",
        },
      ],
    },
    {
      id: "antibiotic-demo",
      kind: "mission",
      missionId: "antibiotic-demo",
      category: "medicine",
      categoryLabel: "Mission Pool · Medicine",
      title: LIVE_MISSIONS["antibiotic-demo"].brief.title,
      tagline: LIVE_MISSIONS["antibiotic-demo"].brief.summary,
      sponsorAddress: PREPROD_DEPLOY.sponsorAddress,
      sponsorLabel: "Alfarus (demo)",
      committeeVkh: PREPROD_DEPLOY.authorityVkh,
      policyId: LIVE_MISSIONS["antibiotic-demo"].policyId,
      scriptAddress: LIVE_MISSIONS["antibiotic-demo"].address,
      vaultInitialAda: 20,
      vaultRemainingAda: abLeft,
      paidAda: 20 - abLeft,
      reportsCount: abClaims,
      feeBps: 250,
      depositAda: 2,
      tiers: [{ name: "hit", ada: 2 }],
      duplicatesRule: "first-sealed",
      commitWindowNote: "Simulated 40-compound plate screen against A. baumannii",
      revealWindowNote: "Hit verified against MIC <= 4 ug/mL, SI >= 10, Lipinski pass",
      responseWindowNote: "Merkle shard self-claim active for verified hit contributors.",
      status: paused ? "paused" : "open",
      statusReason: "Shards open · 6 valid simulated hits (simulated screen, not real assay data)",
      scopeRepos: [
        { label: "x402/missions/antibiotic-demo.json", url: `${REPO_URL}/blob/main/x402/missions/antibiotic-demo.json` },
        { label: "x402/src/antibiotic.ts", url: `${REPO_URL}/blob/main/x402/src/antibiotic.ts` },
      ],
      inScope: ["Potent, selective, Lipinski-compliant hits (simulated screen, not real assay data)"],
      outOfScope: ["Toxic compounds (SI < 10) and Lipinski rule violators"],
      protectedBy: "Merkle shard bitmap + x402 assay check",
      activity: [
        {
          label: "Open Mission (2 shards × 10 ADA)",
          actor: "Sponsor",
          txHash: LIVE_MISSIONS["antibiotic-demo"].openTxHash,
          detail: "Brief hash 6ac91ef8… pinned in datum",
        },
        {
          label: "Publish 4-leaf Merkle Root",
          actor: "Committee",
          txHash: LIVE_MISSIONS["antibiotic-demo"].publishTxHash,
          detail: "Shard 0 payout tree committed",
        },
        {
          label: "ClaimShare Leaf #0 (2 ADA)",
          actor: "Hunter",
          txHash: LIVE_MISSIONS["antibiotic-demo"].claim1TxHash,
          detail: "Bitmap 0x0000 -> 0x8000",
        },
        {
          label: "x402 Verify AB-2039 Hit (1 ADA)",
          actor: "Agent x402",
          txHash: LIVE_MISSIONS["antibiotic-demo"].x402.verifyTxHash,
          detail: "AB-2039 MIC=2 SI=115.62 verified",
        },
      ],
    },
  ];
}

export const ON_CHAIN_REPORTS_SNAPSHOT: OnChainReportRecord[] = [
  {
    id: "preprod-rover-01",
    programId: "rover-bounty",
    programTitle: "Mars Rover v1 + Dual Settings Vault",
    hunterAddress: PREPROD_DEPLOY.sponsorAddress,
    status: "Accepted",
    severity: "Tier 2 · Critical (100%)",
    payoutAda: 100,
    feeAda: 2.5,
    depositAda: 2,
    commitmentHex: "sealed-and-accepted-on-preprod",
    commitTxHash: PREPROD_DEPLOY.roverProgram.commitTxHash,
    revealTxHash: PREPROD_DEPLOY.roverProgram.revealTxHash,
    settleTxHash: PREPROD_DEPLOY.roverProgram.acceptTxHash,
    note: "Demo end-to-end Preprod lifecycle: commit -> guardian pause -> reveal -> accept (100 ADA payout + 2.5 ADA fee).",
  },
  {
    id: "preprod-giftcard-01",
    programId: "rover-bounty",
    programTitle: "GiftCard Protected Program (unmodified template)",
    hunterAddress: PREPROD_DEPLOY.sponsorAddress,
    status: "Sealed",
    severity: "Pending reveal (2 ADA deposit locked on Preprod)",
    payoutAda: 0,
    feeAda: 0,
    depositAda: 2,
    commitmentHex: "live-utxo-at-first-light",
    commitTxHash: PREPROD_DEPLOY.giftCardProgram.commitTxHash,
    utxoRef: `${PREPROD_DEPLOY.giftCardProgram.commitTxHash}#0`,
    note: "Triggered Guardian emergency pause test against the unmodified cardano-init gift card contract.",
  },
];

export const HUNTERS_SNAPSHOT: HunterProfile[] = [
  {
    address: PREPROD_DEPLOY.sponsorAddress,
    label: "Alfarus Operator / Primary Preprod Wallet",
    roles: ["Sponsor", "Committee", "Guardian", "Hunter"],
    totalEarnedAda: 106,
    reportsAccepted: 1,
    missionClaims: 3,
    x402CallsPaid: 0,
    payouts: [
      {
        txHash: PREPROD_DEPLOY.roverProgram.acceptTxHash,
        programId: "rover-bounty",
        programTitle: "Mars Rover v1 Bug Bounty",
        kind: "Accept payout",
        amountAda: 100,
        feeAda: 2.5,
      },
      {
        txHash: LIVE_MISSIONS["asteroid-demo"].claim1TxHash,
        programId: "asteroid-demo",
        programTitle: "asteroid-demo (Shard 0, Leaf #0)",
        kind: "Mission claim",
        amountAda: 2,
        feeAda: 0,
      },
      {
        txHash: LIVE_MISSIONS["crypto-break"].claim1TxHash,
        programId: "crypto-break",
        programTitle: "crypto-break (Shard 0, Leaf #0)",
        kind: "Mission claim",
        amountAda: 2,
        feeAda: 0,
      },
      {
        txHash: LIVE_MISSIONS["antibiotic-demo"].claim1TxHash,
        programId: "antibiotic-demo",
        programTitle: "antibiotic-demo (Shard 0, Leaf #0)",
        kind: "Mission claim",
        amountAda: 2,
        feeAda: 0,
      },
    ],
  },
  {
    address: PREPROD_DEPLOY.enterpriseEzeAddress,
    label: "Preprod Contributor Address #2 (Enterprise)",
    roles: ["Hunter"],
    totalEarnedAda: 2,
    reportsAccepted: 0,
    missionClaims: 1,
    x402CallsPaid: 0,
    payouts: [
      {
        txHash: LIVE_MISSIONS["asteroid-demo"].claim2TxHash!,
        programId: "asteroid-demo",
        programTitle: "asteroid-demo (Shard 0, Leaf #1)",
        kind: "Mission claim",
        amountAda: 2,
        feeAda: 0,
      },
    ],
  },
  {
    address: PREPROD_DEPLOY.x402AgentAddress,
    label: "Autonomous Agent Wallet (x402 Throwaway)",
    roles: ["Hunter", "Agent x402"],
    totalEarnedAda: 0,
    reportsAccepted: 0,
    missionClaims: 0,
    x402CallsPaid: 6,
    payouts: [
      {
        txHash: LIVE_MISSIONS["crypto-break"].x402.dataTxHash,
        programId: "crypto-break",
        programTitle: "crypto-break (GET /data)",
        kind: "x402 gateway call",
        amountAda: -1,
        feeAda: 0,
      },
      {
        txHash: LIVE_MISSIONS["crypto-break"].x402.verifyTxHash,
        programId: "crypto-break",
        programTitle: "crypto-break (POST /verify)",
        kind: "x402 gateway call",
        amountAda: -1,
        feeAda: 0,
      },
      {
        txHash: LIVE_MISSIONS["asteroid-demo"].x402.dataTxHash,
        programId: "asteroid-demo",
        programTitle: "asteroid-demo (GET /data)",
        kind: "x402 gateway call",
        amountAda: -1,
        feeAda: 0,
      },
      {
        txHash: LIVE_MISSIONS["asteroid-demo"].x402.verifyTxHash,
        programId: "asteroid-demo",
        programTitle: "asteroid-demo (POST /verify)",
        kind: "x402 gateway call",
        amountAda: -1,
        feeAda: 0,
      },
      {
        txHash: LIVE_MISSIONS["antibiotic-demo"].x402.dataTxHash,
        programId: "antibiotic-demo",
        programTitle: "antibiotic-demo (GET /data)",
        kind: "x402 gateway call",
        amountAda: -1,
        feeAda: 0,
      },
      {
        txHash: LIVE_MISSIONS["antibiotic-demo"].x402.verifyTxHash,
        programId: "antibiotic-demo",
        programTitle: "antibiotic-demo (POST /verify)",
        kind: "x402 gateway call",
        amountAda: -1,
        feeAda: 0,
      },
    ],
  },
];

export const APP_SNAPSHOT: AppChainState = {
  source: "snapshot",
  syncedAt: "deployment-preprod.json (snapshot)",
  breakerAlive: false,
  emergencyPauseActive: false,
  emergencyPausedAt: 0,
  emergencyPauseUntil: 0,
  canary: {
    alive: true,
    policyId: PREPROD_QUANTUM_CANARY_POLICY,
    txHash: PREPROD_QUANTUM_CANARY_TX,
    address: null,
    checkedVia: "koios",
  },
  programs: buildBasePrograms(),
  onChainReports: ON_CHAIN_REPORTS_SNAPSHOT,
  hunters: HUNTERS_SNAPSHOT,
};

interface KoiosUtxoRaw {
  address: string;
  tx_hash: string;
  tx_index: number;
  value: string;
  inline_datum?: {
    bytes?: string | null;
    value?: {
      constructor?: number;
      fields?: Array<{ int?: number; bytes?: string; fields?: Array<{ int?: number }> }>;
    } | null;
  } | null;
  asset_list?: Array<{ policy_id: string; asset_name: string; quantity: string }>;
}

function countBitsFromHex(hex: string): number {
  let n = 0;
  for (let i = 0; i < hex.length; i += 2) {
    let b = Number.parseInt(hex.slice(i, i + 2), 16);
    while (b > 0) {
      n += b & 1;
      b >>= 1;
    }
  }
  return n;
}

export async function fetchAppChainState(signal?: AbortSignal): Promise<AppChainState> {
  try {
    const addresses = [
      PREPROD_DEPLOY.firstLight.address,
      PREPROD_DEPLOY.breaker.address,
      PREPROD_DEPLOY.emergencySettings.address,
      LIVE_MISSIONS["crypto-break"].address,
      LIVE_MISSIONS["asteroid-demo"].address,
      LIVE_MISSIONS["antibiotic-demo"].address,
    ];

    const [utxoRes, canary] = await Promise.all([
      fetch(`${KOIOS_BASE}/address_utxos`, {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ _addresses: addresses, _extended: true }),
        signal,
      }),
      fetchQuantumCanaryStatus(defaultChainConfig()).catch(() => APP_SNAPSHOT.canary),
    ]);

    if (!utxoRes.ok) {
      throw new Error(`Koios HTTP ${utxoRes.status}`);
    }

    const utxos = (await utxoRes.json()) as KoiosUtxoRaw[];

    // 1. Breaker ALIVE check
    const aliveUtxo = utxos.find(
      (u) =>
        u.address === PREPROD_DEPLOY.breaker.address &&
        u.asset_list?.some((a) => `${a.policy_id}${a.asset_name}`.toLowerCase() === PREPROD_DEPLOY.breaker.aliveUnit),
    );
    const breakerAlive = Boolean(aliveUtxo);

    // 2. Emergency settings pause window
    let pausedAt = 0;
    let pauseUntil = 0;
    const emergencyUtxo = utxos.find(
      (u) =>
        u.address === PREPROD_DEPLOY.emergencySettings.address &&
        u.asset_list?.some((a) => a.policy_id.toLowerCase() === PREPROD_DEPLOY.emergencySettings.policyId),
    );
    const emFields = emergencyUtxo?.inline_datum?.value?.fields;
    if (emFields && emFields.length >= 3) {
      // Field 2 of SettingsDatum is payload; emergency window carries [pausedAt, pauseUntil] or empty
      const payload = emFields[2]?.fields;
      if (payload && payload.length >= 2) {
        pausedAt = Number(payload[0]?.int ?? 0);
        pauseUntil = Number(payload[1]?.int ?? 0);
      }
    }
    const now = Date.now();
    const emergencyPauseActive =
      pauseUntil > pausedAt && pauseUntil - pausedAt <= 3_600_000 && now >= pausedAt && now < pauseUntil;

    // 3. Live Rover vault UTxO
    const roverUnit =
      `${PREPROD_DEPLOY.firstLight.policyId}50${PREPROD_DEPLOY.roverProgram.programId}`.toLowerCase();
    const roverUtxo = utxos.find(
      (u) =>
        u.address === PREPROD_DEPLOY.firstLight.address &&
        u.asset_list?.some((a) => `${a.policy_id}${a.asset_name}`.toLowerCase() === roverUnit),
    );
    const roverVaultAda = roverUtxo ? Number(BigInt(roverUtxo.value)) / 1_000_000 : 97.5;

    // 4. Live Mission shards
    const missionVaults: Partial<Record<LiveMissionId, { remainingAda: number; claimedCount: number }>> = {};
    for (const id of ["crypto-break", "asteroid-demo", "antibiotic-demo"] as LiveMissionId[]) {
      const m = LIVE_MISSIONS[id];
      const shardUtxos = utxos.filter(
        (u) =>
          u.address === m.address &&
          u.asset_list?.some((a) => a.policy_id.toLowerCase() === m.policyId),
      );
      if (shardUtxos.length > 0) {
        let totalLov = 0n;
        let claims = 0;
        for (const su of shardUtxos) {
          totalLov += BigInt(su.value);
          const claimedHex = su.inline_datum?.value?.fields?.[4]?.bytes;
          if (claimedHex) claims += countBitsFromHex(claimedHex);
        }
        missionVaults[id] = {
          remainingAda: Number(totalLov) / 1_000_000,
          claimedCount: claims,
        };
      }
    }

    return {
      source: "koios-preprod",
      syncedAt: new Date().toISOString().replace("T", " ").slice(0, 19) + " UTC",
      breakerAlive,
      emergencyPauseActive,
      emergencyPausedAt: pausedAt,
      emergencyPauseUntil: pauseUntil,
      canary,
      programs: buildBasePrograms({
        roverVaultAda,
        breakerAlive,
        emergencyPauseActive,
        missionVaults,
      }),
      onChainReports: ON_CHAIN_REPORTS_SNAPSHOT,
      hunters: HUNTERS_SNAPSHOT,
    };
  } catch (err) {
    return {
      ...APP_SNAPSHOT,
      note: `Koios offline (${err instanceof Error ? err.message : "network error"}); showing verified Preprod snapshot.`,
    };
  }
}
