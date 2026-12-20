import * as THREE from 'three';
import * as S from './shaders.js';
import { travelForKm } from '../ui/distance.js';

// The journey runs along a path parameter s (world units). s = 0 is low Earth orbit, and s
// grows with the logarithm of the distance from Earth (see src/ui/distance.js), so one
// world unit near the start is a few hundred kilometres and near the end it is billions.
// The craft starts over Earth's day side with the sun just above the limb, climbs away,
// turns its back on the sun, and heads out past the Moon and the planets to one light-day.

const DEG = Math.PI / 180;
const dirFrom = (az, el) =>
  new THREE.Vector3(Math.sin(az * DEG) * Math.cos(el * DEG), Math.sin(el * DEG), -Math.cos(az * DEG) * Math.cos(el * DEG));

const EARTH_R = 60;
// Height above Earth at the start, chosen so the horizon dips 22 degrees below level.
const EARTH_ALT = EARTH_R * (1 / Math.cos(22 * DEG) - 1);
const EARTH_C = new THREE.Vector3(0, -(EARTH_R + EARTH_ALT), 0);
// The sun, seen from the start: right of the type and a little above Earth's limb, so the
// curve of the planet toward it is in daylight and the near side sinks into dusk.
const SUN_DIR = dirFrom(16, -10.5);

const lerp = (a, b, t) => a + (b - a) * t;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const smooth = (a, b, v) => {
  const t = clamp((v - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};
const wrapAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a));

// The flight path: a climb away from Earth while turning left, then a straight line out.
const TURN = 2.05;
const yawAt = (s) => TURN * smooth(4, 50, s);
const riseAt = (s) => 28 * smooth(2, 54, s);
const pitchAt = (s) => -0.13 * (1 - smooth(2, 36, s));
const PATH_MIN = -30;
const PATH_MAX = 300;
const PATH_STEP = 0.25;

class Path {
  constructor() {
    const n = Math.round((PATH_MAX - PATH_MIN) / PATH_STEP) + 1;
    this.n = n;
    this.x = new Float32Array(n);
    this.z = new Float32Array(n);
    const i0 = Math.round(-PATH_MIN / PATH_STEP);
    for (let i = i0 + 1; i < n; i++) {
      const yaw = yawAt(PATH_MIN + (i - 0.5) * PATH_STEP);
      this.x[i] = this.x[i - 1] - Math.sin(yaw) * PATH_STEP;
      this.z[i] = this.z[i - 1] - Math.cos(yaw) * PATH_STEP;
    }
    for (let i = i0 - 1; i >= 0; i--) {
      const yaw = yawAt(PATH_MIN + (i + 0.5) * PATH_STEP);
      this.x[i] = this.x[i + 1] + Math.sin(yaw) * PATH_STEP;
      this.z[i] = this.z[i + 1] + Math.cos(yaw) * PATH_STEP;
    }
  }
  /** Point on the path at s. */
  at(s, out = new THREE.Vector3()) {
    const f = (clamp(s, PATH_MIN, PATH_MAX) - PATH_MIN) / PATH_STEP;
    const i = Math.min(this.n - 2, Math.floor(f));
    const t = f - i;
    out.set(lerp(this.x[i], this.x[i + 1], t), riseAt(s), lerp(this.z[i], this.z[i + 1], t));
    if (s > PATH_MAX) out.addScaledVector(forwardAt(PATH_MAX), s - PATH_MAX);
    return out;
  }
  /** A point beside the path: `side` to the right of the heading, `up` above it. */
  beside(s, side = 0, up = 0, ahead = 0, out = new THREE.Vector3()) {
    this.at(s, out);
    const yaw = yawAt(s);
    out.x += Math.cos(yaw) * side - Math.sin(yaw) * ahead;
    out.z += -Math.sin(yaw) * side - Math.cos(yaw) * ahead;
    out.y += up;
    return out;
  }
}
const forwardAt = (s) => new THREE.Vector3(-Math.sin(yawAt(s)), 0, -Math.cos(yawAt(s)));
const rightAt = (s) => new THREE.Vector3(Math.cos(yawAt(s)), 0, -Math.sin(yawAt(s)));
const UP = new THREE.Vector3(0, 1, 0);

// After the turn the sun is behind the craft. The bodies along the way share one key
// light from behind the camera, a little above and to the right, so whichever side of the
// route they pass on they show a nearly full face with the terminator at one edge.
const F_OUT = forwardAt(PATH_MAX);
const R_OUT = rightAt(PATH_MAX);
const KEY_DIR = new THREE.Vector3().addScaledVector(F_OUT, -0.75).addScaledVector(UP, 0.45).addScaledVector(R_OUT, 0.4).normalize();

// Bodies placed along the route by their real distance from Earth, then nudged beside
// the path so they pass by the camera. side: right of the heading; up: above the path.
// kind picks the surface in the planet shader; tilt is the axial tilt in radians.
// near: within this distance a body is drawn at full size. The route squeezes billions of
// kilometres into a few hundred units, so farther out each body shrinks much faster than
// distance alone would make it: it stays a speck until the craft closes in, then grows,
// instead of every planet crowding the view at once.
const BODIES = [
  { key: 'moon', kind: 1, km: 384400, ds: 1.5, side: 17, up: -2, r: 6.5, spin: 0.004, tilt: 0.12, near: 30, appear: 46 },
  { key: 'mars', kind: 2, km: 2.25e8, ds: -8.6, side: 13, up: -2, r: 5, spin: 0.02, tilt: 0.44, near: 22, appear: 36,
    atmo: { top: 1.022, scale: 0.006, day: [0.95, 0.74, 0.6], dusk: [0.45, 0.55, 0.85], strength: 0.5 } },
  { key: 'jupiter', kind: 3, km: 6.3e8, ds: 0, side: 24, up: -6, r: 12, spin: 0.03, tilt: 0.05, near: 36, appear: 52,
    atmo: { top: 1.02, scale: 0.008, day: [0.96, 0.88, 0.74], dusk: [0.6, 0.45, 0.4], strength: 0.4 } },
  // Saturn's pole leans toward the approaching camera, so the craft sees the sunlit face of
  // the rings opened at about 25 degrees.
  { key: 'saturn', kind: 4, km: 1.28e9, ds: 0, side: -22, up: 5, r: 8, spin: 0.025, pole: { f: -0.3, up: 1, r: 0.32 }, rings: true, near: 34, appear: 50,
    atmo: { top: 1.02, scale: 0.008, day: [0.98, 0.9, 0.72], dusk: [0.6, 0.45, 0.4], strength: 0.38 } },
  { key: 'uranus', kind: 5, km: 2.72e9, ds: 0, side: 16, up: 6, r: 4.5, spin: 0.015, tilt: 1.71, near: 22, appear: 36,
    atmo: { top: 1.03, scale: 0.01, day: [0.6, 0.9, 0.95], dusk: [0.4, 0.6, 0.7], strength: 0.65 } },
  { key: 'neptune', kind: 6, km: 4.35e9, ds: 0, side: -13, up: -5, r: 4.3, spin: 0.018, tilt: 0.49, near: 22, appear: 36,
    atmo: { top: 1.03, scale: 0.01, day: [0.35, 0.56, 1.0], dusk: [0.3, 0.4, 0.8], strength: 0.75 } },
  // Pluto, turned so its bright heart faces the approaching craft, and its moon Charon.
  { key: 'pluto', kind: 7, km: 5.9e9, ds: 10, side: 6, up: 1.2, r: 2.1, spin: 0, rotY: 0.97, tilt: 0, near: 16, appear: 34 },
  { key: 'charon', kind: 1, km: 5.9e9, ds: 14, side: 3, up: 4.2, r: 1.0, spin: 0, tilt: 0, near: 14, appear: 34 },
];
const COMET = { s: 132, side: 16, up: 12, near: 40, appear: 52 };
const BELT = { from: 153, to: 170, near: 22, appear: 22 };
/**
 * Size factor for a body at distance d whose full size is reached at `near`, and which is
 * `ahead` units further along the route: anything more than `appear` units ahead is not
 * drawn yet, so the bodies come into view one after another, in order.
 */
