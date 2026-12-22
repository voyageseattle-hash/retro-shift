// HELIX ASCENT in NEXT GEN (what each entry does: next/courses.js). The road winds up a space elevator that stands in a
// sea of cloud. Two great strands climb it, half a turn apart: the red world's of lacquer and bronze with a furnace in
// it, the blue world's of glass and steel with light running up it. Through a lens the whole tower belongs to that
// world; with both open its shaft is faced with one and the other in turn.

import * as THREE from '../../../vendor/three.js';
import { M } from '../../world/shift.js';
import { KIND, NEXT, SKY_GLSL, patchNext } from '../shade.js';
import { Geo, LOOK, arr } from '../geo.js';

const TAU = Math.PI * 2;
const TOP = 122; // where the shaft ends and the crown begins
const SPIRE = 236;
const STRAND = { r: 46, turns: 3, y1: 128 };
const LACQUER = [0.46, 0.022, 0.018], BRONZE = [0.5, 0.19, 0.07];
const GLASS = [0.014, 0.10, 0.46], STEEL = [0.36, 0.46, 0.6];
const DARK = [0.085, 0.08, 0.10];
const at = (C, a, r, y) => [C[0] + Math.cos(a) * r, y, C[1] + Math.sin(a) * r];
const hash = (n) => { const s = Math.sin(n * 91.345) * 47453.545; return s - Math.floor(s); };

// Light that runs up the tower.
function flowMaterial(L, mask, wk) {
  const c = (wk === 'red' ? [1, 0.15, 0.03] : [0.06, 0.45, 1]).map((x) => x.toFixed(3)).join(',');
  const m = new THREE.MeshStandardMaterial({ color: 0x000000, roughness: 0.3, metalness: 0, side: THREE.DoubleSide });
  patchNext(m, { per: L.per(mask), key: `helixflow${wk}`, body: `
    float run = vWP.y * 0.16 - uTime * ${wk === 'red' ? '0.45' : '0.8'};
    float bead = pow(0.5 + 0.5 * sin(run * 6.2832), 5.0);
    float coal = texture2D(uNoise, vec2(vWP.x + vWP.z, vWP.y) * 0.05 + vec2(0.0, -uTime * 0.02)).r;
    nEmis += vec3(${c}) * (${wk === 'red' ? '0.5 + 2.4 * smoothstep(0.35, 0.75, coal) + 0.7 * bead' : '0.7 + 2.0 * bead'});` });
  L.extra.push({ mask, mat: m });
  return m;
}
function flowMesh(world, mask, wk, fill) {
  const G = new Geo();
  fill(G);
  const o = new THREE.Mesh(G.buffer(), flowMaterial(world.layers, mask, wk));
  world.group.add(o);
}

