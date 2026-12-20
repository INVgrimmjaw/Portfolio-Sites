// Floating link orbs: small glass planets that hold the links. Each field (.bubble-field) is
// packed into a loose cluster, then every orb drifts on its own slow path, nudges its
// neighbours apart, trails the scroll a little as if weightless, and bursts into stardust
// when it is pressed.

import { profile } from '../data/profile.js';
import { projects } from '../data/projects.js';
import { shortKm } from './distance.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

const PATHS = {
  rocket: '<path d="M12 2.5c3.2 2.2 4.8 5.6 4.8 9.6L15 17H9l-1.8-4.9c0-4 1.6-7.4 4.8-9.6Z"/><circle cx="12" cy="9.5" r="1.8"/><path d="M9 17l-2.6 2.6.6-4.4M15 17l2.6 2.6-.6-4.4M10.5 19.5 12 22l1.5-2.5"/>',
  stack: '<path d="M12 3 2.5 8 12 13l9.5-5Z"/><path d="m2.5 12.5 9.5 5 9.5-5"/><path d="m2.5 17 9.5 5 9.5-5"/>',
  doc: '<path d="M7 3h7l5 5v13H7Z"/><path d="M14 3v5h5M10 13h6M10 17h6"/>',
  person: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  chart: '<path d="M5 20v-6M11 20V8M17 20V4M3 20h18"/>',
  chat: '<path d="M4 5h16v11H9l-5 4Z"/>',
  code: '<path d="m8 8-4 4 4 4M16 8l4 4-4 4M13.5 6l-3 12"/>',
  bolt: '<path d="M13 2 5 14h6l-1 8 8-12h-6Z"/>',
  trend: '<path d="m3 17 6-6 4 4 8-8"/><path d="M15 7h6v6"/>',
  grid: '<path d="M4 4h7v7H4ZM13 4h7v7h-7ZM4 13h7v7H4ZM13 13h7v7h-7Z"/>',
  case: '<path d="M3 8h18v12H3Z"/><path d="M8 8V5h8v3M3 13h18"/>',
  mail: '<path d="M3 6h18v12H3Z"/><path d="m3 7 9 6 9-6"/>',
};
const icon = (k) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${PATHS[k]}</svg>`;

// Atmosphere tints, as "r, g, b".
const T = {
  aqua: '116, 228, 242', teal: '23, 166, 192', coral: '255, 160, 130', gold: '255, 212, 120',
  green: '140, 238, 180', violet: '190, 168, 255', blue: '130, 180, 255', pink: '255, 160, 196',
};
const CAT_TINT = { systems: T.coral, fullstack: T.aqua, algo: T.green, games: T.gold };
const CAT_NAME = { systems: 'Systems', fullstack: 'Full-stack', algo: 'Algorithms', games: 'Game' };

function heroItems() {
  const L = Object.fromEntries(profile.links.map((l) => [l.id, l]));
  return [
    { label: 'Explore space', icon: 'rocket', explore: true, s: 172, main: true },
    { label: 'My projects', sub: `${projects.length} projects`, icon: 'stack', href: '#work', s: 148, tint: T.coral },
    { label: 'Résumé', sub: 'PDF', icon: 'doc', href: profile.resume, ext: true, s: 140, tint: T.gold },
    { label: 'Problem solving', icon: 'chart', href: '#stats', s: 122, tint: T.green },
    { label: 'About me', icon: 'person', href: '#about', s: 116 },
    { label: 'Contact', icon: 'chat', href: '#contact', s: 112, tint: T.pink },
    { label: 'GitHub', icon: 'code', href: L.github.url, ext: true, s: 102, tint: T.violet },
    { label: 'Codeforces', icon: 'trend', href: L.codeforces.url, ext: true, s: 104, min: 100, tint: T.blue },
    { label: 'LeetCode', icon: 'bolt', href: L.leetcode.url, ext: true, s: 98, min: 88, tint: T.gold },
    { label: 'LinkedIn', icon: 'case', href: L.linkedin.url, ext: true, s: 96, min: 88, tint: T.blue },
    { label: 'Email', icon: 'mail', href: `mailto:${profile.email}`, s: 96, tint: T.pink },
    { label: 'Codolio', icon: 'grid', href: L.codolio.url, ext: true, s: 94 },
  ];
}
function projectItems() {
  return projects.map((p, i) => ({
    label: p.title,
    sub: CAT_NAME[p.cat],
    project: p.id,
    cat: p.cat,
    s: 138 + (p.title.length > 15 ? 18 : 0) + ((i * 7) % 3) * 6,
    min: 104,
    tint: CAT_TINT[p.cat],
  }));
}
function contactItems() {
  const icons = { github: 'code', linkedin: 'case', leetcode: 'bolt', codeforces: 'trend', codolio: 'grid' };
  const tints = { github: T.violet, linkedin: T.blue, leetcode: T.gold, codeforces: T.blue, codolio: T.aqua };
  return [
    ...profile.links.map((l) => ({
      label: l.label, sub: l.handle, icon: icons[l.id], href: l.url, ext: true, tint: tints[l.id],
      s: l.handle.length > 14 ? 178 : 158, min: l.handle.length > 14 ? 150 : 124,
    })),
    { label: 'Résumé', sub: 'Google Drive', icon: 'doc', href: profile.resume, ext: true, tint: T.gold, s: 166, min: 124, main: true },
  ];
}

function bubbleHTML(it) {
  const style = `--s:${it.s}px${it.tint ? `;--tint:${it.tint}` : ''}`;
  const cls = `bubble${it.main ? ' b-main' : ''}`;
  const inner = `<span class="bubble-skin" aria-hidden="true"></span><span class="bubble-label">${it.icon ? icon(it.icon) : ''}<span>${esc(it.label)}</span>${
    it.sub ? `<small data-sub>${esc(it.sub)}</small>` : ''
  }</span>`;
  if (it.explore) return `<button class="${cls}" type="button" data-explore style="${style}">${inner}</button>`;
  if (it.project) {
    return `<button class="${cls}" type="button" data-project="${it.project}" data-cat="${it.cat}" style="${style}" aria-label="${esc(it.label)}, open the project sheet">${inner}</button>`;
  }
  const ext = it.ext ? ' target="_blank" rel="noopener"' : '';
  return `<a class="${cls}" href="${esc(it.href)}"${ext} style="${style}">${inner}</a>`;
}

// Deterministic pseudo-random numbers, so a field packs the same way every time.
function rand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Greedy circle packing: each bubble, biggest first, takes the free spot nearest the
 * centre (squashed vertically by `fy` for wide, flat clusters). With a fixed height the
 * bubbles shrink until they fit; otherwise the field grows taller.
 */
function pack(radii, jit, W, H, { fy, gap, fixedH }) {
  const r = radii.slice();
  for (let attempt = 0; attempt < 18; attempt++) {
    const placed = [];
    let ok = true;
    const N = 40;
    for (let i = 0; i < r.length; i++) {
      const ri = r[i];
      let best = null;
      let bs = Infinity;
      const cx = W / 2 + jit[i][0] * W;
      const cy = H / 2 + jit[i][1] * H;
      for (let gy = 0; gy <= N; gy++) {
        const y = ri + ((H - 2 * ri) * gy) / N;
        for (let gx = 0; gx <= N; gx++) {
          const x = ri + ((W - 2 * ri) * gx) / N;
          let hit = false;
          for (const p of placed) {
            const dx = p.x - x;
            const dy = p.y - y;
            const m = p.r + ri + gap;
            if (dx * dx + dy * dy < m * m) { hit = true; break; }
          }
          if (hit) continue;
          const sc = Math.hypot(x - cx, (y - cy) * fy);
          if (sc < bs) { bs = sc; best = [x, y]; }
        }
      }
      if (!best || W < 2 * ri) { ok = false; break; }
      placed.push({ x: best[0], y: best[1], r: ri });
    }
    if (ok) return { placed, H };
    if (fixedH) for (let i = 0; i < r.length; i++) r[i] *= 0.94;
    else H *= 1.12;
  }
  return null;
}

export function createBubbles({ reducedMotion, sound, getWorld, projectsUI, velocity = () => 0 }) {
  const defs = [
    { el: document.getElementById('hero-bubbles'), items: heroItems(), seed: 11, mode: 'hero' },
    { el: document.getElementById('proj-bubbles'), items: projectItems(), seed: 23, mode: 'wide' },
    { el: document.getElementById('socials'), items: contactItems(), seed: 37, mode: 'wide' },
  ].filter((f) => f.el);

  const fields = defs.map((f) => {
    f.el.innerHTML = f.items.map(bubbleHTML).join('');
    const rnd = rand(f.seed);
    const bubbles = [...f.el.querySelectorAll('.bubble')].map((el, i) => {
      const it = f.items[i];
      const b = {
        el, it, i, r: it.s / 2, x: 0, y: 0, hx: 0, hy: 0, lag: 0, hover: 0, hoverT: 0, popping: false,
        jit: [(rnd() - 0.5) * 0.08, (rnd() - 0.5) * 0.08],
        f: [0.11 + rnd() * 0.12, 0.23 + rnd() * 0.2, 0.09 + rnd() * 0.12, 0.19 + rnd() * 0.18],
        p: [rnd() * 6.28, rnd() * 6.28, rnd() * 6.28, rnd() * 6.28],
        resp: 0.6 + rnd() * 0.9,
      };
      // Each skin wobbles and shimmers at its own pace.
      el.style.setProperty('--wob', `${(3.6 + rnd() * 3).toFixed(2)}s`);
      el.style.setProperty('--wd', `${(-rnd() * 6).toFixed(2)}s`);
      el.style.setProperty('--spin', `${(11 + rnd() * 10).toFixed(1)}s`);
      el.addEventListener('pointerenter', () => (b.hoverT = 1));
      el.addEventListener('pointerleave', () => (b.hoverT = 0));
      el.addEventListener('focus', () => (b.hoverT = 1));
      el.addEventListener('blur', () => (b.hoverT = 0));
      return b;
    });
    const field = { ...f, bubbles, key: '', visible: false, born: -1, live: [] };
    f.el.addEventListener('click', (e) => onClick(field, e));
    return field;
  });

  let time = 0;

  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        const f = fields.find((x) => x.el === en.target);
        if (!f) continue;
        f.visible = en.isIntersecting;
      }
    },
    { rootMargin: '80px 0px' },
  );
  fields.forEach((f) => io.observe(f.el));

  function layoutField(f) {
    const live = f.bubbles.filter((b) => getComputedStyle(b.el).display !== 'none');
    const W = f.el.clientWidth;
    if (!W || !live.length) return;
    const wide = innerWidth >= 1100;
    const fixedH = f.mode === 'hero' && wide;
    const key = `${W}|${live.length}|${fixedH ? f.el.clientHeight : ''}`;
    if (key === f.key) return;
    f.key = key;
    // Scale orbs to the field; labels set a floor on how small each can get.
    const k = f.mode === 'hero' ? (wide ? 1 : clamp(W / 560, 0.62, 1)) : clamp(W / 980, 0.62, 1);
    const radii = live.map((b) => Math.max(b.it.min ?? 80, b.it.s * k) / 2);
    const gap = W < 500 ? 8 : 14;
    const fy = f.mode === 'hero' ? (wide ? 1 : 1.5) : 2.2;
    let H = fixedH ? f.el.clientHeight : 0;
    if (!fixedH) {
      const area = radii.reduce((a, r) => a + (2 * r + gap) ** 2, 0);
      H = Math.max(Math.max(...radii) * 2 + 4, (area / W) * 1.05);
    }
    const res = pack(radii, live.map((b) => b.jit), W, H, { fy, gap, fixedH });
    if (!res) {
      f.el.classList.remove('packed');
      f.el.style.height = '';
      return;
    }
    let { placed } = res;
    if (!fixedH) {
      // Trim the field to the cluster's height.
      const top = Math.min(...placed.map((p) => p.y - p.r));
      const bottom = Math.max(...placed.map((p) => p.y + p.r));
      placed = placed.map((p) => ({ ...p, y: p.y - top + 10 }));
      f.el.style.height = `${Math.ceil(bottom - top + 20)}px`;
    }
    f.bubbles.forEach((b) => (b.on = false));
    live.forEach((b, i) => {
      const p = placed[i];
      const first = !f.el.classList.contains('packed');
      b.on = true;
      b.r = p.r;
      b.hx = p.x;
      b.hy = p.y;
      b.el.style.setProperty('--s', `${(p.r * 2).toFixed(1)}px`);
      if (first || reducedMotion) {
        b.x = p.x;
        b.y = p.y;
      }
      place(b);
    });
    f.live = live;
    f.el.classList.add('packed');
  }

  function place(b) {
    b.el.style.transform = `translate3d(${(b.x - b.r).toFixed(2)}px, ${(b.y - b.r).toFixed(2)}px, 0)`;
  }

  function layout() {
    fields.forEach(layoutField);
    refreshDistances();
  }

  // Project orbs show how far from Earth each project sits once the page has been measured.
  function refreshDistances() {
    const f = fields.find((x) => x.el.id === 'proj-bubbles');
    if (!f || !projectsUI?.distanceOf) return;
    f.bubbles.forEach((b) => {
      const km = projectsUI.distanceOf(b.it.project);
      const sub = b.el.querySelector('[data-sub]');
      if (sub && km != null) sub.innerHTML = `${CAT_NAME[b.it.cat]}<br>${shortKm(km).replace(' ', '\u00a0')}`;
    });
  }

  // Filtering the work list dims the project orbs that do not match.
  document.getElementById('filters')?.addEventListener('click', () => {
    const sel = document.querySelector('#filters .chip[aria-pressed="true"]')?.dataset.cat || 'all';
    document.querySelectorAll('#proj-bubbles .bubble').forEach((el) => el.classList.toggle('dim', sel !== 'all' && el.dataset.cat !== sel));
  });

  function onClick(f, e) {
    const el = e.target.closest('.bubble');
    if (!el) return;
    const b = f.bubbles.find((x) => x.el === el);
    if (b) pop(b);
    if (el.dataset.project) {
      e.preventDefault();
      const id = el.dataset.project;
      setTimeout(() => projectsUI?.openById(id), reducedMotion ? 0 : 200);
    }
  }

  function pop(b) {
    sound?.pop();
    const rect = b.el.getBoundingClientRect();
    getWorld()?.burst((rect.left + rect.width / 2) / innerWidth, (rect.top + rect.height / 2) / innerHeight);
    if (reducedMotion || b.popping) return;
    b.popping = true;
    const el = b.el;
    el.classList.remove('reform');
    el.classList.add('pop');
    const spray = document.createElement('span');
    spray.className = 'bubble-spray';
    spray.setAttribute('aria-hidden', 'true');
    spray.innerHTML = Array.from({ length: 10 }, (_, k) => {
      const a = k * 36 + Math.random() * 24;
      const d = 4 + Math.random() * 6;
      return `<i style="--a:${a.toFixed(0)}deg;--d:${d.toFixed(1)}px"></i>`;
    }).join('');
    el.appendChild(spray);
    setTimeout(() => {
      spray.remove();
      el.classList.remove('pop');
      el.classList.add('reform');
    }, 620);
    setTimeout(() => {
      el.classList.remove('reform');
      b.popping = false;
    }, 1500);
  }

  function update(dt) {
    time += dt;
    if (reducedMotion || document.documentElement.classList.contains('exploring')) return;
    const v = clamp(velocity() || 0, -60, 60);
    const ke = 1 - Math.exp(-dt * 3.2);
    for (const f of fields) {
      if (!f.visible || !f.live.length || !f.el.classList.contains('packed')) continue;
      const t = time;
      // A field rises into view the first time it is seen, but not behind the loader.
      if (f.born < 0) {
        if (!document.documentElement.classList.contains('loaded')) {
          if (!f.hidden) f.live.forEach((b) => (b.el.style.opacity = '0'));
          f.hidden = true;
          continue;
        }
        f.born = t;
      }
      for (const b of f.live) {
        b.hover += (b.hoverT - b.hover) * (1 - Math.exp(-dt * 6));
        const amp = (5 + b.r * 0.05) * (1 - 0.8 * b.hover);
        const dx = amp * (Math.sin(t * b.f[0] * 6.28 + b.p[0]) + 0.45 * Math.sin(t * b.f[1] * 6.28 + b.p[1]));
        const dy = amp * 1.2 * (Math.sin(t * b.f[2] * 6.28 + b.p[2]) + 0.45 * Math.sin(t * b.f[3] * 6.28 + b.p[3]));
        // Weightless: orbs trail the scroll, the small ones more than the big ones.
        const lagT = clamp(v * 1.3 * (60 / b.r) * b.resp, -42, 42);
        b.lag += (lagT - b.lag) * (1 - Math.exp(-dt * (2 + b.resp)));
        b.x += (b.hx + dx - b.x) * ke;
        b.y += (b.hy + dy + b.lag - b.y) * ke;
      }
      // Neighbours that drift into each other are nudged apart.
      const L = f.live;
      for (let i = 0; i < L.length; i++) {
        for (let j = i + 1; j < L.length; j++) {
          const a = L[i];
          const c = L[j];
          const dx = c.x - a.x;
          const dy = c.y - a.y;
          const m = a.r + c.r + 3;
          const d2 = dx * dx + dy * dy;
          if (d2 < m * m && d2 > 1e-6) {
            const d = Math.sqrt(d2);
            const push = (m - d) * 0.5;
            const nx = dx / d;
            const ny = dy / d;
            a.x -= nx * push; a.y -= ny * push;
            c.x += nx * push; c.y += ny * push;
          }
        }
      }
      // On first sight the cluster rises into place from below, one orb after another.
      const since = t - f.born;
      for (const b of L) {
        let y = b.y;
        if (since < 2.4) {
          const q = clamp((since - b.i * 0.07) / 1.5, 0, 1);
          const e = 1 - Math.pow(1 - q, 3);
          y += (1 - e) * (140 + b.r);
          b.el.style.opacity = String(Math.min(1, e * 1.6));
        } else if (b.el.style.opacity) {
          b.el.style.opacity = '';
        }
        b.el.style.transform = `translate3d(${(b.x - b.r).toFixed(2)}px, ${(y - b.r).toFixed(2)}px, 0)`;
      }
    }
  }

  return { layout, update, refreshDistances };
}
