#!/usr/bin/env python3
"""Render 4 Ayo-style dark-mode 1200x675 receipt cards directly from data/dataset.json."""
import json, os, subprocess

ROOT = "/Users/samzoloth/Projects/job-audit"
OUT = os.path.join(ROOT, "assets", "cards")
os.makedirs(OUT, exist_ok=True)

ds = json.load(open(os.path.join(ROOT, "data", "dataset.json")))
companies = ds["companies"]
total_jobs = ds["totalJobs"]
n_cos = len(companies)
total_stale = sum(c["stale90_364Count"] for c in companies)
total_evg = sum(c["evergreen365Count"] for c in companies)
total_repost = sum(c["repostedCount"] for c in companies)

def esc(s):
    return str(s).replace("&", "&amp;").replace("<", "&lt;").replace(">", "&gt;")

def wrap_svg(body, footer_left="Source: Public Greenhouse, Ashby &amp; Lever JSON · SHA-256 verified", footer_right="jobs.samzoloth.com"):
    return f'''<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="675" viewBox="0 0 1200 675">
  <rect width="1200" height="675" fill="#0e0e0d"/>
  <rect x="36" y="36" width="1128" height="603" rx="20" fill="#161614" stroke="#2c2a26" stroke-width="2"/>
  {body}
  <line x1="80" y1="575" x2="1120" y2="575" stroke="#2c2a26" stroke-width="1.5"/>
  <text x="80" y="610" font-family="Menlo, Monaco, monospace" font-size="16" fill="#8f8a80">{footer_left}</text>
  <rect x="915" y="586" width="205" height="34" rx="8" fill="#f5d547"/>
  <text x="1017" y="609" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="17" fill="#0e0e0d">{footer_right}</text>
</svg>'''

# Card 1: Headline overview
c1 = wrap_svg(f'''
  <text x="80" y="105" font-family="Menlo, Monaco, monospace" font-size="18" fill="#8f8a80">// public ATS audit · {esc(ds["generatedAt"][:10])}</text>
  <text x="80" y="175" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="52" fill="#f5f3ee">I audited {total_jobs:,} live tech jobs</text>
  <text x="80" y="225" font-family="Helvetica, Arial, sans-serif" font-size="28" fill="#a8a298">across {n_cos} companies straight from their public ATS JSON.</text>

  <rect x="80" y="275" width="320" height="230" rx="14" fill="#1f1e1b" stroke="#2f2d28"/>
  <text x="110" y="325" font-family="Menlo, Monaco, monospace" font-size="16" fill="#f49c8a">STALE (90–364 DAYS)</text>
  <text x="110" y="405" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="64" fill="#f5d547">{total_stale:,}</text>
  <text x="110" y="455" font-family="Helvetica, Arial, sans-serif" font-size="19" fill="#a8a298">{round(total_stale/total_jobs*100)}% of all live postings</text>
  <text x="110" y="482" font-family="Helvetica, Arial, sans-serif" font-size="19" fill="#a8a298">stuck past 90 days</text>

  <rect x="440" y="275" width="320" height="230" rx="14" fill="#1f1e1b" stroke="#2f2d28"/>
  <text x="470" y="325" font-family="Menlo, Monaco, monospace" font-size="16" fill="#93b8ff">EVERGREEN (365+ DAYS)</text>
  <text x="470" y="405" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="64" fill="#f5f3ee">{total_evg:,}</text>
  <text x="470" y="455" font-family="Helvetica, Arial, sans-serif" font-size="19" fill="#a8a298">continuous-hiring</text>
  <text x="470" y="482" font-family="Helvetica, Arial, sans-serif" font-size="19" fill="#a8a298">pipeline reqs</text>

  <rect x="800" y="275" width="320" height="230" rx="14" fill="#1f1e1b" stroke="#2f2d28"/>
  <text x="830" y="325" font-family="Menlo, Monaco, monospace" font-size="16" fill="#f5d547">REFRESHED REQS</text>
  <text x="830" y="405" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="64" fill="#f5f3ee">{total_repost:,}</text>
  <text x="830" y="455" font-family="Helvetica, Arial, sans-serif" font-size="19" fill="#a8a298">Greenhouse roles updated</text>
  <text x="830" y="482" font-family="Helvetica, Arial, sans-serif" font-size="19" fill="#a8a298">60+ days after publish</text>
''')

# Card 2: Top stale boards bar chart (SpaceX, Anduril, Databricks, OpenAI, Anthropic, Stripe)
top_stale = sorted(companies, key=lambda c: -c["stale90_364Count"])[:6]
max_s = top_stale[0]["stale90_364Count"]
bars2 = []
for i, c in enumerate(top_stale):
    y = 215 + i * 56
    w = max(40, int((c["stale90_364Count"] / max_s) * 560))
    pct = round(c["stale90_364Count"] / c["jobsCount"] * 100)
    bars2.append(f'''
  <text x="80" y="{y+24}" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="22" fill="#f5f3ee">{esc(c["name"])}</text>
  <rect x="260" y="{y}" width="560" height="34" rx="7" fill="#242320"/>
  <rect x="260" y="{y}" width="{w}" height="34" rx="7" fill="#f5d547"/>
  <text x="840" y="{y+24}" font-family="Menlo, Monaco, monospace" font-size="19" fill="#f5f3ee">{c["stale90_364Count"]:,} stale ({pct}% of {c["jobsCount"]:,})</text>
''')

