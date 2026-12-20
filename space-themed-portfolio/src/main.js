// Inter with its optical-size axis (Display cut for headlines), and JetBrains Mono for figures.
import '@fontsource-variable/inter/opsz.css';
import '@fontsource-variable/inter/opsz-italic.css';
import '@fontsource-variable/jetbrains-mono';
import './styles/main.css';

import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

import { createLoader } from './ui/loader.js';
import { renderContent } from './ui/content.js';
import { createNav } from './ui/nav.js';
import { createGauge } from './ui/gauge.js';
import { createSound } from './ui/sound.js';
import { createProjects } from './ui/projects.js';
import { createStats } from './ui/stats.js';
import { createExplore } from './ui/explore.js';
import { createBubbles } from './ui/bubbles.js';
import { measure, kmAt, travelForKm, kmForTravel, progressAt } from './ui/distance.js';

gsap.registerPlugin(ScrollTrigger);

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
// ?q=high or ?q=low overrides the guess, for testing on a given machine.
const forced = new URLSearchParams(location.search).get('q');
const lowPower =
  forced === 'low' ||
  (forced !== 'high' &&
    (matchMedia('(max-width: 820px)').matches || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4));
document.documentElement.classList.toggle('low-power', lowPower);

const loader = createLoader();
loader.set(6, 'Igniting engines');

renderContent();

// Smooth scrolling (native scrolling when the visitor prefers reduced motion).
const lenis = reduced ? null : new Lenis({ lerp: 0.085, wheelMultiplier: 0.9, smoothWheel: true, syncTouch: false });
if (lenis) {
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((time) => lenis.raf(time * 1000));
  gsap.ticker.lagSmoothing(0);
}
const scrollY = () => (lenis ? lenis.scroll : window.scrollY);
const scrollTo = (target, opts = {}) => {
  if (lenis) lenis.scrollTo(target, { offset: target === 0 ? 0 : -8, duration: 1.8, ...opts });
  else if (target === 0) window.scrollTo(0, 0);
  else target.scrollIntoView();
};

createNav({ scrollTo });
const banner = createZoneBanner();
const gauge = createGauge({ onZone: (z) => banner.show(z) });
const sound = createSound(document.getElementById('sound'));
const projects = createProjects({ lenis, onLayoutChange: () => relayout(), reducedMotion: reduced });
createStats({ reducedMotion: reduced });
const bubbles = createBubbles({
  reducedMotion: reduced,
  sound,
  projectsUI: projects,
  getWorld: () => world,
  velocity: () => (lenis ? lenis.velocity : 0),
});

// A short card naming each region of space as the flight enters it.
function createZoneBanner() {
  const el = document.getElementById('zone-banner');
  let timer = 0;
  return {
    show(z) {
      if (!el || !document.documentElement.classList.contains('loaded')) return;
      el.querySelector('[data-range]').textContent = z.range;
      el.querySelector('[data-name]').textContent = z.name;
      el.querySelector('[data-fact]').textContent = z.fact;
      el.classList.add('show');
      clearTimeout(timer);
      timer = setTimeout(() => el.classList.remove('show'), 4200);
    },
  };
}

let relayoutTimer = 0;
function relayout() {
  clearTimeout(relayoutTimer);
  relayoutTimer = setTimeout(() => {
    ScrollTrigger.refresh();
    measure();
    gauge.layout();
    projects.labelDistances();
    bubbles.layout();
  }, 60);
}

// ---------------------------------------------------------------- 3D world
const canvas = document.getElementById('gl');
let world = null;

function hasWebGL2() {
  try {
    return !!document.createElement('canvas').getContext('webgl2');
  } catch {
    return false;
  }
}

async function boot() {
  const fontsReady = document.fonts?.ready ?? Promise.resolve();
  await Promise.race([fontsReady, new Promise((r) => setTimeout(r, 2500))]);
  loader.set(28, 'Charting the route');
  measure();
  gauge.layout();
  projects.labelDistances();
  bubbles.layout();

  try {
    if (!hasWebGL2()) throw new Error('WebGL2 is not available');
    const { World } = await import('./three/world.js');
    loader.set(42, 'Building the solar system');
    world = new World(canvas, { quality: lowPower ? 'low' : 'high', reducedMotion: reduced });
    await world.init((p) => loader.set(42 + p * 54, p < 0.7 ? 'Building the solar system' : 'Compiling shaders'));
  } catch (err) {
    console.warn('Falling back to the 2D starfield:', err);
    world = null;
    document.documentElement.classList.add('no-webgl');
  }

  if (import.meta.env.DEV) window.__world = world; // for local debugging only

  // Free flight through the 3D scene (only with WebGL).
  let explore = null;
  if (world) {
    explore = createExplore({
      world,
      lenis,
      sound,
      projectsUI: projects,
      reducedMotion: reduced,
      goToSection: (id) => {
        const el = document.getElementById(id);
        if (el) setTimeout(() => scrollTo(el), 60);
      },
    });
    // Pause the scene behind an open project sheet (it is blurred and hidden there), and
    // resume as soon as the sheet starts to close so the close animation shows a live scene.
    const sheetEl = document.getElementById('sheet');
    const holdWorld = () => (world.hold = sheetEl.open && !sheetEl.classList.contains('closing'));
    new MutationObserver(holdWorld).observe(sheetEl, { attributes: true, attributeFilter: ['open', 'class'] });
    document.addEventListener('click', (e) => {
      if (!e.target.closest('[data-explore]')) return;
      e.preventDefault();
      if (explore.active) explore.exit();
      else explore.enter();
    });
  }

  // One loop drives the world, the gauge, the flight HUD and the sound.
  gsap.ticker.add((_, deltaMs) => {
    const dt = deltaMs / 1000;
    const y = scrollY();
    const scrollKm = kmAt(y);
    const exploring = !!explore?.active;
    let km = scrollKm;
    if (exploring) {
      km = kmForTravel(world.view.s);
      gauge.show(km);
    } else {
      gauge.update(y, progressAt(y));
    }
    if (world) {
      world.setTravel(travelForKm(scrollKm), scrollKm);
      if (exploring) explore.update(dt);
      world.update(dt);
      if (exploring) explore.hud(km);
    } else {
      document.documentElement.style.setProperty('--d', progressAt(y).toFixed(3));
    }
    bubbles.update(dt);
    sound.setDistance(km);
  });

  addEventListener('pointermove', (e) => world?.setPointer(e.clientX / innerWidth, e.clientY / innerHeight), { passive: true });
  addEventListener('pointerdown', (e) => {
    // Orbs make their own burst when they pop.
    if (e.target.closest('textarea, input, dialog, .menu, #explore button, .ex-panel, .bubble')) return;
    world?.burst(e.clientX / innerWidth, e.clientY / innerHeight);
    sound.blip();
  });
  let resizeTimer = 0;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      world?.resize();
      relayout();
    }, 120);
  });
  new ResizeObserver(() => relayout()).observe(document.getElementById('main'));

  relayout();
  await loader.finish(reduced ? 0 : 1100);
  document.documentElement.classList.add('loaded');
  intro();

  // Deep links: a project sheet (#drones) or a section (#work).
  if (location.hash === '#explore' && explore) {
    explore.enter();
  } else if (location.hash) {
    const id = location.hash.slice(1);
    const el = document.getElementById(id);
    if (el) scrollTo(el, { immediate: true });
    else projects.openFromHash();
  }
}

