# Napkin — job-audit

## Corrections
| Date | Source | What Went Wrong | What To Do Instead |
| --- | --- | --- | --- |
| 2026-11-27 | self | Greenhouse `pay-range` HTML double-escapes dashes as `&amp;mdash;`, causing `0%` US comp on Anthropic/Figma/Databricks/Duolingo | Always decode `&amp;` first, then `&mdash;`/`&ndash;`/`&#8212;`/`&#8211;` → `-` before regex salary parsing |
| 2026-11-27 | self | `.chips{display:flex}` overrode the HTML `hidden` attribute during search, and WebKit drew a second native blue `×` next to `#clear` | Keep `[hidden]{display:none !important}` and `.search input::-webkit-search-cancel-button{-webkit-appearance:none}` in `bake.ts` |
| 2026-11-27 | self | `vitest@^2.1.8` triggered 15 `pnpm audit` advisories | Keep `vitest@^5.1.2` (0 CVEs) |
| 2026-11-27 | self | `pnpm-workspace.yaml` used `onlyBuiltDependencies` (pnpm 10) instead of `allowBuilds` (pnpm 11) | Use `allowBuilds: { esbuild: true }` in `pnpm-workspace.yaml` |
| 2026-11-27 | self | Daily CDC Action commits to `main`, causing non-fast-forward `git push` rejections locally | Always `git pull --rebase` before pushing changes to `main` |

## Patterns That Work
- **Baked Data + slim receipts:** Compute `rawSha256` on the full ATS JSON, then write stripped metadata receipts (`9.9 MB` for 92 companies vs. `70 MB` for 20 raw boards).
- **Recruiter-proof taxonomy:** Separate `Stale (90–364d)` from `Evergreen Pipeline (365d+)` and highlight `Clean board` employers (`<15%` stale, `85%+` US pay).
- **Security by architecture:** Zero runtime deps, zero secrets, `textContent` DOM rendering (no `innerHTML`), strict `/api/check` host/token allowlist + 8s timeout, CSP headers in `vercel.json`, SHA-pinned GitHub Actions.
- **macOS SVG → PNG cards:** `sips -s format png` renders crisp 1200×675 PNGs natively (ImageMagick `magick` chokes on comma-separated font-family lists).

## Domain Notes
- Live URL: `https://jobs.samzoloth.com` (Vercel Hobby `sams-projects-4f0dc80a/job-audit-preview`, auto-builds on push to `SZoloth/job-audit` via `pnpm crawl && pnpm bake && pnpm verify`).
- Private job-search radar: `pnpm radar --days 7` filters all 92 boards for fresh, non-reposted US PM roles.
