import { runInNewContext } from "node:vm";
import { describe, it, expect, vi } from "vitest";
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
    stale90_364Count: 8,
    evergreen365Count: 4,
    oldestStaleTitle: "Product Designer",
    oldestStaleDays: 210,
    oldestStaleUrl: "https://jobs.ashbyhq.com/linear/2",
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
    isCleanBoard: false,
    tags: ["stale", "evergreen"],
    findings: [
      {
        id: "linear-stale-1",
        kind: "stale-role",
        company: "Linear",
        slug: "linear",
        headline: "8 stale roles (90–364d); oldest 210d",
        detail: "Published 210 days ago on Ashby.",
        jobUrl: "https://jobs.ashbyhq.com/linear/2",
        severity: 234,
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

  it("emits a single-file progressively enhanced ES5 HTML page under 250KB with URL grader", () => {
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
    expect(html).toContain('<details data-id="linear">');
    expect(html).toContain("gradeForm");
    expect(html).toContain("receipts/ashby-linear.json");
    expect(html).not.toContain('type="module"');
    const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
    expect(scriptMatch).toBeTruthy();
    const js = scriptMatch![1]!;
    expect(js).not.toMatch(/\b(const|let)\s+/);
    expect(js).not.toContain("=>");
    expect(js).not.toContain("innerHTML");
  });

  it("bakes 500 scorecards under the scaled HTML budget with a copy button and AI pledge filter", () => {
    const company = {
      ...makeCompany(VALID_RECEIPT),
      aiPledgeCount: 2,
      tags: ["stale", "evergreen", "ai-pledge"],
    };
    const companies = Array.from({ length: 500 }, (_, i) => ({
      ...company,
      name: `Company ${i}`,
      slug: `company-${i}`,
    }));
    const html = bakeHtml({
      generatedAt: VALID_RECEIPT.fetchedAt,
      companies,
      traps: company.findings,
      totalJobs: company.jobsCount * companies.length,
      skippedTargets: [],
    });
    expect(Buffer.byteLength(html, "utf8")).toBeGreaterThan(250_000);
    expect(Buffer.byteLength(html, "utf8")).toBeLessThan(500 * 1_800);
    expect(html).toContain('<details data-id="company-499">');
    expect(html).toMatch(/data-copy-link="company-499"[^>]*>Copy scorecard link<\/button>/);
    expect(html).toContain('data-how="stale evergreen ai-pledge"');
    expect(html).toMatch(/data-how="ai-pledge"[^>]*>AI pledge<\/button>/);
    expect(html).toContain("<b>2</b> postings state a restriction on AI use in hiring.");
  });
});

class Element {
  hidden = false;
  open = false;
  className = "";
  value = "";
  textContent = "";
  parentNode: Element | null = null;
  children: Element[] = [];
  selectors: Record<string, Element> = {};
  listeners: Record<string, (event: { target: Element }) => void> = {};
  scrollIntoView = vi.fn();
  focus = vi.fn();
  select = vi.fn();

  constructor(private attrs: Record<string, string> = {}) {}

  getAttribute(name: string) { return this.attrs[name] ?? null; }
  hasAttribute(name: string) { return name in this.attrs; }
  setAttribute(name: string, value: string) { this.attrs[name] = value; }
  querySelector(selector: string) { return this.selectors[selector] ?? null; }
  appendChild(child: Element) {
    const parent = child.parentNode;
    if (parent) parent.children.splice(parent.children.indexOf(child), 1);
    child.parentNode = this;
    this.children.push(child);
  }
  addEventListener(type: string, listener: (event: { target: Element }) => void) {
    this.listeners[type] = listener;
  }
}

function loadScorecards(search: string, clipboard?: { writeText: (url: string) => Promise<void> }) {
  const script = bakeHtml({
    generatedAt: VALID_RECEIPT.fetchedAt,
    companies: [makeCompany(VALID_RECEIPT)],
    traps: [],
    totalJobs: 30,
    skippedTargets: [],
  }).match(/<script>([\s\S]*?)<\/script>/)?.[1];
  if (!script) throw new Error("Baked page is missing its script");

  const home = new Element();
  const section = new Element();
  section.selectors.ul = home;
  const rows = ["linear", "linear-labs"].map((slug) => {
    const row = new Element({ "data-k": "ashby" });
    row.selectors.details = new Element({ "data-id": slug });
    home.appendChild(row);
    return row;
  });
  const groups = Object.assign(new Element(), {
    querySelectorAll: (selector: string) => selector === "li" ? rows : [section],
  });
  groups.selectors['.grp[data-key="companies"] ul'] = home;
  const elements = {
    groups, q: new Element(), list: new Element(), more: new Element(),
    sep: new Element(), empty: new Element(), clear: new Element(),
  };
  const location = { origin: "https://jobs.example", pathname: "/", search };
  const replaceState = vi.fn((_state, _title, path: string) => {
    location.search = new URL(path, location.origin).search;
  });
  const fallback = new Element();
  runInNewContext(script, {
    document: {
      documentElement: new Element(),
      getElementById: (id: keyof typeof elements) => elements[id] ?? null,
      createElement: () => fallback,
    },
    window: { location, history: { replaceState }, setTimeout: vi.fn() },
    navigator: { clipboard },
  });
  return { ...elements, rows, replaceState, fallback };
}

describe("scorecard links", () => {
  it("opens and scrolls the exact linked company and clears the link when search is cleared", () => {
    const page = loadScorecards("?company=%6Cinear");
    const [linear, linearLabs] = page.rows;
    expect(page.list.children).toEqual([linear]);
    expect(page.more.hidden).toBe(true);
    expect(linear?.selectors.details?.open).toBe(true);
    expect(linear?.selectors.details?.scrollIntoView).toHaveBeenCalledOnce();
    expect(linearLabs?.selectors.details?.open).toBe(false);

    page.clear.listeners.click?.({ target: page.clear });
    expect(page.groups.hidden).toBe(false);
    expect(page.list.hidden).toBe(true);
    expect(page.replaceState).toHaveBeenCalledWith(null, "", "/");
  });

  it.each(["?company=missing", "?company=%E0%A4%A", "?ref=example?company=linear"])("leaves the board list visible for %s", (search) => {
    const page = loadScorecards(search);
    expect(page.groups.hidden).toBe(false);
    expect(page.list.hidden).toBe(true);
  });

  it.each(["available", "unavailable", "rejected"])("shares a scorecard when the clipboard is %s", async (clipboard) => {
    const writeText = clipboard === "rejected"
      ? vi.fn().mockRejectedValue(new Error("Permission denied"))
      : vi.fn().mockResolvedValue(undefined);
    const page = loadScorecards("", clipboard === "unavailable" ? undefined : { writeText });
    const button = new Element({ "data-copy-link": "linear" });
    new Element().appendChild(button);
    page.groups.listeners.click?.({ target: button });

    const url = "https://jobs.example/?company=linear";
    expect(page.replaceState).toHaveBeenCalledWith(null, "", "/?company=linear");
    if (clipboard !== "unavailable") expect(writeText).toHaveBeenCalledWith(url);
    await Promise.resolve();
    if (clipboard === "available") {
      expect(button.textContent).toBe("Link copied");
    } else {
      expect(page.fallback.value).toBe(url);
      expect(page.fallback.select).toHaveBeenCalledOnce();
    }
  });
});