// One of the two strands: a chamfered girder on a spiral, ribbed, with a channel of light down its outer face, and rungs
// in to the shaft.
function strand(world, C, y0, mask, wk, a0) {
  const L = world.layers, red = wk === 'red';
  const n = 190, F = [];
  for (let k = 0; k <= n; k++) {
    const t = k / n, y = y0 + (STRAND.y1 - y0) * t, a = a0 + t * STRAND.turns * TAU;
    // (it closes in on the crown at the top)
    const e = Math.max(0, (t - 0.86) / 0.14), r = STRAND.r - 17 * e * e;
    F.push({ a, r, y, p: at(C, a, r, y) });
  }
  const frame = (k, grow = 0) => {
    const f = F[k], A = F[Math.max(0, k - 1)].p, B = F[Math.min(n, k + 1)].p;
    const d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(...d);
    const s = [Math.cos(f.a), 0, Math.sin(f.a)], w = d.map((x) => x / l);
    const t = [w[1] * s[2] - w[2] * s[1], w[2] * s[0] - w[0] * s[2], w[0] * s[1] - w[1] * s[0]];
    const q = t[1] < 0 ? t.map((x) => -x) : t;
    return { p: f.p.map((x, i) => x + w[i] * grow), s, t: q };
  };
  const fr = F.map((_, k) => frame(k));
  const X = 1.7, Y = 2.7, c = 0.7, g = 0.62;
  const sec = [[-X, -Y + c], [-X, -g], [-X + 0.3, -g], [-X + 0.3, g], [-X, g], [-X, Y - c], [-X + c, Y], [X - c, Y], [X, Y - c], [X, g], [X - 0.35, g], [X - 0.35, -g], [X, -g], [X, -Y + c], [X - c, -Y], [-X + c, -Y]];
  // in lengths, so what's out of sight isn't drawn from across the sea
  const G = L.g(mask, C[0], C[1]);
  const base = red ? [LACQUER, 0.24, 0.5, 0, KIND.PANEL, 0.3] : [GLASS, 0.14, 0.7, 0, KIND.PANEL, 0.7];
  const lit = [red ? LOOK.red.light : LOOK.blue.light, 0.4, 0, 1.6];
  G.sweep(fr, sec, { base, looks: { 2: lit } });
  // trim along both shoulders
  const line = (x, y, col, e, r) => { G.mat(col, 0.28, e ? 0 : 1, e); for (let k = 0; k < n; k++) { const P = (f) => f.p.map((q, i) => q + f.s[i] * x + f.t[i] * y); G.beam(P(fr[k]), P(fr[k + 1]), r); } };
  line(X - 0.3, Y - 0.25, red ? BRONZE : STEEL, 0, 0.26);
  line(X - 0.3, -Y + 0.25, red ? BRONZE : STEEL, 0, 0.26);
  // clasps
  const big = [[-X - 0.25, -Y - 0.2], [-X - 0.25, Y + 0.2], [X + 0.2, Y + 0.2], [X + 0.2, 1.05], [X - 0.1, 1.05], [X - 0.1, -1.05], [X + 0.2, -1.05], [X + 0.2, -Y - 0.2]];
  for (let k = 2; k < n; k += 4) G.sweep([frame(k, -0.45), frame(k, 0.45)], big, { base: [red ? BRONZE : STEEL, 0.26, 1] });
  // the light in the channel
  flowMesh(world, mask, wk, (Q) => {
    const P = (f, y) => f.p.map((q, i) => q + f.s[i] * (X - 0.32) + f.t[i] * y);
    for (let k = 0; k < n; k++) Q.quad(P(fr[k], -g), P(fr[k + 1], -g), P(fr[k + 1], g), P(fr[k], g), fr[k].s);
  });
  // rungs: twin spars and a lit coupling
  for (let k = 7; k < n - 26; k += 6) {
    const f = F[k];
    const A = at(C, f.a, 21, f.y), B = at(C, f.a, f.r - 1.6, f.y);
    G.mat(red ? [0.20, 0.05, 0.03] : [0.10, 0.15, 0.24], 0.3, 0.9, 0, KIND.PANEL, 0.2);
    for (const e of [-1, 1]) G.beam([A[0], A[1] + e * 0.95, A[2]], [B[0], B[1] + e * 0.95, B[2]], 0.36, 0.3);
    const m = (t) => A.map((x, i) => x + (B[i] - x) * t);
    G.mat(red ? BRONZE : STEEL, 0.28, 1);
    for (const t of [0.2, 0.8]) G.box(...m(t), 1.2, 3, 1.2, -f.a, 0.2);
    G.mat(red ? LOOK.red.hot : LOOK.blue.hot, 0.4, 0, 2.2);
    G.beam(m(0.26), m(0.74), 0.16);
  }
}

