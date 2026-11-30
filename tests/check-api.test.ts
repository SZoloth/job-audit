import { afterEach, describe, it, expect, vi } from "vitest";
import handler, { parseJobUrl } from "../api/check.js";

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
    expect(parseJobUrl("https://jobs.ashbyhq.com/mistral.ai/job-123")).toEqual({
      provider: "ashby",
      slug: "mistral.ai",
      jobId: "job-123",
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

describe("AI pledge in /api/check", () => {
  afterEach(() => vi.unstubAllGlobals());

  it.each([
    ["We do not use AI to screen applications.", true],
    ["AI tools are not allowed during the application process.", true],
    ["Use of AI tools in this application is prohibited.", true],
    ["No AI for this application.", true],
    ["No AI screening.", true],
    ["We use AI screening for this application.", false],
    ["No AI screening experience is required.", false],
    ["Do not use AI to generate production code for our mobile application.", false],
    ["You do not need to use AI to complete this application.", false],
  ])("classifies %s", async (content, hasPledge) => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ jobs: [{ id: 123, content }] }),
    }));
    const json = vi.fn();
    const status = vi.fn(() => ({ json }));
    await handler(
      { query: { url: "https://job-boards.greenhouse.io/acme/jobs/123" } },
      { setHeader: vi.fn(), status }
    );
    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith(expect.objectContaining({
      ok: true,
      aiPledgeText: hasPledge ? content : null,
    }));
  });

  it("handles pathological runs of '<' in linear time without ReDoS", async () => {
    const content = "<".repeat(120_000) + " Do not use AI to complete this application.";
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ jobs: [{ id: 123, content }] }),
    }));
    const json = vi.fn();
    const status = vi.fn(() => ({ json }));
    const started = performance.now();
    await handler(
      { query: { url: "https://job-boards.greenhouse.io/acme/jobs/123" } },
      { setHeader: vi.fn(), status }
    );
    const elapsedMs = performance.now() - started;
    expect(elapsedMs).toBeLessThan(200);
    expect(status).toHaveBeenCalledWith(200);
    expect(json).toHaveBeenCalledWith(expect.objectContaining({
      ok: true,
      aiPledgeText: expect.stringContaining("Do not use AI to complete this application."),
    }));
  });
});
