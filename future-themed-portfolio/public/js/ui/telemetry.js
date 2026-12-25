// The telemetry view: headline tiles, the rating chart with Codeforces and LeetCode tabs,
// the LeetCode difficulty split and badges, and a card for each Codeforces account. The
// Codeforces ratings refresh from the public API once the page has loaded.

import { $, esc, fmt } from './util.js';
import { numHTML, initCounters } from './motion.js';
import { createChart } from './chart.js';

export const RANKS = [
  { from: 0, to: 1200, name: 'Newbie', cls: 'rk-newbie' },
  { from: 1200, to: 1400, name: 'Pupil', cls: 'rk-pupil' },
  { from: 1400, to: 1600, name: 'Specialist', cls: 'rk-specialist' },
  { from: 1600, to: 1900, name: 'Expert', cls: 'rk-expert' },
  { from: 1900, to: 2100, name: 'Candidate Master', cls: 'rk-cm' },
  { from: 2100, to: 2300, name: 'Master', cls: 'rk-master' },
  { from: 2300, to: 2400, name: 'International Master', cls: 'rk-master' },
  { from: 2400, to: 4000, name: 'Grandmaster', cls: 'rk-gm' },
];
const rankOf = (rating) => RANKS.find((r) => rating >= r.from && rating < r.to) || RANKS[0];
const SERIES_CLS = ['s-c0', 's-c1', 's-c2', 's-c3'];
const toPoints = (hist) => hist.map(([name, date, v]) => ({ name, t: Date.parse(`${date}T00:00:00Z`), v }));

