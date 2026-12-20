// The top bar: a reading-progress line, scroll-spy that marks the section in view, a sliding
// highlight on the links (it follows the pointer before any click, as on Codeforces), and the
// menu sheet that replaces the links on narrow screens. While the cover's window, with its
// own bar, is on screen, the site bar stays tucked away above the page.

import { $, lockScroll } from './util.js';
import { createSlider } from './slider.js';

export function initNav({ onSearch } = {}) {
  const bar = $('bar');
  const nav = $('nav');
  const progress = $('progress');
  const links = [...nav.querySelectorAll('a')];
  const coverNav = $('app-nav');
  const sections = links.map((a) => document.getElementById(a.dataset.sec));
  let current = null;
  const slider = createSlider(nav, { items: 'a', current: () => current });

  function spy() {
    const line = innerHeight * 0.38;
    let active = null;
    sections.forEach((s, i) => {
      if (s && s.getBoundingClientRect().top <= line) active = links[i];
    });
    const doc = document.documentElement;
    if (innerHeight + scrollY >= doc.scrollHeight - 4) active = links.at(-1);
    if (active !== current) {
      current?.removeAttribute('aria-current');
      current = active;
      current?.setAttribute('aria-current', 'location');
      slider.update();
    }
    const max = doc.scrollHeight - innerHeight;
    progress.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
    bar.classList.toggle('scrolled', scrollY > 8);
    bar.classList.toggle('away', !!coverNav && coverNav.getBoundingClientRect().bottom > 0);
  }

  let queued = false;
  const onScroll = () => {
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => {
      queued = false;
      spy();
    });
  };
  addEventListener('scroll', onScroll, { passive: true });
  addEventListener('resize', () => {
    onScroll();
    slider.refresh();
  });
  document.fonts?.ready.then(() => slider.refresh());
  spy();

  /* ------------------------------------------------------------- Menu */
  const menu = $('menu');
  const openers = [...document.querySelectorAll('[data-open-menu]')];
  let opener = null;
  const openMenu = (btn) => {
    opener = btn;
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
    if (e.target.closest('a[href^="#"]')) closeMenu(); // the link then scrolls as usual
    if (e.target.closest('[data-menu-search]')) {
      closeMenu();
      onSearch?.();
    }
  });
  matchMedia('(min-width: 900px)').addEventListener('change', (e) => e.matches && closeMenu());
}
