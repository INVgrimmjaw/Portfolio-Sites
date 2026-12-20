// GLSL for the space world. Colours are written in display (sRGB) space and the renderer's
// output colour space is linear, so nothing is converted twice. The scene renders into a
// half-float target: the sun, bright stars and sunlit air go above 1.0, which is what the
// bloom pass looks for, and the composite rolls them off gently instead of clipping.

/* ---------------------------------------------------------------- Finite values */
// A NaN or infinite value in a single pixel (from 0/0, normalize of a zero vector, or pow
// of a negative number on some GPUs) would be smeared by the bloom blur into a solid
// square. These helpers catch such values; the test reads the float's bits, so no shader
// compiler can optimise it away the way it may drop isnan().
export const finite = /* glsl */ `
bool notFinite(float x) { return (floatBitsToUint(x) & 0x7fffffffu) >= 0x7f800000u; }
vec3 finite3(vec3 c) {
  return vec3(notFinite(c.r) ? 0.0 : c.r, notFinite(c.g) ? 0.0 : c.g, notFinite(c.b) ? 0.0 : c.b);
}
// A unit vector, or the fallback when v has no usable length.
vec3 safeNormalize(vec3 v, vec3 fallback) {
  float l2 = dot(v, v);
  return (l2 > 1e-30 && !notFinite(l2)) ? v * inversesqrt(l2) : fallback;
}
`;

/* ---------------------------------------------------------------- Shared noise */
// Smooth value noise from a tiling 64^3 texture: one fetch per octave, four independent
// channels, and a smoothstep on the cell position so the lattice never shows.
export const noise = /* glsl */ `
${finite}
uniform highp sampler3D uNoise;
vec4 noise4(vec3 p) {
  vec3 i = floor(p);
  vec3 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return texture(uNoise, (i + f + 0.5) * (1.0 / 64.0));
}
float noise1(vec3 p) { return noise4(p).x; }
const mat3 OCT = mat3(0.00, 0.80, 0.60, -0.80, 0.36, -0.48, -0.60, -0.48, 0.64);
// Fractal noise in 0..1 with a fixed number of octaves (at most 9).
float fbm(vec3 p, int oct) {
  float a = 0.5;
  float s = 0.0;
  float n = 0.0;
  for (int i = 0; i < 9; i++) {
    if (i >= oct) break;
    s += a * noise1(p);
    n += a;
    p = OCT * p * 2.02 + vec3(3.1, 7.7, 1.3);
    a *= 0.5;
  }
  return s / n;
}
// Three independent fractal noises from the same fetches, for domain warping.
vec3 fbm3(vec3 p, int oct) {
  float a = 0.5;
  vec3 s = vec3(0.0);
  float n = 0.0;
  for (int i = 0; i < 6; i++) {
    if (i >= oct) break;
    s += a * noise4(p).xyz;
    n += a;
    p = OCT * p * 2.02 + vec3(3.1, 7.7, 1.3);
    a *= 0.5;
  }
  return s / n;
}
// Fractal noise that adds octaves until they would be smaller than about two pixels.
// fw is the size of one pixel in the units of p, so detail keeps coming as the view
// closes in, and distant surfaces cost less and never shimmer.
float fbmL(vec3 p, float fw, float maxOct) {
  float octF = clamp(log2(0.5 / max(fw, 1e-7)), 1.0, maxOct);
  float a = 0.5;
  float s = 0.0;
  float n = 0.0;
  for (int i = 0; i < 13; i++) {
    float w = clamp(octF - float(i), 0.0, 1.0);
    if (w <= 0.0) break;
    s += a * mix(0.5, noise1(p), w);
    n += a;
    p = OCT * p * 2.02 + vec3(3.1, 7.7, 1.3);
    a *= 0.5;
  }
  return s / n;
}
float hash13(vec3 p3) {
  p3 = fract(p3 * 0.1031);
  p3 += dot(p3, p3.zyx + 31.32);
  return fract((p3.x + p3.y) * p3.z);
}
vec3 hash33(vec3 p3) {
  p3 = fract(p3 * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yxz + 33.33);
  return fract((p3.xxy + p3.yxx) * p3.zyx);
}
`;

/* ---------------------------------------------------------------- Sky: baked once */
// The Milky Way, emission nebulae and a far galaxy are painted once into a cube map at
// load time (see #buildSky in world.js); each frame then costs a single texture read.
export const bakeVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
}
`;
export const bakeFrag = /* glsl */ `
${noise}
#define NNEB 7
uniform vec3 uGalPole;
uniform vec3 uGalCenter;
// Each nebula: its direction, two colours, and (angular size, seed, brightness).
uniform vec3 uNebDir[NNEB];
uniform vec3 uNebColA[NNEB];
uniform vec3 uNebColB[NNEB];
uniform vec3 uNebPar[NNEB];
uniform vec3 uGalaxy;
uniform vec3 uGalaxyAxis;
varying vec3 vDir;

// A wispy cloud of glowing gas around direction c (angular size sz, radians): two colours
// mixed by noise, bright filaments, a hot core lit by young stars, and dark globules of
// dust cut into the glow.
vec3 nebula(vec3 d, vec3 c, float sz, vec3 colA, vec3 colB, float seed) {
  float ang = acos(clamp(dot(d, c), -1.0, 1.0));
  float fall = exp(-ang * ang / (2.0 * sz * sz));
  if (fall < 0.002) return vec3(0.0);
  vec3 q = d * (3.0 / sz) + seed;
  vec3 w = fbm3(q * 0.5, 4) - 0.5;
  float f = fbm(q + w * 2.2, 7);
  float wisps = smoothstep(0.38, 0.8, f);
  float fil = 1.0 - abs(fbm(q * 1.7 + w * 3.0 + 4.0, 6) - 0.5) * 2.0;
  fil = pow(fil, 6.0);
  vec3 col = mix(colA, colB, smoothstep(0.3, 0.75, fbm(q * 0.6 + 9.0, 4)));
  vec3 o = col * fall * (wisps * 0.8 + fil * 0.7 * fall);
  float core = exp(-ang * ang / (2.0 * sz * sz * 0.08));
  o += mix(colA, vec3(1.0, 0.96, 0.92), 0.5) * core * wisps * 0.45;
  float dark = smoothstep(0.56, 0.76, fbm(q * 1.3 + w * 2.0 + 13.0, 6));
  return o * (1.0 - 0.75 * dark * smoothstep(0.1, 0.5, fall));
}

