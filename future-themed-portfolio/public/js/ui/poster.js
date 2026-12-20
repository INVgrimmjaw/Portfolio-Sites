// A poster for each project, like a studio's case-study thumbnail: a bold colour field and
// the project's name set as a wordmark. Posters are made from the data alone (the title, the
// first metric and a glyph seeded by the id), so a new project gets one with no artwork.
// The colours and the four layouts take turns down the list, so neighbours never match.

import { esc } from './util.js';
import { glyph } from './glyph.js';

const PALETTES = [
  { bg: '#f6e65a', fg: '#121212' },
  { bg: '#1d1c22', fg: '#eaa6f4' },
  { bg: '#ffab00', fg: '#141414' },
  { bg: '#5b4cf0', fg: '#ffffff' },
  { bg: '#ececef', fg: '#36425f' },
  { bg: '#f2652a', fg: '#ffffff' },
  { bg: '#7df0ca', fg: '#0d1c17' },
  { bg: '#0f3d3a', fg: '#c8f43a' },
  { bg: '#ff70b6', fg: '#1b0914' },
];

/** The poster's layout: badge, orb, slab or metric. Long names get a layout that wraps. */
function layoutFor(title, i) {
  let v = ['badge', 'orb', 'slab', 'metric'][i % 4];
  if (v === 'badge' && title.length > 16) v = 'metric';
  if (v === 'slab' && title.length > 20) v = 'orb';
  return v;
}

export function poster(p, i) {
  const pal = PALETTES[i % PALETTES.length];
  const words = p.title.split(/\s+/);
  const longest = Math.max(...words.map((w) => w.length));
  // The wordmark's size, in hundredths of the poster's width: as big as the longest word and
  // the whole name allow.
  const k = Math.min(11, 88 / longest, 230 / p.title.length).toFixed(2);
  const v = layoutFor(p.title, i);
  const m = p.metrics[0];
  let inner = '';
  if (v === 'badge') inner = `<span class="pw pw-badge">${esc(p.title)}</span>`;
  else if (v === 'orb') inner = `<span class="p-orb">${glyph(p.id)}</span><span class="pw pw-orb">${esc(p.title)}</span>`;
  else if (v === 'slab') inner = `<span class="pw pw-slab">${esc(p.title)}</span>`;
  else
    inner = `${m ? `<span class="p-big">${esc(m.v)}</span><span class="p-small">${esc(m.l)}</span>` : ''}<span class="pw pw-stack">${esc(p.title)}</span>`;
  return `<div class="poster pv-${v}" style="--bg:${pal.bg};--fg:${pal.fg};--k:${k}" aria-hidden="true">${inner}</div>`;
}
