// A line chart of rating over time, in SVG drawn at the container's real pixel size, so lines
// and labels stay sharp at any width. Each line is a neon tube: a blurred glow, the tube and a
// hot core, three paths on the same course. The pointer, or the arrow keys once the chart has
// focus, picks the nearest round; with the keys the reading is also announced to screen
// readers. The lines draw themselves in the first time the chart scrolls into view.

import { esc, reducedMotion } from './util.js';

const DAY = 864e5;
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const dateLabel = (t) => {
  const d = new Date(t);
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

function niceStep(range, target) {
  const rough = range / target;
  const pow = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map((m) => m * pow).find((s) => s >= rough) || 10 * pow;
}

/** Ticks on the first of the month, every 1, 2, 3, 6, 12 or 24 months, whichever fits. */
function monthTicks(t0, t1, maxTicks) {
  const a = new Date(t0);
  const b = new Date(t1);
  const months = (b.getUTCFullYear() - a.getUTCFullYear()) * 12 + b.getUTCMonth() - a.getUTCMonth() + 1;
  const step = [1, 2, 3, 6, 12, 24].find((s) => months / s <= maxTicks) || 24;
  const out = [];
  // Months counted from year 0, rounded up to a multiple of the step (12 lands on January).
  for (let idx = Math.ceil((a.getUTCFullYear() * 12 + a.getUTCMonth()) / step) * step; ; idx += step) {
    const yy = Math.floor(idx / 12);
    const mm = idx % 12;
    const t = Date.UTC(yy, mm, 1);
    if (t > t1) break;
    if (t >= t0) out.push({ t, label: step >= 12 ? String(yy) : `${MONTHS[mm]} ’${String(yy).slice(2)}` });
  }
  return out;
}

export function createChart(el, { label = 'Rating chart' } = {}) {
  el.innerHTML = `<svg class="chart-svg" aria-hidden="true"></svg><div class="chart-tip" hidden></div><p class="sr-only" aria-live="polite" data-live></p>`;
  el.tabIndex = 0;
  el.setAttribute('role', 'group');
  el.setAttribute('aria-label', label);
  const svg = el.querySelector('svg');
  const tip = el.querySelector('.chart-tip');
  const live = el.querySelector('[data-live]');
  const uid = Math.random().toString(36).slice(2, 8); // ids in this chart's SVG stay unique on the page

  let series = [];
  let bands = [];
  let W = 0;
  let H = 0;
  let sx = () => 0;
  let sy = () => 0;
  let pts = [];
  let cur = -1;
  let seen = reducedMotion();
  let animateNext = false;

  function draw() {
    if (!W || !H) return;
    const vis = series.filter((s) => !s.hidden);
    const all = vis.flatMap((s) => s.points);
    if (!all.length) {
      svg.innerHTML = '';
      return;
    }
    const narrow = W < 520;
    const pad = { l: narrow ? 40 : 48, r: 14, t: 14, b: 30 };
    const t0 = Math.min(...all.map((p) => p.t));
    const t1 = Math.max(...all.map((p) => p.t));
    const span = Math.max(t1 - t0, 30 * DAY);
    let v0 = Math.min(...all.map((p) => p.v));
    let v1 = Math.max(...all.map((p) => p.v));
    const step = niceStep(Math.max(v1 - v0, 100), narrow ? 4 : 5);
    v0 = Math.floor(v0 / step) * step;
    v1 = Math.ceil(v1 / step) * step;
    if (v1 === v0) v1 += step;
    const iw = W - pad.l - pad.r;
    const ih = H - pad.t - pad.b;
    sx = (t) => pad.l + ((t - t0) / span) * iw;
    sy = (v) => pad.t + (1 - (v - v0) / (v1 - v0)) * ih;
    const r1 = (n) => n.toFixed(1);

    // The glow: a tight and a soft blur of a path as wide as the tube, the same recipe as the
    // sparklines' glow, so the tube on top stays crisp. Over the whole chart (in user space),
    // so a flat line's glow is not cut to its thin bounding box.
    let out = `<defs><filter id="neon-${uid}" filterUnits="userSpaceOnUse" x="-20" y="-20" width="${r1(W + 40)}" height="${r1(H + 40)}"><feGaussianBlur stdDeviation="1" result="tight"/><feGaussianBlur in="SourceGraphic" stdDeviation="2.8" result="soft"/><feMerge><feMergeNode in="soft"/><feMergeNode in="tight"/></feMerge></filter>`;
    vis.forEach((s) => {
      out += `<linearGradient id="fill-${uid}-${s.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" class="stop-a ${s.cls}"/><stop offset="1" class="stop-b ${s.cls}"/></linearGradient>`;
    });
    out += '</defs>';
    for (const b of bands) {
      const top = Math.min(b.to, v1);
      const bot = Math.max(b.from, v0);
      if (top <= bot) continue;
      const y = sy(top);
      const h = sy(bot) - y;
      out += `<rect class="band ${b.cls}" x="${pad.l}" y="${r1(y)}" width="${r1(iw)}" height="${r1(h)}"/>`;
      if (h > 18 && !narrow) out += `<text class="band-label ${b.cls}" x="${r1(W - pad.r - 8)}" y="${r1(y + 14)}" text-anchor="end">${esc(b.label)}</text>`;
    }
    for (let v = v0; v <= v1 + 1e-6; v += step) {
      const y = r1(sy(v));
      out += `<line class="grid-line" x1="${pad.l}" x2="${r1(W - pad.r)}" y1="${y}" y2="${y}"/><text class="ax ax-y" x="${pad.l - 8}" y="${r1(sy(v) + 4)}" text-anchor="end">${Math.round(v)}</text>`;
    }
    for (const t of monthTicks(t0, t0 + span, Math.max(2, Math.floor(iw / (narrow ? 70 : 96))))) {
      const x = r1(sx(t.t));
      out += `<line class="tick" x1="${x}" x2="${x}" y1="${H - pad.b}" y2="${H - pad.b + 5}"/><text class="ax ax-x" x="${x}" y="${H - 9}" text-anchor="middle">${t.label}</text>`;
    }
    const drawIn = animateNext ? ' draw' : seen ? '' : ' pre';
    const course = (s) => s.points.map((p, i) => `${i ? 'L' : 'M'}${r1(sx(p.t))} ${r1(sy(p.v))}`).join('');
    // Every line casts its colour down to the axis. All of these go first, so no line is
    // dimmed by another line's shade.
    vis.forEach((s) => {
      const a = s.points[0];
      const z = s.points.at(-1);
      out += `<path class="area${drawIn}" fill="url(#fill-${uid}-${s.id})" d="${course(s)}L${r1(sx(z.t))} ${H - pad.b}L${r1(sx(a.t))} ${H - pad.b}Z"/>`;
    });
    // Then the tubes, the main account last so it lies on top.
    [...vis].sort((a, b) => Number(a.main) - Number(b.main)).forEach((s) => {
      const tube = `${s.cls}${s.main ? ' main' : ''}${drawIn}" pathLength="1" d="${course(s)}"/>`;
      out += `<path filter="url(#neon-${uid})" class="glow ${tube}<path class="line ${tube}<path class="core ${tube}`;
      if (s.main && s.points.length < 70) {
        // Each round on the main line is a small lamp: a glow behind, then a bright bead.
        const at = s.points.map((p) => `cx="${r1(sx(p.t))}" cy="${r1(sy(p.v))}"`);
        out += `<g class="pt-glow ${s.cls}${drawIn}" filter="url(#neon-${uid})">${at.map((c) => `<circle ${c} r="3.8"/>`).join('')}</g>`;
        out += at.map((c) => `<circle class="pt ${s.cls}${drawIn}" ${c} r="3"/>`).join('');
      }
    });
    // The reading under the pointer: a lamp with a soft halo and a ring that pulses outwards.
    out += `<line class="cross" x1="0" x2="0" y1="${pad.t}" y2="${H - pad.b}" visibility="hidden"/><g class="focus" visibility="hidden"><circle class="focus-halo" r="7.5" filter="url(#neon-${uid})"/><circle class="focus-pulse" r="6"/><circle class="focus-dot" r="5"/></g>`;
    animateNext = false;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.setAttribute('width', W);
    svg.setAttribute('height', H);
    svg.innerHTML = out;
    pts = vis
      .flatMap((s) => s.points.map((p, i) => ({ ...p, s, prev: s.points[i - 1] })))
      .sort((a, b) => a.t - b.t || Number(b.s.main) - Number(a.s.main));
    if (cur >= pts.length) cur = -1;
    if (cur >= 0) show(cur, false);
    else hideTip();
  }

  function show(i, announce) {
    cur = i;
    const p = pts[i];
    if (!p) return;
    const x = sx(p.t);
    const y = sy(p.v);
    const cross = svg.querySelector('.cross');
    const focus = svg.querySelector('.focus');
    cross.setAttribute('x1', x);
    cross.setAttribute('x2', x);
    cross.setAttribute('visibility', 'visible');
    focus.setAttribute('transform', `translate(${x.toFixed(1)} ${y.toFixed(1)})`);
    focus.setAttribute('class', `focus ${p.s.cls}`);
    focus.setAttribute('visibility', 'visible');
    const delta = p.prev ? p.v - p.prev.v : null;
    const deltaText = delta === null ? 'first rated round' : `${delta >= 0 ? '+' : '−'}${Math.abs(delta)}`;
    tip.innerHTML = `<b>${esc(p.name)}</b><span class="mono">${dateLabel(p.t)}${p.s.label ? ` · ${esc(p.s.label)}` : ''}</span><span class="tip-v"><i class="${p.s.cls}"></i>${p.v}<em class="${delta === null ? '' : delta >= 0 ? 'up' : 'down'}">${deltaText}</em></span>`;
    tip.hidden = false;
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let tx = x + 14;
    if (tx + tw > W - 4) tx = x - tw - 14;
    let ty = y - th - 12;
    if (ty < 2) ty = y + 14;
    tip.style.transform = `translate(${Math.round(Math.max(2, tx))}px, ${Math.round(ty)}px)`;
    if (announce) live.textContent = `${p.s.label ? `${p.s.label}, ` : ''}${p.name}, ${dateLabel(p.t)}: rating ${p.v}${delta === null ? '' : `, ${delta >= 0 ? 'up' : 'down'} ${Math.abs(delta)}`}.`;
  }

  function hideTip() {
    tip.hidden = true;
    svg.querySelector('.cross')?.setAttribute('visibility', 'hidden');
    svg.querySelector('.focus')?.setAttribute('visibility', 'hidden');
  }

  function nearest(x, y) {
    let best = -1;
    let bd = Infinity;
    pts.forEach((p, i) => {
      const dx = sx(p.t) - x;
      const dy = (sy(p.v) - y) * 0.4;
      const d = dx * dx + dy * dy;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best;
  }

  svg.addEventListener('pointermove', (e) => {
    const r = svg.getBoundingClientRect();
    const i = nearest(e.clientX - r.left, e.clientY - r.top);
    if (i >= 0 && i !== cur) show(i, false);
  });
  svg.addEventListener('pointerleave', () => {
    cur = -1;
    hideTip();
  });
  el.addEventListener('keydown', (e) => {
    if (!pts.length) return;
    const n = pts.length;
    let i = null;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') i = cur < 0 ? 0 : (cur + 1) % n;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') i = cur < 0 ? n - 1 : (cur - 1 + n) % n;
    else if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = n - 1;
    else if (e.key === 'Escape' && cur >= 0) {
      e.stopPropagation();
      cur = -1;
      hideTip();
      return;
    }
    if (i === null) return;
    e.preventDefault();
    show(i, true);
  });
  el.addEventListener('blur', () => {
    cur = -1;
    hideTip();
  });

  new ResizeObserver(() => {
    const r = el.getBoundingClientRect();
    if (Math.abs(r.width - W) > 0.5 || Math.abs(r.height - H) > 0.5) {
      W = r.width;
      H = r.height;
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
    set(nextSeries, nextBands = []) {
      series = nextSeries;
      bands = nextBands;
      cur = -1;
      if (seen && !reducedMotion()) animateNext = true;
      draw();
    },
    redraw: draw,
  };
}
