// Shared with the car and space sites: the same code, in the space site's colours.
//
// Small live visuals, one per project. Each mounts into its panel and exposes start/stop so
// it only runs while on screen. Where a visual models the project (drone control law,
// Huffman/RLE/LZ77 sizes, zombie AI states, MCP tool routing) it follows the real logic.

const ICE = '#8ec5ff';
const CORAL = '#ff7f61';
const FOAM = '#eef2ff';
const DIM = 'rgba(226,232,255,0.55)';
const SANS = '"Inter Variable", system-ui, sans-serif';
const MONO = '"JetBrains Mono Variable", ui-monospace, monospace';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function addCap(el, text) {
  const c = document.createElement('span');
  c.className = 'vis-cap';
  c.textContent = text;
  el.appendChild(c);
  return c;
}
function addTag(el, text) {
  const c = document.createElement('span');
  c.className = 'vis-tag';
  c.textContent = text;
  el.appendChild(c);
  return c;
}

/** A canvas that redraws every frame while running. draw(ctx, w, h, t, dt). */
function canvasVis(el, draw, reducedMotion) {
  const c = document.createElement('canvas');
  el.appendChild(c);
  const ctx = c.getContext('2d');
  let w = 1, h = 1, raf = 0, running = false, last = 0, t = 0;
  const paint = (dt) => {
    ctx.clearRect(0, 0, w, h);
    draw(ctx, w, h, t, dt);
  };
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    t += dt;
    paint(dt);
    if (running) raf = requestAnimationFrame(frame);
  };
  const ro = new ResizeObserver(() => {
    // Layout size, not getBoundingClientRect(): on the ring wall every card is tilted and
    // pushed in depth, and the on-screen box would size the drawing for that one pose. The
    // backing store is a quarter larger than the screen needs, so a card the ring brings
    // closer (up to about 1.2x) stays sharp.
    const scale = Math.min((window.devicePixelRatio || 1) * 1.25, 3);
    w = Math.max(1, el.clientWidth);
    h = Math.max(1, el.clientHeight);
    c.width = Math.round(w * scale);
    c.height = Math.round(h * scale);
    ctx.setTransform(scale, 0, 0, scale, 0, 0);
    if (!running) paint(0);
  });
  ro.observe(el);
  return {
    start() {
      if (running) return;
      if (reducedMotion) {
        // Advance the simulation a few seconds and leave one still frame.
        for (let i = 0; i < 240; i++) { t += 1 / 60; paint(1 / 60); }
        return;
      }
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}
/** A DOM visual driven by a per-frame tick(dt). */
function tickVis(tick, reducedMotion) {
  let raf = 0, running = false, last = 0;
  const frame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    tick(dt);
    if (running) raf = requestAnimationFrame(frame);
  };
  return {
    start() {
      if (running) return;
      if (reducedMotion) { tick(3); return; }
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}

/* =========================================================== 1. Signal Desk: candles */
function candles(el, rm) {
  addCap(el, 'Illustration on simulated prices');
  addTag(el, '30-day horizon');
  const rnd = seeded(5);
  const data = [];
  let price = 1240;
  let n = 0;
  const push = () => {
    const o = price;
    const drift = Math.sin(n / 16) * 3.2 + Math.sin(n / 5) * 1.2;
    const c = o + (rnd() - 0.5) * 22 + drift;
    data.push({ o, c, h: Math.max(o, c) + rnd() * 10, l: Math.min(o, c) - rnd() * 10 });
    price = c;
    n++;
  };
  for (let i = 0; i < 70; i++) push();
  let acc = 0;
  const STEP = 0.75;
  const VIS = 46;

  return canvasVis(el, (ctx, w, h, t, dt) => {
    acc += dt;
    if (acc > STEP) { acc -= STEP; push(); if (data.length > 120) data.shift(); }
    const off = acc / STEP;
    const L = 16, R = w - 62, T = 62, B = h - 46;
    const cw = (R - L) / VIS;
    const vis = data.slice(-VIS - 1);
    let lo = Infinity, hi = -Infinity;
    vis.forEach((d) => { lo = Math.min(lo, d.l); hi = Math.max(hi, d.h); });
    const pad = (hi - lo) * 0.18;
    lo -= pad; hi += pad;
    const Y = (v) => B - ((v - lo) / (hi - lo)) * (B - T);

    // grid and price axis
    ctx.font = `500 11px ${MONO}`;
    ctx.textAlign = 'left';
    for (let i = 0; i <= 4; i++) {
      const v = lo + ((hi - lo) * i) / 4;
      const y = Y(v);
      ctx.strokeStyle = 'rgba(170,195,255,0.08)';
      ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(R, y); ctx.stroke();
      ctx.fillStyle = DIM;
      ctx.fillText(v.toFixed(0), R + 8, y + 4);
    }

    // indicators: SMA20 and ATR14
    const sma = (k, len) => { let s = 0; for (let j = k - len + 1; j <= k; j++) s += data[j].c; return s / len; };
    const atrAt = (k) => { let s = 0; for (let j = k - 13; j <= k; j++) s += data[j].h - data[j].l; return s / 14; };
    const base = data.length - vis.length;
    ctx.strokeStyle = 'rgba(142,197,255,0.7)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    vis.forEach((d, i) => {
      const k = base + i;
      if (k < 20) return;
      const x = L + (i - off + 0.5) * cw;
      const y = Y(sma(k, 20));
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    });
    ctx.stroke();

    // candles
    vis.forEach((d, i) => {
      const x = L + (i - off + 0.5) * cw;
      if (x < L - cw || x > R) return;
      const up = d.c >= d.o;
      ctx.strokeStyle = ctx.fillStyle = up ? ICE : CORAL;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x, Y(d.h)); ctx.lineTo(x, Y(d.l)); ctx.stroke();
      const y0 = Y(Math.max(d.o, d.c));
      const bh = Math.max(1.5, Math.abs(Y(d.o) - Y(d.c)));
      if (up) { ctx.globalAlpha = 0.9; ctx.fillRect(x - cw * 0.32, y0, cw * 0.64, bh); }
      else { ctx.globalAlpha = 0.9; ctx.fillRect(x - cw * 0.32, y0, cw * 0.64, bh); }
      ctx.globalAlpha = 1;
    });

    // verdict and plan from the latest bar
    const k = data.length - 1;
    const last = data[k];
    const s20 = sma(k, 20);
    const slope = (s20 - sma(k - 5, 20)) / 5;
    const atr = atrAt(k);
    const score = Math.max(-100, Math.min(100, Math.round(((last.c - s20) / atr) * 22 + (slope / atr) * 160)));
    const verdict = score >= 45 ? 'STRONG BUY' : score >= 20 ? 'BUY' : score <= -45 ? 'STRONG SELL' : score <= -20 ? 'SELL' : 'HOLD';
    const buy = score >= 20;
    if (buy) {
      const entry = last.c;
      const stop = entry - 3 * atr;
      const target = entry + 2.5 * (entry - stop);
      const band = (y, col, label, dash) => {
        if (y < T - 30 || y > B + 30) return;
        ctx.setLineDash(dash ? [5, 5] : []);
        ctx.strokeStyle = col;
        ctx.beginPath(); ctx.moveTo(L, y); ctx.lineTo(R, y); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = col;
        ctx.font = `600 11px ${SANS}`;
        ctx.fillText(label, L + 4, y - 5);
      };
      ctx.fillStyle = 'rgba(142,197,255,0.08)';
      ctx.fillRect(L, Y(entry + atr * 0.4), R - L, Y(entry - atr * 0.4) - Y(entry + atr * 0.4));
      band(Y(stop), CORAL, 'Stop, 3× ATR', true);
      band(Y(target), ICE, 'Target, 2.5R', true);
    }
    // verdict chip
    ctx.font = `700 13px ${SANS}`;
    const label = `${verdict}  ${score > 0 ? '+' : ''}${score}`;
    const tw = ctx.measureText(label).width + 22;
    ctx.fillStyle = buy ? FOAM : score <= -20 ? CORAL : 'rgba(226,232,255,0.2)';
    roundRect(ctx, 16, 16, tw, 30, 15);
    ctx.fill();
    ctx.fillStyle = buy || score <= -20 ? '#070a18' : FOAM;
    ctx.fillText(label, 27, 36);
    ctx.font = `500 11.5px ${SANS}`;
    ctx.fillStyle = DIM;
    const formula = 'score = Σ signal × measured edge';
    // Only when it clears the "30-day horizon" tag in the top-right corner.
    if (16 + tw + 12 + ctx.measureText(formula).width < w - 150) ctx.fillText(formula, 16 + tw + 12, 35);
  }, rm);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* =========================================================== 2. Market maker: order book */
