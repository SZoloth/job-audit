export type AtsProvider = "greenhouse" | "ashby" | "lever";

export interface CompanyTarget {
  readonly name: string;
  readonly slug: string;
  readonly provider: AtsProvider;
  readonly boardUrl: string;
}

export interface ReceiptRef {
  readonly provider: AtsProvider;
  readonly slug: string;
  readonly sourceUrl: string;
  readonly fetchedAt: string;
  readonly sha256: string;
  readonly byteLength: number;
  readonly relPath: string;
}

export interface SalaryRange {
  readonly min: number;
  readonly max: number;
  readonly currency: "USD";
  readonly source: "structured" | "parsed-text";
  readonly spreadPct: number;
}

export interface NormalizedJob {
  readonly id: string;
  readonly requisitionId: string | null;
  readonly title: string;
  readonly company: string;
  readonly provider: AtsProvider;
  readonly slug: string;
  readonly url: string;
  readonly location: string;
  readonly isUs: boolean;
  readonly isRemote: boolean;
  readonly firstPublishedAt: string | null;
  readonly updatedAt: string | null;
  readonly ageDays: number | null;
  readonly repostDeltaDays: number | null;
  readonly salary: SalaryRange | null;
  readonly isListed: boolean;
  readonly aiScreeningMentioned: boolean;
}

export type AuditFlagKind =
  | "zombie-role"
  | "reposted-req"
  | "missing-us-comp"
  | "wide-comp-band"
  | "unlisted-role";

export interface VerifiedFinding {
  readonly id: string;
  readonly kind: AuditFlagKind;
  readonly company: string;
  readonly slug: string;
  readonly headline: string;
  readonly detail: string;
  readonly jobUrl: string;
  readonly severity: number;
  readonly receipt: ReceiptRef;
}

export interface CompanyAudit {
  readonly name: string;
  readonly slug: string;
  readonly provider: AtsProvider;
  readonly boardUrl: string;
  readonly jobsCount: number;
  readonly usJobsCount: number;
  readonly stale90Count: number;
  readonly stale180Count: number;
  readonly oldestJobTitle: string | null;
  readonly oldestJobDays: number | null;
  readonly oldestJobUrl: string | null;
  readonly repostedCount: number;
  readonly usCompDisclosedCount: number;
  readonly usCompDisclosedPct: number | null;
  readonly medianBandSpreadPct: number | null;
  readonly maxBandSpreadPct: number | null;
  readonly widestBandExample: string | null;
  readonly unlistedCount: number;
  readonly tags: readonly string[];
  readonly findings: readonly VerifiedFinding[];
  readonly receipt: ReceiptRef;
}

export interface BakedDataset {
  readonly generatedAt: string;
  readonly companies: readonly CompanyAudit[];
  readonly traps: readonly VerifiedFinding[];
  readonly totalJobs: number;
  readonly skippedTargets: readonly { slug: string; provider: AtsProvider; reason: string }[];
}

export interface AtsAdapter {
  readonly provider: AtsProvider;
  buildUrl(slug: string): string;
  normalize(raw: unknown, target: CompanyTarget, nowMs: number): readonly NormalizedJob[];
}
