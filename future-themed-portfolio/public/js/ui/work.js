// The work section: project cards that switch between a grid and a list, live search, category
// filters with counts, and a side panel with each project's full sheet.
//
// The panel has its own address (#work/<id>), so a project can be linked to, opened from a
// link, and closed with the browser's Back button. Filtering and switching layouts animate
// with the View Transitions API where it exists.

import { $, copyText, esc, lockScroll, pad2, reducedMotion } from './util.js';
import { glyph, toneFor } from './glyph.js';
import { createSlider } from './slider.js';
import { ICONS } from './icons.js';
import { toast } from './toast.js';

const STACK_ON_CARD = 4;

export function initWork({ projects, categories, reveal }) {
  const catLabel = Object.fromEntries(categories.map((c) => [c.id, c.label]));
  const grid = $('projects');
  const chips = $('chips');
  const input = $('q');
  const note = $('result-note');
  const empty = $('empty');
  const seg = $('layout');
  const drawer = $('drawer');
  const dbody = $('drawer-body');

  let cat = 'all';
  let query = '';
  let view = 'grid';
  try {
    if (localStorage.getItem('view') === 'list') view = 'list';
  } catch {}

  // Everything a search can match, per project.
  const haystack = projects.map((p) =>
    [p.title, p.kind, p.summary, p.lang, p.year, p.repo, catLabel[p.cat], ...p.stack, ...p.metrics.map((m) => `${m.v} ${m.l}`), ...p.sections.flatMap((s) => [s.h, s.p || '', ...(s.list || [])])]
      .join(' ')
      .toLowerCase(),
  );

  /* ------------------------------------------------------------------ Cards */
  grid.innerHTML = projects
    .map((p, i) => {
      const m = p.metrics[0];
      const more = p.stack.length - STACK_ON_CARD;
      return `
      <article class="card rv tone-${toneFor(p.cat)}" data-i="${i}" style="--vtn: card-${esc(p.id)}">
        <div class="card-glyph" aria-hidden="true">${glyph(p.id)}</div>
        <div class="card-body">
          <p class="card-meta mono"><span class="card-num">${pad2(i + 1)}</span><span class="card-cat">${esc(catLabel[p.cat] || '')}</span><span class="card-when">${esc(p.year)} · ${esc(p.lang)}</span></p>
          <h3 class="card-title"><a class="card-link" href="#work/${esc(p.id)}">${esc(p.title)}</a></h3>
          <p class="card-kind">${esc(p.kind)}</p>
          <p class="card-sum">${esc(p.summary)}</p>
          ${m ? `<p class="card-metric"><b>${esc(m.v)}</b><span>${esc(m.l)}</span></p>` : ''}
          <ul class="card-stack" aria-label="Built with">${p.stack.slice(0, STACK_ON_CARD).map((s) => `<li>${esc(s)}</li>`).join('')}${more > 0 ? `<li class="more">+${more}</li>` : ''}</ul>
        </div>
        <span class="card-go" aria-hidden="true">${ICONS.arrowRight}</span>
      </article>`;
    })
    .join('');
  const cards = [...grid.querySelectorAll('.card')];

  /* ---------------------------------------------------------------- Filters */
  const used = new Set(projects.map((p) => p.cat));
  chips.innerHTML = categories
    .filter((c) => c.id === 'all' || used.has(c.id))
    .map((c) => `<button type="button" data-cat="${esc(c.id)}" aria-pressed="${c.id === cat}">${esc(c.label)}<span class="count mono">0</span></button>`)
    .join('');
  const chipSlider = createSlider(chips, { items: 'button', current: () => chips.querySelector('[aria-pressed="true"]') });

  seg.innerHTML = ['grid', 'list']
    .map((v) => `<button type="button" data-view="${v}" aria-pressed="${v === view}" title="${v === 'grid' ? 'Grid' : 'List'} layout">${ICONS[v]}<span>${v === 'grid' ? 'Grid' : 'List'}</span></button>`)
    .join('');
  const segSlider = createSlider(seg, { items: 'button', current: () => seg.querySelector('[aria-pressed="true"]') });

  function matches(i) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return words.every((w) => haystack[i].includes(w));
  }

  function apply() {
    const counts = { all: 0 };
    let shown = 0;
    let first = true;
    projects.forEach((p, i) => {
      const hit = matches(i);
      if (hit) {
        counts.all++;
        counts[p.cat] = (counts[p.cat] || 0) + 1;
      }
      const visible = hit && (cat === 'all' || p.cat === cat);
      cards[i].hidden = !visible;
      // The first card leads, wider, when the whole list is on show as a grid.
      cards[i].classList.toggle('lead', visible && first && view === 'grid' && cat === 'all' && !query);
      if (visible) {
        shown++;
        first = false;
      }
    });
    for (const b of chips.querySelectorAll('button')) {
      const n = counts[b.dataset.cat] || 0;
      b.querySelector('.count').textContent = n;
      b.classList.toggle('zero', n === 0);
      b.setAttribute('aria-pressed', String(b.dataset.cat === cat));
    }
    grid.dataset.view = view;
    for (const b of seg.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.view === view));
    const filtered = query || cat !== 'all';
    note.textContent = filtered ? `Showing ${shown} of ${projects.length} projects` : `${projects.length} projects`;
    empty.hidden = shown > 0;
    if (!shown) $('empty-q').textContent = query ? `“${query}”` : 'this filter';
    chipSlider.update();
    segSlider.update();
    reveal.observe(grid);
  }

  // Cards glide to their new places. They take part only while it runs, so the theme wipe
  // still covers the whole page as one picture.
  function animated(change) {
    if (!document.startViewTransition || reducedMotion()) return change();
    grid.classList.add('vt');
    const t = document.startViewTransition(change);
    t.finished.finally(() => grid.classList.remove('vt'));
  }

  chips.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.dataset.cat === cat) return;
    // On narrow screens the chips scroll sideways: bring the chosen one fully into view.
    if (chips.scrollWidth > chips.clientWidth) {
      const left = b.offsetLeft - (chips.clientWidth - b.offsetWidth) / 2;
      chips.scrollTo({ left: Math.max(0, left), behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
    animated(() => {
      cat = b.dataset.cat;
      apply();
    });
  });
  function setView(v) {
    if (v === view) return;
    animated(() => {
      view = v;
      apply();
    });
    try {
      localStorage.setItem('view', v);
    } catch {}
  }
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) setView(b.dataset.view);
  });
  input.addEventListener('input', () => {
    query = input.value.trim();
    apply();
  });
  input.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    if (input.value) {
      input.value = '';
      query = '';
      apply();
    } else input.blur();
  });
  $('empty-reset').addEventListener('click', () => {
    input.value = '';
    query = '';
    cat = 'all';
    apply();
    input.focus();
  });
  document.fonts?.ready.then(() => {
    chipSlider.refresh();
    segSlider.refresh();
  });
  addEventListener('resize', () => {
    chipSlider.refresh();
    segSlider.refresh();
  });

  /* ------------------------------------------------------------------ Sheet */
  let current = -1;
  let pushed = false; // whether opening added a history entry that Back should undo
  let returnTo = null;

  const indexOfHash = (h) => {
    const m = /^#work\/([a-z0-9-]+)$/.exec(h || '');
    return m ? projects.findIndex((p) => p.id === m[1]) : -1;
  };

  function render(i, focusKey) {
    const p = projects[i];
    const next = projects[(i + 1) % projects.length];
    drawer.dataset.tone = toneFor(p.cat);
    dbody.innerHTML = `
      <div class="d-bar">
        <p class="d-count mono"><b>${pad2(i + 1)}</b> / ${pad2(projects.length)}</p>
        <div class="d-actions">
          <button class="icon-btn" type="button" data-step="-1" aria-label="Previous project">${ICONS.chevL}</button>
          <button class="icon-btn" type="button" data-step="1" aria-label="Next project">${ICONS.chevR}</button>
          <button class="icon-btn" type="button" data-close aria-label="Close">${ICONS.close}</button>
        </div>
      </div>
      <div class="d-content">
        <header class="d-hero">
          <div class="d-glyph" aria-hidden="true">${glyph(p.id)}</div>
          <div class="d-head">
            <p class="d-meta mono">${esc(catLabel[p.cat] || '')} · ${esc(p.year)} · ${esc(p.lang)}</p>
            <h2 class="d-title" id="d-title">${esc(p.title)}</h2>
            <p class="d-kind">${esc(p.kind)}</p>
          </div>
        </header>
        <p class="d-sum">${esc(p.summary)}</p>
        ${p.metrics.length ? `<ul class="d-metrics">${p.metrics.map((m) => `<li><b>${esc(m.v)}</b><span>${esc(m.l)}</span></li>`).join('')}</ul>` : ''}
        ${p.sections
          .map(
            (s) => `<section class="d-sec"><h3>${esc(s.h)}</h3>${s.p ? `<p>${esc(s.p)}</p>` : ''}${s.list ? `<ul>${s.list.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}</section>`,
          )
          .join('')}
        <section class="d-sec"><h3>Built with</h3><ul class="d-stack">${p.stack.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></section>
        <div class="d-links">
          ${p.links.map((l, j) => `<a class="btn ${j === 0 ? 'btn-primary' : ''}" href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.label)}${ICONS.arrow}</a>`).join('')}
          <button class="btn btn-ghost" type="button" data-copy-link>${ICONS.link}Copy link</button>
        </div>
        ${projects.length > 1 ? `<button class="d-next" type="button" data-step="1"><span class="mono">Next project</span><b>${esc(next.title)}</b>${ICONS.arrowRight}</button>` : ''}
      </div>`;
    dbody.scrollTop = 0;
    if (focusKey) dbody.querySelector(focusKey)?.focus();
  }

  let hideTimer = 0;

  function open(i, { push = true, focusKey = null } = {}) {
    if (i < 0 || i >= projects.length) return;
    current = i;
    clearTimeout(hideTimer); // reopened while still sliding out: keep it open
    const wasOpen = drawer.open;
    if (!wasOpen) returnTo = document.activeElement;
    render(i, wasOpen ? focusKey : null);
    if (!wasOpen) {
      drawer.showModal();
      lockScroll(true);
      dbody.querySelector('[data-close]').focus();
    }
    requestAnimationFrame(() => drawer.classList.add('show'));
    const h = `#work/${projects[i].id}`;
    if (location.hash !== h) {
      if (push && !wasOpen) {
        history.pushState({ sheet: true }, '', h);
        pushed = true;
      } else history.replaceState(history.state, '', h);
    }
  }

  function hide() {
    if (!drawer.open) return;
    pushed = false;
    drawer.classList.remove('show');
    const done = () => {
      drawer.close();
      lockScroll(false);
      const card = cards[current];
      const back = returnTo && document.contains(returnTo) && returnTo !== document.body ? returnTo : card?.querySelector('.card-link');
      back?.focus({ preventScroll: true });
      returnTo = null;
    };
    if (reducedMotion()) done();
    else hideTimer = setTimeout(done, 340);
  }

  function close() {
    if (pushed) history.back(); // popstate below finishes the close
    else {
      if (indexOfHash(location.hash) >= 0) history.replaceState(history.state, '', '#work');
      hide();
    }
  }

  const step = (d, focusKey) => open((current + d + projects.length) % projects.length, { push: false, focusKey });

  dbody.addEventListener('click', async (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-close')) close();
    else if (b.dataset.step) step(Number(b.dataset.step), b.classList.contains('d-next') ? '[data-close]' : `[data-step="${b.dataset.step}"]:not(.d-next)`);
    else if (b.hasAttribute('data-copy-link')) {
      const ok = await copyText(`${location.origin}${location.pathname}#work/${projects[current].id}`);
      toast(ok ? 'Link to this project copied' : 'Could not copy the link');
    }
  });
  drawer.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  drawer.addEventListener('click', (e) => {
    if (e.target === drawer) close(); // a click on the dimmed page beside the panel
  });
  drawer.addEventListener('keydown', (e) => {
    if (e.target.closest('input, textarea') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowLeft') step(-1, '[data-step="-1"]:not(.d-next)');
    else if (e.key === 'ArrowRight') step(1, '[data-step="1"]:not(.d-next)');
  });

  // Any link to #work/<id> on the page (cards, the hero, the command palette) opens the sheet.
  document.addEventListener('click', (e) => {
    const a = e.target.closest('a[href^="#work/"]');
    if (!a || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const i = indexOfHash(a.getAttribute('href'));
    if (i < 0) return;
    e.preventDefault();
    open(i);
  });
  addEventListener('popstate', () => {
    const i = indexOfHash(location.hash);
    if (i >= 0) open(i, { push: false });
    else hide();
  });

  apply();

  // Opened from a shared link: show the work section behind the sheet.
  const start = indexOfHash(location.hash);
  if (start >= 0) {
    $('work').scrollIntoView({ block: 'start' });
    open(start, { push: false });
  }

  return {
    open: (i) => open(i),
    setView,
    focusSearch() {
      $('work').scrollIntoView({ behavior: reducedMotion() ? 'auto' : 'smooth', block: 'start' });
      input.focus({ preventScroll: true });
    },
  };
}
