// Builds the app from the shared content and wires up the interface. No framework and no
// libraries: plain modules and the platform's <dialog>. The page is one screen that never
// scrolls; the navbar swaps the view inside the app window (see ui/nav.js).

import { profile, stats, cfHistory, cfOtherHistory, lcHistory } from './data/profile.js';
import { projects, categories } from './data/projects.js';
import { activity, activitySource } from './data/activity.js';
import { $, copyText, countWord, esc, isMac, isTyping, lockScroll, reducedMotion } from './ui/util.js';
import { ICONS } from './ui/icons.js';
import { toast } from './ui/toast.js';
import { initTheme } from './ui/theme.js';
import { initNav, VIEWS } from './ui/nav.js';
import { initWork } from './ui/work.js';
import { initTelemetry } from './ui/telemetry.js';
import { initActivity } from './ui/activity.js';
import { initPalette } from './ui/palette.js';
import { initSculpture } from './ui/sculpture.js';

const catLabel = Object.fromEntries(categories.map((c) => [c.id, c.label]));
const linkFor = (id) => profile.links.find((l) => l.id === id);

/* ------------------------------------------------------------ Shared bits */
for (const el of document.querySelectorAll('[data-mod]')) el.textContent = isMac ? '⌘' : 'Ctrl';
for (const a of document.querySelectorAll('[data-resume]')) a.href = profile.resume;
for (const el of document.querySelectorAll('[data-icon]')) el.insertAdjacentHTML('afterbegin', ICONS[el.dataset.icon] || '');
for (const el of document.querySelectorAll('[data-project-count]')) el.textContent = countWord(projects.length);

async function copyEmail() {
  const ok = await copyText(profile.email);
  toast(ok ? `Copied ${profile.email}` : `Could not copy. The address is ${profile.email}`);
}
document.addEventListener('click', (e) => {
  if (e.target.closest('[data-copy-email]')) copyEmail();
});

/* -------------------------------------------------------------------- Home */
initSculpture($('sculpture'));
$('app-name').textContent = `${profile.first} ${profile.last}`;
$('badge-role').textContent = profile.role;
$('badge-school').textContent = profile.school;
$('hero-intro').textContent = profile.intro;

// The glass chip on the home view names one project after another, with its one-line
// description; it opens the one it shows.
const chip = $('orb-chip');
let chipAt = 0;
let chipHeld = false;
const showChip = () => {
  const p = projects[chipAt % projects.length];
  chip.href = `#work/${p.id}`;
  $('orb-text').textContent = p.title;
  $('orb-kind').textContent = p.kind;
  $('orb-tag').textContent = p.lang;
  chip.setAttribute('aria-label', `Open ${p.title}`);
};
showChip();
for (const ev of ['pointerenter', 'focusin']) chip.addEventListener(ev, () => (chipHeld = true));
for (const ev of ['pointerleave', 'focusout']) chip.addEventListener(ev, () => (chipHeld = false));
setInterval(() => {
  if (chipHeld || reducedMotion() || document.hidden || chip.offsetParent === null) return;
  chip.classList.add('swap');
  setTimeout(() => {
    chipAt++;
    showChip();
    chip.classList.remove('swap');
  }, 260);
}, 3200);

/* ----------------------------------------------------------------- Profile */
$('bio').innerHTML = profile.bio.map((p) => `<p>${esc(p)}</p>`).join('');
$('facts').innerHTML = profile.facts.map((f) => `<div><dt class="mono">${esc(f.k)}</dt><dd>${esc(f.v)}</dd></div>`).join('');
const group = (title, list) => `<div class="skill-group"><p class="label mono">${esc(title)}</p><ul class="skill-list">${list.map((s) => `<li>${esc(s)}</li>`).join('')}</ul></div>`;
$('skills').innerHTML = group('Languages and frameworks', profile.stackA) + group('Data, infrastructure and tools', profile.stackB);

/* -------------------------------------------------------------- Work, data */
const work = initWork({ projects, categories });
initTelemetry({ stats, cfHistory, cfOtherHistory, lcHistory, lcHandle: linkFor('leetcode')?.handle });
initActivity({ copy: activity, source: activitySource });

