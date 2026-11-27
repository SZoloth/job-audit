import { describe, it, expect } from "vitest";
import { HostCircuitBreaker } from "../src/infra/http.js";

describe("HostCircuitBreaker", () => {
  it("trips after threshold consecutive transient failures for the same host", () => {
    const cb = new HostCircuitBreaker(2);
    expect(cb.isOpen("boards-api.greenhouse.io")).toBe(false);

    cb.recordFailure("boards-api.greenhouse.io");
    expect(cb.isOpen("boards-api.greenhouse.io")).toBe(false);

    cb.recordFailure("boards-api.greenhouse.io");
    expect(cb.isOpen("boards-api.greenhouse.io")).toBe(true);
    expect(cb.isOpen("api.ashbyhq.com")).toBe(false);
  });

  it("resets consecutive failure count on success", () => {
    const cb = new HostCircuitBreaker(2);
    cb.recordFailure("api.lever.co");
    cb.recordSuccess("api.lever.co");
    cb.recordFailure("api.lever.co");
    expect(cb.isOpen("api.lever.co")).toBe(false);
  });
});
