// Solid geometry for NEXT GEN: chamfered boxes, tapered prisms, swept arches, beams, towers. Everything is written into one
// vertex layout (position, normal, colour, aM, aU: see shade.js), so a whole world draws with one material.

import * as THREE from '../../vendor/three.js';
import { KIND } from './shade.js';

const _c = new THREE.Color();
const TAU = Math.PI * 2;
const UP = [0, 1, 0];
export const STRIDE = 17; // position 3, normal 3, colour 3, aM 4, aU 4

export class Geo {
  constructor() {
    this.a = new Float32Array(STRIDE * 1024);
    this.n = 0;
    this.r = 0.5;
    this.m = 0.5;
    this.e = 0;
    this.k = 0;
    this.seed = 0;
    this.h = 1;
    this.col = [1, 1, 1];
    this.air = []; // light in the air (glow.js)
  }
  // A halo of radius r round a lamp at p; a shaft of light from a down to b, r wide there; a pool of radius r on a surface
  // with axes u and v. col: linear [r, g, b], already as bright as it should be.
  halo(p, r, col) {
    this.air.push({ t: 0, p, r, c: col });
  }
  shaft(a, b, r, col) {
    this.air.push({ t: 1, p: a, b, r, c: col });
  }
  pool(p, u, v, r, col, long = 1) {
    this.air.push({ t: 2, p, u, v, r, c: col, long });
  }
  // The look of whatever is drawn next. col: a hex colour or a linear [r, g, b].
  mat(col, rough = 0.5, metal = 0.5, light = 0, kind = KIND.PLAIN, seed = 0, h = 1) {
    if (Array.isArray(col)) this.col = col;
    else {
      _c.set(col);
      this.col = [_c.r, _c.g, _c.b];
    }
    this.r = rough;
    this.m = metal;
    this.e = light;
    this.k = kind;
    this.seed = seed;
    this.h = h;
    return this;
  }
  v(p, n, u, w) {
    if ((this.n + 1) * STRIDE > this.a.length) {
      const b = new Float32Array(this.a.length * 2);
      b.set(this.a);
      this.a = b;
    }
    // (a sliver has no normal; a zero one turns to NaN in the shader, and the bloom spreads one NaN pixel over the frame)
    if (!(n[0] * n[0] + n[1] * n[1] + n[2] * n[2] > 1e-8)) n = UP;
    const a = this.a, o = this.n * STRIDE, c = this.col;
    a[o] = p[0]; a[o + 1] = p[1]; a[o + 2] = p[2];
    a[o + 3] = n[0]; a[o + 4] = n[1]; a[o + 5] = n[2];
    a[o + 6] = c[0]; a[o + 7] = c[1]; a[o + 8] = c[2];
    a[o + 9] = this.r; a[o + 10] = this.m; a[o + 11] = this.e; a[o + 12] = this.k;
    a[o + 13] = u; a[o + 14] = w; a[o + 15] = this.seed; a[o + 16] = this.h;
    this.n++;
  }
  // A quad a b c d round its edge. N: one normal, or four. uv: four [u, v] in metres (made from the sides if left out).
  // The winding follows the normal, so either order works.
  quad(a, b, c, d, N = null, uv = null) {
    const g = cross(sub(b, a), sub(d, a));
    let gl = len(g);
    if (gl < 1e-9) {
      const g2 = cross(sub(c, a), sub(d, a));
      g[0] = g2[0]; g[1] = g2[1]; g[2] = g2[2];
      gl = len(g) || 1;
    }
    const flat = [g[0] / gl, g[1] / gl, g[2] / gl];
    const four = N && Array.isArray(N[0]);
    const n0 = four ? N : [N || flat, N || flat, N || flat, N || flat];
    if (!uv) {
      const w = len(sub(b, a)), h = len(sub(d, a));
      uv = [[0, 0], [w, 0], [w, h], [0, h]];
    }
    const flip = dot(flat, n0[0]) < 0;
    const P = [a, b, c, d];
    for (const i of flip ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) this.v(P[i], n0[i], uv[i][0], uv[i][1]);
  }
  tri(a, b, c, N = null, uv = [[0, 0], [1, 0], [0, 1]]) {
    const g = cross(sub(b, a), sub(c, a));
    const l = len(g) || 1;
    const flat = [g[0] / l, g[1] / l, g[2] / l];
    const n = N || flat;
    const P = [a, b, c];
    for (const i of dot(flat, n) < 0 ? [0, 2, 1] : [0, 1, 2]) this.v(P[i], n, uv[i][0], uv[i][1]);
  }

