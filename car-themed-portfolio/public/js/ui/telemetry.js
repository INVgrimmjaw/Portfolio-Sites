// Problem solving as a car's telemetry: dials whose needles rev to the red line and settle on
// the reading when they come into view, rating traces you can scrub with the pointer, and the
// LeetCode difficulty split, plus a card for each of the three Codeforces accounts. The
// Codeforces ratings refresh live from its public API.

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const NS = 'http://www.w3.org/2000/svg';
const fmt = (n) => Math.round(n).toLocaleString('en-US');

// Codeforces ranks and their colours.
const CF_BANDS = [
  [0, 1200, '#9aa0a6', 'Newbie'],
  [1200, 1400, '#2fbf55', 'Pupil'],
  [1400, 1600, '#2ec4c4', 'Specialist'],
  [1600, 1900, '#4a7dff', 'Expert'],
  [1900, 2100, '#b05cff', 'Candidate master'],
  [2100, 2400, '#ff9a1f', 'Master'],
];

const polar = (deg, r) => {
  const a = (deg * Math.PI) / 180;
  return [100 + r * Math.sin(a), 100 - r * Math.cos(a)];
};
function arc(r, from, to) {
  const [x0, y0] = polar(from, r);
  const [x1, y1] = polar(to, r);
  return `M ${x0.toFixed(2)} ${y0.toFixed(2)} A ${r} ${r} 0 ${to - from > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`;
}

function gaugeSVG({ min, max, step, bands, color }) {
  const sweep = (v) => -135 + ((v - min) / (max - min)) * 270;
  let ticks = '';
  const n = Math.round((max - min) / step);
  for (let i = 0; i <= n * 2; i++) {
    const v = min + (i * step) / 2;
    const major = i % 2 === 0;
    const [x0, y0] = polar(sweep(v), major ? 64 : 68);
    const [x1, y1] = polar(sweep(v), 72);
    ticks += `<line class="g-tick${major ? ' major' : ''}" x1="${x0.toFixed(2)}" y1="${y0.toFixed(2)}" x2="${x1.toFixed(2)}" y2="${y1.toFixed(2)}"/>`;
    // Numbers on the major ticks, but not at the two ends: the reading sits between them.
    if (major && i > 0 && i < n * 2 && (i / 2) % Math.max(1, Math.round(n / 6)) === 0) {
      const [tx, ty] = polar(sweep(v), 52);
      ticks += `<text class="g-num" x="${tx.toFixed(2)}" y="${ty.toFixed(2)}">${v >= 1000 ? (v / 1000).toFixed(v % 1000 ? 1 : 0) + 'k' : v}</text>`;
    }
  }
  const bandArcs = (bands || [])
    .map(([a, b, c]) => `<path class="g-band" d="${arc(84, sweep(Math.max(a, min)), sweep(Math.min(b, max)))}" stroke="${c}" opacity="0.55"/>`)
    .join('');
  return `<svg viewBox="0 0 200 172" aria-hidden="true">
    <path class="g-track" d="${arc(80, -135, 135)}"/>
    ${bandArcs}
    <path class="g-fill" d="${arc(80, -135, 135)}" pathLength="100" stroke="${color}" style="--gc:${color};stroke-dasharray:100;stroke-dashoffset:100"/>
    ${ticks}
    <line class="g-needle" x1="100" y1="100" x2="100" y2="34" style="transform:rotate(-135deg)"/>
    <circle class="g-hub" cx="100" cy="100" r="7"/>
  </svg>`;
}

