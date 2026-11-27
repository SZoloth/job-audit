#!/usr/bin/env node
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { getAdapter } from "./adapters/index.js";
import { bakeHtml } from "./baker/bake.js";
import { DEFAULT_TARGETS } from "./domain/targets.js";
import type { BakedDataset, CompanyAudit } from "./domain/types.js";
import { fetchJsonPolite, HostCircuitBreaker } from "./infra/http.js";
import { saveReceipt } from "./infra/receipts.js";
import { auditCompany, selectTopTraps } from "./verifier/audit.js";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const DATASET_PATH = join(ROOT, "data", "dataset.json");
const DIST_DIR = join(ROOT, "dist");

async function runCrawl(args: string[]): Promise<void> {
  const companyFilter = args.includes("--company") ? args[args.indexOf("--company") + 1] : null;
  const targets = companyFilter
    ? DEFAULT_TARGETS.filter((t) => t.slug === companyFilter.toLowerCase())
    : DEFAULT_TARGETS;

  const breaker = new HostCircuitBreaker(2);
  const nowMs = Date.now();
  const companies: CompanyAudit[] = [];
  const skippedTargets: { slug: string; provider: (typeof targets)[number]["provider"]; reason: string }[] = [];

  for (const target of targets) {
    const adapter = getAdapter(target.provider);
    const url = adapter.buildUrl(target.slug);
    const res = await fetchJsonPolite(url, breaker);
    if (!res.ok) {
      skippedTargets.push({ slug: target.slug, provider: target.provider, reason: res.reason });
      console.error(`SKIP ${target.provider}/${target.slug}: ${res.reason}`);
      continue;
    }
    const receipt = saveReceipt({
      rootDir: ROOT,
      provider: target.provider,
      slug: target.slug,
      sourceUrl: url,
      fetchedAt: res.fetchedAt,
      rawText: res.rawText,
    });
    const jobs = adapter.normalize(res.parsed, target, nowMs);
    const audit = auditCompany(target, jobs, receipt);
    companies.push(audit);
    console.log(
      `OK   ${target.provider.padEnd(10)} ${target.slug.padEnd(12)} | ${String(audit.jobsCount).padStart(4)} jobs | 90d+: ${String(audit.stale90Count).padStart(3)} | US comp: ${audit.usCompDisclosedPct ?? "n/a"}% | max spread: ${audit.maxBandSpreadPct ?? "n/a"}%`
    );
  }

  const dataset: BakedDataset = {
    generatedAt: new Date(nowMs).toISOString(),
    companies,
    traps: selectTopTraps(companies, 16),
    totalJobs: companies.reduce((acc, c) => acc + c.jobsCount, 0),
    skippedTargets,
  };

  mkdirSync(join(ROOT, "data"), { recursive: true });
  writeFileSync(DATASET_PATH, JSON.stringify(dataset, null, 2));
  console.log(`\nSaved dataset: ${companies.length} companies, ${dataset.totalJobs} jobs -> ${DATASET_PATH}`);
}

function runBake(): void {
  if (!existsSync(DATASET_PATH)) {
    throw new Error(`No dataset at ${DATASET_PATH}. Run "pnpm crawl" first.`);
  }
  const dataset = JSON.parse(readFileSync(DATASET_PATH, "utf8")) as BakedDataset;
  const html = bakeHtml(dataset);
  mkdirSync(join(DIST_DIR, "receipts"), { recursive: true });
  writeFileSync(join(DIST_DIR, "index.html"), html, "utf8");

  for (const c of dataset.companies) {
    const src = join(ROOT, "data", c.receipt.relPath);
    const dst = join(DIST_DIR, c.receipt.relPath);
    if (!existsSync(src)) {
      throw new Error(`Missing receipt file on disk: ${src}`);
    }
    copyFileSync(src, dst);
  }
  console.log(
    `Baked ${join(DIST_DIR, "index.html")} (${(Buffer.byteLength(html, "utf8") / 1024).toFixed(1)} KB) + ${dataset.companies.length} raw receipts`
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
  console.log(`  Zombie >=90d: ${match.stale90Count} | >=180d: ${match.stale180Count} | Reposted: ${match.repostedCount}`);
  console.log(`  US comp disclosed: ${match.usCompDisclosedPct ?? "n/a"}% | Median spread: ${match.medianBandSpreadPct ?? "n/a"}% | Max spread: ${match.maxBandSpreadPct ?? "n/a"}%`);
  console.log(`  Receipt: ${match.receipt.relPath} (sha256: ${match.receipt.sha256.slice(0, 12)})`);
}

function runVerify(): void {
  const htmlPath = join(DIST_DIR, "index.html");
  if (!existsSync(htmlPath)) throw new Error("dist/index.html missing. Run bake first.");
  const html = readFileSync(htmlPath, "utf8");
  const bytes = Buffer.byteLength(html, "utf8");
  if (bytes > 250_000) throw new Error(`Baked HTML too large: ${bytes} bytes (>250KB)`);
  const script = html.match(/<script>([\s\S]*?)<\/script>/)?.[1] ?? "";
  if (/\b(const|let)\s+/.test(script) || script.includes("=>")) {
    throw new Error("Inline script is not plain ES5!");
  }
  const dataset = JSON.parse(readFileSync(DATASET_PATH, "utf8")) as BakedDataset;
  for (const c of dataset.companies) {
    const rPath = join(DIST_DIR, c.receipt.relPath);
    if (!existsSync(rPath)) throw new Error(`Missing baked receipt: ${rPath}`);
  }
  console.log(`VERIFY PASS: ${(bytes / 1024).toFixed(1)} KB ES5 HTML, ${dataset.companies.length} companies, ${dataset.traps.length} traps, all receipts verified on disk.`);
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
  default:
    console.log("Usage: job-audit <crawl|bake|inspect <slug> [--json]|verify>");
    process.exit(1);
}