function orderbook(el, rm) {
  el.insertAdjacentHTML(
    'beforeend',
    `<div class="ob">
      <div class="ob-head"><span>BTCUSDT · simulated book</span><span data-spread></span></div>
      <div class="ob-book" data-book></div>
      <div class="ob-pipe" aria-label="Three pinned threads joined by lock-free queues"><b>Market data</b><i class="ob-q"></i><b>Engine</b><i class="ob-q q2"></i><b>Gateway</b></div>
    </div>`,
  );
  addCap(el, 'Prices as int64 ticks, never floats');
  const book = el.querySelector('[data-book]');
  const spreadEl = el.querySelector('[data-spread]');
  const LV = 8;
  const rows = [];
  for (let i = 0; i < LV * 2 + 1; i++) {
    const r = document.createElement('div');
    if (i === LV) { r.className = 'ob-mid'; r.innerHTML = '<span data-mid></span><span data-pos></span>'; }
    else { r.className = `ob-row ${i < LV ? 'ask' : 'bid'}`; r.innerHTML = '<i></i><span></span><span></span>'; }
    book.appendChild(r);
    rows.push(r);
  }
  const rnd = seeded(9);
  let mid = 9712345; // ticks of 0.01
  let inv = 0;
  const sizes = Array.from({ length: LV * 2 }, () => 0.2 + rnd() * 2.4);
  let acc = 0;
  const fmtP = (ticks) => (ticks / 100).toFixed(2);
  const render = () => {
    const spread = 1 + (rnd() < 0.2 ? 1 : 0);
    const bestAsk = mid + spread;
    const bestBid = mid;
    let max = 0;
    sizes.forEach((s) => (max = Math.max(max, s)));
    for (let i = 0; i < LV; i++) {
      const ask = rows[LV - 1 - i];
      const bid = rows[LV + 1 + i];
      const a = sizes[i], b = sizes[LV + i];
      ask.children[0].style.setProperty('--w', `${(a / max) * 100}%`);
      ask.children[1].textContent = fmtP(bestAsk + i);
      ask.children[2].textContent = a.toFixed(3);
      bid.children[0].style.setProperty('--w', `${(b / max) * 100}%`);
      bid.children[1].textContent = fmtP(bestBid - i);
      bid.children[2].textContent = b.toFixed(3);
    }
    rows[LV].querySelector('[data-mid]').textContent = `mid ${fmtP(mid)}`;
    rows[LV].querySelector('[data-pos]').textContent = `position ${inv >= 0 ? '+' : ''}${inv.toFixed(3)}`;
    spreadEl.textContent = `spread ${spread} tick${spread > 1 ? 's' : ''}`;
  };
  render();
  return tickVis((dt) => {
    acc += dt;
    if (acc < 0.16) return;
    acc = 0;
    for (let i = 0; i < sizes.length; i++) sizes[i] = Math.max(0.05, sizes[i] + (rnd() - 0.5) * 0.6);
    rows.forEach((r) => r.classList?.remove('flash'));
    if (rnd() < 0.35) {
      const up = rnd() < 0.5;
      mid += up ? 1 : -1;
      const row = rows[up ? LV - 1 : LV + 1];
      row.classList.add('flash');
      inv += (up ? -1 : 1) * Math.round(rnd() * 20) / 1000;
      inv = Math.max(-0.2, Math.min(0.2, inv));
    }
    render();
  }, rm);
}

/* =========================================================== 3. InspyreX: network */
function network(el, rm) {
  addCap(el, 'Stories, cheers and messages moving through follows');
  const rnd = seeded(17);
  const N = 30;
  const nodes = Array.from({ length: N }, (_, i) => {
    const a = (i / N) * Math.PI * 2 + rnd() * 0.4;
    const r = 0.18 + rnd() * 0.3;
    return { bx: 0.5 + Math.cos(a) * r * 1.25, by: 0.5 + Math.sin(a) * r, ph: rnd() * 6.28, big: rnd() < 0.18, pulse: 0 };
  });
  const edges = [];
  nodes.forEach((n, i) => {
    const d = nodes.map((m, j) => [j, Math.hypot(m.bx - n.bx, m.by - n.by)]).filter(([j]) => j !== i).sort((a, b) => a[1] - b[1]);
    for (let k = 0; k < 3; k++) {
      const j = d[k][0];
      if (!edges.some(([a, b]) => (a === i && b === j) || (a === j && b === i))) edges.push([i, j]);
    }
  });
  const packets = [];
  let spawn = 0;
  const kinds = [
    { c: ICE, label: 'message' },
    { c: CORAL, label: 'cheer' },
    { c: FOAM, label: 'follow request' },
  ];
  return canvasVis(el, (ctx, w, h, t, dt) => {
    const P = (n) => [n.bx * w + Math.sin(t * 0.6 + n.ph) * 6, n.by * h + Math.cos(t * 0.5 + n.ph) * 6];
    spawn -= dt;
    if (spawn <= 0) {
      spawn = 0.22;
      const e = edges[Math.floor(rnd() * edges.length)];
      packets.push({ e, dir: rnd() < 0.5, t: 0, k: kinds[Math.floor(rnd() * 3)] });
    }
    ctx.lineWidth = 1;
    edges.forEach(([a, b]) => {
      const [x1, y1] = P(nodes[a]);
      const [x2, y2] = P(nodes[b]);
      ctx.strokeStyle = 'rgba(170,195,255,0.14)';
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    });
    for (let i = packets.length - 1; i >= 0; i--) {
      const p = packets[i];
      p.t += dt * 0.9;
      const [a, b] = p.dir ? p.e : [p.e[1], p.e[0]];
      if (p.t >= 1) { nodes[b].pulse = 1; packets.splice(i, 1); continue; }
      const [x1, y1] = P(nodes[a]);
      const [x2, y2] = P(nodes[b]);
      const x = x1 + (x2 - x1) * p.t, y = y1 + (y2 - y1) * p.t;
      ctx.strokeStyle = p.k.c;
      ctx.globalAlpha = 0.5;
      ctx.beginPath(); ctx.moveTo(x1 + (x2 - x1) * Math.max(0, p.t - 0.25), y1 + (y2 - y1) * Math.max(0, p.t - 0.25)); ctx.lineTo(x, y); ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = p.k.c;
      ctx.beginPath(); ctx.arc(x, y, 2.6, 0, 7); ctx.fill();
    }
    nodes.forEach((n) => {
      const [x, y] = P(n);
      const r = n.big ? 9 : 5;
      if (n.pulse > 0) {
        n.pulse -= dt * 1.4;
        ctx.strokeStyle = `rgba(142,197,255,${n.pulse * 0.6})`;
        ctx.beginPath(); ctx.arc(x, y, r + (1 - n.pulse) * 16, 0, 7); ctx.stroke();
      }
      ctx.fillStyle = n.big ? 'rgba(255,127,97,0.2)' : 'rgba(142,197,255,0.12)';
      ctx.strokeStyle = n.big ? CORAL : ICE;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fill(); ctx.stroke();
      if (n.big) {
        ctx.fillStyle = FOAM;
        ctx.beginPath(); ctx.arc(x, y, 2.5, 0, 7); ctx.fill();
      }
    });
    // in-place labels
    ctx.font = `600 12px ${SANS}`;
    kinds.forEach((k, i) => {
      ctx.fillStyle = k.c;
      ctx.beginPath(); ctx.arc(22, 24 + i * 20, 4, 0, 7); ctx.fill();
      ctx.fillStyle = DIM;
      ctx.fillText(k.label, 34, 28 + i * 20);
    });
  }, rm);
}

