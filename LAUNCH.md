# Launch Playbook — Job Board Audit

Live tool: `https://jobs.samzoloth.com`
Dataset verified: `2026-11-30` · **388 companies · 38,075 live roles** (Greenhouse, Ashby, Lever public JSON)

---

## 1. Two-minute vertical video script (Ayo format)

### Beat 1 — Hook (0:00–0:15)
> "Before you spend 45 minutes tailoring a résumé for a tech job, watch this. I pulled the raw public JSON behind 388 tech company job boards — 38,075 live roles — to see which openings are fresh and which ones have been sitting there for months."

*On screen:* Grid of career pages (OpenAI, Anthropic, Stripe, Databricks, SpaceX, Linear).

### Beat 2 — The mechanism reveal (0:15–0:35)
> "Most tech companies run on Greenhouse, Ashby, or Lever. All three expose public JSON feeds with fields you don't always see on LinkedIn: the exact `first_published` date, the `updated_at` timestamp, and structured salary bands."

*On screen:* Dark-mode JSON snippet highlighting `"first_published"`, `"updated_at"`, and `"summaryComponents"`.

### Beat 3 — Receipt #1: Stale vs. Evergreen (0:35–1:05)
> "When you diff those timestamps, two patterns jump out. First: some roles are genuine evergreen pipelines — Palantir has 181 roles open over a year out of 301 total. Fair enough, they hire for those continuously.
>
> The trickier bucket is roles sitting in the 90-to-364-day stale zone, or reqs refreshed months after first publish so they look new. SpaceX has 1,144 roles in that 90-to-364-day window (and 1,525 refreshed 60+ days after first publish). Anduril has 873. Databricks has 312 (plus 541 refreshed). OpenAI has 248. Anthropic has 227."

*On screen:* Clean bar chart comparing Stale (90–364d) vs. Evergreen (1yr+) vs. Fresh (<90d), with raw SHA-256 receipt callouts.

### Beat 4 — Receipt #2: Pay transparency & rubber bands (1:05–1:30)
> "Second: salary bands. Some companies publish tight ranges. Others publish bands wide enough to obscure the level — spreads of 134% to 204% between the bottom and top of a single US posting at Anthropic, OpenAI, and Ramp. Other large boards — SpaceX at 1% US disclosed, Stripe at 3%, ElevenLabs, Factory, and 1Password at 0% — leave US pay ranges out of their public ATS JSON almost completely."

*On screen:* Side-by-side JSON salary band spread comparison.

### Beat 5 — Receipt #3: The clean boards + utility handoff (1:30–2:00)
> "To be fair, 41 boards meet the clean bar. Writer has 45 live roles, zero stale, zero evergreen, and 100% US pay disclosed. Zip, Monday.com, Kong, OpenTable, Lambda, and Substack sit right alongside them.
>
> I put all 388 companies on one fast page — no login, no ads, every count linking to its raw JSON receipt, with `?company=<slug>` links for direct sharing. Paste any Greenhouse, Ashby, or Lever job link at the top to grade that role live in under a second (including AI application restriction clauses). Link's right here. Tell me which companies you want added next."

*On screen:* Screen recording of searching `writer`, opening `?company=openai`, then pasting a live Ashby URL into the **Grade URL** box and watching the instant verdict appear.

---

## 2. X / LinkedIn Launch Post

### Post 1 (Hook + receipts)
I pulled the raw public ATS JSON behind 388 tech company job boards (38,075 live roles across Greenhouse, Ashby, and Lever) and built a free lookup tool to check a role before you apply.

A few things the raw timestamps show that LinkedIn hides:

1. **Stale (90–364d) vs. Evergreen (1yr+):** Palantir has 181 of 301 roles open 1yr+ (continuous pipelines). The bigger trap is roles stuck in the 90–364 day zone or refreshed months later: SpaceX has 1,144 roles open 90–364d (1,525 refreshed 60d+), Anduril has 873 (1,295 refreshed), Databricks has 312 (541 refreshed), OpenAI has 248, and Anthropic has 227.
2. **Rubber-band pay ranges:** Several top AI boards disclose US pay on 95–100% of roles, but with single-role spreads from 134% (Ramp) to 165% (OpenAI) and 204% (Anthropic). Meanwhile, boards like SpaceX (1%), Stripe (3%), ElevenLabs (0%), Factory (0%), and 1Password (0%) omit US pay from almost all of their public ATS JSON.
3. **41 clean boards:** Writer (45 roles, 0 stale, 100% US pay), Monday.com (128 roles, 100% US pay), Kong (121 roles, 100% US pay), Zip (112 roles, 100% US pay), OpenTable (107 roles, 100% US pay), Lambda (101 roles, 99% US pay), and Substack (20 roles, 100% US pay).

### Post 2 (Tool + instant grader)
Every company row links directly to its timestamped SHA-256 JSON receipt and a shareable `?company=<slug>` scorecard link.

You can also paste **any** Greenhouse, Ashby, or Lever job URL at the top to grade that exact role live (age in days, Fresh vs. Stale vs. Evergreen, refresh delta, pay-band spread, and explicit AI-application restrictions).

Try it here (zero login, zero tracking): https://jobs.samzoloth.com

Reply with any company or custom career board you want added next.
