// The project carousel. Cards stand on the inside of a ring, as in a curved cinema: the one
// in the middle sits furthest back, flat to the viewer and a little smaller, and the ones
// beside it turn in towards the viewer and grow towards their outer edge. The sizes come only
// from depth (no card is scaled), so a side card's near edge stays level with the middle
// card's edge and the ring reads as one surface. Prev and Next, the dashes, a sideways drag
// or swipe, the mouse wheel or trackpad and the arrow keys all move it. A click on a side
// card brings it to the middle; a click on the middle card opens it.
//
// With enough cards to fill the curve the ring has no ends, and the seam stays out of sight.
// With fewer (a narrow filter), it stops at the first and last card.

import { reducedMotion } from './util.js';

const FADE = 1.02; // radians: cards turned further than this fade out, but never the two
const SPAN = 0.3; // nearest on each side; over this much turn, and beyond it are not shown
const ASPECT = 1.38; // a card's picture, width over height
const FOOT = 64; // a card's frame and caption row, in px
const CURVE = 1.8; // the ring's radius, in card widths at least
const VIEW = 1.22; // the viewer's distance from the ring (the perspective), in radii
const CENTER = 0.92; // the ring is set back so the middle card shows at this size
const ROOM = 1.32; // the outer cards turn in and come closer, so they show this much taller