/* =========================================================== 4. NoterAI: chat agent */
function chat(el, rm) {
  el.insertAdjacentHTML(
    'beforeend',
    `<div class="chat"><div class="chat-log" data-log aria-live="off"></div>
      <div class="notes"><h4>Your notes</h4><div data-notes></div></div></div>`,
  );
  addCap(el, 'Re-creation of the agent loop with its real tool names');
  const log = el.querySelector('[data-log]');
  const notesEl = el.querySelector('[data-notes]');
  const initial = ['Finish chapter 4', 'Call the bank'];
  let notes = [];
  const renderNotes = (newest) => {
    notesEl.innerHTML = notes
      .map((n) => `<div class="note ${n.done ? 'done' : ''} ${n.text === newest ? 'new' : ''}" data-text="${esc(n.text)}"><i></i><span>${esc(n.text)}</span></div>`)
      .join('');
  };
  const steps = [
    { u: 'remind me to buy milk', tool: 'create_note({ text: "Buy milk" })', a: 'Added “Buy milk”.', act: () => notes.push({ text: 'Buy milk' }), newest: 'Buy milk' },
    { u: 'also book a gym slot for friday', tool: 'create_note({ text: "Book gym slot for Friday" })', a: 'Added it to your notes.', act: () => notes.push({ text: 'Book gym slot for Friday' }), newest: 'Book gym slot for Friday' },
    { u: 'I bought milk', tool: 'complete_note({ query: "bought milk" })', a: 'Marked “Buy milk” as done.', act: () => (notes.find((n) => n.text === 'Buy milk').done = true) },
    { u: 'delete the gym note', tool: 'delete_note({ query: "gym" })', a: 'Deleted “Book gym slot for Friday”.', act: () => {
      const n = notesEl.querySelector('[data-text="Book gym slot for Friday"]');
      n?.classList.add('gone');
      setTimeout(() => { notes = notes.filter((x) => !x.text.startsWith('Book gym')); renderNotes(); }, 400);
    } },
  ];
  // Build a timeline of actions.
  const tl = [];
  let at = 0.4;
  steps.forEach((s) => {
    const typeDur = s.u.length * 0.045;
    tl.push({ at, type: 'user', s, dur: typeDur });
    at += typeDur + 0.35;
    tl.push({ at, type: 'tool', s });
    at += 0.75;
    tl.push({ at, type: 'act', s });
    at += 0.4;
    tl.push({ at, type: 'agent', s });
    at += 1.5;
  });
  tl.push({ at: at + 1.2, type: 'reset' });
  let time = 0, idx = 0, typing = null;
  const add = (cls, text) => {
    const m = document.createElement('div');
    m.className = `msg ${cls}`;
    m.textContent = text;
    log.appendChild(m);
    while (log.children.length > 7) log.firstChild.remove();
    return m;
  };
  const reset = () => {
    log.innerHTML = '';
    notes = initial.map((text) => ({ text }));
    renderNotes();
    time = 0; idx = 0; typing = null;
  };
  reset();
  return tickVis((dt) => {
    time += dt;
    if (typing) {
      const k = Math.min(1, (time - typing.at) / typing.dur);
      typing.el.textContent = typing.s.u.slice(0, Math.ceil(k * typing.s.u.length));
      if (k >= 1) { typing.el.classList.remove('caret'); typing = null; }
    }
    while (idx < tl.length && tl[idx].at <= time) {
      const e = tl[idx++];
      if (e.type === 'user') { const m = add('user caret', ''); typing = { el: m, at: e.at, dur: e.dur, s: e.s }; }
      if (e.type === 'tool') add('tool', `→ ${e.s.tool}`);
      if (e.type === 'act') { e.s.act(); if (e.s.newest || e.s.u.startsWith('I bought')) renderNotes(e.s.newest); }
      if (e.type === 'agent') add('agent', e.s.a);
      if (e.type === 'reset') reset();
    }
  }, rm);
}

