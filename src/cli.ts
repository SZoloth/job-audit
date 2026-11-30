#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getAdapter } from "./adapters/index.js";
import { bakeHtml } from "./baker/bake.js";
import { DEFAULT_TARGETS } from "./domain/targets.js";
import type { BakedDataset, CompanyAudit, CompanyTarget } from "./domain/types.js";
import { fetchJsonPolite, HostCircuitBreaker } from "./infra/http.js";
import { saveSlimReceipt } from "./infra/receipts.js";
import { findFreshPmRoles, type SlimReceiptFile } from "./radar/pm-radar.js";
import { auditCompany, selectTopTraps } from "./verifier/audit.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DATASET_PATH = join(ROOT, "data", "dataset.json");
const DIST_DIR = join(ROOT, "dist");

async function runPool<T, R>(
  items: readonly T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = [];
  let idx = 0;
  async function next(): Promise<void> {
    while (idx < items.length) {
      const i = idx++;
      const item = items[i];
      if (item !== undefined) {
        results[i] = await worker(item);
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, items.length) }, () => next()));
  return results;
}

async function runCrawl(args: string[]): Promise<void> {
  const companyFilter = args.includes("--company") ? args[args.indexOf("--company") + 1] : null;
  const targets = companyFilter
    ? DEFAULT_TARGETS.filter((t) => t.slug === companyFilter.toLowerCase())
    : DEFAULT_TARGETS;

  const breaker = new HostCircuitBreaker(3);
  const nowMs = Date.now();
  const companies: CompanyAudit[] = [];
  const skippedTargets: { slug: string; provider: CompanyTarget["provider"]; reason: string }[] = [];

  await runPool(targets, 6, async (target) => {
    const adapter = getAdapter(target.provider);
    const url = adapter.buildUrl(target.slug);
    const res = await fetchJsonPolite(url, breaker, 18_000);
    if (!res.ok) {
      skippedTargets.push({ slug: target.slug, provider: target.provider, reason: res.reason });
      console.error(`SKIP ${target.provider}/${target.slug}: ${res.reason}`);
      return;
    }
    const jobs = adapter.normalize(res.parsed, target, nowMs);
    const receipt = saveSlimReceipt({
      rootDir: ROOT,
      provider: target.provider,
      slug: target.slug,
      sourceUrl: url,
      fetchedAt: res.fetchedAt,
      rawText: res.rawText,
      jobs,
    });
    const audit = auditCompany(target, jobs, receipt);
    companies.push(audit);
    console.log(
      `OK   ${target.provider.padEnd(10)} ${target.slug.padEnd(18)} | ${String(audit.jobsCount).padStart(4)} jobs | stale: ${String(audit.stale90_364Count).padStart(3)} | evg: ${String(audit.evergreen365Count).padStart(3)} | US comp: ${audit.usCompDisclosedPct ?? "n/a"}%`
    );
  });

  companies.sort((a, b) => b.stale90_364Count - a.stale90_364Count || b.jobsCount - a.jobsCount);

  const generatedAt = new Date(nowMs).toISOString();
  const dataset: BakedDataset = {
    generatedAt,
    companies,
    traps: selectTopTraps(companies, 18),
    totalJobs: companies.reduce((acc, c) => acc + c.jobsCount, 0),
    skippedTargets,
  };

  mkdirSync(join(ROOT, "data", "history"), { recursive: true });
  writeFileSync(DATASET_PATH, JSON.stringify(dataset, null, 2));

  // Append compact daily CDC snapshot for longitudinal tracking
  const day = generatedAt.slice(0, 10);
  const cdcSnapshot = {
    date: day,
    generatedAt,
    totalJobs: dataset.totalJobs,
    companies: companies.map((c) => ({
      slug: c.slug,
      provider: c.provider,
      jobs: c.jobsCount,
      stale: c.stale90_364Count,
      evergreen: c.evergreen365Count,
      reposted: c.repostedCount,
      usCompPct: c.usCompDisclosedPct,
      sha256: c.receipt.sha256,
    })),
  };
  writeFileSync(join(ROOT, "data", "history", `${day}.json`), JSON.stringify(cdcSnapshot, null, 2));

  console.log(
    `\nSaved dataset: ${companies.length} companies, ${dataset.totalJobs} jobs -> ${DATASET_PATH}`
  );
}

function runBake(): void {
  if (!existsSync(DATASET_PATH)) {
    throw new Error(`No dataset at ${DATASET_PATH}. Run "pnpm crawl" first.`);
  }
  const dataset = JSON.parse(readFileSync(DATASET_PATH, "utf8")) as BakedDataset;
  const html = bakeHtml(dataset);
  mkdirSync(join(DIST_DIR, "receipts"), { recursive: true });
  writeFileSync(join(DIST_DIR, "index.html"), html, "utf8");
  const ogSrc = join(ROOT, "assets", "cards", "01-overview.png");
  if (existsSync(ogSrc)) copyFileSync(ogSrc, join(DIST_DIR, "og.png"));

  for (const c of dataset.companies) {
    const src = join(ROOT, "data", c.receipt.relPath);
    const dst = join(DIST_DIR, c.receipt.relPath);
    if (!existsSync(src)) {
      throw new Error(`Missing receipt file on disk: ${src}`);
    }
    copyFileSync(src, dst);
  }
  console.log(
    `Baked ${join(DIST_DIR, "index.html")} (${(Buffer.byteLength(html, "utf8") / 1024).toFixed(1)} KB) + ${dataset.companies.length} slim receipts`
  );
}

