# job-audit — pstack architecture notes

## Architecture
Hexagonal Baked Data pipeline for counter-asymmetry job-board auditing:

`Adapter (Greenhouse / Ashby / Lever)` -> `ReceiptStore (timestamped raw JSON + SHA-256)` -> `Verifier (pure deterministic audit rules)` -> `Baker (single-file ES5 static HTML + receipt bundle)`

## Non-negotiable invariants
1. **No receipt, no publish:** Every `CompanyAudit` and `VerifiedFinding` carries a `ReceiptRef` (`sha256`, `relPath`, `fetchedAt`, `sourceUrl`). The baker rejects any row missing a receipt or whose hash is invalid.
2. **Progressive enhancement for in-app webviews:** `dist/index.html` must render every company and red flag using native `<details>`/`<summary>` with JS disabled, and inline JS must be plain ES5 (no `const`/`let`/arrow functions/`type="module"`).
3. **Polite & resilient crawling:** Per-host circuit breaker trips after 2 consecutive `429`/`403`/`5xx`/timeout errors and logs the skipped host cleanly.
4. **Rule of Three:** Keep `AtsAdapter` isolated behind `src/domain/types.ts` so future verticals (shopping, SaaS, travel) can plug into the same receipt + verifier + baker seam only after vertical #1 ships and gets real usage.