// A direction in the sky as seen from the route at s: degrees right of and above the
// heading there.
const skyDir = (s, right, above) =>
  new THREE.Vector3().copy(forwardAt(s)).addScaledVector(rightAt(s), Math.tan(right * DEG)).addScaledVector(UP, Math.tan(above * DEG)).normalize();

// Nebulae in the baked sky. Three sit in the galaxy's plane; the rest are placed where the
// camera looks: one above the orbs in the opening view, three framing the heading after
// the turn, so the whole flight has colour behind it.
const NEBULAE = [
  { dir: (g) => new THREE.Vector3().addScaledVector(g.center, 0.55).addScaledVector(g.inPlane, 0.8).addScaledVector(g.pole, 0.06).normalize(),
    size: 0.19, seed: 3, gain: 0.45, a: [1.0, 0.22, 0.45], b: [1.0, 0.5, 0.32] },
  { dir: (g) => new THREE.Vector3().addScaledVector(g.center, -0.5).addScaledVector(g.inPlane, 0.85).addScaledVector(g.pole, -0.08).normalize(),
    size: 0.15, seed: 11, gain: 0.4, a: [0.15, 0.72, 0.85], b: [0.55, 0.3, 1.0] },
  { dir: () => dirFrom(-30, 24), size: 0.26, seed: 19, gain: 0.26, a: [0.62, 0.24, 0.95], b: [1.0, 0.3, 0.55] },
  { dir: () => skyDir(0, 27, 11), size: 0.16, seed: 27, gain: 0.45, a: [0.7, 0.3, 1.0], b: [1.0, 0.32, 0.62] },
  { dir: () => skyDir(PATH_MAX, 24, 13), size: 0.2, seed: 35, gain: 0.6, a: [1.0, 0.24, 0.5], b: [1.0, 0.55, 0.3] },
  { dir: () => skyDir(PATH_MAX, -29, -13), size: 0.18, seed: 43, gain: 0.5, a: [0.3, 0.48, 1.0], b: [0.66, 0.34, 1.0] },
  { dir: () => skyDir(PATH_MAX, 3, 24), size: 0.12, seed: 51, gain: 0.45, a: [0.14, 0.86, 0.8], b: [0.36, 0.56, 1.0] },
];

const nearScale = (d, near, ahead = 0, appear = 1e9) =>
  Math.min(1, Math.pow(near / Math.max(d, 1e-3), 2.5)) * (1 - smooth(appear * 0.6, appear, ahead));

// Free-flight limits: how far from the route the craft may stray, and the ends of the route.
const EXPLORE = { radius: 80, sMin: -8, sMax: 236 };

