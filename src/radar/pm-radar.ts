export interface SlimReceiptJob {
  readonly id: string;
  readonly req: string | null;
  readonly title: string;
  readonly url: string;
  readonly location: string;
  readonly isUs: boolean;
  readonly firstPublishedAt: string | null;
  readonly updatedAt: string | null;
  readonly ageDays: number | null;
  readonly repostDeltaDays: number | null;
  readonly salary: {
    readonly min: number;
    readonly max: number;
    readonly currency: "USD";
    readonly spreadPct: number;
  } | null;
}

export interface SlimReceiptFile {
  readonly provider: string;
  readonly slug: string;
  readonly jobs: readonly SlimReceiptJob[];
}

export interface RadarHit {
  readonly company: string;
  readonly slug: string;
  readonly provider: string;
  readonly title: string;
  readonly location: string;
  readonly ageDays: number;
  readonly firstPublishedAt: string;
  readonly salaryMin: number | null;
  readonly salaryMax: number | null;
  readonly spreadPct: number | null;
  readonly url: string;
}

const PM_INCLUDE =
  /\b(product manager|product management|group pm|principal pm|staff pm|senior pm|head of product|director of product|vp of product|product lead|ai product)\b/i;
const PM_EXCLUDE =
  /\b(product marketing|product design|product designer|product ops|product operations|product analyst|product counsel|product specialist|product support|intern|internship)\b/i;

export function findFreshPmRoles(
  receipts: readonly { company: string; data: SlimReceiptFile }[],
  maxAgeDays = 14
): readonly RadarHit[] {
  const hits: RadarHit[] = [];
  for (const { company, data } of receipts) {
    for (const j of data.jobs) {
      if (!j.isUs) continue;
      if (j.ageDays === null || j.ageDays > maxAgeDays) continue;
      if (j.repostDeltaDays !== null && j.repostDeltaDays >= 60) continue;
      if (!PM_INCLUDE.test(j.title) || PM_EXCLUDE.test(j.title)) continue;

      hits.push({
        company,
        slug: data.slug,
        provider: data.provider,
        title: j.title,
        location: j.location,
        ageDays: j.ageDays,
        firstPublishedAt: j.firstPublishedAt?.slice(0, 10) ?? "",
        salaryMin: j.salary?.min ?? null,
        salaryMax: j.salary?.max ?? null,
        spreadPct: j.salary?.spreadPct ?? null,
        url: j.url,
      });
    }
  }
  return hits.sort((a, b) => a.ageDays - b.ageDays || (b.salaryMax ?? 0) - (a.salaryMax ?? 0));
}
