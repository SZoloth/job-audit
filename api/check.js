// Vercel Serverless Function: GET /api/check?url=<greenhouse|ashby|lever job URL>
// Zero external dependencies; reads public ATS JSON directly.

import { findAiPledge } from "../src/domain/ai-pledge.js";

const ALLOWED_GH_HOSTS = new Set([
  "boards.greenhouse.io",
  "job-boards.greenhouse.io",
  "boards.eu.greenhouse.io",
  "job-boards.eu.greenhouse.io",
]);
const SAFE_TOKEN = /^[a-z0-9_-]{1,100}$/i;
const SAFE_SLUG = /^(?=.{1,100}$)[a-z0-9_-]+(?:\.[a-z0-9_-]+)*$/i;

export function parseJobUrl(raw) {
  let u;
  try {
    u = new URL(String(raw || "").trim());
  } catch {
    return null;
  }
  if (u.protocol !== "https:" && u.protocol !== "http:") return null;
  const host = u.hostname.toLowerCase();
  const parts = u.pathname.split("/").filter(Boolean);

  if (ALLOWED_GH_HOSTS.has(host)) {
    const jobsIdx = parts.indexOf("jobs");
    const slug = jobsIdx >= 1 ? parts[jobsIdx - 1] : null;
    const jobId = jobsIdx >= 1 ? parts[jobsIdx + 1] : null;
    if (slug && jobId && SAFE_SLUG.test(slug) && SAFE_TOKEN.test(jobId)) {
      return { provider: "greenhouse", slug, jobId };
    }
  }
  if (host === "jobs.ashbyhq.com" && parts.length >= 2) {
    const [slug, jobId] = parts;
    if (SAFE_SLUG.test(slug) && SAFE_TOKEN.test(jobId)) {
      return { provider: "ashby", slug, jobId };
    }
  }
  if (host === "jobs.lever.co" && parts.length >= 2) {
    const [slug, jobId] = parts;
    if (SAFE_SLUG.test(slug) && SAFE_TOKEN.test(jobId)) {
      return { provider: "lever", slug, jobId };
    }
  }
  return null;
}

