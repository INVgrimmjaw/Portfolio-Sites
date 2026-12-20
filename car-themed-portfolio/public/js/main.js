// Ashwini Anand · sports-car portfolio. Builds the page from the data files, runs smooth
// scrolling, and feeds the scroll to the 3D garage, the side panel's dashboard and the
// horizontal projects track.

import Lenis from 'lenis';
import { profile, stats, cfHistory, cfOtherHistory, lcHistory } from './data/profile.js';
import { projects, categories } from './data/projects.js';
import { ICONS } from './ui/icons.js';
import { createLoader } from './ui/loader.js';
import { initSidebar } from './ui/sidebar.js';
import { initTrack } from './ui/track.js';
import { initSheet } from './ui/sheet.js';
import { initTelemetry } from './ui/telemetry.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const $ = (id) => document.getElementById(id);
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const params = new URLSearchParams(location.search);

const loader = createLoader();

/* ---------------------------------------------------------------- Content */
// Every project count in the page copy follows the length of the project list.
const COUNT_WORDS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
document.querySelectorAll('[data-project-count]').forEach((el) => {
  el.textContent = COUNT_WORDS[projects.length] || String(projects.length);
});
$('hero-intro').textContent = profile.intro;
$('hero-resume').href = profile.resume;
$('hero-specs').innerHTML = [
  [stats.totalSolved.toLocaleString('en-US'), 'problems solved'],
  [String(stats.codeforces.rating), `Codeforces, ${stats.codeforces.rank}`],
  [String(projects.length), 'projects in the garage'],
]
  .map(([b, s]) => `<li><b>${esc(b)}</b><span>${esc(s)}</span></li>`)
  .join('');
$('about-bio').innerHTML = profile.bio.map((p) => `<p class="rv">${esc(p)}</p>`).join('');
$('about-facts').innerHTML = profile.facts.map((f) => `<div><dt>${esc(f.k)}</dt><dd>${esc(f.v)}</dd></div>`).join('');
const tread = (list) => [...list, ...list].map((s) => `<span>${esc(s)}</span>`).join('');
$('stack-a').innerHTML = tread(profile.stackA);
$('stack-b').innerHTML = tread(profile.stackB);
$('mail-link').href = `mailto:${profile.email}`;
$('mail-text').textContent = profile.email;
$('contact-links').innerHTML =
  profile.links
    .map((l) => `<a class="clink" href="${esc(l.url)}" target="_blank" rel="noopener"><i>${ICONS[l.id] || ICONS.arrow}</i><span><b>${esc(l.label)}</b><span>${esc(l.handle)}</span></span></a>`)
    .join('') +
  `<a class="clink" href="${esc(profile.resume)}" target="_blank" rel="noopener"><i>${ICONS.resume}</i><span><b>Résumé</b><span>PDF on Google Drive</span></span></a>`;

const toastEl = $('toast');
let toastTimer = 0;
function toast(msg) {
  toastEl.textContent = msg;
  toastEl.classList.add('on');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('on'), 2200);
}
$('copy-mail').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(profile.email);
    toast('Email address copied');
  } catch {
    toast(profile.email);
  }
});

/* ---------------------------------------------------------------- Smooth scroll */
const lenis = new Lenis({
  lerp: reducedMotion ? 1 : 0.1,
  smoothWheel: !reducedMotion,
  // A sideways trackpad swipe scrolls the page too, so it slides the projects track.
  gestureOrientation: 'both',
  anchors: true,
});

/* ---------------------------------------------------------------- Sections */
const SECS = ['home', 'about', 'projects', 'stats', 'contact'];
const secEls = Object.fromEntries(SECS.map((id) => [id, $(id)]));

const track = initTrack({
  projects,
  categories,
  lenis,
  reducedMotion,
  onOpen: (i) => sheet.open(i),
});
const sheet = initSheet({
  projects,
  categories,
  lenis,
  reducedMotion,
  visibleIds: () => [...document.querySelectorAll('.pcard[data-i]:not([hidden])')].map((c) => +c.dataset.i),
});
initTelemetry({ stats, cfHistory, cfOtherHistory, lcHistory, reducedMotion });

function goTo(id) {
  const y = id === 'home' ? 0 : id === 'projects' ? track.top : secEls[id].getBoundingClientRect().top + window.scrollY;
  lenis.scrollTo(y, { duration: 1.4 });
}
const sidebar = initSidebar({ profile, goTo });

// Anchors that map the scroll position to the camera's story position s (see garage.js).
let anchors = [0, 1, 2, 3, 4, 5];
function measure() {
  track.layout();
  const top = (el) => el.getBoundingClientRect().top + window.scrollY;
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  anchors = [
    0,
    top(secEls.about),
    track.top,
    track.top + track.len,
    top(secEls.stats),
    Math.min(max, top(secEls.contact)),
  ];
  for (let i = 1; i < anchors.length; i++) anchors[i] = Math.max(anchors[i], anchors[i - 1] + 1);
}
function storyAt(y) {
  if (y <= anchors[0]) return 0;
  for (let i = 0; i < anchors.length - 1; i++) {
    if (y < anchors[i + 1]) return i + (y - anchors[i]) / (anchors[i + 1] - anchors[i]);
  }
  return anchors.length - 1;
}
function sectionAt(y) {
  const probe = y + window.innerHeight * 0.45;
  let sec = 'home';
  for (const id of SECS) {
    const top = id === 'projects' ? track.top : secEls[id].getBoundingClientRect().top + window.scrollY;
    if (probe >= top) sec = id;
  }
  return sec;
}

