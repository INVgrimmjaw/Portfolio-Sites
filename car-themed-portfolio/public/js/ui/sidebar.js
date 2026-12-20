// The left navigation panel: section links with a sliding highlight (it moves to the link
// under the pointer before any click, then glides back to the current section), a dashboard
// whose speed comes from the scroll, whose gear is the section and whose lap is the page
// progress, quick links, and on small screens a drawer behind a Menu button.

import { createSlider } from './slider.js';
import { ICONS } from './icons.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function initSidebar({ profile, goTo }) {
  const side = document.getElementById('sidebar');
  const nav = document.getElementById('side-nav');
  const links = [...nav.querySelectorAll('a[data-sec]')];
  const menu = document.getElementById('menu-btn');
  const backdrop = document.getElementById('side-backdrop');

  // Quick links.
  const box = document.getElementById('side-links');
  const ids = ['github', 'linkedin', 'leetcode', 'codeforces', 'codolio', 'devto'];
  box.innerHTML =
    ids
      .map((id) => profile.links.find((l) => l.id === id))
      .filter(Boolean)
      .map((l) => `<a class="side-link" href="${esc(l.url)}" target="_blank" rel="noopener">${ICONS[l.id]}${esc(l.label)}</a>`)
      .join('') +
    `<a class="side-link resume" href="${esc(profile.resume)}" target="_blank" rel="noopener">${ICONS.resume}Résumé</a>`;

  // Shift lights: green, red, then blue, the way a race car's wheel lights them.
  const lights = document.getElementById('shift-lights');
  lights.innerHTML = Array.from({ length: 12 }, (_, i) => `<i class="${i < 4 ? 'g' : i < 8 ? 'r' : 'b'}"></i>`).join('');
  const leds = [...lights.children];
  const speedEl = document.getElementById('dash-speed');
  const gearEl = document.getElementById('dash-gear');
  const lapEl = document.getElementById('dash-lap');
  const lapPct = document.getElementById('dash-lap-pct');

  let current = links[0];
  const slider = createSlider(nav, { items: 'a[data-sec]', current: () => current });

  // Drawer on small screens.
  const mq = matchMedia('(max-width: 899px)');
  const setOpen = (open) => {
    side.classList.toggle('open', open);
    menu.setAttribute('aria-expanded', String(open));
    backdrop.hidden = !open;
    if (open) side.querySelector('a')?.focus({ preventScroll: true });
  };
  menu.addEventListener('click', () => setOpen(!side.classList.contains('open')));
  backdrop.addEventListener('click', () => setOpen(false));
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && side.classList.contains('open')) {
      setOpen(false);
      menu.focus();
    }
  });
  mq.addEventListener('change', () => setOpen(false));

  nav.addEventListener('click', (e) => {
    const a = e.target.closest('a[data-sec]');
    if (!a) return;
    e.preventDefault();
    goTo(a.dataset.sec);
    if (mq.matches) setOpen(false);
  });
  side.querySelector('.brand').addEventListener('click', (e) => {
    e.preventDefault();
    goTo('home');
    if (mq.matches) setOpen(false);
  });

  let lastSpeed = -1, lastLeds = -1;
  return {
    /** Section in view, speed in km/h and the page progress from 0 to 1. */
    update(sec, kmh, progress) {
      const a = links.find((l) => l.dataset.sec === sec) || links[0];
      if (a !== current) {
        current.removeAttribute('aria-current');
        current = a;
        a.setAttribute('aria-current', 'true');
        gearEl.textContent = a.querySelector('.gear').textContent;
        slider.update();
      } else if (!a.hasAttribute('aria-current')) a.setAttribute('aria-current', 'true');
      const sp = Math.round(kmh);
      if (sp !== lastSpeed) {
        lastSpeed = sp;
        speedEl.textContent = String(sp);
      }
      const n = Math.round(Math.min(1, kmh / 300) * 12);
      if (n !== lastLeds) {
        lastLeds = n;
        leds.forEach((l, i) => l.classList.toggle('on', i < n));
      }
      lapEl.style.width = `${(progress * 100).toFixed(1)}%`;
      lapPct.textContent = `${Math.round(progress * 100)}%`;
    },
    refresh() { slider.refresh(); },
  };
}
