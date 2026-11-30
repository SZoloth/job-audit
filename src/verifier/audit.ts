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
  const stale90_364 = jobs.filter((j) => j.ageDays !== null && j.ageDays >= 90 && j.ageDays < 365);
  const evergreen365 = jobs.filter((j) => j.ageDays !== null && j.ageDays >= 365);
  const reposted = jobs.filter((j) => j.repostDeltaDays !== null && j.repostDeltaDays >= 60);
  const unlisted = jobs.filter((j) => !j.isListed);
  const aiPledgeCount = jobs.filter((j) => j.aiPledgeText).length;

  const oldest = jobs
    .filter((j): j is NormalizedJob & { ageDays: number } => j.ageDays !== null)
    .sort((a, b) => b.ageDays - a.ageDays)[0];

  const oldestStale = stale90_364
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

  const stalePct = jobs.length > 0 ? (stale90_364.length / jobs.length) * 100 : 0;
  const isCleanBoard =
    jobs.length >= 5 &&
    stalePct < 15 &&
    evergreen365.length <= 1 &&
    (usCompDisclosedPct === null || usCompDisclosedPct >= 85);

  const findings: VerifiedFinding[] = [];

  if (oldestStale) {
    findings.push({
      id: `${target.slug}-stale`,
      kind: "stale-role",
      company: target.name,
      slug: target.slug,
      headline: `${stale90_364.length} stale roles (90–364d); oldest ${oldestStale.ageDays}d`,
      detail: `${stale90_364.length} of ${jobs.length} roles on ${target.name}'s ${target.provider} board sit in the 90–364 day stale zone (excluding ${evergreen365.length} 1yr+ evergreen pipelines). Example: "${oldestStale.title}" published ${oldestStale.firstPublishedAt?.slice(0, 10) ?? "?"}.`,
      jobUrl: oldestStale.url,
      severity: stale90_364.length * 3 + oldestStale.ageDays,
      receipt,
    });
  }

  if (evergreen365.length > 0 && oldest && oldest.ageDays >= 365) {
    findings.push({
      id: `${target.slug}-evergreen`,
      kind: "evergreen-pipeline",
      company: target.name,
      slug: target.slug,
      headline: `${evergreen365.length} evergreen pipelines open 1yr+ (oldest ${oldest.ageDays}d)`,
      detail: `Likely continuous-hiring pipelines rather than urgent backfill: "${oldest.title}" has stayed live since ${oldest.firstPublishedAt?.slice(0, 10) ?? "?"}.`,
      jobUrl: oldest.url,
      severity: Math.min(600, oldest.ageDays / 2 + evergreen365.length * 4),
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
      severity: reposted.length * 4 + topRepost.repostDeltaDays,
      receipt,
    });
  }

  if (widestJob && widestJob.salary.spreadPct >= 60) {
    findings.push({
      id: `${target.slug}-wide-band`,
      kind: "wide-comp-band",
      company: target.name,
      slug: target.slug,
      headline: `${widestJob.salary.spreadPct}% salary spread on ${widestJob.title}`,
      detail: `Posted range is ${fmtUsd(widestJob.salary.min)}–${fmtUsd(widestJob.salary.max)} (${widestJob.salary.source}). Wide bands obscure actual leveling and budget.`,
      jobUrl: widestJob.url,
      severity: widestJob.salary.spreadPct * 3,
      receipt,
    });
  }

  if (usJobs.length >= 5 && usCompDisclosedPct !== null && usCompDisclosedPct < 70) {
    const missing = usJobs.length - usWithComp.length;
    findings.push({
      id: `${target.slug}-missing-comp`,
      kind: "missing-us-comp",
      company: target.name,
      slug: target.slug,
      headline: `${missing} of ${usJobs.length} US roles omit salary in ATS JSON`,
      detail: `Only ${usCompDisclosedPct}% of US roles on ${target.name}'s ${target.provider} JSON feed include a USD salary range.`,
      jobUrl: target.boardUrl,
      severity: (100 - usCompDisclosedPct) * 3 + Math.min(200, missing),
      receipt,
    });
  }

  const tags: string[] = [];
  if (stale90_364.length > 0) tags.push("stale");
  if (evergreen365.length > 0) tags.push("evergreen");
  if (reposted.length > 0) tags.push("reposted");
  if (maxBandSpreadPct !== null && maxBandSpreadPct >= 50) tags.push("wide-band");
  if (usCompDisclosedPct !== null && usCompDisclosedPct < 80) tags.push("no-comp");
  if (isCleanBoard) tags.push("clean");
  if (aiPledgeCount > 0) tags.push("ai-pledge");

  return {
    name: target.name,
    slug: target.slug,
    provider: target.provider,
    boardUrl: target.boardUrl,
    jobsCount: jobs.length,
    usJobsCount: usJobs.length,
    stale90_364Count: stale90_364.length,
    evergreen365Count: evergreen365.length,
    oldestStaleTitle: oldestStale?.title ?? null,
    oldestStaleDays: oldestStale?.ageDays ?? null,
    oldestStaleUrl: oldestStale?.url ?? null,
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
    aiPledgeCount,
    isCleanBoard,
    tags,
    findings,
    receipt,
  };
}

export function selectTopTraps(companies: readonly CompanyAudit[], limit = 18): readonly VerifiedFinding[] {
  const all = companies.flatMap((c) => c.findings);
  return [...all].sort((a, b) => b.severity - a.severity).slice(0, limit);
}