// The shaft: a glazed core behind twelve ribs, with machinery in its bays and a collar at every storey. face(k) says which
// world a bay belongs to.
function shaft(world, C, y0, mask, face) {
  const L = world.layers, G = L.g(mask, C[0], C[1]);
  const N = 12, S = 11, H = (TOP - y0) / S;
  const R = (y) => 20.5 - 3.6 * ((y - y0) / (TOP - y0));
  const ang = (k) => (k / N) * TAU;
  const wall = (k, r0, r1, a, b, sh = 0, col = null) => {
    const w = 2 * r0 * Math.sin(Math.PI / N);
    const p = (q, r, y) => at(C, ang(k + q) , r, y);
    if (col) G.mat(...col);
    G.quad(p(sh, r0, a), p(1 - sh, r0, a), p(1 - sh, r1, b), p(sh, r1, b), [Math.cos(ang(k + 0.5)), 0, Math.sin(ang(k + 0.5))], [[k * w, a - y0], [(k + 1) * w, a - y0], [(k + 1) * w, b - y0], [k * w, b - y0]]);
  };
  for (let s = 0; s < S; s++) {
    const a = y0 + s * H, b = a + H, ra = R(a), rb = R(b);
    for (let k = 0; k < N; k++) {
      const wk = face(k), red = wk === 'red', K = LOOK[wk], h = hash(s * 13 + k * 7 + (red ? 0 : 3));
      const mid = ang(k + 0.5), trim = red ? BRONZE : STEEL;
      wall(k, ra - 1.6, rb - 1.6, a, b, 0, [K.skin, 0.36, 0.8, 0, red ? KIND.RED_FACADE : KIND.BLUE_FACADE, 0.13 * k + s * 0.07, 200]);
      if (h > 0.62) {
        // a turbine: a drum on end with slots of light round it
        const c = at(C, mid, ra - 0.3, a), out = Array.from({ length: 14 }, (_, q) => [Math.cos((q / 14) * TAU) * 2.5, Math.sin((q / 14) * TAU) * 2.5]);
        G.mat(red ? [0.24, 0.05, 0.03] : [0.09, 0.14, 0.22], 0.26, 0.9, 0, KIND.PANEL, h);
        G.prism(c[0], c[2], out, a + 1.8, b - 1.8, { smooth: true });
        G.mat(trim, 0.24, 1);
        for (const y of [a + 1.8, b - 2.4]) G.prism(c[0], c[2], out, y, y + 0.7, { s0: 1.12, s1: 1.12, smooth: true });
        G.mat(red ? K.hot : K.hot, 0.4, 0, 2);
        for (let q = 0; q < 3; q++) { const y = a + 3.6 + q * (H - 7) * 0.5; G.prism(c[0], c[2], out, y - 0.22, y + 0.22, { s0: 1.03, s1: 1.03, smooth: true, cap: false }); }
      } else if (h > 0.4) {
        // louvres over a lit bay
        wall(k, ra - 0.9, rb - 0.9, a + 1.5, b - 1.5, 0.12, [K.light, 0.4, 0, 1.1]);
        G.mat(trim, 0.3, 0.95);
        for (let y = a + 1.8; y < b - 1.4; y += 1.25) G.beam(at(C, ang(k + 0.1), ra - 0.3, y), at(C, ang(k + 0.9), ra - 0.3, y), 0.34, 0.3);
      } else if (h > 0.22) {
        // an observation bay leaning out
        const q = (e, r, y) => at(C, ang(k + e), r, y);
        G.mat(red ? LACQUER : GLASS, 0.2, 0.6, 0, KIND.PANEL, h);
        G.quad(q(0.14, ra - 1.4, a + 2), q(0.86, ra - 1.4, a + 2), q(0.82, ra + 1.9, a + 4), q(0.18, ra + 1.9, a + 4));
        G.quad(q(0.14, ra - 1.4, b - 2), q(0.86, ra - 1.4, b - 2), q(0.82, ra + 1.9, b - 4), q(0.18, ra + 1.9, b - 4));
        for (const [u, v] of [[0.14, 0.18], [0.86, 0.82]]) G.quad(q(u, ra - 1.4, a + 2), q(v, ra + 1.9, a + 4), q(v, ra + 1.9, b - 4), q(u, ra - 1.4, b - 2));
        G.mat(K.skin, 0.2, 0.8, 0, red ? KIND.RED_FACADE : KIND.BLUE_FACADE, h, 200);
        G.quad(q(0.18, ra + 1.9, a + 4), q(0.82, ra + 1.9, a + 4), q(0.82, ra + 1.9, b - 4), q(0.18, ra + 1.9, b - 4), [Math.cos(mid), 0, Math.sin(mid)]);
        G.mat(K.hot, 0.4, 0, 2.2);
        G.beam(q(0.17, ra + 1.98, a + 3.9), q(0.83, ra + 1.98, a + 3.9), 0.1);
      }
    }
    // the collar
    const out = Array.from({ length: N }, (_, q) => [Math.cos(ang(q)), Math.sin(ang(q))]);
    for (let k = 0; k < N; k++) {
      const wk = face(k), trim = wk === 'red' ? [0.30, 0.09, 0.04] : [0.16, 0.22, 0.32];
      const p = (e, r, y) => at(C, ang(k + e), r, y), nn = [Math.cos(ang(k + 0.5)), 0, Math.sin(ang(k + 0.5))];
      G.mat(trim, 0.3, 0.92, 0, KIND.PANEL, 0.5);
      G.quad(p(0, rb + 3.4, b - 0.8), p(1, rb + 3.4, b - 0.8), p(1, rb + 3.4, b + 0.8), p(0, rb + 3.4, b + 0.8), nn);
      G.quad(p(0, rb - 1.8, b + 1.1), p(1, rb - 1.8, b + 1.1), p(1, rb + 3.4, b + 0.8), p(0, rb + 3.4, b + 0.8), [0, 1, 0]);
      G.quad(p(0, rb - 1.8, b - 2.0), p(1, rb - 1.8, b - 2.0), p(1, rb + 3.4, b - 0.8), p(0, rb + 3.4, b - 0.8), [0, -1, 0]);
      G.mat(LOOK[wk].light, 0.4, 0, 1.7);
      G.quad(p(0, rb + 3.45, b - 0.2), p(1, rb + 3.45, b - 0.2), p(1, rb + 3.45, b + 0.2), p(0, rb + 3.45, b + 0.2), nn);
      G.mat(LOOK[wk].light, 0.4, 0, 1.3);
      G.quad(p(0.1, rb + 0.8, b - 1.46), p(0.9, rb + 0.8, b - 1.46), p(0.9, rb + 1.5, b - 1.3), p(0.1, rb + 1.5, b - 1.3), [0, -1, 0]);
    }
    void out;
  }
  // the ribs, standing well proud of the glass, each with a line of light down its nose
  for (let k = 0; k < N; k++) {
    const wk = face(k), a = ang(k), red = wk === 'red';
    const s = [Math.cos(a), 0, Math.sin(a)], t = [-s[2], 0, s[0]];
    const f = (y) => ({ p: at(C, a, R(y) + 0.8, y), s, t });
    G.sweep([f(y0), f(TOP)], [[-2.4, -1.0], [1.4, -0.75], [1.9, -0.3], [1.65, -0.3], [1.65, 0.3], [1.9, 0.3], [1.4, 0.75], [-2.4, 1.0]], { base: [red ? LACQUER.map((x) => x * 0.8) : [0.05, 0.12, 0.26], 0.26, 0.7, 0, KIND.PANEL, k * 0.1], looks: { 3: [LOOK[wk].light, 0.4, 0, 1.5] } });
  }
  crown(G, C, face);
}

