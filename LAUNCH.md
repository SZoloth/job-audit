# Launch Playbook — Job Board Audit

Live tool: `https://job-audit-preview.vercel.app`
Dataset verified: `2026-11-27` · **92 companies · 20,239 live roles** (Greenhouse, Ashby, Lever public JSON)

---

## 1. Two-minute vertical video script (Ayo format)

### Beat 1 — Hook (0:00–0:15)
> "Before you spend 45 minutes tailoring a résumé for a tech job, watch this. I pulled the raw public JSON behind 92 tech company job boards — over 20,000 live roles — to see which openings are actually fresh and which ones have been sitting there for months."

*On screen:* Grid of career pages (OpenAI, Anthropic, Stripe, Databricks, SpaceX, Linear).

### Beat 2 — The mechanism reveal (0:15–0:35)
> "Most tech companies run on Greenhouse, Ashby, or Lever. And all three expose public JSON feeds with fields you don't always see on LinkedIn: the exact `first_published` date, the `updated_at` timestamp, and structured salary bands."

*On screen:* Dark-mode JSON snippet highlighting `"first_published"`, `"updated_at"`, and `"summaryComponents"`.

### Beat 3 — Receipt #1: Stale vs. Evergreen (0:35–1:05)
> "When you actually diff those timestamps, two patterns jump out. First: some roles are genuine evergreen pipelines — Palantir has 184 roles open over a year, including a Forward Deployed Engineer req live for over 6,000 days. Fair enough, they hire for that continuously.
>
> The trickier bucket is roles sitting in the 90-to-364-day stale zone, or reqs that get refreshed months after first publish so they look brand new. Databricks has 306 roles open 90 to 364 days, and over 500 refreshed more than 60 days after first publish. SpaceX has 1,120 roles in that 90-to-364-day window. OpenAI has 237. Anthropic has 226."

*On screen:* Clean bar chart comparing Stale (90–364d) vs. Evergreen (1yr+) vs. Fresh (<90d), with raw SHA-256 receipt callouts.

### Beat 4 — Receipt #2: Pay transparency & rubber bands (1:05–1:30)
> "Second: salary bands. Some companies publish clean, narrow ranges. Others publish bands so wide they barely tell you the level — spreads over 120% to 200% between the bottom and top of a single posting at places like Anthropic, OpenAI, and Ramp. And a few major boards — like SpaceX, Stripe, and ElevenLabs — leave US pay ranges out of their public ATS JSON almost entirely."

*On screen:* Side-by-side JSON salary band spread comparison.

### Beat 5 — Receipt #3: The clean boards + utility handoff (1:30–2:00)
> "To be fair, several boards are spotless. Writer has 45 live roles, zero stale, zero evergreen, and 100% US pay disclosed. Zip, Lambda, Substack, and Peloton are right behind them.
>
> So I put all 92 companies into one fast page — no login, no ads, every single number links to its raw JSON receipt. And if your company isn't on the list, paste any Greenhouse, Ashby, or Lever job link at the top and it grades that exact role live in under a second. Link's right here. Tell me which companies you want added next."

*On screen:* Screen recording of searching `writer`, then pasting a live Ashby URL into the **Grade URL** box and watching the instant verdict appear.

---

## 2. X / LinkedIn Launch Post

### Post 1 (Hook + receipts)
I pulled the raw public ATS JSON behind 92 tech company job boards (20,239 live roles across Greenhouse, Ashby, and Lever) and built a free lookup tool to check a role before you apply.

A few things the raw timestamps show that LinkedIn hides:

1. **Stale (90–364d) vs. Evergreen (1yr+):** Palantir has 184 roles open 1yr+ (mostly continuous pipelines). The bigger trap is roles stuck in the 90–364 day zone or refreshed months later: SpaceX has 1,120 roles open 90–364d, Databricks has 306 (plus 500+ refreshed 60d+ after first publish), OpenAI has 237, and Anthropic has 226.
2. **Rubber-band pay ranges:** Several top AI boards disclose US pay on 95–100% of roles, but with single-role spreads above 120–200%. Meanwhile, boards like ElevenLabs, PostHog, SpaceX, and Stripe omit US pay from almost all of their public ATS JSON.
3. **The cleanest boards:** Writer (45 roles, 0 stale, 100% US pay), Zip (112 roles, 10% stale, 100% US pay), Substack (20 roles, 10% stale, 100% US pay), and Lambda (101 roles, 13% stale, 99% US pay).

### Post 2 (Tool + instant grader)
Every company row links directly to its timestamped SHA-256 JSON receipt.

You can also paste **any** Greenhouse, Ashby, or Lever job URL at the top to grade that exact role live (age in days, Fresh vs. Stale vs. Evergreen, refresh delta, and pay-band spread).

Try it here (zero login, zero tracking): https://job-audit-preview.vercel.app

Reply with any company or custom career board you want added next.
