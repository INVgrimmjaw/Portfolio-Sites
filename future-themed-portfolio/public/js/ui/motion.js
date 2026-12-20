// Entrance motion: elements marked .rv fade up as they scroll into view, the role line
// decodes from random characters, and numbers count up once when first seen. All of it is
// skipped under prefers-reduced-motion, where everything simply shows.

import { fmt, reducedMotion } from './util.js';

export function initReveal() {
  const root = document.documentElement;
  if (reducedMotion() || !('IntersectionObserver' in window)) {
    root.classList.add('no-reveal');
    return { observe() {} };
  }
  const io = new IntersectionObserver(
    (entries) => {
      let k = 0;
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        en.target.style.setProperty('--d', `${Math.min(k++, 6) * 70}ms`);
        en.target.classList.add('in');
        io.unobserve(en.target);
      }
    },
    { rootMargin: '0px 0px -6% 0px', threshold: 0.06 },
  );
  const observe = (scope = document) => scope.querySelectorAll('.rv:not(.in)').forEach((el) => io.observe(el));
  observe();
  return { observe };
}

const NOISE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789/#%&*+<>=';

/** Types text in from scrambled characters, left to right. */
export function decode(el, text, { duration = 1100, delay = 250 } = {}) {
  if (reducedMotion()) {
    el.textContent = text;
    return;
  }
  const chars = [...text];
  el.textContent = chars.map((c) => (c === ' ' ? ' ' : NOISE[(Math.random() * NOISE.length) | 0])).join('');
  let start = 0;
  const frame = (now) => {
    if (!start) start = now + delay;
    const p = Math.max(0, Math.min(1, (now - start) / duration));
    const fixed = Math.floor(p * chars.length);
    let out = '';
    for (let i = 0; i < chars.length; i++) {
      const c = chars[i];
      out += i < fixed || c === ' ' || c === '·' ? c : NOISE[(Math.random() * NOISE.length) | 0];
    }
    el.textContent = out;
    if (p < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

/**
 * A number that counts up the first time it scrolls into view. The markup pairs an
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
