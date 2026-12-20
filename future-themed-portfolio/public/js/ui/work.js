// The projects view: the projects on a curved carousel, live search, category filters with
// counts, and a side panel with each project's full sheet. Each card shows the project's live
// demo, the same one the car and space sites show; only the cards in sight run theirs, and
// only while this view is open.
//
// The panel has its own address (#work/<id>), so a project can be linked to, opened from a
// link, and closed with the browser's Back button.

import { $, copyText, esc, hash, lockScroll, pad2, reducedMotion } from './util.js';
import { mountVisual } from './visuals.js';
import { createCarousel } from './carousel.js';
import { createSlider } from './slider.js';
import { ICONS } from './icons.js';
import { toast } from './toast.js';

const TONES = ['cyan', 'violet', 'magenta', 'lime', 'amber'];
const BY_CATEGORY = { systems: 'cyan', fullstack: 'violet', algo: 'lime', games: 'magenta' };
/** A category's accent in the sheet: fixed for the known ones, stable for any new one. */
const toneFor = (cat) => BY_CATEGORY[cat] || TONES[hash(cat) % TONES.length];

export function initWork({ projects, categories }) {
  const catLabel = Object.fromEntries(categories.map((c) => [c.id, c.label]));
  // "Systems and finance" shows on a card as "Systems".
  const catShort = (id) => (catLabel[id] || '').split(/\s+and\s+/)[0];
  const track = $('cv-track');
  const chips = $('chips');
  const input = $('q');
  const note = $('result-note');
  const empty = $('empty');
  const showcase = $('showcase');
  const caption = $('cv-caption');
  const drawer = $('drawer');
  const dbody = $('drawer-body');

  let cat = 'all';
  let query = '';

  // Everything a search can match, per project.
  const haystack = projects.map((p) =>
    [p.title, p.kind, p.summary, p.lang, p.year, p.repo, catLabel[p.cat], ...p.stack, ...p.metrics.map((m) => `${m.v} ${m.l}`), ...p.sections.flatMap((s) => [s.h, s.p || '', ...(s.list || [])])]
      .join(' ')
      .toLowerCase(),
  );

  /* ------------------------------------------------------------------ Cards */
  track.innerHTML = projects
    .map(
      (p, i) => `
      <article class="pc" data-i="${i}">
        <a class="pc-link" href="#work/${esc(p.id)}" draggable="false">
          <div class="pc-vis vis" inert></div>
          <span class="pc-foot">
            <h3 class="pc-title">${esc(p.title)}</h3>
            <span class="pc-tags"><span>${esc(catShort(p.cat))}</span><span>${esc(p.lang)}</span></span>
          </span>
        </a>
      </article>`,
    )
    .join('');
  const cards = [...track.querySelectorAll('.pc')];

  // A card whose name does not fit beside both tags drops the second one, so the name reads in
  // full. Measured, not guessed, because the cards change width with the screen.
  function fitFeet() {
    const live = cards.filter((c) => !c.hidden);
    for (const c of live) c.classList.remove('tag-1');
    const long = live.filter((c) => {
      const t = c.querySelector('.pc-title');
      return t.scrollWidth > t.clientWidth + 1;
    });
    for (const c of long) c.classList.add('tag-1');
  }
  let fitQueued = 0;
  new ResizeObserver(() => {
    cancelAnimationFrame(fitQueued);
    fitQueued = requestAnimationFrame(fitFeet);
  }).observe(track);
  document.fonts?.ready.then(fitFeet);

  /* ------------------------------------------------------------ Live demos */
  // A card's demo is built the first time the card comes into sight, then started and stopped
  // as it turns in and out of view, as the view opens and closes, and as the tab hides.
  const demos = new Map();
  let inSight = [];
  let active = false;
  const demoOf = (card) => {
    if (!demos.has(card)) {
      const p = projects[Number(card.dataset.i)];
      demos.set(card, mountVisual(p.visual, card.querySelector('.pc-vis'), { reducedMotion: reducedMotion(), project: p }));
    }
    return demos.get(card);
  };
  function runDemos() {
    const on = active && !document.hidden && !drawer.open;
    const want = new Set(on ? inSight : []);
    for (const [card, d] of demos) if (!want.has(card)) d.stop();
    for (const card of want) demoOf(card).start();
  }
  document.addEventListener('visibilitychange', runDemos);

  const carousel = createCarousel({
    root: $('carousel'),
    track,
    prev: $('cv-prev'),
    next: $('cv-next'),
    dots: $('cv-dots'),
    label: (el, i, n) => `Project ${i + 1} of ${n}: ${projects[Number(el.dataset.i)].title}`,
    onVisible(list) {
      inSight = list;
      runDemos();
    },
  });
  carousel.onChange((el, i) => {
    const p = projects[Number(el.dataset.i)];
    caption.innerHTML = `<b>${esc(p.title)}</b><span>${esc(p.kind)}</span><span class="mono">${esc(p.year)} · ${esc(p.lang)}</span>`;
    for (const c of cards) c.querySelector('.pc-link').setAttribute('aria-label', `${projects[Number(c.dataset.i)].title}${c === el ? ', open the project' : ', bring to the middle'}`);
  });

  /* ---------------------------------------------------------------- Filters */
  const used = new Set(projects.map((p) => p.cat));
  chips.innerHTML = categories
    .filter((c) => c.id === 'all' || used.has(c.id))
    // The short name ("Systems" for "Systems and finance") keeps the row to one line.
    .map((c) => `<button type="button" data-cat="${esc(c.id)}" aria-pressed="${c.id === cat}" title="${esc(c.label)}">${esc(c.label.split(/\s+and\s+/)[0])}<span class="count mono">0</span></button>`)
    .join('');
  const chipSlider = createSlider(chips, { items: 'button', current: () => chips.querySelector('[aria-pressed="true"]') });

  function matches(i) {
    const words = query.toLowerCase().split(/\s+/).filter(Boolean);
    return words.every((w) => haystack[i].includes(w));
  }

  function apply() {
    const counts = { all: 0 };
    const shown = [];
    projects.forEach((p, i) => {
      if (!matches(i)) return;
      counts.all++;
      counts[p.cat] = (counts[p.cat] || 0) + 1;
      if (cat === 'all' || p.cat === cat) shown.push(cards[i]);
    });
    for (const b of chips.querySelectorAll('button')) {
      const n = counts[b.dataset.cat] || 0;
      b.querySelector('.count').textContent = n;
      b.classList.toggle('zero', n === 0);
      b.setAttribute('aria-pressed', String(b.dataset.cat === cat));
    }
    const filtered = query || cat !== 'all';
    note.textContent = filtered ? `Showing ${shown.length} of ${projects.length} projects` : `${projects.length} projects`;
    empty.hidden = shown.length > 0;
    showcase.hidden = shown.length === 0;
    if (!shown.length) $('empty-q').textContent = query ? `“${query}”` : 'this filter';
    else {
      carousel.set(shown);
      fitFeet();
    }
    chipSlider.update();
  }

  chips.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || b.dataset.cat === cat) return;
    // On narrow screens the chips scroll sideways: bring the chosen one fully into view.
    if (chips.scrollWidth > chips.clientWidth) {
      const left = b.offsetLeft - (chips.clientWidth - b.offsetWidth) / 2;
      chips.scrollTo({ left: Math.max(0, left), behavior: reducedMotion() ? 'auto' : 'smooth' });
    }
    cat = b.dataset.cat;
    apply();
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
  document.fonts?.ready.then(() => chipSlider.refresh());
  addEventListener('resize', () => chipSlider.refresh());

  /* ------------------------------------------------------------------ Sheet */
  let current = -1;
  let sheetDemo = null;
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
        <div class="d-vis vis"></div>
        <header class="d-head">
          <p class="d-meta mono">${esc(catLabel[p.cat] || '')} · ${esc(p.year)} · ${esc(p.lang)}</p>
          <h2 class="d-title" id="d-title">${esc(p.title)}</h2>
          <p class="d-kind">${esc(p.kind)}</p>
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
    sheetDemo?.stop();
    sheetDemo = mountVisual(p.visual, dbody.querySelector('.d-vis'), { reducedMotion: reducedMotion(), project: p });
    sheetDemo.start();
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
      runDemos(); // the cards behind the sheet rest while it is open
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
    sheetDemo?.stop();
    const done = () => {
      drawer.close();
      lockScroll(false);
      runDemos();
      // The carousel turns to the project last shown, so closing lands where the reader was.
      if (!cards[current].hidden) carousel.show(slotOf(current));
      const back = returnTo && document.contains(returnTo) && returnTo !== document.body ? returnTo : cards[current]?.querySelector('.pc-link');
      back?.focus({ preventScroll: true });
      returnTo = null;
    };
    if (reducedMotion()) done();
    else hideTimer = setTimeout(done, 340);
  }
  const slotOf = (i) => [...track.querySelectorAll('.pc:not([hidden])')].indexOf(cards[i]);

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

  // Any link to #work/<id> on the page (cards, the cover, the command palette) opens the sheet.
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

  // Opened from a shared link (the navbar shows the projects behind it).
  const start = indexOfHash(location.hash);
  if (start >= 0) open(start, { push: false });

  return {
    open: (i) => open(i),
    /** The view is showing, or not: the demos run only while it is. */
    setActive(on) {
      active = on;
      runDemos();
    },
    focusSearch() {
      input.focus({ preventScroll: true });
    },
  };
}
