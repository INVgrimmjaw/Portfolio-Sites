// Each project's sigil: a flat SVG instrument of rings, arcs and ticks, seeded from the
// project id, so every project, including ones added later, gets its own mark with no
// artwork to make. The colour comes from the project's category.

import { hash, seeded } from './util.js';

const TONES = ['cyan', 'violet', 'magenta', 'lime', 'amber'];
const BY_CATEGORY = { systems: 'cyan', fullstack: 'violet', algo: 'lime', games: 'magenta' };

/** The tone for a category: fixed for the known ones, stable for any new one. */
export const toneFor = (cat) => BY_CATEGORY[cat] || TONES[hash(cat) % TONES.length];

const TAU = Math.PI * 2;
const f = (n) => n.toFixed(2);
const at = (a, r) => [60 + r * Math.cos(a), 60 + r * Math.sin(a)];

function arc(r, a0, a1) {
  const [x0, y0] = at(a0, r);
  const [x1, y1] = at(a1, r);
  return `M${f(x0)} ${f(y0)}A${r} ${r} 0 ${a1 - a0 > Math.PI ? 1 : 0} 1 ${f(x1)} ${f(y1)}`;
}

export function glyph(seed) {
  const rnd = seeded(hash(seed));
  let ticks = '';
  for (let i = 0; i < 72; i++) {
    const a = (i / 72) * TAU;
    const [x0, y0] = at(a, 57);
    const [x1, y1] = at(a, i % 6 === 0 ? 51.5 : 54.5);
    ticks += `M${f(x0)} ${f(y0)}L${f(x1)} ${f(y1)}`;
  }
  let s = `<path class="g-ticks" d="${ticks}"/><circle class="g-guide" cx="60" cy="60" r="46"/><circle class="g-guide" cx="60" cy="60" r="26"/>`;
  [46, 38, 30, 22].forEach((r, k) => {
    const n = 1 + Math.floor(rnd() * 3);
    let a = rnd() * TAU;
    let d = '';
    for (let j = 0; j < n; j++) {
      d += arc(r, a, a + (TAU / n) * (0.32 + rnd() * 0.5));
      a += TAU / n;
    }
    let dot = '';
    if (rnd() < 0.75) {
      const [x, y] = at(rnd() * TAU, r);
      dot = `<circle class="g-dot" cx="${f(x)}" cy="${f(y)}" r="${k === 0 ? 2.8 : 2}"/>`;
    }
    s += `<g class="g-ring g-r${k}"><path class="g-arc g-w${k}" d="${d}"/>${dot}</g>`;
  });
  s += `<circle class="g-core" cx="60" cy="60" r="${f(4.5 + rnd() * 4)}"/>`;
  s += '<path class="g-cross" d="M60 2v9M60 109v9M2 60h9M109 60h9"/>';
  return `<svg class="glyph" viewBox="0 0 120 120" aria-hidden="true" focusable="false">${s}</svg>`;
}