void main() {
  vec3 d = normalize(vDir);
  vec3 G = normalize(uGalPole);
  vec3 C = normalize(uGalCenter);
  vec3 B = cross(G, C);
  float lat = asin(clamp(dot(d, G), -1.0, 1.0));
  float lon = atan(dot(d, B), dot(d, C));

  // Not quite black: a faint blue-grey floor, as in a long exposure.
  vec3 col = vec3(0.0042, 0.0056, 0.0105);

  // A wash of colour over the whole sky, so no part of the view is flat black: broad
  // violet, magenta and blue clouds that drift into one another, with teal in places.
  {
    vec3 hq = d * 1.7;
    vec3 hw = fbm3(hq * 0.6 + 31.0, 3) - 0.5;
    float h1 = fbm(hq + hw * 1.8 + 41.0, 5);
    float h2 = fbm(hq * 1.3 + hw * 1.4 + 57.0, 4);
    float h3 = fbm(hq * 0.9 + hw + 73.0, 4);
    vec3 hue = mix(vec3(0.45, 0.32, 1.0), vec3(1.0, 0.32, 0.72), smoothstep(0.38, 0.66, h2));
    hue = mix(hue, vec3(0.2, 0.62, 1.0), smoothstep(0.52, 0.72, h3) * 0.75);
    col += hue * (0.35 + 0.65 * smoothstep(0.32, 0.72, h1)) * 0.13;
  }

  // The Milky Way: a band that thickens toward the bulge, mottled by star clouds.
  float bulge = exp(-lon * lon / (2.0 * 0.62 * 0.62));
  float width = 0.1 + 0.09 * bulge;
  float band = exp(-lat * lat / (2.0 * width * width));
  vec3 w = fbm3(d * 2.6, 5) - 0.5;
  float clouds = fbm(d * 6.5 + w * 1.5, 8);
  float fine = fbm(d * 24.0 + w * 2.0, 6);
  float glow = band * (0.28 + 1.1 * smoothstep(0.38, 0.72, clouds)) * (0.5 + 0.7 * fine);
  glow += exp(-lat * lat / (2.0 * 0.075 * 0.075)) * exp(-lon * lon / (2.0 * 0.3 * 0.3)) * 1.1;
  // Dust lanes: dark, reddened filaments that hug the plane.
  float laneN = fbm(d * 9.0 + w * 3.0 + vec3(0.0, lat * 12.0, 0.0), 7);
  float lane = smoothstep(0.44, 0.7, laneN);
  float hl = lat + 0.018 * sin(lon * 3.0);
  float hw = 0.035 + 0.05 * bulge;
  float hug = exp(-hl * hl / (2.0 * hw * hw));
  float dust = lane * hug;
  vec3 warm = vec3(1.0, 0.78, 0.55);
  vec3 cool = vec3(0.55, 0.7, 1.0);
  vec3 mw = mix(cool, warm, clamp(bulge * 0.9 + 0.15, 0.0, 1.0)) * glow;
  mw *= 1.0 - 0.88 * dust;
  mw = mix(mw, mw * vec3(1.0, 0.62, 0.42), dust * 0.5);
  col += mw * 0.18;
  // Star-forming knots strung along the arms glow hydrogen pink.
  float knots = smoothstep(0.64, 0.82, fbm(d * 16.0 + w * 2.5 + 21.0, 6)) * band * (1.0 - dust);
  col += vec3(1.0, 0.3, 0.55) * knots * 0.12;
  // Unresolved stars: a fine grain inside the band.
  float grain = pow(noise1(d * 520.0), 14.0) + pow(noise1(d * 260.0 + 3.0), 18.0) * 0.6;
  col += vec3(0.85, 0.88, 1.0) * grain * (0.05 + 0.55 * band);

  // Emission and reflection nebulae: hydrogen pink, oxygen teal, dusty blue and violet.
  for (int i = 0; i < NNEB; i++) {
    col += nebula(d, uNebDir[i], uNebPar[i].x, uNebColA[i], uNebColB[i], uNebPar[i].y) * uNebPar[i].z;
  }

  // A neighbouring spiral galaxy: a tilted, dusty ellipse with a bright core.
  {
    vec3 a = normalize(uGalaxy);
    vec3 m = normalize(uGalaxyAxis - a * dot(uGalaxyAxis, a));
    vec3 n = cross(a, m);
    float x = dot(d, m);
    float y = dot(d, n);
    float front = step(0.0, dot(d, a));
    float r = length(vec2(x / 0.05, y / 0.016));
    float disc = exp(-r * r * 0.55) * 0.5 + exp(-r * 1.6) * 0.35;
    float core = exp(-r * r * 30.0) * 1.4;
    float lane2 = smoothstep(0.012, 0.0, abs(y + 0.004 - x * 0.04)) * smoothstep(1.6, 0.3, r) * 0.55;
    vec3 gc = mix(vec3(0.62, 0.74, 1.0), vec3(1.0, 0.88, 0.72), exp(-r * 0.9)) * disc * (1.0 - lane2) + vec3(1.0, 0.92, 0.8) * core;
    col += gc * 0.15 * front;
  }
  // The cube map is 8-bit: a dither of half a step keeps the faint gradients from banding.
  col += (hash13(d * 1500.0 + 7.0) - 0.5) * (1.0 / 255.0);
  gl_FragColor = vec4(max(col, 0.0), 1.0);
}
`;

// Draws the baked sky around the camera.
export const skyVert = /* glsl */ `
varying vec3 vDir;
void main() {
  vDir = position;
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0);
}
`;
export const skyFrag = /* glsl */ `
uniform samplerCube uSky;
uniform float uGain;
varying vec3 vDir;
void main() {
  gl_FragColor = vec4(textureCube(uSky, normalize(vDir)).rgb * uGain, 1.0);
}
`;

/* ---------------------------------------------------------------- Stars */
// Each star is a small Gaussian point spread, sized in render-target pixels so it stays a
// crisp one or two screen pixels at any resolution. The brightest few also get the four
// thin diffraction spikes a telescope adds.
export const starVert = /* glsl */ `
attribute float aFlux;
attribute vec3 aColor;
uniform float uPx;
uniform float uSpikes;
uniform float uGain;
varying vec3 vColor;
varying float vSigma;
varying float vSize;
varying float vFlux;
void main() {
  vec4 wp = vec4(cameraPosition + position * 1000.0, 1.0);
  gl_Position = projectionMatrix * viewMatrix * wp;
  float sigma = uPx * (0.4 + 0.42 * sqrt(aFlux));
  float size = uSpikes > 0.5 ? uPx * (12.0 + 18.0 * min(aFlux, 1.6)) : ceil(sigma * 6.0) + 1.0;
  gl_PointSize = size;
  vSigma = sigma;
  vSize = size;
  vFlux = aFlux * uGain;
  vColor = aColor;
}
`;
export const starFrag = /* glsl */ `
uniform float uSpikes;
varying vec3 vColor;
varying float vSigma;
varying float vSize;
varying float vFlux;
void main() {
  vec2 c = (gl_PointCoord - 0.5) * vSize;
  float r2 = dot(c, c);
  float a = exp(-r2 / (2.0 * vSigma * vSigma));
  if (uSpikes > 0.5) {
    float w = vSigma * 0.5;
    float len = vSize * 0.15;
    float sx = exp(-c.y * c.y / (2.0 * w * w)) * exp(-abs(c.x) / len);
    float sy = exp(-c.x * c.x / (2.0 * w * w)) * exp(-abs(c.y) / len);
    float halo = exp(-sqrt(r2) / (vSigma * 2.4)) * 0.1;
    a += (sx + sy) * 0.2 + halo;
    a *= 1.0 - smoothstep(vSize * 0.36, vSize * 0.5, max(abs(c.x), abs(c.y)));
  }
  gl_FragColor = vec4(vColor * a * vFlux, 1.0);
}
`;

/* ---------------------------------------------------------------- Space dust */
// Faint motes in a box that travels with the camera. They give the eye something to
// measure speed by, and stretch into streaks while the page scrolls fast.
export const dustVert = /* glsl */ `
attribute float aSeed;
attribute float aEnd;
uniform vec3 uBox;
uniform float uPx;
uniform vec3 uVel;
uniform float uStreak;
uniform float uLines;
varying float vA;
void main() {
  vec3 rel = mod(position * uBox - cameraPosition + uBox * 0.5, uBox) - uBox * 0.5;
  vec3 wp = cameraPosition + rel + uVel * aEnd * 0.09;
  vec4 mv = viewMatrix * vec4(wp, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = max(-mv.z, 0.1);
  vec3 e = abs(rel) / (uBox * 0.5);
  float edge = 1.0 - smoothstep(0.65, 1.0, max(max(e.x, e.y), e.z));
  gl_PointSize = uPx * (1.1 + 1.8 * aSeed * smoothstep(14.0, 2.0, dist));
  float near = smoothstep(0.6, 2.5, dist);
  vA = edge * near * (uLines > 0.5 ? uStreak * (1.0 - aEnd) * (0.35 + 0.65 * aSeed) : (0.16 + 0.34 * aSeed));
}
`;
export const dustFrag = /* glsl */ `
uniform float uLines;
varying float vA;
void main() {
  float a = vA;
  if (uLines < 0.5) {
    vec2 c = gl_PointCoord - 0.5;
    a *= exp(-dot(c, c) * 14.0);
  }
  gl_FragColor = vec4(vec3(0.82, 0.88, 1.0) * a, 1.0);
}
`;

/* ---------------------------------------------------------------- The sun */
// A billboard far along the sun's direction: a limb-darkened disc, the corona, a wide
// glare and the six-pointed star a camera aperture draws round a bright light.
export const sunVert = /* glsl */ `
uniform vec3 uSunDir;
uniform float uSize;
varying vec2 vP;
void main() {
  vec3 c = cameraPosition + uSunDir * 800.0;
  vec3 f = -uSunDir;
  vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), f));
  vec3 u = cross(f, r);
  vec3 wp = c + (r * position.x + u * position.y) * uSize;
  vP = position.xy * uSize;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;
