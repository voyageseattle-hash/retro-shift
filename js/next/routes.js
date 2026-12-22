// NEXT GEN versions of the marks on the one-form routes (world/formroutes.js) and the bent road (world/warp.js): light let
// into the deck, lit jambs, solid rings. Every mark stands where the CLASSIC line does, in the same colour and in the same
// worlds, so the two styles say the same thing. Shared by every course that has these routes.

import * as THREE from '../../vendor/three.js';
import { M } from '../world/shift.js';
import { KIND } from './shade.js';
import { LOOK, arr, sub, cross, norm } from './geo.js';

const RED = LOOK.red.light, BLUE = LOOK.blue.light;
const WHITE = [0.9, 0.86, 1], VIOLET = [0.45, 0.3, 1];
const STEEL = [0.10, 0.10, 0.115], TRIM = [0.42, 0.42, 0.47];
const V = () => new THREE.Vector3();
const add = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];

// A place on the drawn road at a sample that needn't be whole.
function at(P, f, lat, h) {
  if (!P.closed) f = Math.max(0, Math.min(P.N - 1, f));
  const i = Math.floor(f + 1e-6), t = f - i;
  const a = arr(P.wpoint(i, lat, h, V()));
  if (t < 1e-4) return a;
  const b = arr(P.wpoint(i + 1, lat, h, V()));
  return a.map((x, q) => x + (b[q] - x) * t);
}
// The road's own directions there: along it, across it, up from it.
function axes(P, f, lat) {
  const d = P.closed || f + 1 <= P.N - 1 ? 1 : -1;
  const t = norm(sub(at(P, f + d, lat, 0), at(P, f, lat, 0)).map((x) => x * d));
  const r0 = norm(sub(at(P, f, lat + 0.5, 0), at(P, f, lat - 0.5, 0)));
  const n = norm(cross(r0, t));
  const up = sub(at(P, f, lat, 1), at(P, f, lat, 0));
  return { t, r: r0, n: n[0] * up[0] + n[1] * up[1] + n[2] * up[2] < 0 ? n.map((x) => -x) : n };
}
// A bar let into the deck from [f, lat] to [f, lat], `w` metres wide along `way` (1 along the road, 2 across it): a strip
// of light in a dark metal bed.
function inlay(G, P, a, b, w, way, col, light, { steps = 3, bed = true, h = 0.07 } = {}) {
  for (let q = 0; q < steps; q++) {
    const mix = (t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
    const p = mix(q / steps), r = mix((q + 1) / steps);
    const X = axes(P, p[0], p[1]);
    const d = way === 1 ? X.t : X.r;
    const strip = (k, y) => {
      const A = at(P, p[0], p[1], y), B = at(P, r[0], r[1], y);
      G.quad(add(A, d, -k / 2), add(B, d, -k / 2), add(B, d, k / 2), add(A, d, k / 2), X.n);
    };
    if (bed) {
      G.mat(STEEL, 0.35, 0.8);
      strip(w * 1.7, h - 0.03);
    }
    G.mat(col, 0.4, 0, light);
    strip(w, h);
  }
}
const near = (world, mask, P, i) => { const p = P.point(P.wrap(Math.round(i)), 0, 0, V()); return world.layers.g(mask, p.x, p.z); };

// A lit post beside the road: a raked fin with a strip of light up its road face and a hooked head over the edge.
function post(G, P, i, s, col, H = 4) {
  const hw = P.halfW, X = axes(P, i, s * hw);
  const p = (lat, y) => at(P, i, s * lat, y);
  G.mat(STEEL, 0.32, 0.85);
  G.beam(p(hw + 0.55, -0.4), p(hw + 0.3, H * 0.9), 0.2, 0.42);
  G.beam(p(hw + 0.3, H * 0.9), p(hw - 0.8, H + 0.25), 0.16, 0.34);
  G.mat(TRIM, 0.3, 0.95);
  G.beam(p(hw + 0.58, -0.4), p(hw + 0.52, 0.7), 0.34, 0.56);
  G.mat(col, 0.4, 0, 2.6);
  for (const e of [-1, 1]) G.beam(add(p(hw + 0.4, 0.8), X.t, e * 0.44), add(p(hw + 0.3, H * 0.88), X.t, e * 0.44), 0.07, 0.05);
  G.beam(p(hw + 0.1, H * 0.86), p(hw - 0.78, H + 0.02), 0.06, 0.26);
}

// ------------------------------------------------------------------ the wall run: a hot coping along the top of the bank,
// a line let in below it, and chevrons up the bank
export function nextWallRun(world, P, side) {
  const hw = P.halfW, on = (i) => P.cling[i] || Math.abs(P.bank[i]) > 0.15;
  const step = Math.max(1, Math.round(6 / P.ds));
  for (let i = 0; i < P.N - 1; i++) {
    if (!on(i)) continue;
    const G = near(world, M.ALL, P, i);
    const k = Math.min(1, Math.abs(P.bank[i]) / 0.4);
    if (on(i + 1)) {
      G.mat(STEEL, 0.3, 0.85);
      G.beam(at(P, i, side * (hw + 0.1), 0.1), at(P, i + 1, side * (hw + 0.1), 0.1), 0.3, 0.34);
      G.mat([1, 0.13, 0.06], 0.4, 0, 1.2 + 1.8 * k);
      G.beam(at(P, i, side * (hw - 0.08), 0.42), at(P, i + 1, side * (hw - 0.08), 0.42), 0.16, 0.09);
      inlay(G, P, [i, side * hw * 0.82], [i + 1, side * hw * 0.82], 0.2, 2, RED, 2, { steps: 1 });
    }
    if (P.cling[i] && i % step === 0) for (const e of [-1, 1]) inlay(G, P, [i + e * 2, side * hw * 0.3], [i, side * hw * 0.7], 0.55, 2, RED, 2.1);
  }
}

// ------------------------------------------------------------------ the glide gap: a barred lip, posts, a lit nose on both
// edges, rods of light along the line a glide holds, and a landing
export function nextGlide(world, P) {
  const hw = P.halfW, J = P.glide;
  for (let i0 = J.indexOf(1); i0 >= 0; ) {
    let i1 = i0;
    while (i1 < P.N && J[i1]) i1++;
    const mask = P.mask[Math.max(0, i0 - 1)] || M.ALL;
    const G = near(world, mask, P, i0);
    const lip = i0 - 1, land = Math.min(P.N - 1, i1);
    const back = Math.round(10 / P.ds);
    for (let k = 0; k < back && lip - k >= 0; k++) for (const s of [-1, 1]) {
      if (k % 2) inlay(G, P, [lip - k, s * hw * 0.92], [lip - k, s * hw * 0.15], 0.6, 1, [0.62, 0.62, 0.66], 0.25, { steps: 1, bed: false });
      else inlay(G, P, [lip - k, s * hw * 0.92], [lip - k, s * hw * 0.15], 0.6, 1, BLUE, 2.2, { steps: 1 });
    }
    for (const [i, face] of [[lip, 1], [land, -1]]) {
      for (const s of [-1, 1]) post(G, P, i, s, BLUE);
      const X = axes(P, i, 0), o = (lat, y, e) => add(at(P, i, lat, y), X.t, face * e);
      G.mat(TRIM, 0.3, 0.9);
      G.beam(o(-hw, -0.5, 0.1), o(hw, -0.5, 0.1), 0.5, 0.2);
      G.mat(LOOK.blue.hot, 0.4, 0, face < 0 ? 2.6 : 1.5);
      G.beam(o(-hw * 0.97, -0.42, 0.28), o(hw * 0.97, -0.42, 0.28), 0.16, 0.06);
    }
    inlay(G, P, [land, -hw * 0.95], [land, hw * 0.95], 0.45, 1, WHITE, 2, { steps: 2 });
    for (let k = 1; k <= 3; k++) {
      const i = land + Math.round((k * 5) / P.ds);
      if (i >= P.N - 1) break;
      for (const s of [-1, 1]) inlay(G, P, [i - 2, s * hw * 0.5], [i, 0], 0.7, 1, BLUE, 2.2);
    }
    const n = 12;
    G.mat(LOOK.blue.hot, 0.4, 0, 1.9);
    for (let k = 0; k < n; k++) {
      const q = (u) => { const p = P.point(lip + Math.round(u * (land - lip)), 0, 0, V()); p.y += 1.2 + 2.2 * Math.sin(u * Math.PI) - 1.5 * u; return arr(p); };
      G.beam(q(k / n), q(k / n + 0.5 / n), 0.09);
    }
    i0 = J.indexOf(1, i1);
  }
}

// ------------------------------------------------------------------ the slit: a deep armoured door frame with hot jambs,
// a lit sill leading in, and chevrons closing on the gap
export function nextSlit(world, P, i, gap, H) {
  const G = near(world, M.ALL, P, i), hw = P.halfW;
  const X = axes(P, i, 0);
  const p = (lat, y, z = 0) => add(at(P, i, lat, y), X.t, z);
  for (const s of [-1, 1]) {
    G.mat(STEEL, 0.3, 0.85, 0, KIND.PANEL, 0.4);
    G.beam(p(s * (gap + 0.34), -0.1), p(s * (gap + 0.34), H + 0.5), 0.34, 1.25);
    for (const z of [-1, 1]) {
      G.mat([1, 0.12, 0.05], 0.4, 0, 3);
      G.beam(p(s * (gap + 0.2), 0.05, z * 1.27), p(s * (gap + 0.2), H, z * 1.27), 0.12, 0.04);
      G.mat(RED, 0.4, 0, 0.9);
      G.beam(p(s * (gap + 0.62), 0.05, z * 1.24), p(s * (gap + 0.62), H, z * 1.24), 0.1, 0.03);
    }
    // the light in the reveal, seen as you go through
    G.mat(RED, 0.4, 0, 2.2);
    for (const z of [-0.6, 0.6]) G.beam(p(s * (gap + 0.01), 0.3, z), p(s * (gap + 0.01), H - 0.4, z), 0.03, 0.1);
  }
  G.mat(STEEL, 0.3, 0.85, 0, KIND.PANEL, 0.7);
  G.beam(p(-gap - 0.9, H + 0.35), p(gap + 0.9, H + 0.35), 1.25, 0.4);
  G.mat([1, 0.12, 0.05], 0.4, 0, 3);
  for (const z of [-1, 1]) G.beam(p(-gap - 0.3, H + 0.05, z * 1.27), p(gap + 0.3, H + 0.05, z * 1.27), 0.04, 0.12);
  // two lines of light in the deck, running through the gap
  const n0 = Math.max(0, i - Math.round(16 / P.ds)), n1 = Math.min(P.N - 1, i + Math.round(6 / P.ds));
  for (const s of [-1, 1]) for (let j = n0; j < n1; j++) inlay(G, P, [j, s * gap * 0.92], [j + 1, s * gap * 0.92], 0.16, 2, RED, 0.6 + 1.8 * (j < i ? (j - n0) / Math.max(1, i - n0) : 1), { steps: 1 });
  for (let k = 1; k <= 5; k++) {
    const j = i - Math.round((k * 8) / P.ds);
    if (j < 2) break;
    const w = gap + (hw - gap) * (k / 5) * 0.92;
    for (const s of [-1, 1]) inlay(G, P, [j - 2, s * w], [j, s * gap * 0.9], 0.6, 1, k % 2 ? [1, 0.16, 0.07] : RED, k % 2 ? 2.2 : 1.6);
  }
}

// ------------------------------------------------------------------ the full pipe: a panelled tube, ribbed in light
export function nextPipe(world, P, W) {
  const hw = P.halfW, BANDS = 10;
  const side3 = (lat, ei) => (Math.abs(lat) > ei * 0.72 ? VIOLET : lat < 0 ? RED : BLUE);
  for (let k = 0; k < W.n; k++) {
    const i = P.wrap(W.i0 + k), j = P.wrap(i + 1);
    if (P.warpK[i] < 0.02 && P.warpK[j] < 0.02) continue;
    const G = near(world, M.ALL, P, i);
    const ei = P.ext[i], ej = P.ext[j];
    const p = (I, e, f, s, h) => arr(P.wpoint(I, s * (hw + (e - hw) * f), h, V()));
    const u0 = k * P.ds, u1 = u0 + P.ds;
    for (const s of [-1, 1]) {
      for (let q = 0; q < BANDS; q++) {
        const a = q / BANDS, b = (q + 1) / BANDS;
        const uv = [[u0, a * (ei - hw)], [u1, a * (ej - hw)], [u1, b * (ej - hw)], [u0, b * (ei - hw)]];
        const shade = q > 6 ? [0.05, 0.035, 0.085] : s < 0 ? [0.10, 0.032, 0.04] : [0.03, 0.05, 0.11];
        G.mat(shade, 0.34, 0.6, 0, KIND.PANEL, q * 0.13 + 0.1);
        G.quad(p(i, ei, a, s, -0.02), p(j, ej, a, s, -0.02), p(j, ej, b, s, -0.02), p(i, ei, b, s, -0.02), null, uv);
        // the shell outside
        if (q % 2 === 0) {
          G.mat([0.11, 0.10, 0.13], 0.4, 0.7, 0, KIND.PANEL, 0.6);
          G.quad(p(i, ei, a, s, -0.8), p(j, ej, a, s, -0.8), p(j, ej, a + 0.2, s, -0.8), p(i, ei, a + 0.2, s, -0.8), null, uv);
        }
      }
      // lines of light along it
      for (const f of [0.3, 0.72]) {
        G.mat(f > 0.7 ? VIOLET : s < 0 ? RED : BLUE, 0.4, 0, 1.5);
        G.beam(p(i, ei, f, s, 0.02), p(j, ej, f, s, 0.02), 0.07, 0.03);
      }
    }
    // ribs, each with its light
    if (k % 6 === 0 && P.warpK[i] > 0.05) {
      const steps = 30, T = axes(P, i, 0).t;
      for (let q = 0; q < steps; q++) {
        const l0 = -ei + (2 * ei * q) / steps, l1 = -ei + (2 * ei * (q + 1)) / steps, mid = (l0 + l1) / 2;
        if (Math.abs(mid) < hw) continue;
        const A = arr(P.wpoint(i, l0, 0.02, V())), B = arr(P.wpoint(i, l1, 0.02, V()));
        G.mat(TRIM.map((x) => x * 0.5), 0.3, 0.95);
        G.beam(A, B, 0.12, 0.2);
        const C = arr(P.wpoint(i, l0, 0.16, V())), D = arr(P.wpoint(i, l1, 0.16, V()));
        G.mat(side3(mid, ei), 0.4, 0, 1.8);
        G.quad(add(C, T, -0.08), add(D, T, -0.08), add(D, T, 0.08), add(C, T, 0.08));
      }
    }
    // the ceiling's racing line, there only in RED
    if (P.warpK[i] > 0.97 && k % 4 === 0) {
      const R = near(world, M.RO, P, i);
      for (const s of [-1, 1]) for (const e of [-1, 1]) inlay(R, P, [i, s * ei * 0.97 + e * 2.2], [i + 2, s * ei * 0.97], 0.6, 1, RED, 2.2);
    }
  }
  // a collar at each mouth
  for (const k of [W.ramp, W.n - W.ramp]) {
    const i = P.wrap(W.i0 + k), e = P.ext[i], G = near(world, M.ALL, P, i), T = axes(P, i, 0).t;
    for (let q = 0; q < 48; q++) {
      const l0 = -e + (2 * e * q) / 48, l1 = -e + (2 * e * (q + 1)) / 48;
      const o = (l, h, z) => add(arr(P.wpoint(i, l, h, V())), T, z);
      G.mat(TRIM.map((x) => x * 0.6), 0.28, 0.95);
      G.quad(o(l0, -1.9, -0.9), o(l1, -1.9, -0.9), o(l1, -0.05, -0.9), o(l0, -0.05, -0.9));
      G.quad(o(l0, -1.9, 0.9), o(l1, -1.9, 0.9), o(l1, -0.05, 0.9), o(l0, -0.05, 0.9));
      G.quad(o(l0, -1.9, -0.9), o(l1, -1.9, -0.9), o(l1, -1.9, 0.9), o(l0, -1.9, 0.9));
      G.mat(q < 24 ? RED : BLUE, 0.4, 0, 2.6);
      for (const z of [-0.95, 0.95]) G.quad(o(l0, -0.75, z), o(l1, -0.75, z), o(l1, -0.35, z), o(l0, -0.35, z));
    }
  }
}

// ------------------------------------------------------------------ the corkscrew: rods of light down the middle for the
// jumpers, chevrons on the road for the Blade, and a great double ring at each end
export function nextScrew(world, P, W) {
  const L = world.layers, hw = P.halfW;
  for (let k = W.a; k < W.b; k += 2) {
    const i = P.wrap(W.i0 + k), G = near(world, M.B, P, i);
    G.mat(LOOK.blue.hot, 0.4, 0, 2);
    G.beam(arr(P.point(i, 0, P.warpR[i], V())), arr(P.point(P.wrap(i + 1), 0, P.warpR[P.wrap(i + 1)], V())), 0.12);
  }
  for (let k = W.a; k < W.b; k += 3) {
    const i = P.wrap(W.i0 + k), G = near(world, M.R, P, i);
    for (const s of [-1, 1]) inlay(G, P, [i, s * hw * 0.6], [i + 2, 0], 0.7, 1, RED, 2.2);
  }
  for (const k of [W.a, W.b]) {
    const i = P.wrap(W.i0 + k), c = P.point(i, 0, P.warpR[i], V());
    const u = new THREE.Vector3(P.rightX(i), 0, P.rightZ(i)), up = new THREE.Vector3(P.nx[i], P.ny[i], P.nz[i]);
    const G = L.g(M.ALL, c.x, c.z), R = P.warpR[i] + hw * 0.4;
    L.arc(G, c, u, up, R + 0.9, 0.9, 1.5, 72, Math.PI * 2, 0, [[0.13, 0.12, 0.15], 0.26, 0.8, 0, KIND.PANEL, 0.3], [VIOLET, 0.4, 0, 3]);
    const w = V().crossVectors(u, up).normalize();
    for (const z of [-1.52, 1.52]) L.arc(G, c.clone().addScaledVector(w, z), u, up, R + 1.15, 0.16, 0.05, 72, Math.PI * 2, 0, [RED, 0.4, 0, 2.6], [RED, 0.4, 0, 2.6]);
  }
}
