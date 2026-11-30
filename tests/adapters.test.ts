import { describe, it, expect } from "vitest";
import { greenhouseAdapter } from "../src/adapters/greenhouse.js";
import { ashbyAdapter } from "../src/adapters/ashby.js";
import { leverAdapter } from "../src/adapters/lever.js";
import { parseUsdSalaryRange } from "../src/adapters/salary.js";
import type { CompanyTarget } from "../src/domain/types.js";

const NOW = Date.parse("2026-11-27T00:00:00Z");

describe("parseUsdSalaryRange", () => {
  it("extracts annual USD salary ranges and computes spreadPct", () => {
    const res = parseUsdSalaryRange(
      "The base salary range for this role in the US is $160,000 - $240,000 USD plus equity."
    );
    expect(res).toEqual({
      min: 160000,
      max: 240000,
      currency: "USD",
      source: "parsed-text",
      spreadPct: 50,
    });
  });

  it("ignores non-salary small numbers and hourly rates", () => {
    expect(parseUsdSalaryRange("We raised $50M and have $10 - $20 lunch stipends.")).toBeNull();
  });

  it("decodes double-escaped Greenhouse pay-range HTML with &amp;mdash;", () => {
    const raw =
      "&lt;div class=&quot;pay-range&quot;&gt;&lt;span&gt;$190,000&lt;/span&gt;&lt;span class=&quot;divider&quot;&gt;&amp;mdash;&lt;/span&gt;&lt;span&gt;$285,000&lt;/span&gt;&lt;span&gt; USD&lt;/span&gt;&lt;/div&gt;";
    expect(parseUsdSalaryRange(raw)).toEqual({
      min: 190000,
      max: 285000,
      currency: "USD",
      source: "parsed-text",
      spreadPct: 50,
    });
  });
});

describe("ATS adapters (contract tests)", () => {
  it("normalizes Greenhouse jobs with repostDeltaDays and parsed salary", () => {
    const target: CompanyTarget = {
      name: "Vercel",
      slug: "vercel",
      provider: "greenhouse",
      boardUrl: "https://vercel.com/careers",
    };
    const raw = {
      jobs: [
        {
          id: 6231864004,
          requisition_id: "R-00010",
          title: "Staff Product Manager",
          absolute_url: "https://job-boards.greenhouse.io/vercel/jobs/6231864004",
          location: { name: "Remote - United States" },
          first_published: "2026-05-01T10:00:00Z",
          updated_at: "2026-11-20T10:00:00Z",
          content: "<p>US base salary range: $180,000 - $288,000 per year.</p>",
          ai_disclaimer: "We use AI screening.",
        },
      ],
    };

    const jobs = greenhouseAdapter.normalize(raw, target, NOW);
    expect(jobs).toHaveLength(1);
    const job = jobs[0]!;
    expect(job.isUs).toBe(true);
    expect(job.isRemote).toBe(true);
    expect(job.ageDays).toBe(209);
    expect(job.repostDeltaDays).toBe(203);
    expect(job.salary?.min).toBe(180000);
    expect(job.salary?.max).toBe(288000);
    expect(job.salary?.spreadPct).toBe(60);
    expect(job.aiScreeningMentioned).toBe(true);
    expect(job.aiPledgeText).toBeUndefined();
  });

  it("normalizes Ashby jobs with structured compensation and isListed flag", () => {
    const target: CompanyTarget = {
      name: "Linear",
      slug: "linear",
      provider: "ashby",
      boardUrl: "https://linear.app/careers",
    };
    const raw = {
      jobs: [
        {
          id: "abc-123",
          title: "Senior Fullstack Engineer",
          location: "San Francisco, CA",
          isRemote: false,
          isListed: true,
          publishedAt: "2025-11-27T00:00:00Z",
          jobUrl: "https://jobs.ashbyhq.com/linear/abc-123",
          descriptionPlain: "Great role.",
          compensation: {
            summaryComponents: [
              {
                compensationType: "Salary",
                currencyCode: "USD",
                minValue: 200000,
                maxValue: 320000,
              },
            ],
          },
        },
      ],
    };

    const jobs = ashbyAdapter.normalize(raw, target, NOW);
    expect(jobs).toHaveLength(1);
    const job = jobs[0]!;
    expect(job.isUs).toBe(true);
    expect(job.ageDays).toBe(365);
    expect(job.salary).toEqual({
      min: 200000,
      max: 320000,
      currency: "USD",
      source: "structured",
      spreadPct: 60,
    });
  });

  it("normalizes Lever jobs with epoch createdAt and salaryRange", () => {
    const target: CompanyTarget = {
      name: "Wealthfront",
      slug: "wealthfront",
      provider: "lever",
      boardUrl: "https://www.wealthfront.com/careers",
    };
    const raw = [
      {
        id: "lev-1",
        text: "Product Manager",
        createdAt: Date.parse("2026-06-01T00:00:00Z"),
        hostedUrl: "https://jobs.lever.co/wealthfront/lev-1",
        country: "US",
        workplaceType: "hybrid",
        categories: { location: "Palo Alto, CA" },
        salaryRange: { min: 150000, max: 210000, currency: "USD", interval: "per-year-salary" },
        descriptionPlain: "Build investing products.",
      },
    ];

    const jobs = leverAdapter.normalize(raw, target, NOW);
    expect(jobs).toHaveLength(1);
    const job = jobs[0]!;
    expect(job.isUs).toBe(true);
    expect(job.ageDays).toBe(179);
    expect(job.salary?.spreadPct).toBe(40);
  });

  it.each([
    {
      adapter: greenhouseAdapter,
      posting: { jobs: [{ content: "&lt;p&gt;Please don&rsquo;t use &lt;b&gt;AI&lt;/b&gt; to complete this application.&lt;/p&gt;" }] },
      pledge: "Please don't use AI to complete this application.",
    },
    {
      adapter: ashbyAdapter,
      posting: { jobs: [{ descriptionPlain: "We do not use artificial intelligence to screen applications." }] },
      pledge: "We do not use artificial intelligence to screen applications.",
    },
    {
      adapter: leverAdapter,
      posting: [{ descriptionPlain: "Experience with generative AI.", additionalPlain: "AI-generated responses will not be accepted." }],
      pledge: "AI-generated responses will not be accepted.",
    },
  ])("detects a posting's AI application policy on $adapter.provider", ({ adapter, posting, pledge }) => {
    const [job] = adapter.normalize(posting, {
      name: "Acme",
      slug: "acme",
      provider: adapter.provider,
      boardUrl: "https://example.com/careers",
    }, NOW);
    expect(job?.aiScreeningMentioned).toBe(true);
    expect(job?.aiPledgeText).toBe(pledge);
  });
});
