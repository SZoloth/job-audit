import type {
  CompanyAudit,
  CompanyTarget,
  NormalizedJob,
  ReceiptRef,
  VerifiedFinding,
} from "../domain/types.js";

function median(nums: readonly number[]): number | null {
  if (nums.length === 0) return null;
  const sorted = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[mid] ?? null;
  const a = sorted[mid - 1];
  const b = sorted[mid];
  return a !== undefined && b !== undefined ? Math.round((a + b) / 2) : null;
}

function fmtUsd(n: number): string {
  return `$${Math.round(n / 1000)}k`;
}

export function assertValidReceipt(receipt: ReceiptRef, context: string): void {
  if (!receipt || !/^[a-f0-9]{64}$/i.test(receipt.sha256) || !receipt.relPath.trim()) {
    throw new Error(`Invalid or missing receipt for ${context}`);
  }
}

export function auditCompany(
  target: CompanyTarget,
  jobs: readonly NormalizedJob[],
  receipt: ReceiptRef
): CompanyAudit {
  assertValidReceipt(receipt, `${target.provider}:${target.slug}`);

  const usJobs = jobs.filter((j) => j.isUs);
  const stale90 = jobs.filter((j) => j.ageDays !== null && j.ageDays >= 90);
  const stale180 = jobs.filter((j) => j.ageDays !== null && j.ageDays >= 180);
  const reposted = jobs.filter((j) => j.repostDeltaDays !== null && j.repostDeltaDays >= 60);
  const unlisted = jobs.filter((j) => !j.isListed);

  const oldest = jobs
    .filter((j): j is NormalizedJob & { ageDays: number } => j.ageDays !== null)
    .sort((a, b) => b.ageDays - a.ageDays)[0];

  const usWithComp = usJobs.filter((j) => j.salary !== null);
  const usCompDisclosedPct =
    usJobs.length > 0 ? Math.round((usWithComp.length / usJobs.length) * 100) : null;

  const spreads = jobs
    .map((j) => j.salary?.spreadPct)
    .filter((s): s is number => typeof s === "number" && s > 0);
  const medianBandSpreadPct = median(spreads);

  const widestJob = jobs
    .filter((j): j is NormalizedJob & { salary: NonNullable<NormalizedJob["salary"]> } => j.salary !== null)
    .sort((a, b) => b.salary.spreadPct - a.salary.spreadPct)[0];

  const maxBandSpreadPct = widestJob ? widestJob.salary.spreadPct : null;
  const widestBandExample = widestJob
    ? `${widestJob.title} (${fmtUsd(widestJob.salary.min)}–${fmtUsd(widestJob.salary.max)}, ${widestJob.salary.spreadPct}% spread)`
    : null;

  const findings: VerifiedFinding[] = [];

  if (oldest && oldest.ageDays >= 90) {
    findings.push({
      id: `${target.slug}-zombie`,
      kind: "zombie-role",
      company: target.name,
      slug: target.slug,
      headline: `${oldest.title} open ${oldest.ageDays} days`,
      detail: `${stale90.length} of ${jobs.length} roles on ${target.name}'s ${target.provider} board have been open 90+ days (${stale180.length} open 180+ days). Oldest live req: "${oldest.title}" published ${oldest.firstPublishedAt?.slice(0, 10) ?? "unknown"}.`,
      jobUrl: oldest.url,
      severity: oldest.ageDays,
      receipt,
    });
  }

  const topRepost = [...reposted].sort(
    (a, b) => (b.repostDeltaDays ?? 0) - (a.repostDeltaDays ?? 0)
  )[0];
  if (topRepost && topRepost.repostDeltaDays !== null) {
    findings.push({
      id: `${target.slug}-repost`,
      kind: "reposted-req",
      company: target.name,
      slug: target.slug,
      headline: `${reposted.length} roles refreshed 60+ days after first publish`,
      detail: `Example: "${topRepost.title}" first published ${topRepost.firstPublishedAt?.slice(0, 10) ?? "?"}, updated ${topRepost.updatedAt?.slice(0, 10) ?? "?"} (${topRepost.repostDeltaDays}-day refresh delta).`,
      jobUrl: topRepost.url,
      severity: topRepost.repostDeltaDays + reposted.length * 2,
      receipt,
    });
  }

  if (widestJob && widestJob.salary.spreadPct >= 50) {
    findings.push({
      id: `${target.slug}-wide-band`,
      kind: "wide-comp-band",
      company: target.name,
      slug: target.slug,
      headline: `${widestJob.salary.spreadPct}% salary spread on ${widestJob.title}`,
      detail: `Posted range is ${fmtUsd(widestJob.salary.min)}–${fmtUsd(widestJob.salary.max)} (${widestJob.salary.source}). Wide bands obscure actual leveling and budget.`,
      jobUrl: widestJob.url,
      severity: widestJob.salary.spreadPct * 2,
      receipt,
    });
  }

  if (usJobs.length >= 2 && usCompDisclosedPct !== null && usCompDisclosedPct < 80) {
    const missing = usJobs.length - usWithComp.length;
    findings.push({
      id: `${target.slug}-missing-comp`,
      kind: "missing-us-comp",
      company: target.name,
      slug: target.slug,
      headline: `${missing} of ${usJobs.length} US roles omit salary range`,
      detail: `Only ${usCompDisclosedPct}% of US roles on ${target.name}'s ${target.provider} JSON feed disclose a USD salary band.`,
      jobUrl: target.boardUrl,
      severity: (100 - usCompDisclosedPct) * 2,
      receipt,
    });
  }

  const tags: string[] = [];
  if (stale90.length > 0) tags.push("zombie");
  if (reposted.length > 0) tags.push("reposted");
  if (maxBandSpreadPct !== null && maxBandSpreadPct >= 50) tags.push("wide-band");
  if (usCompDisclosedPct !== null && usCompDisclosedPct < 80) tags.push("no-comp");

  return {
    name: target.name,
    slug: target.slug,
    provider: target.provider,
    boardUrl: target.boardUrl,
    jobsCount: jobs.length,
    usJobsCount: usJobs.length,
    stale90Count: stale90.length,
    stale180Count: stale180.length,
    oldestJobTitle: oldest?.title ?? null,
    oldestJobDays: oldest?.ageDays ?? null,
    oldestJobUrl: oldest?.url ?? null,
    repostedCount: reposted.length,
    usCompDisclosedCount: usWithComp.length,
    usCompDisclosedPct,
    medianBandSpreadPct,
    maxBandSpreadPct,
    widestBandExample,
    unlistedCount: unlisted.length,
    tags,
    findings,
    receipt,
  };
}

export function selectTopTraps(companies: readonly CompanyAudit[], limit = 14): readonly VerifiedFinding[] {
  const all = companies.flatMap((c) => c.findings);
  return [...all].sort((a, b) => b.severity - a.severity).slice(0, limit);
}