export const sunFrag = /* glsl */ `
uniform float uDisc;
uniform float uSize;
uniform float uTime;
varying vec2 vP;
void main() {
  float r = length(vP) / uDisc;
  // Everything fades to nothing well inside the billboard, so its edges never show.
  float win = 1.0 - smoothstep(0.45, 0.98, length(vP) / uSize);
  float aa = fwidth(r) * 1.2;
  float disc = 1.0 - smoothstep(1.0 - aa, 1.0 + aa, r);
  float mu = sqrt(max(0.0, 1.0 - r * r));
  vec3 col = vec3(1.0, 0.97, 0.92) * (0.6 + 0.4 * mu) * disc * 9.0;
  float outer = max(r - 1.0, 0.0);
  col += vec3(1.0, 0.88, 0.7) * exp(-outer * 1.4) * (1.0 - disc) * 1.6;
  col += vec3(1.0, 0.8, 0.58) * exp(-r * 0.075) * 0.2;
  float ang = atan(vP.y, vP.x);
  float rays = pow(abs(cos(ang * 3.0 + 0.35)), 420.0) * exp(-r * 0.045);
  rays += pow(abs(cos(ang * 3.0 + 0.35 + 0.5236)), 520.0) * exp(-r * 0.09) * 0.5;
  float fineR = pow(fract(sin(floor(ang * 40.0) * 91.7) * 4375.85), 6.0) * exp(-r * 0.16) * 0.25;
  col += vec3(1.0, 0.93, 0.82) * (rays * 0.9 + fineR) * smoothstep(0.9, 1.6, r);
  col *= mix(1.0, win, 1.0 - disc);
  gl_FragColor = vec4(col, 1.0);
}
`;

/* ---------------------------------------------------------------- Planets */
// Saturn's rings, by radius in planet radii: the faint C ring, the bright B ring, the
// Cassini Division, the A ring and the Encke Gap.
export const ringsChunk = /* glsl */ `
float ringOpacity(float r) {
  float a = 0.0;
  a += smoothstep(1.235, 1.25, r) * (1.0 - smoothstep(1.515, 1.525, r)) * 0.16;
  a += smoothstep(1.525, 1.55, r) * (1.0 - smoothstep(1.94, 1.95, r)) * (0.82 + 0.1 * sin(r * 46.0));
  a += smoothstep(1.995, 2.03, r) * (1.0 - smoothstep(2.26, 2.27, r)) * 0.58;
  a *= 1.0 - (1.0 - smoothstep(0.003, 0.006, abs(r - 2.214))) * 0.95;
  return a;
}
`;

export const planetVert = /* glsl */ `
varying vec3 vObj;
varying vec3 vWorld;
varying vec3 vNormal;
void main() {
  vObj = position;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  vNormal = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;

// One shader for every planet; KIND (a define) picks the surface:
// 0 Earth, 1 Moon, 2 Mars, 3 Jupiter, 4 Saturn, 5 Uranus, 6 Neptune, 7 Pluto.
export const planetFrag = /* glsl */ `
uniform float uTime;
${noise}
${ringsChunk}
uniform vec3 uLight;
uniform vec3 uCenter;
uniform float uRadius;
uniform vec3 uRingN;
varying vec3 vObj;
varying vec3 vWorld;
varying vec3 vNormal;

// Bump mapping from a height field without tangents (Mikkelsen 2010). h is in world units.
vec3 bumpNormal(vec3 N, float h) {
  vec3 dpdx = dFdx(vWorld);
  vec3 dpdy = dFdy(vWorld);
  float dhdx = dFdx(h);
  float dhdy = dFdy(h);
  vec3 r1 = cross(dpdy, N);
  vec3 r2 = cross(N, dpdx);
  float det = dot(dpdx, r1);
  vec3 grad = sign(det) * (dhdx * r1 + dhdy * r2);
  return safeNormalize(abs(det) * N - grad, N);
}

