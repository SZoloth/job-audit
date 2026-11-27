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
  if (c.stale90Count > 0) {
    const pct = c.jobsCount > 0 ? Math.round((c.stale90Count / c.jobsCount) * 100) : 0;
    parts.push(`<b>${c.stale90Count}</b> roles open 90d+ (${pct}%)`);
  } else {
    parts.push(`<b>0</b> zombie roles`);
  }
  if (c.usCompDisclosedPct !== null) {
    parts.push(`US pay shown on <b>${c.usCompDisclosedPct}%</b>`);
  }
  if (c.maxBandSpreadPct !== null && c.maxBandSpreadPct >= 50) {
    parts.push(`bands up to <b>${c.maxBandSpreadPct}%</b> wide`);
  }
  return parts.join(" · ");
}

function renderCompanyRow(c: CompanyAudit, rank: number): string {
  assertValidReceipt(c.receipt, c.slug);
  const badge =
    c.stale180Count > 0
      ? `<span class="w trap">${c.stale180Count} open 180d+</span>`
      : c.stale90Count > 0
        ? `<span class="w warn">${c.stale90Count} open 90d+</span>`
        : `<span class="w ok">Fresh</span>`;

  const lines: string[] = [];
  lines.push(
    `<p class="how"><b>${c.jobsCount}</b> live roles on <code>${esc(c.provider)}</code> (${c.usJobsCount} US).` +
      (c.oldestJobDays !== null && c.oldestJobTitle
        ? ` Oldest open role: <a href="${esc(c.oldestJobUrl ?? c.boardUrl)}" rel="noopener" target="_blank">${esc(c.oldestJobTitle)}</a> (<b>${c.oldestJobDays} days</b>).`
        : "") +
      `</p>`
  );
  if (c.repostedCount > 0) {
    lines.push(
      `<p class="how"><b>${c.repostedCount}</b> roles were updated 60+ days after first publish (refreshed reqs).</p>`
    );
  }
  if (c.widestBandExample) {
    lines.push(
      `<p class="how">Salary spread: median <b>${c.medianBandSpreadPct ?? 0}%</b>, widest: ${esc(c.widestBandExample)}.</p>`
    );
  }
  const checked = esc(c.receipt.fetchedAt.replace("T", " ").slice(0, 16) + " UTC");
  const hashShort = esc(c.receipt.sha256.slice(0, 12));

  return `    <li data-id="${esc(c.slug)}" data-rank="${rank}" data-k="${esc(c.name.toLowerCase())} ${esc(c.slug)} ${esc(c.provider)}" data-how="${esc(c.tags.join(" "))}">
      <details><summary><span class="s">${esc(c.name)}</span>${badge}<i class="chev" aria-hidden="true"></i><span class="d">${summarizeCompany(c)}</span></summary>
      <div class="more">${lines.join("")}<div class="acts"><a class="go" href="${esc(c.boardUrl)}" rel="noopener" target="_blank">Careers page</a><a class="rcpt" href="${esc(c.receipt.relPath)}" rel="noopener" target="_blank">Raw JSON receipt (${hashShort})</a></div><p class="meta"><span>Source: ${esc(c.provider)} API</span><span>Checked ${checked}</span></p></div></details>
    </li>`;
}