c2 = wrap_svg(f'''
  <text x="80" y="100" font-family="Menlo, Monaco, monospace" font-size="18" fill="#f49c8a">// stale roles (open 90–364 days, excluding 1yr+ evergreen)</text>
  <text x="80" y="162" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="42" fill="#f5f3ee">Where roles sit longest before you apply</text>
  {"".join(bars2)}
''')

# Card 3: Rubber-band salary spreads
wide = [c for c in companies if c.get("maxBandSpreadPct") and c["maxBandSpreadPct"] >= 100]
wide.sort(key=lambda c: -c["maxBandSpreadPct"])
wide = wide[:5]
rows3 = []
for i, c in enumerate(wide):
    y = 225 + i * 64
    raw_ex = c.get("widestBandExample") or ""
    ex = raw_ex.rsplit(", ", 1)[0] + ")" if ", " in raw_ex and raw_ex.endswith(")") else raw_ex
    if len(ex) > 64:
        ex = ex[:61] + "..."
    rows3.append(f'''
  <rect x="80" y="{y-28}" width="1040" height="50" rx="10" fill="#1f1e1b"/>
  <text x="104" y="{y+5}" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="21" fill="#f5f3ee">{esc(c["name"])}</text>
  <text x="270" y="{y+5}" font-family="Menlo, Monaco, monospace" font-size="16" fill="#a8a298">{esc(ex)}</text>
  <rect x="975" y="{y-17}" width="125" height="28" rx="6" fill="#3a1d17"/>
  <text x="1037" y="{y+3}" text-anchor="middle" font-family="Menlo, Monaco, monospace" font-weight="bold" font-size="16" fill="#f49c8a">+{c["maxBandSpreadPct"]}% wide</text>
''')

c3 = wrap_svg(f'''
  <text x="80" y="100" font-family="Menlo, Monaco, monospace" font-size="18" fill="#f5d547">// pay transparency vs. "rubber-band" ranges</text>
  <text x="80" y="162" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="42" fill="#f5f3ee">Widest single-role salary spreads in ATS JSON</text>
  {"".join(rows3)}
''')

# Card 4: Cleanest boards (positive shoutout!)
clean = [c for c in companies if c.get("isCleanBoard")]
clean.sort(key=lambda c: (c["stale90_364Count"] / max(1, c["jobsCount"]), -c["jobsCount"]))
clean = clean[:6]
rows4 = []
for i, c in enumerate(clean):
    y = 215 + i * 56
    pct = round(c["stale90_364Count"] / max(1, c["jobsCount"]) * 100)
    rows4.append(f'''
  <rect x="80" y="{y-26}" width="1040" height="44" rx="10" fill="#18271e" stroke="#254230"/>
  <text x="104" y="{y+3}" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="21" fill="#f5f3ee">{esc(c["name"])}</text>
  <text x="310" y="{y+3}" font-family="Menlo, Monaco, monospace" font-size="17" fill="#7fd4a0">{c["stale90_364Count"]} stale ({pct}%) · {c["evergreen365Count"]} evergreen</text>
  <text x="760" y="{y+3}" font-family="Menlo, Monaco, monospace" font-size="17" fill="#f5f3ee">{c["jobsCount"]} roles · {c["usCompDisclosedPct"]}% US pay</text>
''')

c4 = wrap_svg(f'''
  <text x="80" y="100" font-family="Menlo, Monaco, monospace" font-size="18" fill="#7fd4a0">// verified clean boards (&lt;15% stale · 85%+ US pay disclosed)</text>
  <text x="80" y="162" font-family="Helvetica, Arial, sans-serif" font-weight="bold" font-size="42" fill="#f5f3ee">The cleanest hiring boards in the dataset</text>
  {"".join(rows4)}
''')

cards = [
    ("01-overview", c1),
    ("02-stale-boards", c2),
    ("03-wide-salary-bands", c3),
    ("04-clean-boards", c4),
]

for name, svg in cards:
    svg_path = os.path.join(OUT, f"{name}.svg")
    png_path = os.path.join(OUT, f"{name}.png")
    with open(svg_path, "w") as f:
        f.write(svg)
    subprocess.run(["sips", "-s", "format", "png", svg_path, "--out", png_path], check=True, stdout=subprocess.DEVNULL)
    print(f"Rendered {png_path} ({os.path.getsize(png_path)//1024} KB)")
