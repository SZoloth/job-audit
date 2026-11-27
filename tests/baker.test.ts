import { describe, it, expect } from "vitest";
import { bakeHtml } from "../src/baker/bake.js";
import type { BakedDataset, CompanyAudit, ReceiptRef } from "../src/domain/types.js";

const VALID_RECEIPT: ReceiptRef = {
  provider: "ashby",
  slug: "linear",
  sourceUrl: "https://api.ashbyhq.com/posting-api/job-board/linear?includeCompensation=true",
  fetchedAt: "2026-11-27T03:30:00Z",
  sha256: "b".repeat(64),
  byteLength: 2048,
  relPath: "receipts/ashby-linear.json",
};

function makeCompany(receipt: ReceiptRef): CompanyAudit {
  return {
    name: "Linear",
    slug: "linear",
    provider: "ashby",
    boardUrl: "https://linear.app/careers",
    jobsCount: 30,
    usJobsCount: 15,
    stale90Count: 8,
    stale180Count: 4,
    oldestJobTitle: "Senior Fullstack Engineer",
    oldestJobDays: 420,
    oldestJobUrl: "https://jobs.ashbyhq.com/linear/1",
    repostedCount: 0,
    usCompDisclosedCount: 12,
    usCompDisclosedPct: 80,
    medianBandSpreadPct: 22,
    maxBandSpreadPct: 35,
    widestBandExample: null,
    unlistedCount: 0,
    tags: ["zombie"],
    findings: [
      {
        id: "linear-zombie-1",
        kind: "zombie-role",
        company: "Linear",
        slug: "linear",
        headline: "Senior Fullstack Engineer open 420 days",
        detail: "Published 420 days ago on Ashby.",
        jobUrl: "https://jobs.ashbyhq.com/linear/1",
        severity: 420,
        receipt,
      },
    ],
    receipt,
  };
}

describe("bakeHtml invariants", () => {
  it("refuses to bake a company with a missing or invalid receipt hash", () => {
    const badReceipt: ReceiptRef = { ...VALID_RECEIPT, sha256: "" };
    const ds: BakedDataset = {
      generatedAt: "2026-11-27T03:30:00Z",
      companies: [makeCompany(badReceipt)],
      traps: [],
      totalJobs: 30,
      skippedTargets: [],
    };
    expect(() => bakeHtml(ds)).toThrow(/receipt/i);
  });

  it("emits a single-file progressively enhanced ES5 HTML page under 250KB", () => {
    const company = makeCompany(VALID_RECEIPT);
    const ds: BakedDataset = {
      generatedAt: "2026-11-27T03:30:00Z",
      companies: [company],
      traps: company.findings,
      totalJobs: 30,
      skippedTargets: [],
    };
    const html = bakeHtml(ds);
    expect(Buffer.byteLength(html, "utf8")).toBeLessThan(250_000);
    expect(html).toContain("<details>");
    expect(html).toContain("receipts/ashby-linear.json");
    expect(html).not.toContain('type="module"');
    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
    expect(scriptMatch).toBeTruthy();
    const js = scriptMatch![1]!;
    expect(js).not.toMatch(/\b(const|let)\s+/);
    expect(js).not.toContain("=>");
  });
});
