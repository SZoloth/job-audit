import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect } from "vitest";
import { DEFAULT_TARGETS } from "../src/domain/targets.js";
import { auditCompany } from "../src/verifier/audit.js";
import type { CompanyTarget, NormalizedJob, ReceiptRef } from "../src/domain/types.js";

const RECEIPT: ReceiptRef = {
  provider: "greenhouse",
  slug: "acme",
  sourceUrl: "https://boards-api.greenhouse.io/v1/boards/acme/jobs?content=true",
  fetchedAt: "2026-11-27T03:30:00Z",
  sha256: "a".repeat(64),
  byteLength: 4096,
  relPath: "receipts/greenhouse-acme.json",
};

const TARGET: CompanyTarget = {
  name: "Acme",
  slug: "acme",
  provider: "greenhouse",
  boardUrl: "https://acme.com/careers",
};

describe("auditCompany verifier", () => {
  it("separates stale (90-364d) from evergreen (365d+) and flags reposted/wide-band with receipts", () => {
    const jobs: NormalizedJob[] = [
      {
        id: "1",
        requisitionId: "REQ-1",
        title: "Staff PM",
        company: "Acme",
        provider: "greenhouse",
        slug: "acme",
        url: "https://acme.com/jobs/1",
        location: "San Francisco, CA",
        isUs: true,
        isRemote: false,
        firstPublishedAt: "2026-01-01T00:00:00Z",
        updatedAt: "2026-11-20T00:00:00Z",
        ageDays: 330,
        repostDeltaDays: 323,
        salary: { min: 150000, max: 270000, currency: "USD", source: "parsed-text", spreadPct: 80 },
        isListed: true,
        aiScreeningMentioned: true,
      },
      {
        id: "2",
        requisitionId: "REQ-2",
        title: "Evergreen SWE",
        company: "Acme",
        provider: "greenhouse",
        slug: "acme",
        url: "https://acme.com/jobs/2",
        location: "New York, NY",
        isUs: true,
        isRemote: false,
        firstPublishedAt: "2024-01-01T00:00:00Z",
        updatedAt: "2026-11-10T00:00:00Z",
        ageDays: 1061,
        repostDeltaDays: 0,
        salary: null,
        isListed: true,
        aiScreeningMentioned: true,
        aiPledgeText: "Please do not use AI to complete this application.",
      },
    ];

    const audit = auditCompany(TARGET, jobs, RECEIPT);
    expect(audit.stale90_364Count).toBe(1);
    expect(audit.evergreen365Count).toBe(1);
    expect(audit.repostedCount).toBe(1);
    expect(audit.usCompDisclosedPct).toBe(50);
    expect(audit.maxBandSpreadPct).toBe(80);
    expect(audit.tags).toContain("stale");
    expect(audit.tags).toContain("evergreen");
    expect(audit.tags).toContain("reposted");
    expect(audit.tags).toContain("wide-band");
    expect(audit.aiPledgeCount).toBe(1);
    expect(audit.tags).toContain("ai-pledge");
    expect(auditCompany(TARGET, jobs.slice(0, 1), RECEIPT).tags).not.toContain("ai-pledge");
    expect(audit.findings.length).toBeGreaterThanOrEqual(3);
    for (const f of audit.findings) {
      expect(f.receipt.sha256).toHaveLength(64);
    }
  });
});

it("includes at least 350 boards with unique provider slugs, company names, and scorecard slugs", () => {
  const keys = DEFAULT_TARGETS.map(({ provider, slug }) => `${provider}:${slug.toLowerCase()}`);
  const names = DEFAULT_TARGETS.map(({ name }) =>
    name.normalize("NFKD").toLowerCase().replace(/[^a-z0-9]/g, "")
  );
  const slugs = DEFAULT_TARGETS.map(({ slug }) => slug.toLowerCase());
  expect(DEFAULT_TARGETS.length).toBeGreaterThanOrEqual(350);
  expect(new Set(keys).size).toBe(keys.length);
  expect(new Set(names).size).toBe(names.length);
  expect(new Set(slugs).size).toBe(slugs.length);
});

it("scales the verify budget by board count while rejecting HTML bloat and modern inline syntax", () => {
  const root = mkdtempSync(join(process.cwd(), ".verify-test-"));
  try {
    cpSync("src", join(root, "src"), { recursive: true });
    mkdirSync(join(root, "dist", "receipts"), { recursive: true });
    mkdirSync(join(root, "data"));
    writeFileSync(join(root, "dist", RECEIPT.relPath), "{}");
    const company = auditCompany(TARGET, [], RECEIPT);

    function verify(count: number, html: string) {
      writeFileSync(join(root, "data", "dataset.json"), JSON.stringify({
        companies: Array.from({ length: count }, () => company),
        traps: [],
      }));
      writeFileSync(join(root, "dist", "index.html"), html);
      return spawnSync(process.execPath, ["--import", "tsx", join(root, "src", "cli.ts"), "verify"], {
        encoding: "utf8",
        timeout: 5_000,
      });
    }

    const html = "<p>" + "é".repeat(145_000) + "</p><script>var ok = true;</script>";
    expect(verify(20, html).stderr).toContain("250000");
    const scaled = verify(400, html);
    expect(scaled.stdout).toContain("VERIFY PASS");
    expect(scaled.status).toBe(0);
    expect(verify(400, html.repeat(3)).stderr).toContain("720000");
    expect(verify(400, html + '<script type="text/javascript">const{a}=x;</script>').stderr)
      .toContain("not plain ES5");
    expect(verify(400, html + "<script>var f = () => 0;</script>").stderr)
      .toContain("not plain ES5");
    expect(verify(400, html + "<script>/*" + " ".repeat(25_000) + "*/</script>").stderr)
      .toContain("Inline scripts too large");
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
}, 15_000);
