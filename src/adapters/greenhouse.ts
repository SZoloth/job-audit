import { findAiPledge } from "../domain/ai-pledge.js";
import type { AtsAdapter, CompanyTarget, NormalizedJob } from "../domain/types.js";
import { daysBetween, isUsLocation, parseUsdSalaryRange } from "./salary.js";

interface GhJob {
  id?: number | string;
  requisition_id?: string | null;
  title?: string;
  absolute_url?: string;
  location?: { name?: string };
  first_published?: string | null;
  updated_at?: string | null;
  content?: string | null;
  ai_disclaimer?: string | null;
}

interface GhResponse {
  jobs?: GhJob[];
}

export const greenhouseAdapter: AtsAdapter = {
  provider: "greenhouse",
  buildUrl(slug: string): string {
    return `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs?content=true`;
  },
  normalize(raw: unknown, target: CompanyTarget, nowMs: number): readonly NormalizedJob[] {
    const data = raw as GhResponse | null;
    const list = Array.isArray(data?.jobs) ? data.jobs : [];
    return list.map((j): NormalizedJob => {
      const location = j.location?.name ?? "";
      const firstPublishedAt = j.first_published ?? null;
      const updatedAt = j.updated_at ?? null;
      const aiPledgeText = findAiPledge("greenhouse", j);
      const updatedMs = updatedAt ? Date.parse(updatedAt) : Number.NaN;
      const repostDeltaDays =
        firstPublishedAt && !Number.isNaN(updatedMs)
          ? daysBetween(firstPublishedAt, updatedMs)
          : null;

      return {
        id: String(j.id ?? ""),
        requisitionId: j.requisition_id ?? null,
        title: (j.title ?? "Untitled role").trim(),
        company: target.name,
        provider: "greenhouse",
        slug: target.slug,
        url: j.absolute_url ?? target.boardUrl,
        location,
        isUs: isUsLocation(location),
        isRemote: /\bremote\b/i.test(location),
        firstPublishedAt,
        updatedAt,
        ageDays: daysBetween(firstPublishedAt ?? updatedAt, nowMs),
        repostDeltaDays,
        salary: parseUsdSalaryRange(j.content ?? ""),
        isListed: true,
        aiScreeningMentioned: Boolean(j.ai_disclaimer?.trim() || aiPledgeText),
        ...(aiPledgeText ? { aiPledgeText } : {}),
      };
    });
  },
};