// Impact craters: at most one per lattice cell (centred and small enough to stay inside
// it), so each scale costs a single hash. Returns height in cell units.
float craters(vec3 q, float prob) {
  vec3 c = floor(q);
  vec3 h = hash33(c);
  if (h.x > prob) return 0.0;
  vec3 ctr = c + 0.3 + 0.4 * hash33(c + 17.0);
  float rad = 0.1 + 0.18 * h.y * h.y + 0.02;
  float d = length(q - ctr) / rad;
  if (d > 1.5) return 0.0;
  float bowl = d < 1.0 ? max(d * d - 1.0, -0.55 - 0.3 * h.z) : 0.0;
  float rd = (d - 1.0) / 0.22;
  float rim = exp(-rd * rd) * 0.14;
  return (bowl * 0.3 + rim) * rad;
}

// Coordinates round a point g on the unit sphere, for storms that sit at one place.
vec2 spotUV(vec3 p, vec3 g) {
  vec3 e1 = normalize(cross(vec3(0.0, 1.0, 0.0), g));
  vec3 e2 = cross(g, e1);
  return vec2(dot(p - g, e1), dot(p - g, e2));
}

// Light on a cloud-top planet: a soft terminator and the darkening toward the limb.
float giantLight(float ndl, float mu) {
  float lit = clamp((ndl + 0.06) / 1.06, 0.0, 1.0);
  return lit * (0.62 + 0.38 * pow(mu, 0.35));
}

