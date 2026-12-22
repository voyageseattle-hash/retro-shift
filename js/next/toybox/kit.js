// The TOYBOX CUP's materials in NEXT GEN: moulded plastic, lacquered wood, printed card, felt, chrome, marbles, boiled
// sweets. Same vertex layout as the shared kit (next/geo.js), so shapes are built the same way; only the material differs.
//
//   const K = toys(world);                       one per course
//   K.g(mask, x, z)                              a ToyGeo to draw standing pieces into (batched by world and map square)
//   K.mesh(mask, (G) => ...)                     a piece that moves: a Mesh of its own, that comes and goes with its world
//   G.mat(col, rough, metal, light, T.WOOD, seed, size)

import * as THREE from '../../../vendor/three.js';
import { M } from '../../world/shift.js';
import { Geo, cross, norm, sub, len } from '../geo.js';
import { patchNext, SHINE } from '../shade.js';
import { worldOf } from '../layers.js';

const TAU = Math.PI * 2;
const CELL = 220;

// PLASTIC toy-brick plastic. WOOD grain along u, lacquered. CARD printed board: halftone in a darker ink (seed: how much ink,
// size: dot pitch in metres). FELT woven cloth. METAL brushed along u. MARBLE glass with a swirl. LAMP a bulb or tube.
// CANDY a clear sweet, lit from inside. RUBBER. CHECK two tones in squares of `size` metres.
export const T = { PLASTIC: 0, WOOD: 1, CARD: 2, FELT: 3, METAL: 4, MARBLE: 5, LAMP: 6, CANDY: 7, RUBBER: 8, CHECK: 9 };

// Paint, linear. RED things are cherry, coral and brass; BLUE things cobalt, sky and chrome; shared things cream, wood, yellow.
export const PAINT = {
  cherry: [0.62, 0.018, 0.022], coral: [0.85, 0.12, 0.05], wine: [0.20, 0.012, 0.022], brass: [0.75, 0.38, 0.10],
  cobalt: [0.012, 0.08, 0.55], sky: [0.06, 0.38, 0.85], navy: [0.010, 0.025, 0.12], chrome: [0.62, 0.66, 0.72],
  violet: [0.26, 0.04, 0.55], cream: [0.62, 0.54, 0.40], white: [0.75, 0.74, 0.72], yellow: [0.85, 0.46, 0.03],
  mint: [0.10, 0.50, 0.30], wood: [0.36, 0.16, 0.055], dark: [0.10, 0.042, 0.018], black: [0.02, 0.02, 0.024], steel: [0.35, 0.36, 0.40],
};
// The paint, trim and light of a world, for pieces drawn alike in either.
export const WORLD = {
  red: { paint: PAINT.cherry, pale: PAINT.coral, deep: PAINT.wine, trim: PAINT.brass, light: [1, 0.12, 0.04], hot: [1, 0.42, 0.12] },
  blue: { paint: PAINT.cobalt, pale: PAINT.sky, deep: PAINT.navy, trim: PAINT.chrome, light: [0.04, 0.36, 1], hot: [0.35, 0.8, 1] },
  both: { paint: PAINT.violet, pale: [0.5, 0.14, 0.8], deep: [0.07, 0.015, 0.16], trim: PAINT.chrome, light: [0.55, 0.10, 1], hot: [0.8, 0.45, 1] },
  all: { paint: PAINT.cream, pale: PAINT.white, deep: PAINT.dark, trim: PAINT.steel, light: [1, 0.62, 0.22], hot: [1, 0.85, 0.6] },
};
export const paintOf = (mask) => WORLD[worldOf(mask)];

const VPARS = 'attribute vec4 aM;\nattribute vec4 aU;\nflat varying vec4 vM;\nvarying vec2 vUv2;\nflat varying vec2 vSd;';
const PARS = `
  flat varying vec4 vM; varying vec2 vUv2; flat varying vec2 vSd;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }`;
