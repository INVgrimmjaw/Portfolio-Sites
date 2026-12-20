// Night and day themes. The first visit follows the system setting; a choice made on the
// page is remembered. Switching wipes the new theme in as a circle from the button, using
// the View Transitions API where the browser has it, and is instant otherwise or under
// reduced motion. The head script applies the theme before first paint, so it never flashes.

import { reducedMotion } from './util.js';

const COLORS = { night: '#0a0530', day: '#2a1ca8' };

export function initTheme({ buttons = [] } = {}) {
  const root = document.documentElement;
  const meta = document.querySelector('meta[name="theme-color"]');
  const get = () => (root.dataset.theme === 'day' ? 'day' : 'night');

  function sync() {
    const t = get();
    const label = t === 'day' ? 'Switch to the night theme' : 'Switch to the day theme';
    for (const b of buttons) {
      b.setAttribute('aria-label', label);
      b.title = label;
      b.dataset.state = t;
    }
    if (meta) meta.content = COLORS[t];
  }

  function set(next, origin) {
    if (next === get()) return;
    const apply = () => {
      root.dataset.theme = next;
      sync();
    };
    try {
      localStorage.setItem('theme', next);
    } catch {}
    if (!document.startViewTransition || reducedMotion()) return apply();
    const { x, y } = origin || { x: innerWidth - 40, y: 32 };
    root.classList.add('theme-switching');
    const t = document.startViewTransition(apply);
    t.ready
      .then(() => {
        const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
        root.animate(
          { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
          { duration: 560, easing: 'cubic-bezier(.22,.8,.24,1)', pseudoElement: '::view-transition-new(root)' },
        );
      })
      .catch(() => {});
    t.finished.finally(() => root.classList.remove('theme-switching'));
  }

  const toggle = (origin) => set(get() === 'day' ? 'night' : 'day', origin);

  for (const b of buttons) {
    b.addEventListener('click', () => {
      const r = b.getBoundingClientRect();
      toggle({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
    });
  }
  // Follow the system while the visitor has not chosen.
  matchMedia('(prefers-color-scheme: light)').addEventListener('change', (e) => {
    let saved = null;
    try {
      saved = localStorage.getItem('theme');
    } catch {}
    if (!saved) {
      root.dataset.theme = e.matches ? 'day' : 'night';
      sync();
    }
  });
  sync();
  return { get, set, toggle };
}