/* =========================================================== 5. MCP gateway: routing */
function mcp(el, rm) {
  const NS = 'http://www.w3.org/2000/svg';
  const clients = [['Claude Code', 64], ['Cursor', 150], ['Chat agent', 236]];
  const servers = [['WooCommerce', 'woocommerce', 92], ['Utilities', 'utilities', 162], ['Notes', 'notes', 232]];
  const box = (x, y, w, h, label, sub, strong) => `
    <g><rect x="${x - w / 2}" y="${y - h / 2}" width="${w}" height="${h}" rx="10" fill="${strong ? 'rgba(238,242,255,0.95)' : 'rgba(7,10,24,0.85)'}" stroke="rgba(170,195,255,0.45)"/>
    <text x="${x}" y="${y + (sub ? -2 : 4)}" text-anchor="middle" font-family='${SANS}' font-weight="700" font-size="11.5" fill="${strong ? '#070a18' : FOAM}">${label}</text>
    ${sub ? `<text x="${x}" y="${y + 12}" text-anchor="middle" font-family='${MONO}' font-size="9" fill="${strong ? '#161c3c' : DIM}">${sub}</text>` : ''}</g>`;
  let paths = '';
  clients.forEach(([, y], i) => (paths += `<path id="mc${i}" d="M 104 ${y} C 140 ${y}, 140 150, 168 150" fill="none" stroke="rgba(170,195,255,0.25)"/>`));
  servers.forEach(([, , y], i) => (paths += `<path id="ms${i}" d="M 232 150 C 262 150, 262 ${y}, 290 ${y}" fill="none" stroke="rgba(170,195,255,0.25)"/>`));
  el.insertAdjacentHTML(
    'beforeend',
    `<svg viewBox="0 0 400 300" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Clients call one MCP endpoint; the gateway routes each tool call to the right upstream server and writes it to the audit log">
      ${paths}
      <path d="M 340 76 L 340 44" stroke="rgba(170,195,255,0.25)" fill="none"/>
      <path d="M 200 184 L 200 214" stroke="rgba(170,195,255,0.25)" fill="none"/>
      ${clients.map(([n, y]) => box(58, y, 92, 30, n)).join('')}
      ${box(200, 150, 64, 64, 'Gateway', '/mcp', true)}
      ${servers.map(([n, , y]) => box(340, y, 100, 30, n, 'MCP server')).join('')}
      ${box(340, 30, 100, 24, 'WordPress store')}
      <rect x="120" y="214" width="160" height="58" rx="10" fill="rgba(3,5,14,0.75)" stroke="rgba(170,195,255,0.3)"/>
      <text x="130" y="230" font-family='${SANS}' font-weight="700" font-size="10.5" fill="${DIM}">Audit log · PostgreSQL</text>
      <g data-audit font-family='${MONO}' font-size="8.6" fill="${FOAM}"></g>
      <text data-tool x="200" y="118" text-anchor="middle" font-family='${MONO}' font-size="9.5" fill="${ICE}"></text>
      <g data-packets></g>
    </svg>`,
  );
  addCap(el, 'Real tool names from the gateway');
  const svg = el.querySelector('svg');
  const audit = svg.querySelector('[data-audit]');
  const toolText = svg.querySelector('[data-tool]');
  const pk = svg.querySelector('[data-packets]');
  const cPaths = clients.map((_, i) => svg.getElementById(`mc${i}`));
  const sPaths = servers.map((_, i) => svg.getElementById(`ms${i}`));
  const calls = [
    { c: 0, s: 0, tool: 'woocommerce__list_orders' },
    { c: 2, s: 0, tool: 'woocommerce__create_product' },
    { c: 1, s: 1, tool: 'utilities__convert_currency' },
    { c: 2, s: 2, tool: 'notes__add_note' },
    { c: 1, s: -1, tool: 'revoked key → 401' },
  ];
  const lines = [];
  let ci = 0, phase = 0, pt = 0, dot = null;
  const newDot = () => {
    const d = document.createElementNS(NS, 'circle');
    d.setAttribute('r', '4.5');
    pk.appendChild(d);
    return d;
  };
  const log = (text, ok) => {
    lines.unshift([text, ok]);
    lines.length = Math.min(lines.length, 3);
    // Lines stay inside the 160-unit audit box (JetBrains Mono advances about 0.6 em).
    const fit = (tx) => (tx.length * 8.6 * 0.6 > 146 ? ' textLength="146" lengthAdjust="spacingAndGlyphs"' : '');
    audit.innerHTML = lines.map(([tx, good], i) => `<text x="130" y="${246 + i * 11}" fill="${good ? FOAM : CORAL}" opacity="${1 - i * 0.25}"${fit(tx)}>${esc(tx)}</text>`).join('');
  };
  const at = (path, k) => path.getPointAtLength(path.getTotalLength() * k);
  return tickVis((dt) => {
    const call = calls[ci];
    if (!dot) dot = newDot();
    pt += dt * 1.6;
    const blocked = call.s < 0;
    dot.setAttribute('fill', blocked && phase >= 1 ? CORAL : phase >= 2 ? FOAM : ICE);
    let p;
    if (phase === 0) { p = at(cPaths[call.c], Math.min(1, pt)); toolText.textContent = call.tool; }
    else if (phase === 1) { p = blocked ? at(cPaths[call.c], Math.max(0, 1 - pt)) : at(sPaths[call.s], Math.min(1, pt)); }
    else if (phase === 2) p = at(sPaths[call.s], Math.max(0, 1 - pt));
    else p = at(cPaths[call.c], Math.max(0, 1 - pt));
    dot.setAttribute('cx', p.x);
    dot.setAttribute('cy', p.y);
    if (pt >= 1) {
      pt = 0;
      phase++;
      if (phase === 1) log(blocked ? `✕ ${clients[call.c][0].toLowerCase()} · ${call.tool}` : `✓ ${call.tool}`, !blocked);
      if ((blocked && phase === 2) || phase === 4) {
        phase = 0;
        ci = (ci + 1) % calls.length;
      }
    }
  }, rm);
}

/* =========================================================== 6. Drones: formation control */
function hungarian(cost) {
  const n = cost.length;
  const INF = 1e18;
  const u = new Float64Array(n + 1), v = new Float64Array(n + 1);
  const p = new Int32Array(n + 1), way = new Int32Array(n + 1);
  for (let i = 1; i <= n; i++) {
    p[0] = i;
    let j0 = 0;
    const minv = new Float64Array(n + 1).fill(INF);
    const used = new Uint8Array(n + 1);
    do {
      used[j0] = 1;
      const i0 = p[j0];
      let delta = INF, j1 = 0;
      for (let j = 1; j <= n; j++) {
        if (used[j]) continue;
        const cur = cost[i0 - 1][j - 1] - u[i0] - v[j];
        if (cur < minv[j]) { minv[j] = cur; way[j] = j0; }
        if (minv[j] < delta) { delta = minv[j]; j1 = j; }
      }
      for (let j = 0; j <= n; j++) {
        if (used[j]) { u[p[j]] += delta; v[j] -= delta; } else minv[j] -= delta;
      }
      j0 = j1;
    } while (p[j0] !== 0);
    do { const j1 = way[j0]; p[j0] = p[j1]; j0 = j1; } while (j0);
  }
  const ans = new Array(n);
  for (let j = 1; j <= n; j++) ans[p[j] - 1] = j - 1;
  return ans;
}