  // ---------------------------------------------------------------- shapes
  // A box with its edges cut (so they catch the light), turned by yaw about its centre.
  box(cx, cy, cz, w, h, d, yaw = 0, bevel = null) {
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const R = (x, y, z) => [cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs];
    const Nn = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [(x * cs + z * sn) / l, y / l, (-x * sn + z * cs) / l]; };
    const X = w / 2, Y = h / 2, Z = d / 2;
    const b = Math.min(bevel ?? 0.06 * Math.min(w, h, d) + 0.02, X * 0.45, Y * 0.45, Z * 0.45);
    const x = X - b, y = Y - b, z = Z - b;
    for (const s of [-1, 1]) {
      this.quad(R(s * X, -y, -z), R(s * X, -y, z), R(s * X, y, z), R(s * X, y, -z), Nn(s, 0, 0), rect(-z, z, -y + Y, y + Y));
      this.quad(R(-x, s * Y, -z), R(x, s * Y, -z), R(x, s * Y, z), R(-x, s * Y, z), Nn(0, s, 0), rect(-x, x, -z, z));
      this.quad(R(-x, -y, s * Z), R(x, -y, s * Z), R(x, y, s * Z), R(-x, y, s * Z), Nn(0, 0, s), rect(-x, x, -y + Y, y + Y));
    }
    if (b < 1e-4) return;
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      this.quad(R(s * X, t * y, -z), R(s * X, t * y, z), R(s * x, t * Y, z), R(s * x, t * Y, -z), Nn(s, t, 0));
      this.quad(R(s * X, -y, t * z), R(s * X, y, t * z), R(s * x, y, t * Z), R(s * x, -y, t * Z), Nn(s, 0, t));
      this.quad(R(-x, s * Y, t * z), R(x, s * Y, t * z), R(x, s * y, t * Z), R(-x, s * y, t * Z), Nn(0, s, t));
      for (const q of [-1, 1]) this.tri(R(s * X, t * y, q * z), R(s * x, t * Y, q * z), R(s * x, t * y, q * Z), Nn(s, t, q));
    }
  }
  // A straight beam from a to b, square section r (half width).
  beam(a, b, r = 0.1, r2 = r) {
    const d = sub(b, a), L = len(d);
    if (L < 1e-4) return;
    const w = [d[0] / L, d[1] / L, d[2] / L];
    const up = Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0];
    const s = norm(cross(up, w)), t = cross(w, s);
    const P = (o, i, j) => [o[0] + s[0] * i * r + t[0] * j * r2, o[1] + s[1] * i * r + t[1] * j * r2, o[2] + s[2] * i * r + t[2] * j * r2];
    const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
    for (let k = 0; k < 4; k++) {
      const [i, j] = C[k], [p, q] = C[(k + 1) % 4];
      const n = norm([s[0] * (i + p) + t[0] * (j + q), s[1] * (i + p) + t[1] * (j + q), s[2] * (i + p) + t[2] * (j + q)]);
      this.quad(P(a, i, j), P(b, i, j), P(b, p, q), P(a, p, q), n, [[0, 0], [0, L], [2 * r, L], [2 * r, 0]]);
    }
    this.quad(P(a, -1, -1), P(a, 1, -1), P(a, 1, 1), P(a, -1, 1), [-w[0], -w[1], -w[2]]);
    this.quad(P(b, -1, -1), P(b, 1, -1), P(b, 1, 1), P(b, -1, 1), w);
  }
  // A prism over an outline (points [x, z] round the middle), from y0 to y1, scaled s0 at the foot to s1 at the head and
  // turned by a0 to a1. smooth: rounded sides. cap: a lid on top. slope: the head cut at an angle (metres across).
  prism(cx, cz, out, y0, y1, { s0 = 1, s1 = 1, a0 = 0, a1 = a0, smooth = false, cap = true, slope = 0, v0 = 0, segs = 1, capMat = null } = {}) {
    const n = out.length;
    const at = (k, t) => {
      const s = s0 + (s1 - s0) * t, a = a0 + (a1 - a0) * t, c = Math.cos(a), z = Math.sin(a);
      const [x, q] = out[k % n];
      const X = (x * c + q * z) * s, Z = (-x * z + q * c) * s;
      return [cx + X, y0 + (y1 - y0) * t + (t === 1 ? slope * (x / (Math.abs(out[0][0]) || 1)) : 0), cz + Z];
    };
    const run = [0];
    for (let k = 0; k < n; k++) run.push(run[k] + Math.hypot(out[(k + 1) % n][0] - out[k][0], out[(k + 1) % n][1] - out[k][1]));
    for (let q = 0; q < segs; q++) {
      const t0 = q / segs, t1 = (q + 1) / segs;
      const fn = (k, t) => {
        const a = at((k + n - 1) % n, t === 1 ? 0.999 : t), b = at(k + 1, t === 1 ? 0.999 : t);
        return norm([b[2] - a[2], 0, a[0] - b[0]]);
      };
      const out1 = (p, nn) => (dot(nn, [p[0] - cx, 0, p[2] - cz]) < 0 ? [-nn[0], -nn[1], -nn[2]] : nn);
      for (let k = 0; k < n; k++) {
        const A = at(k, t0), B = at(k + 1, t0), C = at(k + 1, t1), D = at(k, t1);
        const uv = [[run[k], A[1] - y0 + v0], [run[k + 1], B[1] - y0 + v0], [run[k + 1], C[1] - y0 + v0], [run[k], D[1] - y0 + v0]];
        if (smooth) this.quad(A, B, C, D, [out1(A, fn(k, t0)), out1(B, fn(k + 1, t0)), out1(C, fn(k + 1, t1)), out1(D, fn(k, t1))], uv);
        else {
          let nn = norm(cross(sub(B, A), sub(D, A)));
          nn = dot(nn, [(A[0] + B[0]) / 2 - cx, 0, (A[2] + B[2]) / 2 - cz]) < 0 ? [-nn[0], -nn[1], -nn[2]] : nn;
          this.quad(A, B, C, D, nn, uv);
        }
      }
    }
    if (cap) {
      if (capMat) this.mat(...capMat);
      const m = [cx, y1, cz];
      for (let k = 0; k < n; k++) {
        const A = at(k, 1), B = at(k + 1, 1);
        this.tri(m, A, B, slope ? null : [0, 1, 0], [[0, 0], [A[0] - cx, A[2] - cz], [B[0] - cx, B[2] - cz]]);
      }
    }
  }
  // A section (points [x, y], closed) swept along frames: { p, s, t } with s and t the section's two axes.
  // look(k): which section edges take another material, as [[edge, matArgs]]; the base material is restored after.
  sweep(frames, sec, { smooth = false, base, looks = {} } = {}) {
    const n = sec.length;
    const P = (f, q) => [f.p[0] + f.s[0] * q[0] + f.t[0] * q[1], f.p[1] + f.s[1] * q[0] + f.t[1] * q[1], f.p[2] + f.s[2] * q[0] + f.t[2] * q[1]];
    const D = (f, x, y) => norm([f.s[0] * x + f.t[0] * y, f.s[1] * x + f.t[1] * y, f.s[2] * x + f.t[2] * y]);
    let u = 0;
    const lenOf = sec.map((p, k) => Math.hypot(sec[(k + 1) % n][0] - p[0], sec[(k + 1) % n][1] - p[1]));
    // outward normals, from the section's winding
    let area = 0;
    for (let k = 0; k < n; k++) area += sec[k][0] * sec[(k + 1) % n][1] - sec[(k + 1) % n][0] * sec[k][1];
    const sg = area > 0 ? 1 : -1;
    const en = sec.map((p, k) => { const q = sec[(k + 1) % n]; const l = lenOf[k] || 1; return [(sg * (q[1] - p[1])) / l, (-sg * (q[0] - p[0])) / l]; });
    const vn = sec.map((_, k) => { const a = en[(k + n - 1) % n], b = en[k]; return [a[0] + b[0], a[1] + b[1]]; });
    for (let i = 0; i < frames.length - 1; i++) {
      const F = frames[i], G = frames[i + 1];
      const du = len(sub(G.p, F.p));
      let w = 0;
      for (let k = 0; k < n; k++) {
        const j = (k + 1) % n;
        this.mat(...(looks[k] || base));
        const N = smooth ? [D(F, ...vn[k]), D(G, ...vn[k]), D(G, ...vn[j]), D(F, ...vn[j])] : [D(F, ...en[k]), D(G, ...en[k]), D(G, ...en[k]), D(F, ...en[k])];
        this.quad(P(F, sec[k]), P(G, sec[k]), P(G, sec[j]), P(F, sec[j]), N, [[u, w], [u + du, w], [u + du, w + lenOf[k]], [u, w + lenOf[k]]]);
        w += lenOf[k];
      }
      u += du;
    }
    this.mat(...base);
    // the ends
    for (const [f, dir] of [[frames[0], -1], [frames[frames.length - 1], 1]]) {
      const N = norm(cross(f.s, f.t)).map((x) => x * dir);
      const g = frames.length > 1 ? sub(frames[1].p, frames[0].p) : N;
      const N2 = dot(N, g) * dir < 0 ? N.map((x) => -x) : N;
      for (let k = 1; k < n - 1; k++) this.tri(P(f, sec[0]), P(f, sec[k]), P(f, sec[k + 1]), N2);
    }
  }

  buffer() {
    const g = new THREE.BufferGeometry();
    const ib = new THREE.InterleavedBuffer(this.a.slice(0, this.n * STRIDE), STRIDE);
    const at = (name, size, off) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(ib, size, off));
    at('position', 3, 0);
    at('normal', 3, 3);
    at('color', 3, 6);
    at('aM', 4, 9);
    at('aU', 4, 13);
    g.computeBoundingSphere();
    return g;
  }
}

