import type { BakedDataset, CompanyAudit, VerifiedFinding } from "../domain/types.js";
import { assertValidReceipt } from "../verifier/audit.js";

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function summarizeCompany(c: CompanyAudit): string {
  const parts: string[] = [];
  if (c.stale90_364Count > 0) {
    const pct = c.jobsCount > 0 ? Math.round((c.stale90_364Count / c.jobsCount) * 100) : 0;
    parts.push(`<b>${c.stale90_364Count}</b> stale 90–364d (${pct}%)`);
  } else {
    parts.push(`<b>0</b> stale roles`);
  }
  if (c.evergreen365Count > 0) {
    parts.push(`<b>${c.evergreen365Count}</b> evergreen 1yr+`);
  }
  if (c.usCompDisclosedPct !== null) {
    parts.push(`US pay <b>${c.usCompDisclosedPct}%</b>`);
  }
  if (c.maxBandSpreadPct !== null && c.maxBandSpreadPct >= 50) {
    parts.push(`bands up to <b>${c.maxBandSpreadPct}%</b>`);
  }
  return parts.join(" · ");
}

function renderCompanyRow(c: CompanyAudit): string {
  const badge = c.isCleanBoard
    ? `<span class="w ok">Clean board</span>`
    : c.stale90_364Count >= 25
      ? `<span class="w trap">${c.stale90_364Count} stale</span>`
      : c.stale90_364Count > 0
        ? `<span class="w warn">${c.stale90_364Count} stale</span>`
        : c.evergreen365Count > 0
          ? `<span class="w info">${c.evergreen365Count} evergreen</span>`
          : `<span class="w ok">Fresh</span>`;

  const lines: string[] = [];
  lines.push(
    `<p class="how"><b>${c.jobsCount}</b> live roles on <code>${esc(c.provider)}</code> (${c.usJobsCount} US). ` +
      `<b>${c.stale90_364Count}</b> stale (90–364d) · <b>${c.evergreen365Count}</b> evergreen pipelines (365d+).</p>`
  );
  if (c.oldestStaleDays !== null && c.oldestStaleTitle) {
    lines.push(
      `<p class="how">Oldest stale req: <a href="${esc(c.oldestStaleUrl ?? c.boardUrl)}" rel="noopener" target="_blank">${esc(c.oldestStaleTitle)}</a> (<b>${c.oldestStaleDays} days</b>).</p>`
    );
  } else if (c.oldestJobDays !== null && c.oldestJobTitle) {
    lines.push(
      `<p class="how">Oldest open req: <a href="${esc(c.oldestJobUrl ?? c.boardUrl)}" rel="noopener" target="_blank">${esc(c.oldestJobTitle)}</a> (<b>${c.oldestJobDays} days</b>).</p>`
    );
  }
  if (c.repostedCount > 0) {
    lines.push(
      `<p class="how"><b>${c.repostedCount}</b> roles were refreshed 60+ days after first publish.</p>`
    );
  }
  if (c.widestBandExample) {
    lines.push(
      `<p class="how">Salary spread: median <b>${c.medianBandSpreadPct ?? 0}%</b>, widest: ${esc(c.widestBandExample)}.</p>`
    );
  }
  const pledgeCount = c.aiPledgeCount ?? 0;
  if (pledgeCount > 0) {
    lines.push(
      `<p class="how"><b>${pledgeCount}</b> ${pledgeCount === 1 ? "posting states" : "postings state"} a restriction on AI use in hiring.</p>`
    );
  }
  const checked = esc(c.receipt.fetchedAt.replace("T", " ").slice(0, 16) + " UTC");
  const hashShort = esc(c.receipt.sha256.slice(0, 12));
  const slug = esc(c.slug);

  return `<li data-k="${esc(c.provider)}" data-how="${esc(c.tags.join(" "))}"><details data-id="${slug}"><summary><span class="s">${esc(c.name)}</span>${badge}<span class="d">${summarizeCompany(c)}</span></summary>`
    + `<div class="more">${lines.join("")}<div class="acts"><a class="go" href="${esc(c.boardUrl)}" rel="noopener" target="_blank">Careers page</a><a class="rcpt" href="${esc(c.receipt.relPath)}" rel="noopener" target="_blank">JSON receipt (${hashShort})</a><button type="button" class="rcpt copy" data-copy-link="${slug}">Copy scorecard link</button></div><p class="meta"><span>Source: ${esc(c.provider)} API</span><span>Checked ${checked}</span></p></div></details></li>`;
}

