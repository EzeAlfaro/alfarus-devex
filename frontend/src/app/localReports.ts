import type { AppRole } from "./cip30";

export type LocalReportStatus = "Sealed" | "Revealed" | "In review" | "Accepted" | "Rejected" | "Expired";

export interface LocalReportEntry {
  id: string;
  programId: string;
  programTitle: string;
  title: string;
  reportText: string;
  saltHex: string;
  reportDigestHex: string;
  commitmentHex: string;
  status: LocalReportStatus;
  createdAtMs: number;
  revealDeadlineMs: number;
  responseDeadlineMs: number;
  revealedAtMs?: number;
  decisionTierLabel?: string;
  decisionShareBps?: number;
  cliCommitCmd: string;
  submittedByRole: AppRole;
}

const STORAGE_KEY = "first_light_app_reports_v1";

export function loadLocalReports(): LocalReportEntry[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as LocalReportEntry[];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function saveLocalReports(entries: LocalReportEntry[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(entries));
  } catch {
    // Ignore storage quota errors in private browsing.
  }
}

export function addLocalReport(entry: LocalReportEntry): LocalReportEntry[] {
  const next = [entry, ...loadLocalReports()];
  saveLocalReports(next);
  return next;
}

export function updateLocalReport(
  id: string,
  patch: Partial<LocalReportEntry>,
): LocalReportEntry[] {
  const next = loadLocalReports().map((r) => (r.id === id ? { ...r, ...patch } : r));
  saveLocalReports(next);
  return next;
}
