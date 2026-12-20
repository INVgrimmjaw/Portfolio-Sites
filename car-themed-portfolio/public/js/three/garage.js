// The garage: a dark studio with a glossy floor, the hero sports car on a turntable and two
// more parked in the shadows. The page scroll drives the camera through a set of keyframes
// (front three-quarter, side profile, a high chase view while the projects slide, rear
// three-quarter, head-on) and the scroll speed spins the wheels and streams the lane lines.
//
// The car is "Car Concept" by Eric Chadwick, Darmstadt Graphics Group (CC BY 4.0), from the
// Khronos glTF Sample Assets. Its Khronos logos are removed at load and its licence plate is
// redrawn; see #prepareMaterials.

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';
import { Reflector } from 'three/addons/objects/Reflector.js';

const DEG = Math.PI / 180;
const MODEL = '/models/car-concept/CarConcept.gltf';
const BG = new THREE.Color(0.0105, 0.0112, 0.0135); // linear; the floor fades into this

/** Paint choices: the model's three factory variants, then custom colours on its clearcoat. */
export const PAINTS = [
  { id: 'carmine', name: 'Carmine Candy', variant: 'Carmine Candy', swatch: '#9b0f16' },
  { id: 'pearl', name: 'Pearly Swirly', variant: 'Pearly Swirly', swatch: 'linear-gradient(135deg, #fbf8ff, #d5e6ff 45%, #ffd9ef)' },
  { id: 'graphite', name: 'Torched Graphite', variant: 'Torched Graphite', swatch: '#2b2d33' },
  { id: 'yellow', name: 'Racing Yellow', variant: 'Carmine Candy', color: '#f5b800', swatch: '#f5b800' },
  { id: 'papaya', name: 'Papaya Orange', variant: 'Carmine Candy', color: '#ff5f00', swatch: '#ff5f00' },
  { id: 'blue', name: 'Electric Blue', variant: 'Carmine Candy', color: '#0a47e0', swatch: '#0a47e0' },
  { id: 'green', name: 'Acid Green', variant: 'Carmine Candy', color: '#46d11f', swatch: '#46d11f' },
];

/*
 * Camera keyframes along the page. s: 0 home, 1 about, 2 projects start, 3 projects end,
 * 4 problem solving, 5 contact. az is the camera's angle around the car (0 = head-on,
 * 90 = the car's right side), el its height in degrees, dist in metres, ty the height it
 * looks at, shift how far right of the content column the car sits (a fraction of the
 * column's width), and ring/road/tail/head the floor and light effects.
 */
const KEYS = [
  { az: 36, el: 8, dist: 10, ty: 0.55, fov: 30, shift: 0.22, ring: 1, road: 0, tail: 0, head: 0 },
  { az: 90, el: 3, dist: 12, ty: 1.6, fov: 28, shift: 0.2, ring: 0.5, road: 0, tail: 0, head: 0 },
  { az: 128, el: 17, dist: 10.5, ty: 1.35, fov: 30, shift: 0, ring: 0, road: 1, tail: 0.3, head: 0 },
  { az: 205, el: 15, dist: 10.2, ty: 1.3, fov: 30, shift: 0, ring: 0, road: 1, tail: 0.6, head: 0 },
  { az: 222, el: 8, dist: 7.6, ty: 0.6, fov: 30, shift: 0.2, ring: 0.3, road: 0, tail: 1, head: 0 },
  { az: 352, el: 4, dist: 8.4, ty: 1.05, fov: 30, shift: 0.22, ring: 0.7, road: 0, tail: 0, head: 1 },
];
const MOBILE_KEYS = { shift: 0, dist: 1.32, ty: 0.25 };

const smooth = (t) => t * t * (3 - 2 * t);
const lerp = (a, b, t) => a + (b - a) * t;
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
function lerpAngle(a, b, t) {
  const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
  return a + d * t;
}

