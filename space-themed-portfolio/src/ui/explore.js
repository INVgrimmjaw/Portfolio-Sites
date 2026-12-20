// Free flight: the page fades away and the visitor pilots a small spacecraft along the route
// from Earth to interstellar space. Every project, and each section of the page, is a signal
// to find. This module owns the HUD and the input; the flight physics live in src/three/world.js.

import { projects } from '../data/projects.js';
import { zoneFor, splitKm, shortKm, travelForKm, lightSeconds, fmtDelay, auFor, fmtAU } from './distance.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

const COLORS = {
  systems: [1, 0.56, 0.42],
  fullstack: [0.5, 0.8, 1],
  algo: [0.55, 1, 0.7],
  games: [1, 0.82, 0.42],
  section: [0.9, 0.92, 1],
};
const FIND_DIST = 7;
const RADAR_RANGE = 90;
const STORE = 'aa-space-found';
// Top speed under thrust (world units per second), for the throttle read-out.
const TOP_SPEED = 14;

// Short notes for the bodies and spacecraft the HUD labels. range: how near (world units)
// before the label shows.
const BODIES = {
  earth: { name: 'Earth', sci: 'home', range: 420, note: 'From orbit the air is a thin blue line: about 99% of it lies within 30 km of the ground.' },
  moon: { name: 'The Moon', sci: '384,400 km from Earth', range: 80, note: 'It always shows Earth the same face: it turns once on its axis for every orbit.' },
  comet: { name: 'A comet', sci: 'ice and dust', range: 70, note: 'Its tails point away from the Sun: the blue ion tail rides the solar wind, the dust tail curves behind.' },
  mars: { name: 'Mars', sci: 'the fourth planet', range: 70, note: 'Olympus Mons, the tallest volcano known, rises about 22 km above the plains around it.' },
  belt: { name: 'The asteroid belt', sci: 'between Mars and Jupiter', range: 40, note: 'For all its rocks it is mostly empty: neighbouring asteroids are typically about a million kilometres apart.' },
  jupiter: { name: 'Jupiter', sci: 'the fifth planet', range: 140, note: 'The Great Red Spot is a storm wider than Earth, watched for more than 150 years.' },
  saturn: { name: 'Saturn', sci: 'the sixth planet', range: 130, note: 'Its main rings are about 280,000 km across but in most places only about 10 m thick.' },
  uranus: { name: 'Uranus', sci: 'the seventh planet', range: 70, note: 'It spins on its side, tipped 98\u00b0, so each pole has 42 years of daylight and then 42 of night.' },
  neptune: { name: 'Neptune', sci: 'the eighth planet', range: 70, note: 'Its winds are the fastest in the solar system, up to about 2,100 km/h.' },
  pluto: { name: 'Pluto', sci: 'dwarf planet', range: 40, note: 'New Horizons flew past in 2015 and found a heart-shaped plain of nitrogen ice about 1,000 km across.' },
};

// Distances in the scene are compressed (the scale is logarithmic), so the HUD reports
// signal strength rather than a distance to the signal.
const strength = (d) => (d < 12 ? 'Very close' : d < 28 ? 'Strong signal' : d < 55 ? 'Signal' : 'Faint signal');
const bars = (d) => Math.max(1, Math.min(4, Math.ceil((70 - d) / 15)));

const POINTS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
const pointFor = (deg) => POINTS[Math.round(deg / 45) % 8];

