// The missions this gateway serves, in the order they are shown: security
// first (First Light's core), then science and medicine.

import * as asteroid from "./verifier.js";
import * as antibiotic from "./antibiotic.js";
import * as crypto from "./crypto.js";

export interface MissionLogic {
  /** What the paid data endpoint returns. */
  dataset(): unknown;
  /** The verifier: one contribution in, a verdict out. */
  verify(claim: never): { valid: boolean; reason: string; report?: string };
  /** What a demo agent does with the data: find candidate contributions. */
  search(data: never): unknown[];
}

export const missions: Record<string, MissionLogic> = {
  "crypto-break": crypto as unknown as MissionLogic,
  "asteroid-demo": asteroid as unknown as MissionLogic,
  "antibiotic-demo": antibiotic as unknown as MissionLogic,
};