/* ---------------------------------------------------------------- Shaders */
const domeVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;
// The studio beyond the floor: graphite walls with a faint cool haze along the horizon, the
// light bars the paint reflects, and speed streaks that run while the car is moving.
const domeFrag = /* glsl */ `
uniform float uDrive;
uniform float uRoad;
uniform vec3 uBg;
varying vec3 vDir;
float hash(float n) { return fract(sin(n) * 43758.5453); }
void main() {
  vec3 d = normalize(vDir);
  float h = d.y;
  float az = atan(d.x, d.z);
  vec3 col = mix(uBg * 2.0, uBg * 0.7, smoothstep(-0.05, 0.55, h));
  float hz = h * 6.0;
  col += vec3(0.55, 0.6, 0.7) * exp(-hz * hz) * 0.02;
  // Light bars on the studio walls, the same ones the car's paint reflects.
  float bar = smoothstep(0.012, 0.0, abs(h - 0.34)) * smoothstep(0.0, 0.25, abs(sin(az * 2.0)));
  col += vec3(0.9, 0.92, 1.0) * bar * 0.5;
  float low = smoothstep(0.006, 0.0, abs(h - 0.11)) * step(0.55, fract(az * 1.2732));
  col += vec3(0.8, 0.88, 1.0) * low * 0.1;
  // Speed streaks: short horizontal lines that slide past while the car moves.
  float row = floor(h * 120.0);
  float on = step(0.82, hash(row * 7.31)) * smoothstep(0.0, 0.06, h) * smoothstep(0.42, 0.1, h);
  float u = fract(az * 0.32 + uDrive * (0.004 + hash(row) * 0.006) + hash(row * 3.7));
  float streak = smoothstep(0.0, 0.02, u) * smoothstep(0.16, 0.04, u) * on;
  float rowF = fract(h * 120.0);
  streak *= smoothstep(0.5, 0.15, abs(rowF - 0.5));
  col += vec3(1.0, 0.9, 0.85) * streak * 0.35 * uRoad;
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

const floorVert = /* glsl */ `
uniform mat4 textureMatrix;
varying vec4 vUv;
varying vec3 vWorld;
#include <common>
#include <logdepthbuf_pars_vertex>
void main() {
  vUv = textureMatrix * vec4(position, 1.0);
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
  #include <logdepthbuf_vertex>
}
`;
// A polished dark floor: a softened mirror image of the car, 2 m tiles, the turntable's red
// ring, a contact shadow under the car, headlight pools ahead and a red glow behind, and lane
// lines that stream past in the car's frame while it drives.
const floorFrag = /* glsl */ `
uniform vec3 color;
uniform sampler2D tDiffuse;
uniform vec2 uTexel;
uniform vec4 uCar;
uniform float uRing;
uniform float uRoad;
uniform float uDrive;
uniform float uHead;
uniform float uTail;
uniform vec3 uBg;
varying vec4 vUv;
varying vec3 vWorld;
#include <logdepthbuf_pars_fragment>
float rbox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float g2(float x, float w) { float t = x / w; return exp(-t * t); }
void main() {
  #include <logdepthbuf_fragment>
  vec2 w = vWorld.xz;
  float r = length(w);
  vec2 dd = w - uCar.xy;
  vec2 L = vec2(dd.x * uCar.z - dd.y * uCar.w, dd.x * uCar.w + dd.y * uCar.z);

  vec2 uv = vUv.xy / vUv.w;
  float b = 1.2 + 3.5 * smoothstep(1.0, 7.0, length(L));
  vec3 refl = texture2D(tDiffuse, uv).rgb * 0.36;
  refl += texture2D(tDiffuse, uv + vec2(b, 0.0) * uTexel).rgb * 0.16;
  refl += texture2D(tDiffuse, uv - vec2(b, 0.0) * uTexel).rgb * 0.16;
  refl += texture2D(tDiffuse, uv + vec2(0.0, b) * uTexel).rgb * 0.16;
  refl += texture2D(tDiffuse, uv - vec2(0.0, b) * uTexel).rgb * 0.16;

  vec3 col = color;
  vec2 cell = w / 2.0;
  vec2 gd = abs(fract(cell - 0.5) - 0.5) / max(fwidth(cell), vec2(1e-4));
  float grid = 1.0 - min(min(gd.x, gd.y), 1.0);
  col += vec3(0.018) * grid * smoothstep(26.0, 4.0, r) * (1.0 - uRoad);
  col += refl * mix(0.7, 0.22, smoothstep(2.0, 16.0, r));

  float ringD = r - 3.4;
  col += vec3(1.0, 0.1, 0.06) * (g2(ringD, 0.022) * 2.2 + g2(ringD, 0.3) * 0.05) * uRing;
  float ring2 = r - 3.65;
  col += vec3(1.0, 0.35, 0.2) * g2(ring2, 0.01) * 0.5 * uRing;

  float ax = abs(L.x);
  float far = smoothstep(46.0, 8.0, abs(L.y));
  float dash = step(0.45, fract((L.y + uDrive) / 6.0));
  float lanes = g2(ax - 2.9, 0.05) * 0.8 + g2(ax - 6.3, 0.07) * dash;
  col += vec3(0.95, 0.95, 1.0) * lanes * far * 0.2 * uRoad;
  float kerb = g2(ax - 9.4, 0.25) * step(0.5, fract((L.y + uDrive) / 2.0));
  col += vec3(1.0, 0.12, 0.08) * kerb * far * 0.12 * uRoad;

  float sd = rbox(L, vec2(0.93, 2.2), 0.4);
  float shade = (1.0 - smoothstep(-0.4, 0.6, sd)) * 0.72 + (1.0 - smoothstep(-0.7, 0.0, sd)) * 0.22;
  col *= 1.0 - shade;

  float z = L.y - 2.25;
  float spread = 0.55 + max(z, 0.0) * 0.38;
  float pool = step(0.0, z) * exp(-L.x * L.x / (2.0 * spread * spread)) * g2(z - 3.2, 4.2);
  col += vec3(0.75, 0.86, 1.0) * pool * 0.32 * uHead;
  float zb = -L.y - 2.2;
  float tail = step(0.0, zb) * g2(zb, 1.1) * g2(L.x, 1.2);
  col += vec3(1.0, 0.05, 0.03) * tail * 0.4 * uTail;

  col = mix(col, uBg, smoothstep(16.0, 46.0, r));
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

/* ---------------------------------------------------------------- Studio lighting */
// The environment the paint reflects: a dark box with a big overhead softbox and long light
// strips down each side, which draw the clean horizontal highlights along the car's flanks.
function buildStudio() {
  const s = new THREE.Scene();
  const room = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshBasicMaterial({ color: 0x0d0e11, side: THREE.BackSide }));
  room.scale.set(44, 18, 44);
  room.position.y = 8;
  s.add(room);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(44, 44), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.012, 0.012, 0.014) }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -0.98;
  s.add(floor);
  const panel = (w, h, pos, rot, k, tint = [1, 1, 1]) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ color: new THREE.Color(tint[0] * k, tint[1] * k, tint[2] * k), side: THREE.DoubleSide }),
    );
    m.position.set(...pos);
    m.rotation.set(...rot);
    s.add(m);
  };
  panel(13, 5.5, [0, 14, 0], [Math.PI / 2, 0, 0], 5.5);
  panel(30, 0.7, [-15, 5.2, 0], [0, Math.PI / 2, 0], 7);
  panel(30, 0.7, [15, 5.2, 0], [0, -Math.PI / 2, 0], 7);
  panel(30, 0.35, [-15, 2.1, 0], [0, Math.PI / 2, 0], 2.6);
  panel(30, 0.35, [15, 2.1, 0], [0, -Math.PI / 2, 0], 2.6);
  panel(30, 0.6, [0, 5.2, -15], [0, 0, 0], 5);
  panel(30, 0.6, [0, 5.2, 15], [0, Math.PI, 0], 5);
  panel(9, 4, [-11, 7, 11], [0, Math.PI * 0.75, 0], 1.6, [1, 0.62, 0.38]);
  panel(9, 4, [11, 7, -11], [0, -Math.PI * 0.25, 0], 1.2, [0.55, 0.75, 1]);
  panel(30, 0.25, [0, 0.7, -15], [0, 0, 0], 3, [1, 0.12, 0.06]);
  return s;
}