void main() {
  vec3 p = normalize(vObj);
  vec3 N = normalize(vNormal);
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 L = normalize(uLight);
  float mu = clamp(dot(N, V), 0.0, 1.0);
  float lat = p.y;
  float fw = length(fwidth(p));
  vec3 col = vec3(0.0);

#if KIND == 0
  // ---- Earth
  vec3 w = fbm3(p * 1.6, 4) - 0.5;
  vec3 q = p * 2.3 + w * 1.35;
  float h = fbmL(q, fw * 2.3, 12.0);
  const float SEA = 0.535;
  float aa = fwidth(h) * 1.2 + 1e-4;
  float land = smoothstep(SEA - aa, SEA + aa, h);
  float elev = clamp((h - SEA) / 0.15, 0.0, 1.0);
  float moist = fbm(p * 3.1 + w * 1.2 + 5.0, 4);
  float alat = abs(lat);
  float dry = smoothstep(0.16, 0.34, alat) * (1.0 - smoothstep(0.44, 0.6, alat));
  vec3 forest = mix(vec3(0.045, 0.11, 0.045), vec3(0.11, 0.19, 0.07), moist);
  vec3 desert = mix(vec3(0.56, 0.42, 0.26), vec3(0.76, 0.63, 0.44), fbm(p * 9.0, 3));
  vec3 lc = mix(forest, vec3(0.31, 0.3, 0.17), smoothstep(0.45, 0.68, 1.0 - moist));
  lc = mix(lc, desert, smoothstep(0.3, 0.7, dry * (1.25 - moist)));
  lc = mix(lc, vec3(0.3, 0.27, 0.23), smoothstep(0.45, 0.85, elev));
  lc = mix(lc, vec3(0.22, 0.24, 0.17), smoothstep(0.62, 0.78, alat));
  lc = mix(lc, vec3(0.9, 0.92, 0.95), smoothstep(0.84, 0.96, elev + alat * 0.3));
  float shelf = smoothstep(SEA - 0.045, SEA, h);
  vec3 oc = mix(vec3(0.01, 0.04, 0.115), vec3(0.025, 0.13, 0.23), shelf * shelf);
  vec3 albedo = mix(oc, lc, land);
  float ice = smoothstep(0.86, 0.9, alat + (fbm(p * 6.0, 3) - 0.5) * 0.12);
  albedo = mix(albedo, vec3(0.88, 0.92, 0.97), ice);

  // Clouds drift slowly against the ground.
  float ct = uTime * 0.005;
  vec3 pc = vec3(p.x * cos(ct) - p.z * sin(ct), p.y, p.x * sin(ct) + p.z * cos(ct));
  vec3 cw = fbm3(pc * 2.0 + 41.0, 4) - 0.5;
  float cn = fbmL(pc * 3.3 + cw * 2.6, fw * 3.3, 11.0);
  cn += 0.045 * cos(alat * 7.0);
  float cloud = clamp(smoothstep(0.52, 0.7, cn) + 0.28 * smoothstep(0.47, 0.55, cn), 0.0, 1.0) * 0.96;

  vec3 Nb = bumpNormal(N, land * elev * (1.0 - cloud) * uRadius * 0.004);
  float ndl = dot(N, L);
  float diff = max(dot(Nb, L), 0.0);
  vec3 sunCol = mix(vec3(1.0, 0.5, 0.28), vec3(1.0, 0.98, 0.95), smoothstep(-0.02, 0.32, ndl));
  vec3 surf = albedo * diff * sunCol * 1.35;
  // Sunglint: the sun mirrored in the sea.
  vec3 H = normalize(L + V);
  float nh = max(dot(N, H), 0.0);
  float glint = pow(nh, 260.0) * 3.2 + pow(nh, 34.0) * 0.16;
  surf += vec3(1.0, 0.93, 0.82) * glint * (1.0 - land) * (1.0 - ice) * (1.0 - cloud) * smoothstep(0.0, 0.08, ndl);
  // Clouds: bright tops, grey-blue where the light grazes.
  float cd = smoothstep(-0.06, 0.55, ndl);
  vec3 ccol = mix(vec3(0.3, 0.34, 0.42), vec3(1.0, 0.99, 0.97), cd) * sunCol * cd * 1.3;
  surf = mix(surf, ccol, cloud);
  // Air over the disc: a blue veil that thickens toward the limb on the day side.
  float veil = pow(1.0 - mu, 2.2);
  float dayA = smoothstep(-0.25, 0.3, ndl);
  surf = surf * (1.0 - veil * 0.5 * dayA) + vec3(0.2, 0.45, 1.0) * veil * dayA * 0.7;
  surf += vec3(0.04, 0.1, 0.22) * dayA * 0.22;
  // City lights on the night side.
  float night = 1.0 - smoothstep(-0.14, 0.02, ndl);
  float cityMask = land * (1.0 - ice) * smoothstep(0.1, 0.45, moist) * (1.0 - smoothstep(0.55, 0.85, elev)) * (1.0 - smoothstep(0.55, 0.7, alat));
  float c1 = noise1(p * 55.0);
  float c2 = noise1(p * 240.0 + 9.0);
  float city = smoothstep(0.6, 0.92, c1) * (0.35 + c2) + pow(c2, 7.0) * 0.7;
  surf += vec3(1.0, 0.66, 0.3) * city * cityMask * night * (1.0 - cloud * 0.85) * 0.9;
  col = surf;

#elif KIND == 1
  // ---- Moon: grey regolith, dark basalt seas and craters at four scales.
  float mare = smoothstep(0.5, 0.6, fbm(p * 1.3 + 3.0, 5) + 0.05 * (fbm(p * 4.0, 3) - 0.5));
  float hgt = craters(p * 4.0, 0.55) / 4.0;
  hgt += craters(OCT * p * 11.0, 0.6) / 11.0;
  hgt += craters(OCT * OCT * p * 29.0 + 3.0, 0.65) / 29.0 * smoothstep(0.08, 0.02, fw * 29.0);
  hgt += craters(p * 73.0 + 5.0, 0.7) / 73.0 * smoothstep(0.08, 0.02, fw * 73.0);
  hgt += (fbmL(p * 30.0, fw * 30.0, 6.0) - 0.5) * 0.004;
  float tone = mix(0.62, 0.22, mare) * (0.8 + 0.36 * fbmL(p * 16.0, fw * 16.0, 7.0));
  // Bright rays thrown out by young craters.
  tone += 0.12 * smoothstep(0.72, 0.9, fbm(p * 7.0 + 11.0, 4)) * (1.0 - mare);
  vec3 alb = vec3(tone) * vec3(1.0, 0.98, 0.95);
  vec3 Nb = bumpNormal(N, hgt * uRadius);
  float ndl = max(dot(Nb, L), 0.0);
  float ndv = max(dot(Nb, V), 1e-3);
  // Lommel-Seeliger, blended with Lambert: regolith scatters light back toward the sun,
  // so the Moon looks flat and bright rather than like a shaded ball.
  float lit = mix(ndl, 2.0 * ndl / (ndl + ndv), 0.45);
  col = alb * lit * 1.5 + alb * 0.01;

#elif KIND == 2
  // ---- Mars: ochre dust, dark basalt, craters and a white polar cap.
  vec3 w = fbm3(p * 2.0 + 3.0, 4) - 0.5;
  float n = fbmL(p * 2.4 + w * 1.2, fw * 2.4, 10.0);
  float dark = smoothstep(0.47, 0.62, n);
  vec3 base = mix(vec3(0.68, 0.34, 0.17), vec3(0.8, 0.52, 0.31), fbm(p * 6.0 + 2.0, 4));
  vec3 alb = mix(base, vec3(0.3, 0.16, 0.1), dark * 0.85);
  float hgt = craters(p * 6.0, 0.4) / 6.0 + craters(OCT * p * 17.0, 0.5) / 17.0 * smoothstep(0.08, 0.02, fw * 17.0) + (n - 0.5) * 0.02;
  float cap = smoothstep(0.87, 0.91, lat + (fbm(p * 8.0, 3) - 0.5) * 0.08) + smoothstep(0.92, 0.95, -lat);
  alb = mix(alb, vec3(0.93, 0.92, 0.9), clamp(cap, 0.0, 1.0));
  vec3 Nb = bumpNormal(N, hgt * uRadius);
  float ndl = max(dot(Nb, L), 0.0);
  col = alb * ndl * 1.45;
  col += vec3(0.9, 0.62, 0.48) * pow(1.0 - mu, 4.0) * smoothstep(-0.1, 0.4, dot(N, L)) * 0.35;

#elif KIND == 3
  // ---- Jupiter: cream zones, brown belts sheared by turbulence, and the Great Red Spot.
  float t1 = fbmL(vec3(p.x * 2.5, p.y * 18.0, p.z * 2.5) + vec3(uTime * 0.004, 0.0, 0.0), fw * 18.0, 7.0) - 0.5;
  float y = lat + t1 * 0.032;
  y += (fbmL(p * vec3(7.0, 44.0, 7.0) + 4.0, fw * 44.0, 6.0) - 0.5) * 0.012;
  float k = 0.5 + 0.5 * sin(y * 23.0 + 1.1 * sin(y * 6.5) + 0.4);
  vec3 alb = mix(vec3(0.64, 0.45, 0.32), vec3(0.94, 0.89, 0.79), smoothstep(0.3, 0.7, k));
  alb = mix(alb, vec3(0.75, 0.43, 0.27), smoothstep(0.55, 0.95, sin(y * 9.0 + 0.8)) * 0.35 * (1.0 - smoothstep(0.5, 0.8, abs(lat))));
  alb *= 0.9 + 0.2 * fbmL(p * vec3(10.0, 36.0, 10.0) + 7.0, fw * 36.0, 7.0);
  alb = mix(alb, vec3(0.6, 0.57, 0.55), smoothstep(0.7, 0.95, abs(lat)));
  vec3 g = normalize(vec3(0.9, -0.36, 0.25));
  vec2 sc = spotUV(p, g);
  float r = length(sc / vec2(0.15, 0.085));
  float sa = atan(sc.y, sc.x) + (1.0 - min(r, 1.0)) * 3.0;
  float sw = fbm(vec3(cos(sa) * r * 3.0, sin(sa) * r * 3.0, 1.7), 4);
  float spot = smoothstep(1.05, 0.72, r) * step(0.0, dot(p, g));
  alb = mix(alb, mix(vec3(0.72, 0.3, 0.18), vec3(0.86, 0.5, 0.32), sw), spot);
  float rg = (r - 1.15) / 0.07;
  alb = mix(alb, vec3(0.96, 0.92, 0.84), exp(-rg * rg) * 0.45 * step(0.0, dot(p, g)));
  col = alb * giantLight(dot(N, L), mu) * 1.38;

#elif KIND == 4
  // ---- Saturn: soft gold bands, a blue-grey pole, and the shadow of its rings.
  float t1 = fbmL(vec3(p.x * 2.0, p.y * 16.0, p.z * 2.0) + vec3(uTime * 0.003, 0.0, 0.0), fw * 16.0, 6.0) - 0.5;
  float y = lat + t1 * 0.02;
  float k = 0.5 + 0.5 * sin(y * 19.0 + 0.8 * sin(y * 5.0));
  vec3 alb = mix(vec3(0.8, 0.68, 0.47), vec3(0.95, 0.87, 0.67), smoothstep(0.25, 0.75, k));
  alb *= 0.93 + 0.14 * fbmL(p * vec3(8.0, 40.0, 8.0), fw * 40.0, 6.0);
  alb = mix(alb, vec3(0.6, 0.65, 0.7), smoothstep(0.72, 0.95, lat));
  float lit = giantLight(dot(N, L), mu);
  float dn = dot(L, uRingN);
  if (abs(dn) > 1e-3) {
    float t = dot(uCenter - vWorld, uRingN) / dn;
    if (t > 0.0) {
      float rr = length(vWorld + L * t - uCenter) / uRadius;
      lit *= 1.0 - ringOpacity(rr) * 0.85;
    }
  }
  col = alb * lit * 1.38;

#elif KIND == 5
  // ---- Uranus: pale cyan methane haze with the faintest bands.
  float y = lat + (fbm(vec3(p.x * 2.0, p.y * 10.0, p.z * 2.0), 4) - 0.5) * 0.02;
  vec3 alb = mix(vec3(0.6, 0.84, 0.88), vec3(0.68, 0.9, 0.92), 0.5 + 0.5 * sin(y * 12.0));
  col = alb * giantLight(dot(N, L), mu) * 1.3;

#elif KIND == 6
  // ---- Neptune: deep blue, bright methane cirrus and a dark storm.
  float y = lat + (fbmL(vec3(p.x * 2.0, p.y * 12.0, p.z * 2.0), fw * 12.0, 6.0) - 0.5) * 0.03;
  vec3 alb = mix(vec3(0.15, 0.28, 0.75), vec3(0.27, 0.45, 0.92), 0.5 + 0.5 * sin(y * 14.0));
  float streak = smoothstep(0.62, 0.8, fbmL(p * vec3(3.0, 30.0, 3.0) + 2.0, fw * 30.0, 6.0)) * smoothstep(0.1, 0.4, abs(lat + 0.2));
  alb = mix(alb, vec3(0.92, 0.95, 1.0), streak * 0.7);
  vec3 g = normalize(vec3(-0.6, -0.33, 0.73));
  vec2 sc = spotUV(p, g);
  float r = length(sc / vec2(0.12, 0.07));
  alb = mix(alb, vec3(0.07, 0.14, 0.42), smoothstep(1.0, 0.7, r) * step(0.0, dot(p, g)));
  col = alb * giantLight(dot(N, L), mu) * 1.35;

#else
  // ---- Pluto: tan and rust-brown ground, a dark reddish belt near the equator, and the
  // bright, heart-shaped plain of nitrogen ice that New Horizons found in 2015.
  float n = fbmL(p * 3.0 + 2.0, fw * 3.0, 9.0);
  vec3 alb = mix(vec3(0.45, 0.32, 0.22), vec3(0.8, 0.7, 0.58), smoothstep(0.35, 0.68, n));
  vec3 g = normalize(vec3(0.6, 0.15, 0.78));
  vec2 sc = spotUV(p, g);
  float heart = smoothstep(0.4, 0.3, length(sc - vec2(-0.13, 0.04))) + smoothstep(0.33, 0.23, length(sc - vec2(0.15, -0.02)));
  heart = clamp(heart, 0.0, 1.0) * step(0.0, dot(p, g));
  float belt = smoothstep(0.5, 0.7, fbm(p * 2.2 + 5.0, 4)) * smoothstep(0.32, 0.0, abs(lat + 0.06));
  alb = mix(alb, vec3(0.22, 0.11, 0.07), belt * (1.0 - heart) * 0.9);
  alb = mix(alb, vec3(0.95, 0.92, 0.88), heart * 0.92);
  float hgt = craters(p * 5.0, 0.3) / 5.0 * (1.0 - heart);
  vec3 Nb = bumpNormal(N, hgt * uRadius);
  col = alb * max(dot(Nb, L), 0.0) * 1.45;
#endif

  gl_FragColor = vec4(col, 1.0);
}
`;

// Atmosphere: a shell a little larger than the planet, drawn from inside (back faces), so
// the planet hides everything but the limb. For each pixel the ray's closest approach to
// the planet gives the height it skims, and density falls off exponentially with height.
export const atmoVert = /* glsl */ `
varying vec3 vWorld;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
export const atmoFrag = /* glsl */ `
uniform vec3 uCenter;
uniform float uRadius;
uniform float uTop;
uniform float uScale;
uniform vec3 uDay;
uniform vec3 uDusk;
uniform float uStrength;
uniform vec3 uLight;
varying vec3 vWorld;
void main() {
  vec3 dir = normalize(vWorld - cameraPosition);
  float t = dot(uCenter - cameraPosition, dir);
  if (t < 0.0) discard;
  vec3 P = cameraPosition + dir * t;
  float h = length(P - uCenter) / uRadius;
  float alt = max(h - 1.0, 0.0);
  float dens = exp(-alt / uScale) * (1.0 - smoothstep(uTop - 0.3 * (uTop - 1.0), uTop, h));
  vec3 n = normalize(P - uCenter);
  float s = dot(n, normalize(uLight));
  float day = smoothstep(-0.2, 0.28, s);
  float ds = (s + 0.03) / 0.12;
  float dusk = exp(-ds * ds);
  vec3 col = uDay * day + uDusk * dusk;
  col *= 1.0 + pow(max(dot(dir, normalize(uLight)), 0.0), 6.0) * 1.6;
  gl_FragColor = vec4(col * dens * uStrength, 1.0);
}
`;