// ---------------------------------------------------------------- Motion
function splitLetters() {
  document.querySelectorAll('[data-split]').forEach((line) => {
    const text = line.textContent;
    line.textContent = '';
    line.setAttribute('aria-hidden', 'true');
    [...text].forEach((ch) => {
      const s = document.createElement('span');
      s.className = 'ch';
      s.textContent = ch;
      line.appendChild(s);
    });
  });
  measureLetters();
  document.fonts?.ready.then(measureLetters);
  let pending = 0;
  addEventListener('resize', () => {
    cancelAnimationFrame(pending);
    pending = requestAnimationFrame(measureLetters);
  });
}

// Each letter of the name shows its own slice of one gradient (see .hero-name in main.css),
// so it needs its offset in the line, and the line its width. Offsets ignore transforms,
// so the drifting letters keep their colour.
function measureLetters() {
  document.querySelectorAll('.hero-line').forEach((line) => {
    const chars = line.querySelectorAll('.ch');
    if (!chars.length) return;
    const last = chars[chars.length - 1];
    line.style.setProperty('--w', `${last.offsetLeft + last.offsetWidth}px`);
    chars.forEach((c) => c.style.setProperty('--x', `${c.offsetLeft}px`));
  });
}

function intro() {
  if (reduced) return;
  const chars = gsap.utils.toArray('.hero-name .ch');
  gsap.from(chars, { yPercent: 120, rotate: 10, opacity: 0, duration: 1.5, ease: 'expo.out', stagger: 0.045 });
  gsap.from('.hero-kicker, .hero-intro, .hero-now, .scroll-cue', { y: 30, opacity: 0, duration: 1.2, ease: 'expo.out', stagger: 0.08, delay: 0.35 });

  // Letters drift a little, as if weightless, while the hero is on screen.
  const bob = (t) => {
    if (scrollY() > innerHeight) return;
    chars.forEach((c, i) => gsap.set(c, { y: Math.sin(t * 0.9 + i * 0.55) * 4, rotation: Math.sin(t * 0.7 + i * 0.7) * 0.9 }));
  };
  setTimeout(() => gsap.ticker.add(bob), 1900);

  // Scroll reveals.
  gsap.utils.toArray('[data-reveal]').forEach((el) => {
    gsap.from(el, { y: 28, opacity: 0, duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%' } });
  });
  gsap.utils.toArray('.about-copy p, .facts > div, .big, .stat-grid .card, .mail-row, .contact-lede, .proj-bubbles-cap').forEach((el, i) => {
    gsap.from(el, { y: 24, opacity: 0, duration: 1, ease: 'power3.out', delay: (i % 4) * 0.06, scrollTrigger: { trigger: el, start: 'top 92%' } });
  });
  gsap.utils.toArray('.proj').forEach((el) => {
    const vis = el.querySelector('.proj-visual');
    const body = el.querySelectorAll('.proj-body > *');
    gsap.from(vis, { y: 44, opacity: 0, scale: 0.97, duration: 1.2, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 85%' } });
    gsap.from(body, { y: 24, opacity: 0, duration: 1, ease: 'power3.out', stagger: 0.05, scrollTrigger: { trigger: el, start: 'top 80%' } });
  });

  // The telemetry tickers drift sideways and speed up with the scroll.
  const a = gsap.to('#current-a', { xPercent: -50, repeat: -1, duration: 46, ease: 'none' });
  const b = gsap.fromTo('#current-b', { xPercent: -50 }, { xPercent: 0, repeat: -1, duration: 52, ease: 'none' });
  let boost = 1;
  gsap.ticker.add(() => {
    const v = lenis ? Math.abs(lenis.velocity) : 0;
    boost += (1 + Math.min(6, v * 0.25) - boost) * 0.08;
    a.timeScale(boost);
    b.timeScale(boost);
  });
  ScrollTrigger.refresh();
}

document.getElementById('ascend').addEventListener('click', () => {
  scrollTo(0, { duration: 4.2, easing: (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2) });
  world?.burst(0.5, 0.6);
});

splitLetters();
boot();