/* ---------------------------------------------------------------- The garage */
export class Garage {
  constructor(canvas, { quality = 'high', adaptive = true, onProgress = () => {} } = {}) {
    this.canvas = canvas;
    this.quality = quality;
    this.adaptive = adaptive;
    this.onProgress = onProgress;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', alpha: false });
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.NeutralToneMapping;
    renderer.toneMappingExposure = 1.0;
    this.renderer = renderer;

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(30, 1, 0.1, 400);
    this.camera.layers.enable(1);

    this.state = {
      s: 0, speed: 0, drive: 0, accel: 0, turn: 0, yaw: 0, pitch: 0,
      paint: 'carmine', lightsUser: false, doors: false, doorT: 0, spin: true, headT: 0,
      sideW: 0, contentW: 1, mobile: false,
    };
    this.cam = { az: KEYS[0].az, el: KEYS[0].el, dist: KEYS[0].dist, ty: KEYS[0].ty, fov: KEYS[0].fov, shift: KEYS[0].shift };
    this.fx = { ring: 1, road: 0, tail: 0, head: 0 };
    this.wheels = [];
    this.steer = [];
    this.doors = [];
    this.lastFrame = performance.now();
    this.frameTimes = [];
    this.tmp = { target: new THREE.Vector3(), q: new THREE.Quaternion(), x: new THREE.Vector3(1, 0, 0) };

    this.#buildWorld();
    this.resize();
  }

