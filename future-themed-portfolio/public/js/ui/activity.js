// The Activity view: active days coding on GitHub, Codeforces (every account together),
// LeetCode and CodeChef. The summary and the tiles count all time; the chart below shows the
// last year twice over, as a neon line per platform week by week, and as a heatmap of every day
// with all the platforms together.
//
// The numbers come live from the profile README's data.json, which a GitHub workflow redraws
// every day; the copy in data/activity.js stands in until that loads, or if it cannot.

import { $, esc, fmt, reducedMotion } from './util.js';
import { numHTML, initCounters } from './motion.js';

const PLATFORMS = [
  { key: 'github', name: 'GitHub', what: 'contributions', cls: 'a-gh' },
  { key: 'codeforces', name: 'Codeforces', what: 'submissions', cls: 'a-cf' },
  { key: 'leetcode', name: 'LeetCode', what: 'submissions', cls: 'a-lc' },
  { key: 'codechef', name: 'CodeChef', what: 'submissions', cls: 'a-cc' },
];
const DAY = 864e5;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const dayLabel = (d) => `${Number(d.slice(8, 10))} ${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;
const active = (list) => (list || []).filter((d) => d[1] > 0);

/** The fallback copy, as the view uses it. */
function fromCopy(c) {
  return { asOf: c.asOf, calendar: c.calendar, accounts: c.accounts, maps: PLATFORMS.map((p) => new Map(c.days[p.key] || [])), live: false };
}

/** The README's data.json, as the view uses it; a platform it lacks keeps the copy's days. */
function fromLive(d, copy) {
  const gh = d.github;
  if (!gh?.days?.length || !d.renderedAt) throw new Error('no calendar');
  const lists = [[...active(gh.allDays), ...active(gh.days)], active(d.codeforces?.days), active(d.leetcode?.days), active(d.codechef?.days)];
  return {
    asOf: d.renderedAt.slice(0, 10),
    calendar: [gh.days[0][0], gh.days.at(-1)[0]],
    accounts: d.codeforces?.accounts?.length || copy.accounts,
    maps: lists.map((l, i) => (l.length ? new Map(l) : copy.maps[i])),
    live: true,
  };
}

/** Everything the view shows, worked out from the active days. */
function measure(m) {
  const per = PLATFORMS.map((p, k) => {
    const list = [...m.maps[k]].sort((a, b) => (a[0] < b[0] ? -1 : 1));
    return { ...p, days: list.length, total: list.reduce((s, d) => s + d[1], 0), since: list[0]?.[0] };
  });
  const union = [...new Set(m.maps.flatMap((x) => [...x.keys()]))].sort();
  let longest = 0;
  let run = 0;
  union.forEach((d, i) => {
    run = i && Date.parse(d) - Date.parse(union[i - 1]) === DAY ? run + 1 : 1;
    longest = Math.max(longest, run);
  });
  // The last year, day by day.
  const t0 = Date.parse(`${m.calendar[0]}T00:00:00Z`);
  const t1 = Date.parse(`${m.calendar[1]}T00:00:00Z`);
  const days = [];
  for (let t = t0; t <= t1; t += DAY) {
    const d = iso(t);
    days.push({ d, n: m.maps.map((x) => x.get(d) ?? 0) });
  }
  return { per, union, longest, first: union[0], actions: per.reduce((s, p) => s + p.total, 0), days };
}

/* ------------------------------------------------------------------ Chart */
// The last year in one SVG, drawn at the box's real pixel size so it stays sharp: the weekly
// lines on top, across the full width, and the heatmap of square days under them. The pointer, or the arrow
// keys once it has focus, reads out a week (over the lines) or a day (over the heatmap).
function createActivityChart(el) {
  el.innerHTML = `<svg class="chart-svg act-svg" aria-hidden="true"></svg><div class="chart-tip" hidden></div><p class="sr-only" aria-live="polite" data-live></p>`;
  el.tabIndex = 0;
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', 'Activity over the last year, week by week and day by day. Use the arrow keys to read each week.');
  const svg = el.querySelector('svg');
  const tip = el.querySelector('.chart-tip');
  const live = el.querySelector('[data-live]');
  const uid = Math.random().toString(36).slice(2, 8);
  let data = null;
  let W = 0;
  let H = 0;
  let g = null; // geometry of the last drawing
  let cur = null;
  let seen = reducedMotion();
  let animateNext = false;

  function draw() {
    if (!data || !W || !H) return;
    const { days } = data;
    const offset = new Date(`${days[0].d}T00:00:00Z`).getUTCDay();
    const cols = Math.ceil((days.length + offset) / 7);
    const padL = 34;
    const padR = 8;
    // Square cells as large as the width allows, but leaving the lines about half the height.
    const step = Math.max(6, Math.min(24, (W - padL - padR) / cols, (H - 26) / 7 / 2));
    const cell = Math.max(4, Math.round(step * 0.8));
    const gw = cols * step - (step - cell);
    const x0 = padL + Math.max(0, (W - padL - padR - gw) / 2);
    const gy0 = H - 20 - (7 * step - (step - cell));
    const lt = 8;
    const lb = gy0 - 16;
    const lh = Math.max(20, lb - lt);
    // The lines use the full width; on a short screen the heatmap, kept square, is narrower.
    const lx0 = padL + 4;
    const lx1 = W - padR - 4;
    const colX = (c) => lx0 + (c / Math.max(1, cols - 1)) * (lx1 - lx0);
    const weekly = PLATFORMS.map(() => Array(cols).fill(0));
    days.forEach((day, i) => day.n.forEach((v, k) => (weekly[k][Math.floor((i + offset) / 7)] += v)));
    const wmax = Math.max(1, ...weekly.flat());
    const y = (v) => lb - (v / wmax) * lh;
    const r1 = (n) => n.toFixed(1);

    // Heatmap shades by quartile of the active days, so a few very busy days do not wash out
    // the rest.
    const totals = days.map((day) => day.n.reduce((s, v) => s + v, 0));
    const busy = totals.filter((v) => v > 0).sort((a, b) => a - b);
    const cuts = [0.25, 0.5, 0.75].map((p) => busy[Math.min(busy.length - 1, Math.floor(p * busy.length))] ?? 1);
    const level = (v) => (v ? 1 + cuts.filter((c) => v > c).length : 0);

    let out = `<defs><filter id="neon-${uid}" filterUnits="userSpaceOnUse" x="-20" y="-20" width="${r1(W + 40)}" height="${r1(H + 40)}"><feGaussianBlur stdDeviation="1" result="tight"/><feGaussianBlur in="SourceGraphic" stdDeviation="2.8" result="soft"/><feMerge><feMergeNode in="soft"/><feMergeNode in="tight"/></feMerge></filter>`;
    PLATFORMS.forEach((p) => (out += `<linearGradient id="fill-${uid}-${p.key}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="stop-a ${p.cls}"/><stop offset="1" class="stop-b ${p.cls}"/></linearGradient>`));
    out += '</defs>';
    out += `<line class="grid-line" x1="${r1(lx0)}" x2="${r1(lx1)}" y1="${r1(lb)}" y2="${r1(lb)}"/>`;
    const drawIn = animateNext ? ' draw' : seen ? '' : ' pre';
    // The busiest platform first, so the quieter lines lie on top of it.
    const order = data.per.map((p, k) => k).sort((a, b) => data.per[b].total - data.per[a].total);
    const course = (k) => weekly[k].map((v, c) => `${c ? 'L' : 'M'}${r1(colX(c))} ${r1(y(v))}`).join('');
    for (const k of order) out += `<path class="area${drawIn}" fill="url(#fill-${uid}-${PLATFORMS[k].key})" d="${course(k)}L${r1(colX(cols - 1))} ${r1(lb)}L${r1(colX(0))} ${r1(lb)}Z"/>`;
    for (const k of order) {
      const tube = `${PLATFORMS[k].cls}${drawIn}" pathLength="1" d="${course(k)}"/>`;
      out += `<path filter="url(#neon-${uid})" class="glow ${tube}<path class="line ${tube}<path class="core ${tube}`;
    }
    // A lamp where each line ends: this week.
    for (const k of order) {
      const c = `cx="${r1(colX(cols - 1))}" cy="${r1(y(weekly[k][cols - 1]))}"`;
      out += `<circle class="pt-glow ${PLATFORMS[k].cls}${drawIn}" filter="url(#neon-${uid})" ${c} r="3.8"/><circle class="pt ${PLATFORMS[k].cls}${drawIn}" ${c} r="3"/>`;
    }
    // The heatmap, a column a week, Sunday on top.
    const cells = days
      .map((day, i) => {
        const k = i + offset;
        return `<rect class="hm l${level(totals[i])}" x="${r1(x0 + Math.floor(k / 7) * step)}" y="${r1(gy0 + (k % 7) * step)}" width="${cell}" height="${cell}" rx="${Math.min(3, cell / 4).toFixed(1)}"/>`;
      })
      .join('');
    out += `<g class="hm-grid${animateNext ? ' draw' : ''}">${cells}</g>`;
    // Day and month labels. A month is named at its first full week, unless that would crowd
    // the next one.
    for (const [r, s] of [[1, 'Mon'], [3, 'Wed'], [5, 'Fri']]) out += `<text class="ax" x="${r1(x0 - 8)}" y="${r1(gy0 + r * step + cell / 2 + 3.5)}" text-anchor="end">${s}</text>`;
    const marks = [];
    let lastM = -1;
    days.forEach((day, i) => {
      const k = i + offset;
      const m = Number(day.d.slice(5, 7)) - 1;
      if (m !== lastM && k % 7 === 0 && Math.floor(k / 7) < cols - 1) {
        if (marks.length && Math.floor(k / 7) - marks.at(-1).c < 3) marks.pop();
        marks.push({ c: Math.floor(k / 7), m });
        lastM = m;
      }
    });
    for (const { c, m } of marks) out += `<text class="ax" x="${r1(x0 + c * step)}" y="${r1(H - 5)}">${MONTHS[m]}</text>`;
    out += `<line class="cross" x1="0" x2="0" y1="${lt}" y2="${r1(lb)}" visibility="hidden"/><rect class="hm-focus" width="${cell + 4}" height="${cell + 4}" rx="${Math.min(4, cell / 3).toFixed(1)}" visibility="hidden"/>`;
    animateNext = false;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.innerHTML = out;
    g = { offset, cols, step, cell, x0, gy0, lb, lx0, lx1, colX, weekly, days };
    hide();
  }

  const row = (p, v) => `<span class="tip-row"><i class="${p.cls}"></i>${esc(p.name)}<b>${fmt(v)}</b></span>`;
  function showWeek(c, announce) {
    cur = { week: c };
    const first = Math.max(0, c * 7 - g.offset);
    const last = Math.min(g.days.length - 1, c * 7 - g.offset + 6);
    const range = `${dayLabel(g.days[first].d)} – ${dayLabel(g.days[last].d)}`;
    const counts = PLATFORMS.map((p, k) => g.weekly[k][c]);
    const x = g.colX(c);
    const cross = svg.querySelector('.cross');
    cross.setAttribute('x1', x);
    cross.setAttribute('x2', x);
    cross.setAttribute('visibility', 'visible');
    svg.querySelector('.hm-focus').setAttribute('visibility', 'hidden');
    place(`<b>Week of ${esc(dayLabel(g.days[first].d))}</b><span class="mono">${esc(range)}</span>${PLATFORMS.map((p, k) => row(p, counts[k])).join('')}`, x, 20);
    if (announce) live.textContent = `${range}: ${PLATFORMS.map((p, k) => `${p.name} ${counts[k]}`).join(', ')}.`;
  }
  function showDay(i) {
    cur = { day: i };
    const k = i + g.offset;
    const x = g.x0 + Math.floor(k / 7) * g.step;
    const yy = g.gy0 + (k % 7) * g.step;
    const f = svg.querySelector('.hm-focus');
    f.setAttribute('x', (x - 2).toFixed(1));
    f.setAttribute('y', (yy - 2).toFixed(1));
    f.setAttribute('visibility', 'visible');
    svg.querySelector('.cross').setAttribute('visibility', 'hidden');
    const day = g.days[i];
    const total = day.n.reduce((s, v) => s + v, 0);
    place(`<b>${esc(dayLabel(day.d))}</b><span class="mono">${total ? `${fmt(total)} in all` : 'No activity'}</span>${PLATFORMS.map((p, j) => (day.n[j] ? row(p, day.n[j]) : '')).join('')}`, x + g.cell / 2, yy);
  }
  function place(html, x, yy) {
    tip.innerHTML = html;
    tip.hidden = false;
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let tx = x + 14;
    if (tx + tw > W - 4) tx = x - tw - 14;
    let ty = yy - th - 10;
    if (ty < 2) ty = yy + 18;
    tip.style.transform = `translate(${Math.round(Math.max(2, tx))}px, ${Math.round(ty)}px)`;
  }
  function hide() {
    cur = null;
    tip.hidden = true;
    svg.querySelector('.cross')?.setAttribute('visibility', 'hidden');
    svg.querySelector('.hm-focus')?.setAttribute('visibility', 'hidden');
  }

  svg.addEventListener('pointermove', (e) => {
    if (!g) return;
    const r = svg.getBoundingClientRect();
    const x = e.clientX - r.left;
    const yy = e.clientY - r.top;
    if (yy >= g.gy0 - 2) {
      const c = Math.floor((x - g.x0) / g.step);
      const row = Math.floor((yy - g.gy0) / g.step);
      const i = c * 7 + row - g.offset;
      if (c >= 0 && c < g.cols && row >= 0 && row < 7 && i >= 0 && i < g.days.length && x >= g.x0) {
        if (cur?.day !== i) showDay(i);
        return;
      }
      hide();
      return;
    }
    const c = Math.max(0, Math.min(g.cols - 1, Math.round(((x - g.lx0) / (g.lx1 - g.lx0)) * (g.cols - 1))));
    if (cur?.week !== c) showWeek(c, false);
  });
  svg.addEventListener('pointerleave', hide);
  el.addEventListener('blur', hide);
  el.addEventListener('keydown', (e) => {
    if (!g) return;
    let c = null;
    const at = cur?.week ?? null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') c = at === null ? 0 : (at + 1) % g.cols;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') c = at === null ? g.cols - 1 : (at - 1 + g.cols) % g.cols;
    else if (e.key === 'Home') c = 0;
    else if (e.key === 'End') c = g.cols - 1;
    else if (e.key === 'Escape' && cur) {
      e.stopPropagation();
      hide();
      return;
    }
    if (c === null) return;
    e.preventDefault();
    showWeek(c, true);
  });

  new ResizeObserver(() => {
    const w = el.clientWidth;
    const h = el.clientHeight;
    if (Math.abs(w - W) > 0.5 || Math.abs(h - H) > 0.5) {
      W = w;
      H = h;
      draw();
    }
  }).observe(el);
  if (!seen) {
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((en) => en.isIntersecting)) return;
        io.disconnect();
        seen = true;
        animateNext = true;
        draw();
      },
      { threshold: 0.35 },
    );
    io.observe(el);
  }

  return {
    set(next) {
      data = next;
      draw();
    },
  };
}

