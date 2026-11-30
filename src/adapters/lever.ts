import { findAiPledge } from "../domain/ai-pledge.js";
import type { AtsAdapter, CompanyTarget, NormalizedJob, SalaryRange } from "../domain/types.js";
import { computeSpreadPct, daysBetween, isUsLocation, parseUsdSalaryRange } from "./salary.js";

interface LeverJob {
  id?: string;
  text?: string;
  createdAt?: number;
  hostedUrl?: string;
  country?: string | null;
  workplaceType?: string;
  categories?: { location?: string };
  salaryRange?: {
    min?: number;
    max?: number;
    currency?: string;
    interval?: string;
  } | null;
  descriptionPlain?: string;
  description?: string;
  additionalPlain?: string;
  additional?: string;
  lists?: { text?: string; content?: string }[];
}

function extractLeverSalary(j: LeverJob): SalaryRange | null {
  const sr = j.salaryRange;
  if (
    sr &&
    sr.currency === "USD" &&
    typeof sr.min === "number" &&
    typeof sr.max === "number" &&
    sr.min >= 40_000 &&
    sr.max >= sr.min &&
    sr.max <= 1_500_000
  ) {
    return {
      min: Math.round(sr.min),
      max: Math.round(sr.max),
      currency: "USD",
      source: "structured",
      spreadPct: computeSpreadPct(sr.min, sr.max),
    };
  }
  return parseUsdSalaryRange(`${j.descriptionPlain ?? ""}\n${j.additionalPlain ?? ""}`);
}

export const leverAdapter: AtsAdapter = {
  provider: "lever",
  buildUrl(slug: string): string {
    return `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`;
  },
  normalize(raw: unknown, target: CompanyTarget, nowMs: number): readonly NormalizedJob[] {
    const list = Array.isArray(raw) ? (raw as LeverJob[]) : [];
    return list.map((j): NormalizedJob => {
      const location = j.categories?.location ?? "";
      const createdIso = typeof j.createdAt === "number" ? new Date(j.createdAt).toISOString() : null;
      const aiPledgeText = findAiPledge("lever", j);
      return {
        id: String(j.id ?? ""),
        requisitionId: null,
        title: (j.text ?? "Untitled role").trim(),
        company: target.name,
        provider: "lever",
        slug: target.slug,
        url: j.hostedUrl ?? target.boardUrl,
        location,
        isUs: isUsLocation(location, j.country ?? null),
        isRemote: j.workplaceType === "remote" || /\bremote\b/i.test(location),
        firstPublishedAt: createdIso,
        updatedAt: null,
        ageDays: daysBetween(createdIso, nowMs),
        repostDeltaDays: null,
        salary: extractLeverSalary(j),
        isListed: true,
        aiScreeningMentioned: Boolean(aiPledgeText),
        ...(aiPledgeText ? { aiPledgeText } : {}),
      };
    });
  },
};
