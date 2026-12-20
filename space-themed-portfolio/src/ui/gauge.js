import { kmAt, zoneFor, scrollForKm, getMaxScroll, splitKm, tickKm, lightSeconds, fmtDelay, auFor, fmtAU } from './distance.js';

const $ = (id) => document.getElementById(id);

// Scale marks: low orbit, geostationary orbit, the Moon, Mars, Saturn and one light-day.
const MARKS = [400, 36000, 384400, 2.25e8, 1.43e9, 25.9e9];

export function createGauge({ onZone } = {}) {
  const root = $('gauge');
  const scale = $('gauge-scale');
  const els = {
    km: $('gauge-m'),
    unit: $('gauge-u'),
    zone: $('gauge-zone'),
    sci: $('gauge-sci'),
    delay: $('gauge-p'),
    au: $('gauge-t'),
  };
  let lastZone = '';
  let lastNum = '';

  function layout() {
    const max = getMaxScroll();
    let html = '';
    for (let i = 0; i <= 40; i++) html += `<span class="gauge-tick" style="top:${(i / 40) * 100}%"></span>`;
    // Labels that would overlap are dropped; the start and the end always stay.
    const order = [MARKS[0], MARKS[MARKS.length - 1], ...MARKS.slice(1, -1)];
    const placed = [];
    for (const km of order) {
      const pct = (scrollForKm(km) / max) * 100;
      if (placed.some((q) => Math.abs(q - pct) < 6.5)) continue;
      placed.push(pct);
      html += `<span class="gauge-tick major" style="top:${pct}%"></span><span class="gauge-label" style="top:${pct}%">${tickKm(km)}</span>`;
    }
    scale.innerHTML = html;
  }

  // Distance read-outs; onZone fires when the flight crosses into another region.
  function render(km) {
    const { num, unit } = splitKm(km);
    if (num !== lastNum) {
      lastNum = num;
      els.km.textContent = num;
      if (els.unit.textContent !== unit) els.unit.textContent = unit;
      els.delay.textContent = fmtDelay(lightSeconds(km));
      els.au.textContent = fmtAU(auFor(km));
    }
    const z = zoneFor(km);
    if (z.name !== lastZone) {
      const first = !lastZone;
      lastZone = z.name;
      els.zone.textContent = z.name;
      els.sci.textContent = z.sci;
      if (!first) onZone?.(z);
    }
    return km;
  }

  /** From the page's scroll position. */
  function update(scrollY, progress) {
    root.style.setProperty('--p', progress.toFixed(4));
    return render(kmAt(scrollY));
  }

  return { layout, update, show: render };
}