export function initTelemetry({ stats, cfHistory, cfOtherHistory = {}, lcHistory, reducedMotion }) {
  const lc = stats.leetcode, cf = stats.codeforces, cc = stats.codechef;
  document.getElementById('stats-note').textContent =
    `Read from the public profiles on ${stats.asOf}, and Codeforces on ${cf.asOf}. The Codeforces ratings refresh live when the page loads.`;

  const cfColor = (r) => (CF_BANDS.find(([a, b]) => r >= a && r < b) || CF_BANDS[CF_BANDS.length - 1])[2];
  const G = [
    { id: 'lc', label: 'LeetCode solved', unit: 'problems', value: lc.solved, min: 0, max: 1000, step: 100, color: '#ffb020', sub: `${lc.easy} easy · ${lc.medium} medium · ${lc.hard} hard` },
    { id: 'lcr', label: 'LeetCode contest rating', unit: `top ${lc.topPct}%`, value: lc.rating, min: 1000, max: 2200, step: 200, color: '#ff5a1f', sub: `Peak ${lc.maxRating} · ${lc.contests} contests` },
    { id: 'cf', label: 'Codeforces rating', unit: cf.rank, value: cf.rating, min: 0, max: 2400, step: 400, color: cfColor(cf.rating), bands: CF_BANDS, sub: `${cf.handle}, the best of ${cf.accounts.length} accounts` },
    { id: 'cc', label: 'CodeChef rating', unit: `${cc.stars} star`, value: cc.rating, min: 1000, max: 2200, step: 200, color: '#ff2d2d', sub: `${cc.solved} problems solved` },
    { id: 'all', label: 'Across all platforms', unit: 'problems', value: stats.totalSolved, min: 0, max: 1400, step: 200, color: '#62d2ff', sub: `LeetCode ${lc.solved} · Codeforces ${cf.solved} · CodeChef ${cc.solved}` },
  ];
  const box = document.getElementById('gauges');
  box.innerHTML = G.map((g) => `
    <div class="gauge rv" data-g="${g.id}">
      ${gaugeSVG(g)}
      <div class="gauge-read"><b>0</b><span>${esc(g.unit)}</span></div>
      <p class="gauge-label">${esc(g.label)}</p>
      <p class="gauge-sub">${esc(g.sub)}</p>
    </div>`).join('');

  function animateGauge(el, g, from = g.min) {
    const needle = el.querySelector('.g-needle');
    const fillEl = el.querySelector('.g-fill');
    const num = el.querySelector('.gauge-read b');
    const f = (v) => Math.min(1, Math.max(0, (v - g.min) / (g.max - g.min)));
    const set = (v) => {
      needle.style.transform = `rotate(${-135 + f(v) * 270}deg)`;
      fillEl.style.strokeDashoffset = String(100 - f(v) * 100);
      num.textContent = fmt(v);
    };
    if (reducedMotion) return set(g.value);
    // Rev past the reading toward the red line, then settle on it.
    const peak = Math.min(g.max, g.value + (g.max - g.min) * 0.12);
    const t0 = performance.now();
    const T1 = 900, T2 = 700;
    const ease = (t) => 1 - Math.pow(1 - t, 3);
    const tick = (now) => {
      const t = now - t0;
      if (t < T1) set(from + (peak - from) * ease(t / T1));
      else if (t < T1 + T2) set(peak + (g.value - peak) * ease((t - T1) / T2));
      else return set(g.value);
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  const io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      if (!e.isIntersecting) continue;
      io.unobserve(e.target);
      const g = G.find((x) => x.id === e.target.dataset.g);
      if (g) setTimeout(() => animateGauge(e.target, g), 120 * G.indexOf(g));
    }
  }, { threshold: 0.4 });
  box.querySelectorAll('.gauge').forEach((el) => io.observe(el));

  // One card per Codeforces account: rank colour, rating, peak, rounds, problems solved, and a
  // small line of the rating after each round.
  const histories = { [cf.handle]: cfHistory, ...cfOtherHistory };
  const accBox = document.getElementById('cf-accounts');
  accBox.innerHTML = `
    <h3 class="cf-accounts-title rv">Codeforces, three accounts <span>${fmt(cf.solved)} problems solved · ${fmt(cf.allContests)} rated rounds</span></h3>
    ${cf.accounts.map((a) => accountCard(a, histories[a.handle] || [], cfColor, a.handle === cf.handle)).join('')}`;

  // Rating traces.
  trace(document.getElementById('trace-cf'), {
    title: 'Codeforces rating', handle: 'Theonemanarmy', data: cfHistory, bands: CF_BANDS, lo: 300, hi: 2000, color: '#ff5a1f',
  });
  trace(document.getElementById('trace-lc'), {
    title: 'LeetCode contest rating', handle: 'valogreaterthanbgmi', data: lcHistory, bands: null, lo: 1400, hi: 1900, color: '#ffb020',
  });

  // Difficulty split and badges.
  const split = document.getElementById('lc-split');
  const total = lc.easy + lc.medium + lc.hard;
  split.innerHTML = `
    <div class="lc-bars rv">
      ${[['Easy', lc.easy, '#00c2a8'], ['Medium', lc.medium, '#ffb020'], ['Hard', lc.hard, '#ff375f']]
        .map(([k, v, c]) => `<div class="lc-bar"><span>${k}</span><div class="lc-track"><i style="--w:${((v / total) * 100).toFixed(1)}%;--c:${c}"></i></div><span>${v}</span></div>`)
        .join('')}
    </div>
    <div class="badges rv"><h3>Badges</h3>${[...lc.badges, ...cc.badges.map((b) => `CodeChef: ${b}`)].map((b) => `<span>${esc(b)}</span>`).join('')}</div>`;

  // Live Codeforces ratings for all three accounts, in one call.
  const ctl = new AbortController();
  setTimeout(() => ctl.abort(), 6000);
  const titleCase = (s) => String(s || '').replace(/\b\w/g, (c) => c.toUpperCase());
  const same = (a, b) => a.toLowerCase() === b.toLowerCase();
  fetch(`https://codeforces.com/api/user.info?handles=${cf.accounts.map((a) => a.handle).join(';')}`, { signal: ctl.signal })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => {
      if (j?.status !== 'OK' || !Array.isArray(j.result)) return;
      for (const u of j.result) {
        if (!u?.handle || typeof u.rating !== 'number') continue;
        const card = [...accBox.querySelectorAll('.cf-acct')].find((c) => same(c.dataset.h, u.handle));
        if (card) {
          card.style.setProperty('--c', cfColor(u.rating));
          card.querySelector('[data-r]').textContent = u.rating;
          if (u.rank) card.querySelector('[data-rank]').textContent = titleCase(u.rank);
          if (typeof u.maxRating === 'number') card.querySelector('[data-peak]').textContent = u.maxRating;
        }
        if (!same(u.handle, cf.handle)) continue;
        const g = G.find((x) => x.id === 'cf');
        const el = box.querySelector('[data-g="cf"]');
        if (u.rating === g.value) continue;
        const from = g.value;
        g.value = u.rating;
        g.color = cfColor(u.rating);
        el.querySelector('.gauge-read span').textContent = u.rank ? titleCase(u.rank) : g.unit;
        el.querySelector('.g-fill').setAttribute('stroke', g.color);
        el.querySelector('.gauge-sub').textContent = `${cf.handle} · peak ${u.maxRating} · live`;
        if (el.querySelector('.gauge-read b').textContent !== '0') animateGauge(el, g, from);
      }
    })
    .catch(() => {});
}

