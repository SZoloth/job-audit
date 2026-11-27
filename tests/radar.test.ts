import { describe, it, expect } from "vitest";
import { findFreshPmRoles } from "../src/radar/pm-radar.js";

describe("findFreshPmRoles", () => {
  it("returns fresh US PM roles and excludes stale, reposted, non-US, and PMM/Design roles", () => {
    const hits = findFreshPmRoles(
      [
        {
          company: "Acme",
          data: {
            provider: "ashby",
            slug: "acme",
            jobs: [
              {
                id: "1",
                req: null,
                title: "Senior Product Manager, AI Platform",
                url: "https://acme.com/1",
                location: "Remote - US",
                isUs: true,
                firstPublishedAt: "2026-11-24T00:00:00Z",
                updatedAt: null,
                ageDays: 3,
                repostDeltaDays: null,
                salary: { min: 200000, max: 260000, currency: "USD", spreadPct: 30 },
              },
              {
                id: "2",
                req: null,
                title: "Product Marketing Manager",
                url: "https://acme.com/2",
                location: "San Francisco, CA",
                isUs: true,
                firstPublishedAt: "2026-11-25T00:00:00Z",
                updatedAt: null,
                ageDays: 2,
                repostDeltaDays: null,
                salary: null,
              },
              {
                id: "3",
                req: null,
                title: "Staff Product Manager",
                url: "https://acme.com/3",
                location: "San Francisco, CA",
                isUs: true,
                firstPublishedAt: "2026-06-01T00:00:00Z",
                updatedAt: "2026-11-25T00:00:00Z",
                ageDays: 5,
                repostDeltaDays: 170,
                salary: null,
              },
              {
                id: "4",
                req: null,
                title: "Principal Product Manager",
                url: "https://acme.com/4",
                location: "London, UK",
                isUs: false,
                firstPublishedAt: "2026-11-26T00:00:00Z",
                updatedAt: null,
                ageDays: 1,
                repostDeltaDays: null,
                salary: null,
              },
            ],
          },
        },
      ],
      14
    );

    expect(hits).toHaveLength(1);
    expect(hits[0]?.title).toBe("Senior Product Manager, AI Platform");
    expect(hits[0]?.salaryMax).toBe(260000);
  });
});