function runInspect(args: string[]): void {
  const slug = args[0]?.toLowerCase();
  const asJson = args.includes("--json");
  if (!slug) throw new Error("Usage: job-audit inspect <slug> [--json]");
  const dataset = JSON.parse(readFileSync(DATASET_PATH, "utf8")) as BakedDataset;
  const match = dataset.companies.find((c) => c.slug === slug);
  if (!match) {
    console.error(`Company "${slug}" not found in dataset.`);
    process.exit(1);
  }
  if (asJson) {
    console.log(JSON.stringify(match, null, 2));
    return;
  }
  console.log(`${match.name} (${match.provider}) — ${match.jobsCount} jobs (${match.usJobsCount} US)`);
  console.log(
    `  Stale 90–364d: ${match.stale90_364Count} | Evergreen 365d+: ${match.evergreen365Count} | Refreshed: ${match.repostedCount} | Clean: ${match.isCleanBoard}`
  );
  console.log(
    `  US comp disclosed: ${match.usCompDisclosedPct ?? "n/a"}% | Median spread: ${match.medianBandSpreadPct ?? "n/a"}% | Max spread: ${match.maxBandSpreadPct ?? "n/a"}%`
  );
  console.log(`  Receipt: ${match.receipt.relPath} (sha256: ${match.receipt.sha256.slice(0, 12)})`);
}

function runVerify(): void {
  const htmlPath = join(DIST_DIR, "index.html");
  if (!existsSync(htmlPath)) throw new Error("dist/index.html missing. Run bake first.");
  const html = readFileSync(htmlPath, "utf8");
  const dataset = JSON.parse(readFileSync(DATASET_PATH, "utf8")) as BakedDataset;
  const bytes = Buffer.byteLength(html, "utf8");
  const maxBytes = Math.max(250_000, dataset.companies.length * 1_800);
  if (bytes > maxBytes) {
    throw new Error(`Baked HTML too large: ${bytes} bytes (limit ${maxBytes} bytes)`);
  }
  let scriptBytes = 0;
  for (const [, script = ""] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)) {
    if (/\b(?:const|let)\b|=>/.test(script)) {
      throw new Error("Inline script is not plain ES5!");
    }
    scriptBytes += Buffer.byteLength(script, "utf8");
  }
  if (scriptBytes > 25_000) {
    throw new Error(`Inline scripts too large: ${scriptBytes} bytes (limit 25000 bytes)`);
  }
  for (const c of dataset.companies) {
    const rPath = join(DIST_DIR, c.receipt.relPath);
    if (!existsSync(rPath)) throw new Error(`Missing baked receipt: ${rPath}`);
  }
  console.log(
    `VERIFY PASS: ${(bytes / 1024).toFixed(1)} KB ES5 HTML, ${dataset.companies.length} companies, ${dataset.traps.length} traps, all receipts verified on disk.`
  );
}

function runRadar(args: string[]): void {
  const daysIdx = args.indexOf("--days");
  const maxAgeDays = daysIdx >= 0 && args[daysIdx + 1] ? Number(args[daysIdx + 1]) : 14;
  const asJson = args.includes("--json");
  if (!existsSync(DATASET_PATH)) throw new Error("No dataset.json. Run crawl first.");
  const dataset = JSON.parse(readFileSync(DATASET_PATH, "utf8")) as BakedDataset;
  const receipts: { company: string; data: SlimReceiptFile }[] = [];
  for (const c of dataset.companies) {
    const p = join(ROOT, "data", c.receipt.relPath);
    if (!existsSync(p)) continue;
    receipts.push({ company: c.name, data: JSON.parse(readFileSync(p, "utf8")) as SlimReceiptFile });
  }
  const hits = findFreshPmRoles(receipts, Number.isFinite(maxAgeDays) ? maxAgeDays : 14);
  if (asJson) {
    console.log(JSON.stringify({ maxAgeDays, count: hits.length, hits }, null, 2));
    return;
  }
  console.log(`Fresh US PM roles (<= ${maxAgeDays}d old, excluding reposted reqs): ${hits.length}\n`);
  for (const h of hits.slice(0, 30)) {
    const comp =
      h.salaryMin && h.salaryMax
        ? `$${Math.round(h.salaryMin / 1000)}k–$${Math.round(h.salaryMax / 1000)}k`
        : "no pay listed";
    console.log(
      `[${String(h.ageDays).padStart(2)}d] ${h.company.padEnd(16)} | ${h.title} (${h.location}) — ${comp}\n      ${h.url}`
    );
  }
}

const [cmd, ...rest] = process.argv.slice(2);
switch (cmd) {
  case "crawl":
    await runCrawl(rest);
    break;
  case "bake":
    runBake();
    break;
  case "inspect":
    runInspect(rest);
    break;
  case "verify":
    runVerify();
    break;
  case "radar":
    runRadar(rest);
    break;
  default:
    console.log("Usage: job-audit <crawl|bake|inspect <slug> [--json]|verify|radar [--days N] [--json]>");
    process.exit(1);
}