  /* ------------------------------------------------------------ World */
  #buildWorld() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const studio = buildStudio();
    this.envRT = pmrem.fromScene(studio, 0.035);
    this.scene.environment = this.envRT.texture;
    studio.traverse((o) => { o.geometry?.dispose(); o.material?.dispose(); });
    pmrem.dispose();

    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(120, 48, 24),
      new THREE.ShaderMaterial({
        vertexShader: domeVert,
        fragmentShader: domeFrag,
        uniforms: { uDrive: { value: 0 }, uRoad: { value: 0 }, uBg: { value: BG } },
        side: THREE.BackSide,
        depthWrite: false,
      }),
    );
    dome.renderOrder = -1;
    dome.frustumCulled = false;
    this.dome = dome;
    this.scene.add(dome);

    const key = new THREE.DirectionalLight(0xffffff, 1.1);
    key.position.set(5, 9, 7);
    this.scene.add(key);

    const scale = this.quality === 'high' ? 0.5 : 0.33;
    const shader = {
      name: 'GarageFloor',
      uniforms: {
        color: { value: new THREE.Color(0.017, 0.018, 0.021) },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
        uTexel: { value: new THREE.Vector2(1 / 512, 1 / 512) },
        uCar: { value: new THREE.Vector4(0, 0, 1, 0) },
        uRing: { value: 1 },
        uRoad: { value: 0 },
        uDrive: { value: 0 },
        uHead: { value: 0 },
        uTail: { value: 0 },
        uBg: { value: BG },
      },
      vertexShader: floorVert,
      fragmentShader: floorFrag,
    };
    this.reflScale = scale;
    // Reflector writes its colour option into the colour uniform, so the floor tint goes here.
    const floor = new Reflector(new THREE.PlaneGeometry(140, 140), {
      color: new THREE.Color(0.017, 0.018, 0.021), textureWidth: 512, textureHeight: 512, clipBias: 0.002, shader, multisample: 0,
    });
    floor.rotation.x = -Math.PI / 2;
    this.floor = floor;
    this.scene.add(floor);
    // The mirror pass draws only layer 0: the parked cars stay out of it.
    floor.getReflectionCamera(this.camera).layers.set(0);
  }

  /* ------------------------------------------------------------ Loading */
  async load() {
    const manager = new THREE.LoadingManager();
    manager.onProgress = (_url, done, total) => this.onProgress(done / Math.max(total, 1));
    const draco = new DRACOLoader(manager).setDecoderPath('/vendor/three/addons/libs/draco/gltf/');
    const ktx2 = new KTX2Loader(manager).setTranscoderPath('/vendor/three/addons/libs/basis/').detectSupport(this.renderer);
    const loader = new GLTFLoader(manager).setDRACOLoader(draco).setKTX2Loader(ktx2);
    const gltf = await loader.loadAsync(MODEL);
    this.gltf = gltf;
    this.parser = gltf.parser;

    const ext = gltf.userData.gltfExtensions?.KHR_materials_variants;
    this.variantNames = ext ? ext.variants.map((v) => v.name) : [];
    const idx = new Set();
    gltf.scene.traverse((o) => {
      o.userData.gltfExtensions?.KHR_materials_variants?.mappings.forEach((m) => idx.add(m.material));
    });
    this.variantMats = new Map();
    await Promise.all([...idx].map(async (i) => this.variantMats.set(i, await this.parser.getDependency('material', i))));

    const car = gltf.scene;
    this.#prepareMaterials(car);
    this.#rigCar(car);
    this.car = new THREE.Group();
    this.car.add(car);
    this.scene.add(this.car);

    // Two more parked back in the dark, in the other factory paints. They sit outside the
    // camera's orbit, show above the hero car's roofline in the opening view and either side
    // of it at the pit stop, and never sit behind the headline.
    if (this.quality === 'high') {
      this.parked = [];
      for (const [variant, pos, yaw] of [
        ['Pearly Swirly', [-5.4, -12.1], 60],
        ['Torched Graphite', [4.8, -12.5], -55],
      ]) {
        const c = car.clone(true);
        this.#applyVariant(c, variant);
        this.#dim(c);
        c.traverse((o) => o.layers.set(1));
        const g = new THREE.Group();
        g.add(c);
        g.position.set(pos[0], 0, pos[1]);
        g.rotation.y = yaw * DEG;
        this.scene.add(g);
        this.parked.push(g);
      }
    }
    this.setPaint(this.state.paint);
    draco.dispose();
    ktx2.dispose();
    this.renderer.compile(this.scene, this.camera);
    return this;
  }

  // Logos off, cheap glass, the light materials found, and a new licence plate.
  #prepareMaterials(root) {
    const seen = new Set();
    const fix = (m) => {
      if (!m || seen.has(m)) return;
      seen.add(m);
      const usesLogo = (t) => t && t.source && this.logoSource && t.source === this.logoSource;
      if (usesLogo(m.emissiveMap)) {
        m.emissiveMap = null;
        m.emissive?.setRGB(0, 0, 0);
        m.needsUpdate = true;
      }
      if (m.name === 'Glass') {
        // Transmission would cost a second render of the scene for each pass; tinted, blended
        // glass that reflects the studio looks the same from outside the car.
        m.transmission = 0;
        m.transparent = true;
        m.opacity = 0.32;
        m.color.setRGB(0.02, 0.022, 0.026);
        m.roughness = 0.02;
        m.metalness = 0;
        m.depthWrite = false;
        m.needsUpdate = true;
      }
      if (m.name === 'Headlight') this.headMat = m;
      if (m.name === 'Brakelight') this.tailMat = m;
    };
    // The logo texture is the one the licence plate uses as its colour.
    root.traverse((o) => {
      if (o.isMesh && o.material?.name === 'License') this.logoSource = o.material.map?.source;
    });
    root.traverse((o) => {
      if (!o.isMesh) return;
      fix(o.material);
      if (o.material?.name === 'License') o.material = this.#plateMaterial(o);
    });
    this.variantMats.forEach(fix);
    this.headBase = this.headMat?.emissiveIntensity ?? 10;
    this.tailBase = this.tailMat?.emissiveIntensity ?? 2;
    // A custom paint: a copy of the factory clearcoat with its colour replaceable.
    const carmine = [...this.variantMats.values()].find((m) => m.name === 'Paint 1 Carmine');
    this.customPaint = carmine ? carmine.clone() : new THREE.MeshPhysicalMaterial({ clearcoat: 1, roughness: 0.25 });
    this.customPaint.name = 'Paint 1 Custom';
  }

  // The plate is redrawn on a canvas mapped over the plate's own UV rectangle.
  #plateMaterial(mesh) {
    const uv = mesh.geometry.attributes.uv;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (let i = 0; i < uv.count; i++) {
      const u = uv.getX(i), v = uv.getY(i);
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const c = document.createElement('canvas');
    c.width = 512;
    c.height = 128;
    const x = c.getContext('2d');
    x.fillStyle = '#f2f2ee';
    x.fillRect(0, 0, 512, 128);
    x.fillStyle = '#d61f1f';
    x.fillRect(0, 0, 54, 128);
    x.fillStyle = '#fff';
    x.font = '700 30px system-ui, sans-serif';
    x.textAlign = 'center';
    x.textBaseline = 'middle';
    x.fillText('IN', 27, 64);
    x.fillStyle = '#111';
    x.font = '800 74px system-ui, sans-serif';
    x.fillText('A·ANAND', 284, 68);
    x.strokeStyle = '#111';
    x.lineWidth = 6;
    x.strokeRect(3, 3, 506, 122);
    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.flipY = false;
    tex.anisotropy = 4;
    const du = Math.max(u1 - u0, 1e-6), dv = Math.max(v1 - v0, 1e-6);
    tex.repeat.set(1 / du, 1 / dv);
    tex.offset.set(-u0 / du, -v0 / dv);
    return new THREE.MeshStandardMaterial({ map: tex, roughness: 0.45, metalness: 0 });
  }

  // Wheels: rims, discs and tyres spin; the calipers stay put. Front wheels can steer.
  // Doors: the scissor doors lift about the front hinge.
  #rigCar(root) {
    root.updateMatrixWorld(true);
    for (const name of ['WheelFrontL', 'WheelFrontR', 'WheelRearL', 'WheelRearR']) {
      const wheel = root.getObjectByName(name);
      if (!wheel) continue;
      const spinner = new THREE.Group();
      [...wheel.children].forEach((ch) => { if (!/BrakePad/.test(ch.name)) spinner.add(ch); });
      wheel.add(spinner);
      // Which way this wheel's local x points in the car's frame decides the spin sign.
      const axis = new THREE.Vector3(1, 0, 0).transformDirection(wheel.matrixWorld);
      const sign = Math.sign(axis.x) || 1;
      this.wheels.push({ spinner, sign });
      if (/Front/.test(name)) {
        const pivot = new THREE.Group();
        pivot.position.copy(wheel.position);
        wheel.parent.add(pivot);
        wheel.position.set(0, 0, 0);
        pivot.add(wheel);
        this.steer.push(pivot);
      }
    }
    for (const name of ['BodyDoorLColor1', 'BodyDoorRColor1']) {
      const d = root.getObjectByName(name);
      if (d) this.doors.push({ node: d, base: d.quaternion.clone() });
    }
  }

  // The parked cars get their own darker copies of each material: less studio reflection,
  // darker paint and their lamps off, so they read as shapes in the shadows.
  #dim(root) {
    const cache = (this.dimCache ||= new Map());
    root.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      let m = cache.get(o.material);
      if (!m) {
        m = o.material.clone();
        if ('envMapIntensity' in m) m.envMapIntensity = 0.22;
        if (m.color && !m.transparent) m.color.multiplyScalar(0.4);
        if (m.iridescence) m.iridescence = 0;
        if (m.emissiveIntensity !== undefined) m.emissiveIntensity *= 0.1;
        cache.set(o.material, m);
      }
      o.material = m;
    });
  }

  #applyVariant(root, variantName, custom = null) {
    const vi = this.variantNames.indexOf(variantName);
    root.traverse((o) => {
      const ext = o.userData.gltfExtensions?.KHR_materials_variants;
      if (!o.isMesh || !ext) return;
      if (!o.userData.originalMaterial) o.userData.originalMaterial = o.material;
      const map = ext.mappings.find((m) => m.variants.includes(vi));
      let mat = map ? this.variantMats.get(map.material) : o.userData.originalMaterial;
      if (custom && mat?.name?.startsWith('Paint 1')) mat = custom;
      o.material = mat;
    });
  }

  /* ------------------------------------------------------------ Controls */
  setPaint(id) {
    const p = PAINTS.find((x) => x.id === id) || PAINTS[0];
    this.state.paint = p.id;
    if (!this.car) return p;
    if (p.color) this.customPaint.color.set(p.color);
    this.#applyVariant(this.car, p.variant, p.color ? this.customPaint : null);
    return p;
  }
  setLights(on) { this.state.lightsUser = !!on; }
  setDoors(open) { this.state.doors = !!open; }
  setSpin(on) { this.state.spin = !!on; }

  /** Called every frame by the page: where along the story we are and how fast we move. */
  setScroll({ s, speed }) {
    this.state.s = s;
    this.state.speed = speed;
  }

  setLayout({ sideW, mobile }) {
    this.state.sideW = sideW;
    this.state.mobile = mobile;
    this.resize();
  }

  resize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = Math.max(1, Math.min(window.devicePixelRatio || 1, this.quality === 'high' ? 2 : 1.5));
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.w = w;
    this.h = h;
    this.state.contentW = Math.max(1, w - this.state.sideW);
    const rw = Math.max(256, Math.round(w * dpr * this.reflScale));
    const rh = Math.max(256, Math.round(h * dpr * this.reflScale));
    this.floor.getRenderTarget().setSize(rw, rh);
    this.floor.material.uniforms.uTexel.value.set(1 / rw, 1 / rh);
  }

  /* ------------------------------------------------------------ Frame */
  frame(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;
    const st = this.state;

    // Keyframe pose for the current story position.
    const s = Math.min(KEYS.length - 1, Math.max(0, st.s));
    const i = Math.min(KEYS.length - 2, Math.floor(s));
    const t = smooth(clamp01(s - i));
    const a = KEYS[i], b = KEYS[i + 1];
    const pose = {};
    for (const k of Object.keys(a)) pose[k] = lerp(a[k], b[k], t);
    if (st.mobile) {
      pose.shift = MOBILE_KEYS.shift;
      pose.dist *= MOBILE_KEYS.dist;
      pose.ty += MOBILE_KEYS.ty;
    }
    // Follow the pose with a little lag, so a flick of the wheel glides.
    const k = 5;
    for (const key of ['az', 'el', 'dist', 'ty', 'fov', 'shift']) this.cam[key] = damp(this.cam[key], pose[key], k, dt);
    for (const key of ['ring', 'road', 'tail', 'head']) this.fx[key] = damp(this.fx[key], pose[key], 4, dt);

    // Turntable in the opening view; the car squares up as the page moves on.
    if (st.spin && !this.reduced && s < 1) st.turn += dt * 0.16 * (1 - s);
    const homeW = 1 - smooth(clamp01(s));
    const targetYaw = lerpAngle(0, st.turn, homeW);
    st.yaw = targetYaw;

    // Driving: the scroll speed turns the wheels and streams the floor.
    const v = st.speed; // metres per second, signed
    st.accel = damp(st.accel, v, 3, dt);
    st.drive += v * dt;
    const pitch = Math.max(-1, Math.min(1, (v - st.accel) * 0.04)) * 1.2 * DEG;
    st.pitch = damp(st.pitch, pitch, 6, dt);

    if (this.car) {
      this.car.rotation.set(st.pitch, st.yaw, 0, 'YXZ');
      const roll = v * dt / 0.36;
      for (const wl of this.wheels) wl.spinner.rotation.x += roll * wl.sign;
      const steer = lerp(-15 * DEG, 0, smooth(clamp01(s * 1.2)));
      for (const p of this.steer) p.rotation.z = steer;
      st.doorT = damp(st.doorT, st.doors ? 1 : 0, 3.2, dt);
      const q = this.tmp.q.setFromAxisAngle(this.tmp.x, smooth(st.doorT) * 62 * DEG);
      for (const d of this.doors) d.node.quaternion.copy(d.base).multiply(q);
      const head = Math.max(st.lightsUser ? 1 : 0, this.fx.head);
      st.headT = damp(st.headT, head, 6, dt);
      if (this.headMat) this.headMat.emissiveIntensity = lerp(0.35, this.headBase * 1.4, st.headT);
      if (this.tailMat) this.tailMat.emissiveIntensity = lerp(this.tailBase, this.tailBase * 3.5, this.fx.tail);
    }

    // Camera.
    const c = this.cam;
    const az = c.az * DEG, el = c.el * DEG;
    const target = this.tmp.target.set(0, c.ty, 0);
    this.camera.position.set(
      target.x + c.dist * Math.sin(az) * Math.cos(el),
      target.y + c.dist * Math.sin(el),
      target.z + c.dist * Math.cos(az) * Math.cos(el),
    );
    this.camera.lookAt(target);
    this.camera.fov = st.mobile ? c.fov + 8 : c.fov;
    this.camera.aspect = this.w / this.h;
    const shiftPx = st.mobile ? 0 : st.sideW / 2 + c.shift * st.contentW;
    const liftPx = st.mobile ? this.h * 0.16 : 0;
    this.camera.setViewOffset(this.w, this.h, -shiftPx, liftPx, this.w, this.h);
    this.camera.updateProjectionMatrix();

    // Floor and sky uniforms.
    const fu = this.floor.material.uniforms;
    fu.uCar.value.set(0, 0, Math.cos(st.yaw), Math.sin(st.yaw));
    fu.uRing.value = this.fx.ring;
    fu.uRoad.value = this.fx.road;
    fu.uDrive.value = st.drive;
    fu.uHead.value = st.headT;
    fu.uTail.value = this.fx.tail;
    this.dome.material.uniforms.uDrive.value = st.drive;
    this.dome.material.uniforms.uRoad.value = Math.min(1, this.fx.road + Math.min(1, Math.abs(v) / 20) * 0.6);
    this.dome.position.copy(this.camera.position);

    this.renderer.render(this.scene, this.camera);
    this.#watchFrameRate(dt);
  }

  // If the first seconds run slowly, drop the parked cars and shrink the mirror. The main
  // image never drops below one pixel per CSS pixel.
  #watchFrameRate(dt) {
    if (!this.adaptive || this.quality !== 'high' || this.downgraded) return;
    this.frameTimes.push(dt);
    if (this.frameTimes.length < 150) return;
    const avg = this.frameTimes.reduce((x, y) => x + y, 0) / this.frameTimes.length;
    this.frameTimes.length = 0;
    if (avg > 1 / 38) {
      this.downgraded = true;
      this.parked?.forEach((g) => (g.visible = false));
      this.reflScale = 0.33;
      if (this.renderer.getPixelRatio() > 1.5) this.renderer.setPixelRatio(1.5);
      this.resize();
    }
  }
}