// A Codeforces account card. Its colour is the account's rank colour; the line is its rating
// after each rated round, scaled to its own range.
function accountCard(a, hist, cfColor, main) {
  const ratings = hist.map((h) => h[2]);
  let spark = '';
  if (ratings.length > 1) {
    const lo = Math.min(...ratings), hi = Math.max(...ratings);
    const W = 240, H = 56, P = 4;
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
    <a class="cf-acct rv" href="https://codeforces.com/profile/${encodeURIComponent(a.handle)}" target="_blank" rel="noopener" data-h="${esc(a.handle)}" style="--c:${cfColor(a.rating)}">
      <span class="cf-acct-top"><i></i><b>${esc(a.handle)}</b>${main ? '<em>Main</em>' : ''}</span>
      <span class="cf-acct-rating"><b data-r>${a.rating}</b><span><span data-rank>${esc(a.rank)}</span>${peakRank}</span></span>
      ${spark}
      <span class="cf-acct-meta"><span>Peak <b data-peak>${a.maxRating}</b></span><span><b>${a.contests}</b> rated rounds</span><span><b>${a.solved}</b> solved</span></span>
    </a>`;
}

function trace(fig, { title, handle, data, bands, lo, hi, color }) {
  const W = 520, H = 220, L = 34, R = 10, T = 8, B = 22;
  const t = data.map((d) => Date.parse(d[1]));
  const t0 = t[0], t1 = t[t.length - 1];
  const X = (ti) => L + ((ti - t0) / (t1 - t0 || 1)) * (W - L - R);
  const Y = (v) => T + (1 - (v - lo) / (hi - lo)) * (H - T - B);
  const pts = data.map((d, i) => [X(t[i]), Y(d[2])]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join(' ');
  const area = `${line} L${pts[pts.length - 1][0].toFixed(1)} ${H - B} L${pts[0][0].toFixed(1)} ${H - B} Z`;
  const gid = `tg-${handle}`;
  const bandSvg = (bands || [])
    .filter(([a, b]) => b > lo && a < hi)
    .map(([a, b, c, name]) => {
      const y0 = Y(Math.min(b, hi)), y1 = Y(Math.max(a, lo));
      return `<rect x="${L}" y="${y0.toFixed(1)}" width="${W - L - R}" height="${(y1 - y0).toFixed(1)}" fill="${c}" opacity="0.08"/><text x="${W - R - 4}" y="${(y0 + 11).toFixed(1)}" text-anchor="end">${name}</text>`;
    })
    .join('');
  const step = hi - lo > 1000 ? 400 : 100;
  let axis = '';
  for (let v = Math.ceil(lo / step) * step; v <= hi; v += step) {
    axis += `<line x1="${L}" x2="${W - R}" y1="${Y(v).toFixed(1)}" y2="${Y(v).toFixed(1)}" stroke="rgba(255,255,255,0.06)"/><text x="${L - 6}" y="${(Y(v) + 3).toFixed(1)}" text-anchor="end">${v}</text>`;
  }
  const yr0 = new Date(t0).getFullYear(), yr1 = new Date(t1).getFullYear();
  const last = data[data.length - 1];
  fig.innerHTML = `
    <div class="trace-head"><h3>${esc(title)}</h3><span>${esc(handle)} · ${data.length} contests</span></div>
    <p class="trace-read" aria-live="polite">Latest: <b>${last[2]}</b> after ${esc(last[0])}</p>
    <div class="trace">
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)} after each contest, ${yr0} to ${yr1}">
        <defs><linearGradient id="${gid}" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="${color}" stop-opacity="0.45"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient></defs>
        <g class="trace-band">${bandSvg}</g>
        <g class="trace-axis">${axis}<text x="${L}" y="${H - 6}">${yr0}</text><text x="${W - R}" y="${H - 6}" text-anchor="end">${yr1}</text></g>
        <path class="trace-area" d="${area}" fill="url(#${gid})"/>
        <path class="trace-line" d="${line}" stroke="${color}"/>
        <g class="trace-cursor" style="display:none"><line y1="${T}" y2="${H - B}"/><circle r="5" stroke="${color}"/></g>
        <rect class="trace-hit" x="${L}" y="0" width="${W - L - R}" height="${H}"/>
      </svg>
    </div>`;
  const svg = fig.querySelector('svg');
  const cursor = fig.querySelector('.trace-cursor');
  const read = fig.querySelector('.trace-read');
  const show = (clientX) => {
    const r = svg.getBoundingClientRect();
    const sx = ((clientX - r.left) / r.width) * W;
    let best = 0;
    for (let i = 1; i < pts.length; i++) if (Math.abs(pts[i][0] - sx) < Math.abs(pts[best][0] - sx)) best = i;
    const [px, py] = pts[best];
    cursor.style.display = '';
    cursor.querySelector('line').setAttribute('x1', px);
    cursor.querySelector('line').setAttribute('x2', px);
    cursor.querySelector('circle').setAttribute('cx', px);
    cursor.querySelector('circle').setAttribute('cy', py);
    const d = data[best];
    const date = new Date(d[1]).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
    read.innerHTML = `<b>${d[2]}</b> · ${esc(d[0])} · ${date}`;
  };
  svg.addEventListener('pointermove', (e) => show(e.clientX));
  svg.addEventListener('pointerdown', (e) => show(e.clientX));
  svg.addEventListener('pointerleave', () => {
    cursor.style.display = 'none';
    read.innerHTML = `Latest: <b>${last[2]}</b> after ${esc(last[0])}`;
  });
}