function sparkPath(values) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const span = hi - lo || 1;
  const pts = values.map((v, i) => [values.length > 1 ? (i / (values.length - 1)) * 100 : 50, 28 - ((v - lo) / span) * 24]);
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(2)} ${y.toFixed(2)}`).join('');
  return { line, area: `${line}L100 30L0 30Z` };
}

export function initTelemetry({ stats, cfHistory, cfOtherHistory = {}, lcHistory, lcHandle = 'LeetCode' }) {
  const lc = stats.leetcode;
  const cf = stats.codeforces;
  const cc = stats.codechef;
  const accounts = cf.accounts?.length ? cf.accounts : [{ handle: cf.handle, rating: cf.rating, maxRating: cf.maxRating, rank: cf.rank, maxRank: cf.rank, contests: cf.contests, solved: cf.solved }];

  /* -------------------------------------------------------------- Tiles */
  const total = stats.totalSolved;
  const parts = [
    { k: 'LeetCode', v: lc.solved, cls: 'p-lc' },
    { k: 'Codeforces', v: cf.solved, cls: 'p-cf' },
    { k: 'CodeChef', v: cc.solved, cls: 'p-cc' },
  ];
  const cfRank = rankOf(cf.rating);
  $('tiles').innerHTML = `
    <article class="tile panel">
      <p class="tile-k mono">Problems solved</p>
      <p class="tile-v">${numHTML(total)}</p>
      <div class="split" role="img" aria-label="${parts.map((p) => `${p.k} ${p.v}`).join(', ')}">${parts.map((p) => `<span class="${p.cls}" style="flex-grow:${p.v}"></span>`).join('')}</div>
      <ul class="split-key">${parts.map((p) => `<li><i class="${p.cls}"></i>${p.k} ${fmt(p.v)}</li>`).join('')}</ul>
    </article>
    <article class="tile panel ${cfRank.cls}" id="cf-tile">
      <p class="tile-k mono">Codeforces <span class="live-badge" id="cf-live" hidden>live</span></p>
      <p class="tile-v rank-ink" id="cf-tile-v">${numHTML(cf.rating, { plain: true })}</p>
      <p class="tile-sub"><b class="rank-ink" id="cf-tile-rank">${esc(cf.rank)}</b>, the best of ${accounts.length} accounts</p>
      <p class="tile-foot mono">${cf.allContests ?? cf.contests} rated rounds · ${fmt(cf.solved)} solved</p>
    </article>
    <article class="tile panel">
      <p class="tile-k mono">LeetCode contests</p>
      <p class="tile-v">${numHTML(lc.rating, { plain: true })}</p>
      <p class="tile-sub"><b>Top ${lc.topPct}%</b> of contestants</p>
      <p class="tile-foot mono">Peak ${lc.maxRating} · ${lc.contests} contests</p>
    </article>
    <article class="tile panel">
      <p class="tile-k mono">CodeChef</p>
      <p class="tile-v">${numHTML(cc.rating, { plain: true })}</p>
      <p class="tile-sub"><b class="stars" aria-label="${cc.stars} stars">${'★'.repeat(cc.stars)}</b> rating</p>
      <p class="tile-foot mono">${fmt(cc.solved)} problems solved</p>
    </article>`;

  /* -------------------------------------------------------------- Chart */
  const chart = createChart($('chart'), { label: 'Rating after each rated contest' });
  const histories = [cfHistory, ...accounts.slice(1).map((a) => cfOtherHistory[a.handle] || [])];
  const cfSeries = accounts
    .map((a, i) => ({ id: `cf${i}`, label: a.handle, cls: SERIES_CLS[i % SERIES_CLS.length], main: i === 0, hidden: false, points: toPoints(histories[i] || []) }))
    .filter((s) => s.points.length);
  const lcSeries = [{ id: 'lc', label: '', cls: 's-lc', main: true, hidden: false, points: toPoints(lcHistory) }];
  const bands = RANKS.map((r) => ({ from: r.from, to: r.to, cls: r.cls, label: r.name }));
  const tabs = [...document.querySelectorAll('#chart-tabs [role="tab"]')];
  const legend = $('legend');
  const summary = $('chart-summary');
  let tab = 'cf';

  function summarise() {
    if (tab === 'lc') {
      const p = lcSeries[0].points;
      const peak = Math.max(...p.map((x) => x.v));
      return `LeetCode contest rating over ${p.length} contests: from ${p[0].v} to ${p.at(-1).v}, with a peak of ${peak}.`;
    }
    const m = cfSeries[0];
    const others = cfSeries.slice(1).map((s) => `${s.label} ${s.points.length} rounds, peak ${Math.max(...s.points.map((x) => x.v))}`);
    return `${m.label} went from ${m.points[0].v} to ${m.points.at(-1).v} over ${m.points.length} rated rounds.${others.length ? ` Also ${others.join('; ')}.` : ''}`;
  }

  function renderLegend() {
    if (tab === 'lc') {
      legend.innerHTML = `<span class="lg-static"><i class="s-lc"></i>${esc(lcHandle)}</span>`;
      return;
    }
    legend.innerHTML = cfSeries
      .map((s) => `<button type="button" class="lg" data-id="${s.id}" aria-pressed="${!s.hidden}"><i class="${s.cls}"></i>${esc(s.label)}${s.main ? '<small>main</small>' : ''}</button>`)
      .join('');
  }

  function showTab(next, focus = false) {
    tab = next;
    for (const t of tabs) {
      const on = t.dataset.tab === tab;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      if (on && focus) t.focus();
    }
    chart.set(tab === 'cf' ? cfSeries : lcSeries, tab === 'cf' ? bands : []);
    $('side-cf').hidden = tab !== 'cf';
    $('side-lc').hidden = tab !== 'lc';
    renderLegend();
    summary.textContent = summarise();
  }

  tabs.forEach((t, i) => {
    t.addEventListener('click', () => showTab(t.dataset.tab));
    t.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const n = tabs[(i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length];
      showTab(n.dataset.tab, true);
    });
  });
  legend.addEventListener('click', (e) => {
    const b = e.target.closest('button.lg');
    if (!b) return;
    const s = cfSeries.find((x) => x.id === b.dataset.id);
    const shown = cfSeries.filter((x) => !x.hidden);
    if (!s.hidden && shown.length === 1) return; // keep at least one line
    s.hidden = !s.hidden;
    b.setAttribute('aria-pressed', String(!s.hidden));
    chart.set(cfSeries, bands);
  });
  showTab('cf');

  /* ------------------------------------------------------- LeetCode split */
  const diff = [
    { k: 'Easy', v: lc.easy, cls: 'd-easy' },
    { k: 'Medium', v: lc.medium, cls: 'd-medium' },
    { k: 'Hard', v: lc.hard, cls: 'd-hard' },
  ];
  const maxDiff = Math.max(...diff.map((d) => d.v));
  const badges = [...(lc.badges || []).map((b) => ['LeetCode', b]), ...(cc.badges || []).map((b) => ['CodeChef', b])];
  $('lc-card').innerHTML = `
    <div class="card-headline"><h3 class="side-h" id="side-lc-h">LeetCode</h3><p class="mono">${fmt(lc.solved)} solved</p></div>
    <div class="lc-grid"><ul class="diff">${diff
      .map((d) => `<li class="${d.cls}"><span class="diff-k">${d.k}</span><span class="bar"><i style="--w:${((d.v / maxDiff) * 100).toFixed(1)}%"></i></span><b>${d.v}</b></li>`)
      .join('')}</ul>
    <dl class="mini-stats mono">
      <div><dt>Max streak</dt><dd>${lc.maxStreak} days</dd></div>
      <div><dt>Active days</dt><dd>${lc.activeDays}</dd></div>
      <div><dt>Global rank</dt><dd>${fmt(lc.globalRank)}</dd></div>
    </dl></div>
    ${badges.length ? `<p class="label mono">Badges</p><ul class="badges">${badges.map(([src, b]) => `<li title="${esc(src)}"><i class="${src === 'LeetCode' ? 'b-lc' : 'b-cc'}" aria-hidden="true"></i><span class="sr-only">${esc(src)}: </span>${esc(b)}</li>`).join('')}</ul>` : ''}`;

  /* ---------------------------------------------------- Account cards */
  $('accounts').innerHTML = accounts
    .map((a, i) => {
      const hist = histories[i] || [];
      const values = hist.length ? hist.map((h) => h[2]) : [a.rating];
      const { line, area } = sparkPath(values);
      const rk = rankOf(a.rating);
      return `
      <a class="acct ${rk.cls} ${SERIES_CLS[i % SERIES_CLS.length]}" href="https://codeforces.com/profile/${encodeURIComponent(a.handle)}" target="_blank" rel="noopener" data-h="${esc(a.handle)}" aria-label="${esc(a.handle)} on Codeforces">
        <span class="acct-top"><span class="acct-dot"></span><span class="acct-handle mono">${esc(a.handle)}</span>${i === 0 ? '<span class="tag mono">main</span>' : ''}</span>
        <span class="acct-rating"><b class="rank-ink" data-r>${a.rating}</b><span data-rank>${esc(a.rank)}</span></span>
        <svg class="spark" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path class="spark-area" d="${area}"/><path class="spark-line" d="${line}" vector-effect="non-scaling-stroke"/><path class="spark-core" d="${line}" vector-effect="non-scaling-stroke"/></svg>
        <span class="acct-meta mono"><span>Peak <b data-peak>${a.maxRating}</b></span><span>${a.contests} rounds</span><span>${fmt(a.solved)} solved</span></span>
      </a>`;
    })
    .join('');

  $('asof').textContent = `As of ${stats.asOf} · Codeforces refreshes live`;
  $('asof').title = `Read from the public profiles on ${stats.asOf}, and Codeforces on ${cf.asOf || stats.asOf}. The Codeforces ratings refresh live when the page loads.`;
  initCounters(document.querySelector('[data-panel="telemetry"]'));

  /* ------------------------------------------------------- Live refresh */
  const setRank = (el, rating) => {
    for (const r of RANKS) el.classList.remove(r.cls);
    el.classList.add(rankOf(rating).cls);
  };
  const titleCase = (s) => String(s || '').replace(/\b\w/g, (c) => c.toUpperCase());
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  const ctl = new AbortController();
  setTimeout(() => ctl.abort(), 6000);
  fetch(`https://codeforces.com/api/user.info?handles=${accounts.map((a) => encodeURIComponent(a.handle)).join(';')}`, { signal: ctl.signal })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      if (j?.status !== 'OK' || !Array.isArray(j.result)) return;
      for (const u of j.result) {
        if (!u?.handle || typeof u.rating !== 'number') continue;
        const card = [...document.querySelectorAll('.acct')].find((c) => same(c.dataset.h, u.handle));
        if (card) {
          setRank(card, u.rating);
          card.querySelector('[data-r]').textContent = u.rating;
          if (u.rank) card.querySelector('[data-rank]').textContent = titleCase(u.rank);
          if (typeof u.maxRating === 'number') card.querySelector('[data-peak]').textContent = u.maxRating;
        }
        if (!same(u.handle, accounts[0].handle)) continue;
        const tile = $('cf-tile');
        setRank(tile, u.rating);
        const v = $('cf-tile-v');
        v.querySelector('[data-count]').textContent = u.rating;
        v.querySelector('[data-count]').dataset.count = u.rating;
        v.querySelector('.sr-only').textContent = u.rating;
        if (u.rank) $('cf-tile-rank').textContent = titleCase(u.rank);
        $('cf-live').hidden = false;
      }
    })
    .catch(() => {});
}