const TEMPLATE = `
  <div class="ex-surface" data-surface></div>
  <div class="ex-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
  <div class="ex-reticle" aria-hidden="true"></div>
  <div class="ex-labels" data-labels></div>
  <div class="ex-compass" aria-hidden="true">
    <div class="ex-strip" data-strip></div>
    <span class="ex-needle"></span>
  </div>
  <section class="ex-panel ex-status" aria-label="Flight status">
    <p class="ex-kicker"><span class="ex-rec" aria-hidden="true"></span>Spacecraft · live</p>
    <div class="ex-dist"><span data-m>400</span><small data-u>km</small></div>
    <p class="ex-zone"><b data-zone>Low Earth orbit</b> <span data-sci>LEO</span></p>
    <dl class="ex-read">
      <div><dt>Heading</dt><dd data-hdg>000° N</dd></div>
      <div><dt>Throttle</dt><dd data-kn>0%</dd></div>
      <div><dt>Light delay</dt><dd data-t>0.00 s</dd></div>
      <div><dt>Distance</dt><dd data-p>0.00000 AU</dd></div>
    </dl>
  </section>
  <section class="ex-panel ex-radar" aria-label="Radar">
    <canvas data-radar aria-hidden="true"></canvas>
    <p class="ex-radar-cap"><span>Radar</span><span>Signals</span></p>
    <p class="ex-found"><b data-found>0</b> of <span data-total>0</span> signals found</p>
    <div class="ex-dots" data-dots aria-hidden="true"></div>
  </section>
  <section class="ex-panel ex-target" data-target aria-live="polite">
    <p class="ex-kicker" data-tk>Nearest signal</p>
    <p class="ex-tname" data-tname></p>
    <p class="ex-tmeta" data-tmeta></p>
    <div class="ex-actions"><button class="btn btn-solid" type="button" data-guide>Guide me</button></div>
  </section>
  <p class="ex-hint" data-hint></p>
  <div class="ex-touch" aria-label="Flight controls">
    <button type="button" data-hold="u" aria-label="Rise"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
    <button type="button" data-hold="f" class="ex-thrust">Thrust</button>
    <button type="button" data-hold="d" aria-label="Drop"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9l6 6 6-6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
  </div>
  <button class="btn btn-glass ex-exit" type="button" data-exit>Back to the page <kbd>Esc</kbd></button>
  <section class="ex-panel ex-toast" data-toast role="status" hidden>
    <p class="ex-kicker">Signal found</p>
    <p class="ex-tname" data-toast-name></p>
    <p class="ex-tmeta" data-toast-meta></p>
    <div class="ex-actions">
      <button class="btn btn-solid" type="button" data-toast-open>Open</button>
      <button class="btn btn-glass" type="button" data-toast-close>Keep flying</button>
    </div>
  </section>`;

const KEYS = {
  KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b', KeyA: 'l', KeyD: 'r',
  ArrowLeft: 'tl', ArrowRight: 'tr', Space: 'u', KeyE: 'u', KeyR: 'u',
  ShiftLeft: 'd', ShiftRight: 'd', KeyQ: 'd', KeyC: 'd', KeyF: 'd',
};

