// The navbar and its views. The page never scrolls: each link swaps the view inside the app
// window, the way a desktop app changes panes. The address keeps the view (#profile, #work…),
// so Back and Forward step between views and a view can be linked to. A project sheet's
// address (#work/<id>) leaves the current view in place behind it; opened from a link, it
// shows the projects behind it.
//
// The links share a sliding highlight that follows the pointer before any click, as on
// Codeforces. On narrow screens a menu sheet replaces the links.

import { $, lockScroll } from './util.js';
import { createSlider } from './slider.js';

export const VIEWS = ['home', 'profile', 'work', 'telemetry', 'activity', 'contact'];

/** The view an address names: a view's own name, or null for a project sheet or nothing known. */
function viewOf(hash) {
  const m = /^#([a-z]+)(\/.*)?$/.exec(hash || '');
  if (!m) return null;
  if (m[2]) return m[1] === 'work' ? 'sheet' : null;
  if (m[1] === 'top') return 'home';
  return VIEWS.includes(m[1]) ? m[1] : null;
}

export function initNav({ onSearch, onShow } = {}) {
  const nav = $('nav');
  const links = [...nav.querySelectorAll('a[data-view]')];
  const panels = Object.fromEntries([...document.querySelectorAll('[data-panel]')].map((el) => [el.dataset.panel, el]));
  let current = null;
  let currentLink = null;
  const slider = createSlider(nav, { items: 'a', current: () => currentLink });

  function show(view, { focus = false } = {}) {
    if (!panels[view]) return;
    if (view !== current) {
      for (const [k, p] of Object.entries(panels)) p.hidden = k !== view;
      const el = panels[view];
      el.hidden = false;
      // Restart the entrance each time the view comes back.
      el.classList.remove('enter');
      void el.offsetWidth;
      el.classList.add('enter');
      current = view;
      currentLink?.removeAttribute('aria-current');
      currentLink = links.find((a) => a.dataset.view === view) || null;
      currentLink?.setAttribute('aria-current', 'page');
      slider.update();
      onShow?.(view, el);
    }
    if (focus) {
      const h = panels[view].querySelector('h1, h2');
      if (h) {
        h.setAttribute('tabindex', '-1');
        h.focus({ preventScroll: true });
      }
    }
  }

  function fromAddress(focus = false) {
    const v = viewOf(location.hash);
    if (v === 'sheet') {
      if (!current) show('work'); // opened from a link: the projects sit behind the sheet
      return;
    }
    show(v || 'home', { focus });
  }

  addEventListener('hashchange', () => fromAddress());
  addEventListener('popstate', () => fromAddress());
  addEventListener('resize', () => slider.refresh());
  document.fonts?.ready.then(() => slider.refresh());
  fromAddress();

  /** Go to a view as a link would: a new history entry, unless it is already showing. */
  function go(view, { focus = false } = {}) {
    if (!VIEWS.includes(view)) return;
    const h = `#${view}`;
    if (location.hash !== h) history.pushState(null, '', h);
    show(view, { focus });
  }

  /* ------------------------------------------------------------- Menu */
  const menu = $('menu');
  const openers = [...document.querySelectorAll('[data-open-menu]')];
  let opener = null;
  const openMenu = (btn) => {
    opener = btn;
    for (const a of menu.querySelectorAll('a[data-view]')) a.toggleAttribute('aria-current', a.dataset.view === current);
    menu.showModal();
    lockScroll(true);
    btn.setAttribute('aria-expanded', 'true');
    requestAnimationFrame(() => menu.classList.add('show'));
  };
  const closeMenu = () => {
    if (!menu.open) return;
    menu.classList.remove('show');
    menu.close();
    lockScroll(false);
    opener?.setAttribute('aria-expanded', 'false');
  };
  for (const b of openers) b.addEventListener('click', () => openMenu(b));
  menu.addEventListener('cancel', (e) => {
    e.preventDefault();
    closeMenu();
    opener?.focus();
  });
  menu.addEventListener('click', (e) => {
    if (e.target === menu || e.target.closest('[data-menu-close]')) {
      closeMenu();
      opener?.focus();
      return;
    }
    const a = e.target.closest('a[data-view]');
    if (a) {
      e.preventDefault();
      closeMenu();
      go(a.dataset.view, { focus: true });
    }
    if (e.target.closest('[data-menu-search]')) {
      closeMenu();
      onSearch?.();
    }
  });
  matchMedia('(min-width: 961px)').addEventListener('change', (e) => e.matches && closeMenu());

  return { go, current: () => current };
}