// The crown: petals opening round a needle.
function crown(G, C, face) {
  const ring = (n, r = 1) => Array.from({ length: n }, (_, q) => [Math.cos((q / n) * TAU) * r, Math.sin((q / n) * TAU) * r]);
  for (let k = 0; k < 12; k++) {
    const wk = face(k), red = wk === 'red', a = ((k + 0.5) / 12) * TAU;
    const s = [Math.cos(a), 0, Math.sin(a)], t = [-s[2], 0, s[0]];
    // (rises, leans out, and comes back to a point)
    const shape = [[0, 18, 4.2], [9, 23, 4.6], [20, 27.5, 3.8], [32, 28.5, 2.5], [42, 26.5, 1.1], [47, 25, 0.15]];
    const fr = shape.map(([y, r]) => at(C, a, r, TOP + y));
    for (let q = 0; q < shape.length - 1; q++) {
      const P = (i, e, d) => fr[i].map((x, j) => x + t[j] * e * shape[i][2] + s[j] * d);
      G.mat(red ? LACQUER : GLASS, 0.2, 0.6, 0, KIND.PANEL, k * 0.1);
      G.quad(P(q, -1, 0), P(q, 0, 0.9), P(q + 1, 0, 0.9), P(q + 1, -1, 0));
      G.quad(P(q, 1, 0), P(q, 0, 0.9), P(q + 1, 0, 0.9), P(q + 1, 1, 0));
      G.mat(red ? [0.5, 0.12, 0.04] : [0.05, 0.22, 0.5], 0.3, 0.8, 0.12, KIND.PANEL, k * 0.1);
      G.quad(P(q, -1, -0.05), P(q, 1, -0.05), P(q + 1, 1, -0.05), P(q + 1, -1, -0.05), s.map((x) => -x));
      G.mat(LOOK[wk].hot, 0.4, 0, 1.8);
      G.beam(P(q, 0, 0.95), P(q + 1, 0, 0.95), 0.16);
      G.mat(red ? BRONZE : STEEL, 0.25, 1);
      for (const e of [-1, 1]) G.beam(P(q, e, 0), P(q + 1, e, 0), 0.2);
    }
  }
  // the needle: stepped, collared
  const red = face(0) === 'red', K = LOOK[face(0)], Q = LOOK[face(6)] === K ? LOOK[face(3)] : LOOK[face(6)];
  const steps = [[0, 15, 12], [16, 10, 8.4], [40, 7, 5.4], [70, 4.2, 2.6], [SPIRE - TOP, 0.5, 0.5]];
  for (let q = 0; q < steps.length - 1; q++) {
    const [y, r, r1] = steps[q], y1 = steps[q + 1][0], W = q % 2 ? K : Q, isRed = W === LOOK.red;
    G.mat(W.skin, 0.3, 0.85, 0, q > 2 ? KIND.PANEL : isRed ? KIND.RED_FACADE : KIND.BLUE_FACADE, q * 0.21, 100);
    G.prism(C[0], C[1], ring(12, r), TOP + y, TOP + y1, { s1: (q === 3 ? 0.6 : r1) / r, cap: true, capMat: [W.trim, 0.3, 0.9] });
    G.mat(W.trim, 0.26, 1);
    G.prism(C[0], C[1], ring(24, r + 1.6), TOP + y, TOP + y + 1.6, { smooth: true });
    G.mat(W.hot, 0.4, 0, 2.8);
    G.prism(C[0], C[1], ring(24, r + 1.7), TOP + y + 0.6, TOP + y + 1.0, { smooth: true, cap: false });
  }
  void red;
}

