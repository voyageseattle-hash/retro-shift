// NEXT GEN shading: one lit "uber" material per world, plus the pieces every shader here shares (the sky, the haze, the
// shift dissolve). The two worlds are two real places: RED is a foundry coast at sundown (lacquer, bronze, embers), BLUE
// a glass city under a big moon (cobalt, chrome, ice). BOTH is the dusk where they overlap.

import * as THREE from '../../vendor/three.js';
import { WAVE } from '../world/fx.js';
import { FOLD, foldNext } from '../world/fold.js';

// ------------------------------------------------------------------ a tiling noise texture
// r: soft fbm, g: fine grain, b/a: the slope of r (for bumps). 256 px, made once.
let NOISE = null;
export function noiseTexture() {
  if (NOISE) return NOISE;
  const N = 256;
  const hash = (x, y, s) => {
    let h = (x * 374761393 + y * 668265263 + s * 1442695040) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const value = (x, y, p, s) => {
    const X = Math.floor(x), Y = Math.floor(y);
    let fx = x - X, fy = y - Y;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const a = hash(X % p, Y % p, s), b = hash((X + 1) % p, Y % p, s), c = hash(X % p, (Y + 1) % p, s), d = hash((X + 1) % p, (Y + 1) % p, s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0, a = 0.5;
    for (let o = 0, p = 4; o < 5; o++, p *= 2, a *= 0.5) v += a * value((x / N) * p, (y / N) * p, p, o);
    H[y * N + x] = v / 0.97;
  }
  const px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x;
    const dx = H[y * N + ((x + 1) % N)] - H[y * N + ((x + N - 1) % N)];
    const dy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x];
    px[k * 4] = H[k] * 255;
    px[k * 4 + 1] = hash(x, y, 9) * 255;
    px[k * 4 + 2] = Math.max(0, Math.min(255, 128 + dx * 900));
    px[k * 4 + 3] = Math.max(0, Math.min(255, 128 + dy * 900));
  }
  NOISE = new THREE.DataTexture(px, N, N);
  NOISE.wrapS = NOISE.wrapT = THREE.RepeatWrapping;
  NOISE.magFilter = THREE.LinearFilter;
  NOISE.minFilter = THREE.LinearMipmapLinearFilter;
  NOISE.generateMipmaps = true;
  NOISE.anisotropy = 8;
  NOISE.needsUpdate = true;
  NOISE.userData.shared = true; // (disposeTree keeps it: the next race uses the same one)
  return NOISE;
}

// ------------------------------------------------------------------ shared uniforms
// uSunW / uMoonW: how much of each world the sky shows (both 1 with both worlds open). The lens tint is what neutral
// lights (road edges, lamps) turn to: xyz the colour, w how far.
export const NEXT = {
  uNoise: { value: null },
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 0.2, 1) },
  uMoonDir: { value: new THREE.Vector3(0, 0.3, -1) },
  uSunW: { value: 1 },
  uMoonW: { value: 1 },
  uLensA: { value: new THREE.Vector4(1, 1, 1, 0) },
  uLensB: { value: new THREE.Vector4(1, 1, 1, 0) },
  uHaze: { value: 0.0014 },
  uFloorY: { value: 0 },
  uFlash: { value: 0 },
};
export const LENS_TINT = {
  1: new THREE.Vector4(1, 1, 1, 0),
  2: new THREE.Vector4(1, 0.1, 0.05, 1),
  4: new THREE.Vector4(0.04, 0.42, 1, 1),
};