/* ---------------------------------------------------------------- Configurator */
let garage = null;
const swatchBox = $('swatches');
const paintName = $('paint-name');
let PAINTS = [];
function buildSwatches(list) {
  PAINTS = list;
  swatchBox.innerHTML = list
    .map((p, i) => `<button class="swatch" type="button" role="radio" aria-checked="${i === 0}" tabindex="${i === 0 ? 0 : -1}" data-paint="${p.id}" style="--c:${p.swatch}" aria-label="${esc(p.name)}" title="${esc(p.name)}"></button>`)
    .join('');
}
function choosePaint(id, focus = false) {
  const p = PAINTS.find((x) => x.id === id);
  if (!p) return;
  garage?.setPaint(id);
  paintName.textContent = p.name;
  swatchBox.querySelectorAll('.swatch').forEach((b) => {
    const on = b.dataset.paint === id;
    b.setAttribute('aria-checked', String(on));
    b.tabIndex = on ? 0 : -1;
    if (on && focus) b.focus();
  });
}
swatchBox.addEventListener('click', (e) => {
  const b = e.target.closest('.swatch');
  if (b) choosePaint(b.dataset.paint);
});
swatchBox.addEventListener('keydown', (e) => {
  const i = PAINTS.findIndex((p) => p.id === swatchBox.querySelector('[aria-checked="true"]')?.dataset.paint);
  const d = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
  if (!d) return;
  e.preventDefault();
  choosePaint(PAINTS[(i + d + PAINTS.length) % PAINTS.length].id, true);
});
const toggle = (id, fn) => {
  const b = $(id);
  b.addEventListener('click', () => {
    const on = b.getAttribute('aria-pressed') !== 'true';
    b.setAttribute('aria-pressed', String(on));
    fn(on);
  });
};
toggle('btn-lights', (on) => garage?.setLights(on));
toggle('btn-doors', (on) => garage?.setDoors(on));
toggle('btn-spin', (on) => garage?.setSpin(on));
if (reducedMotion) $('btn-spin').setAttribute('aria-pressed', 'false');

/* ---------------------------------------------------------------- Reveal */
const rio = new IntersectionObserver((entries) => {
  for (const e of entries) {
    if (e.isIntersecting) {
      e.target.classList.add('in');
      rio.unobserve(e.target);
    }
  }
}, { threshold: 0.15, rootMargin: '0px 0px -6% 0px' });
document.querySelectorAll('.rv, .h2, .spec-sheet, .trace-card, .lc-split, .contact-title, .contact-row, .contact-links').forEach((el) => {
  el.classList.add('rv');
  rio.observe(el);
});

/* ---------------------------------------------------------------- Layout */
const mqMobile = matchMedia('(max-width: 899px)');
function sideWidth() {
  return mqMobile.matches ? 0 : $('sidebar').getBoundingClientRect().width;
}
let resizeRaf = 0;
function onResize() {
  cancelAnimationFrame(resizeRaf);
  resizeRaf = requestAnimationFrame(() => {
    measure();
    sidebar.refresh();
    garage?.setLayout({ sideW: sideWidth(), mobile: mqMobile.matches });
  });
}
window.addEventListener('resize', onResize);
new ResizeObserver(onResize).observe(document.body);
document.fonts?.ready.then(onResize);
measure();

/* ---------------------------------------------------------------- Frame loop */
const root = document.documentElement;
let lastY = window.scrollY, lastT = performance.now(), vel = 0;
function frame(now) {
  lenis.raf(now);
  const y = lenis.animatedScroll ?? window.scrollY;
  const dt = Math.max(0.001, (now - lastT) / 1000);
  lastT = now;
  const dy = y - lastY;
  lastY = y;
  vel += (dy / dt - vel) * Math.min(1, dt * 8);
  if (Math.abs(vel) < 2) vel = 0;
  // 1 px of scroll per second is driven as 1.2 cm/s: a brisk flick reads 100 to 200 km/h.
  const metres = vel * 0.012;
  const kmh = Math.min(320, Math.abs(metres) * 3.6);
  const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);

  track.update(y, dy !== 0);
  const sec = sectionAt(y);
  // The CSS reads this, e.g. to lift the shade off the car in the phone hero.
  if (root.dataset.sec !== sec) root.dataset.sec = sec;
  sidebar.update(sec, kmh, Math.min(1, Math.max(0, y / max)));
  if (garage) {
    garage.setScroll({ s: storyAt(y), speed: metres });
    if (!document.hidden) garage.frame(now);
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

/* ---------------------------------------------------------------- Garage */
async function startGarage() {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const forced = params.get('q');
  const quality = forced === 'high' || forced === 'low' ? forced : coarse || (navigator.deviceMemory && navigator.deviceMemory < 4) ? 'low' : 'high';
  try {
    const probe = document.createElement('canvas');
    if (!probe.getContext('webgl2')) throw new Error('WebGL 2 is not available');
    const { Garage, PAINTS: list } = await import('./three/garage.js');
    buildSwatches(list);
    const g = new Garage($('gl'), { quality, adaptive: !forced, onProgress: (f) => loader.progress(f) });
    g.setLayout({ sideW: sideWidth(), mobile: mqMobile.matches });
    await g.load();
    garage = g;
    choosePaint(PAINTS[0].id);
    g.setSpin($('btn-spin').getAttribute('aria-pressed') === 'true');
  } catch (err) {
    console.warn('3D garage unavailable:', err);
    document.documentElement.classList.add('no-webgl');
    $('config').hidden = true;
  }
  loader.done();
}
startGarage();
