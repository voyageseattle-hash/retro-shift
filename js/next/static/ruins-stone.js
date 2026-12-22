// ECHO RUINS' stone: one lit material for everything the old builders left, in both worlds. RED is basalt and corroded
// bronze with embers in its cracks, BLUE pale marble and frosted glass with cold light in them, and what stands in every
// world (the viaduct, the terraces) is weathered grey. Pieces are drawn with geo.js's builder and batched by world and by
// map square, like the kit's own (layers.js).

import * as THREE from '../../../vendor/three.js';
import { Geo } from '../geo.js';
import { patchNext } from '../shade.js';
import { worldOf } from '../layers.js';
import { M, solidIn } from '../../world/shift.js';

export const S = { PLAIN: 0, ASHLAR: 1, FLUTED: 2, BREAK: 3, BRONZE: 4, GLASS: 5, GLOW: 6 };

const VPARS = 'attribute vec4 aM;\nattribute vec4 aU;\nflat varying vec4 vM;\nvarying vec2 vUv2;\nflat varying float vSd;';
const PARS = `
  flat varying vec4 vM; varying vec2 vUv2; flat varying float vSd;
  uniform float uPulse;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float slot(float x, float w){ float f = fwidth(x) * 1.2 + 1e-4; float q = abs(fract(x + 0.5) - 0.5); return (1.0 - smoothstep(w, w + f, q)) * (1.0 - smoothstep(0.25, 0.8, f)); }`;