function escHtml(s) {
  return String(s || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function daysBetween(olderIso, nowMs) {
  if (!olderIso) return null;
  const ms = Date.parse(olderIso);
  if (Number.isNaN(ms)) return null;
  return Math.max(0, Math.floor((nowMs - ms) / 86400000));
}

function parseSalary(text) {
  if (!text) return null;
  const dec = text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&(mdash|ndash|#8212|#8211);/gi, "-")
    .replace(/<[^<>]+>/g, " ");
  const m = /\$\s*([1-9]\d{1,2}(?:,\d{3})+|\d{3}k)\s*(?:USD)?\s*(?:-|–|—|to)\s*\$?\s*([1-9]\d{1,2}(?:,\d{3})+|\d{3}k)/i.exec(dec);
  if (!m) return null;
  const toNum = (t) =>
    t.toLowerCase().endsWith("k")
      ? Math.round(parseFloat(t) * 1000)
      : parseInt(t.replace(/,/g, ""), 10);
  const min = toNum(m[1]);
  const max = toNum(m[2]);
  if (min < 40000 || max > 1500000 || max < min) return null;
  const spread = Math.round(((max - min) / min) * 100);
  return { min, max, spread };
}

export default async function handler(req, res) {
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "s-maxage=300, stale-while-revalidate=600");

  const rawUrl = req.query?.url;
  const parsed = parseJobUrl(rawUrl);
  if (!parsed) {
    res.status(400).json({
      ok: false,
      error: "Paste a direct Greenhouse (job-boards.greenhouse.io/.../jobs/...), Ashby (jobs.ashbyhq.com/...), or Lever (jobs.lever.co/...) job URL.",
    });
    return;
  }

  const { provider, slug, jobId } = parsed;
  const sourceUrl =
    provider === "greenhouse"
      ? `https://boards-api.greenhouse.io/v1/boards/${encodeURIComponent(slug)}/jobs?content=true`
      : provider === "ashby"
        ? `https://api.ashbyhq.com/posting-api/job-board/${encodeURIComponent(slug)}?includeCompensation=true`
        : `https://api.lever.co/v0/postings/${encodeURIComponent(slug)}?mode=json`;

  try {
    const r = await fetch(sourceUrl, {
      signal: AbortSignal.timeout(8000),
      headers: { "User-Agent": "job-audit-grader/0.2", Accept: "application/json" },
    });
    if (!r.ok) {
      res.status(502).json({ ok: false, error: `ATS returned HTTP ${r.status} for ${provider}/${slug}.` });
      return;
    }
    const data = await r.json();
    const jobs = Array.isArray(data) ? data : data.jobs || [];
    const nowMs = Date.now();

    let match = null;
    let staleCount = 0;
    let evgCount = 0;

    for (const j of jobs) {
      const id = String(j.id || "");
      const pubIso =
        provider === "greenhouse"
          ? j.first_published || j.updated_at
          : provider === "ashby"
            ? j.publishedAt
            : typeof j.createdAt === "number"
              ? new Date(j.createdAt).toISOString()
              : null;
      const age = daysBetween(pubIso, nowMs);
      if (age !== null && age >= 90 && age < 365) staleCount++;
      if (age !== null && age >= 365) evgCount++;
      if (id === jobId) match = { raw: j, pubIso, age };
    }

    if (!match) {
      res.status(404).json({
        ok: false,
        error: `Job ID "${jobId}" was not found on ${provider}/${slug}'s live board (${jobs.length} active roles). It may already be closed.`,
      });
      return;
    }

    const { raw, pubIso, age } = match;
    const aiPledgeText = findAiPledge(provider, raw) ?? null;
    const title = raw.title || raw.text || "Untitled role";
    const updIso = provider === "greenhouse" ? raw.updated_at : null;
    const refreshDelta =
      pubIso && updIso ? daysBetween(pubIso, Date.parse(updIso)) : null;

    let salary = null;
    if (provider === "ashby" && raw.compensation?.summaryComponents?.length) {
      const c = raw.compensation.summaryComponents.find((x) => x.currencyCode === "USD" && x.minValue && x.maxValue);
      if (c) salary = { min: Math.round(c.minValue), max: Math.round(c.maxValue), spread: Math.round(((c.maxValue - c.minValue) / c.minValue) * 100) };
    }
    if (!salary && provider === "lever" && raw.salaryRange?.currency === "USD" && raw.salaryRange.min && raw.salaryRange.max) {
      salary = { min: Math.round(raw.salaryRange.min), max: Math.round(raw.salaryRange.max), spread: Math.round(((raw.salaryRange.max - raw.salaryRange.min) / raw.salaryRange.min) * 100) };
    }
    if (!salary) {
      salary = parseSalary(raw.content || raw.descriptionPlain || "");
    }

    const verdict =
      age === null
        ? "Unknown age"
        : age >= 365
          ? "Evergreen Pipeline"
          : age >= 90
            ? "Stale (90–364d)"
            : refreshDelta !== null && refreshDelta >= 60
              ? "Refreshed Req"
              : "Fresh";

    const parts = [];
    if (age !== null) parts.push(`Open ${age} days (published ${pubIso?.slice(0, 10) || "?"}).`);
    if (refreshDelta !== null && refreshDelta >= 60) {
      parts.push(`Refreshed ${refreshDelta} days after first publish.`);
    }
    const salaryText = salary
      ? `$${Math.round(salary.min / 1000)}k–$${Math.round(salary.max / 1000)}k USD (${salary.spread}% band spread)`
      : null;

    res.status(200).json({
      ok: true,
      provider,
      slug,
      jobId,
      title,
      verdict,
      ageDays: age,
      refreshDeltaDays: refreshDelta,
      summary: parts.join(" "),
      salaryText,
      aiPledgeText,
      companyStats: `${jobs.length} live roles · ${staleCount} stale · ${evgCount} evergreen`,
      sourceUrl,
    });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : "Unexpected error" });
  }
}