function renderTrapRow(t: VerifiedFinding): string {
  const hashShort = esc(t.receipt.sha256.slice(0, 12));
  const checked = esc(t.receipt.fetchedAt.replace("T", " ").slice(0, 16) + " UTC");
  const badgeClass = t.kind === "evergreen-pipeline" ? "info" : "trap";
  const badgeLabel =
    t.kind === "evergreen-pipeline"
      ? "Evergreen"
      : t.kind === "reposted-req"
        ? "Refreshed"
        : t.kind === "wide-comp-band"
          ? "Wide band"
          : t.kind === "missing-us-comp"
            ? "No US pay"
            : "Stale";
  return `<li data-k="${esc(t.slug)} ${esc(t.kind)}" data-trap><details><summary><span class="s">${esc(t.company)}</span><span class="w ${badgeClass}">${badgeLabel}</span><span class="d">${esc(t.headline)}</span></summary>`
    + `<div class="more"><p class="how">${esc(t.detail)}</p><div class="acts"><a class="go" href="${esc(t.jobUrl)}" rel="noopener" target="_blank">View posting</a><a class="rcpt" href="${esc(t.receipt.relPath)}" rel="noopener" target="_blank">JSON receipt (${hashShort})</a></div><p class="meta"><span>Flag: ${esc(t.kind)}</span><span>Checked ${checked}</span></p></div></details></li>`;
}

