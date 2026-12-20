// Projects on a horizontal track. The section pins to the screen and the page scroll slides
// the cards past side by side; a trackpad swipe, a drag, the arrow buttons, the arrow keys or
// the lap map below move it too. Each card's live demo runs only while the card is on screen.

import { createSlider } from './slider.js';
import { mountVisual } from './visuals.js';
import { ICONS } from './icons.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pad2 = (n) => String(n).padStart(2, '0');

export function initTrack({ projects, categories, lenis, onOpen, reducedMotion }) {
  const section = document.getElementById('projects');
  const rail = document.getElementById('track-rail');
  const strip = document.getElementById('track-strip');
  const fill = document.getElementById('track-fill');
  const ticksBox = document.getElementById('track-ticks');
  const carIcon = document.getElementById('track-car');
  const nowEl = document.getElementById('track-now');
  const totalEl = document.getElementById('track-total');
  const prevBtn = document.getElementById('track-prev');
  const nextBtn = document.getElementById('track-next');
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.label]));

  strip.innerHTML =
    projects
      .map((p, i) => `
      <article class="pcard" data-i="${i}" data-cat="${esc(p.cat)}" aria-labelledby="pc-${esc(p.id)}">
        <div class="pcard-top"><span class="pcard-num">${pad2(i + 1)}</span><span class="pcard-cat">${esc(catName[p.cat] || '')}</span><span class="pcard-year">${esc(p.year)} · ${esc(p.lang)}</span></div>
        <div class="pcard-vis" data-vis="${esc(p.visual || '')}"></div>
        <div class="pcard-body">
          <h3 id="pc-${esc(p.id)}">${esc(p.title)}</h3>
          <p class="pcard-kind">${esc(p.kind)}</p>
          <p class="pcard-sum">${esc(p.summary)}</p>
          <ul class="pcard-metrics">${p.metrics.map((m) => `<li><b>${esc(m.v)}</b><span>${esc(m.l)}</span></li>`).join('')}</ul>
          <ul class="pcard-stack">${p.stack.map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        </div>
        <div class="pcard-actions">
          <button class="btn btn-red" type="button" data-open="${i}">Open the full sheet</button>
          ${p.links[0] ? `<a class="btn" href="${esc(p.links[0].url)}" target="_blank" rel="noopener" aria-label="${esc(p.title)} on GitHub">GitHub ${ICONS.arrow}</a>` : ''}
        </div>
      </article>`)
      .join('') +
    `<article class="pcard finish" aria-label="End of the projects">
      <div class="finish-flag" aria-hidden="true"></div>
      <h3>That’s the lap.</h3>
      <p>Every build above has its full story one click away, and the source is on GitHub.</p>
      <a class="btn btn-red" href="https://github.com/INVgrimmjaw?tab=repositories" target="_blank" rel="noopener">All repositories ${ICONS.arrow}</a>
    </article>`;
  const cards = [...strip.querySelectorAll('.pcard[data-i]')];
  const finish = strip.querySelector('.pcard.finish');
  const visuals = new Map(); // card -> { v, on }

  strip.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (b && !dragMoved) onOpen(+b.dataset.open);
  });

  // Filters: a segmented control with the same sliding pill as the side panel.
  const filters = document.getElementById('filters');
  const count = (id) => (id === 'all' ? projects.length : projects.filter((p) => p.cat === id).length);
  filters.innerHTML = categories
    .map((c) => `<button class="fchip" type="button" data-cat="${esc(c.id)}" aria-pressed="${c.id === 'all'}">${esc(c.id === 'all' ? 'All' : c.label)} <small>${count(c.id)}</small></button>`)
    .join('');
  const chipPill = createSlider(filters, { items: '.fchip', current: () => filters.querySelector('.fchip[aria-pressed="true"]') });
  filters.addEventListener('click', (e) => {
    const b = e.target.closest('.fchip');
    if (!b) return;
    filters.querySelectorAll('.fchip').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
    const cat = b.dataset.cat;
    cards.forEach((c) => (c.hidden = cat !== 'all' && c.dataset.cat !== cat));
    chipPill.update();
    layout();
    // Restart the lap from the first card of the new set.
    if (lenis.scroll > top - 2) lenis.scrollTo(top, { duration: 0.8 });
  });

  // Geometry.
  let top = 0, len = 0, lefts = [], shown = [], cur = 0, x = 0;
  function layout() {
    shown = cards.filter((c) => !c.hidden);
    const first = shown[0] || finish;
    lefts = shown.map((c) => c.offsetLeft - first.offsetLeft);
    len = Math.max(0, strip.scrollWidth - rail.clientWidth);
    lefts = lefts.map((l) => Math.min(l, len));
    section.style.setProperty('--track-h', `${len + window.innerHeight}px`);
    top = section.getBoundingClientRect().top + window.scrollY;
    totalEl.textContent = pad2(shown.length);
    ticksBox.innerHTML = shown
      .map((c, i) => `<button type="button" data-go="${i}" style="left:${len ? (lefts[i] / len) * 100 : 0}%" aria-label="Go to ${esc(c.querySelector('h3').textContent)}"></button>`)
      .join('');
    chipPill.refresh();
  }
  ticksBox.addEventListener('click', (e) => {
    const b = e.target.closest('[data-go]');
    if (b) go(+b.dataset.go);
  });

  function go(i) {
    i = Math.max(0, Math.min(shown.length - 1, i));
    lenis.scrollTo(top + lefts[i], { duration: 1.1 });
  }
  prevBtn.addEventListener('click', () => go(cur - (x > lefts[cur] + 4 ? 0 : 1)));
  nextBtn.addEventListener('click', () => go(cur + 1));
  rail.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
  });

  // Drag (mouse or pen) and horizontal swipes on touch screens move the page scroll.
  let drag = null, dragMoved = false;
  rail.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.target.closest('textarea, input, a, button')) return;
    drag = { id: e.pointerId, x0: e.clientX, y0: e.clientY, s0: lenis.scroll, axis: null };
    dragMoved = false;
  });
  rail.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const dx = e.clientX - drag.x0, dy = e.clientY - drag.y0;
    if (!drag.axis && Math.hypot(dx, dy) > 6) {
      drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      if (drag.axis === 'x') rail.setPointerCapture(e.pointerId);
    }
    if (drag.axis !== 'x') return;
    dragMoved = true;
    lenis.scrollTo(drag.s0 - dx * 1.15, { immediate: true });
  });
  const endDrag = (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const wasX = drag.axis === 'x';
    drag = null;
    if (wasX) snapSoon(0);
    setTimeout(() => (dragMoved = false), 0);
  };
  rail.addEventListener('pointerup', endDrag);
  rail.addEventListener('pointercancel', endDrag);

  // After the slide comes to rest, ease onto the nearest card.
  let snapTimer = 0;
  function snapSoon(delay = 260) {
    clearTimeout(snapTimer);
    snapTimer = setTimeout(() => {
      if (drag || reducedMotion) return;
      const y = lenis.scroll;
      if (y <= top + 2 || y >= top + len - 2) return;
      const local = y - top;
      let best = 0;
      for (let i = 1; i < lefts.length; i++) if (Math.abs(lefts[i] - local) < Math.abs(lefts[best] - local)) best = i;
      // Between the last card and the end of the strip, rest on the end instead.
      const target = Math.abs(len - local) < Math.abs(lefts[best] - local) ? len : lefts[best];
      if (Math.abs(target - local) > 3) lenis.scrollTo(top + target, { duration: 0.7 });
    }, delay);
  }

  function setVisual(card, on) {
    let rec = visuals.get(card);
    if (on && !rec) {
      const host = card.querySelector('.pcard-vis');
      rec = { v: mountVisual(host.dataset.vis, host, { reducedMotion, project: projects[+card.dataset.i] }), on: false };
      visuals.set(card, rec);
    }
    if (!rec || rec.on === on) return;
    rec.on = on;
    on ? rec.v.start() : rec.v.stop();
  }

  let lastY = -1;
  return {
    layout,
    get top() { return top; },
    get len() { return len; },
    /** Per frame: place the strip for the scroll position y. */
    update(y, moving) {
      const vh = window.innerHeight;
      const p = len ? Math.min(1, Math.max(0, (y - top) / len)) : 0;
      x = p * len;
      if (y !== lastY) {
        strip.style.transform = `translate3d(${(-x).toFixed(1)}px, 0, 0)`;
        lastY = y;
        if (moving && y > top && y < top + len) snapSoon();
      }
      let c = 0;
      for (let i = 0; i < lefts.length; i++) if (lefts[i] <= x + 40) c = i;
      if (c !== cur || nowEl.textContent !== pad2(c + 1)) {
        cur = c;
        nowEl.textContent = pad2(c + 1);
      }
      prevBtn.disabled = x <= 1;
      nextBtn.disabled = x >= len - 1;
      fill.style.width = `${(p * 100).toFixed(2)}%`;
      carIcon.style.left = `${(p * 100).toFixed(2)}%`;
      ticksBox.querySelectorAll('button').forEach((b, i) => b.classList.toggle('passed', lefts[i] <= x + 1));
      // Demos run while their card is on screen and the track is in view.
      const inView = y > top - vh && y < top + len + vh;
      const rw = rail.clientWidth;
      for (let i = 0; i < shown.length; i++) {
        const card = shown[i];
        const l = card.offsetLeft - x;
        setVisual(card, inView && l < rw && l + card.offsetWidth > 0);
      }
      for (const card of cards) if (card.hidden) setVisual(card, false);
    },
  };
}
