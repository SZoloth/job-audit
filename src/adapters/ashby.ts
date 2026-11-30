import { findAiPledge } from "../domain/ai-pledge.js";
import type { AtsAdapter, CompanyTarget, NormalizedJob, SalaryRange } from "../domain/types.js";
import { computeSpreadPct, daysBetween, isUsLocation, parseUsdSalaryRange } from "./salary.js";

interface AshbyCompComponent {
  compensationType?: string;
  currencyCode?: string;
  minValue?: number | null;
  maxValue?: number | null;
}

interface AshbyJob {
  id?: string;
  title?: string;
  location?: string;
  isRemote?: boolean;
  isListed?: boolean;
  publishedAt?: string | null;
  jobUrl?: string;
  descriptionPlain?: string;
  descriptionHtml?: string;
  address?: { postalAddress?: { addressCountry?: string | null } };
  compensation?: {
    compensationTierSummary?: string | null;
    scrapeableCompensationSalarySummary?: string | null;
    summaryComponents?: AshbyCompComponent[];
  } | null;
}

interface AshbyResponse {
  jobs?: AshbyJob[];
}

function extractAshbySalary(job: AshbyJob): SalaryRange | null {
  const comps = job.compensation?.summaryComponents ?? [];
  for (const c of comps) {
    if (
      c.currencyCode === "USD" &&
      typeof c.minValue === "number" &&
      typeof c.maxValue === "number" &&
      c.minValue >= 40_000 &&
      c.maxValue >= c.minValue &&
      c.maxValue <= 1_500_000
    ) {
      return {
        min: Math.round(c.minValue),
        max: Math.round(c.maxValue),
        currency: "USD",
        source: "structured",
        spreadPct: computeSpreadPct(c.minValue, c.maxValue),
      };
    }
  }
  const summaryText =
    job.compensation?.scrapeableCompensationSalarySummary ??
    job.compensation?.compensationTierSummary ??
    "";
  return parseUsdSalaryRange(summaryText) ?? parseUsdSalaryRange(job.descriptionPlain ?? "");
}

export const ashbyAdapter: AtsAdapter = {
  provider: "ashby",
  buildUrl(slug: string): string {
    return `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}?includeCompensation=true`;
  },
  normalize(raw: unknown, target: CompanyTarget, nowMs: number): readonly NormalizedJob[] {
    const data = raw as AshbyResponse | null;
    const list = Array.isArray(data?.jobs) ? data.jobs : [];
    return list.map((j): NormalizedJob => {
      const location = j.location ?? "";
      const country = j.address?.postalAddress?.addressCountry ?? null;
      const publishedAt = j.publishedAt ?? null;
      const aiPledgeText = findAiPledge("ashby", j);
      return {
        id: String(j.id ?? ""),
        requisitionId: null,
        title: (j.title ?? "Untitled role").trim(),
        company: target.name,
        provider: "ashby",
        slug: target.slug,
        url: j.jobUrl ?? target.boardUrl,
        location,
        isUs: isUsLocation(location, country),
        isRemote: Boolean(j.isRemote) || /\bremote\b/i.test(location),
        firstPublishedAt: publishedAt,
        updatedAt: null,
        ageDays: daysBetween(publishedAt, nowMs),
        repostDeltaDays: null,
        salary: extractAshbySalary(j),
        isListed: j.isListed !== false,
        aiScreeningMentioned: Boolean(aiPledgeText),
        ...(aiPledgeText ? { aiPledgeText } : {}),
      };
    });
  },
};