// ------------------------------------------------------------------ the sky, as a function of direction
// Used by the dome, by the haze (so far things melt into the sky behind them), by the water, and baked for reflections.
export const SKY_GLSL = `
  uniform sampler2D uNoise;
  uniform float uTime, uSunW, uMoonW;
  uniform vec3 uSunDir, uMoonDir;
  // the two halves of the sky: 0 on the sun's side, 1 on the moon's
  float skySide(vec3 d){
    vec2 a = normalize(uSunDir.xz + 1e-4), b = normalize(uMoonDir.xz + 1e-4), h = normalize(d.xz + 1e-4);
    float s = dot(h, a), m = dot(h, b);
    float k = smoothstep(-0.55, 0.55, m - s);
    // one world alone fills its whole sky
    return clamp(mix(k, step(uSunW, uMoonW), abs(uSunW - uMoonW)), 0.0, 1.0);
  }
  vec3 skyBase(vec3 d){
    float y = max(d.y, 0.0);
    float k = skySide(d);
    // ember dusk: gold at the horizon, crimson, wine, near black
    vec3 r = mix(vec3(0.86, 0.17, 0.035), vec3(0.50, 0.022, 0.045), smoothstep(0.0, 0.13, y));
    r = mix(r, vec3(0.13, 0.012, 0.055), smoothstep(0.08, 0.42, y));
    r = mix(r, vec3(0.022, 0.004, 0.02), smoothstep(0.35, 0.95, y));
    // moonlit night: ice at the horizon, cobalt, ink
    vec3 b = mix(vec3(0.035, 0.33, 0.78), vec3(0.008, 0.10, 0.50), smoothstep(0.0, 0.14, y));
    b = mix(b, vec3(0.008, 0.035, 0.20), smoothstep(0.1, 0.45, y));
    b = mix(b, vec3(0.003, 0.008, 0.04), smoothstep(0.4, 0.95, y));
    // where they meet the overlap glows violet
    vec3 v = vec3(0.25, 0.030, 0.40) * exp(-y * 6.0) + vec3(0.040, 0.006, 0.085) * (1.0 - y);
    vec3 c = mix(r, b, k);
    float seam = 1.0 - abs(k * 2.0 - 1.0);
    return mix(c, v + c * 0.35, seam * 0.72);
  }
  // the glow round the sun and the moon
  vec3 skyGlow(vec3 d){
    float s = max(dot(d, uSunDir), 0.0), m = max(dot(d, uMoonDir), 0.0);
    return uSunW * (vec3(1.0, 0.20, 0.05) * pow(s, 14.0) * 0.38 + vec3(1.0, 0.36, 0.08) * pow(s, 160.0) * 0.45)
         + uMoonW * (vec3(0.03, 0.26, 0.95) * pow(m, 12.0) * 0.34 + vec3(0.25, 0.60, 1.0) * pow(m, 220.0) * 0.4);
  }
  vec3 haze(vec3 d){
    // what distance fades to: the sky just over the horizon in that direction
    vec3 h = normalize(vec3(d.x, max(d.y, 0.0) * 0.6 + 0.035, d.z));
    return skyBase(h) * 0.62 + skyGlow(h) * 0.45;
  }`;

// ------------------------------------------------------------------ the shift dissolve
// Things of a world don't fade through a lens change: a ring sweeps out from the car and they break up into cells along
// it, burning at the edge, while the other world's assemble out of the same air. No blending, so solid things stay solid.
const DISSOLVE_PARS = `
  uniform vec3 uWaveC, uWaveEdge;
  uniform float uWaveR, uFrom, uTo, uLv;
  float cell(vec3 p, float s){
    vec3 q = floor(p / s);
    return fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  }`;
const DISSOLVE = `
  float dEdge = 0.0;
  {
    float wd = distance(vWP, uWaveC);
    float ww = 5.0 + uWaveR * 0.12;
    float inside = 1.0 - smoothstep(uWaveR - ww, uWaveR, wd);
    float lv = mix(uFrom, uTo, inside) * uLv;
    if (lv < 0.999) {
      float h = 0.62 * cell(vWP, 1.6) + 0.38 * cell(vWP + 3.1, 0.4);
      h = 0.03 + 0.94 * h;
      if (lv < h) discard;
      dEdge = 1.0 - smoothstep(0.0, 0.3, lv - h);
    }
  }`;

export const COMMON_UNIFORMS = () => ({ ...NEXT, ...WAVE });