// Landing decks, turn about between the worlds: a dish round the shaft with a lit rim and craft parked on it.
function deck(G, C, y, wk, turn) {
  const red = wk === 'red', K = LOOK[wk], r0 = 19, r1 = 35;
  const n = 40;
  // (open for part of the way round, so the shaft is still seen)
  for (let k = 0; k < n * 0.62; k++) {
    const a = turn + (k / n) * TAU, b = turn + ((k + 1) / n) * TAU;
    const p = (e, r, h) => at(C, e, r, y + h);
    G.mat(red ? [0.15, 0.035, 0.025] : [0.05, 0.08, 0.14], 0.34, 0.8, 0, KIND.PANEL, 0.4);
    const uv = [[a * 30, 0], [b * 30, 0], [b * 30, r1 - r0], [a * 30, r1 - r0]];
    G.quad(p(a, r0, 0), p(b, r0, 0), p(b, r1, 0), p(a, r1, 0), [0, 1, 0], uv);
    G.quad(p(a, r0, -3.4), p(b, r0, -3.4), p(b, r1, -0.9), p(a, r1, -0.9), [0, -1, 0], uv);
    G.mat(red ? BRONZE : STEEL, 0.28, 1);
    G.quad(p(a, r1, -0.9), p(b, r1, -0.9), p(b, r1 + 0.5, 0.4), p(a, r1 + 0.5, 0.4));
    G.mat(K.light, 0.4, 0, 2.6);
    G.quad(p(a, r1 + 0.36, -0.2), p(b, r1 + 0.36, -0.2), p(b, r1 + 0.52, 0.1), p(a, r1 + 0.52, 0.1));
    G.mat(K.light, 0.4, 0, 1.2);
    G.quad(p(a, 29.6, 0.05), p(b, 29.6, 0.05), p(b, 29.9, 0.05), p(a, 29.9, 0.05), [0, 1, 0]);
    if (k % 6 === 3) {
      const c = p((a + b) / 2, 26, 0);
      G.mat(red ? LACQUER : GLASS, 0.2, 0.7, 0, KIND.PANEL, k * 0.1);
      G.box(c[0], c[1] + 1.3, c[2], 5.4, 1.5, 2.6, -a, 0.5);
      G.mat(red ? BRONZE : STEEL, 0.25, 1);
      G.box(c[0], c[1] + 0.7, c[2], 3, 0.35, 6, -a, 0.12);
      G.mat(K.hot, 0.4, 0, 2.2);
      G.box(c[0], c[1] + 1.75, c[2], 3.4, 0.24, 2.66, -a, 0.05);
    }
  }
}