/* ------------------------------------------------------------------- View */
export function initActivity({ copy, source }) {
  const chart = createActivityChart($('act-chart'));
  $('act-legend').innerHTML = PLATFORMS.map((p) => `<span class="lg-static"><i class="${p.cls}"></i>${p.name}</span>`).join('');

  function render(model) {
    const m = measure(model);
    const pct = (p) => Math.round((p.total / Math.max(1, m.actions)) * 100);
    const first = m.first || model.calendar[0];
    $('act-sum').innerHTML = `
      <p class="tile-k mono">Active days coding <span class="tag mono">All time</span></p>
      <p class="tile-v">${numHTML(m.union.length)}<small>days</small></p>
      <p class="tile-sub"><b>Longest streak ${m.longest} days</b> · since ${MONTHS[Number(first.slice(5, 7)) - 1]} ${first.slice(0, 4)}</p>
      <div class="split" role="img" aria-label="${m.per.map((p) => `${p.name} ${pct(p)}%`).join(', ')} of ${fmt(m.actions)} contributions and submissions">${m.per
        .filter((p) => p.total)
        .map((p) => `<span class="${p.cls}" style="flex-grow:${p.total}"></span>`)
        .join('')}</div>
      <ul class="split-key">${m.per.map((p) => `<li><i class="${p.cls}"></i>${p.name} ${pct(p)}%</li>`).join('')}</ul>`;
    $('act-tiles').innerHTML = m.per
      .map(
        (p) => `
      <article class="tile panel act-tile ${p.cls}">
        <p class="tile-k mono">${p.name}${p.key === 'codeforces' ? `<span class="tile-tag">${model.accounts} accounts</span>` : ''}</p>
        <p class="tile-v">${numHTML(p.days)}<small>days</small></p>
        <p class="tile-sub"><b>${fmt(p.total)}</b> ${p.what}</p>
        <p class="tile-foot mono">${p.since ? `since ${MONTHS[Number(p.since.slice(5, 7)) - 1]} ${p.since.slice(0, 4)}` : 'nothing yet'}</p>
      </article>`,
      )
      .join('');
    $('act-asof').textContent = `Updated ${dayLabel(model.asOf)}`;
    $('act-asof').title = model.live ? 'Read live from the public profiles, redrawn every day.' : `From the copy saved with this site on ${dayLabel(model.asOf)}; the live numbers could not be loaded.`;
    $('act-live').hidden = !model.live;
    $('act-summary').textContent = `${m.union.length} active days coding since ${dayLabel(first)}, longest streak ${m.longest} days. ${m.per.map((p) => `${p.name}${p.key === 'codeforces' ? ` (${model.accounts} accounts)` : ''}: ${p.days} days, ${p.total} ${p.what}`).join('; ')}.`;
    chart.set(m);
    initCounters(document.querySelector('[data-panel="activity"]'));
  }

  const base = fromCopy(copy);
  render(base);
  const ctl = new AbortController();
  setTimeout(() => ctl.abort(), 8000);
  fetch(source, { signal: ctl.signal, cache: 'no-cache' })
    .then((r) => (r.ok ? r.json() : null))
    .then((d) => d && render(fromLive(d, base)))
    .catch(() => {});
}
