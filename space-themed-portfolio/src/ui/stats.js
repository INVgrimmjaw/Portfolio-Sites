import { stats, cfHistory, cfOtherHistory, lcHistory } from '../data/profile.js';

const fmt = new Intl.NumberFormat('en-US');
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const dateFmt = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const fmtDate = (iso) => dateFmt.format(new Date(`${iso}T00:00:00Z`));

// Drawn on light frosted cards, so the colours are deep enough to read against white.
// Light inks for the dark glass cards.
const C = { easy: '#4fd8c6', medium: '#ffc461', hard: '#ff7266' };
const INK = 'rgba(226,232,255,0.6)';
const GRID = 'rgba(200,214,255,0.1)';
const LINE = '#94b8ff';

export function createStats({ reducedMotion }) {
  const lc = stats.leetcode;
  const cf = stats.codeforces;
  const cc = stats.codechef;

  document.getElementById('big-stats').innerHTML = [
    { v: stats.totalSolved, suf: '', l: 'problems solved across LeetCode, three Codeforces accounts and CodeChef', cls: 'accent', key: 'total' },
    { v: cf.rating, l: `Codeforces rating, ${cf.rank}, the best of three accounts and ${cf.allContests} rated rounds`, key: 'cf' },
    { v: lc.rating, l: `LeetCode contest rating, top ${lc.topPct}% of contestants, peak ${lc.maxRating}`, key: 'lcr' },
    { v: cc.rating, l: `CodeChef rating, ${cc.stars} stars`, key: 'cc' },
  ]
    .map((s) => `<div class="big ${s.cls || ''}"><b data-count="${s.v}" data-live="${s.key}">0</b><span data-live-label="${s.key}">${esc(s.l)}</span></div>`)
    .join('');

  // LeetCode card with difficulty rings.
  const total = lc.easy + lc.medium + lc.hard;
  const ring = (r, frac, col, offset) => {
    const c = 2 * Math.PI * r;
    return `<circle cx="90" cy="90" r="${r}" fill="none" stroke="${GRID}" stroke-width="9"/>
      <circle class="ring" cx="90" cy="90" r="${r}" fill="none" stroke="${col}" stroke-width="9" stroke-linecap="round"
        stroke-dasharray="${c}" stroke-dashoffset="${c}" data-target="${c * (1 - frac)}" style="transition:stroke-dashoffset 1.6s cubic-bezier(.22,1,.36,1) ${offset}s"/>`;
  };
  document.getElementById('lc-card').innerHTML = `
    <header class="card-head"><h3>LeetCode</h3><a href="https://leetcode.com/u/valogreaterthanbgmi/" target="_blank" rel="noopener">valogreaterthanbgmi</a></header>
    <p class="card-sub">Solved problems by difficulty, with each ring showing its share.</p>
    <div class="lc-body">
      <div class="rings">
        <svg viewBox="0 0 180 180" aria-hidden="true">
          ${ring(80, lc.easy / total, C.easy, 0)}${ring(64, lc.medium / total, C.medium, 0.15)}${ring(48, lc.hard / total, C.hard, 0.3)}
        </svg>
        <div class="rings-center"><b data-count="${lc.solved}" data-live="lcs">0</b><span>solved</span></div>
      </div>
      <div class="diff">
        <div><i style="background:${C.easy}"></i><span>Easy</span><b data-live="lce">${lc.easy}</b></div>
        <div><i style="background:${C.medium}"></i><span>Medium</span><b data-live="lcm">${lc.medium}</b></div>
        <div><i style="background:${C.hard}"></i><span>Hard</span><b data-live="lch">${lc.hard}</b></div>
      </div>
    </div>
    <dl class="kv">
      <div><dt>Longest streak</dt><dd>${lc.maxStreak} days</dd></div>
      <div><dt>Active days</dt><dd>${lc.activeDays}</dd></div>
      <div><dt>Contests</dt><dd data-live="lcc">${lc.contests}</dd></div>
      <div><dt>Contest global rank</dt><dd>${fmt.format(lc.globalRank)}</dd></div>
    </dl>
    <div class="lc-foot">${lc.badges.map((b, i) => `<span class="badge ${i === 0 ? 'hot' : ''}">${esc(b)}</span>`).join('')}</div>`;

  document.getElementById('cc-card').innerHTML = `
    <header class="card-head"><h3>CodeChef and Codolio</h3><a href="https://codolio.com/profile/Grimmjaw" target="_blank" rel="noopener">Codolio · Grimmjaw</a></header>
    <p class="card-sub">Codolio brings the platforms into one profile. The total here also counts all three Codeforces accounts.</p>
    <dl class="kv">
      <div><dt>CodeChef rating</dt><dd>${cc.rating} <span class="stars" aria-label="${cc.stars} stars">${'★'.repeat(cc.stars)}</span></dd></div>
      <div><dt>CodeChef problems</dt><dd>${cc.solved}</dd></div>
      <div><dt>All platforms</dt><dd>${fmt.format(stats.totalSolved)} solved</dd></div>
      <div><dt>Codeforces rounds</dt><dd>${cf.allContests}</dd></div>
    </dl>
    <div class="lc-foot">${cc.badges.map((b) => `<span class="badge">CodeChef · ${esc(b)}</span>`).join('')}</div>`;

  // The three Codeforces accounts, each with its rank colour and a line of its rating.
  const histories = { [cf.handle]: cfHistory, ...cfOtherHistory };
  document.getElementById('cf-accts-card').innerHTML = `
    <header class="card-head"><h3>Codeforces accounts</h3><span class="card-head-note">${fmt.format(cf.solved)} problems solved · ${cf.allContests} rated rounds</span></header>
    <p class="card-sub">Three accounts. The rating chart above follows the highest-rated one. The ${cf.accounts.reduce((n, a) => n + a.solved, 0) - cf.solved} problems solved on more than one account are counted once.</p>
    <div class="cf-accts">${cf.accounts.map((a) => accountCard(a, histories[a.handle] || [], a.handle === cf.handle)).join('')}</div>`;

  // Rating charts.
  const charts = [
    chart(document.getElementById('cf-chart'), cfHistory, {
      min: 300,
      max: 1900,
      ticks: [400, 800, 1200, 1600],
      bands: [
        [0, 1200, 'rgba(170,180,200,0.06)', 'Newbie'],
        [1200, 1400, 'rgba(70,210,120,0.08)', 'Pupil'],
        [1400, 1600, 'rgba(50,205,225,0.09)', 'Specialist'],
        [1600, 1900, 'rgba(120,140,255,0.13)', 'Expert'],
      ],
      reducedMotion,
    }),
    chart(document.getElementById('lc-chart'), lcHistory, {
      min: 1400,
      max: 1880,
      ticks: [1450, 1550, 1650, 1750, 1850],
      bands: [],
      peak: true,
      reducedMotion,
    }),
  ];

  // Count up and draw when the section comes into view.
  const section = document.getElementById('stats');
  const io = new IntersectionObserver(
    ([en]) => {
      if (!en.isIntersecting) return;
      io.disconnect();
      section.querySelectorAll('[data-count]').forEach((el) => countUp(el, Number(el.dataset.count), reducedMotion));
      section.querySelectorAll('.ring').forEach((r) => (r.style.strokeDashoffset = r.dataset.target));
      charts.forEach((c) => c.reveal());
    },
    { threshold: 0.15 },
  );
  io.observe(section);

  refreshLive();
}