// aU: metres along and up; aM: roughness, metalness, light in the cracks, kind; colour: the stone's own
const BODY = (world) => `
  nRough = vM.x; nMetal = vM.y;
  float kind = floor(vM.w + 0.5), live = vM.z;
  vec3 wn = normalize(vWN), an = abs(wn);
  // the grain is laid on from whichever side the face looks to
  vec2 sp = an.y > 0.6 ? vWP.xz : an.x > an.z ? vWP.zy : vWP.xy;
  vec4 big = texture2D(uNoise, sp * 0.019 + vSd * 3.1);
  vec4 mid = texture2D(uNoise, sp * 0.092 + vSd);
  vec4 fine = texture2D(uNoise, sp * 0.61);
  float close = 1.0 - smoothstep(60.0, 220.0, distance(vWP, cameraPosition));
  // a bump that follows the noise's slope across the face
  vec3 T = an.y > 0.6 ? vec3(1.0, 0.0, 0.0) : an.x > an.z ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
  vec3 B = an.y > 0.6 ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec2 sl = (mid.ba - 0.5) * 0.55 + (fine.ba - 0.5) * 0.7 * close + (big.ba - 0.5) * 0.3;
  if (kind == 3.0) sl *= 2.4;
  vec3 stone = diffuseColor.rgb;
  float worn = mid.r * 0.6 + fine.r * 0.4;
  if (kind == 6.0) {
    nEmis += stone * live;
    diffuseColor.rgb = vec3(0.0);
  } else if (kind == 5.0) {
    // frosted glass, lit from inside, thicker and darker at its heart
    vec3 V = normalize(cameraPosition - vWP);
    float rim = pow(1.0 - abs(dot(wn, V)), 2.0);
    float vein = smoothstep(0.045, 0.0, abs(mid.r - 0.5)) + 0.5 * smoothstep(0.03, 0.0, abs(big.r - 0.5));
    nEmis += stone * live * (0.10 + 0.55 * rim + 0.9 * vein + 0.25 * big.r);
    diffuseColor.rgb = stone * 0.35;
    nRough = 0.10 + 0.35 * fine.r;
    sl *= 0.4;
  } else {
    // strata, stains and lichen: no two blocks weathered alike
    vec2 blk = floor(vUv2 / vec2(3.6, 1.9));
    float r = h21(blk + vSd * 17.0);
    stone *= 0.42 + 0.95 * worn;
    stone *= 0.72 + 0.5 * big.r;
    if (kind == 1.0) {
      // big dressed blocks, staggered, their joints eaten back
      vec2 uv = vUv2 / vec2(3.6, 1.9); uv.x += 0.5 * mod(floor(uv.y), 2.0);
      float eat = (mid.r - 0.42) * 0.05;
      float j = max(slot(uv.x, 0.010 + eat * 0.6), slot(uv.y, 0.018 + eat));
      vec2 id = floor(uv + 0.5 * 0.0); r = h21(id + vSd * 17.0);
      // (far off the courses are too fine to see: bigger ones take over)
      vec2 uw = fwidth(vUv2 / vec2(3.6, 1.9));
      float nearK = 1.0 - smoothstep(0.10, 0.32, max(uw.x, uw.y));
      vec2 ub = vUv2 / vec2(18.0, 9.5); ub.x += 0.5 * mod(floor(ub.y), 2.0);
      float r8 = h21(floor(ub) + vSd * 11.0), bigK = 1.0 - smoothstep(0.10, 0.32, max(uw.x, uw.y) / 5.0);
      float j8 = max(slot(ub.x, 0.012), slot(ub.y, 0.022)) * bigK;
      j = mix(j8, j, nearK); r = mix(mix(0.5, r8, bigK), r, nearK);
      stone *= (0.74 + 0.5 * r) * (1.0 - 0.8 * j);
      nBump += (viewMatrix * vec4((r - 0.5) * 0.10 * T + (fract(r * 7.0) - 0.5) * 0.10 * B, 0.0)).xyz * close;
      vec2 f = fract(uv) - 0.5;
      nBump += (viewMatrix * vec4(T * sign(f.x) * smoothstep(0.44, 0.5, abs(f.x)) * 0.5 + B * sign(f.y) * smoothstep(0.40, 0.5, abs(f.y)) * 0.6, 0.0)).xyz * close;
      nRough += 0.12 * j;
    }
    // rain and rust run down the faces
    float run = texture2D(uNoise, vec2((sp.x) * 0.16, sp.y * 0.012 + vSd)).r;
    stone *= mix(1.0, 0.45 + 0.9 * run, (1.0 - an.y) * 0.8);
    if (kind == 4.0) {
      // bronze gone green in its hollows
      float pat = smoothstep(0.46, 0.60, mid.r * 0.6 + run * 0.45);
      ${world === 'blue' ? 'vec3 pc = vec3(0.10, 0.30, 0.42);' : world === 'red' ? 'vec3 pc = vec3(0.24, 0.045, 0.02);' : 'vec3 pc = vec3(0.10, 0.16, 0.16);'}
      stone = mix(stone, pc, pat);
      nRough = mix(nRough, 0.8, pat); nMetal = mix(nMetal, 0.15, pat);
      sl *= 0.6;
    }
    // cracks with the world's light in them: thin lines where two noises cross zero, only in places
    // (read from the noise's softer levels: the sharp ones break a crack up into islands)
    float m1 = texture2D(uNoise, sp * 0.075 + vSd * 5.3, 3.4).r, m2 = texture2D(uNoise, sp * 0.031 + vSd * 2.7, 3.0).r;
    float c1 = abs(m1 - 0.5 + (fine.r - 0.5) * 0.02), c2 = abs(m2 - 0.5 + (mid.r - 0.5) * 0.05);
    // (measured in metres across the face, so a crack is a hand wide whatever the noise is doing there)
    float px = max(length(fwidth(sp)), 1e-4);
    float d1 = c1 / max(fwidth(c1), 1e-5) * px, d2 = c2 / max(fwidth(c2), 1e-5) * px;
    float w = kind == 3.0 ? 0.09 : 0.040;
    float far = smoothstep(0.12, 0.6, px);
    float vein = max(1.0 - smoothstep(w, w * 1.6 + px, d1), 1.0 - smoothstep(w * 1.4, w * 2.2 + px, d2)) * mix(1.0, 0.25, far);
    float where = kind == 3.0 ? 1.0 : smoothstep(0.53, 0.64, texture2D(uNoise, sp * 0.0071 + 0.37 + vSd).r);
    float beat = 0.7 + 0.3 * sin(uTime * 1.3 + vWP.y * 0.12 + vSd * 40.0) + uPulse;
    ${world === 'red' ? 'vec3 hot = mix(vec3(1.0, 0.10, 0.02), vec3(1.0, 0.42, 0.08), vein);' : world === 'blue' ? 'vec3 hot = mix(vec3(0.03, 0.30, 1.0), vec3(0.35, 0.80, 1.0), vein);' : 'vec3 hot = vec3(0.0);'}
    stone *= 1.0 - 0.75 * vein * mix(0.6, 1.0, where);
    nEmis += hot * vein * where * live * beat * 1.9;
    // the light bleeds a little into the stone round it
    nEmis += hot * where * live * beat * 0.10 * exp(-min(d1, d2) * 1.6) * (kind == 3.0 ? 3.0 : 1.6);
    // tops gather pale dust, feet stay wet and dark
    stone = mix(stone, stone * 1.35 + 0.012, smoothstep(0.6, 0.95, wn.y));
    float tide = smoothstep(9.0, 1.0, vWP.y - uFloorY + (mid.r - 0.5) * 6.0);
    stone *= 1.0 - 0.6 * tide;
    nRough = mix(clamp(nRough + (worn - 0.5) * 0.3, 0.08, 1.0), 0.16, tide * 0.8);
    diffuseColor.rgb = stone;
  }
  nBump -= (viewMatrix * vec4(T * sl.x + B * sl.y, 0.0)).xyz * mix(0.35, 1.0, close);`;

export const PULSE = { uPulse: { value: 0 } }; // (the quake shakes the light in every crack: next/quake.js)