// Plain ES5 syntax on purpose: works in old in-app webviews (X, LinkedIn, iOS).
const CLIENT_ES5 = `(function () {
  var groupsEl = document.getElementById('groups');
  if (!groupsEl) return;
  var res = document.getElementById('list');
  var more = document.getElementById('more');
  var sep = document.getElementById('sep');
  var q = document.getElementById('q');
  var chips = document.getElementById('chips');
  var empty = document.getElementById('empty');
  var clear = document.getElementById('clear');
  var sections = [].slice.call(groupsEl.querySelectorAll('.grp'));
  var mainUl = groupsEl.querySelector('.grp[data-key="companies"] ul');
  var how = 'all';
  var OTHERS = 6;
  var linkedSlug = readCompanySlug();
  var linkedRow = null;

  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }

  function readCompanySlug() {
    var match = window.location.search.slice(1).match(/(?:^|&)company=([^&]+)/);
    if (!match) return '';
    try { return decodeURIComponent(match[1]).toLowerCase(); } catch (e) { return ''; }
  }

  function replaceCompanyUrl(slug) {
    var loc = window.location;
    var path = loc.pathname + (slug ? '?company=' + encodeURIComponent(slug) : '');
    try { window.history.replaceState(null, '', path); } catch (e) {}
    var origin = loc.origin && loc.origin !== 'null' ? loc.origin : loc.protocol + '//' + loc.host;
    return origin + path;
  }

  function exitCompanyLink() {
    linkedRow = null;
    if (readCompanySlug()) replaceCompanyUrl('');
  }

  var rows = [].slice.call(groupsEl.querySelectorAll('li'));
  rows.forEach(function (li) {
    li._home = !mainUl || li.hasAttribute('data-trap') ? li.parentNode : mainUl;
    li._tags = (li.getAttribute('data-how') || '').split(' ');
    li._details = li.querySelector('details');
    var slug = li._details.getAttribute('data-id') || '';
    var name = li.querySelector('.s');
    var d = li.querySelector('.d');
    li._store = norm((name ? name.textContent : '') + ' ' + slug + ' ' + li.getAttribute('data-k'));
    li._text = li._store + norm(d ? d.textContent : '');
    if (linkedSlug && slug.toLowerCase() === linkedSlug) linkedRow = li;
  });

  function apply(fromSearch) {
    var term = norm(q.value);
    if (linkedRow || term) {
      var hits = [];
      var rest = [];
      if (linkedRow) {
        hits.push(linkedRow);
      } else {
        var byStore = rows.some(function (li) { return li._store.indexOf(term) >= 0; });
        rows.forEach(function (li) { ((byStore ? li._store : li._text).indexOf(term) >= 0 ? hits : rest).push(li); });
      }
      var others = hits.length < 3 ? rest.slice(0, OTHERS) : [];
      rows.forEach(function (li) { li.hidden = true; li._home.appendChild(li); });
      hits.forEach(function (li) { li.hidden = false; res.appendChild(li); });
      others.forEach(function (li) { li.hidden = false; more.appendChild(li); });
      groupsEl.hidden = true;
      res.hidden = !hits.length;
      more.hidden = sep.hidden = !others.length;
      empty.hidden = !!hits.length;
      if (!hits.length) empty.textContent = 'Nothing on this list for "' + q.value.trim() + '". Paste its job URL above to check live.';
      var one = hits.length === 1 ? hits[0]._details : null;
      if (fromSearch) rows.forEach(function (li) { if (li._details !== one) li._details.open = false; });
      if (one) one.open = true;
    } else {
      var any = false;
      rows.forEach(function (li) {
        li.hidden = !(how === 'all' || li._tags.indexOf(how) >= 0);
        li._home.appendChild(li);
        if (!li.hidden) any = true;
      });
      sections.forEach(function (s) {
        var ul = s.querySelector('ul');
        s.hidden = ![].some.call(ul.children, function (li) { return !li.hidden; });
      });
      groupsEl.hidden = !any;
      res.hidden = true;
      more.hidden = true;
      sep.hidden = true;
      empty.hidden = true;
      if (fromSearch) rows.forEach(function (li) { li._details.open = false; });
    }
    if (clear) clear.hidden = !q.value;
    if (chips) chips.hidden = !!(term || linkedRow);
  }

  q.addEventListener('input', function () { exitCompanyLink(); apply(true); });
  q.addEventListener('keydown', function (e) { if (e.key === 'Enter') q.blur(); });
  if (clear) clear.addEventListener('click', function () {
    q.value = '';
    exitCompanyLink();
    apply(true);
    q.focus();
  });

  if (chips) {
    chips.hidden = false;
    chips.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('button') : null;
      if (!b) return;
      var pick = b.getAttribute('data-how');
      how = how === pick ? 'all' : pick;
      [].forEach.call(chips.querySelectorAll('button'), function (x) {
        x.setAttribute('aria-pressed', String(x.getAttribute('data-how') === how));
      });
      apply(false);
    });
  }

  function onToggle(e) {
    var d = e.target;
    if (!d.open || d.className === 'tbox') return;
    rows.forEach(function (li) { if (li._details !== d && li._details.open) li._details.open = false; });
  }

  function onCopyLink(e) {
    var button = e.target;
    var slug = button.getAttribute && button.getAttribute('data-copy-link');
    if (!slug) return;
    var url = replaceCompanyUrl(slug);
    function copyManually() {
      var actions = button.parentNode;
      var input = actions.querySelector('.share-url');
      if (!input) {
        input = document.createElement('input');
        input.className = 'share-url';
        input.readOnly = true;
        input.setAttribute('aria-label', 'Scorecard link');
        actions.appendChild(input);
      }
      input.value = url;
      input.focus();
      input.select();
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(function () {
        button.textContent = 'Link copied';
        window.setTimeout(function () { button.textContent = 'Copy scorecard link'; }, 2000);
      }, copyManually);
    } else {
      copyManually();
    }
  }

  [groupsEl, res, more].forEach(function (el) {
    if (!el) return;
    el.addEventListener('toggle', onToggle, true);
    el.addEventListener('click', onCopyLink);
  });
  document.documentElement.className += ' js';

  // Instant URL grader (/api/check)
  var form = document.getElementById('gradeForm');
  var urlIn = document.getElementById('jobUrl');
  var out = document.getElementById('gradeOut');
  if (form && urlIn && out) {
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var val = (urlIn.value || '').trim();
      if (!val) return;
      out.hidden = false;
      out.className = 'grade';
      out.textContent = 'Checking live ATS JSON...';
      fetch('/api/check?url=' + encodeURIComponent(val))
        .then(function (r) { return r.json(); })
        .then(function (d) {
          if (!d.ok) {
            out.className = 'grade err';
            out.textContent = d.error || 'Could not inspect that URL.';
            return;
          }
          var cls = d.verdict === 'Fresh' ? 'ok' : (d.verdict === 'Evergreen Pipeline' ? 'info' : 'trap');
          out.className = 'grade';
          while (out.firstChild) out.removeChild(out.firstChild);

          var hdr = document.createElement('div');
          hdr.className = 'gh';
          var st = document.createElement('strong');
          st.textContent = d.title || 'Untitled role';
          var bd = document.createElement('span');
          bd.className = 'w ' + cls;
          bd.textContent = d.verdict || '';
          hdr.appendChild(st);
          hdr.appendChild(bd);
          if (d.aiPledgeText) {
            var pledge = document.createElement('span');
            pledge.className = 'w info';
            pledge.textContent = 'AI pledge';
            hdr.appendChild(pledge);
          }
          out.appendChild(hdr);

          var p1 = document.createElement('p');
          p1.className = 'how';
          p1.textContent = d.summary || '';
          out.appendChild(p1);

          if (d.salaryText) {
            var p2 = document.createElement('p');
            p2.className = 'how';
            p2.textContent = 'Pay range: ' + d.salaryText;
            out.appendChild(p2);
          }
          if (d.aiPledgeText) {
            var policy = document.createElement('p');
            policy.className = 'how';
            policy.textContent = 'Posting says: “' + d.aiPledgeText + '”';
            out.appendChild(policy);
          }

          var meta = document.createElement('p');
          meta.className = 'meta';
          var sp = document.createElement('span');
          sp.textContent = 'Board: ' + (d.companyStats || '');
          var lk = document.createElement('a');
          lk.href = d.sourceUrl;
          lk.target = '_blank';
          lk.rel = 'noopener';
          lk.textContent = 'Live ATS JSON';
          meta.appendChild(sp);
          meta.appendChild(lk);
          out.appendChild(meta);
        })
        .catch(function () {
          out.className = 'grade err';
          out.textContent = 'Live check unavailable offline. Works on the deployed URL.';
        });
    });
  }

  if (linkedRow) q.value = linkedRow._details.getAttribute('data-id');
  apply(false);
  if (linkedRow && linkedRow._details.scrollIntoView) linkedRow._details.scrollIntoView();
})();`;

