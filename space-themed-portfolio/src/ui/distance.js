// Maps the scroll position to a distance from Earth (km, for the gauge) and to a place on
// the 3D flight path (world units, for the scene). Anchors are measured from the sections
// on the page. Between anchors the distance grows geometrically, so the camera moves at an
// even pace while the read-out climbs from hundreds of kilometres to billions.

import { zones } from '../data/zones.js';

export const START_KM = 400; // low Earth orbit, where the International Space Station flies
export const END_KM = 25.9e9; // one light-day from Earth, where Voyager 1 is in late 2026
const KM_PER_AU = 149597870.7;
const C_KMS = 299792.458;
// World units of flight per e-fold of distance from Earth.
const TRAVEL_K = 12;

let anchors = [
  [0, Math.log(START_KM)],
  [1, Math.log(END_KM)],
];
let maxScroll = 1;

export function measure() {
  const vh = window.innerHeight;
  const top = (id) => {
    const el = document.getElementById(id);
    return el ? el.getBoundingClientRect().top + window.scrollY : 0;
  };
  maxScroll = Math.max(1, document.documentElement.scrollHeight - vh);
  const hero = document.getElementById('surface');
  const heroEnd = Math.max(1, (hero ? hero.offsetHeight : vh) * 0.6);
  const raw = [
    [0, START_KM],
    [heroEnd, 2000],
    [top('about') - vh * 0.2, 36000],
    [top('work') - vh * 0.3, 384400],
    [top('stats') - vh * 0.3, 2.25e8],
    [top('contact') - vh * 0.15, 1.43e9],
    [maxScroll, END_KM],
  ];
  // Keep anchors strictly increasing and inside the scroll range.
  anchors = [];
  let last = -1;
  raw.forEach(([y, km], i) => {
    const room = (raw.length - 1 - i) * 4;
    let yy = Math.min(Math.max(y, last + 4), maxScroll - room);
    if (i === raw.length - 1) yy = Math.max(maxScroll, last + 4);
    anchors.push([yy, Math.log(km)]);
    last = yy;
  });
  return { anchors, maxScroll };
}

/** Distance from Earth (km) at a scroll position. */
export function kmAt(scrollY) {
  if (scrollY <= anchors[0][0]) return Math.exp(anchors[0][1]);
  for (let i = 1; i < anchors.length; i++) {
    const [y1, l1] = anchors[i];
    if (scrollY <= y1) {
      const [y0, l0] = anchors[i - 1];
      return Math.exp(l0 + ((l1 - l0) * (scrollY - y0)) / (y1 - y0));
    }
  }
  return Math.exp(anchors[anchors.length - 1][1]);
}

/** Scroll position at which the read-out shows a distance, used to place gauge labels. */
export function scrollForKm(km) {
  const l = Math.log(km);
  for (let i = 1; i < anchors.length; i++) {
    const [y1, l1] = anchors[i];
    const [y0, l0] = anchors[i - 1];
    if (l <= l1 && l1 > l0) return y0 + ((y1 - y0) * (l - l0)) / (l1 - l0);
  }
  return maxScroll;
}

// Distance (km) and place on the flight path (world units), both ways. Free flight uses
// these to read a distance off wherever the craft is.
export const travelForKm = (km) => TRAVEL_K * Math.log(Math.max(km, START_KM) / START_KM);
export const kmForTravel = (s) => START_KM * Math.exp(Math.max(0, s) / TRAVEL_K);

export function progressAt(scrollY) {
  return Math.min(1, Math.max(0, scrollY / maxScroll));
}

export function zoneFor(km) {
  return zones.find((z) => km >= z.from && km < z.to) || zones[zones.length - 1];
}

/** One-way light time from Earth, in seconds. */
export const lightSeconds = (km) => km / C_KMS;
/** Distance in astronomical units (Earth to Sun). */
export const auFor = (km) => km / KM_PER_AU;

export const getMaxScroll = () => maxScroll;

// ---------------------------------------------------------------- Formatting
const int = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 });

/** A distance as a number and a unit: 384,400 km, 1.50 M km, 25.9 B km. */
export function splitKm(km) {
  if (km < 1e6) return { num: int.format(Math.round(km / (km < 1e4 ? 1 : 10)) * (km < 1e4 ? 1 : 10)), unit: 'km' };
  if (km < 1e9) return { num: (km / 1e6).toFixed(km < 1e7 ? 2 : km < 1e8 ? 1 : 0), unit: 'M km' };
  return { num: (km / 1e9).toFixed(km < 1e10 ? 2 : 1), unit: 'B km' };
}
/** The same in one short string: 1.5M km, 225M km, 1.43B km. */
export function shortKm(km) {
  if (km < 1e6) return `${int.format(Math.round(km / 100) * 100)} km`;
  if (km < 1e9) return `${+(km / 1e6).toPrecision(km < 1e7 ? 2 : 3)}M km`;
  return `${+(km / 1e9).toPrecision(3)}B km`;
}
/** Gauge scale labels: 400, 36K, 384K, 225M, 1.4B, 25.9B. */
export function tickKm(km) {
  if (km < 1e3) return int.format(km);
  if (km < 1e6) return `${Math.round(km / 1e3)}K`;
  if (km < 1e9) return `${Math.round(km / 1e6)}M`;
  return `${+(km / 1e9).toPrecision(km < 1e10 ? 2 : 3)}B`;
}
/** One-way light time: 1.3 s, 8.3 min, 4.2 h. */
export function fmtDelay(sec) {
  if (sec < 60) return `${sec < 0.1 ? sec.toFixed(3) : sec < 10 ? sec.toFixed(2) : sec.toFixed(1)} s`;
  if (sec < 3600) return `${(sec / 60).toFixed(1)} min`;
  return `${(sec / 3600).toFixed(1)} h`;
}
export function fmtAU(au) {
  if (au < 0.01) return `${au.toFixed(5)} AU`;
  if (au < 10) return `${au.toFixed(2)} AU`;
  return `${au.toFixed(0)} AU`;
}