export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
export const arr = (v) => [v.x, v.y, v.z];

// ------------------------------------------------------------------ outlines
// A rectangle with its corners cut by c.
export function chamfered(w, d, c) {
  const x = w / 2, z = d / 2;
  return [[x, -z + c], [x, z - c], [x - c, z], [-x + c, z], [-x, z - c], [-x, -z + c], [-x + c, -z], [x - c, -z]];
}
// A rounded rectangle (a superellipse).
export function rounded(w, d, n = 20, e = 0.45) {
  return Array.from({ length: n }, (_, k) => {
    const a = (k / n) * TAU, c = Math.cos(a), s = Math.sin(a);
    return [(Math.sign(c) * Math.abs(c) ** e * w) / 2, (Math.sign(s) * Math.abs(s) ** e * d) / 2];
  });
}

// ------------------------------------------------------------------ the two cities
export const LOOK = {
  red: { skin: [0.16, 0.022, 0.018], trim: [0.42, 0.13, 0.05], light: [1, 0.09, 0.035], hot: [1, 0.36, 0.08] },
  blue: { skin: [0.05, 0.09, 0.15], trim: [0.42, 0.5, 0.6], light: [0.03, 0.34, 1], hot: [0.3, 0.8, 1] },
  both: { skin: [0.10, 0.05, 0.15], trim: [0.4, 0.36, 0.5], light: [0.5, 0.08, 1], hot: [0.85, 0.5, 1] },
  all: { skin: [0.10, 0.10, 0.12], trim: [0.5, 0.5, 0.55], light: [0.8, 0.75, 1], hot: [1, 0.95, 1] },
};