export function bakeHtml(dataset: BakedDataset): string {
  for (const c of dataset.companies) {
    assertValidReceipt(c.receipt, c.slug);
  }
  for (const t of dataset.traps) {
    assertValidReceipt(t.receipt, t.id);
  }

  const sortedCompanies = [...dataset.companies].sort(
    (a, b) => b.stale90_364Count - a.stale90_364Count || b.jobsCount - a.jobsCount
  );

  const companyRows = sortedCompanies.map(renderCompanyRow).join("\n");
  const trapRows = dataset.traps.map(renderTrapRow).join("\n");
  const checkedDate = esc(dataset.generatedAt.slice(0, 10));
  const aiPledgeChip = dataset.companies.some((c) => c.tags.includes("ai-pledge"))
    ? `\n    <button type="button" data-how="ai-pledge" aria-pressed="false">AI pledge</button>`
    : "";

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Job Board Audit — Public ATS Receipts</title>
<meta name="description" content="${dataset.totalJobs.toLocaleString("en-US")} live roles across ${dataset.companies.length} tech companies audited directly from public Greenhouse, Ashby, and Lever JSON.">
<link rel="canonical" href="https://jobs.samzoloth.com/">
<meta property="og:type" content="website">
<meta property="og:url" content="https://jobs.samzoloth.com/">
<meta property="og:title" content="Job Board Audit — ${dataset.totalJobs.toLocaleString("en-US")} live tech jobs audited">
<meta property="og:description" content="Stale roles (90–364d), evergreen pipelines, and salary-band spreads across ${dataset.companies.length} tech companies, straight from public ATS JSON with SHA-256 receipts.">
<meta property="og:image" content="https://jobs.samzoloth.com/og.png">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="675">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="Job Board Audit — ${dataset.totalJobs.toLocaleString("en-US")} live tech jobs audited">
<meta name="twitter:description" content="Check any Greenhouse, Ashby, or Lever job URL before you apply.">
<meta name="twitter:image" content="https://jobs.samzoloth.com/og.png">
<meta name="color-scheme" content="light dark">
<style>
:root{--canvas:#f4f2ed;--surface:#fff;--ink:#171614;--muted:#625e57;--trapbg:#f8e7e2;--trapink:#9b2c1a;--warnbg:#f7efd8;--warnink:#7c5600;--infobg:#e5ecf8;--infoink:#1d428a;--okbg:#e3f1e8;--okink:#1c5f36;--line:#e8e4dc;--chip:#e9e6df;--accent:#2f4cf5}
@media(prefers-color-scheme:dark){:root{--canvas:#121211;--surface:#1c1b19;--ink:#f0ede6;--muted:#a39d93;--trapbg:#3a1d17;--trapink:#f49c8a;--warnbg:#332910;--warnink:#f0cc75;--infobg:#18263f;--infoink:#93b8ff;--okbg:#162e20;--okink:#7fd4a0;--line:#2b2926;--chip:#262421;--accent:#6c86ff}}
*{box-sizing:border-box}
[hidden]{display:none !important}
.search input::-webkit-search-cancel-button{-webkit-appearance:none}
body{margin:0;background:var(--canvas);color:var(--ink);font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:660px;margin:0 auto;padding:24px 16px 56px}
h1{margin:0 0 4px;font-size:24px;letter-spacing:-.02em}
.sub{margin:0 0 16px;color:var(--muted);font-size:14px}
.grader{display:flex;gap:8px;margin:0 0 10px}
.grader input{flex:1;min-width:0;padding:11px 12px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--ink);font:inherit;outline:none}
.grader input:focus{border-color:var(--accent)}
.grader button{border:0;border-radius:12px;padding:0 15px;background:var(--ink);color:var(--surface);font:600 14px/1 inherit;cursor:pointer;white-space:nowrap}
.grade{margin:0 0 14px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--surface);font-size:14px}
.grade.err{border-color:var(--trapink);color:var(--trapink)}
.gh{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:8px;margin:0 0 8px}
.search{position:relative;margin:0 0 12px}
.search input{width:100%;padding:12px 38px 12px 14px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--ink);font:inherit;outline:none}
.search input:focus{border-color:var(--accent)}
.clear{position:absolute;right:8px;top:50%;transform:translateY(-50%);border:0;background:transparent;color:var(--muted);font-size:18px;padding:4px 8px;cursor:pointer}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 18px}
.chips button{border:0;border-radius:999px;padding:6px 12px;background:var(--chip);color:var(--ink);font:13px/1.2 inherit;cursor:pointer}
.chips button[aria-pressed="true"]{background:var(--ink);color:var(--surface)}
h2{margin:18px 0 8px;font-size:13px;text-transform:uppercase;letter-spacing:.05em;color:var(--muted)}
.list{list-style:none;margin:0;padding:0;background:var(--surface);border:1px solid var(--line);border-radius:14px;overflow:hidden}
.list li{border-top:1px solid var(--line)}
.list li:first-child{border-top:0}
details>summary{list-style:none;display:grid;grid-template-columns:1fr auto 16px;gap:4px 8px;padding:13px 14px;cursor:pointer;align-items:center}
details>summary::-webkit-details-marker{display:none}
.s{font-weight:600}
.d{grid-column:1 / -1;grid-row:2;color:var(--muted);font-size:14px}
.d b{color:var(--ink);font-weight:600}
.w{font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;white-space:nowrap}
.w.trap{background:var(--trapbg);color:var(--trapink)}
.w.warn{background:var(--warnbg);color:var(--warnink)}
.w.info{background:var(--infobg);color:var(--infoink)}
.w.ok{background:var(--okbg);color:var(--okink)}
.list summary::after{content:"";grid-column:3;grid-row:1;width:8px;height:8px;border-right:1.5px solid var(--muted);border-bottom:1.5px solid var(--muted);transform:rotate(45deg);transition:transform .15s}
.list details[open]>summary::after{transform:rotate(-135deg)}
details[data-id]{scroll-margin-top:16px}
.more{padding:0 14px 14px;font-size:14px}
.how{margin:0 0 8px;color:var(--ink)}
.how a{color:var(--accent)}
.acts{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 8px}
.go,.rcpt{display:inline-block;padding:8px 12px;border-radius:9px;text-decoration:none;font-size:13px;font-weight:600}
.go{background:var(--ink);color:var(--surface)}
.rcpt{background:var(--chip);color:var(--ink)}
.copy{display:none;border:0;font-family:inherit;cursor:pointer}
.js .copy{display:inline-block}
.share-url{width:100%;padding:8px;border:1px solid var(--line);border-radius:9px;background:var(--surface);color:var(--ink);font:inherit}
.meta{margin:0;display:flex;justify-content:space-between;gap:12px;color:var(--muted);font-size:12px}
.meta a{color:var(--accent)}
.tbox>summary{padding:12px 2px;font-weight:600;cursor:pointer;color:var(--trapink)}
.sep{margin:18px 0 8px;font-size:13px;color:var(--muted)}
.empty{padding:24px;text-align:center;color:var(--muted)}
.foot{margin:28px 0 0;font-size:12px;color:var(--muted);text-align:center}
.foot a{color:var(--ink);font-weight:600;text-decoration:none}
</style>
</head>
<body>
<main>
  <h1>Job board audit</h1>
  <p class="sub">${dataset.totalJobs.toLocaleString("en-US")} live roles across ${dataset.companies.length} public ATS boards, checked ${checkedDate}. Separates <b>Stale (90–364d)</b> from <b>Evergreen Pipelines (1yr+)</b>. Every row links to its SHA-256 JSON receipt.</p>
  <form id="gradeForm" class="grader" autocomplete="off">
    <input id="jobUrl" type="url" placeholder="Paste any Greenhouse, Ashby, or Lever job URL to grade live...">
    <button type="submit">Grade URL</button>
  </form>
  <div id="gradeOut" class="grade" hidden></div>
  <div class="search">
    <input id="q" type="search" placeholder="Search ${dataset.companies.length} companies (e.g. openai, stripe, databricks, linear)" autocomplete="off">
    <button id="clear" class="clear" type="button" aria-label="Clear search" hidden>&times;</button>
  </div>
  <div class="chips" id="chips" hidden>
    <button type="button" data-how="stale" aria-pressed="false">Stale 90–364d</button>
    <button type="button" data-how="evergreen" aria-pressed="false">Evergreen 1yr+</button>
    <button type="button" data-how="reposted" aria-pressed="false">Refreshed reqs</button>
    <button type="button" data-how="wide-band" aria-pressed="false">Wide bands &ge;50%</button>
    <button type="button" data-how="no-comp" aria-pressed="false">Missing US pay</button>
    <button type="button" data-how="clean" aria-pressed="false">Clean boards</button>${aiPledgeChip}
  </div>
  <div class="groups" id="groups">
    <section class="grp" data-key="companies">
      <h2>Most stale roles first</h2>
      <ul class="list">
${companyRows}
      </ul>
    </section>
    <section class="grp tricks" data-key="traps">
      <details class="tbox" open><summary>What not to fall for (${dataset.traps.length} verified flags)</summary>
      <ul class="list">
${trapRows}
      </ul></details>
    </section>
  </div>
  <ul class="list" id="list" hidden></ul>
  <p class="sep" id="sep" hidden>Other audited companies</p>
  <ul class="list" id="more" hidden></ul>
  <p class="empty" id="empty" hidden></p>
  <p class="foot">Built by <a href="https://szoloth.com" target="_blank" rel="noopener">Sam Zoloth</a> &middot; Public Greenhouse, Ashby, and Lever JSON only &middot; Zero tracking, zero login</p>
</main>
<script>${CLIENT_ES5}</script>
</body>
</html>`;
}
