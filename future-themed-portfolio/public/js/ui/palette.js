// The command palette (Ctrl+K, or ⌘K on a Mac): one search box over the sections, every
// project, a few actions and the profile links. It follows the ARIA combobox pattern: focus
// stays in the input, the arrow keys move the highlighted option, Enter runs it, Esc closes.

import { esc, lockScroll } from './util.js';
import { ICONS } from './icons.js';

const GROUP_ORDER = ['Jump to', 'Projects', 'Actions', 'Links'];
const WORD_SPLIT = /[\s\-·/,()&]+/;

function subsequence(hay, w) {
  let j = 0;
  for (const ch of hay) if (ch === w[j] && ++j === w.length) return true;
  return false;
}

function score(item, words) {
  const label = item.label.toLowerCase();
  const extra = `${item.hint || ''} ${item.keywords || ''}`.toLowerCase();
  let total = 0;
  for (const w of words) {
    let s = 0;
    if (label.startsWith(w)) s = 100;
    else if (label.split(WORD_SPLIT).some((x) => x.startsWith(w))) s = 70;
    else if (label.includes(w)) s = 50;
    else if (extra.split(WORD_SPLIT).some((x) => x.startsWith(w))) s = 35;
    else if (extra.includes(w)) s = 20;
    else if (w.length > 1 && subsequence(label, w)) s = 8;
    if (!s) return 0;
    total += s;
  }
  return total;
}

export function initPalette({ items }) {
  const dlg = document.getElementById('palette');
  const input = document.getElementById('pal-q');
  const list = document.getElementById('pal-list');
  let results = [];
  let active = 0;
  let returnTo = null;

  function render() {
    const q = input.value.trim().toLowerCase();
    const words = q.split(/\s+/).filter(Boolean);
    results = words.length
      ? items
          .map((it, k) => ({ it, s: score(it, words), k }))
          .filter((x) => x.s > 0)
          .sort((a, b) => b.s - a.s || a.k - b.k)
          .map((x) => x.it)
      : GROUP_ORDER.flatMap((g) => items.filter((it) => it.group === g));
    active = Math.min(active, Math.max(0, results.length - 1));
    let html = '';
    let group = null;
    results.forEach((it, i) => {
      if (!words.length && it.group !== group) {
        group = it.group;
        html += `<li class="pal-group" role="presentation">${esc(group)}</li>`;
      }
      html += `<li class="pal-item" role="option" id="pal-o-${i}" data-i="${i}" aria-selected="false">
        <span class="pal-ic">${ICONS[it.icon] || ICONS.arrowRight}</span>
        <span class="pal-label">${esc(it.label)}${it.hint ? `<small>${esc(it.hint)}</small>` : ''}</span>
        <span class="pal-tag mono">${esc(words.length ? it.group : it.tag || '')}</span>
      </li>`;
    });
    if (!results.length) html = `<li class="pal-empty" role="presentation">Nothing matches “${esc(input.value.trim())}”. Try a project, a language or a section.</li>`;
    list.innerHTML = html;
    highlight(true);
  }

  function highlight(scroll) {
    let el = null;
    for (const li of list.querySelectorAll('.pal-item')) {
      const on = Number(li.dataset.i) === active;
      li.setAttribute('aria-selected', String(on));
      if (on) el = li;
    }
    if (el) {
      input.setAttribute('aria-activedescendant', el.id);
      if (scroll) el.scrollIntoView({ block: 'nearest' });
    } else input.removeAttribute('aria-activedescendant');
  }

  function run(i) {
    const it = results[i];
    if (!it) return;
    close(false);
    it.run();
  }

  function open() {
    if (dlg.open) return;
    returnTo = document.activeElement;
    input.value = '';
    active = 0;
    render();
    dlg.showModal();
    lockScroll(true);
    input.focus();
    requestAnimationFrame(() => dlg.classList.add('show'));
  }

  function close(restore = true) {
    if (!dlg.open) return;
    dlg.classList.remove('show');
    dlg.close();
    lockScroll(false);
    if (restore && returnTo && document.contains(returnTo)) returnTo.focus({ preventScroll: true });
    returnTo = null;
  }

  input.addEventListener('input', () => {
    active = 0;
    render();
  });
  input.addEventListener('keydown', (e) => {
    const n = results.length;
    if (e.key === 'ArrowDown' && n) {
      e.preventDefault();
      active = (active + 1) % n;
      highlight(true);
    } else if (e.key === 'ArrowUp' && n) {
      e.preventDefault();
      active = (active - 1 + n) % n;
      highlight(true);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      run(active);
    }
  });
  list.addEventListener('pointermove', (e) => {
    const li = e.target.closest('.pal-item');
    if (li && Number(li.dataset.i) !== active) {
      active = Number(li.dataset.i);
      highlight(false);
    }
  });
  list.addEventListener('click', (e) => {
    const li = e.target.closest('.pal-item');
    if (li) run(Number(li.dataset.i));
  });
  dlg.addEventListener('cancel', (e) => {
    e.preventDefault();
    close();
  });
  dlg.addEventListener('click', (e) => {
    if (e.target === dlg) close();
  });

  return { open, close, toggle: () => (dlg.open ? close() : open()), isOpen: () => dlg.open };
}
