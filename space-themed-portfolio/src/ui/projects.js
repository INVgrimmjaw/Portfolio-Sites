import { projects, categories } from '../data/projects.js';
import { mountVisual } from './visuals.js';
import { kmAt, shortKm } from './distance.js';
import { createSlider } from './slider.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const arrow = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 17 17 7M8 7h9v9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

// Every project count in the page copy follows the length of the project list.
const COUNT_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];

export function createProjects({ lenis, onLayoutChange, reducedMotion }) {
  document.querySelectorAll('[data-project-count]').forEach((el) => {
    el.textContent = COUNT_WORDS[projects.length] || String(projects.length);
  });
  const list = document.getElementById('projects');
  const filters = document.getElementById('filters');
  const sheet = document.getElementById('sheet');
  const sheetBody = document.getElementById('sheet-body');
  const visuals = new Map();
  let current = 0;
  const distances = new Map();

  // Filter chips with counts.
  filters.innerHTML = categories
    .map((c) => {
      const n = c.id === 'all' ? projects.length : projects.filter((p) => p.cat === c.id).length;
      return `<button class="chip" type="button" data-cat="${c.id}" aria-pressed="${c.id === 'all'}">${esc(c.label)} <small>${n}</small></button>`;
    })
    .join('');
  // The same sliding highlight as the nav: it follows the pointer and returns to the chosen filter.
  const chipSlider = createSlider(filters, { items: '.chip', current: () => filters.querySelector('.chip[aria-pressed="true"]'), className: 'chip-pill' });
  new ResizeObserver(() => chipSlider.refresh()).observe(filters);
  document.fonts?.ready.then(() => chipSlider.refresh());

  list.innerHTML = projects
    .map(
      (p, i) => `
    <article class="proj" id="p-${p.id}" data-cat="${p.cat}" data-index="${i}">
      <div class="proj-visual" data-id="${p.id}">
        <div class="win-bar" aria-hidden="true"><span class="win-title">${esc(p.title)}</span></div>
        <div class="proj-screen" data-visual="${esc(p.visual || '')}"></div>
      </div>
      <div class="proj-body">
        <div class="proj-meta"><span class="proj-dist" data-dist>— km</span><span>${esc(p.year)}</span><span>${esc(p.lang)}</span></div>
        <h3 class="proj-title">${esc(p.title)}</h3>
        <p class="proj-kind">${esc(p.kind)}</p>
        <p class="proj-summary">${esc(p.summary)}</p>
        <ul class="proj-metrics">${p.metrics.map((m) => `<li><b>${esc(m.v)}</b><span>${esc(m.l)}</span></li>`).join('')}</ul>
        <ul class="stack" aria-label="Tech stack">${p.stack.slice(0, 7).map((s) => `<li>${esc(s)}</li>`).join('')}</ul>
        <div class="proj-actions">
          <button class="btn btn-solid" type="button" data-open="${i}">Open the full sheet</button>
          <a class="btn btn-glass" href="${esc(p.links[0].url)}" target="_blank" rel="noopener">GitHub ${arrow}</a>
        </div>
      </div>
    </article>`,
    )
    .join('');

  // Mount each visual and run it only while it is on screen.
  const io = new IntersectionObserver(
    (entries) => {
      for (const en of entries) {
        const v = visuals.get(en.target);
        if (!v) continue;
        if (en.isIntersecting) v.start();
        else v.stop();
      }
    },
    { rootMargin: '120px 0px' },
  );
  list.querySelectorAll('.proj-screen').forEach((el) => {
    const v = mountVisual(el.dataset.visual, el, { reducedMotion, project: projects[+el.closest('.proj').dataset.index] });
    visuals.set(el, v);
    io.observe(el);
  });

  // 3D tilt and a moving glare on the visual panels.
  if (!reducedMotion && matchMedia('(hover: hover)').matches) {
    list.querySelectorAll('.proj-visual').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const x = (e.clientX - r.left) / r.width;
        const y = (e.clientY - r.top) / r.height;
        el.style.setProperty('--ry', `${(x - 0.5) * 10}deg`);
        el.style.setProperty('--rx', `${(0.5 - y) * 8}deg`);
        el.style.setProperty('--gx', `${x * 100}%`);
        el.style.setProperty('--gy', `${y * 100}%`);
      });
      el.addEventListener('pointerleave', () => {
        el.style.setProperty('--ry', '0deg');
        el.style.setProperty('--rx', '0deg');
      });
    });
  }

  // Filtering.
  filters.addEventListener('click', (e) => {
    const b = e.target.closest('.chip');
    if (!b) return;
    filters.querySelectorAll('.chip').forEach((c) => c.setAttribute('aria-pressed', String(c === b)));
    chipSlider.update();
    const cat = b.dataset.cat;
    list.querySelectorAll('.proj').forEach((el) => {
      el.hidden = !(cat === 'all' || el.dataset.cat === cat);
    });
    onLayoutChange?.();
  });

  // Each project is labelled with its distance from Earth, from the same mapping as the gauge.
  function labelDistances() {
    const vh = window.innerHeight;
    list.querySelectorAll('.proj:not([hidden])').forEach((el) => {
      const y = el.getBoundingClientRect().top + window.scrollY - vh * 0.5;
      const km = kmAt(y);
      distances.set(el.id.slice(2), km);
      el.querySelector('[data-dist]').textContent = shortKm(km);
    });
  }

  // Sheet.
  function renderSheet(i) {
    const p = projects[i];
    current = i;
    const dist = document.querySelector(`#p-${p.id} [data-dist]`)?.textContent || '';
    sheetBody.innerHTML = `
      <div class="sheet-top">
        <button class="sheet-close" type="button" data-close aria-label="Close"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></button>
        <p class="win-title"><b>${esc(dist)}</b>${esc(p.year)} · ${esc(p.lang)} · ${i + 1} of ${projects.length}</p>
        <div class="sheet-nav">
          <button type="button" data-step="-1" aria-label="Previous project"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
          <button type="button" data-step="1" aria-label="Next project"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
        </div>
      </div>
      <div class="sheet-hero">
        <h2 id="sheet-title">${esc(p.title)}</h2>
        <p class="proj-kind">${esc(p.kind)}</p>
        <p class="lead">${esc(p.summary)}</p>
      </div>
      <div class="sheet-grid">
        <div>
          ${p.sections
            .map(
              (s) => `<section class="sheet-sec"><h3>${esc(s.h)}</h3>${s.p ? `<p>${esc(s.p)}</p>` : ''}${
                s.list ? `<ul>${s.list.map((li) => `<li>${esc(li)}</li>`).join('')}</ul>` : ''
              }</section>`,
            )
            .join('')}
        </div>
        <aside class="sheet-side">
          <div class="side-box"><h4>By the numbers</h4>${p.metrics.map((m) => `<div class="side-metric"><b>${esc(m.v)}</b><span>${esc(m.l)}</span></div>`).join('')}</div>
          <div class="side-box"><h4>Stack</h4><ul class="stack">${p.stack.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>
          <div class="side-box side-links"><h4>Links</h4>${p.links
            .map((l, k) => `<a class="btn ${k === 0 ? 'btn-solid' : 'btn-glass'}" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ${arrow}</a>`)
            .join('')}</div>
        </aside>
      </div>`;
    sheetBody.scrollTop = 0;
    if (sheet.open) history.replaceState(null, '', `#${p.id}`);
  }

  function open(i) {
    if (!sheet.open) {
      sheet.classList.remove('closing');
      sheet.showModal();
    }
    renderSheet(i);
    lenis?.stop();
  }
  // Closing is a quick fade with a slight shrink.
  let closing = null;
  function close() {
    if (!sheet.open || closing) return;
    if (reducedMotion || !sheet.animate) return sheet.close();
    sheet.classList.add('closing');
    closing = sheet.animate(
      [{ transform: 'none', opacity: 1 }, { transform: 'scale(0.965)', opacity: 0 }],
      { duration: 190, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' },
    );
    const anim = closing;
    const done = () => {
      if (closing !== anim) return;
      closing = null;
      sheet.close();
      anim.cancel();
      sheet.classList.remove('closing');
    };
    anim.onfinish = done;
    // Animations pause in background tabs and can lag on slow frames: close on time regardless.
    setTimeout(done, 190 + 260);
  }
  // Escape closes with the same animation.
  sheet.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  sheet.addEventListener('close', () => {
    // In free flight the page stays still under the HUD.
    if (!document.documentElement.classList.contains('exploring')) lenis?.start();
    if (projects.some((p) => location.hash === `#${p.id}`)) history.replaceState(null, '', '#work');
  });
  sheet.addEventListener('click', (e) => {
    if (e.target === sheet) return close();
    const step = e.target.closest('[data-step]');
    if (step) return renderSheet((current + Number(step.dataset.step) + projects.length) % projects.length);
    if (e.target.closest('[data-close]')) return close();
  });
  sheet.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') renderSheet((current + 1) % projects.length);
    if (e.key === 'ArrowLeft') renderSheet((current - 1 + projects.length) % projects.length);
  });
  list.addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (b) open(Number(b.dataset.open));
  });

  // Deep links such as #drones open that sheet.
  function openFromHash() {
    const i = projects.findIndex((p) => location.hash === `#${p.id}`);
    if (i >= 0) open(i);
  }

  /** Distance from Earth (km) at which a project sits on the page (null before the first layout). */
  const distanceOf = (id) => distances.get(id) ?? null;
  function openById(id) {
    const i = projects.findIndex((p) => p.id === id);
    if (i >= 0) open(i);
  }

  return { labelDistances, openFromHash, distanceOf, openById };
}
