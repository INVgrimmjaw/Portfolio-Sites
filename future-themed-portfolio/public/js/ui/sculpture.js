// The stage's sculpture, behind the app window: a ring of thin, glossy violet blades that
// twist as they go round, like a turbine folded into a loop. It is drawn with the 2D canvas
// (no WebGL) at the screen's full pixel density: each blade is a flat outline, projected
// with perspective and painted back to front, lit on its face and rimmed with light on its
// edge.
//
// It turns slowly at about 30 frames a second, stops while it is out of sight (the browser
// also pauses it in a hidden tab), and stands still under reduced motion.

import { reducedMotion } from './util.js';

const TAU = Math.PI * 2;
const N = 112; // blades round the ring
const SEG = 40; // points on each blade's outline
const TWIST = 1.5; // twist per lap, in turns of the blade; a blade looks the same after half a turn, so the loop closes
const EXP = 3.4; // superellipse exponent: a rounded-rectangle blade
const THIN = 0.3; // blade height against its width

// The blade's outline in its own plane: wide along the first axis, thin along the second.
const OUTLINE = Array.from({ length: SEG }, (_, s) => {
  const a = (s / SEG) * TAU;
  const c = Math.cos(a);
  const si = Math.sin(a);
  return [Math.sign(c) * Math.abs(c) ** (2 / EXP), Math.sign(si) * Math.abs(si) ** (2 / EXP) * THIN];
});

const DEEP = [16, 9, 70];
const BASE = [86, 66, 246];
const HIGH = [214, 206, 255];
const mix = (a, b, t) => a.map((v, i) => Math.round(v + (b[i] - v) * t));
const rgb = (c, a = 1) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;

// Light from the upper left, slightly in front (view space: x right, y up, z towards the viewer).
const L = (() => {
  const v = [-0.45, 0.7, 0.55];
  const m = Math.hypot(...v);
  return v.map((x) => x / m);
})();

export function initSculpture(canvas) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  let W = 0;
  let H = 0;
  let dpr = 1;
  let spin = 0.6;
  let flow = 0;
  let raf = 0;
  let last = 0;
  let onScreen = true;

  function draw() {
    if (!W || !H) return;
    ctx.clearRect(0, 0, W, H);
    const narrow = W / dpr < 760;
    const cx = W * (narrow ? 0.66 : 0.69);
    const cy = H * (narrow ? 0.3 : 0.46);
    const R = Math.max(W, H) * (narrow ? 0.42 : 0.33);
    const r = R * 0.42;
    const D = R * 4.4;
    const tilt = 1.0;
    const roll = -0.55;
    const ct = Math.cos(tilt);
    const st = Math.sin(tilt);
    const cr = Math.cos(roll);
    const sr = Math.sin(roll);
    // Tip the ring back about x, then turn it on the screen.
    const rot = (x, y, z) => {
      const y1 = y * ct - z * st;
      const z1 = y * st + z * ct;
      return [x * cr - y1 * sr, x * sr + y1 * cr, z1];
    };

    // A soft bloom behind the ring.
    const bloom = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.5);
    bloom.addColorStop(0, 'rgba(150, 130, 255, 0.42)');
    bloom.addColorStop(0.55, 'rgba(110, 90, 255, 0.16)');
    bloom.addColorStop(1, 'rgba(90, 70, 255, 0)');
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, W, H);

    const blades = [];
    for (let i = 0; i < N; i++) {
      const th = (i / N) * TAU + spin;
      const c = Math.cos(th);
      const s = Math.sin(th);
      const phi = TWIST * th + flow;
      const cp = Math.cos(phi);
      const sp = Math.sin(phi);
      // The blade's axes: the ring's radius and its axis, turned by the twist.
      const ux = c * cp;
      const uy = s * cp;
      const uz = sp;
      const vx = -c * sp;
      const vy = -s * sp;
      const vz = cp;
      const pts = new Float32Array(SEG * 2);
      for (let k = 0; k < SEG; k++) {
        const [ox, oy] = OUTLINE[k];
        const [X, Y, Z] = rot(R * c + r * (ox * ux + oy * vx), R * s + r * (ox * uy + oy * vy), r * (ox * uz + oy * vz));
        const sc = D / (D - Z);
        pts[k * 2] = cx + X * sc;
        pts[k * 2 + 1] = cy - Y * sc;
      }
      const n = rot(-s, c, 0); // the blade faces along the ring
      blades.push({ z: rot(R * c, R * s, 0)[2], pts, n });
    }
    blades.sort((a, b) => a.z - b.z);

    const lw = 1.1 * dpr;
    for (const b of blades) {
      const { pts, n } = b;
      const diff = Math.abs(n[0] * L[0] + n[1] * L[1] + n[2] * L[2]);
      const face = Math.abs(n[2]);
      const depth = Math.min(1, Math.max(0, 0.5 + b.z / (R * 2.2))); // 0 far, 1 near
      const ix = pts[SEG];
      const iy = pts[SEG + 1];
      const g = ctx.createLinearGradient(ix, iy, pts[0], pts[1]);
      g.addColorStop(0, rgb(mix(DEEP, BASE, 0.18 + 0.35 * diff * depth)));
      g.addColorStop(0.6, rgb(mix(DEEP, BASE, 0.45 + 0.5 * diff)));
      g.addColorStop(1, rgb(mix(BASE, HIGH, 0.15 + 0.8 * diff * diff)));
      ctx.beginPath();
      ctx.moveTo(pts[0], pts[1]);
      for (let k = 1; k < SEG; k++) ctx.lineTo(pts[k * 2], pts[k * 2 + 1]);
      ctx.closePath();
      ctx.fillStyle = g;
      ctx.fill();
      ctx.lineWidth = lw;
      ctx.strokeStyle = rgb(HIGH, 0.1 + 0.6 * (1 - face) ** 2 * (0.5 + 0.5 * depth));
      ctx.stroke();
    }
  }

  function size() {
    const box = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 3);
    const w = Math.round(box.width * dpr);
    const h = Math.round(box.height * dpr);
    if (w === W && h === H) return;
    W = canvas.width = w;
    H = canvas.height = h;
    draw();
  }

  function frame(t) {
    raf = requestAnimationFrame(frame);
    if (t - last < 32) return;
    const dt = last ? Math.min(0.1, (t - last) / 1000) : 0;
    last = t;
    spin += (dt * TAU) / 150;
    flow += dt * 0.1;
    draw();
  }
  const start = () => {
    if (!raf && onScreen && !reducedMotion()) {
      last = 0;
      raf = requestAnimationFrame(frame);
    }
  };
  const stop = () => {
    cancelAnimationFrame(raf);
    raf = 0;
  };

  new ResizeObserver(size).observe(canvas);
  new IntersectionObserver((entries) => {
    onScreen = entries.some((e) => e.isIntersecting);
    if (onScreen) start();
    else stop();
  }).observe(canvas);
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener('change', (e) => (e.matches ? stop() : start()));
  size();
  start();
}