function letterPoints(strokes, n) {
  const segs = [];
  strokes.forEach((s) => { for (let i = 0; i < s.length - 1; i++) segs.push([s[i], s[i + 1]]); });
  const lens = segs.map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1]));
  const total = lens.reduce((a, b) => a + b, 0);
  const pts = [];
  for (let k = 0; k < n; k++) {
    let d = ((k + 0.5) / n) * total;
    let i = 0;
    while (i < segs.length - 1 && d > lens[i]) { d -= lens[i]; i++; }
    const [a, b] = segs[i];
    const f = lens[i] ? d / lens[i] : 0;
    pts.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return pts;
}
const arc = (cx, cy, r, a0, a1, k = 8) => Array.from({ length: k + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / k; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
const LETTERS = {
  I: [[[-0.9, -1], [0.9, -1]], [[0, -1], [0, 1]], [[-0.9, 1], [0.9, 1]]],
  R: [[[-0.8, 1], [-0.8, -1], [0.15, -1]], arc(0.15, -0.5, 0.5, -Math.PI / 2, Math.PI / 2), [[0.15, 0], [-0.8, 0]], [[-0.1, 0], [0.8, 1]]],
  T: [[[-1, -1], [1, -1]], [[0, -1], [0, 1]]],
  E: [[[0.8, -1], [-0.8, -1], [-0.8, 1], [0.8, 1]], [[-0.8, 0], [0.5, 0]]],
};

function drones(el, rm) {
  addCap(el, 'Re-creation of the control law: Hungarian assignment, consensus, repulsion');
  const rnd = seeded(29);
  const N = 17;
  const order = ['I', 'R', 'T', 'E'];
  const ds = Array.from({ length: N }, () => ({ x: (rnd() - 0.5) * 4, y: (rnd() - 0.5) * 3, vx: 0, vy: 0, tx: 0, ty: 0, alive: true, fall: 0, trail: [] }));
  const obstacles = [[-2.2, -1.3], [2.3, 0.9], [1.9, -1.6]];
  let li = -1, clock = 0, cycle = 0, failed = -1, wind = [0, 0], windT = 0, note = '';
  const SWITCH = 4.2;
  const plan = () => {
    const alive = ds.map((d, i) => (d.alive ? i : -1)).filter((i) => i >= 0);
    const pts = letterPoints(LETTERS[order[li]], alive.length).map(([x, y]) => [x * 1.05, y * 1.25]);
    const cost = alive.map((i) => pts.map(([x, y]) => Math.hypot(ds[i].x - x, ds[i].y - y)));
    const asg = hungarian(cost);
    alive.forEach((i, k) => { ds[i].tx = pts[asg[k]][0]; ds[i].ty = pts[asg[k]][1]; });
  };
  const next = () => { li = (li + 1) % order.length; if (li === 0) cycle++; plan(); };
  next();

  return canvasVis(el, (ctx, w, h, t, dt) => {
    clock += dt;
    if (clock > SWITCH) { clock = 0; next(); }
    windT -= dt;
    if (windT <= 0) { windT = 1; wind = [(rnd() - 0.5) * 0.5, (rnd() - 0.5) * 0.3]; }
    // one failure per cycle, during the R; the drone is restored when the cycle restarts
    if (order[li] === 'R' && clock > 2.4 && failed < 0) {
      failed = Math.floor(rnd() * N);
      ds[failed].alive = false;
      note = `Drone ${failed + 1} failed. Re-planned for ${N - 1}.`;
      plan();
    }
    if (order[li] === 'I' && clock < dt * 2 && failed >= 0 && cycle > 0) {
      const d = ds[failed];
      Object.assign(d, { alive: true, x: 0, y: 2.6, vx: 0, vy: -1, fall: 0, trail: [] });
      failed = -1;
      note = '';
      plan();
    }
    const alive = ds.filter((d) => d.alive);
    const err = alive.reduce((s, d) => s + Math.hypot(d.x - d.tx, d.y - d.ty), 0) / alive.length;
    const k = Math.min(1, Math.max(0, (err - 0.1) / 1.2));
    const alpha = 3 + k * 4;
    const beta = 2 * Math.sqrt(alpha) * 0.85;
    const sub = 3;
    const h2 = dt / sub;
    for (let s = 0; s < sub; s++) {
      ds.forEach((d, i) => {
        if (!d.alive) { d.vy += 6 * h2; d.y += d.vy * h2; d.fall += h2; return; }
        let ax = -alpha * (d.x - d.tx) - beta * d.vx + wind[0];
        let ay = -alpha * (d.y - d.ty) - beta * d.vy + wind[1];
        ds.forEach((o, j) => {
          if (i === j || !o.alive) return;
          const dx = d.x - o.x, dy = d.y - o.y, r = Math.hypot(dx, dy);
          if (r < 0.32 && r > 1e-4) { const m = 2 * (0.32 / r - 1) ** 2; ax += (m * dx) / r; ay += (m * dy) / r; }
        });
        obstacles.forEach(([ox, oy]) => {
          const dx = d.x - ox, dy = d.y - oy, r = Math.hypot(dx, dy);
          if (r < 0.6 && r > 1e-4) { const m = 4 * (0.6 / r - 1) ** 2; ax += (m * dx) / r; ay += (m * dy) / r; }
        });
        const amax = 14;
        const am = Math.hypot(ax, ay);
        if (am > amax) { ax *= amax / am; ay *= amax / am; }
        d.vx += ax * h2; d.vy += ay * h2;
        d.x += d.vx * h2; d.y += d.vy * h2;
      });
    }
    // draw
    const sc = Math.min(w / 6.4, h / 5.2);
    const X = (x) => w / 2 + x * sc;
    const Y = (y) => h / 2 + y * sc * 0.92 + 6;
    obstacles.forEach(([ox, oy]) => {
      ctx.fillStyle = 'rgba(255,127,97,0.12)';
      ctx.strokeStyle = 'rgba(255,127,97,0.5)';
      ctx.beginPath(); ctx.arc(X(ox), Y(oy), sc * 0.14, 0, 7); ctx.fill(); ctx.stroke();
    });
    ds.forEach((d) => {
      if (d.alive) {
        ctx.strokeStyle = 'rgba(142,197,255,0.18)';
        ctx.beginPath(); ctx.arc(X(d.tx), Y(d.ty), 3, 0, 7); ctx.stroke();
      }
      d.trail.push([d.x, d.y]);
      if (d.trail.length > 14) d.trail.shift();
      ctx.strokeStyle = d.alive ? 'rgba(142,197,255,0.25)' : 'rgba(255,127,97,0.3)';
      ctx.beginPath();
      d.trail.forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y))));
      ctx.stroke();
      if (!d.alive && Y(d.y) > h + 20) return;
      const x = X(d.x), y = Y(d.y);
      const r = Math.max(2.2, sc * 0.045);
      ctx.fillStyle = d.alive ? FOAM : CORAL;
      ctx.strokeStyle = d.alive ? ICE : CORAL;
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(x - r * 1.6, y - r * 1.6); ctx.lineTo(x + r * 1.6, y + r * 1.6); ctx.moveTo(x + r * 1.6, y - r * 1.6); ctx.lineTo(x - r * 1.6, y + r * 1.6); ctx.stroke();
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([a, b]) => { ctx.beginPath(); ctx.arc(x + a * r * 1.6, y + b * r * 1.6, r * 0.75, 0, 7); ctx.stroke(); });
      ctx.beginPath(); ctx.arc(x, y, r * 0.7, 0, 7); ctx.fill();
    });
    ctx.font = `700 13px ${SANS}`;
    ctx.fillStyle = FOAM;
    ctx.fillText(`Letter ${order[li]} · ${alive.length} drones`, 16, 28);
    ctx.font = `500 11.5px ${MONO}`;
    ctx.fillStyle = DIM;
    ctx.fillText(`α ${alpha.toFixed(1)}  β ${beta.toFixed(1)}  error ${err.toFixed(2)} m`, 16, 46);
    if (note) { ctx.fillStyle = CORAL; ctx.font = `600 12px ${SANS}`; ctx.fillText(note, 16, 64); }
    // wind arrow
    const wx = w - 46, wy = 30, ang = Math.atan2(wind[1], wind[0]), wl = 10 + Math.hypot(...wind) * 30;
    ctx.strokeStyle = DIM;
    ctx.beginPath(); ctx.moveTo(wx - Math.cos(ang) * wl, wy - Math.sin(ang) * wl); ctx.lineTo(wx + Math.cos(ang) * wl, wy + Math.sin(ang) * wl); ctx.stroke();
    ctx.beginPath(); ctx.arc(wx + Math.cos(ang) * wl, wy + Math.sin(ang) * wl, 2.5, 0, 7); ctx.fillStyle = DIM; ctx.fill();
    ctx.font = `500 11px ${SANS}`;
    ctx.fillText('wind', wx - 12, wy + 24);
  }, rm);
}