export function createExplore({ world, lenis, sound, projectsUI, goToSection, reducedMotion }) {
  const html = document.documentElement;
  const root = document.getElementById('explore');
  root.innerHTML = TEMPLATE;
  const q = (s) => root.querySelector(s);
  const el = {
    surface: q('[data-surface]'), labels: q('[data-labels]'), strip: q('[data-strip]'),
    m: q('[data-m]'), u: q('[data-u]'), zone: q('[data-zone]'), sci: q('[data-sci]'), hdg: q('[data-hdg]'), kn: q('[data-kn]'),
    t: q('[data-t]'), p: q('[data-p]'), radar: q('[data-radar]'), found: q('[data-found]'), total: q('[data-total]'),
    dots: q('[data-dots]'), target: q('[data-target]'), tk: q('[data-tk]'), tname: q('[data-tname]'), tmeta: q('[data-tmeta]'),
    guide: q('[data-guide]'), hint: q('[data-hint]'), exit: q('[data-exit]'), toast: q('[data-toast]'),
    toastName: q('[data-toast-name]'), toastMeta: q('[data-toast-meta]'), toastOpen: q('[data-toast-open]'), toastClose: q('[data-toast-close]'),
  };
  const coarse = matchMedia('(pointer: coarse)').matches;
  el.hint.textContent = coarse
    ? 'Drag to look around. Hold Thrust to fly, and the arrows to rise or drop.'
    : 'Drag to look around · W A S D or the arrow keys to fly · Space to rise, Shift to drop · scroll for a burst of thrust';

  let active = false;
  let beacons = [];
  let found = new Set();
  try {
    found = new Set(JSON.parse(localStorage.getItem(STORE) || '[]'));
  } catch {
    /* storage can be blocked */
  }
  const keys = new Set();
  const hold = { f: 0, u: 0, d: 0 };
  const bs = [];
  const cs = [];
  let targetIdx = -1;
  let toastIdx = -1;
  let toastTimer = 0;
  let hintTimer = 0;
  let textTimer = 0;
  let t = 0;
  const last = {};

  // ---------------------------------------------------------------- Beacons
  function buildBeacons() {
    const defs = [
      { id: 'about', kind: 'section', title: 'About me', sub: 'Who I am and what I work with', km: 36000, ang: 0.4, r: 9 },
      ...projects.map((p, i) => ({
        id: p.id, kind: 'project', cat: p.cat, title: p.title, sub: p.kind,
        km: projectsUI.distanceOf(p.id) ?? 1e6 * 2.2 ** i, ang: 0.6 + i * 2.39996, r: 10 + (i % 3) * 5,
      })),
      { id: 'stats', kind: 'section', title: 'Problem solving', sub: 'Codeforces, LeetCode and CodeChef', km: 2.25e8, ang: Math.PI * 0.8, r: 12 },
      { id: 'contact', kind: 'section', title: 'Contact', sub: 'Email and profiles', km: 1.43e9, ang: 0.3, r: 10 },
    ];
    beacons = defs.map((d) => {
      const color = COLORS[d.kind === 'section' ? 'section' : d.cat];
      const s = travelForKm(d.km);
      // Signals sit on a ring round the route; any that would land inside a planet or a
      // spacecraft turn further round the ring until they are clear of it.
      let ang = d.ang;
      let pos = null;
      for (let k = 0; k < 12; k++) {
        pos = world.pointAt(s, Math.cos(ang) * d.r, Math.sin(ang) * d.r * 0.6);
        const hit = world.spheres.some((sp) => Math.hypot(pos[0] - sp.c.x, pos[1] - sp.c.y, pos[2] - sp.c.z) < sp.r + 4);
        if (!hit) break;
        ang += 0.9;
      }
      return { ...d, s, color, pos };
    });
    world.setBeacons(beacons.map((b) => ({ pos: b.pos, color: b.color })));
    beacons.forEach((b, i) => found.has(b.id) && world.setBeaconFound(i, true));

    const css = (c) => `rgb(${c.map((v) => Math.round(v * 255)).join(' ')})`;
    el.labels.innerHTML =
      beacons
        .map(
          (b, i) => `<button class="ex-beacon" type="button" data-b="${i}" style="--c:${css(b.color)}">
            <i aria-hidden="true"></i><span><b>${esc(b.title)}</b><small><em class="ex-bars" data-bars="1" aria-hidden="true"><u></u><u></u><u></u><u></u></em><span data-bd>—</span></small></span></button>`,
        )
        .join('') +
      Array.from({ length: 4 }, () => '<div class="ex-body" aria-hidden="true"><b></b><i></i><small></small></div>').join('');
    el.dots.innerHTML = beacons.map((b) => `<span style="--c:${css(b.color)}"></span>`).join('');
    el.total.textContent = beacons.length;
    renderFound();
  }

  function renderFound() {
    el.found.textContent = beacons.filter((b) => found.has(b.id)).length;
    [...el.dots.children].forEach((d, i) => d.classList.toggle('on', found.has(beacons[i].id)));
    el.labels.querySelectorAll('.ex-beacon').forEach((b, i) => b.classList.toggle('found', found.has(beacons[i].id)));
  }

  function discover(i) {
    const b = beacons[i];
    found.add(b.id);
    try {
      localStorage.setItem(STORE, JSON.stringify([...found]));
    } catch {
      /* ignore */
    }
    world.setBeaconFound(i, true);
    if (world.guiding) world.guideTo(null);
    sound.ping();
    renderFound();
    showToast(i);
  }

  function openBeacon(i) {
    const b = beacons[i];
    if (b.kind === 'project') {
      projectsUI.openById(b.id);
    } else {
      exit();
      goToSection(b.id);
    }
  }

  function showToast(i) {
    const b = beacons[i];
    toastIdx = i;
    el.toastName.textContent = b.title;
    el.toastMeta.textContent = b.sub;
    el.toastOpen.textContent = b.kind === 'project' ? 'Open the project' : 'Read it on the page';
    el.toast.hidden = false;
    root.classList.add('toasting');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(hideToast, 9000);
  }
  function hideToast() {
    clearTimeout(toastTimer);
    el.toast.hidden = true;
    root.classList.remove('toasting');
  }

  // ---------------------------------------------------------------- Enter and leave
  function enter() {
    if (active) return;
    active = true;
    html.classList.add('exploring');
    document.querySelector('dialog[open]')?.close();
    lenis?.stop();
    buildBeacons();
    root.hidden = false;
    requestAnimationFrame(() => root.classList.add('on'));
    world.enterExplore();
    targetIdx = -1;
    el.hint.classList.add('show');
    clearTimeout(hintTimer);
    hintTimer = setTimeout(() => el.hint.classList.remove('show'), 8000);
    root.focus({ preventScroll: true });
  }

  function exit() {
    if (!active) return;
    active = false;
    keys.clear();
    hold.f = hold.u = hold.d = 0;
    world.move(0, 0, 0);
    world.guideTo(null);
    world.exitExplore();
    hideToast();
    root.classList.remove('on');
    html.classList.remove('exploring');
    lenis?.start();
    setTimeout(() => {
      if (!active) root.hidden = true;
    }, 450);
  }

  // ---------------------------------------------------------------- Input
  const dialogOpen = () => !!document.querySelector('dialog[open]');
  addEventListener('keydown', (e) => {
    if (!active) return;
    if (e.key === 'Escape') {
      if (!dialogOpen()) exit();
      return;
    }
    if (dialogOpen() || e.target.closest?.('input, textarea')) return;
    if ((e.code === 'Space' || e.code === 'Enter') && e.target.closest?.('button, a')) return;
    const k = KEYS[e.code];
    if (!k) return;
    e.preventDefault();
    keys.add(k);
  });
  addEventListener('keyup', (e) => keys.delete(KEYS[e.code]));
  addEventListener('blur', () => keys.clear());

  // Drag anywhere on the view to look around.
  let drag = null;
  el.surface.addEventListener('pointerdown', (e) => {
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY };
    el.surface.setPointerCapture(e.pointerId);
  });
  el.surface.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const k = e.pointerType === 'touch' ? 0.0055 : 0.0042;
    world.look((e.clientX - drag.x) * k, (e.clientY - drag.y) * k);
    drag.x = e.clientX;
    drag.y = e.clientY;
  });
  const endDrag = (e) => {
    if (drag && drag.id === e.pointerId) drag = null;
  };
  el.surface.addEventListener('pointerup', endDrag);
  el.surface.addEventListener('pointercancel', endDrag);

  // The wheel gives a burst of thrust: down to fly on, up to back off.
  root.addEventListener(
    'wheel',
    (e) => {
      if (!active) return;
      e.preventDefault();
      const d = Math.max(-120, Math.min(120, e.deltaMode === 1 ? e.deltaY * 30 : e.deltaY));
      world.impulse(-d * 0.03);
    },
    { passive: false },
  );

  // Touch buttons: hold to thrust, rise or drop.
  root.querySelectorAll('[data-hold]').forEach((b) => {
    const k = b.dataset.hold;
    const on = (e) => {
      e.preventDefault();
      hold[k] = 1;
      b.setPointerCapture?.(e.pointerId);
      b.classList.add('held');
    };
    const off = () => {
      hold[k] = 0;
      b.classList.remove('held');
    };
    b.addEventListener('pointerdown', on);
    b.addEventListener('pointerup', off);
    b.addEventListener('pointercancel', off);
    b.addEventListener('lostpointercapture', off);
    b.addEventListener('contextmenu', (e) => e.preventDefault());
  });

  el.exit.addEventListener('click', exit);
  el.guide.addEventListener('click', () => {
    if (targetIdx < 0) return exit();
    if (world.guiding) world.guideTo(null);
    else world.guideTo(beacons[targetIdx].pos);
    renderTarget(true);
  });
  el.toastOpen.addEventListener('click', () => {
    const i = toastIdx;
    hideToast();
    if (i >= 0) openBeacon(i);
  });
  el.toastClose.addEventListener('click', hideToast);
  el.labels.addEventListener('click', (e) => {
    const b = e.target.closest('[data-b]');
    if (!b) return;
    const i = Number(b.dataset.b);
    if (found.has(beacons[i].id)) openBeacon(i);
    else {
      targetIdx = i;
      world.guideTo(beacons[i].pos);
      renderTarget(true);
    }
  });

  // Links to sections leave free flight first, so the page can scroll to them.
  document.addEventListener(
    'click',
    (e) => {
      if (active && e.target.closest?.('a[href^="#"]')) exit();
    },
    true,
  );

  // ---------------------------------------------------------------- Per frame
  function update(dt) {
    if (!active) return;
    t += dt;
    const f = (keys.has('f') || hold.f ? 1 : 0) - (keys.has('b') ? 1 : 0);
    const s = (keys.has('r') ? 1 : 0) - (keys.has('l') ? 1 : 0);
    const u = (keys.has('u') || hold.u ? 1 : 0) - (keys.has('d') || hold.d ? 1 : 0);
    const turn = (keys.has('tl') ? 1 : 0) - (keys.has('tr') ? 1 : 0);
    if (turn) world.look(turn * dt * 1.5, 0);
    world.move(f, s, u);
  }

  function setText(key, node, value) {
    if (last[key] === value) return;
    last[key] = value;
    node.textContent = value;
  }

  function direction(b) {
    const v = world.view;
    const ang = Math.atan2(-(b.dx), -(b.dz));
    let rel = ((ang - v.yaw) * 180) / Math.PI;
    rel = ((rel % 360) + 540) % 360 - 180;
    let side = 'ahead';
    if (Math.abs(rel) > 135) side = 'behind you';
    else if (rel > 35) side = 'to your left';
    else if (rel < -35) side = 'to your right';
    const vert = b.dy > 6 ? ', above' : b.dy < -6 ? ', below' : '';
    return side + vert;
  }

  function renderTarget(force) {
    const i = targetIdx;
    if (i < 0) {
      setText('tk', el.tk, 'Survey complete');
      setText('tname', el.tname, `All ${beacons.length} signals found`);
      setText('tmeta', el.tmeta, 'Every project is logged. Head back to the page, or keep exploring.');
      setText('guide', el.guide, 'Back to the page');
      return;
    }
    const b = beacons[i];
    const s = bs[i];
    if (!s) return;
    setText('tk', el.tk, world.guiding ? 'Autopilot on' : 'Nearest signal');
    setText('tname', el.tname, b.title);
    if (force || t - textTimer > 0.25) {
      textTimer = t;
      const dir = direction(s);
      setText('tmeta', el.tmeta, `${strength(s.dist)}, ${dir} · ${shortKm(b.km)} from Earth`);
    }
    setText('guide', el.guide, world.guiding ? 'Stop autopilot' : 'Guide me');
  }

  /** Read-outs, labels, radar and discoveries; called after the world has rendered. */
  function hud(km) {
    if (!active) return;
    const v = world.view;
    const W = innerWidth;
    const H = innerHeight;

    // Instruments.
    const deg = ((((-v.yaw * 180) / Math.PI) % 360) + 360) % 360;
    el.strip.style.transform = `translate3d(${(-(deg + 360) * 3).toFixed(1)}px,0,0)`;
    const d = splitKm(km);
    setText('m', el.m, d.num);
    setText('u', el.u, d.unit);
    const z = zoneFor(km);
    setText('zone', el.zone, z.name);
    setText('sci', el.sci, z.sci);
    setText('hdg', el.hdg, `${String(Math.round(deg) % 360).padStart(3, '0')}° ${pointFor(deg)}`);
    setText('kn', el.kn, `${Math.round(Math.min(1, v.speed / TOP_SPEED) * 100)}%`);
    setText('t', el.t, fmtDelay(lightSeconds(km)));
    setText('p', el.p, fmtAU(auFor(km)));

    // Beacons: discovery, labels and the nearest unfound signal.
    world.beaconScreen(bs);
    const vis = world.beaconVis.value > 0.2;
    let nearest = -1;
    let nd = Infinity;
    const nodes = el.labels.children;
    beacons.forEach((b, i) => {
      const s = bs[i];
      const isFound = found.has(b.id);
      if (!isFound && s.dist < FIND_DIST) discover(i);
      if (!found.has(b.id) && s.dist < nd) {
        nd = s.dist;
        nearest = i;
      }
      const node = nodes[i];
      // Keep labels clear of the top bar and the screen edges.
      const px = s.sx * W;
      const py = s.sy * H;
      const show = vis && s.front && px > 12 && px < W - 200 && py > 84 && py < H - 24;
      if (show) {
        node.style.transform = `translate3d(${px.toFixed(1)}px,${py.toFixed(1)}px,0)`;
        node.classList.toggle('near', s.dist < 55 || i === targetIdx);
        if (t - (node._t || 0) > 0.2) {
          node._t = t;
          node.querySelector('[data-bd]').textContent = isFound ? 'Found · open' : shortKm(b.km);
          node.querySelector('[data-bars]').dataset.bars = isFound ? 4 : bars(s.dist);
        }
      }
      node.classList.toggle('show', show);
    });
    if (!world.guiding || found.has(beacons[targetIdx]?.id)) targetIdx = nearest;
    renderTarget(false);

    // Planets and spacecraft: the nearest few in view get a label beside them.
    world.bodyScreen(cs);
    const cand = cs
      .filter((c) => {
        const info = BODIES[c.key];
        return info && c.front && c.dist < info.range && c.sx > 0.03 && c.sx < 0.8 && c.sy > 0.12 && c.sy < 0.86;
      })
      .sort((a, b) => a.dist - b.dist);
    const bnodes = [...nodes].slice(beacons.length);
    bnodes.forEach((node, i) => {
      const c = cand[i];
      node.classList.toggle('show', !!c);
      if (!c) return;
      const info = BODIES[c.key];
      // Beside the upper right of the body's limb, kept on screen.
      const off = Math.min(c.rad, 0.35) * H * 0.72;
      const x = Math.min(W - 280, c.sx * W + off);
      const y = Math.max(90, c.sy * H - off);
      node.style.transform = `translate3d(${x.toFixed(1)}px,${y.toFixed(1)}px,0)`;
      if (node._key !== c.key) {
        node._key = c.key;
        node.children[0].textContent = info.name;
        node.children[1].textContent = info.sci;
        node.children[2].textContent = info.note;
      }
    });

    drawRadar(v);
  }

  // ---------------------------------------------------------------- Radar
  const sctx = el.radar.getContext('2d');
  let radarSize = 0;
  function drawRadar(v) {
    const css = el.radar.clientWidth || 160;
    const dpr = Math.min(2, devicePixelRatio || 1);
    if (radarSize !== css * dpr) {
      radarSize = css * dpr;
      el.radar.width = el.radar.height = radarSize;
    }
    const c = sctx;
    const R = radarSize / 2;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, radarSize, radarSize);
    c.translate(R, R);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, R);
    g.addColorStop(0, 'rgba(14, 22, 48, 0.55)');
    g.addColorStop(1, 'rgba(4, 7, 18, 0.8)');
    c.fillStyle = g;
    c.beginPath();
    c.arc(0, 0, R - 1, 0, Math.PI * 2);
    c.fill();
    c.strokeStyle = 'rgba(160, 190, 255, 0.2)';
    c.lineWidth = dpr;
    for (const k of [1 / 3, 2 / 3, 1]) {
      c.beginPath();
      c.arc(0, 0, (R - 2) * k, 0, Math.PI * 2);
      c.stroke();
    }
    c.beginPath();
    c.moveTo(-R, 0);
    c.lineTo(R, 0);
    c.moveTo(0, -R);
    c.lineTo(0, R);
    c.stroke();

    // Sweep.
    const sweep = reducedMotion ? 0 : (t * 1.6) % (Math.PI * 2);
    for (let k = 0; k < 14; k++) {
      const a0 = sweep - (k + 1) * 0.05;
      c.fillStyle = `rgba(160, 190, 255, ${(0.15 * (1 - k / 14)).toFixed(3)})`;
      c.beginPath();
      c.moveTo(0, 0);
      c.arc(0, 0, R - 2, a0 - Math.PI / 2, a0 + 0.05 - Math.PI / 2);
      c.fill();
    }

    // Blips, rotated so straight ahead is up.
    const sy = Math.sin(v.yaw);
    const cy = Math.cos(v.yaw);
    const scale = (R - 6) / RADAR_RANGE;
    const blip = (dx, dz, size, color, always) => {
      let x = dx * cy - dz * sy;
      let y = dx * sy + dz * cy;
      const d = Math.hypot(x, y);
      const edge = d > RADAR_RANGE;
      if (edge) {
        if (!always) return;
        x = (x / d) * RADAR_RANGE;
        y = (y / d) * RADAR_RANGE;
      }
      const ang = Math.atan2(x, -y);
      const since = (((sweep - ang) % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
      const a = reducedMotion ? 0.9 : 0.3 + 0.7 * (1 - since / (Math.PI * 2));
      c.globalAlpha = edge ? a * 0.5 : a;
      c.fillStyle = color;
      c.beginPath();
      c.arc(x * scale, y * scale, size * dpr, 0, Math.PI * 2);
      c.fill();
    };
    cs.forEach((s) => s && s.key !== 'belt' && blip(s.dx, s.dz, Math.min(5, 1.6 + s.rad * 18), 'rgba(220, 226, 240, 0.85)', false));
    beacons.forEach((b, i) => {
      const s = bs[i];
      if (!s) return;
      const col = `rgb(${b.color.map((x) => Math.round(x * 255)).join(',')})`;
      blip(s.dx, s.dz, found.has(b.id) ? 2 : i === targetIdx ? 4 : 3, col, i === targetIdx);
    });
    c.globalAlpha = 1;

    // The spacecraft.
    c.fillStyle = '#f2f5ff';
    c.beginPath();
    c.moveTo(0, -6 * dpr);
    c.lineTo(4 * dpr, 5 * dpr);
    c.lineTo(-4 * dpr, 5 * dpr);
    c.closePath();
    c.fill();
  }

  // Compass strip: ticks every 15 degrees, three turns wide so it can scroll either way.
  el.strip.innerHTML = Array.from({ length: 3 * 24 + 1 }, (_, i) => {
    const deg = (i * 15) % 360;
    const major = deg % 45 === 0;
    return `<span class="${major ? 'major' : ''}" style="left:${i * 45}px">${major ? pointFor(deg) : deg}</span>`;
  }).join('');

  return {
    enter,
    exit,
    update,
    hud,
    get active() {
      return active;
    },
  };
}