// The red city: stepped, faceted, finned in bronze, tapering to a spire with a furnace-lit crown.
export function redTower(G, x, y0, z, w, h, d, yaw, seed) {
  const L = LOOK.red;
  const r = (k) => { const s = Math.sin(seed * 91.7 + k * 47.3) * 43758.5; return s - Math.floor(s); };
  const c = Math.min(w, d) * (0.14 + 0.1 * r(1));
  const out = chamfered(w, d, c);
  const steps = h > 26 ? (r(2) > 0.45 ? 3 : 2) : 1;
  const cut = steps === 3 ? [0, 0.46, 0.76, 0.94] : steps === 2 ? [0, 0.62, 0.93] : [0, 1];
  let s = 1;
  for (let k = 0; k < steps; k++) {
    const a = y0 + h * cut[k], b = y0 + h * cut[k + 1];
    const s1 = s * (steps > 1 ? 0.955 : 1);
    G.mat(L.skin, 0.42, 0.75, 0, KIND.RED_FACADE, seed + k * 0.37, b - y0);
    G.prism(x, z, out, a, b, { s0: s, s1, a0: yaw, v0: a - y0, cap: true, capMat: [L.trim, 0.45, 0.8] });
    // a lit cornice at each step
    if (h > 9) {
      G.mat(L.trim, 0.35, 0.95);
      G.prism(x, z, out, b - 0.9, b - 0.1, { s0: s1 * 1.04, s1: s1 * 1.06, a0: yaw });
      G.mat(L.light, 0.4, 0, k === steps - 1 ? 5 : 3.2);
      G.prism(x, z, out, b - 1.35, b - 1.05, { s0: s1 * 1.022, s1: s1 * 1.022, a0: yaw, cap: false });
    }
    // bronze fins up the four faces, standing proud of the glass
    if (h > 16) {
      const n = Math.max(2, Math.round((w * s) / 3.4));
      G.mat(L.trim, 0.32, 1);
      for (const [ax, W, D] of [[0, w, d], [1, d, w]]) for (const side of [-1, 1]) for (let q = 0; q <= n; q++) {
        const t = -0.5 + q / n, q0 = t * (W - c * 2.2), dz = (side * D) / 2;
        const put = (sc, y) => { const px = (ax ? dz : q0) * sc, pz = (ax ? q0 : dz) * sc; return [x + px * Math.cos(yaw) + pz * Math.sin(yaw), y, z - px * Math.sin(yaw) + pz * Math.cos(yaw)]; };
        G.beam(put(s * 1.012, a), put(s1 * 1.012, b - 1.2), 0.13, 0.2);
      }
    }
    s = s1 * 0.8;
  }
  if (steps > 1) {
    // the crown: a faceted spire with fire in it
    const top = y0 + h * cut[steps];
    const spire = h * (0.1 + 0.1 * r(3));
    G.mat(L.hot, 0.4, 0, 2.6);
    G.prism(x, z, out, top, top + 1.4, { s0: s * 0.9, s1: s * 0.86, a0: yaw, cap: false });
    G.mat(L.skin, 0.3, 0.9, 0, KIND.PANEL, seed);
    G.prism(x, z, out, top + 1.4, top + 1.4 + spire, { s0: s * 0.95, s1: s * 0.12, a0: yaw });
    G.mat(L.light, 0.4, 0, 7);
    G.beam([x, top + spire, z], [x, top + spire + 3.4, z], 0.09);
    G.halo([x, top + 1, z], Math.min(12, Math.min(w, d) * 0.95), [0.44, 0.11, 0.022]);
    G.halo([x, top + spire + 3, z], 3.2, [1.1, 0.10, 0.04]);
  }
}

