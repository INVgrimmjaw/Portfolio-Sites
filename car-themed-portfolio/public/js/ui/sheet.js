// The full story of one project, in a panel that slides in from the right. Esc, the close
// button or a click outside closes it; the arrow buttons and arrow keys step through the
// projects on the current filter.

import { mountVisual } from './visuals.js';
import { ICONS } from './icons.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const pad2 = (n) => String(n).padStart(2, '0');

export function initSheet({ projects, categories, lenis, visibleIds, reducedMotion }) {
  const dlg = document.getElementById('sheet');
  const body = document.getElementById('sheet-body');
  const num = document.getElementById('sheet-num');
  const catName = Object.fromEntries(categories.map((c) => [c.id, c.label]));
  let idx = 0, vis = null, closing = false, opener = null;

  function render(i) {
    idx = i;
    const p = projects[i];
    vis?.stop();
    num.textContent = `${pad2(i + 1)} / ${pad2(projects.length)}`;
    body.innerHTML = `
      <p class="sheet-meta">${esc(catName[p.cat] || '')} · ${esc(p.year)} · ${esc(p.lang)}</p>
      <h2 id="sheet-title">${esc(p.title)}</h2>
      <p class="sheet-kind">${esc(p.kind)}</p>
      <p class="sheet-sum">${esc(p.summary)}</p>
      <div class="sheet-vis"></div>
      <ul class="sheet-metrics">${p.metrics.map((m) => `<li><b>${esc(m.v)}</b><span>${esc(m.l)}</span></li>`).join('')}</ul>
      ${p.sections
        .map((s) => `<section class="sheet-sec"><h3>${esc(s.h)}</h3>${s.p ? `<p>${esc(s.p)}</p>` : ''}${s.list ? `<ul>${s.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</section>`)
        .join('')}
      <section class="sheet-sec"><h3>Built with</h3><div class="sheet-stack">${p.stack.map((s) => `<span>${esc(s)}</span>`).join('')}</div></section>
      <div class="sheet-links">${p.links.map((l) => `<a class="btn btn-red" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)} ${ICONS.arrow}</a>`).join('')}</div>`;
    vis = mountVisual(p.visual, body.querySelector('.sheet-vis'), { reducedMotion, project: p });
    vis.start();
    body.scrollTop = 0;
  }

  function open(i) {
    opener = document.activeElement;
    render(i);
    if (!dlg.open) {
      dlg.classList.remove('closing');
      dlg.showModal();
      lenis.stop();
    }
  }

  function close() {
    if (!dlg.open || closing) return;
    closing = true;
    dlg.classList.add('closing');
    const finish = () => {
      if (!closing) return;
      closing = false;
      dlg.classList.remove('closing');
      dlg.close();
    };
    dlg.querySelector('.sheet-panel').addEventListener('animationend', finish, { once: true });
    setTimeout(finish, reducedMotion ? 0 : 400);
  }

  function step(d) {
    const ids = visibleIds();
    const at = ids.indexOf(idx);
    const next = ids[(at + d + ids.length) % ids.length];
    if (next !== undefined) render(next);
  }

  dlg.addEventListener('close', () => {
    vis?.stop();
    vis = null;
    lenis.start();
    opener?.focus?.({ preventScroll: true });
  });
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) return close();
    if (e.target.closest('[data-close]')) return close();
    const s = e.target.closest('[data-step]');
    if (s) step(+s.dataset.step);
  });
  dlg.addEventListener('keydown', (e) => {
    if (e.target.closest('textarea, input')) return;
    if (e.key === 'ArrowRight') step(1);
    if (e.key === 'ArrowLeft') step(-1);
  });

  return { open, close };
}