// Patches a MeshStandard/Physical material into a NEXT GEN one. `per`: the world's dissolve levels. `body`: GLSL run once
// the base colour is known; it can change diffuseColor, nRough, nMetal, nEmis (added light) and nBump (view-space normal
// push). `pars`: extra declarations. `light`: GLSL run on outgoingLight at the end (reflections).
export function patchNext(mat, { per, key, vertPars = '', vert = '', pars = '', body = '', light = '', envK = '', specK = '', uniforms = {}, neutral = false }) {
  mat.fog = false;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, NEXT, WAVE, per, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP;\nvarying vec3 vWN;\n${vertPars}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{
        vec4 wq = vec4(transformed, 1.0);
        vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq; wn = mat3(instanceMatrix) * wn;
        #endif
        vWP = (modelMatrix * wq).xyz; vWN = normalize(mat3(modelMatrix) * wn);
      }\n${vert}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP;\nvarying vec3 vWN;\n${DISSOLVE_PARS}\n${SKY_GLSL}
        uniform vec4 uLensA, uLensB;
        uniform float uHaze, uFloorY;
        // a neutral light seen through a lens turns that lens's colour, on each side of the ring its own
        vec3 lensLight(vec3 c){
          float inside = 1.0 - smoothstep(uWaveR - 3.0, uWaveR, distance(vWP, uWaveC));
          vec4 L = mix(uLensA, uLensB, inside);
          float m = max(c.r, max(c.g, c.b));
          float whiteness = min(c.r, min(c.g, c.b)) / max(m, 1e-4);
          return mix(c, m * mix(L.rgb, vec3(1.0), whiteness * 0.35), L.w);
        }
        ${pars}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${DISSOLVE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float nRough = roughness, nMetal = metalness;
        vec3 nEmis = vec3(0.0), nBump = vec3(0.0);
        ${body}
        ${neutral ? 'nEmis = lensLight(nEmis);' : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = nRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = nMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + nBump);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += nEmis + uWaveEdge * dEdge * 9.0;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${envK ? `reflectedLight.indirectSpecular *= ${envK};` : ''}${specK ? `reflectedLight.directSpecular *= ${specK};` : ''}`)
      .replace('#include <opaque_fragment>', `
        ${light}
        {
          vec3 vd = vWP - cameraPosition;
          float dist = length(vd);
          // haze: thicker near the floor, and it takes the colour of the sky behind
          float low = exp(-max(vWP.y - uFloorY, 0.0) * 0.012);
          float f = 1.0 - exp(-dist * uHaze * (0.35 + 1.1 * low));
          outgoingLight = mix(outgoingLight, haze(vd / dist), clamp(f, 0.0, 0.97));
        }
        #include <opaque_fragment>`);
    if (FOLD.uFoldOn.value > 0.5) foldNext(sh, mat); // (DREAM FOLD: the city bends)
  };
  mat.customProgramCacheKey = () => `next|${key}|${neutral ? 'n' : ''}${FOLD.uFoldOn.value > 0.5 ? '|fold' : ''}`;
  return mat;
}

// ------------------------------------------------------------------ the uber material
// Everything built (towers, arches, barriers, gantries, blocks) shares it. Per vertex: colour, aM (roughness, metalness,
// light, kind) and aU (metres along, metres up, a seed, the piece's height).
export const KIND = { PLAIN: 0, RED_FACADE: 1, BLUE_FACADE: 2, PANEL: 3, HAZARD: 4, CONCRETE: 5, ICE: 6, LED: 7 };

