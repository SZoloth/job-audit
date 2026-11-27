import type { SalaryRange } from "../domain/types.js";

const US_PATTERN =
  /\b(united states|u\.s\.a?\.?|usa|remote\s*-\s*us|san francisco|new york|nyc|seattle|austin|boston|chicago|denver|los angeles|palo alto|mountain view|menlo park|washington,?\s*dc|atlanta|miami|dallas|remote\s*\(us\)|,\s*(al|ak|az|ar|ca|co|ct|de|fl|ga|hi|id|il|in|ia|ks|ky|la|me|md|ma|mi|mn|ms|mo|mt|ne|nv|nh|nj|nm|ny|nc|nd|oh|ok|or|pa|ri|sc|sd|tn|tx|ut|vt|va|wa|wv|wi|wy))\b/i;

export function isUsLocation(location: string, country?: string | null): boolean {
  if (country && /^(us|usa|united states)$/i.test(country.trim())) return true;
  if (!location) return false;
  if (/\b(canada|uk|united kingdom|london|europe|germany|berlin|france|paris|dublin|ireland|india|singapore|tokyo|japan|australia|sydney|brazil|mexico|poland|spain|netherlands|amsterdam)\b/i.test(location) && !/\b(united states|usa|us|san francisco|new york|seattle)\b/i.test(location)) {
    return false;
  }
  return US_PATTERN.test(location);
}

export function daysBetween(olderIso: string | null, newerMs: number): number | null {
  if (!olderIso) return null;
  const olderMs = Date.parse(olderIso);
  if (Number.isNaN(olderMs)) return null;
  const diff = Math.floor((newerMs - olderMs) / 86_400_000);
  return diff >= 0 ? diff : 0;
}

export function computeSpreadPct(min: number, max: number): number {
  if (min <= 0 || max < min) return 0;
  return Math.round(((max - min) / min) * 100);
}

const SALARY_RE =
  /\$\s*([1-9]\d{1,2}(?:,\d{3})+|\d{3}k)\s*(?:USD)?\s*(?:-|–|—|to)\s*\$?\s*([1-9]\d{1,2}(?:,\d{3})+|\d{3}k)(?:\s*(?:USD|per year|\/yr|annually))?/gi;

function parseNum(token: string): number {
  const clean = token.toLowerCase().replace(/,/g, "").trim();
  if (clean.endsWith("k")) {
    return Math.round(Number.parseFloat(clean.slice(0, -1)) * 1000);
  }
  return Number.parseInt(clean, 10);
}

export function parseUsdSalaryRange(text: string): SalaryRange | null {
  if (!text) return null;
  const decoded = text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&nbsp;/g, " ")
    .replace(/&(mdash|ndash|#8212|#8211|#x2014|#x2013);/gi, "-")
    .replace(/<[^>]+>/g, " ");

  let best: SalaryRange | null = null;
  SALARY_RE.lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = SALARY_RE.exec(decoded)) !== null) {
    const rawMin = match[1];
    const rawMax = match[2];
    if (!rawMin || !rawMax) continue;
    const min = parseNum(rawMin);
    const max = parseNum(rawMax);
    if (min < 40_000 || max > 1_500_000 || max < min) continue;
    if (max / min > 3.5) continue;
    best = {
      min,
      max,
      currency: "USD",
      source: "parsed-text",
      spreadPct: computeSpreadPct(min, max),
    };
    break;
  }
  return best;
}