// What carries the road round the tower: raked trusses out from the shaft, in every world, since the road is.
function brackets(world, C) {
  const P = world.main;
  for (let i = 4; i < P.N; i += 14) {
    const x = P.px[i] - C[0], z = P.pz[i] - C[1], r = Math.hypot(x, z);
    if (r > 82) continue;
    if (P.thx[i] * x + P.thz[i] * z > r * 0.35) continue;
    const a = Math.atan2(z, x), y = P.py[i];
    const G = world.layers.g(M.ALL, P.px[i], P.pz[i]);
    const A = (rr, h) => at(C, a, rr, y + h);
    // a deep fin, its belly a long curve
    const X = [-Math.sin(a), 0, Math.cos(a)], n = 9;
    const E = Array.from({ length: n + 1 }, (_, q) => { const u = q / n; return [20 + 67 * u, -2.0, -2.9 - 11 * (1 - u) ** 2.2]; });
    const V = (q, e, k, w) => A(E[q][0], E[q][k]).map((x, j) => x + X[j] * e * w);
    for (let q = 0; q < n; q++) {
      const w0 = 1.1 - 0.05 * q, w1 = 1.1 - 0.05 * (q + 1);
      G.mat(DARK.map((c) => c * 1.7), 0.3, 0.7, 0, KIND.PANEL, 0.3);
      for (const e of [-1, 1]) G.quad(V(q, e, 1, w0 * 0.6), V(q + 1, e, 1, w1 * 0.6), V(q + 1, e, 2, w1 * 0.6), V(q, e, 2, w0 * 0.6), X.map((x) => x * e), [[E[q][0], 0], [E[q + 1][0], 0], [E[q + 1][0], E[q + 1][2]], [E[q][0], E[q][2]]]);
      // flanges top and bottom
      G.mat(DARK.map((c) => c * 2.4), 0.28, 0.9);
      G.beam(A(E[q][0], E[q][2]), A(E[q + 1][0], E[q + 1][2]), w0 * 1.15, 0.22);
      G.beam(A(E[q][0], E[q][1]), A(E[q + 1][0], E[q + 1][1]), w0, 0.2);
    }
    G.mat([0.85, 0.8, 1], 0.4, 0, 2.4);
    G.beam(A(72, -2.85), A(86, -2.75), 0.09, 0.12);
  }
}

// Piers under the road out over the cloud: a pair of blades meeting under the deck.
function piers(world, C) {
  const v = new THREE.Vector3();
  for (const P of world.paths) for (let i = 9; i < P.N; i += 20) {
    if (!P.mask[i] || P.warpK?.[i] > 0) continue;
    P.point(i, 0, 0, v);
    if (P === world.main && Math.hypot(v.x - C[0], v.z - C[1]) < 92) continue;
    // (never down through another road)
    if (world.paths.some((q) => q !== P && passes(q, v, q.halfW + 5))) continue;
    const G = world.layers.g(P.mask[i], v.x, v.z), y0 = world.floorY - 2, top = v.y - 1.4, h = top - y0;
    const rx = P.rightX(i), rz = P.rightZ(i), hw = P.halfW;
    const p = (l, y) => [v.x + rx * l, y, v.z + rz * l];
    const wk = P.mask[i] === M.R || P.mask[i] === M.RO ? 'red' : P.mask[i] === M.B || P.mask[i] === M.BO ? 'blue' : null;
    G.mat(wk ? LOOK[wk].skin.map((q) => q * 1.6) : [0.13, 0.125, 0.15], 0.42, 0.55, 0, KIND.PANEL, (i * 0.137) % 1);
    const waist = Math.min(h * 0.55, 18);
    for (const s of [-1, 1]) {
      G.beam(p(s * hw * 0.62, top), p(s * 0.9, top - waist), 0.6, 1.2);
      G.beam(p(s * 0.9, top - waist), p(s * 2.6, y0), 0.8, 1.4);
    }
    G.beam(p(-hw * 0.72, top), p(hw * 0.72, top), 1.3, 0.45);
    G.mat(wk ? LOOK[wk].light : [0.85, 0.8, 1], 0.4, 0, 2.4);
    G.beam(p(0, top - waist + 0.8), p(0, top - waist - Math.min(6, h * 0.2)), 0.1, 1.24);
  }
}
function passes(P, v, r) {
  for (let i = 0; i < P.N; i += 2) if (P.py[i] < v.y - 3 && (P.px[i] - v.x) ** 2 + (P.pz[i] - v.z) ** 2 < r * r) return true;
  return false;
}