// Saturn's rings: a flat annulus in units of planet radii, with fine ringlets that fade
// out before they get smaller than a pixel, lit from the sun's side and shadowed by Saturn.
export const ringVertS = /* glsl */ `
varying vec2 vLocal;
varying vec3 vWorld;
void main() {
  vLocal = position.xy;
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorld = wp.xyz;
  gl_Position = projectionMatrix * viewMatrix * wp;
}
`;
export const ringFragS = /* glsl */ `
${noise}
${ringsChunk}
uniform vec3 uLight;
uniform vec3 uCenter;
uniform float uRadius;
uniform vec3 uRingN;
varying vec2 vLocal;
varying vec3 vWorld;
void main() {
  float r = length(vLocal);
  float fw = fwidth(r);
  float a = ringOpacity(r);
  float med = noise1(vec3(r * 60.0, 3.5, 0.5)) - 0.5;
  float fine = noise1(vec3(r * 260.0, 0.5, 0.5)) - 0.5;
  a *= 1.0 + med * 0.55 * smoothstep(0.25, 0.08, fw * 60.0) + fine * 0.7 * smoothstep(0.25, 0.08, fw * 260.0);
  a = clamp(a, 0.0, 0.96);
  vec3 col = mix(vec3(0.6, 0.56, 0.5), vec3(0.96, 0.87, 0.69), smoothstep(1.5, 1.9, r));
  col = mix(col, vec3(0.8, 0.76, 0.68), smoothstep(2.0, 2.1, r));
  vec3 V = normalize(cameraPosition - vWorld);
  vec3 L = normalize(uLight);
  float sl = dot(uRingN, L);
  float sv = dot(uRingN, V);
  float litSide = step(0.0, sl * sv);
  float bright = mix(0.3 * (1.0 - a), 1.0, litSide) * (0.3 + 0.7 * abs(sl));
  vec3 toC = uCenter - vWorld;
  float b = dot(toC, L);
  float d2 = dot(toC, toC) - b * b;
  float R2 = uRadius * uRadius;
  float sh = b > 0.0 ? smoothstep(R2 * 0.97, R2 * 1.03, d2) : 1.0;
  col *= bright * sh * 1.4;
  gl_FragColor = vec4(col, a);
}
`;