export function stoneMaterial(per, world, neutral) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.8, metalness: 0 });
  return patchNext(m, { per, key: `ruin-${world}`, uniforms: PULSE, vertPars: VPARS, vert: 'vM = aM; vUv2 = aU.xy; vSd = aU.z;', pars: PARS, body: BODY(world), neutral, envK: '0.75' });
}

// Base looks: [colour, roughness, metalness, light in the cracks, kind]
export const RUIN = {
  red: { stone: [0.135, 0.060, 0.056], dark: [0.060, 0.026, 0.026], metal: [0.46, 0.17, 0.055], glow: [1, 0.20, 0.04] },
  blue: { stone: [0.64, 0.74, 0.88], dark: [0.24, 0.33, 0.47], metal: [0.36, 0.52, 0.66], glow: [0.12, 0.55, 1] },
  both: { stone: [0.28, 0.18, 0.40], dark: [0.12, 0.07, 0.2], metal: [0.4, 0.3, 0.55], glow: [0.6, 0.15, 1] },
  all: { stone: [0.235, 0.225, 0.25], dark: [0.11, 0.105, 0.125], metal: [0.36, 0.34, 0.34], glow: [0.7, 0.6, 1] },
};

const CELL = 320;
// Batches of stone, by world and place.
export class Quarry {
  constructor(world) {
    this.world = world;
    this.geos = new Map();
    this.meshes = [];
    this.mats = new Map();
  }
  g(mask, x, z) {
    const key = `${mask}|${Math.floor(x / CELL)}|${Math.floor(z / CELL)}`;
    let G = this.geos.get(key);
    if (!G) {
      this.geos.set(key, (G = new Geo()));
      G.mask = mask;
      G.w = RUIN[worldOf(mask)];
    }
    return G;
  }
  mat(mask) {
    let m = this.mats.get(mask);
    if (!m) {
      const L = this.world.layers;
      this.mats.set(mask, (m = stoneMaterial(L.per(mask), worldOf(mask), mask === M.ALL)));
      L.extra.push({ mask, mat: m });
    }
    return m;
  }
  build() {
    for (const G of this.geos.values()) {
      if (!G.n) continue;
      const o = new THREE.Mesh(G.buffer(), this.mat(G.mask));
      o.userData.mask = G.mask;
      o.userData.quarry = true;
      o.castShadow = o.receiveShadow = true;
      this.meshes.push(o);
      this.world.group.add(o);
    }
    this.geos.clear();
  }
  // (a world that isn't there throws no shadow)
  shadows(mode) {
    if (this.mode === mode) return;
    this.mode = mode;
    for (const o of this.meshes) o.castShadow = solidIn(o.userData.mask, mode);
  }
}

// One hash for everything here: the same course every time, and nothing drawn from the race's dice.
export function dice(seed) {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// A rough block or boulder at the origin of a placement: a box whose corners have been knocked about.
export function chunk(G, x, y, z, w, h, d, rnd, turn = [rnd() * 6.3, (rnd() - 0.5) * 0.9, (rnd() - 0.5) * 0.9], rough = 0.32) {
  const [a, b, c] = turn;
  const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b), cc = Math.cos(c), sc = Math.sin(c);
  const P = [];
  for (const [sx, sy, sz] of [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1], [-1, 1, -1], [1, 1, -1], [1, 1, 1], [-1, 1, 1]]) {
    let X = (sx * w * (1 - rough * rnd())) / 2, Y = (sy * h * (1 - rough * rnd())) / 2, Z = (sz * d * (1 - rough * rnd())) / 2;
    [Y, Z] = [Y * cb - Z * sb, Y * sb + Z * cb];
    [X, Y] = [X * cc - Y * sc, X * sc + Y * cc];
    [X, Z] = [X * ca + Z * sa, -X * sa + Z * ca];
    P.push([x + X, y + Y, z + Z]);
  }
  const n = (q) => {
    const m = [0, 1, 2].map((k) => (P[q[0]][k] + P[q[1]][k] + P[q[2]][k] + P[q[3]][k]) / 4 - [x, y, z][k]);
    const l = Math.hypot(...m) || 1;
    return m.map((v) => v / l);
  };
  for (const q of [[0, 1, 2, 3], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]]) {
    const N = n(q);
    // (two triangles, each with its own facing: a knocked block isn't flat)
    for (const [i, j, k] of [[0, 1, 2], [0, 2, 3]]) {
      const A = P[q[i]], B = P[q[j]], C = P[q[k]];
      const e = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], f = [C[0] - A[0], C[1] - A[1], C[2] - A[2]];
      let m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]];
      const l = Math.hypot(...m) || 1;
      const s = m[0] * N[0] + m[1] * N[1] + m[2] * N[2] < 0 ? -1 / l : 1 / l;
      m = m.map((v) => v * s);
      const U = [[0, 0], [w, 0], [w, h], [0, h]];
      G.tri(A, B, C, m, [U[i], U[j], U[k]]);
    }
  }
}