function decor(world) {
  const [cx, cz] = world.def.helixCenter || [0, 0], C = [cx, cz];
  const L = world.layers, y0 = world.floorY - 3;
  shaft(world, C, y0, M.RO, () => 'red');
  shaft(world, C, y0, M.BO, () => 'blue');
  shaft(world, C, y0, M.X, (k) => (k % 4 < 2 ? 'red' : 'blue'));
  strand(world, C, y0, M.R, 'red', 0.4);
  strand(world, C, y0, M.B, 'blue', 0.4 + Math.PI);
  [18, 50, 82].forEach((y, k) => deck(L.g(M.R, cx, cz), C, y, 'red', k * 2.1 + 0.6));
  [34, 66, 98].forEach((y, k) => deck(L.g(M.B, cx, cz), C, y, 'blue', k * 2.1 + 3.4));
  brackets(world, C);
  piers(world, C);
  // the foot, breaking the cloud
  const G = L.g(M.ALL, cx, cz), ring = (r) => Array.from({ length: 24 }, (_, q) => [Math.cos((q / 24) * TAU) * r, Math.sin((q / 24) * TAU) * r]);
  for (const [r, h] of [[62, 7], [54, 11.5], [34, 15]]) {
    G.mat([0.12, 0.115, 0.14], 0.42, 0.7, 0, KIND.PANEL, 0.4);
    G.prism(cx, cz, ring(r), world.floorY - 2, world.floorY + h, { s1: 0.96 });
    G.mat([0.85, 0.8, 1], 0.4, 0, 1.8);
    G.prism(cx, cz, ring(r * 0.965), world.floorY + h - 0.9, world.floorY + h - 0.6, { cap: false });
  }
  // lift cars, riding the ribs
  [[M.R, 'red', 1, 0], [M.R, 'red', 7, 0.55], [M.B, 'blue', 4, 0.3], [M.B, 'blue', 10, 0.8]].forEach(([mask, wk, k, ph]) => {
    const K = LOOK[wk], a = (k / 12) * TAU;
    const car = L.piece(mask, (Q) => {
      Q.mat(wk === 'red' ? LACQUER : GLASS, 0.18, 0.6, 0, KIND.PANEL, 0.2);
      Q.box(0, 0, 0, 3.4, 5.4, 4, 0, 0.7);
      Q.mat(K.hot, 0.4, 0, 1.9);
      Q.box(1.45, 0.3, 0, 0.7, 2.6, 3.2, 0, 0.1);
      Q.mat(wk === 'red' ? BRONZE : STEEL, 0.25, 1);
      for (const y of [-2.8, 2.8]) Q.box(0, y, 0, 3.8, 0.5, 4.4, 0, 0.15);
    });
    car.rotation.y = -a;
    world.group.add(car);
    world.animated.push((t) => {
      const u = 0.5 - 0.5 * Math.cos(t * 0.21 + ph * TAU), y = 4 + u * (TOP - 12);
      car.position.set(cx + Math.cos(a) * 24.6, y, cz + Math.sin(a) * 24.6);
    });
  });
}

// ------------------------------------------------------------------ the sea of cloud
const VERT = `
  #include <clipping_planes_pars_vertex>
  varying vec3 vWP;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
  }`;
