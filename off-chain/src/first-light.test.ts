import { deserializeAddress, serializeData } from "@meshsdk/core";
import { settingsDatumToData } from "@contracts-library/meshjs";
import { describe, expect, it } from "vitest";

import { hasBundledBlueprint } from "./contract.js";
import {
  decodeProgramDatum,
  decodeReportDatum,
  decodeRoverState,
  deriveBreakerScripts,
  deriveFirstLightScripts,
  deriveRoverScripts,
  encodeProgramDatum,
  encodeReportDatum,
  encodeRoverState,
  getFirstLightValidators,
  PREPROD_QUANTUM_CANARY_POLICY,
} from "./first-light.js";
import {
  computeProgramId,
  findBreakerCollision,
  programNftNameHex,
  reportTokenNameHex,
} from "./hunter.js";
import {
  decodeEconomicSettings,
  decodeEmergencySettings,
  ECONOMIC_APPLY_DELAY_MS,
  economicSettingsData,
  emergencySettingsData,
  isPauseWindowActive,
  settingsRefFor,
} from "./settings.js";

const bundled = hasBundledBlueprint();

describe("First Light off-chain ABI & blueprint", () => {
  it.runIf(bundled)("loads all First Light, Breaker, and Rover validators", () => {
    const v = getFirstLightValidators();
    expect(v.firstLightMint.length).toBeGreaterThan(0);
    expect(v.firstLightSpend.length).toBeGreaterThan(0);
    expect(v.breakerMint.length).toBeGreaterThan(0);
    expect(v.breakerSpend.length).toBeGreaterThan(0);
    expect(v.roverSpend.length).toBeGreaterThan(0);
  });

  it.runIf(bundled)(
    "derives script hashes, Preprod addresses with optional staking credential, and 6-param Rover",
    () => {
      const econRef = settingsRefFor(
        {
          seedUtxo: { txHash: "00".repeat(32), outputIndex: 0 },
          authKeyHash: "11".repeat(28),
          applyDelay: ECONOMIC_APPLY_DELAY_MS,
        },
        0,
      );
      const emRef = settingsRefFor(
        {
          seedUtxo: { txHash: "00".repeat(32), outputIndex: 1 },
          authKeyHash: "11".repeat(28),
          applyDelay: 0,
        },
        0,
      );

      const stakeCred = "aa".repeat(28);
      const fl = deriveFirstLightScripts(econRef, "preprod", undefined, {
        stakeCredentialHash: stakeCred,
      });
      const brSeed = { txHash: "00".repeat(32), outputIndex: 2 };
      const br = deriveBreakerScripts(brSeed, 2, "preprod");
      const rv = deriveRoverScripts(
        {
          version: 1,
          emergencySettings: emRef,
          breakerPolicyId: br.policyId,
          canaryPolicyId: PREPROD_QUANTUM_CANARY_POLICY,
        },
        "preprod",
      );

      expect(fl.policyId).toMatch(/^[0-9a-f]{56}$/);
      expect(fl.address.startsWith("addr_test1z")).toBe(true);
      expect(deserializeAddress(fl.address).stakeCredentialHash).toBe(stakeCred);
      expect(br.policyId).toMatch(/^[0-9a-f]{56}$/);
      expect(br.address.startsWith("addr_test")).toBe(true);
      expect(br.aliveUnit).toBe(br.policyId + "414c495645");
      expect(rv.scriptHash).toMatch(/^[0-9a-f]{56}$/);
      expect(rv.canaryPolicyId).toBe(PREPROD_QUANTUM_CANARY_POLICY);
      expect(rv.address.startsWith("addr_test")).toBe(true);
    },
  );

  it("derives program_id, P||id NFT name, and R||id report token name", () => {
    const id = computeProgramId({ txHash: "aa".repeat(32), outputIndex: 1 });
    expect(id).toMatch(/^[0-9a-f]{56}$/);
    expect(programNftNameHex(id)).toBe("50" + id);
    expect(reportTokenNameHex(id)).toBe("52" + id);
  });

  it("round-trips EmergencySettings ({paused_at, pause_until}) and pause window checks", () => {
    const window = { pausedAt: 1_700_000_000_000, pauseUntil: 1_700_000_900_000 };
    const cbor = serializeData(
      settingsDatumToData({
        current: emergencySettingsData(window),
        next: null,
        nextApply: null,
      }),
      "Mesh",
    );
    const decoded = decodeEmergencySettings(cbor);
    expect(decoded.state).toEqual({ window, pending: null });

    expect(isPauseWindowActive(window, 1_700_000_100_000)).toBe(true);
    expect(isPauseWindowActive(window, 1_700_000_900_000)).toBe(false);
    expect(isPauseWindowActive({ pausedAt: 0, pauseUntil: 0 }, 1_700_000_100_000)).toBe(false);
  });

  it("round-trips EconomicSettings ({fee_bps, treasury})", () => {
    const ref = settingsRefFor(
      {
        seedUtxo: { txHash: "00".repeat(32), outputIndex: 0 },
        authKeyHash: "11".repeat(28),
        applyDelay: ECONOMIC_APPLY_DELAY_MS,
      },
      0,
    );
    const econ = { feeBps: 250, treasuryAddress: ref.address };
    const cbor = serializeData(
      settingsDatumToData({
        current: economicSettingsData(econ),
        next: null,
        nextApply: null,
      }),
      "Mesh",
    );
    const decoded = decodeEconomicSettings(cbor, 0);
    expect(decoded.state).toEqual({ econ, pending: null });
  });

  it("round-trips ProgramD, ReportD, and RoverState datums", () => {
    const program = {
      sponsor: { kind: "key" as const, hash: "aa".repeat(28) },
      committee: { kind: "key" as const, hash: "bb".repeat(28) },
      minDepositLovelace: 2_000_000n,
      revealWindowMs: 3_600_000,
      responseWindowMs: 3_600_000,
      tiersLovelace: [5_000_000n, 10_000_000n],
      closingFromMs: null,
    };
    const progCbor = serializeData(encodeProgramDatum(program), "Mesh");
    expect(decodeProgramDatum(progCbor)).toEqual(program);

    const report = {
      programId: "cc".repeat(28),
      hunterVkh: "dd".repeat(28),
      commitment: "ee".repeat(32),
      severityClaim: 0,
      committedAtMs: 1_700_000_000_000,
      reveal: {
        reportDigest: "ff".repeat(32),
        revealedAtMs: 1_700_000_050_000,
      },
    };
    const repCbor = serializeData(encodeReportDatum(report), "Mesh");
    expect(decodeReportDatum(repCbor)).toEqual(report);

    const rover = { x: 2, y: -1, commanderVkh: "12".repeat(28) };
    const rvCbor = serializeData(encodeRoverState(rover), "Mesh");
    expect(decodeRoverState(rvCbor)).toEqual(rover);
  });

  it("finds a live blake2b_256 prefix collision for breaker(prefix_bytes = 2)", () => {
    const col = findBreakerCollision(2);
    expect(col.firstHex).not.toBe(col.secondHex);
    expect(col.digest1Hex.slice(0, 4)).toBe(col.digest2Hex.slice(0, 4));
    expect(col.digest1Hex.slice(0, 4)).toBe(col.prefixHex);
  });
});