/* =========================================================== 7. CFOP: 3D cube */
function cube(el, rm) {
  el.insertAdjacentHTML('beforeend', '<div class="cube-stage"><div class="cube" data-cube></div></div><div class="cube-move"><b data-mv>—</b><span data-phase>Scrambling</span></div>');
  addCap(el, 'Move notation from the solver: UC, RCC …');
  const cubeEl = el.querySelector('[data-cube]');
  const mvEl = el.querySelector('[data-mv]');
  const phEl = el.querySelector('[data-phase]');
  const COLORS = { R: '#e8423f', L: '#ff8a3d', U: '#f5f7fa', D: '#ffd23f', F: '#2fbf71', B: '#2f7bf6' };
  const faces = [
    ['translateZ(calc(var(--s) / 2))', 'z', 1, 'F'],
    ['rotateY(180deg) translateZ(calc(var(--s) / 2))', 'z', -1, 'B'],
    ['rotateY(90deg) translateZ(calc(var(--s) / 2))', 'x', 1, 'R'],
    ['rotateY(-90deg) translateZ(calc(var(--s) / 2))', 'x', -1, 'L'],
    ['rotateX(90deg) translateZ(calc(var(--s) / 2))', 'y', -1, 'U'],
    ['rotateX(-90deg) translateZ(calc(var(--s) / 2))', 'y', 1, 'D'],
  ];
  let size = 50;
  const cubies = [];
  for (let x = -1; x <= 1; x++)
    for (let y = -1; y <= 1; y++)
      for (let z = -1; z <= 1; z++) {
        const c = document.createElement('div');
        c.className = 'cubie';
        const pos = { x, y, z };
        c.innerHTML = faces.map(([tf, ax, v, col]) => `<b style="transform:${tf};${pos[ax] === v ? `--c:${COLORS[col]}` : ''}"></b>`).join('');
        cubeEl.appendChild(c);
        cubies.push({ el: c, p: [x, y, z], R: new DOMMatrix() });
      }
  const apply = (q, axis = [0, 1, 0], deg = 0) => {
    q.el.style.transform = `rotate3d(${axis.join(',')},${deg}deg) translate3d(${q.p[0] * size}px,${q.p[1] * size}px,${q.p[2] * size}px) ${q.R.toString()}`;
  };
  const ro = new ResizeObserver(() => {
    // Layout size, not the on-screen box, which the ring's 3D transforms distort.
    size = Math.round(Math.min(el.clientWidth, el.clientHeight) * 0.15);
    el.style.setProperty('--s', `${size - 2}px`);
    cubies.forEach((q) => apply(q));
  });
  ro.observe(el);

  const MOVES = { U: [[0, -1, 0], 1, -1], D: [[0, 1, 0], 1, 1], R: [[1, 0, 0], 0, 1], L: [[-1, 0, 0], 0, -1], F: [[0, 0, 1], 2, 1], B: [[0, 0, -1], 2, -1] };
  const NAMES = { U: 'U', D: 'D', R: 'R', L: 'L', F: 'F', B: 'B' };
  const rnd = seeded(77);
  let queue = [];
  let busy = false;
  let running = false;
  let spin = 35;
  let raf = 0;
  let last = 0;

  const turn = (face, cw) =>
    new Promise((resolve) => {
      const [axis, ai, val] = MOVES[face];
      const deg = cw ? 90 : -90;
      mvEl.textContent = `${NAMES[face]}${cw ? 'C' : 'CC'}`;
      const layer = cubies.filter((q) => q.p[ai] === val);
      layer.forEach((q) => { q.el.style.transition = 'none'; apply(q, axis, 0); });
      void cubeEl.offsetWidth;
      layer.forEach((q) => { q.el.style.transition = 'transform 0.42s cubic-bezier(0.65, 0, 0.35, 1)'; apply(q, axis, deg); });
      setTimeout(() => {
        const rot = new DOMMatrix().rotateAxisAngle(axis[0], axis[1], axis[2], deg);
        layer.forEach((q) => {
          const pt = rot.transformPoint(new DOMPoint(q.p[0], q.p[1], q.p[2]));
          q.p = [Math.round(pt.x), Math.round(pt.y), Math.round(pt.z)];
          q.R = rot.multiply(q.R);
          q.el.style.transition = 'none';
          apply(q);
        });
        resolve();
      }, 470);
    });

  const plan = () => {
    const faces6 = Object.keys(MOVES);
    const scramble = [];
    let prev = '';
    for (let i = 0; i < 10; i++) {
      let f;
      do f = faces6[Math.floor(rnd() * 6)]; while (f === prev);
      prev = f;
      scramble.push([f, rnd() < 0.5]);
    }
    const solve = scramble.slice().reverse().map(([f, cw]) => [f, !cw]);
    queue = [['phase', 'Scrambling'], ...scramble, ['phase', 'Solving'], ...solve, ['phase', 'Solved'], ['wait', 1400]];
  };

  const pump = async () => {
    if (busy || !running) return;
    busy = true;
    while (running) {
      if (!queue.length) plan();
      const item = queue.shift();
      if (item[0] === 'phase') { phEl.textContent = item[1]; continue; }
      if (item[0] === 'wait') { await new Promise((r) => setTimeout(r, item[1])); continue; }
      await turn(item[0], item[1]);
      await new Promise((r) => setTimeout(r, 120));
    }
    busy = false;
  };
  const spinFrame = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    spin += dt * 14;
    cubeEl.style.setProperty('--spin', `${spin}deg`);
    if (running) raf = requestAnimationFrame(spinFrame);
  };
  return {
    start() {
      if (running || rm) return;
      running = true;
      last = performance.now();
      raf = requestAnimationFrame(spinFrame);
      pump();
    },
    stop() {
      running = false;
      cancelAnimationFrame(raf);
    },
  };
}