// uK: how high in the bank this sheet lies, 0 to 1 (0 is the solid floor under it all); uRing: a collar of mist instead,
// from x to y metres round uMid.
const FRAG = `
  #include <clipping_planes_pars_fragment>
  varying vec3 vWP; uniform float uHaze, uK, uAlpha; uniform vec4 uRing;
  ${SKY_GLSL}
  float puff(vec2 p){
    vec2 q = p * 0.0021 + uTime * vec2(0.0011, 0.0007);
    q += (texture2D(uNoise, p * 0.0009 - uTime * 0.0004).ba - 0.5) * 0.12;
    return texture2D(uNoise, q).r * 0.56 + texture2D(uNoise, q * 3.1 + 0.4).r * 0.28 + texture2D(uNoise, q * 9.7 + uTime * 0.002).r * 0.16;
  }
  void main(){
    #include <clipping_planes_fragment>
    vec3 v = vWP - cameraPosition; float dist = length(v); vec3 V = v / dist;
    float n = puff(vWP.xz);
    vec2 sd = normalize(uSunDir.xz) * 26.0, md = normalize(uMoonDir.xz) * 26.0;
    float ls = clamp((n - puff(vWP.xz + sd)) * 7.0 + 0.42, 0.0, 1.3), lm = clamp((n - puff(vWP.xz + md)) * 7.0 + 0.42, 0.0, 1.3);
    // low in the bank is deep colour, the tops catch the sun one way and the moon the other
    float hi = smoothstep(0.30, 0.68, n) * 0.7 + 0.45 * uK;
    vec3 deep = uSunW * vec3(0.16, 0.012, 0.045) + uMoonW * vec3(0.010, 0.055, 0.24);
    vec3 lit = uSunW * vec3(1.25, 0.25, 0.10) * ls + uMoonW * vec3(0.10, 0.36, 0.98) * lm;
    float k = skySide(V);
    lit = mix(lit, uSunW * vec3(1.35, 0.27, 0.11) * ls * (1.0 - 0.75 * k * uMoonW) + uMoonW * vec3(0.13, 0.50, 1.25) * lm * (0.3 + 0.7 * mix(1.0, k, uSunW)), 0.7);
    vec3 c = deep + lit * hi * 0.62;
    float f = 1.0 - exp(-dist * uHaze * 0.7);
    c = mix(c, haze(V), f);
    float a = 1.0;
    if (uK > 0.0) a = smoothstep(uK * 0.34 + 0.30, uK * 0.34 + 0.46, n) * uAlpha;
    if (uRing.y > 0.0) { float r = distance(vWP.xz, uRing.zw); a *= smoothstep(uRing.x, uRing.x + 22.0, r) * smoothstep(uRing.y, uRing.x + 30.0, r); }
    // (a sheet seen edge on would be a line across the picture)
    a *= smoothstep(1.0, 9.0, abs(vWP.y - cameraPosition.y));
    gl_FragColor = vec4(c, a);
  }`;

function env(E, world) {
  const [cx, cz] = world.def.helixCenter || [0, 0], y = world.floorY;
  NEXT.uHaze.value = E.haze = 0.00115;
  const sheet = (k, h, size, alpha, ring = null) => {
    const m = new THREE.ShaderMaterial({ uniforms: { ...NEXT, uK: { value: k }, uAlpha: { value: alpha }, uRing: { value: new THREE.Vector4(...(ring || [0, 0]), cx, cz) } }, vertexShader: VERT, fragmentShader: FRAG, fog: false, clipping: true, transparent: k > 0, depthWrite: k === 0, side: ring ? THREE.DoubleSide : THREE.FrontSide });
    const o = new THREE.Mesh(new THREE.PlaneGeometry(size, size), m);
    o.rotation.x = -Math.PI / 2;
    o.position.set(ring ? cx : E.floor.position.x, h, ring ? cz : E.floor.position.z);
    o.renderOrder = k > 0 ? -2 + k : -5;
    return o;
  };
  E.floor.material.dispose();
  const base = sheet(0, y, 10, 1);
  E.floor.material = base.material;
  base.geometry.dispose();
  E.clouds = [];
  for (let q = 1; q <= 5; q++) E.clouds.push(sheet(q / 5, y + q * 2.6, 7000, 0.75));
  // a collar of mist round the crown, over every road
  for (let q = 1; q <= 3; q++) E.clouds.push(sheet(q * 0.3, 104 + q * 3, 420, 0.5, [20, 190]));
  // the beam from the needle
  E.beam = new THREE.Mesh(new THREE.CylinderGeometry(9, 1.2, 900, 24, 1, true), new THREE.ShaderMaterial({
    uniforms: { ...NEXT }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
    vertexShader: 'varying vec3 vN, vV; varying float vY; void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); vN = normalMatrix * vec3(normal.x, 0.0, normal.z); vV = -p.xyz; vY = uv.y; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec3 vN, vV; varying float vY; uniform float uTime, uSunW, uMoonW;
      void main(){
        float f = pow(abs(dot(normalize(vN), normalize(vV))), 3.0);
        vec3 c = uSunW * vec3(1.0, 0.16, 0.05) + uMoonW * vec3(0.05, 0.36, 1.0);
        gl_FragColor = vec4(c * (0.55 * f + 1.1 * pow(f, 6.0)) * pow(1.0 - vY, 1.6) * (0.85 + 0.15 * sin(vY * 90.0 - uTime * 6.0)), 1.0);
      }`,
  }));
  E.beam.position.set(cx, SPIRE + 448, cz);
  E.group.add(...E.clouds, E.beam);
}

// (the mini map is the course alone)
function envUpdate(E) {
  const on = E.floor.visible;
  for (const o of E.clouds) o.visible = on;
  E.beam.visible = on;
}

export default { decor, env, envUpdate, columns: false };
void arr;
