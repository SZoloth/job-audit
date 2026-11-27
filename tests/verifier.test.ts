import { describe, it, expect } from "vitest";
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
        aiScreeningMentioned: false,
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
        aiScreeningMentioned: false,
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
    expect(audit.findings.length).toBeGreaterThanOrEqual(3);
    for (const f of audit.findings) {
      expect(f.receipt.sha256).toHaveLength(64);
    }
  });
});