const BODY = `
  nRough = vM.x; nMetal = vM.y;
  float kind = floor(vM.w + 0.5);
  vec3 wn = normalize(vWN + 1e-6);
  vec3 V = normalize(cameraPosition - vWP);
  float ndv = abs(dot(wn, V)), rim = pow(1.0 - ndv, 3.0);
  // which way u and v run on this face, in view space, for the bumps
  vec3 du = dFdx(vWP) * dFdy(vUv2.y) - dFdy(vWP) * dFdx(vUv2.y);
  vec3 bu = (viewMatrix * vec4(du / max(length(du), 1e-6), 0.0)).xyz;
  vec4 grit = texture2D(uNoise, vUv2 * 0.11 + vSd.x);
  float fine = max(fwidth(vUv2.x), fwidth(vUv2.y));
  if (kind == 1.0) {
    // ---- wood: long grain, rings, a coat of varnish with the pores showing through
    float g = texture2D(uNoise, vec2(vUv2.x * 0.012, vUv2.y * 0.21) + vSd.x * 3.7).r;
    float g2 = texture2D(uNoise, vec2(vUv2.x * 0.05, vUv2.y * 1.1) + vSd.x).r;
    float ring = 0.5 + 0.5 * sin(g * 46.0 + vUv2.y * 0.6);
    diffuseColor.rgb *= mix(vec3(0.52, 0.44, 0.38), vec3(1.28, 1.2, 1.08), ring * 0.62 + g2 * 0.38);
    nRough = clamp(nRough + (g2 - 0.5) * 0.22, 0.05, 1.0);
    nBump += bu * (g2 - 0.5) * 0.10 * (1.0 - smoothstep(0.1, 0.6, fine));
  } else if (kind == 2.0) {
    // ---- card: paper fibre, and a halftone screen in a darker ink that swells toward the foot
    float ink = vSd.x, pitch = max(vSd.y, 0.05);
    vec2 q = mat2(0.7071, -0.7071, 0.7071, 0.7071) * vUv2 / pitch;
    float d = length(fract(q) - 0.5);
    float want = clamp(ink * (0.35 + 0.9 * texture2D(uNoise, vUv2 * 0.02).r), 0.0, 0.95);
    float r = sqrt(want / 3.1416) , aa = fwidth(q.x) + fwidth(q.y);
    float dots = mix(1.0 - smoothstep(r - aa * 0.5, r + aa * 0.5, d), want, smoothstep(0.35, 0.8, aa));
    diffuseColor.rgb *= mix(1.0, 0.30, dots) * (0.86 + 0.28 * grit.g * (1.0 - smoothstep(0.02, 0.2, fine)) );
    nRough = 0.82; nMetal = 0.0;
    nBump += bu * (grit.b - 0.5) * 0.12;
    // a little light comes through thin board
    nEmis += diffuseColor.rgb * 0.05;
  } else if (kind == 3.0) {
    // ---- felt and cloth: a weave, and the soft bright edge cloth has
    vec2 q = vUv2 * 5.0;
    float w = (0.5 + 0.5 * sin(q.x * 6.2832)) * (0.5 + 0.5 * sin(q.y * 6.2832 + 3.14 * step(0.5, fract(q.x * 0.5))));
    w = mix(w, 0.25, smoothstep(0.03, 0.09, fine));
    diffuseColor.rgb *= (0.55 + 0.7 * w) * (0.75 + 0.5 * grit.r);
    nRough = 0.95; nMetal = 0.0;
    nEmis += diffuseColor.rgb * rim * 0.35;
  } else if (kind == 4.0) {
    // ---- brushed metal
    float b = texture2D(uNoise, vec2(vUv2.x * 0.02, vUv2.y * 2.3) + vSd.x).g;
    float wear = smoothstep(0.52, 0.72, grit.r);
    nRough = clamp(nRough + (b - 0.5) * 0.22 * (1.0 - smoothstep(0.02, 0.25, fine)) + wear * 0.14, 0.03, 1.0);
    diffuseColor.rgb *= 1.0 - 0.28 * wear;
    nMetal = 1.0;
  } else if (kind == 5.0) {
    // ---- a glass marble: a twist of colour deep inside, a clean hard shine outside
    vec3 q = vWP * 0.6 - V * 0.35;
    float n = texture2D(uNoise, vUv2 * vec2(0.21, 0.13) + V.xy * 0.05 + vSd.x).r;
    float ribbon = smoothstep(0.09, 0.02, abs(n - 0.5)) + 0.6 * smoothstep(0.05, 0.01, abs(n - 0.62));
    nEmis += diffuseColor.rgb * (0.10 + 0.95 * ribbon * (0.3 + 0.7 * ndv) + 0.55 * rim);
    diffuseColor.rgb *= 0.25;
    nRough = 0.03; nMetal = 0.15;
  } else if (kind == 6.0) {
    // ---- a lamp: brightest looking into it
    nEmis += diffuseColor.rgb * vM.z * (0.45 + 0.75 * ndv * ndv);
    diffuseColor.rgb *= 0.1; nRough = 0.2;
  } else if (kind == 7.0) {
    // ---- a boiled sweet: light carried through to the thin edges, sugar flaws inside
    float flaw = smoothstep(0.56, 0.75, grit.r);
    nEmis += diffuseColor.rgb * (0.10 + 0.5 * rim + 0.14 * flaw);
    nRough = 0.05; nMetal = 0.0;
  } else if (kind == 9.0) {
    // ---- a check
    vec2 q = vUv2 / max(vSd.y, 0.05);
    vec2 f = abs(fract(q * 0.5) - 0.5) - 0.25, w = fwidth(q) * 0.5 + 1e-4;
    float c = 0.5 - 0.5 * clamp(f.x / w.x, -1.0, 1.0) * clamp(f.y / w.y, -1.0, 1.0);
    diffuseColor.rgb *= mix(0.16, 1.0, c);
    nRough = clamp(nRough + (grit.r - 0.5) * 0.12, 0.04, 1.0);
  } else {
    // ---- plastic (and rubber): an even mould, faint swirls in the sheen, colour glowing at the edges
    float rub = step(7.5, kind);
    nRough = clamp(nRough + (grit.r - 0.5) * mix(0.10, 0.25, rub), 0.04, 1.0);
    nEmis += diffuseColor.rgb * rim * 0.22 * (1.0 - rub);
    diffuseColor.rgb *= 0.94 + 0.12 * grit.r;
  }
  if (kind != 6.0) nEmis += vColor.rgb * vM.z;`;