export function createCarousel({ root, track, prev, next, dots, label, onVisible = () => {} }) {
  let items = [];
  let pos = 0; // the card at the middle, fractional while moving
  let target = 0;
  let loop = false;
  let geo = { cw: 300, R: 540, step: 0.59, back: 0, fade: FADE, hide: FADE + SPAN };
  let raf = 0;
  let lastT = 0;
  let drag = null;
  let moved = false;
  let onCurrent = () => {};

  const n = () => items.length;
  const wrap = (v) => ((v % n()) + n()) % n();
  const current = () => (n() ? (loop ? wrap(Math.round(target)) : Math.round(target)) : -1);
  const pxPerCard = () => geo.cw * 1.07;

  function measure() {
    const w = root.clientWidth;
    const h = root.clientHeight;
    if (!w || !h) return; // the view is hidden; it measures again when shown
    // As wide as the screen allows, and never taller than the space the wall has.
    const byWidth = w < 700 ? Math.min(w * 0.72, 340) : Math.min(Math.max(w * 0.27, 260), 440);
    const byHeight = (h / ROOM - FOOT) * ASPECT;
    const cw = Math.max(160, Math.min(byWidth, byHeight));
    const R = Math.max(w * 0.43, cw * CURVE);
    const P = R * VIEW;
    const step = (cw * 1.07) / R;
    const fade = Math.max(FADE, 2 * step + 0.02);
    geo = { cw, R, step, back: P * (1 / CENTER - 1), fade, hide: fade + SPAN };
    root.style.setProperty('--cw', `${cw.toFixed(1)}px`);
    root.style.setProperty('--ch', `${(cw / ASPECT + FOOT).toFixed(1)}px`);
    track.style.perspective = `${P.toFixed(0)}px`;
    const wasLoop = loop;
    loop = n() * geo.step >= 2 * geo.hide + geo.step;
    if (wasLoop !== loop && !loop) pos = target = Math.min(Math.max(Math.round(wrap(target)), 0), n() - 1);
    render();
    sync();
  }

  function offset(i) {
    let d = i - pos;
    if (loop) {
      const m = n();
      d = ((((d + m / 2) % m) + m) % m) - m / 2;
    }
    return d;
  }

  function render() {
    const { R, step, back, fade, hide } = geo;
    items.forEach((el, i) => {
      const d = offset(i);
      const a = d * step;
      const abs = Math.abs(a);
      const shown = Math.min(abs, hide) * Math.sign(a);
      const x = R * Math.sin(shown);
      const z = R * (1 - Math.cos(shown)) - back;
      el.style.transform = `translate3d(${x.toFixed(2)}px,0,${z.toFixed(2)}px) rotateY(${(-shown).toFixed(4)}rad)`;
      el.style.opacity = abs <= fade ? '' : Math.max(0, 1 - (abs - fade) / SPAN).toFixed(3);
      el.style.zIndex = String(Math.round(abs * 100));
      el.style.setProperty('--shade', Math.min(0.32, abs * 0.26).toFixed(3));
      el.classList.toggle('is-off', abs > hide - 0.02);
      el.classList.toggle('is-center', Math.abs(d) < 0.5);
    });
    // Tell the page which cards can be seen, so only their demos run.
    const seen = items.filter((el) => !el.classList.contains('is-off'));
    const key = seen.map((el) => items.indexOf(el)).join(',');
    if (key !== lastSeen) {
      lastSeen = key;
      onVisible(seen);
    }
  }
  let lastSeen = '';

  function tick(t) {
    const dt = lastT ? Math.min(0.05, (t - lastT) / 1000) : 1 / 60;
    lastT = t;
    pos += (target - pos) * (1 - Math.exp(-dt * 9));
    if (Math.abs(target - pos) < 0.0006) pos = target;
    render();
    if (pos !== target) raf = requestAnimationFrame(tick);
    else {
      raf = 0;
      lastT = 0;
      if (loop) {
        const w = Math.floor(target / n()) * n();
        pos -= w;
        target -= w;
      }
    }
  }
  function kick() {
    if (reducedMotion()) {
      cancelAnimationFrame(raf);
      raf = 0;
      pos = target;
      render();
    } else if (!raf) raf = requestAnimationFrame(tick);
    sync();
  }

  function go(to) {
    if (!n()) return;
    target = loop ? to : Math.min(Math.max(to, 0), n() - 1);
    kick();
  }
  /** Bring card i to the middle by the shortest way round. */
  function show(i) {
    if (!loop) return go(i);
    const at = Math.round(target);
    let d = i - wrap(at);
    if (d > n() / 2) d -= n();
    if (d < -n() / 2) d += n();
    go(at + d);
  }

  let lastCurrent = -2;
  function sync() {
    const c = current();
    prev.disabled = !loop && c <= 0;
    next.disabled = !loop && c >= n() - 1;
    [...dots.children].forEach((b, i) => b.setAttribute('aria-current', String(i === c)));
    if (c !== lastCurrent) {
      lastCurrent = c;
      if (c >= 0) onCurrent(items[c], c);
    }
  }

  /* ------------------------------------------------------------------ Input */
  prev.addEventListener('click', () => go(Math.round(target) - 1));
  next.addEventListener('click', () => go(Math.round(target) + 1));
  dots.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) show([...dots.children].indexOf(b));
  });

  track.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || !n()) return;
    drag = { x: e.clientX, y: e.clientY, from: pos, id: e.pointerId, active: false, hist: [[e.timeStamp, e.clientX]] };
    moved = false;
  });
  track.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.active) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      if (Math.abs(dy) > Math.abs(dx)) {
        drag = null; // an up-and-down move is not a turn of the wall
        return;
      }
      drag.active = true;
      moved = true;
      track.setPointerCapture(e.pointerId);
      root.classList.add('is-dragging');
      cancelAnimationFrame(raf);
      raf = 0;
    }
    let p = drag.from - dx / pxPerCard();
    if (!loop) {
      const lo = 0;
      const hi = n() - 1;
      if (p < lo) p = lo - (lo - p) * 0.3; // a little give past the ends
      if (p > hi) p = hi + (p - hi) * 0.3;
    }
    pos = target = p;
    drag.hist.push([e.timeStamp, e.clientX]);
    if (drag.hist.length > 6) drag.hist.shift();
    render();
    sync();
  });
  const end = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    if (drag.active) {
      const [t0, x0] = drag.hist[0];
      const [t1, x1] = drag.hist.at(-1);
      const v = t1 > t0 ? ((x1 - x0) / (t1 - t0)) * 1000 : 0; // px per second
      root.classList.remove('is-dragging');
      go(Math.round(pos - (v * 0.16) / pxPerCard()));
    }
    drag = null;
  };
  track.addEventListener('pointerup', end);
  track.addEventListener('pointercancel', end);
  // A drag is not a click; a click on a side card only brings it to the middle.
  track.addEventListener(
    'click',
    (e) => {
      if (moved) {
        e.preventDefault();
        e.stopPropagation();
        moved = false;
        return;
      }
      const card = e.target.closest('.pc');
      const i = items.indexOf(card);
      if (i >= 0 && i !== current()) {
        e.preventDefault();
        e.stopPropagation();
        show(i);
      }
    },
    true,
  );
  track.addEventListener('dragstart', (e) => e.preventDefault());

  // The page never scrolls, so a mouse wheel or a trackpad, either way, turns the wall.
  let wheelTimer = 0;
  root.addEventListener(
    'wheel',
    (e) => {
      if (!n() || e.ctrlKey) return;
      const delta = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
      if (!delta) return;
      e.preventDefault();
      cancelAnimationFrame(raf);
      raf = 0;
      const px = e.deltaMode === 1 ? delta * 40 : e.deltaMode === 2 ? delta * pxPerCard() : delta;
      let p = pos + px / pxPerCard();
      if (!loop) p = Math.min(Math.max(p, -0.3), n() - 0.7);
      pos = target = p;
      render();
      sync();
      clearTimeout(wheelTimer);
      wheelTimer = setTimeout(() => go(Math.round(pos)), 120);
    },
    { passive: false },
  );

  root.addEventListener('keydown', (e) => {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    let to = null;
    if (e.key === 'ArrowLeft') to = Math.round(target) - 1;
    else if (e.key === 'ArrowRight') to = Math.round(target) + 1;
    else if (e.key === 'Home' && !loop) to = 0;
    else if (e.key === 'End' && !loop) to = n() - 1;
    if (to === null) return;
    e.preventDefault();
    go(to);
    // Keep the keyboard on the card in the middle.
    if (track.contains(document.activeElement)) items[current()]?.querySelector('a')?.focus({ preventScroll: true });
  });
  // Tabbing onto a card brings it to the middle (a mouse press does not: its click decides).
  track.addEventListener('focusin', (e) => {
    const card = e.target.closest('.pc');
    if (card && e.target.matches(':focus-visible')) show(items.indexOf(card));
  });

  new ResizeObserver(() => measure()).observe(root);

  return {
    /** Show these cards, in this order. */
    set(list) {
      items.forEach((el) => (el.hidden = true));
      items = list;
      items.forEach((el) => (el.hidden = false));
      dots.innerHTML = items.map((el, i) => `<button type="button" aria-label="${label(el, i, items.length)}"></button>`).join('');
      cancelAnimationFrame(raf);
      raf = 0;
      lastCurrent = -2;
      lastSeen = '';
      loop = n() * geo.step >= 2 * geo.hide + geo.step;
      pos = target = loop ? 0 : Math.floor((n() - 1) / 2);
      render();
      sync();
    },
    show,
    onChange(fn) {
      onCurrent = fn;
    },
    refresh: measure,
  };
}
