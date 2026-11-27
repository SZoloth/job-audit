import { describe, it, expect } from "vitest";
import { parseJobUrl } from "../api/check.js";

describe("parseJobUrl (/api/check)", () => {
  it("parses Greenhouse job URLs", () => {
    expect(parseJobUrl("https://job-boards.greenhouse.io/vercel/jobs/6231864004")).toEqual({
      provider: "greenhouse",
      slug: "vercel",
      jobId: "6231864004",
    });
  });

  it("parses Ashby job URLs", () => {
    expect(parseJobUrl("https://jobs.ashbyhq.com/linear/d3bc1ced-3ce4-4086-a050-555055dbb1ff")).toEqual({
      provider: "ashby",
      slug: "linear",
      jobId: "d3bc1ced-3ce4-4086-a050-555055dbb1ff",
    });
  });

  it("parses Lever job URLs", () => {
    expect(parseJobUrl("https://jobs.lever.co/palantir/abc-def-123")).toEqual({
      provider: "lever",
      slug: "palantir",
      jobId: "abc-def-123",
    });
  });

  it("rejects non-ATS, spoofed-host, and invalid-slug URLs cleanly", () => {
    expect(parseJobUrl("https://example.com/jobs/123")).toBeNull();
    expect(parseJobUrl("https://evil-greenhouse.io/vercel/jobs/123")).toBeNull();
    expect(parseJobUrl("https://jobs.ashbyhq.com/bad..slug/123")).toBeNull();
    expect(parseJobUrl("not-a-url")).toBeNull();
  });
});
