# job-audit

A Baked Data counter-asymmetry audit tool for public ATS job boards (Greenhouse, Ashby, Lever).

## What it does
1. **Crawl (`pnpm crawl`)** — Fetches public, unauthenticated ATS JSON boards with a per-host circuit breaker, saves immutable raw JSON receipts with SHA-256 hashes, and runs deterministic audit rules (zombie roles open 90d+/180d+, refreshed/reposted reqs, US pay-transparency gaps, and wide salary bands >=50% spread).
2. **Bake (`pnpm bake`)** — Compiles the verified dataset into a single-file, progressively enhanced ES5 static HTML page (`dist/index.html`) + raw receipts (`dist/receipts/*.json`). Refuses to bake any row without a verified SHA-256 receipt.
3. **Inspect (`pnpm inspect <slug> [--json]`)** — Dual-mode human/agent CLI for querying a company's audit numbers.
4. **Verify (`pnpm verify`)** — Checks that HTML fits the larger of 250 KB or 1,800 bytes per board, inline JS fits 25 KB and uses plain ES5, and every receipt file exists on disk.

## Adding non-standard career sites with `peek-api` + `api2cli`
For companies on custom career portals or Workday/SmartRecruiters that don't expose a standard Greenhouse/Ashby/Lever endpoint:
1. Run `peek-api https://company.com/careers --verbose` to capture the XHR/fetch JSON endpoint in `endpoints.json`.
2. Add a single-file `AtsAdapter` under `src/adapters/` implementing `buildUrl` and `normalize`, plus a contract test in `tests/adapters.test.ts`.
3. Optionally wrap the discovered endpoint as a standalone CLI with `api2cli`.