function rand(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpC = new THREE.Vector3();

export class World {
  constructor(canvas, { quality = 'high', reducedMotion = false } = {}) {
    this.canvas = canvas;
    this.quality = quality;
    this.reducedMotion = reducedMotion;
    // Resolution: the canvas has the screen's own density (up to 2 pixels per CSS pixel),
    // and the scene is drawn at up to twice that in each direction (about 4K on a 1080p
    // screen) and filtered down, within a budget of about 9 million pixels. If frames run
    // slow the supersampling steps down, but never below the screen's own resolution.
    const dev = window.devicePixelRatio || 1;
    this.cpr = Math.min(dev, 2);
    this.ssMax = quality === 'high' ? Math.max(1, 2 / this.cpr) : 1;
    this.ss = this.ssMax;
    this.time = 0;
    this.s = 0;
    this.sTarget = 0;
    this.km = 400;
    this.pointer = { x: 0.5, y: 0.5, sx: 0, sy: 0 };
    this.frameTimes = [];
    this.enabled = true;
    this.hold = false;
    this.path = new Path();

    // Scroll mode follows the page; explore mode is a free-flying camera.
    this.mode = 'scroll';
    this.blend = 0;
    this.blendT = 0;
    this.lastScrollYaw = 0;
    this.ex = {
      pos: new THREE.Vector3(), vel: new THREE.Vector3(),
      yaw: 0, pitch: 0, yawT: 0, pitchT: 0, roll: 0, f: 0, s: 0, u: 0, target: null,
    };
    this.view = { x: 0, y: 0, z: 0, yaw: 0, pitch: 0, speed: 0, s: 0 };
    this.prevCam = new THREE.Vector3();
    this.vel = new THREE.Vector3();
    this.onArrive = null;
    this.beacons = [];
    this.spheres = [];
    this.bodies = [];
  }

  /** Builds the renderer, scene and passes. Calls onProgress(0..1). */
  async init(onProgress = () => {}) {
    const r = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,
      alpha: false,
      depth: false,
      stencil: false,
      powerPreference: 'high-performance',
    });
    r.outputColorSpace = THREE.LinearSRGBColorSpace;
    r.toneMapping = THREE.NoToneMapping;
    r.setPixelRatio(this.cpr);
    r.autoClear = true;
    this.renderer = r;
    const gl = r.getContext();
    this.floatOK = !!gl.getExtension('EXT_color_buffer_float') || !!gl.getExtension('EXT_color_buffer_half_float');

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(55, 1, 0.1, 2000);
    this.camera.rotation.order = 'YXZ';

    this.common = {
      uTime: { value: 0 },
      uNoise: { value: this.#noiseTexture() },
      uSunDir: { value: SUN_DIR.clone() },
    };
    this.px = { value: this.cpr * this.ss };

    this.#buildSky();
    onProgress(0.15);
    await tick();
    this.#buildStars();
    this.#buildDust();
    this.#buildSun();
    onProgress(0.3);
    await tick();
    this.#buildEarth();
    this.#buildBodies();
    onProgress(0.45);
    await tick();
    this.#buildBelt();
    this.#buildComet();
    this.#buildSparks();
    this.#buildBeaconLayer();
    onProgress(0.6);
    await tick();
    this.#buildPost();
    this.resize();
    // Compile every program up front so the first frames of the flight do not stall.
    const shown = [];
    this.scene.traverse((o) => {
      if (o.isMesh || o.isPoints || o.isLine) {
        shown.push([o, o.visible]);
        o.visible = true;
      }
    });
    if (r.compileAsync) await r.compileAsync(this.scene, this.camera);
    else r.compile(this.scene, this.camera);
    shown.forEach(([o, v]) => (o.visible = v));
    onProgress(0.9);
    this.update(1 / 60);
    onProgress(1);
  }

  #mat(vertexShader, fragmentShader, uniforms = {}, opts = {}) {
    return new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms: { ...this.common, ...uniforms }, ...opts });
  }

  // A tiling 64^3 texture of random values in four channels: the basis of every noise.
  #noiseTexture() {
    const N = 64;
    const data = new Uint8Array(N * N * N * 4);
    const rnd = rand(1234);
    for (let i = 0; i < data.length; i++) data[i] = Math.floor(rnd() * 256);
    const tex = new THREE.Data3DTexture(data, N, N, N);
    tex.format = THREE.RGBAFormat;
    tex.type = THREE.UnsignedByteType;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.wrapS = tex.wrapT = tex.wrapR = THREE.RepeatWrapping;
    tex.unpackAlignment = 1;
    tex.needsUpdate = true;
    return tex;
  }

  // ---------------------------------------------------------------- Sky and stars

  // The galaxy's plane: its bright centre lies ahead of the route, tilted up to the right.
  #galaxyFrame() {
    const center = new THREE.Vector3().addScaledVector(F_OUT, 0.9).addScaledVector(UP, 0.26).addScaledVector(R_OUT, 0.28).normalize();
    const inPlane = new THREE.Vector3().addScaledVector(R_OUT, 0.85).addScaledVector(UP, 0.45);
    inPlane.addScaledVector(center, -inPlane.dot(center)).normalize();
    const pole = new THREE.Vector3().crossVectors(center, inPlane).normalize();
    return { center, inPlane, pole };
  }

  #buildSky() {
    const size = this.quality === 'high' ? 1024 : 512;
    const rt = new THREE.WebGLCubeRenderTarget(size, {
      type: THREE.UnsignedByteType,
      generateMipmaps: true,
      minFilter: THREE.LinearMipmapLinearFilter,
      magFilter: THREE.LinearFilter,
    });
    const g = this.#galaxyFrame();
    this.gal = g;
    const v = (x) => ({ value: x });
    const mat = this.#mat(S.bakeVert, S.bakeFrag, {
      uGalPole: v(g.pole),
      uGalCenter: v(g.center),
      uNebDir: v(NEBULAE.map((n) => n.dir(g))),
      uNebColA: v(NEBULAE.map((n) => new THREE.Vector3(...n.a))),
      uNebColB: v(NEBULAE.map((n) => new THREE.Vector3(...n.b))),
      uNebPar: v(NEBULAE.map((n) => new THREE.Vector3(n.size, n.seed, n.gain))),
      uGalaxy: v(new THREE.Vector3().addScaledVector(F_OUT, 0.8).addScaledVector(R_OUT, -0.5).addScaledVector(UP, 0.42).normalize()),
      uGalaxyAxis: v(new THREE.Vector3(0.6, 0.35, 0.7).normalize()),
    }, { side: THREE.BackSide, depthTest: false, depthWrite: false });
    const bake = new THREE.Scene();
    const geo = new THREE.SphereGeometry(10, 64, 32);
    bake.add(new THREE.Mesh(geo, mat));
    const cam = new THREE.CubeCamera(0.1, 100, rt);
    cam.update(this.renderer, bake);
    geo.dispose();
    mat.dispose();
    this.skyTex = rt.texture;

    const sky = new THREE.Mesh(
      new THREE.SphereGeometry(900, 48, 24),
      this.#mat(S.skyVert, S.skyFrag, { uSky: { value: rt.texture }, uGain: { value: 1 } }, { side: THREE.BackSide, depthWrite: false }),
    );
    sky.renderOrder = -10;
    sky.frustumCulled = false;
    this.sky = sky;
    this.scene.add(sky);
  }

  #buildStars() {
    const rnd = rand(5);
    const pole = this.gal.pole;
    const unit = (out) => {
      // Uniform on the sphere, then thinned away from the Milky Way.
      for (;;) {
        const z = rnd() * 2 - 1;
        const a = rnd() * Math.PI * 2;
        const rr = Math.sqrt(1 - z * z);
        out.set(rr * Math.cos(a), z, rr * Math.sin(a));
        const lat = Math.asin(clamp(out.dot(pole), -1, 1));
        if (rnd() < 0.28 + 0.72 * Math.exp(-(lat * lat) / (2 * 0.24 * 0.24))) return out;
      }
    };
    // Colour by spectral class: red and orange dwarfs, yellow suns, white and blue giants.
    const tint = (k) =>
      k < 0.12 ? [1.0, 0.58, 0.36] : k < 0.38 ? [1.0, 0.8, 0.56] : k < 0.78 ? [1.0, 0.96, 0.92] : [0.6, 0.74, 1.0];
    const make = (n, fluxOf, spikes) => {
      const pos = new Float32Array(n * 3);
      const flux = new Float32Array(n);
      const col = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) {
        unit(tmpA);
        pos.set([tmpA.x, tmpA.y, tmpA.z], i * 3);
        const f = fluxOf();
        flux[i] = f;
        const c = tint(rnd());
        // Faint stars look white to the eye; colour shows in the bright ones.
        const sat = clamp(f * 2.4, 0.55, 1);
        col.set(c.map((x) => 1 + (x - 1) * sat), i * 3);
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      geo.setAttribute('aFlux', new THREE.BufferAttribute(flux, 1));
      geo.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
      const pts = new THREE.Points(
        geo,
        this.#mat(S.starVert, S.starFrag, { uPx: this.px, uSpikes: { value: spikes ? 1 : 0 }, uGain: { value: 1 } }, {
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        }),
      );
      pts.frustumCulled = false;
      pts.renderOrder = -9;
      this.scene.add(pts);
      return pts;
    };
    const high = this.quality === 'high';
    make(high ? 16000 : 8000, () => 0.05 + 0.26 * Math.pow(rnd(), 2.2) + (rnd() < 0.05 ? 0.3 + 0.6 * Math.pow(rnd(), 2) : 0), false);
    make(high ? 70 : 40, () => 0.9 + 2.1 * Math.pow(rnd(), 2), true);
  }

  #buildDust() {
    const n = this.quality === 'high' ? 1400 : 700;
    const rnd = rand(11);
    const pos = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      pos.set([rnd() - 0.5, rnd() - 0.5, rnd() - 0.5], i * 3);
      seed[i] = rnd();
    }
    this.dustUniforms = {
      uBox: { value: new THREE.Vector3(70, 50, 70) },
      uPx: this.px,
      uVel: { value: new THREE.Vector3() },
      uStreak: { value: 0 },
    };
    const opts = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    pg.setAttribute('aEnd', new THREE.BufferAttribute(new Float32Array(n), 1));
    this.dust = new THREE.Points(pg, this.#mat(S.dustVert, S.dustFrag, { ...this.dustUniforms, uLines: { value: 0 } }, opts));
    // The same motes as line segments: head and tail, stretched along the camera's motion.
    const lpos = new Float32Array(n * 6);
    const lseed = new Float32Array(n * 2);
    const lend = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      lpos.set(pos.subarray(i * 3, i * 3 + 3), i * 6);
      lpos.set(pos.subarray(i * 3, i * 3 + 3), i * 6 + 3);
      lseed[i * 2] = lseed[i * 2 + 1] = seed[i];
      lend[i * 2 + 1] = 1;
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute('position', new THREE.BufferAttribute(lpos, 3));
    lg.setAttribute('aSeed', new THREE.BufferAttribute(lseed, 1));
    lg.setAttribute('aEnd', new THREE.BufferAttribute(lend, 1));
    this.streaks = new THREE.LineSegments(lg, this.#mat(S.dustVert, S.dustFrag, { ...this.dustUniforms, uLines: { value: 1 } }, opts));
    for (const o of [this.dust, this.streaks]) {
      o.frustumCulled = false;
      o.renderOrder = 6;
      this.scene.add(o);
    }
  }

  #buildSun() {
    this.sun = new THREE.Mesh(
      new THREE.PlaneGeometry(2, 2),
      this.#mat(S.sunVert, S.sunFrag, { uSize: { value: 150 }, uDisc: { value: 6.5 } }, {
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      }),
    );
    this.sun.frustumCulled = false;
    this.sun.renderOrder = -8;
    this.scene.add(this.sun);
  }

  // ---------------------------------------------------------------- Earth and the planets

  #planet({ kind, r, light, atmo, segs = 160 }) {
    const group = new THREE.Group();
    const u = {
      uLight: { value: light.clone() },
      uCenter: { value: new THREE.Vector3() },
      uRadius: { value: r },
      uRingN: { value: new THREE.Vector3(0, 1, 0) },
    };
    const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, segs, Math.round(segs / 2)), this.#mat(S.planetVert, S.planetFrag, u, { defines: { KIND: kind } }));
    group.add(mesh);
    let shell = null;
    if (atmo) {
      shell = new THREE.Mesh(
        new THREE.SphereGeometry(r * atmo.top, segs, Math.round(segs / 2)),
        this.#mat(S.atmoVert, S.atmoFrag, {
          uCenter: u.uCenter,
          uRadius: u.uRadius,
          uLight: u.uLight,
          uTop: { value: atmo.top },
          uScale: { value: atmo.scale },
          uDay: { value: new THREE.Vector3(...atmo.day) },
          uDusk: { value: new THREE.Vector3(...atmo.dusk) },
          uStrength: { value: atmo.strength },
        }, { side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
      );
      shell.renderOrder = 2;
      group.add(shell);
    }
    this.scene.add(group);
    return { group, mesh, shell, u };
  }

  #buildEarth() {
    const high = this.quality === 'high';
    const e = this.#planet({
      kind: 0, r: EARTH_R, light: SUN_DIR, segs: high ? 320 : 200,
      atmo: { top: 1.035, scale: 0.0085, day: [0.3, 0.56, 1.0], dusk: [1.0, 0.42, 0.16], strength: 1.7 },
    });
    // Tilted so the ground below the start is at about 25 degrees north and the view
    // looks south across the tropics.
    e.group.position.copy(EARTH_C);
    e.group.rotation.set(1.13, 0, 0.12);
    e.u.uCenter.value.copy(EARTH_C);
    this.earth = { ...e, key: 'earth', r: EARTH_R, spin: 0.0016, k: 1 };
    this.spheres.push({ c: EARTH_C.clone(), r: EARTH_R, key: 'earth' });
    this.bodies.push(this.earth);
  }

  #buildBodies() {
    const high = this.quality === 'high';
    for (const b of BODIES) {
      const s = travelForKm(b.km) + b.ds;
      const pos = this.path.beside(s, b.side, b.up);
      const p = this.#planet({ kind: b.kind, r: b.r, light: KEY_DIR, atmo: b.atmo, segs: high ? (b.r > 8 ? 200 : 140) : 96 });
      p.group.position.copy(pos);
      if (b.pole) {
        const n = new THREE.Vector3().addScaledVector(forwardAt(s), b.pole.f).addScaledVector(UP, b.pole.up).addScaledVector(rightAt(s), b.pole.r).normalize();
        p.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
      } else {
        p.group.rotation.set(0, b.rotY ?? b.spin * 40, b.tilt);
      }
      p.group.updateMatrixWorld();
      p.u.uCenter.value.copy(pos);
      if (b.rings) {
        const ringN = new THREE.Vector3(0, 1, 0).applyQuaternion(p.group.quaternion).normalize();
        p.u.uRingN.value.copy(ringN);
        // The ring shader reads the radius from the geometry's own xy plane, in planet radii.
        const ring = new THREE.Mesh(
          new THREE.RingGeometry(1.2, 2.3, high ? 360 : 180, 6),
          this.#mat(S.ringVertS, S.ringFragS, { uLight: p.u.uLight, uCenter: p.u.uCenter, uRadius: p.u.uRadius, uRingN: p.u.uRingN }, {
            transparent: true, depthWrite: false, side: THREE.DoubleSide,
          }),
        );
        ring.rotation.x = -Math.PI / 2;
        ring.scale.setScalar(b.r);
        ring.renderOrder = 3;
        p.group.add(ring);
      }
      const body = { ...p, key: b.key, r: b.r, spin: b.spin, s, near: b.near, appear: b.appear, pos: pos.clone(), k: 1 };
      this.bodies.push(body);
      this.spheres.push({ c: pos.clone(), r: b.r * (b.rings ? 2.35 : 1), key: b.key });
    }
  }

  // Rocks share one instanced mesh; each spins on its own axis.
  #rockGeometry(detail) {
    const base = new THREE.IcosahedronGeometry(1, detail);
    const g = new THREE.InstancedBufferGeometry();
    g.setAttribute('position', base.getAttribute('position'));
    g.setAttribute('normal', base.getAttribute('normal'));
    return g;
  }

  #rocks(list, detail, near, appear = 1e5) {
    const n = list.length;
    const g = this.#rockGeometry(detail);
    const off = new Float32Array(n * 3);
    const sc = new Float32Array(n * 3);
    const rot = new Float32Array(n * 4);
    const seed = new Float32Array(n);
    list.forEach((k, i) => {
      off.set(k.pos, i * 3);
      sc.set(k.scale, i * 3);
      rot.set(k.rot, i * 4);
      seed[i] = k.seed;
    });
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 3));
    g.setAttribute('aScale', new THREE.InstancedBufferAttribute(sc, 3));
    g.setAttribute('aRot', new THREE.InstancedBufferAttribute(rot, 4));
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 1));
    g.instanceCount = n;
    // uAhead: the route's direction and how far ahead along it rocks are drawn.
    const m = new THREE.Mesh(g, this.#mat(S.rockVert, S.rockFrag, {
      uLight: { value: KEY_DIR.clone() }, uNear: { value: near }, uAhead: { value: new THREE.Vector4(F_OUT.x, F_OUT.y, F_OUT.z, appear) },
    }));
    m.frustumCulled = false;
    this.scene.add(m);
    return m;
  }

  #buildBelt() {
    const high = this.quality === 'high';
    const n = high ? 420 : 160;
    const rnd = rand(77);
    const list = [];
    for (let i = 0; i < n; i++) {
      const s = lerp(BELT.from, BELT.to, rnd());
      const big = rnd() < 0.08;
      const size = big ? 1.2 + rnd() * 2.2 : 0.18 + Math.pow(rnd(), 2) * 0.9;
      // Keep a clear lane round the route, wider for the big rocks; most rocks stay close.
      const dist = (big ? 16 : 6.5) + Math.pow(rnd(), 1.5) * 40;
      const a = rnd() * Math.PI * 2;
      const pos = this.path.beside(s, Math.cos(a) * dist, Math.sin(a) * dist * 0.45);
      list.push({
        pos: [pos.x, pos.y, pos.z],
        scale: [size, size * (0.55 + rnd() * 0.45), size * (0.5 + rnd() * 0.5)],
        rot: [rnd() - 0.5, rnd() - 0.5, rnd() - 0.5, 0.05 + rnd() * 0.3],
        seed: rnd(),
      });
    }
    this.belt = this.#rocks(list, high ? 3 : 2, BELT.near, BELT.appear);
    this.beltCenter = this.path.beside((BELT.from + BELT.to) / 2, 14, 2);
  }

  #buildComet() {
    const head = this.path.beside(COMET.s, COMET.side, COMET.up);
    this.cometHead = head.clone();
    this.nucleus = this.#rocks([{ pos: [head.x, head.y, head.z], scale: [0.45, 0.3, 0.32], rot: [0.3, 1, 0.2, 0.08], seed: 0.42 }], 3, COMET.near);
    this.cometParts = [];
    const addGlow = (size, color, bright) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(2, 2),
        this.#mat(S.glareVert, S.glareFrag, { uPos: { value: head.clone() }, uSize: { value: size }, uColor: { value: new THREE.Vector3(...color) }, uBright: { value: bright } }, {
          transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        }),
      );
      this.cometParts.push({ u: m.material.uniforms, size, bright });
      m.frustumCulled = false;
      m.renderOrder = 4;
      this.scene.add(m);
    };
    addGlow(4.5, [0.75, 0.9, 1.0], 0.9);
    // The tails stream away from the sun. Here they are laid across the sky, up and to the
    // left over the page, rather than straight away from the camera where they would
    // foreshorten to nothing.
    const away = new THREE.Vector3().addScaledVector(R_OUT, -0.8).addScaledVector(UP, 0.3).addScaledVector(F_OUT, 0.5).normalize();
    const bend = new THREE.Vector3().crossVectors(away, F_OUT).normalize().multiplyScalar(-0.28);
    const tail = (len, width, color, bright, curve, seed) => {
      const g = new THREE.PlaneGeometry(2, 1, 1, 48);
      g.translate(0, 0.5, 0);
      const m = new THREE.Mesh(
        g,
        this.#mat(S.tailVert, S.tailFrag, {
          uHead: { value: head.clone() }, uAxis: { value: away.clone() }, uBend: { value: bend.clone().multiplyScalar(curve) },
          uLen: { value: len }, uWidth: { value: width }, uColor: { value: new THREE.Vector3(...color) }, uBright: { value: bright }, uSeed: { value: seed },
        }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
      );
      this.cometParts.push({ u: m.material.uniforms, len, width, bright });
      m.frustumCulled = false;
      m.renderOrder = 4;
      this.scene.add(m);
    };
    tail(46, 1.5, [0.42, 0.68, 1.0], 0.55, 0, 3.1); // ion tail: straight, blue, pushed by the solar wind
    tail(30, 4.2, [1.0, 0.9, 0.74], 0.42, 1, 7.7); // dust tail: broader, curving along the orbit
  }

  // ---------------------------------------------------------------- Sparks and beacons

  #buildSparks() {
    // Stardust thrown off by a click.
    const M = 240;
    const rnd = rand(61);
    const color = new Float32Array(M * 3);
    for (let i = 0; i < M; i++) {
      const k = rnd();
      color.set(k < 0.5 ? [lerp(0.6, 0.9, k * 2), lerp(0.75, 0.9, k * 2), 1.0] : [1.0, lerp(0.9, 0.7, k), lerp(0.75, 0.5, k)], i * 3);
    }
    this.sparkData = {
      n: M, next: 0,
      pos: new Float32Array(M * 3), vel: new Float32Array(M * 3),
      life: new Float32Array(M), max: new Float32Array(M),
      size: new Float32Array(M), alpha: new Float32Array(M),
    };
    const D = this.sparkData;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(D.pos, 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aColor', new THREE.BufferAttribute(color, 3));
    g.setAttribute('aSize', new THREE.BufferAttribute(D.size, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aAlpha', new THREE.BufferAttribute(D.alpha, 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(M), 1));
    this.sparks = new THREE.Points(g, this.#mat(S.glowVert, S.glowFrag, {
      uPx: this.px, uPulse: { value: 0 }, uVis: { value: 1 },
    }, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
    this.sparks.frustumCulled = false;
    this.sparks.renderOrder = 12;
    this.scene.add(this.sparks);
  }

  #buildBeaconLayer() {
    this.beaconVis = { value: 0 };
    this.beaconGroup = new THREE.Group();
    this.scene.add(this.beaconGroup);
  }

  /** Places glowing points of interest. defs: [{ pos: [x, y, z], color: [r, g, b] }]. */
  setBeacons(defs) {
    const G = this.beaconGroup;
    G.children.slice().forEach((c) => { c.geometry.dispose(); c.material.dispose(); G.remove(c); });
    const n = defs.length;
    this.beacons = defs.map((d) => ({ pos: new THREE.Vector3(...d.pos), found: false }));
    const additive = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

    const pos = new Float32Array(n * 3);
    const col = new Float32Array(n * 3);
    const seed = new Float32Array(n);
    defs.forEach((d, i) => { pos.set(d.pos, i * 3); col.set(d.color, i * 3); seed[i] = i * 0.618; });
    const pg = new THREE.BufferGeometry();
    pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    pg.setAttribute('aColor', new THREE.BufferAttribute(col, 3));
    pg.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(n).fill(260), 1));
    pg.setAttribute('aAlpha', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1));
    pg.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    this.beaconPoints = new THREE.Points(pg, this.#mat(S.glowVert, S.glowFrag, {
      uPx: this.px, uPulse: { value: 1 }, uVis: this.beaconVis,
    }, additive));

    const SEG = 40;
    const rc = new Float32Array(n * SEG * 2 * 3);
    const ra = new Float32Array(n * SEG * 2);
    const rcol = new Float32Array(n * SEG * 2 * 3);
    const rs = new Float32Array(n * SEG * 2);
    this.ringFound = new Float32Array(n * SEG * 2);
    let k = 0;
    for (let i = 0; i < n; i++) {
      for (let s = 0; s < SEG; s++) {
        for (const a of [s, s + 1]) {
          rc.set(defs[i].pos, k * 3);
          rcol.set(defs[i].color, k * 3);
          ra[k] = (a / SEG) * Math.PI * 2;
          rs[k] = i * 0.37;
          k++;
        }
      }
    }
    const rg = new THREE.BufferGeometry();
    rg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(rc.length), 3));
    rg.setAttribute('aCenter', new THREE.BufferAttribute(rc, 3));
    rg.setAttribute('aAng', new THREE.BufferAttribute(ra, 1));
    rg.setAttribute('aColor', new THREE.BufferAttribute(rcol, 3));
    rg.setAttribute('aSeed', new THREE.BufferAttribute(rs, 1));
    rg.setAttribute('aFound', new THREE.BufferAttribute(this.ringFound, 1));
    this.ringSeg = SEG * 2;
    this.beaconRings = new THREE.LineSegments(rg, this.#mat(S.ringVert, S.ringFrag, { uVis: this.beaconVis }, additive));

    for (const o of [this.beaconPoints, this.beaconRings]) {
      o.frustumCulled = false;
      o.renderOrder = 10;
      G.add(o);
    }
  }

  setBeaconFound(i, found) {
    const b = this.beacons[i];
    if (!b) return;
    b.found = found;
    this.ringFound.fill(found ? 1 : 0, i * this.ringSeg, (i + 1) * this.ringSeg);
    this.beaconRings.geometry.attributes.aFound.needsUpdate = true;
    const size = this.beaconPoints.geometry.attributes.aSize;
    size.array[i] = found ? 150 : 260;
    size.needsUpdate = true;
  }

  /** A point beside the route, for placing beacons: [x, y, z]. */
  pointAt(s, side = 0, up = 0) {
    const p = this.path.beside(s, side, up);
    return [p.x, p.y, p.z];
  }

  // ---------------------------------------------------------------- Post-processing

  #sceneTarget(samples) {
    if (this.sceneRT && this.sceneRT.samples === samples) return;
    this.sceneRT?.dispose();
    this.sceneRT = new THREE.WebGLRenderTarget(4, 4, {
      type: this.floatOK ? THREE.HalfFloatType : THREE.UnsignedByteType,
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      depthBuffer: true,
      samples,
    });
  }

  #buildPost() {
    this.quadCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quadGeo = new THREE.PlaneGeometry(2, 2);
    const opts = { type: this.floatOK ? THREE.HalfFloatType : THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.halfRT = new THREE.WebGLRenderTarget(4, 4, opts);
    this.bloomA = new THREE.WebGLRenderTarget(4, 4, opts);
    this.bloomB = new THREE.WebGLRenderTarget(4, 4, opts);
    this.bloomTexel = new THREE.Vector2();
    const quad = (fragmentShader, uniforms) => new THREE.ShaderMaterial({ vertexShader: S.quadVert, fragmentShader, uniforms, depthTest: false, depthWrite: false });
    this.brightMat = quad(S.brightFrag, { uTex: { value: null }, uSrcTexel: { value: new THREE.Vector2() }, uSpread: { value: 1 }, uThreshold: { value: 1 } });
    this.blurMat = quad(S.blurFrag, { uTex: { value: null }, uDir: { value: new THREE.Vector2() } });
    this.compMat = quad(S.compositeFrag, {
      uScene: { value: null },
      uBloom: { value: null },
      uSceneTexel: { value: new THREE.Vector2() },
      uSS: { value: 1 },
      uRes: { value: new THREE.Vector2(1, 1) },
      uBloomK: { value: 0.95 },
      uVibrance: { value: 0.45 },
      uSharpen: { value: 0.2 },
      uSun: { value: new THREE.Vector2(0.5, 0.5) },
      uSunVis: { value: 0 },
      uTime: this.common.uTime,
    });
    this.passScene = new THREE.Scene();
    this.passQuad = new THREE.Mesh(this.quadGeo, this.compMat);
    this.passQuad.frustumCulled = false;
    this.passScene.add(this.passQuad);
  }

  #pass(material, target) {
    this.passQuad.material = material;
    this.renderer.setRenderTarget(target);
    this.renderer.render(this.passScene, this.quadCam);
  }

  resize() {
    if (!this.renderer) return;
    const w = this.canvas.clientWidth || window.innerWidth;
    const h = this.canvas.clientHeight || window.innerHeight;
    this.renderer.setPixelRatio(this.cpr);
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.fov = w / h < 0.8 ? 68 : 55;
    this.camera.updateProjectionMatrix();
    const cw = Math.max(2, Math.round(w * this.cpr));
    const ch = Math.max(2, Math.round(h * this.cpr));
    const ss = clamp(Math.min(this.ss, Math.sqrt(9.2e6 / (cw * ch))), 1, 2);
    this.ssNow = ss;
    // Supersampling already smooths edges; multisampling covers the native-resolution case.
    this.#sceneTarget(ss >= 1.5 ? 0 : this.quality === 'high' ? 4 : 2);
    const bw = Math.round(cw * ss);
    const bh = Math.round(ch * ss);
    this.sceneRT.setSize(bw, bh);
    this.sceneTexel = new THREE.Vector2(1 / bw, 1 / bh);
    const hw = Math.max(2, Math.round(cw / 2));
    const hh = Math.max(2, Math.round(ch / 2));
    this.halfRT.setSize(hw, hh);
    const qw = Math.max(2, Math.round(cw / 4));
    const qh = Math.max(2, Math.round(ch / 4));
    this.bloomA.setSize(qw, qh);
    this.bloomB.setSize(qw, qh);
    this.bloomTexel.set(1 / qw, 1 / qh);
    const cu = this.compMat.uniforms;
    cu.uSceneTexel.value.set(1 / bw, 1 / bh);
    cu.uSS.value = bw / cw;
    cu.uRes.value.set(cw, ch);
    cu.uSharpen.value = ss >= 1.5 ? 0.22 : this.cpr >= 1.75 ? 0.12 : 0.26;
    this.px.value = (bw / cw) * this.cpr;
    // Resizing clears the canvas: while held, draw one frame so it is not left blank.
    if (this.hold) {
      this.hold = false;
      this.update(0);
      this.hold = true;
    }
  }

  // ---------------------------------------------------------------- Inputs

  /** Place on the flight path (world units) and distance from Earth (km), from the scroll. */
  setTravel(s, km) {
    this.sTarget = s;
    this.km = km;
  }

  /** Pointer position in 0..1 page coordinates (y down). */
  setPointer(x, y) {
    this.pointer.x = x;
    this.pointer.y = y;
  }

  /** A burst of stardust where the visitor clicks, at 0..1 coordinates. */
  burst(x, y, n = 60) {
    const D = this.sparkData;
    const cam = this.camera;
    const v = tmpB.set(x * 2 - 1, -(y * 2 - 1), 0.5).unproject(cam).sub(cam.position).normalize();
    const dist = 7 + Math.random() * 2;
    for (let i = 0; i < n; i++) {
      const j = D.next;
      D.next = (D.next + 1) % D.n;
      D.pos[j * 3] = cam.position.x + v.x * dist;
      D.pos[j * 3 + 1] = cam.position.y + v.y * dist;
      D.pos[j * 3 + 2] = cam.position.z + v.z * dist;
      const a = Math.random() * Math.PI * 2;
      const b = Math.acos(Math.random() * 2 - 1);
      const sp = 0.8 + Math.random() * 2.6;
      D.vel[j * 3] = Math.sin(b) * Math.cos(a) * sp;
      D.vel[j * 3 + 1] = Math.cos(b) * sp;
      D.vel[j * 3 + 2] = Math.sin(b) * Math.sin(a) * sp;
      D.max[j] = D.life[j] = 1.2 + Math.random() * 1.6;
      D.size[j] = 16 + Math.random() * 28;
    }
  }

  /** Switch to free flight from wherever the camera is now. */
  enterExplore() {
    const ex = this.ex;
    const cam = this.camera;
    ex.pos.copy(cam.position);
    ex.yaw = ex.yawT = cam.rotation.y;
    ex.pitch = ex.pitchT = cam.rotation.x;
    ex.roll = 0;
    ex.vel.set(0, 0, 0);
    ex.f = ex.s = ex.u = 0;
    ex.target = null;
    this.mode = 'explore';
    this.blend = this.blendT = 1;
  }

  /** Fly back to the page's camera path. */
  exitExplore() {
    if (this.mode !== 'explore') return;
    const ex = this.ex;
    ex.yaw = ex.yawT = this.lastScrollYaw + wrapAngle(ex.yaw - this.lastScrollYaw);
    ex.target = null;
    ex.vel.set(0, 0, 0);
    this.mode = 'scroll';
    this.blendT = 0;
  }

  /** Turn the explore camera (radians). */
  look(dx, dy) {
    const ex = this.ex;
    ex.target = null;
    ex.yawT += dx;
    ex.pitchT = clamp(ex.pitchT + dy, -1.4, 1.4);
  }

  /** Held movement: forward, sideways, up, each -1..1. */
  move(f, s, u) {
    const ex = this.ex;
    if (f || s || u) ex.target = null;
    if (!ex.target) {
      ex.f = f;
      ex.s = s;
      ex.u = u;
    }
  }

  /** A short push forward or back along the view, from the wheel. */
  impulse(d) {
    const ex = this.ex;
    ex.target = null;
    tmpA.set(-Math.sin(ex.yaw) * Math.cos(ex.pitch), Math.sin(ex.pitch), -Math.cos(ex.yaw) * Math.cos(ex.pitch));
    ex.vel.addScaledVector(tmpA, d);
    if (ex.vel.length() > 30) ex.vel.setLength(30);
  }

  /** Fly to a point on autopilot, or stop with null. Calls onArrive when there. */
  guideTo(pos) {
    this.ex.target = pos ? [...pos] : null;
    if (!pos) this.ex.f = 0;
  }

  get guiding() {
    return !!this.ex.target;
  }

  // ---------------------------------------------------------------- Read-outs for the HUD

  #screen(v, out) {
    const cam = this.camera;
    tmpC.copy(v).project(cam);
    out.sx = (tmpC.x + 1) / 2;
    out.sy = (1 - tmpC.y) / 2;
    tmpA.copy(v).sub(cam.position);
    out.dist = tmpA.length();
    out.dx = tmpA.x;
    out.dy = tmpA.y;
    out.dz = tmpA.z;
    cam.getWorldDirection(tmpB);
    out.front = tmpA.dot(tmpB) > 0 && Math.abs(tmpC.x) < 1.15 && Math.abs(tmpC.y) < 1.15;
    return out;
  }

  /** Screen position (0..1), distance and offset of every beacon. */
  beaconScreen(out) {
    this.beacons.forEach((b, i) => this.#screen(b.pos, (out[i] ||= {})));
    return out;
  }

  /** Screen positions of the bodies worth labelling, with their on-screen radius (0..1 of height). */
  bodyScreen(out) {
    const list = [
      ...this.bodies.map((b) => [b.key, b.group.position, b.r * b.k]),
      ['comet', this.cometHead, 1],
      ['belt', this.beltCenter, 0],
    ];
    out.length = list.length;
    const k = 1 / (2 * Math.tan((this.camera.fov * DEG) / 2));
    list.forEach(([key, pos, r], i) => {
      const o = (out[i] ||= {});
      o.key = key;
      this.#screen(pos, o);
      o.rad = o.dist > r ? (r / Math.sqrt(o.dist * o.dist - r * r)) * k : 1;
    });
    return out;
  }

  // ---------------------------------------------------------------- Simulation

  /** Nearest place on the route to a point (path parameter s). */
  #nearestS(p) {
    let best = 0;
    let bd = Infinity;
    for (let s = EXPLORE.sMin; s <= EXPLORE.sMax; s += 1) {
      const d = this.path.at(s, tmpC).distanceToSquared(p);
      if (d < bd) { bd = d; best = s; }
    }
    for (let s = best - 1; s <= best + 1; s += 0.1) {
      const d = this.path.at(s, tmpC).distanceToSquared(p);
      if (d < bd) { bd = d; best = s; }
    }
    return best;
  }

  #stepExplore(dt) {
    const ex = this.ex;
    if (ex.target) {
      // Autopilot: thrust straight at the target and turn to face it on the way.
      tmpA.set(ex.target[0] - ex.pos.x, ex.target[1] - ex.pos.y, ex.target[2] - ex.pos.z);
      const dist = tmpA.length();
      if (dist < 5) {
        ex.target = null;
        this.onArrive?.();
      } else {
        const wantYaw = Math.atan2(-tmpA.x, -tmpA.z);
        const wantPitch = clamp(Math.atan2(tmpA.y, Math.hypot(tmpA.x, tmpA.z)), -1.1, 1.1);
        const k = Math.min(1, dt * 2.2);
        ex.yawT += wrapAngle(wantYaw - ex.yawT) * k;
        ex.pitchT += (wantPitch - ex.pitchT) * k;
        const thrust = Math.min(1, dist / 16 + 0.25) * 22;
        ex.vel.addScaledVector(tmpA.multiplyScalar(1 / dist), thrust * dt);
      }
      ex.f = ex.s = ex.u = 0;
    }
    const k = 1 - Math.exp(-dt * 9);
    const turn = ex.yawT - ex.yaw;
    ex.yaw += turn * k;
    ex.pitch += (ex.pitchT - ex.pitch) * k;
    const cp = Math.cos(ex.pitch);
    const fwd = tmpA.set(-Math.sin(ex.yaw) * cp, Math.sin(ex.pitch), -Math.cos(ex.yaw) * cp);
    const right = tmpB.set(Math.cos(ex.yaw), 0, -Math.sin(ex.yaw));
    const acc = 18;
    ex.vel.addScaledVector(fwd, ex.f * acc * dt).addScaledVector(right, ex.s * acc * 0.75 * dt);
    ex.vel.y += ex.u * acc * 0.75 * dt;
    // There is no drag in space, but the craft's thrusters cancel drift so it stays easy to steer.
    ex.vel.multiplyScalar(Math.exp(-dt * 1.3));
    ex.pos.addScaledVector(ex.vel, dt);
    // Keep clear of Earth, the planets and the spacecraft.
    for (const sp of this.spheres) {
      const min = sp.r * 1.08 + 1.2;
      tmpC.copy(ex.pos).sub(sp.c);
      const d = tmpC.length();
      if (d < min && d > 1e-6) {
        tmpC.multiplyScalar(1 / d);
        ex.pos.copy(sp.c).addScaledVector(tmpC, min);
        const vn = ex.vel.dot(tmpC);
        if (vn < 0) ex.vel.addScaledVector(tmpC, -vn);
      }
    }
    // Stay within reach of the route.
    const s = this.#nearestS(ex.pos);
    ex.sNear = s;
    const onPath = this.path.at(s, tmpC);
    const off = ex.pos.distanceTo(onPath);
    if (off > EXPLORE.radius) ex.pos.lerp(onPath, (off - EXPLORE.radius) / off);
    ex.roll += (-ex.vel.dot(right) * 0.02 - turn * 0.3 - ex.roll) * k;
  }

  // Where the sun is on screen and how much of it is in view, for the lens flare.
  #sunScreen() {
    const cam = this.camera;
    tmpA.copy(cam.position).addScaledVector(SUN_DIR, 800).project(cam);
    const cu = this.compMat.uniforms;
    cu.uSun.value.set((tmpA.x + 1) / 2, (tmpA.y + 1) / 2);
    let vis = tmpA.z < 1 ? 1 - smooth(0.95, 1.25, Math.max(Math.abs(tmpA.x), Math.abs(tmpA.y))) : 0;
    if (vis > 0) {
      for (const sp of this.spheres) {
        tmpB.copy(sp.c).sub(cam.position);
        const d = tmpB.length();
        if (d <= sp.r) continue;
        const angR = Math.asin(sp.r / d);
        const ang = Math.acos(clamp(tmpB.dot(SUN_DIR) / d, -1, 1));
        vis *= smooth(angR - 0.004, angR + 0.012, ang);
      }
    }
    cu.uSunVis.value = vis;
  }

  update(dt) {
    // While a project sheet covers the view the last frame is kept: the blur behind the
    // sheet then costs nothing, and the GPU is free to keep the sheet itself smooth.
    if (!this.enabled || this.hold || !this.renderer) return;
    const r = this.renderer;
    const realDt = Math.min(dt, 1 / 20);
    dt = realDt;
    this.time += dt * (this.reducedMotion ? 0.25 : 1);
    const t = this.time;
    this.common.uTime.value = t;
    const cam = this.camera;
    const p = this.pointer;

    // Scroll camera: follows the page with a little lag, like a craft easing to a stop.
    this.s += (this.sTarget - this.s) * (1 - Math.exp(-dt * 4));
    p.sx += (p.x - 0.5 - p.sx) * (1 - Math.exp(-dt * 3));
    p.sy += (p.y - 0.5 - p.sy) * (1 - Math.exp(-dt * 3));
    const s = this.s;
    this.path.at(s, tmpA);
    let x = tmpA.x;
    let y = tmpA.y + Math.sin(t * 0.21) * 0.06;
    let z = tmpA.z;
    let yaw = yawAt(s) - p.sx * 0.07 + Math.sin(t * 0.07) * 0.008;
    let pitch = pitchAt(s) - p.sy * 0.045;
    let roll = Math.sin(t * 0.13) * 0.004;
    this.lastScrollYaw = yaw;

    // Free flight, blended in on entry and out again on exit.
    if (this.mode === 'explore') this.#stepExplore(dt);
    this.blend += (this.blendT - this.blend) * (1 - Math.exp(-dt * 1.6));
    if (this.blendT === 0 && this.blend < 0.002) this.blend = 0;
    const b = this.blend;
    let sNow = s;
    if (b > 0) {
      const ex = this.ex;
      const e = b * b * (3 - 2 * b);
      x = lerp(x, ex.pos.x, e);
      y = lerp(y, ex.pos.y, e);
      z = lerp(z, ex.pos.z, e);
      pitch = lerp(pitch, ex.pitch, e);
      yaw = lerp(yaw, ex.yaw, e);
      roll = lerp(roll, ex.roll, e);
      if (this.mode === 'explore' && ex.sNear !== undefined) sNow = ex.sNear;
    }
    cam.position.set(x, y, z);
    cam.rotation.set(pitch, yaw, roll);
    cam.updateMatrixWorld();

    const v = this.view;
    v.x = x; v.y = y; v.z = z; v.yaw = yaw; v.pitch = pitch; v.s = sNow;
    v.speed = this.mode === 'explore' ? this.ex.vel.length() : 0;

    // Camera velocity, smoothed, stretches the dust into streaks.
    if (dt > 0) {
      tmpA.copy(cam.position).sub(this.prevCam).multiplyScalar(1 / dt);
      if (tmpA.length() > 400) tmpA.set(0, 0, 0);
      this.vel.lerp(tmpA, 1 - Math.exp(-dt * 6));
    }
    this.prevCam.copy(cam.position);
    this.dustUniforms.uVel.value.copy(this.vel);
    this.dustUniforms.uStreak.value = this.reducedMotion ? 0 : smooth(2.5, 24, this.vel.length()) * 0.55;
    this.streaks.visible = this.dustUniforms.uStreak.value > 0.004;

    this.sky.position.copy(cam.position);
    for (const body of this.bodies) {
      body.mesh.rotation.y = t * body.spin;
      if (body === this.earth) continue;
      const d = cam.position.distanceTo(body.pos);
      const k = nearScale(d, body.near, body.s - sNow, body.appear);
      body.k = k;
      body.group.scale.setScalar(k);
      body.u.uRadius.value = body.r * k;
      // Smaller than about half a pixel: not drawn at all.
      body.group.visible = (body.r * k) / d > 0.0004;
    }
    {
      const k = nearScale(cam.position.distanceTo(this.cometHead), COMET.near, COMET.s - sNow, COMET.appear);
      this.nucleus.visible = k > 0.002;
      for (const part of this.cometParts) {
        part.u.uBright.value = part.bright * Math.min(1, k * 1.5);
        if (part.len) {
          part.u.uLen.value = part.len * k;
          part.u.uWidth.value = part.width * k;
        } else part.u.uSize.value = part.size * k;
      }
    }
    // Earth and its glow only while they can be seen.
    this.earth.group.visible = sNow < 70;
    this.#sunScreen();
    this.sun.visible = this.compMat.uniforms.uSunVis.value > 0.001 || sNow < 60;
    this.beaconVis.value = smooth(0.3, 0.95, b);
    this.beaconGroup.visible = this.beaconVis.value > 0.01;

    // Stardust from clicks.
    const D = this.sparkData;
    const drag = Math.exp(-dt * 2.2);
    let live = false;
    for (let i = 0; i < D.n; i++) {
      if (D.life[i] <= 0) { D.alpha[i] = 0; continue; }
      live = true;
      D.life[i] -= dt;
      for (let c = 0; c < 3; c++) {
        D.vel[i * 3 + c] *= drag;
        D.pos[i * 3 + c] += D.vel[i * 3 + c] * dt;
      }
      const k = Math.max(0, D.life[i] / D.max[i]);
      D.alpha[i] = Math.pow(k, 1.4) * Math.min(1, (1 - k) * 10);
    }
    const sg = this.sparks.geometry.attributes;
    sg.position.needsUpdate = sg.aAlpha.needsUpdate = sg.aSize.needsUpdate = true;
    this.sparks.visible = live;

    // 1) The scene, supersampled, into an offscreen half-float target.
    r.setRenderTarget(this.sceneRT);
    r.render(this.scene, cam);

    // 2) Bloom: bright parts at half size, averaged to quarter size, blurred twice.
    const bu = this.brightMat.uniforms;
    bu.uTex.value = this.sceneRT.texture;
    bu.uSrcTexel.value.copy(this.sceneTexel);
    bu.uSpread.value = this.ssNow * 0.5;
    bu.uThreshold.value = 0.8;
    this.#pass(this.brightMat, this.halfRT);
    bu.uTex.value = this.halfRT.texture;
    bu.uSrcTexel.value.set(1 / this.halfRT.width, 1 / this.halfRT.height);
    bu.uSpread.value = 0.5;
    bu.uThreshold.value = -1;
    this.#pass(this.brightMat, this.bloomA);
    const bl = this.blurMat.uniforms;
    for (const spread of [1, 2.6]) {
      bl.uTex.value = this.bloomA.texture;
      bl.uDir.value.set(this.bloomTexel.x * spread, 0);
      this.#pass(this.blurMat, this.bloomB);
      bl.uTex.value = this.bloomB.texture;
      bl.uDir.value.set(0, this.bloomTexel.y * spread);
      this.#pass(this.blurMat, this.bloomA);
    }

    // 3) Filter down to the screen.
    const cu = this.compMat.uniforms;
    cu.uScene.value = this.sceneRT.texture;
    cu.uBloom.value = this.bloomA.texture;
    this.#pass(this.compMat, null);

    this.#adapt(realDt);
  }

  // Step the supersampling down if frames are consistently slow, never below the screen's
  // own resolution.
  #adapt(dt) {
    const f = this.frameTimes;
    if (this.time < 3) return;
    f.push(dt);
    if (f.length < 90) return;
    const avg = f.reduce((a, b) => a + b, 0) / f.length;
    f.length = 0;
    if (avg > 1 / 50 && this.ss > 1.001) {
      this.ss = Math.max(1, this.ss - 0.25);
      this.resize();
    }
  }

  dispose() {
    this.enabled = false;
    this.renderer?.dispose();
  }
}

function tick() {
  return new Promise((res) => requestAnimationFrame(() => res()));
}