// Codeforces rank colours, lightened to read on the dark glass.
const RANK_INK = [
  [0, 1200, '#b6bfd0'],
  [1200, 1400, '#6ee59a'],
  [1400, 1600, '#58e0d0'],
  [1600, 1900, '#9fb0ff'],
  [1900, 2100, '#d39bff'],
  [2100, 9999, '#ffbd6e'],
];
const rankInk = (r) => (RANK_INK.find(([a, b]) => r >= a && r < b) || RANK_INK[0])[2];

// One account: handle, rating with its rank, a line of the rating after each rated round
// (scaled to the account's own range), and peak, rounds and problems solved.
function accountCard(a, hist, main) {
  const ratings = hist.map((h) => h[2]);
  let spark = '';
  if (ratings.length > 1) {
    const lo = Math.min(...ratings), hi = Math.max(...ratings);
    const W = 240, H = 48, P = 4;
    const X = (i) => P + (i / (ratings.length - 1)) * (W - 2 * P);
    const Y = (v) => P + (1 - (v - lo) / (hi - lo || 1)) * (H - 2 * P);
    const line = ratings.map((v, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)} ${Y(v).toFixed(1)}`).join(' ');
    spark = `<svg class="cf-spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">
      <path class="cf-spark-area" d="${line} L${X(ratings.length - 1).toFixed(1)} ${H} L${X(0).toFixed(1)} ${H} Z"/>
      <path class="cf-spark-line" d="${line}"/>
    </svg>`;
  }
  const peakRank = a.maxRank && a.maxRank !== a.rank ? `, peak ${esc(a.maxRank)}` : '';
  return `
    <a class="cf-acct" href="https://codeforces.com/profile/${encodeURIComponent(a.handle)}" target="_blank" rel="noopener" data-h="${esc(a.handle)}" style="--c:${rankInk(a.rating)}">
      <span class="cf-acct-top"><i></i><b>${esc(a.handle)}</b>${main ? '<em>Main</em>' : ''}</span>
      <span class="cf-acct-rating"><b data-count="${a.rating}" data-live="cf-${esc(a.handle)}">0</b><span><span data-rank>${esc(a.rank)}</span>${peakRank}</span></span>
      ${spark}
      <span class="cf-acct-meta"><span>Peak <b data-peak>${a.maxRating}</b></span><span><b>${a.contests}</b> rated rounds</span><span><b>${a.solved}</b> solved</span></span>
    </a>`;
}

function countUp(el, to, reducedMotion) {
  if (reducedMotion) { el.textContent = fmt.format(to); return; }
  const start = performance.now();
  const dur = 1600;
  const step = (now) => {
    const k = Math.min(1, (now - start) / dur);
    const e = 1 - Math.pow(1 - k, 4);
    el.textContent = fmt.format(Math.round(to * e));
    if (k < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function chart(host, data, { min, max, ticks, bands, peak, reducedMotion }) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', `Rating over ${data.length} contests, from ${data[0][2]} to ${data[data.length - 1][2]}`);
  host.appendChild(svg);
  const tip = document.createElement('div');
  tip.className = 'tip';
  host.appendChild(tip);
  let revealed = false;
  let geom = null;
  const id = `g${Math.random().toString(36).slice(2, 7)}`;

  const draw = () => {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    const L = 44, R = 12, T = 10, B = 26;
    const X = (i) => L + ((w - L - R) * i) / (data.length - 1);
    const Y = (v) => T + (h - T - B) * (1 - (v - min) / (max - min));
    const pts = data.map((d, i) => [X(i), Y(d[2])]);
    const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
    const area = `${line} L${X(data.length - 1)},${h - B} L${L},${h - B} Z`;
    let peakI = 0;
    data.forEach((d, i) => d[2] > data[peakI][2] && (peakI = i));
    svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
    svg.innerHTML = `
      <defs>
        <linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${LINE}" stop-opacity=".26"/><stop offset="1" stop-color="${LINE}" stop-opacity="0"/></linearGradient>
      </defs>
      ${bands
        .map(([a, b, col, label]) => {
          const y1 = Y(Math.min(b, max)), y2 = Y(Math.max(a, min));
          return `<rect x="${L}" y="${y1}" width="${w - L - R}" height="${y2 - y1}" fill="${col}"/>
            <text x="${L + 8}" y="${y1 + 14}" font-size="11.5" font-weight="600" fill="${INK}">${label}</text>`;
        })
        .join('')}
      ${ticks.map((v) => `<line x1="${L}" x2="${w - R}" y1="${Y(v)}" y2="${Y(v)}" stroke="${GRID}"/><text x="${L - 8}" y="${Y(v) + 4}" text-anchor="end" font-size="11" fill="${INK}" font-family="JetBrains Mono Variable, monospace">${v}</text>`).join('')}
      <text x="${L}" y="${h - 6}" font-size="11.5" fill="${INK}">${fmtDate(data[0][1])}</text>
      <text x="${w - R}" y="${h - 6}" text-anchor="end" font-size="11.5" fill="${INK}">${fmtDate(data[data.length - 1][1])}</text>
      <path class="area" d="${area}" fill="url(#${id})" style="opacity:${revealed ? 1 : 0};transition:opacity 1.2s .6s"/>
      <path class="line" d="${line}" fill="none" stroke="${LINE}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>
      ${pts.map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${i === data.length - 1 ? 5 : 3}" fill="${i === data.length - 1 ? LINE : '#0a0f1f'}" stroke="${LINE}" stroke-width="1.6" style="opacity:${revealed ? 1 : 0};transition:opacity .4s ${(0.6 + (i / data.length) * 1.2).toFixed(2)}s"/>`).join('')}
      ${peak ? `<text x="${pts[peakI][0]}" y="${pts[peakI][1] - 12}" text-anchor="middle" font-size="12" font-weight="700" fill="#ffb28c">Peak ${data[peakI][2]}</text>` : ''}
      <line class="hover" x1="0" x2="0" y1="${T}" y2="${h - B}" stroke="rgba(220,230,255,0.38)" stroke-dasharray="3 4" style="opacity:0"/>`;
    const path = svg.querySelector('.line');
    const len = path.getTotalLength();
    path.style.strokeDasharray = `${len}`;
    path.style.strokeDashoffset = revealed || reducedMotion ? '0' : `${len}`;
    geom = { pts, X };
  };

  const ro = new ResizeObserver(draw);
  ro.observe(host);

  host.addEventListener('pointermove', (e) => {
    if (!geom) return;
    const r = host.getBoundingClientRect();
    const x = e.clientX - r.left;
    let best = 0;
    geom.pts.forEach(([px], i) => Math.abs(px - x) < Math.abs(geom.pts[best][0] - x) && (best = i));
    const [px, py] = geom.pts[best];
    const d = data[best];
    tip.innerHTML = `<b>${d[2]}</b>${esc(d[0])} · ${fmtDate(d[1])}`;
    tip.style.left = `${Math.min(Math.max(px, 90), r.width - 90)}px`;
    tip.style.top = `${py}px`;
    tip.classList.add('on');
    const hl = svg.querySelector('.hover');
    hl.setAttribute('x1', px);
    hl.setAttribute('x2', px);
    hl.style.opacity = 1;
  });
  host.addEventListener('pointerleave', () => {
    tip.classList.remove('on');
    const hl = svg.querySelector('.hover');
    if (hl) hl.style.opacity = 0;
  });

  return {
    reveal() {
      revealed = true;
      const path = svg.querySelector('.line');
      if (!path) return;
      path.style.transition = reducedMotion ? 'none' : 'stroke-dashoffset 2.2s cubic-bezier(.22,1,.36,1)';
      path.style.strokeDashoffset = '0';
      svg.querySelectorAll('circle, .area').forEach((c) => (c.style.opacity = 1));
    },
  };
}

// The Codeforces rating refreshes from the official public API when it answers; the
// baked-in values stay if the request fails or is blocked. LeetCode has no public
// CORS API (the community mirrors rate-limit browsers), so its numbers are baked in.
async function getJSON(url, ms = 7000) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { signal: ctl.signal });
    if (!r.ok) throw new Error(String(r.status));
    return await r.json();
  } finally {
    clearTimeout(timer);
  }
}

function setLive(key, value) {
  document.querySelectorAll(`[data-live="${key}"]`).forEach((el) => {
    if (el.dataset.count !== undefined) el.dataset.count = value;
    el.textContent = fmt.format(value);
  });
}

async function refreshLive() {
  const ok = (n, lo, hi) => Number.isFinite(n) && n >= lo && n <= hi;
  const jobs = [
    getJSON(`https://codeforces.com/api/user.info?handles=${stats.codeforces.accounts.map((a) => a.handle).join(';')}`).then((j) => {
      if (!Array.isArray(j?.result)) return;
      const main = stats.codeforces.handle.toLowerCase();
      for (const u of j.result) {
        if (!u?.handle || !ok(u.rating, 0, 4000)) continue;
        setLive(`cf-${u.handle}`, u.rating);
        const card = [...document.querySelectorAll('.cf-acct')].find((c) => c.dataset.h.toLowerCase() === u.handle.toLowerCase());
        if (card) {
          card.style.setProperty('--c', rankInk(u.rating));
          if (u.rank) card.querySelector('[data-rank]').textContent = u.rank.replace(/\b\w/g, (c) => c.toUpperCase());
          if (ok(u.maxRating, 0, 4000)) card.querySelector('[data-peak]').textContent = u.maxRating;
        }
        if (u.handle.toLowerCase() !== main) continue;
        setLive('cf', u.rating);
        const now = document.getElementById('cf-now');
        if (now) now.textContent = u.rating;
      }
    }),
  ];
  await Promise.allSettled(jobs);
}