function renderTrapRow(t: VerifiedFinding, rank: number): string {
  assertValidReceipt(t.receipt, t.id);
  const hashShort = esc(t.receipt.sha256.slice(0, 12));
  const checked = esc(t.receipt.fetchedAt.replace("T", " ").slice(0, 16) + " UTC");
  return `    <li data-id="${esc(t.id)}" data-rank="${rank}" data-k="${esc(t.company.toLowerCase())} ${esc(t.slug)} ${esc(t.kind)}" data-how="trap" data-trap="">
      <details><summary><span class="s">${esc(t.company)}</span><span class="w trap">Flag</span><i class="chev" aria-hidden="true"></i><span class="d">${esc(t.headline)}</span></summary>
      <div class="more"><p class="how">${esc(t.detail)}</p><div class="acts"><a class="go" href="${esc(t.jobUrl)}" rel="noopener" target="_blank">View posting</a><a class="rcpt" href="${esc(t.receipt.relPath)}" rel="noopener" target="_blank">Raw JSON (${hashShort})</a></div><p class="meta"><span>Flag: ${esc(t.kind)}</span><span>Checked ${checked}</span></p></div></details>
    </li>`;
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

  function norm(s) { return String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, ''); }

  var rows = [].slice.call(groupsEl.querySelectorAll('li'));
  rows.sort(function (a, b) { return Number(a.getAttribute('data-rank')) - Number(b.getAttribute('data-rank')); });

  rows.forEach(function (li) {
    li._home = !mainUl || li.hasAttribute('data-trap') ? li.parentNode : mainUl;
    li._tags = (li.getAttribute('data-how') || '').split(' ');
    var d = li.querySelector('.d');
    li._text = norm(li.getAttribute('data-k') + ' ' + (d ? d.textContent : ''));
    li._store = norm(li.getAttribute('data-k'));
  });

  function apply(fromSearch) {
    var term = norm(q.value);
    if (term) {
      var byStore = rows.some(function (li) { return li._store.indexOf(term) >= 0; });
      var hits = [];
      var rest = [];
      rows.forEach(function (li) { ((byStore ? li._store : li._text).indexOf(term) >= 0 ? hits : rest).push(li); });
      var others = hits.length < 3 ? rest.slice(0, OTHERS) : [];
      rows.forEach(function (li) { li.hidden = true; li._home.appendChild(li); });
      hits.forEach(function (li) { li.hidden = false; res.appendChild(li); });
      others.forEach(function (li) { li.hidden = false; more.appendChild(li); });
      groupsEl.hidden = true;
      res.hidden = !hits.length;
      more.hidden = sep.hidden = !others.length;
      empty.hidden = !!hits.length;
      if (!hits.length) empty.textContent = 'Nothing on this list for "' + q.value.trim() + '".';
      var one = hits.length === 1 ? hits[0].querySelector('details') : null;
      rows.forEach(function (li) { var d = li.querySelector('details'); if (d !== one && fromSearch) d.open = false; });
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
      if (fromSearch) rows.forEach(function (li) { li.querySelector('details').open = false; });
    }
    if (clear) clear.hidden = !q.value;
    if (chips) chips.hidden = !!term;
  }

  q.addEventListener('input', function () { apply(true); });
  q.addEventListener('keydown', function (e) { if (e.key === 'Enter') q.blur(); });
  if (clear) clear.addEventListener('click', function () { q.value = ''; apply(true); q.focus(); });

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
    rows.forEach(function (li) { var x = li.querySelector('details'); if (x !== d) x.open = false; });
  }

  [groupsEl, res, more].forEach(function (el) {
    if (el) el.addEventListener('toggle', onToggle, true);
  });

  apply(false);
})();`;

export function bakeHtml(dataset: BakedDataset): string {
  for (const c of dataset.companies) {
    assertValidReceipt(c.receipt, c.slug);
  }
  for (const t of dataset.traps) {
    assertValidReceipt(t.receipt, t.id);
  }

  const sortedCompanies = [...dataset.companies].sort(
    (a, b) => b.stale90Count - a.stale90Count || b.jobsCount - a.jobsCount
  );

  const companyRows = sortedCompanies.map((c, idx) => renderCompanyRow(c, idx + 1)).join("\n");
  const trapRows = dataset.traps.map((t, idx) => renderTrapRow(t, 1000 + idx)).join("\n");
  const checkedDate = esc(dataset.generatedAt.slice(0, 10));

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>Job Board Audit — Public ATS Receipts</title>
<meta name="description" content="Zombie roles, reposted reqs, and salary-band transparency audited directly from public Greenhouse, Ashby, and Lever JSON boards.">
<meta name="color-scheme" content="light dark">
<style>
:root{--canvas:#f4f2ed;--surface:#fff;--ink:#171614;--muted:#625e57;--trapbg:#f8e7e2;--trapink:#9b2c1a;--warnbg:#f7efd8;--warnink:#7c5600;--okbg:#e3f1e8;--okink:#1c5f36;--line:#e8e4dc;--chip:#e9e6df;--accent:#2f4cf5}
@media(prefers-color-scheme:dark){:root{--canvas:#121211;--surface:#1c1b19;--ink:#f0ede6;--muted:#a39d93;--trapbg:#3a1d17;--trapink:#f49c8a;--warnbg:#332910;--warnink:#f0cc75;--okbg:#162e20;--okink:#7fd4a0;--line:#2b2926;--chip:#262421;--accent:#6c86ff}}
*{box-sizing:border-box}
body{margin:0;background:var(--canvas);color:var(--ink);font:15px/1.45 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;-webkit-font-smoothing:antialiased}
main{max-width:660px;margin:0 auto;padding:24px 16px 56px}
h1{margin:0 0 4px;font-size:24px;letter-spacing:-.02em}
.sub{margin:0 0 18px;color:var(--muted);font-size:14px}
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
.d{grid-column:1 / -1;color:var(--muted);font-size:14px}
.d b{color:var(--ink);font-weight:600}
.w{font-size:12px;font-weight:600;padding:2px 8px;border-radius:999px;white-space:nowrap}
.w.trap{background:var(--trapbg);color:var(--trapink)}
.w.warn{background:var(--warnbg);color:var(--warnink)}
.w.ok{background:var(--okbg);color:var(--okink)}
.chev{width:8px;height:8px;border-right:1.5px solid var(--muted);border-bottom:1.5px solid var(--muted);transform:rotate(45deg);transition:transform .15s}
details[open]>summary .chev{transform:rotate(-135deg)}
.more{padding:0 14px 14px;font-size:14px}
.how{margin:0 0 10px;color:var(--ink)}
.how a{color:var(--accent)}
.acts{display:flex;flex-wrap:wrap;gap:8px;margin:10px 0 8px}
.go,.rcpt{display:inline-block;padding:8px 12px;border-radius:9px;text-decoration:none;font-size:13px;font-weight:600}
.go{background:var(--ink);color:var(--surface)}
.rcpt{background:var(--chip);color:var(--ink)}
.meta{margin:0;display:flex;justify-content:space-between;gap:12px;color:var(--muted);font-size:12px}
.tbox>summary{padding:12px 2px;font-weight:600;cursor:pointer;color:var(--trapink)}
.sep{margin:18px 0 8px;font-size:13px;color:var(--muted)}
.empty{padding:24px;text-align:center;color:var(--muted)}
.foot{margin:28px 0 0;font-size:12px;color:var(--muted);text-align:center}
</style>
</head>
<body>
<main>
  <h1>Job board audit</h1>
  <p class="sub">${dataset.totalJobs.toLocaleString("en-US")} live roles across ${dataset.companies.length} public ATS boards, checked ${checkedDate}. Every claim links to its raw SHA-256 JSON receipt.</p>
  <div class="search">
    <input id="q" type="search" placeholder="Search a company (e.g. stripe, openai, linear)" autocomplete="off">
    <button id="clear" class="clear" type="button" aria-label="Clear search" hidden>&times;</button>
  </div>
  <div class="chips" id="chips" hidden>
    <button type="button" data-how="zombie" aria-pressed="false">Zombie &gt;90d</button>
    <button type="button" data-how="reposted" aria-pressed="false">Reposted reqs</button>
    <button type="button" data-how="wide-band" aria-pressed="false">Wide bands &ge;50%</button>
    <button type="button" data-how="no-comp" aria-pressed="false">Missing US pay</button>
  </div>
  <div class="groups" id="groups">
    <section class="grp" data-key="companies">
      <h2>Most zombie roles first</h2>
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
  <p class="foot">Baked Data static audit &middot; Public Greenhouse, Ashby, and Lever JSON only &middot; Zero tracking, zero login</p>
</main>
<script>${CLIENT_ES5}</script>
</body>
</html>`;
}
