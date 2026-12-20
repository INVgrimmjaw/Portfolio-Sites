// Numbers that count up once, the first time their view shows them. Skipped under
// prefers-reduced-motion, where the final values simply show.

import { fmt, reducedMotion } from './util.js';

/**
 * A number that counts up the first time it comes into sight. The markup pairs an
 * aria-hidden span that animates with a visually hidden one holding the real value.
 */
export const numHTML = (value, { plain = false } = {}) => {
  const text = plain ? String(value) : fmt(value);
  return `<span aria-hidden="true" data-count="${value}"${plain ? ' data-plain' : ''}>${text}</span><span class="sr-only">${text}</span>`;
};

export function initCounters(scope = document) {
  const els = [...scope.querySelectorAll('[data-count]:not([data-counted])')];
  if (!els.length) return;
  els.forEach((el) => el.setAttribute('data-counted', ''));
  if (reducedMotion() || !('IntersectionObserver' in window)) return;
  const formatOf = (el) => (el.hasAttribute('data-plain') ? String : fmt);
  const run = (el) => {
    const format = formatOf(el);
    const to = Number(el.dataset.count);
    const t0 = performance.now();
    const dur = 1300;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      const e = 1 - Math.pow(1 - p, 3);
      el.textContent = format(Math.round(to * e));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        io.unobserve(en.target);
        run(en.target);
      }
    },
    { threshold: 0.5 },
  );
  for (const el of els) {
    el.textContent = formatOf(el)(0);
    io.observe(el);
  }
}
