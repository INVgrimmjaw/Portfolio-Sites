// Builds the page from the shared content and wires up the interface. No framework and no
// libraries: plain modules, the platform's <dialog>, View Transitions and IntersectionObserver.

import { profile, stats, cfHistory, cfOtherHistory, lcHistory } from './data/profile.js';
import { projects, categories } from './data/projects.js';
import { $, copyText, countWord, esc, fmt, goTo, isMac, isTyping, lockScroll, reducedMotion } from './ui/util.js';
import { ICONS } from './ui/icons.js';
import { toast } from './ui/toast.js';
import { initTheme } from './ui/theme.js';
import { initReveal } from './ui/motion.js';
import { initNav } from './ui/nav.js';
import { initWork } from './ui/work.js';
import { initTelemetry } from './ui/telemetry.js';
import { initPalette } from './ui/palette.js';
import { initSculpture } from './ui/sculpture.js';

const reveal = initReveal();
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

/* ------------------------------------------------------------------- Cover */
initSculpture($('sculpture'));
$('app-name').textContent = `${profile.first} ${profile.last}`;
$('badge-role').textContent = profile.role;
$('badge-school').textContent = profile.school;
$('hero-intro').textContent = profile.intro;
const openTo = profile.facts.find((f) => /open to/i.test(f.k));
if (openTo) $('hero-open').textContent = `Open to ${openTo.v.charAt(0).toLowerCase()}${openTo.v.slice(1)}`;

// The status bar along the window's foot.
const cf = stats.codeforces;
$('status-stats').innerHTML = [
  `<b>${fmt(stats.totalSolved)}</b> solved`,
  `Codeforces <b>${esc(cf.rank)} ${cf.rating}</b>`,
  `LeetCode <b>${stats.leetcode.rating}</b>`,
  `<b>${projects.length}</b> projects`,
]
  .map((x) => `<span>${x}</span>`)
  .join('');

// The tools strip, set like a row of client logos, each in its own type style.
const LOGOS = ['C++20', 'TypeScript', 'Python', 'React', 'FastAPI', 'PostgreSQL', 'Kafka', 'Docker', 'Kubernetes', 'Unity'];
const stack = new Set([...profile.stackA, ...profile.stackB]);
$('app-logos').innerHTML = LOGOS.filter((l) => stack.has(l))
  .map((l, i) => `<li class="lg-${i % 5}">${esc(l)}</li>`)
  .join('');

// The glass chip on the orb names one project after another; it links to the one it shows.
const chip = $('orb-chip');
let chipAt = 0;
let chipHeld = false;
const showChip = () => {
  const p = projects[chipAt % projects.length];
  chip.href = `#work/${p.id}`;
  $('orb-text').textContent = p.title;
  $('orb-tag').textContent = p.lang;
  chip.setAttribute('aria-label', `Open ${p.title}`);
};
showChip();
for (const ev of ['pointerenter', 'focusin']) chip.addEventListener(ev, () => (chipHeld = true));
for (const ev of ['pointerleave', 'focusout']) chip.addEventListener(ev, () => (chipHeld = false));
setInterval(() => {
  if (chipHeld || reducedMotion() || document.hidden) return;
  chip.classList.add('swap');
  setTimeout(() => {
    chipAt++;
    showChip();
    chip.classList.remove('swap');
  }, 260);
}, 3200);

// Ashwini's local time, so a visitor knows when a reply is likely.
const clock = $('clock');
const clockFmt = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
const tick = () => (clock.textContent = `${clockFmt.format(new Date())} IST`);
tick();
setInterval(tick, 1000);

/* ----------------------------------------------------------------- Profile */
$('bio').innerHTML = profile.bio.map((p) => `<p>${esc(p)}</p>`).join('');
$('facts').innerHTML = profile.facts.map((f) => `<div><dt class="mono">${esc(f.k)}</dt><dd>${esc(f.v)}</dd></div>`).join('');
function marquee(id, list) {
  const items = list.map((s) => `<li>${esc(s)}</li>`).join('');
  $(id).innerHTML = `<div class="m-inner"><ul class="m-group">${items}</ul><ul class="m-group" aria-hidden="true">${items}</ul></div>`;
}
marquee('skills-a', profile.stackA);
marquee('skills-b', profile.stackB);

/* -------------------------------------------------------------- Work, data */
const work = initWork({ projects, categories });
initTelemetry({ stats, cfHistory, cfOtherHistory, lcHistory, lcHandle: linkFor('leetcode')?.handle });

/* ----------------------------------------------------------------- Contact */
$('mail-addr').textContent = profile.email;
$('mail-addr').href = `mailto:${profile.email}`;
$('mail-write').href = `mailto:${profile.email}`;
$('links').innerHTML = profile.links
  .map(
    (l) => `<li><a class="link-card rv" href="${esc(l.url)}" target="_blank" rel="noopener">
      <span class="link-ic">${ICONS[l.id] || ICONS.arrow}</span>
      <span class="link-txt"><b>${esc(l.label)}</b><small class="mono">${esc(l.handle)}</small></span>
      <span class="link-go">${ICONS.arrow}</span>
    </a></li>`,
  )
  .join('');
$('year').textContent = new Date().getFullYear();

/* --------------------------------------------------- Theme, palette, nav */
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

const SECTIONS = [
  { id: 'top', label: 'Home', keywords: 'top start hero' },
  { id: 'profile', label: 'Profile', keywords: 'about bio skills education' },
  { id: 'work', label: 'Work', keywords: 'projects portfolio builds' },
  { id: 'telemetry', label: 'Telemetry', keywords: 'stats competitive programming rating leetcode codeforces codechef' },
  { id: 'contact', label: 'Contact', keywords: 'email reach hire links' },
];
const palette = initPalette({
  items: [
    ...SECTIONS.map((s) => ({ group: 'Jump to', label: s.label, keywords: s.keywords, icon: 'hash', run: () => goTo(s.id) })),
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
    { group: 'Actions', label: 'Search the projects', icon: 'search', keywords: 'find filter', run: () => work.focusSearch() },
    { group: 'Actions', label: 'Keyboard shortcuts', icon: 'keyboard', keywords: 'help keys', run: openKeys },
    ...profile.links.map((l) => ({ group: 'Links', label: l.label, hint: l.handle, icon: l.id, keywords: 'profile open', run: () => window.open(l.url, '_blank', 'noopener') })),
  ],
});
for (const b of document.querySelectorAll('[data-open-palette]')) b.addEventListener('click', () => palette.open());
initNav({ onSearch: () => palette.open() });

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
    work.focusSearch();
  } else if (e.key === '?') {
    e.preventDefault();
    openKeys();
  } else if (e.key === 't' || e.key === 'T') {
    theme.toggle();
  }
});

reveal.observe();
