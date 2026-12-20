import { createSlider } from './slider.js';

// Section highlighting, the mobile menu, the India clock and anchor scrolling.

export function createNav({ scrollTo }) {
  const links = [...document.querySelectorAll('[data-nav]')];
  const menu = document.getElementById('menu');
  const menuBtn = document.getElementById('menu-btn');
  const clock = document.getElementById('clock');

  // Anchor links scroll smoothly through Lenis.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#"]');
    if (!a) return;
    const id = a.getAttribute('href').slice(1);
    const target = id ? document.getElementById(id) : null;
    if (!target) return;
    e.preventDefault();
    closeMenu();
    scrollTo(target);
    history.replaceState(null, '', id === 'surface' ? location.pathname : `#${id}`);
  });

  function openMenu() {
    menu.hidden = false;
    menuBtn.setAttribute('aria-expanded', 'true');
    menuBtn.textContent = 'Close';
    menu.querySelector('a')?.focus();
  }
  function closeMenu() {
    if (menu.hidden) return;
    menu.hidden = true;
    menuBtn.setAttribute('aria-expanded', 'false');
    menuBtn.textContent = 'Menu';
  }
  menuBtn.addEventListener('click', () => (menu.hidden ? openMenu() : closeMenu()));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && closeMenu());

  // Highlight the section in view. A pill slides to whichever link the pointer is over,
  // before any click, and glides back to the current section's link when it leaves.
  const bar = document.querySelector('.nav-links');
  let activeId = null;
  const slider = bar
    ? createSlider(bar, { items: 'a[data-nav]', current: () => links.find((l) => l.dataset.nav === activeId) || null, className: 'nav-pill' })
    : null;
  function setActive(id) {
    activeId = id;
    links.forEach((l) => {
      l.classList.toggle('active', l.dataset.nav === id);
      if (l.dataset.nav === id) l.setAttribute('aria-current', 'true');
      else l.removeAttribute('aria-current');
    });
    slider?.update();
  }
  if (bar) new ResizeObserver(() => slider.refresh()).observe(bar);
  document.fonts?.ready.then(() => slider?.refresh());

  const sections = ['about', 'work', 'stats', 'contact'].map((id) => document.getElementById(id));
  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (en.isIntersecting) setActive(en.target.id);
      }
    },
    { rootMargin: '-45% 0px -50% 0px' },
  );
  sections.forEach((s) => s && io.observe(s));
  const heroObserver = new IntersectionObserver(
    ([en]) => en.isIntersecting && setActive(null),
    { rootMargin: '-45% 0px -50% 0px' },
  );
  heroObserver.observe(document.getElementById('surface'));

  // Local time in India.
  const tf = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata', hour12: false });
  const tick = () => (clock.textContent = `IST ${tf.format(new Date())}`);
  tick();
  setInterval(tick, 15000);
}