// The blue city: smooth glass shafts, some of them twisting, cut at a slant, ringed with light.
export function blueTower(G, x, y0, z, w, h, d, yaw, seed) {
  const L = LOOK.blue;
  const r = (k) => { const s = Math.sin(seed * 71.3 + k * 39.1) * 24634.6; return s - Math.floor(s); };
  const tall = h > 22;
  const out = rounded(w, d, tall ? 20 : 12, 0.34 + 0.4 * r(1));
  const twist = tall && r(2) > 0.55 ? (r(3) - 0.5) * 1.9 : 0;
  const s1 = tall ? 0.7 + 0.22 * r(4) : 1;
  const body = tall ? h * 0.93 : h;
  const slope = tall && !twist ? Math.min(w, d) * (0.25 + 0.5 * r(5)) : 0;
  const segs = twist ? 10 : 1;
  // a stone foot, the shaft, a bright cut across the top
  if (h > 12) {
    G.mat(L.trim, 0.6, 0.2, 0, KIND.CONCRETE, seed);
    G.prism(x, z, out, y0, y0 + Math.min(5, h * 0.1), { s0: 1.05, s1: 1.05, a0: yaw });
  }
  G.mat(L.skin, 0.3, 0.85, 0, KIND.BLUE_FACADE, seed, body);
  G.prism(x, z, out, y0, y0 + body, { s0: 1, s1, a0: yaw, a1: yaw + twist, smooth: true, slope, segs, capMat: [L.trim, 0.2, 0.9] });
  if (h > 9) {
    const ring = (t, thick, light) => {
      const k = 1 + (s1 - 1) * t, a = yaw + twist * t, y = y0 + body * t;
      G.mat(L.trim, 0.2, 1);
      G.prism(x, z, out, y - thick, y + thick, { s0: k * 1.035, s1: k * 1.035, a0: a, smooth: true });
      G.mat(L.hot, 0.3, 0, light);
      G.prism(x, z, out, y - thick * 0.35, y + thick * 0.35, { s0: k * 1.045, s1: k * 1.045, a0: a, smooth: true, cap: false });
      if (t === 1) G.halo([x, y, z], Math.min(14, Math.max(w, d) * 0.95), [0.03, 0.17, 0.42]);
    };
    if (!slope) ring(1, 0.5, 3.4);
    if (tall) for (const t of r(6) > 0.5 ? [0.34, 0.68] : [0.55]) ring(t, 0.42, 2.8);
    else ring(0.985, 0.3, 2.6);
  }
  if (slope) {
    // light along the slanted lip
    const n = out.length;
    G.mat(L.hot, 0.3, 0, 4);
    const at = (k) => { const [px, pz] = out[k % n]; const c = Math.cos(yaw), s = Math.sin(yaw); return [x + (px * c + pz * s) * s1, y0 + body + slope * (px / Math.abs(out[0][0])), z + (-px * s + pz * c) * s1]; };
    for (let k = 0; k < n; k++) G.beam(at(k), at(k + 1), 0.12);
  }
  if (tall && r(7) > 0.5) {
    G.mat(L.trim, 0.25, 1);
    G.beam([x, y0 + body, z], [x, y0 + h + 4, z], 0.16);
    G.mat(L.hot, 0.3, 0, 9);
    G.box(x, y0 + h + 4.1, z, 0.4, 0.4, 0.4, 0, 0.02);
    G.halo([x, y0 + h + 4.1, z], 4.2, [0.10, 0.55, 1.2]);
  }
}