/* =========================================================== 8. Uncharted: sonar */
function sonar(el, rm) {
  addCap(el, 'Zombie AI from the C# script: guard, pursue, attack');
  const rnd = seeded(61);
  const Z = 6;
  const zs = Array.from({ length: Z }, () => spawnZ());
  function spawnZ() {
    const a = rnd() * Math.PI * 2;
    return { x: Math.cos(a) * 0.9, y: Math.sin(a) * 0.9, px: (rnd() - 0.5) * 1.6, py: (rnd() - 0.5) * 1.6, hp: 100, state: 'guard', cd: 0, dead: 0, seen: 0 };
  }
  let hp = 120, sweep = 0, shoot = 0, flash = 0;
  const VISION = 0.55, ATTACK = 0.13;
  return canvasVis(el, (ctx, w, h, t, dt) => {
    const cx = w / 2, cy = h / 2 + 4, R = Math.min(w, h) * 0.42;
    const prevSweep = sweep;
    sweep = (sweep + dt * 2.6) % (Math.PI * 2);
    // simulation
    shoot -= dt;
    zs.forEach((z, i) => {
      if (z.dead > 0) {
        z.dead -= dt;
        if (z.dead <= 0) zs[i] = spawnZ();
        return;
      }
      const d = Math.hypot(z.x, z.y);
      z.state = d < ATTACK ? 'attack' : d < VISION ? 'pursue' : 'guard';
      if (z.state === 'guard') {
        const dx = z.px - z.x, dy = z.py - z.y, dd = Math.hypot(dx, dy);
        if (dd < 0.05) { z.px = (rnd() - 0.5) * 1.7; z.py = (rnd() - 0.5) * 1.7; }
        else { z.x += (dx / dd) * dt * 0.06; z.y += (dy / dd) * dt * 0.06; }
      } else if (z.state === 'pursue') {
        z.x -= (z.x / d) * dt * 0.13; z.y -= (z.y / d) * dt * 0.13;
      } else {
        z.cd -= dt;
        if (z.cd <= 0) { z.cd = 3; hp -= 5; flash = 1; }
      }
      const ang = (Math.atan2(z.y, z.x) + Math.PI * 2) % (Math.PI * 2);
      const passed = prevSweep <= sweep ? ang > prevSweep && ang <= sweep : ang > prevSweep || ang <= sweep;
      if (passed) z.seen = 1;
      z.seen = Math.max(0.25, z.seen - dt * 0.35);
    });
    if (shoot <= 0) {
      const tgt = zs.filter((z) => z.dead <= 0 && z.state !== 'guard').sort((a, b) => Math.hypot(a.x, a.y) - Math.hypot(b.x, b.y))[0];
      if (tgt) { tgt.hp -= 34; tgt.shot = 0.25; if (tgt.hp <= 0) tgt.dead = 3.5; }
      shoot = 1.5;
    }
    if (hp <= 0) hp = 120;
    flash = Math.max(0, flash - dt * 2);

    // rings and sweep
    ctx.strokeStyle = 'rgba(170,195,255,0.16)';
    ctx.lineWidth = 1;
    [0.25, 0.5, 0.75, 1].forEach((k) => { ctx.beginPath(); ctx.arc(cx, cy, R * k, 0, 7); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(cx - R, cy); ctx.lineTo(cx + R, cy); ctx.moveTo(cx, cy - R); ctx.lineTo(cx, cy + R); ctx.stroke();
    if (ctx.createConicGradient) {
      const g = ctx.createConicGradient(sweep - 0.9, cx, cy);
      g.addColorStop(0, 'rgba(142,197,255,0)');
      g.addColorStop(0.143, 'rgba(142,197,255,0.28)');
      g.addColorStop(0.144, 'rgba(142,197,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fill();
    }
    ctx.strokeStyle = ICE;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(sweep) * R, cy + Math.sin(sweep) * R); ctx.stroke();
    // vision and attack radii around the player
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = 'rgba(238,242,255,0.3)';
    ctx.beginPath(); ctx.arc(cx, cy, R * VISION, 0, 7); ctx.stroke();
    ctx.strokeStyle = 'rgba(255,127,97,0.55)';
    ctx.beginPath(); ctx.arc(cx, cy, R * ATTACK, 0, 7); ctx.stroke();
    ctx.setLineDash([]);
    ctx.font = `500 10.5px ${SANS}`;
    ctx.fillStyle = DIM;
    ctx.fillText('vision radius', cx + R * VISION * 0.72, cy - R * VISION * 0.72);
    // player
    ctx.fillStyle = flash > 0 ? CORAL : FOAM;
    ctx.beginPath(); ctx.arc(cx, cy, 5, 0, 7); ctx.fill();
    // zombies
    zs.forEach((z) => {
      const x = cx + z.x * R, y = cy + z.y * R;
      if (z.dead > 0) {
        ctx.strokeStyle = `rgba(255,127,97,${z.dead / 3.5 * 0.6})`;
        ctx.beginPath(); ctx.arc(x, y, 6 + (3.5 - z.dead) * 4, 0, 7); ctx.stroke();
        return;
      }
      const col = z.state === 'attack' ? CORAL : z.state === 'pursue' ? '#ffc4b5' : ICE;
      ctx.globalAlpha = z.seen;
      ctx.fillStyle = col;
      ctx.beginPath(); ctx.arc(x, y, 4.5, 0, 7); ctx.fill();
      if (z.shot > 0) { z.shot -= dt; ctx.strokeStyle = FOAM; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(x, y); ctx.stroke(); }
      ctx.font = `600 10.5px ${SANS}`;
      ctx.fillText(z.state, x + 8, y + 4);
      ctx.globalAlpha = 1;
    });
    // HUD
    ctx.font = `700 12px ${SANS}`;
    ctx.fillStyle = FOAM;
    ctx.fillText('Megan', 16, 26);
    ctx.fillStyle = 'rgba(238,242,255,0.15)';
    roundRect(ctx, 16, 34, 120, 8, 4); ctx.fill();
    ctx.fillStyle = hp > 40 ? ICE : CORAL;
    roundRect(ctx, 16, 34, (120 * hp) / 120, 8, 4); ctx.fill();
    ctx.font = `500 11px ${MONO}`;
    ctx.fillStyle = DIM;
    ctx.fillText(`${hp}/120`, 142, 42);
  }, rm);
}

/* =========================================================== 9. Compression: live calculator */
function compress(el) {
  el.insertAdjacentHTML(
    'beforeend',
    `<div class="comp">
      <label for="comp-in">Type anything. It is sized for each algorithm as you type.</label>
      <textarea id="comp-in" spellcheck="false" maxlength="600" data-lenis-prevent>she sells sea shells by the sea shore, the shells she sells are sea shells for sure</textarea>
      <div>
        <div class="comp-bars" data-bars></div>
        <div class="codes" data-codes style="margin-top:12px"></div>
      </div>
    </div>`,
  );
  const ta = el.querySelector('textarea');
  const bars = el.querySelector('[data-bars]');
  const codes = el.querySelector('[data-codes]');
  const enc = new TextEncoder();
  const dec = new TextDecoder();

  const huffman = (bytes) => {
    const freq = new Map();
    bytes.forEach((b) => freq.set(b, (freq.get(b) || 0) + 1));
    if (!freq.size) return { bits: 0, codes: [] };
    let nodes = [...freq].map(([sym, f]) => ({ sym, f }));
    if (nodes.length === 1) return { bits: bytes.length, codes: [[nodes[0].sym, '0', nodes[0].f]] };
    while (nodes.length > 1) {
      nodes.sort((a, b) => a.f - b.f);
      const [a, b] = nodes.splice(0, 2);
      nodes.push({ f: a.f + b.f, a, b });
    }
    const out = [];
    const walk = (n, code) => { if (n.sym !== undefined) out.push([n.sym, code, n.f]); else { walk(n.a, code + '0'); walk(n.b, code + '1'); } };
    walk(nodes[0], '');
    return { bits: out.reduce((s, [, c, f]) => s + c.length * f, 0), codes: out.sort((x, y) => y[2] - x[2]) };
  };
  const rle = (bytes) => {
    let pairs = 0;
    for (let i = 0; i < bytes.length; ) {
      let j = i;
      while (j < bytes.length && bytes[j] === bytes[i]) j++;
      pairs += Math.ceil((j - i) / 255);
      i = j;
    }
    return pairs * 16;
  };
  const lz77 = (bytes) => {
    const WIN = 255, LOOK = 15;
    let tokens = 0;
    for (let i = 0; i < bytes.length; ) {
      let best = 0;
      for (let j = Math.max(0, i - WIN); j < i; j++) {
        let k = 0;
        while (k < LOOK && i + k < bytes.length - 1 && bytes[j + k] === bytes[i + k]) k++;
        if (k > best) best = k;
      }
      tokens++;
      i += best + 1;
    }
    return tokens * 20;
  };
  const show = (b) => {
    const ch = dec.decode(new Uint8Array([b]));
    return b === 32 ? '␣' : b < 32 || b > 126 ? `0x${b.toString(16)}` : ch;
  };
  const run = () => {
    const bytes = enc.encode(ta.value);
    const orig = bytes.length * 8;
    const hf = huffman(bytes);
    const rows = [
      ['Original', orig, 'orig'],
      ['Huffman', hf.bits],
      ['RLE', rle(bytes)],
      ['LZ77', lz77(bytes)],
    ];
    const max = Math.max(1, ...rows.map((r) => r[1]));
    bars.innerHTML = rows
      .map(([n, bits, cls]) => {
        const ratio = bits ? orig / bits : 0;
        const worse = !cls && bits > orig;
        const note = cls ? `${bits} bits` : bits ? `${bits} · ${ratio.toFixed(2)}×` : '0';
        return `<div class="cbar ${cls || ''} ${worse ? 'worse' : ''}"><span>${n}</span><div class="cbar-track"><i style="--w:${(bits / max) * 100}%"></i></div><span>${note}</span></div>`;
      })
      .join('');
    codes.innerHTML = hf.codes
      .slice(0, 10)
      .map(([sym, code]) => `<span><b>${esc(show(sym))}</b>${code}</span>`)
      .join('');
  };
  let pending = 0;
  ta.addEventListener('input', () => { cancelAnimationFrame(pending); pending = requestAnimationFrame(run); });
  run();
  addCap(el, 'Payload bits only; headers not counted');
  return { start() {}, stop() {} };
}

/* =========================================================== Any other project: a code panel */
// Drawn when a project has no `visual`, or one this site does not know, so a newly added
// project never shows an empty panel. The lines are seeded from the project id, so each
// project types out its own file, named after its repository and main language.
const EXT = {
  Python: 'py', 'C++': 'cpp', C: 'c', 'C#': 'cs', TypeScript: 'ts', JavaScript: 'js', Java: 'java', Go: 'go',
  Rust: 'rs', Kotlin: 'kt', Swift: 'swift', Dart: 'dart', Ruby: 'rb', PHP: 'php', 'Jupyter Notebook': 'ipynb',
};
function code(el, rm, p = {}) {
  let hash = 2166136261;
  for (const ch of String(p.id || p.title || 'project')) hash = Math.imul(hash ^ ch.charCodeAt(0), 16777619);
  const rnd = seeded(hash);
  const base = String(p.repo || p.id || 'main').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || 'main';
  const file = `${base}.${EXT[p.lang] || 'txt'}`;
  addTag(el, p.lang || 'Code');
  if (p.stack?.length) addCap(el, p.stack.slice(0, 3).join(' · '));

  const ROWS = 16;
  const makeFile = () => {
    const lines = [];
    let indent = 0;
    for (let i = 0; i < ROWS; i++) {
      if (i > 0 && rnd() < 0.12) { lines.push([]); continue; }
      if (rnd() < 0.12) { lines.push([{ x: indent, w: 10 + Math.floor(rnd() * 16), c: DIM }]); continue; }
      const toks = [];
      let x = indent;
      const n = 1 + Math.floor(rnd() * 4);
      for (let k = 0; k < n; k++) {
        const w = 2 + Math.floor(rnd() * (k === 0 ? 6 : 9));
        toks.push({ x, w, c: k === 0 && rnd() < 0.6 ? CORAL : rnd() < 0.35 ? ICE : FOAM });
        x += w + 1;
      }
      lines.push(toks);
      if (rnd() < 0.35 && indent < 6) indent += 2;
      else if (rnd() < 0.35 && indent > 0) indent -= 2;
    }
    return lines;
  };
  let lines = makeFile();
  const size = () => lines.reduce((s, l) => s + l.reduce((a, t) => a + t.w, 0) + 1, 0);
  let total = size(), typed = 0, hold = 0;

  return canvasVis(el, (ctx, w, h, t, dt) => {
    typed += dt * 70;
    if (typed >= total) {
      hold += dt;
      if (hold > 3) {
        lines = makeFile();
        total = size();
        typed = 0;
        hold = 0;
      }
    }
    const pad = 16, head = 34, foot = 40, gutter = 30;
    const lh = Math.max(10, Math.min(20, (h - head - foot) / ROWS));
    const cw = Math.max(3, Math.min(9, (w - pad * 2 - gutter) / 46));

    ctx.font = `500 11px ${MONO}`;
    ctx.textBaseline = 'middle';
    ctx.fillStyle = FOAM;
    ctx.fillText(file, pad, pad + 6);
    ctx.fillStyle = ICE;
    ctx.fillRect(pad, pad + 15, ctx.measureText(file).width, 2);
    ctx.fillStyle = DIM;
    ctx.globalAlpha = 0.25;
    ctx.fillRect(pad, pad + 17, w - pad * 2, 1);
    ctx.globalAlpha = 1;

    let left = typed, cursor = null;
    ctx.font = `400 10px ${MONO}`;
    lines.forEach((toks, i) => {
      const y = head + i * lh;
      ctx.fillStyle = DIM;
      ctx.globalAlpha = 0.5;
      ctx.textAlign = 'right';
      ctx.fillText(String(i + 1), pad + gutter - 10, y + lh / 2);
      ctx.textAlign = 'left';
      ctx.globalAlpha = 1;
      for (const tk of toks) {
        if (left <= 0) break;
        const shown = Math.min(tk.w, left);
        const x = pad + gutter + tk.x * cw;
        ctx.fillStyle = tk.c;
        ctx.globalAlpha = tk.c === DIM ? 0.55 : 0.88;
        roundRect(ctx, x, y + lh * 0.3, Math.max(1, shown * cw - 2), lh * 0.42, Math.min(3, lh * 0.2));
        ctx.fill();
        left -= tk.w;
        if (left <= 0) cursor = { x: x + shown * cw, y };
      }
      ctx.globalAlpha = 1;
      if (left > 0) {
        left -= 1;
        if (left <= 0) cursor = { x: pad + gutter + (toks.at(-1) ? (toks.at(-1).x + toks.at(-1).w + 1) * cw : 0), y };
      }
    });
    if (!cursor && typed >= total) {
      const last = lines.length - 1, toks = lines[last];
      cursor = { x: pad + gutter + (toks.at(-1) ? (toks.at(-1).x + toks.at(-1).w + 1) * cw : 0), y: head + last * lh };
    }
    if (cursor && (typed < total || Math.sin(t * 6) > 0)) {
      ctx.fillStyle = ICE;
      ctx.fillRect(cursor.x + 1, cursor.y + lh * 0.18, Math.max(2, cw * 0.8), lh * 0.64);
    }
  }, rm);
}

const REGISTRY = { candles, orderbook, network, chat, mcp, drones, cube, sonar, compress };

/**
 * Mounts a project's visual into el. A missing or unknown name draws the code panel, which
 * uses the project (id, repo, lang, stack) to make the panel its own.
 */
export function mountVisual(type, el, { reducedMotion = false, project = {} } = {}) {
  const fn = REGISTRY[type] || code;
  try {
    return fn(el, reducedMotion, project);
  } catch (err) {
    console.error(`Visual ${type} failed`, err);
    return { start() {}, stop() {} };
  }
}