/* ---------------------------------------------------------------- Asteroids */
// Instanced rocks: an icosphere pushed in and out by noise, spinning on its own axis.
// Normals come from screen-space derivatives, which gives the faceted look of rock.
export const rockVert = /* glsl */ `
uniform float uTime;
${noise}
attribute vec3 aOffset;
attribute vec3 aScale;
attribute vec4 aRot;
attribute float aSeed;
uniform float uNear;
uniform vec4 uAhead;
varying vec3 vWorld;
varying vec3 vObj;
varying float vSeed;
vec3 rotAxis(vec3 v, vec3 k, float a) {
  return v * cos(a) + cross(k, v) * sin(a) + k * dot(k, v) * (1.0 - cos(a));
}
void main() {
  vec3 n = normalize(position);
  float d = fbm(n * 1.5 + aSeed * 7.0, 4) - 0.5;
  float d2 = fbm(n * 4.5 + aSeed * 3.0, 3) - 0.5;
  vec3 p = n * (1.0 + d * 0.75 + d2 * 0.2);
  vObj = p;
  // Far rocks shrink faster than distance alone would make them (see nearScale in world.js).
  float k = min(1.0, pow(uNear / max(length(aOffset - cameraPosition), 1e-3), 2.5));
  k *= 1.0 - smoothstep(uAhead.w * 0.6, uAhead.w, dot(aOffset - cameraPosition, uAhead.xyz));
  p *= aScale * k;
  p = rotAxis(p, normalize(aRot.xyz), aRot.w * uTime + aSeed * 6.28);
  vec3 wp = p + aOffset;
  vWorld = wp;
  vSeed = aSeed;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;
export const rockFrag = /* glsl */ `
${noise}
uniform vec3 uLight;
varying vec3 vWorld;
varying vec3 vObj;
varying float vSeed;
void main() {
  vec3 N = safeNormalize(cross(dFdx(vWorld), dFdy(vWorld)), normalize(cameraPosition - vWorld));
  float tone = 0.3 + 0.24 * fbm(vObj * 6.0 + vSeed * 13.0, 4);
  vec3 alb = mix(vec3(0.42, 0.39, 0.36), vec3(0.56, 0.47, 0.37), fract(vSeed * 7.31)) * tone * 1.7;
  float ndl = max(dot(N, normalize(uLight)), 0.0);
  gl_FragColor = vec4(alb * (ndl * 1.35 + 0.02), 1.0);
}
`;

/* ---------------------------------------------------------------- Comet */
// A tail: a ribbon that always faces the camera, laid along a curve away from the sun.
export const tailVert = /* glsl */ `
uniform vec3 uHead;
uniform vec3 uAxis;
uniform vec3 uBend;
uniform float uLen;
uniform float uWidth;
varying vec2 vUV;
void main() {
  float u = position.y;
  vec3 axis = normalize(uAxis);
  vec3 c = uHead + axis * (u * uLen) + uBend * (u * u * uLen);
  vec3 tang = normalize(axis + uBend * 2.0 * u);
  vec3 toCam = normalize(cameraPosition - c);
  vec3 side = normalize(cross(tang, toCam));
  float w = uWidth * (0.12 + u);
  vec3 wp = c + side * position.x * w;
  vUV = vec2(position.x, u);
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;
export const tailFrag = /* glsl */ `
uniform float uTime;
${noise}
uniform vec3 uColor;
uniform float uBright;
uniform float uSeed;
varying vec2 vUV;
void main() {
  float v = vUV.x;
  float u = vUV.y;
  float across = exp(-v * v * 3.2);
  float along = pow(max(1.0 - u, 0.0), 1.7) * smoothstep(0.0, 0.025, u);
  float stri = 0.7 + 0.45 * noise1(vec3(v * 7.0, u * 2.5 - uTime * 0.04, uSeed));
  float a = across * along * stri * uBright;
  gl_FragColor = vec4(uColor * a, 1.0);
}
`;
// A round glow: the comet's coma, and other soft lights.
export const glareVert = /* glsl */ `
uniform vec3 uPos;
uniform float uSize;
varying vec2 vP;
void main() {
  vec3 toCam = normalize(cameraPosition - uPos);
  vec3 r = normalize(cross(vec3(0.0, 1.0, 0.0), toCam));
  vec3 u = cross(toCam, r);
  vec3 wp = uPos + (r * position.x + u * position.y) * uSize;
  vP = position.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
}
`;
export const glareFrag = /* glsl */ `
uniform vec3 uColor;
uniform float uBright;
varying vec2 vP;
void main() {
  float r = length(vP);
  float a = (exp(-r * r * 30.0) * 1.6 + exp(-r * 6.0) * 0.5) * (1.0 - smoothstep(0.8, 1.0, r));
  gl_FragColor = vec4(uColor * a * uBright, 1.0);
}
`;

/* ---------------------------------------------------------------- Glowing points */
// Beacons and the sparks a click leaves: a hot core with a soft halo.
export const glowVert = /* glsl */ `
uniform float uTime;
attribute vec3 aColor;
attribute float aSize;
attribute float aAlpha;
attribute float aSeed;
uniform float uPx;
uniform float uPulse;
uniform float uVis;
varying vec3 vColor;
varying float vAlpha;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  float dist = max(-mv.z, 0.1);
  float flick = 1.0 + uPulse * (0.25 * sin(uTime * 2.2 + aSeed * 40.0) + 0.15 * sin(uTime * 7.3 + aSeed * 9.0));
  gl_PointSize = min(aSize * uPx * flick / dist, 480.0);
  vColor = aColor;
  vAlpha = aAlpha * uVis;
}
`;
export const glowFrag = /* glsl */ `
varying vec3 vColor;
varying float vAlpha;
void main() {
  float r = length(gl_PointCoord - 0.5) * 2.0;
  float core = smoothstep(0.22, 0.0, r);
  float halo = exp(-r * r * 6.0) * 0.55;
  float a = (core * 1.6 + halo) * vAlpha * (1.0 - smoothstep(0.82, 1.0, r));
  gl_FragColor = vec4(mix(vColor, vec3(1.0), core * 0.7) * a, 1.0);
}
`;

// Rings that expand round each beacon, like a radar return.
export const ringVert = /* glsl */ `
uniform float uTime;
attribute vec3 aCenter;
attribute float aAng;
attribute vec3 aColor;
attribute float aSeed;
attribute float aFound;
uniform float uVis;
varying vec3 vColor;
varying float vA;
void main() {
  float k = fract(uTime * 0.32 + aSeed);
  float r = 1.1 + k * 4.2;
  float a = aAng + uTime * 0.2;
  vec3 p = aCenter + vec3(cos(a) * r, 0.0, sin(a) * r);
  vColor = aColor;
  vA = (1.0 - k) * uVis * (aFound > 0.5 ? 0.3 : 1.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
export const ringFrag = /* glsl */ `
varying vec3 vColor;
varying float vA;
void main() {
  gl_FragColor = vec4(vColor * vA * 0.8, 1.0);
}
`;

/* ---------------------------------------------------------------- Post-processing */
export const quadVert = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0.0, 1.0);
}
`;

// Bright parts of the frame, averaged down. With uThreshold below zero it is a plain
// 4-tap downsample.
export const brightFrag = /* glsl */ `
${finite}
uniform sampler2D uTex;
uniform vec2 uSrcTexel;
uniform float uSpread;
uniform float uThreshold;
varying vec2 vUv;
void main() {
  vec2 o = uSrcTexel * uSpread;
  vec3 c = texture2D(uTex, vUv + vec2(-o.x, -o.y)).rgb;
  c += texture2D(uTex, vUv + vec2(o.x, -o.y)).rgb;
  c += texture2D(uTex, vUv + vec2(-o.x, o.y)).rgb;
  c += texture2D(uTex, vUv + vec2(o.x, o.y)).rgb;
  c = min(finite3(c * 0.25), vec3(64.0));
  float l = max(c.r, max(c.g, c.b));
  float k = uThreshold < 0.0 ? 1.0 : smoothstep(uThreshold, uThreshold + 0.7, l);
  gl_FragColor = vec4(c * k, 1.0);
}
`;
export const blurFrag = /* glsl */ `
uniform sampler2D uTex;
uniform vec2 uDir;
varying vec2 vUv;
void main() {
  vec3 c = texture2D(uTex, vUv).rgb * 0.2270270270;
  c += texture2D(uTex, vUv + uDir * 1.3846153846).rgb * 0.3162162162;
  c += texture2D(uTex, vUv - uDir * 1.3846153846).rgb * 0.3162162162;
  c += texture2D(uTex, vUv + uDir * 3.2307692308).rgb * 0.0702702703;
  c += texture2D(uTex, vUv - uDir * 3.2307692308).rgb * 0.0702702703;
  gl_FragColor = vec4(c, 1.0);
}
`;

// The frame is rendered at up to twice the screen's resolution in each direction (about
// 4K on a 1080p screen) and filtered down here: a box filter over each screen pixel, a
// light unsharp mask, bloom, a faint lens flare from the sun, a soft highlight shoulder
// and a little dither so the dark gradients never band.
export const compositeFrag = /* glsl */ `
${finite}
uniform sampler2D uScene;
uniform sampler2D uBloom;
uniform vec2 uSceneTexel;
uniform float uSS;
uniform vec2 uRes;
uniform float uBloomK;
uniform float uSharpen;
uniform vec2 uSun;
uniform float uSunVis;
uniform float uTime;
uniform float uVibrance;
varying vec2 vUv;

float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
vec3 ghost(vec2 uv, vec2 at, float r, vec3 tint, float aspect) {
  float d = length((uv - at) * vec2(aspect, 1.0)) / r;
  return tint * ((1.0 - smoothstep(0.55, 1.0, d)) * 0.5 + smoothstep(0.86, 0.95, d) * (1.0 - smoothstep(0.95, 1.0, d)) * 0.25);
}

void main() {
  vec2 o = uSceneTexel * (uSS * 0.25);
  vec3 c = 0.25 * (texture2D(uScene, vUv + vec2(-o.x, -o.y)).rgb + texture2D(uScene, vUv + vec2(o.x, -o.y)).rgb
                 + texture2D(uScene, vUv + vec2(-o.x, o.y)).rgb + texture2D(uScene, vUv + vec2(o.x, o.y)).rgb);
  vec2 px = 1.0 / uRes;
  vec3 nb = texture2D(uScene, vUv + vec2(px.x, 0.0)).rgb + texture2D(uScene, vUv - vec2(px.x, 0.0)).rgb
          + texture2D(uScene, vUv + vec2(0.0, px.y)).rgb + texture2D(uScene, vUv - vec2(0.0, px.y)).rgb;
  c = finite3(c);
  nb = finite3(nb);
  c = max(c + (c - nb * 0.25) * uSharpen, 0.0);
  c += finite3(texture2D(uBloom, vUv).rgb) * uBloomK;

  float aspect = uRes.x / uRes.y;
  if (uSunVis > 0.002) {
    vec2 sv = uSun - 0.5;
    float near = 1.0 - smoothstep(0.2, 0.9, length(sv * vec2(aspect, 1.0)));
    vec3 fl = ghost(vUv, 0.5 - sv * 0.35, 0.035, vec3(0.3, 0.55, 1.0), aspect);
    fl += ghost(vUv, 0.5 - sv * 0.75, 0.07, vec3(0.45, 1.0, 0.6), aspect) * 0.6;
    fl += ghost(vUv, 0.5 - sv * 1.2, 0.12, vec3(1.0, 0.55, 0.85), aspect) * 0.45;
    fl += ghost(vUv, 0.5 + sv * 0.45, 0.02, vec3(1.0, 0.8, 0.5), aspect);
    fl += vec3(0.5, 0.68, 1.0) * exp(-abs(vUv.y - uSun.y) * 420.0) * exp(-abs(vUv.x - uSun.x) * 2.6) * 0.6;
    c += fl * uSunVis * (0.032 + 0.055 * near);
  }

  // Vibrance: lifts the colour of the less saturated parts (gas, planets, stars) more than
  // the parts that are already vivid, so nothing turns garish.
  float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
  float hi = max(c.r, max(c.g, c.b));
  float sat = (hi - min(c.r, min(c.g, c.b))) / max(hi, 1e-4);
  c = max(mix(vec3(lum), c, 1.0 + uVibrance * (1.0 - sat)), 0.0);

  float v = smoothstep(1.3, 0.35, length((vUv - 0.5) * vec2(aspect, 1.0)));
  c *= mix(0.8, 1.0, v);
  vec3 x = max(c - 0.82, 0.0);
  c = min(c, vec3(0.82)) + x / (1.0 + x / 0.18);
  c += (hash(gl_FragCoord.xy + fract(uTime * 7.0) * 97.0) - 0.5) * (1.5 / 255.0);
  gl_FragColor = vec4(c, 1.0);
}
`;