const UBER_VPARS = 'attribute vec4 aM;\nattribute vec4 aU;\nflat varying vec4 vM;\nvarying vec2 vUv2;\nflat varying vec2 vSd;';
const UBER_PARS = `
  flat varying vec4 vM; varying vec2 vUv2; flat varying vec2 vSd;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  // a soft-edged box pulse of width w (0..1) once a cell, averaged out when it gets finer than a pixel
  float pulse(float x, float w){
    float fw = fwidth(x);
    float f = fract(x);
    float a = smoothstep(0.0, fw * 1.2 + 1e-4, f) * (1.0 - smoothstep(w, w + fw * 1.2 + 1e-4, f));
    return mix(a, w, smoothstep(0.35, 0.9, fw));
  }
  // a room behind a window: the ray from the eye carried on into a box, so windows have depth as you pass
  vec3 room(vec2 uv, vec2 size, vec3 ray, float id, vec3 lit){
    vec2 f = fract(uv);
    vec3 p = vec3(f * size, 0.0), d = ray;
    d = sign(d) * max(abs(d), vec3(1e-3));
    vec3 q = (vec3(step(0.0, d.xy) * size, 4.2) - p) / d;
    float t = min(q.x, min(q.y, max(q.z, 0.0)));
    vec3 h = p + d * t;
    float back = step(q.z, min(q.x, q.y));
    float ceil_ = step(q.y, min(q.x, q.z)) * step(0.0, d.y);
    float depth = clamp(h.z / 4.2, 0.0, 1.0);
    // brightest under the ceiling lamp, falling away down the walls and to the floor
    vec3 c = lit * (0.16 + 0.75 * smoothstep(0.0, 1.0, h.y / size.y) * (1.0 - 0.55 * depth));
    // furniture and people, roughly: dark shapes against the back wall
    float sil = 1.0 - smoothstep(-0.02, 0.02, h.y / size.y - 0.16 - 0.26 * h21(vec2(floor(h.x * 1.3 + 0.5), floor(id * 97.0))));
    c *= mix(1.0, 0.35, back * sil);
    float strip = ceil_ * step(abs(fract(h.z * 0.9) - 0.5), 0.13);
    return c * (1.0 - 0.6 * ceil_) + strip * (lit + 0.25) * 1.5;
  }`;

