// A highlight pill that slides to whichever item the pointer is over, before any click (like
// the menu on Codeforces), and glides back to the current item when the pointer leaves.
// Keyboard focus moves it too. A small spring drives it, so it keeps its momentum when it
// changes course mid-slide and settles with a slight overshoot.

const STIFF = 380;
const DAMP = 2 * Math.sqrt(STIFF) * 0.72; // a little under critical damping
const KEYS = ['x', 'y', 'w', 'h'];

export function createSlider(container, { items = 'a, button', current = () => null, className = '' } = {}) {
  const pill = document.createElement('span');
  pill.className = `slide-pill ${className}`.trim();
  pill.setAttribute('aria-hidden', 'true');
  container.prepend(pill);
  container.classList.add('has-slider');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const st = { x: 0, y: 0, w: 0, h: 0 };
  const vel = { x: 0, y: 0, w: 0, h: 0 };
  const goal = { x: 0, y: 0, w: 0, h: 0 };
  let shown = false;
  let raf = 0;
  let last = 0;
  let over = null; // the item under the pointer, or holding keyboard focus
  let lit = null;

  const rectOf = (el) => ({ x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight });

  function apply() {
    pill.style.transform = `translate3d(${st.x.toFixed(2)}px, ${st.y.toFixed(2)}px, 0)`;
    pill.style.width = `${st.w.toFixed(2)}px`;
    pill.style.height = `${st.h.toFixed(2)}px`;
  }

  function frame(now) {
    const dt = Math.min(0.032, Math.max(0.001, (now - last) / 1000));
    last = now;
    let moving = false;
    for (const k of KEYS) {
      vel[k] += (-STIFF * (st[k] - goal[k]) - DAMP * vel[k]) * dt;
      st[k] += vel[k] * dt;
      if (Math.abs(st[k] - goal[k]) > 0.04 || Math.abs(vel[k]) > 0.6) moving = true;
    }
    if (!moving) {
      Object.assign(st, goal);
      KEYS.forEach((k) => (vel[k] = 0));
    }
    apply();
    raf = moving ? requestAnimationFrame(frame) : 0;
  }

  function light(el) {
    if (lit === el) return;
    lit?.classList.remove('is-lit');
    lit = el;
    el?.classList.add('is-lit');
  }

  function moveTo(el, instant = false) {
    if (!el || !el.offsetParent) {
      // Nothing to sit on: fade out where it is.
      shown = false;
      pill.classList.remove('on');
      light(null);
      return;
    }
    Object.assign(goal, rectOf(el));
    light(el);
    if (!shown || instant || reduced) {
      // Appearing from nothing it fades in in place instead of sliding in from elsewhere.
      cancelAnimationFrame(raf);
      raf = 0;
      Object.assign(st, goal);
      KEYS.forEach((k) => (vel[k] = 0));
      apply();
    } else if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
    shown = true;
    pill.classList.add('on');
  }

  const itemFrom = (target) => {
    const el = target?.closest?.(items);
    return el && container.contains(el) ? el : null;
  };
  const settle = () => moveTo(current());

  container.addEventListener('pointerover', (e) => {
    if (e.pointerType === 'touch') return;
    const el = itemFrom(e.target);
    if (el && el !== over) {
      over = el;
      moveTo(el);
    }
  });
  container.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch') return;
    over = null;
    settle();
  });
  container.addEventListener('focusin', (e) => {
    const el = itemFrom(e.target);
    if (el && el.matches(':focus-visible')) {
      over = el;
      moveTo(el);
    }
  });
  container.addEventListener('focusout', (e) => {
    if (container.contains(e.relatedTarget)) return;
    over = null;
    settle();
  });

  return {
    /** The current item changed (a new section in view, another filter chosen). */
    update() {
      if (!over) settle();
    },
    /** The layout changed: jump straight to the right place. */
    refresh() {
      const el = over || current();
      if (el && shown) moveTo(el, true);
      else moveTo(el);
    },
  };
}