/* ----------------------------------------------------------------- Contact */
$('mail-addr').textContent = profile.email;
$('mail-addr').href = `mailto:${profile.email}`;
$('links').innerHTML = profile.links
  .map(
    (l) => `<li><a class="link-card" href="${esc(l.url)}" target="_blank" rel="noopener">
      <span class="link-ic">${ICONS[l.id] || ICONS.arrow}</span>
      <span class="link-txt"><b>${esc(l.label)}</b><small class="mono">${esc(l.handle)}</small></span>
      <span class="link-go">${ICONS.arrow}</span>
    </a></li>`,
  )
  .join('');
$('year').textContent = new Date().getFullYear();

/* ---------------------------------------------- Theme, views, palette */
const theme = initTheme({ buttons: [...document.querySelectorAll('[data-theme-toggle]')] });
const keys = $('keys');
const openKeys = () => {
  keys.showModal();
  lockScroll(true);
};
keys.addEventListener('close', () => lockScroll(false));
keys.addEventListener('click', (e) => {
  if (e.target === keys || e.target.closest('[data-close]')) keys.close();
});

let palette = null;
const nav = initNav({
  onSearch: () => palette?.open(),
  onShow: (view) => work.setActive(view === 'work'),
});
const searchProjects = () => {
  nav.go('work');
  work.focusSearch();
};

const SECTIONS = [
  { id: 'home', label: 'Home', keywords: 'top start cover' },
  { id: 'profile', label: 'Profile', keywords: 'about bio skills education' },
  { id: 'work', label: 'Projects', keywords: 'work portfolio builds' },
  { id: 'telemetry', label: 'Telemetry', keywords: 'stats competitive programming rating leetcode codeforces codechef' },
  { id: 'activity', label: 'Activity', keywords: 'active days coding streak heatmap calendar github contributions submissions codeforces leetcode codechef' },
  { id: 'contact', label: 'Contact', keywords: 'email reach hire links' },
];
palette = initPalette({
  items: [
    ...SECTIONS.map((s) => ({ group: 'Go to', label: s.label, keywords: s.keywords, icon: 'hash', run: () => nav.go(s.id, { focus: true }) })),
    ...projects.map((p, i) => ({
      group: 'Projects',
      label: p.title,
      hint: p.kind,
      tag: p.lang,
      icon: 'spark',
      keywords: [p.lang, p.year, catLabel[p.cat], p.repo, ...p.stack].join(' '),
      run: () => work.open(i),
    })),
    { group: 'Actions', label: 'Copy email address', hint: profile.email, icon: 'copy', keywords: 'contact mail', run: copyEmail },
    { group: 'Actions', label: 'Open résumé', icon: 'resume', keywords: 'resume cv', run: () => window.open(profile.resume, '_blank', 'noopener') },
    { group: 'Actions', label: 'Switch day or night theme', icon: 'theme', keywords: 'light dark mode colour color', run: () => theme.toggle() },
    { group: 'Actions', label: 'Search the projects', icon: 'search', keywords: 'find filter', run: searchProjects },
    { group: 'Actions', label: 'Keyboard shortcuts', icon: 'keyboard', keywords: 'help keys', run: openKeys },
    ...profile.links.map((l) => ({ group: 'Links', label: l.label, hint: l.handle, icon: l.id, keywords: 'profile open', run: () => window.open(l.url, '_blank', 'noopener') })),
  ],
});
for (const b of document.querySelectorAll('[data-open-palette]')) b.addEventListener('click', () => palette.open());

/* --------------------------------------------------------------- Shortcuts */
document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
    const other = [...document.querySelectorAll('dialog[open]')].some((d) => d.id !== 'palette');
    if (other) return;
    e.preventDefault();
    palette.toggle();
    return;
  }
  if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || isTyping(e) || document.querySelector('dialog[open]')) return;
  if (e.key === '/') {
    e.preventDefault();
    searchProjects();
  } else if (e.key === '?') {
    e.preventDefault();
    openKeys();
  } else if (e.key === 't' || e.key === 'T') {
    theme.toggle();
  } else if (/^[1-9]$/.test(e.key) && VIEWS[Number(e.key) - 1]) {
    nav.go(VIEWS[Number(e.key) - 1]);
  }
});