const UBER_BODY = `
  nRough = vM.x; nMetal = vM.y;
  float kind = floor(vM.w + 0.5);
  vec3 wn = normalize(vWN);
  vec3 grit = texture2D(uNoise, vWP.xz * 0.05 + vWP.y * 0.037).rgb;
  if (kind == 1.0 || kind == 2.0) {
    // ---- a tower's skin
    bool red = kind == 1.0;
    vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), wn) + 1e-5);
    vec3 V = normalize(vWP - cameraPosition);
    vec3 ray = vec3(dot(V, T), V.y, -dot(V, wn));
    vec2 size = red ? vec2(1.55, 3.3) : vec2(1.35, 3.0);
    vec2 uv = vUv2 / size;
    vec2 id = floor(uv);
    float far = smoothstep(0.35, 1.1, max(fwidth(uv.x), fwidth(uv.y)));
    float win = red ? pulse(uv.x - 0.19, 0.62) * pulse(uv.y - 0.20, 0.62) * (1.0 - pulse(uv.y - 0.60, 0.03)) : pulse(uv.x - 0.035, 0.93) * pulse(uv.y - 0.26, 0.70);
    float r1 = h21(id + vSd.x * 17.0), r2 = h21(id.yx + vSd.x * 31.0 + 7.0);
    // whole floors tend to be lit together
    float floorOn = h21(vec2(id.y, vSd.x * 13.0));
    float on = step(red ? 0.60 : 0.56, r1 * 0.55 + floorOn * 0.45);
    vec3 lamp = red ? mix(vec3(1.0, 0.40, 0.10), vec3(1.0, 0.07, 0.05), step(0.72, r2)) : mix(vec3(0.22, 0.62, 1.0), vec3(0.03, 0.26, 1.0), step(0.5, r2));
    vec3 inside = room(uv, size, ray, r1, lamp) * on * (0.45 + r2 * 1.1);
    vec3 avg = lamp * on * 0.42;
    vec3 glow = mix(inside, avg, far) * win;
    vec3 glass = red ? vec3(0.045, 0.010, 0.012) : vec3(0.010, 0.030, 0.060);
    diffuseColor.rgb = mix(diffuseColor.rgb * (0.8 + 0.4 * grit.r), glass, win);
    nRough = mix(nRough, red ? 0.16 : 0.07, win);
    nMetal = mix(nMetal, red ? 0.35 : 0.65, win);
    nEmis += glow * (red ? 1.15 : 1.0);
    // the fins (red) and slab edges (blue) stand proud of the glass
    float fx = fract(uv.x) - 0.5;
    if (red) nBump += (viewMatrix * vec4(T, 0.0)).xyz * (1.0 - win) * sign(fx) * 0.55 * (1.0 - far);
    else nBump += vec3(viewMatrix[1].xyz) * (1.0 - win) * 0.35 * (1.0 - far);
    // panes catch the sky a little differently from each other
    nBump += (r1 - 0.5) * 0.035 * win * (1.0 - far) * (viewMatrix * vec4(T, 0.0)).xyz;
    // grime and shade toward the street
    float foot = smoothstep(0.0, 26.0, vUv2.y);
    diffuseColor.rgb *= 0.45 + 0.55 * foot;
  } else if (kind == 3.0) {
    // ---- lacquered panels: seams, a slight change of sheen from one to the next
    vec2 uv = vUv2 / vec2(2.4, 1.6);
    vec2 id = floor(uv);
    float far = smoothstep(0.3, 1.0, max(fwidth(uv.x), fwidth(uv.y)));
    float seam = 1.0 - pulse(uv.x - 0.015, 0.97) * pulse(uv.y - 0.02, 0.96);
    float r = h21(id + vSd.x);
    diffuseColor.rgb *= mix(1.0, 0.25, seam * (1.0 - far)) * (0.9 + 0.2 * r);
    nRough = clamp(nRough + (r - 0.5) * 0.12 + seam * 0.4 * (1.0 - far) + (grit.r - 0.5) * 0.12, 0.04, 1.0);
  } else if (kind == 4.0) {
    // ---- hazard chevrons, lit
    float s = pulse((vUv2.x + abs(vUv2.y - vSd.y * 0.5)) / 2.0, 0.5);
    diffuseColor.rgb = mix(vec3(0.02), diffuseColor.rgb, s);
    nEmis += diffuseColor.rgb * s * 1.6;
  } else if (kind == 5.0) {
    // ---- concrete
    float n = texture2D(uNoise, vUv2 * 0.11).r;
    float streak = texture2D(uNoise, vec2(vUv2.x * 0.23, vUv2.y * 0.012 + vSd.x)).r;
    diffuseColor.rgb *= 0.55 + 0.6 * n * (0.5 + streak);
    nRough = 0.72 + 0.2 * n;
    vec2 uv = vUv2 / vec2(4.0, 3.0);
    diffuseColor.rgb *= 1.0 - 0.5 * (1.0 - pulse(uv.x - 0.01, 0.98) * pulse(uv.y - 0.01, 0.98));
  } else if (kind == 6.0) {
    // ---- frosted glass with light inside it
    vec3 V = normalize(cameraPosition - vWP);
    float ndv = abs(dot(wn, V));
    float n = texture2D(uNoise, vUv2 * 0.13 + vSd.x).r;
    float vein = smoothstep(0.05, 0.0, abs(n - 0.5)) ;
    nEmis += diffuseColor.rgb * (0.35 + 1.1 * pow(1.0 - ndv, 2.0) + 1.5 * vein);
    nRough = 0.08 + 0.25 * n;
  } else if (kind == 7.0) {
    // ---- light let into the road: fine slats under glass
    float sl = pulse(vWP.x * 1.7 + vWP.z * 1.7, 0.55) * pulse(vWP.x * 1.7 - vWP.z * 1.7, 0.80);
    nEmis += vColor.rgb * vM.z * (0.22 + 0.95 * sl);
    diffuseColor.rgb = vec3(0.02); nRough = 0.12;
  } else {
    nRough = clamp(nRough + (grit.r - 0.5) * 0.15, 0.04, 1.0);
  }
  if (kind != 7.0) nEmis += vColor.rgb * vM.z;`;

export function uberMaterial(per, neutral) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5 });
  return patchNext(m, { per, key: 'uber', vertPars: UBER_VPARS, vert: 'vM = aM; vUv2 = aU.xy; vSd = aU.zw;', pars: UBER_PARS, body: UBER_BODY, neutral });
}