export function toyMaterial(per, neutral) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, metalness: 0 });
  return patchNext(m, { per, key: 'toy', vertPars: VPARS, vert: 'vM = aM; vUv2 = aU.xy; vSd = aU.zw;', pars: PARS, body: BODY, neutral, specK: SHINE });
}

// The shared shapes (box, beam, prism, sweep), plus round ones.
export class ToyGeo extends Geo {
  // A profile [[radius, height], ...] turned about an axis (unit vector, up by default) through p.
  lathe(p, prof, { axis = [0, 1, 0], n = 24, smooth = true, from = 0, arc = TAU } = {}) {
    const s = norm(cross(Math.abs(axis[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], axis)), t = cross(axis, s);
    const at = ([r, h], a) => [0, 1, 2].map((q) => p[q] + axis[q] * h + (s[q] * Math.cos(a) + t[q] * Math.sin(a)) * r);
    const nrm = (k) => {
      const a = prof[Math.max(0, k - 1)], b = prof[Math.min(prof.length - 1, k + 1)];
      return [b[1] - a[1], a[0] - b[0]]; // [out, along]
    };
    const N = (o, a) => norm([0, 1, 2].map((q) => axis[q] * o[1] + (s[q] * Math.cos(a) + t[q] * Math.sin(a)) * o[0]));
    let v = 0;
    for (let k = 0; k < prof.length - 1; k++) {
      const h = Math.hypot(prof[k + 1][0] - prof[k][0], prof[k + 1][1] - prof[k][1]);
      if (h < 1e-6) continue;
      const flat = [prof[k + 1][1] - prof[k][1], prof[k][0] - prof[k + 1][0]];
      const R = Math.max(prof[k][0], prof[k + 1][0]);
      for (let i = 0; i < n; i++) {
        const a = from + (i / n) * arc, b = from + ((i + 1) / n) * arc;
        const n0 = smooth ? nrm(k) : flat, n1 = smooth ? nrm(k + 1) : flat;
        this.quad(at(prof[k], a), at(prof[k], b), at(prof[k + 1], b), at(prof[k + 1], a), [N(n0, a), N(n0, b), N(n1, b), N(n1, a)], [[a * R, v], [b * R, v], [b * R, v + h], [a * R, v + h]]);
      }
      v += h;
    }
  }
  sphere(x, y, z, r, n = 20) {
    const m = Math.max(6, n >> 1);
    this.lathe([x, y, z], Array.from({ length: m + 1 }, (_, k) => [Math.sin((k / m) * Math.PI) * r, -Math.cos((k / m) * Math.PI) * r]), { n });
  }
  // A round tube through points [[x, y, z], ...].
  tube(pts, r, { n = 8, closed = false } = {}) {
    const P = closed ? [...pts, pts[0], pts[1]] : pts;
    let up = null;
    const fr = [];
    for (let i = 0; i < P.length; i++) {
      const d = norm(sub(P[Math.min(P.length - 1, i + 1)], P[Math.max(0, i - 1)]));
      let s = cross(up || (Math.abs(d[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0]), d);
      if (len(s) < 1e-4) s = cross([0.3, 0.5, 0.8], d);
      s = norm(s);
      up = cross(d, s);
      fr.push({ p: P[i], s, t: up });
    }
    if (closed) fr.length -= 1;
    const sec = Array.from({ length: n }, (_, k) => [Math.cos((k / n) * TAU) * r, Math.sin((k / n) * TAU) * r]);
    const base = [this.col, this.r, this.m, this.e, this.k, this.seed, this.h];
    this.sweep(fr, sec, { smooth: true, base });
  }
  // A flat outline [[x, y], ...] cut from board of thickness d, standing at p, facing yaw. edge: the cut edge's material.
  cutout(p, out, d, yaw = 0, edge = null) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    const at = ([x, y], z) => [p[0] + x * c + z * s, p[1] + y, p[2] - x * s + z * c];
    const tri = THREE.ShapeUtils.triangulateShape(out.map(([x, y]) => new THREE.Vector2(x, y)), []);
    const base = [this.col, this.r, this.m, this.e, this.k, this.seed, this.h];
    for (const z of [-1, 1]) for (const f of tri) this.tri(...f.map((i) => at(out[i], (z * d) / 2)), [s * z, 0, c * z], f.map((i) => out[i]));
    if (edge) this.mat(...edge);
    let area = 0;
    out.forEach((a, i) => { const b = out[(i + 1) % out.length]; area += a[0] * b[1] - b[0] * a[1]; });
    out.forEach((a, i) => {
      const b = out[(i + 1) % out.length];
      const n = [(b[1] - a[1]) * Math.sign(area), (a[0] - b[0]) * Math.sign(area)];
      this.quad(at(a, -d / 2), at(b, -d / 2), at(b, d / 2), at(a, d / 2), norm([n[0] * c, n[1], -n[0] * s]));
    });
    this.mat(...base);
  }
}

class Kit {
  constructor(world) {
    this.world = world;
    this.L = world.layers;
    this.geos = new Map();
    this.mats = new Map();
    this.loose = [];
    const build = this.L.build.bind(this.L);
    this.L.build = () => {
      const g = build();
      this.flush(g);
      return g;
    };
  }
  mat(mask) {
    let m = this.mats.get(mask);
    if (!m) {
      this.mats.set(mask, (m = toyMaterial(this.L.per(mask), mask === M.ALL)));
      this.L.extra.push({ mask, mat: m });
    }
    return m;
  }
  g(mask, x = 0, z = 0) {
    const key = `${mask}|${Math.floor(x / CELL)}|${Math.floor(z / CELL)}`;
    let g = this.geos.get(key);
    if (!g) {
      this.geos.set(key, (g = new ToyGeo()));
      g.mask = mask;
    }
    return g;
  }
  mesh(mask, fill, { shadow = true } = {}) {
    const G = new ToyGeo();
    fill(G, paintOf(mask));
    const o = new THREE.Mesh(G.buffer(), this.mat(mask));
    o.receiveShadow = true;
    if (shadow) {
      o.castShadow = true;
      o.userData.mask = mask; // (layers.js turns its shadow off with its world)
      (this.L.meshes || this.loose).push(o);
    }
    return o;
  }
  flush(group) {
    for (const G of this.geos.values()) {
      if (!G.n) continue;
      const o = new THREE.Mesh(G.buffer(), this.mat(G.mask));
      o.userData.mask = G.mask;
      o.castShadow = o.receiveShadow = true;
      o.matrixAutoUpdate = false;
      this.L.meshes.push(o);
      group.add(o);
    }
    this.L.meshes.push(...this.loose);
    this.geos.clear();
    this.loose.length = 0;
  }
}
export const toys = (world) => (world.toyKit ||= new Kit(world));
