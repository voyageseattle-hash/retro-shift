// FRACTAL ROUTE in NEXT GEN (what each entry does: next/courses.js). Architecture that repeats inside itself: great gates
// over the road with smaller gates standing on their beams, coffers cut inside coffers, and out in the sea pyramids made
// of pyramids (the red world) and cubes bored through with cubes (the blue one). One more hangs in the sky, turning.

import * as THREE from '../../../vendor/three.js';
import { M } from '../../world/shift.js';
import { KIND, NEXT, SKY_GLSL, patchNext } from '../shade.js';
import { LOOK } from '../geo.js';

// A repeatable dice roll, 0..1, from two numbers.
const roll = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };

// ------------------------------------------------------------------ what the two worlds are made of
const RED = {
  mask: M.R,
  rims: [[[0.50, 0.020, 0.018], 0.24, 0.55, 0, KIND.PANEL, 0.3], [[0.62, 0.20, 0.06], 0.26, 1], [[0.26, 0.012, 0.012], 0.3, 0.7]],
  reveal: [[0.62, 0.20, 0.06], 0.3, 1],
  heart: [[0.20, 0.012, 0.012], 0.35, 0.7, 0, KIND.PANEL, 0.8],
  slit: [[1, 0.17, 0.035], 0.5, 0, 2.2],
  line: [LOOK.red.light, 0.4, 0, 3.2],
  body: [[0.36, 0.016, 0.016], 0.28, 0.6, 0, KIND.PANEL, 0.6],
};
const BLUE = {
  mask: M.B,
  rims: [[[0.13, 0.19, 0.30], 0.3, 0.95, 0, KIND.PANEL, 0.4], [[0.02, 0.09, 0.36], 0.14, 0.75], [[0.30, 0.42, 0.58], 0.22, 1]],
  reveal: [[0.015, 0.10, 0.42], 0.14, 0.75],
  heart: [[0.012, 0.15, 0.62], 0.1, 0.2, 0, KIND.ICE, 0.3],
  slit: [[0.10, 0.50, 1], 0.3, 0, 2.2],
  line: [LOOK.blue.hot, 0.3, 0, 2.8],
  body: [[0.05, 0.10, 0.20], 0.18, 0.9, 0, KIND.PANEL, 0.2],
};

// ------------------------------------------------------------------ building in a gate's own frame
// F: { o: [x, y, z] on the road, r: right, f: forward }. x across, y up, z along the road.
const at = (F, x, y, z) => [F.o[0] + F.r[0] * x + F.f[0] * z, F.o[1] + y, F.o[2] + F.r[2] * x + F.f[2] * z];
const dirOf = (F, x, y, z) => [F.r[0] * x + F.f[0] * z, y, F.r[2] * x + F.f[2] * z];
const AX = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];

// A panel w by h with frames cut inside frames, down to a lit heart. c: its middle; u, v: its axes; n: outward.
function coffer(G, F, K, c, u, v, n, w, h, levels) {
  const P = (x, y, d) => at(F, c[0] + u[0] * x + v[0] * y + n[0] * d, c[1] + u[1] * x + v[1] * y + n[1] * d, c[2] + u[2] * x + v[2] * y + n[2] * d);
  const N = dirOf(F, ...n);
  let X = w / 2, Y = h / 2, d = 0;
  const step = Math.min(w, h);
  for (let l = 0; l < levels; l++) {
    const m = step * (l ? 0.095 : 0.13), x = X - m, y = Y - m, e = d - step * (l ? 0.09 : 0.13);
    G.mat(...K.rims[l % 3]);
    G.quad(P(-X, -Y, d), P(X, -Y, d), P(x, -y, d), P(-x, -y, d), N);
    G.quad(P(-X, Y, d), P(X, Y, d), P(x, y, d), P(-x, y, d), N);
    G.quad(P(-X, -Y, d), P(-X, Y, d), P(-x, y, d), P(-x, -y, d), N);
    G.quad(P(X, -Y, d), P(X, Y, d), P(x, y, d), P(x, -y, d), N);
    G.mat(...K.reveal);
    const U = dirOf(F, ...u), V = dirOf(F, ...v), minus = (q) => q.map((s) => -s);
    G.quad(P(-x, -y, d), P(x, -y, d), P(x, -y, e), P(-x, -y, e), V);
    G.quad(P(-x, y, d), P(x, y, d), P(x, y, e), P(-x, y, e), minus(V));
    G.quad(P(-x, -y, d), P(-x, y, d), P(-x, y, e), P(-x, -y, e), U);
    G.quad(P(x, -y, d), P(x, y, d), P(x, y, e), P(x, -y, e), minus(U));
    X = x;
    Y = y;
    d = e;
  }
  G.mat(...K.heart);
  G.quad(P(-X, -Y, d), P(X, -Y, d), P(X, Y, d), P(-X, Y, d), N);
  // and one bar of light standing in it, the long way
  const long = X > Y, x = long ? X * 0.72 : X * 0.13, y = long ? Y * 0.13 : Y * 0.72;
  G.mat(...K.slit);
  G.quad(P(-x, -y, d + 0.03), P(x, -y, d + 0.03), P(x, y, d + 0.03), P(-x, y, d + 0.03), N);
}

// A square-sectioned member along `axis` (0 across, 1 up), its faces divided into square coffers.
// b: [x0, x1, y0, y1, z0, z1]. plain: coffer depth 0 below this height (what stands in the sea).
function member(G, F, K, b, axis, levels, faces = [2, 1, 0]) {
  const lo = [b[0], b[2], b[4]], hi = [b[1], b[3], b[5]];
  const len = hi[axis] - lo[axis];
  const thick = Math.min(hi[axis ? 0 : 1] - lo[axis ? 0 : 1], hi[2] - lo[2]);
  const n = Math.max(1, Math.round(len / (thick * 2.1)));
  const mid = [0, 1, 2].map((q) => (lo[q] + hi[q]) / 2);
  for (const a of [0, 1, 2]) {
    if (a === axis) continue;
    const other = 3 - a - axis;
    for (const s of [-1, 1]) {
      const N = AX[a].map((q) => q * s);
      const cut = faces.includes(a);
      for (let k = 0; k < (cut ? n : 1); k++) {
        const c = [...mid], cell = cut ? len / n : len;
        c[a] = s > 0 ? hi[a] : lo[a];
        if (cut) c[axis] = lo[axis] + cell * (k + 0.5);
        if (cut) coffer(G, F, K, c, AX[axis], AX[other], N, cell, hi[other] - lo[other], levels);
        else {
          G.mat(...K.body);
          const p = (i, j) => { const q = [...c]; q[axis] += (i * cell) / 2; q[other] += (j * (hi[other] - lo[other])) / 2; return at(F, ...q); };
          G.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), dirOf(F, ...N));
        }
      }
    }
  }
}
// A block. Small ones (and lights) are plain; the ones you'd see an edge on have it cut to catch the light.
const block = (G, F, mat, x, y, z, w, h, d, bevel) => {
  G.mat(...mat);
  if (bevel === undefined && Math.min(w, h, d) > 0.75) {
    const p = at(F, x, y, z);
    G.box(p[0], p[1], p[2], w, h, d, F.yaw);
    return;
  }
  for (const [n, u, v, a, b, c] of [[AX[0], AX[2], AX[1], w, d, h], [AX[1], AX[0], AX[2], h, w, d], [AX[2], AX[0], AX[1], d, w, h]]) for (const s of [-1, 1]) {
    const p = (i, j) => at(F, x + (n[0] * s * a + u[0] * i * b + v[0] * j * c) / 2, y + (n[1] * s * a + u[1] * i * b + v[1] * j * c) / 2, z + (n[2] * s * a + u[2] * i * b + v[2] * j * c) / 2);
    G.quad(p(-1, -1), p(1, -1), p(1, 1), p(-1, 1), dirOf(F, n[0] * s, n[1] * s, n[2] * s));
  }
};

// ------------------------------------------------------------------ the red gate: lacquer and bronze, a gate on its beam, a gate on that
function redGate(G, F, a, h, t, y0, level, deep) {
  const K = RED, z = t * 0.5, cut = level > 1 ? 3 : 1;
  for (const s of [-1, 1]) {
    const x = s * (a + t / 2);
    member(G, F, K, [x - t / 2, x + t / 2, Math.max(y0, -2), h, -z, z], 1, cut, level > 1 ? [2, 0] : [2]);
    // the shaft down to the sea, and its stepped feet
    if (deep < y0 - 1) block(G, F, K.body, x, (deep - 2) / 2, 0, t * 1.02, -2 - deep, t * 1.02);
    for (let q = 0; q < 3; q++) block(G, F, K.rims[q % 2 ? 0 : 1], x, y0 + t * (0.13 + q * 0.26), 0, t * (1.62 - q * 0.2), t * 0.25, t * (1.62 - q * 0.2));
    // a collar under the beam
    for (let q = 0; q < 2; q++) block(G, F, K.rims[1 - q], x, h - t * (0.16 + q * 0.3), 0, t * (1.5 - q * 0.22), t * 0.22, t * (1.5 - q * 0.22));
    if (level) block(G, F, K.line, x, h - t * 0.62, 0, t * 1.16, t * 0.07, t * 1.16, 0.01);
  }
  // the tie beam
  const w = a + t * 1.75;
  member(G, F, K, [-w, w, h, h + t * 0.95, -z * 0.96, z * 0.96], 0, cut, level > 1 ? [2, 1] : [2]);
  for (const s of [-1, 1]) block(G, F, K.rims[1], s * w, h + t * 0.475, 0, t * 0.24, t * 1.12, t * 1.12);
  // a row of little gates holds the great beam up off it
  const y1 = h + t * 0.95, y2 = y1 + t * 0.95;
  const n = Math.max(3, Math.round((w * 2) / (t * 1.5)));
  for (let k = 0; k <= n; k++) block(G, F, K.rims[k % 2], -w * 0.94 + (w * 1.88 * k) / n, (y1 + y2) / 2, 0, t * 0.3, t * 0.95, t * 0.62);
  block(G, F, K.slit, 0, y2 - t * 0.2, 0, w * 1.86, t * 0.12, t * 0.3, 0.01);
  // the great beam: three courses, each longer, its ends swept up
  for (let q = 0; q < 3; q++) {
    const W = w * (1.02 + q * 0.07), th = t * 0.3, y = y2 + th * (q + 0.5);
    block(G, F, K.rims[[1, 0, 1][q]], 0, y, 0, W * 1.5, th, t * (0.95 + q * 0.22));
    for (const s of [-1, 1]) {
      const A = at(F, s * W * 0.74, y, 0), B = at(F, s * W * 1.06, y + t * 0.42, 0);
      G.mat(...K.rims[[1, 0, 1][q]]);
      G.beam(A, B, (t * (0.95 + q * 0.22)) / 2, th / 2);
    }
  }
  if (level) for (const s of [-1, 1]) block(G, F, K.line, 0, y2 + t * 0.45, s * t * 0.6, w * 1.5, t * 0.06, 0.05, 0.01);
  // and it all again, standing on the beam
  if (level) {
    const y3 = y2 + t * 0.9;
    redGate(G, F, a * 0.27, y3 + h * 0.2 + t, t * 0.46, y3, level - 1, y3);
    if (level > 1) for (const s of [-1, 1]) redGate(G, { ...F, o: at(F, s * w * 0.68, 0, 0) }, a * 0.11, y3 + h * 0.1 + t * 0.4, t * 0.24, y3, 0, y3);
  }
}

// ------------------------------------------------------------------ the blue gate: a frame in a frame in a frame, steel and lit glass
function blueGate(G, F, a, h, t, frames, floor) {
  const K = BLUE;
  for (let n = 0; n < frames; n++) {
    const T = t * (0.62 + 0.3 * n), A = a + n * t * 1.75, H = h + n * t * 1.75, z = (n - (frames - 1) / 2) * t * 1.5;
    const Z = { ...F, o: at(F, 0, 0, z) };
    const last = n === frames - 1, foot = last ? floor : -3;
    const levels = n === 1 ? 2 : 1;
    for (const s of [-1, 1]) {
      const x = s * (A + T / 2);
      member(G, Z, K, [x - T / 2, x + T / 2, -3, H, -T / 2, T / 2], 1, levels, n ? [2] : [2, 0]);
      if (last) {
        block(G, Z, K.body, x, (foot - 3) / 2, 0, T * 0.98, -3 - foot, T * 0.98);
        block(G, Z, K.rims[0], x, foot + 1.5, 0, T * 2, 4, T * 2);
      } else block(G, Z, K.rims[0], x, -3.2, 0, T * 1.1, 0.5, T * 1.1);
      // the corner: a cube with a smaller cube on each free side of it, and a smaller on that
      let r = T * 0.78, cx = s * (A + T / 2), cy = H + T / 2;
      for (let q = 0; q < (last ? 3 : 1); q++) {
        for (const [ax, sg] of [[0, s], [0, -s], [1, 1], [2, 1], [2, -1]]) {
          if (sg === -s && ax === 0 && !q) continue;
          const c = [cx, cy, 0];
          c[ax] += sg * r;
          const u = AX[(ax + 1) % 3], v = AX[(ax + 2) % 3];
          coffer(G, Z, K, c, u, v, AX[ax].map((e) => e * sg), r * 2, r * 2, q ? 1 : 2);
        }
        const nr = r * 0.5;
        if (last && q < 2) block(G, Z, K.rims[1], cx + s * (r + nr) * 0.86, cy + (r + nr) * 0.86, 0, nr, nr, nr);
        cx += s * (r + nr) * 0.92;
        cy += (r + nr) * 0.92;
        r = nr;
      }
    }
    member(G, Z, K, [-A, A, H, H + T, -T / 2, T / 2], 0, levels, n ? [2] : [2, 1]);
    // a line of light round the opening
    for (const s of [-1, 1]) block(G, Z, K.line, s * (A - 0.03), (H - 3) / 2, 0, 0.07, H + 3, T * 0.14, 0.005);
    block(G, Z, K.line, 0, H - 0.03, 0, A * 2, 0.07, T * 0.14, 0.005);
    // panes of lit glass hold each frame inside the next
    if (!last) {
      const T2 = t * (0.62 + 0.3 * (n + 1));
      for (const s of [-1, 1]) for (let y = h * 0.1; y < H; y += h * 0.42) {
        G.mat([0.02, 0.20, 0.75], 0.1, 0.1, 0, KIND.ICE, roll(y, n));
        const p = at(Z, s * (A + T + t * 0.42), y + h * 0.1, t * 0.8);
        G.box(p[0], p[1], p[2], t * 1.2, h * 0.17, t * 0.5, F.yaw, 0.06);
        G.mat(...K.rims[0]);
        G.beam(at(Z, s * (A + T * 0.8), y, 0), at(Z, s * (A + t * 1.75 + T2 * 0.2), y, t * 1.5), 0.16);
      }
      for (let k = 0; k <= 4; k++) {
        G.mat(...K.rims[0]);
        const x = A * (k / 2 - 1) * 0.92;
        G.beam(at(Z, x, H + T * 0.8, 0), at(Z, x, H + t * 1.75 + T2 * 0.2, t * 1.5), 0.16);
      }
    }
  }
}

// ------------------------------------------------------------------ where the gates stand
function gates(world, L) {
  const main = world.main, N = main.N, hw = main.halfW;
  const frame = (i) => ({ o: [main.px[i], main.py[i], main.pz[i]], r: [main.rightX(i), 0, main.rightZ(i)], f: [main.thx[i], 0, main.thz[i]], yaw: Math.atan2(main.thx[i], main.thz[i]) });
  // Everything another road does near this spot, in the gate's own frame. The gate has to leave all of it clear.
  const traffic = (F, i, deep) => {
    const out = [];
    for (const p of world.paths) for (let k = 0; k < p.N; k++) {
      if (p === main) { const d = Math.abs(k - i); if (Math.min(d, N - d) * main.ds < 60) continue; }
      const dx = p.px[k] - F.o[0], dz = p.pz[k] - F.o[2];
      if (Math.abs(dx * F.f[0] + dz * F.f[2]) < deep) out.push([dx * F.r[0] + dz * F.r[2], p.py[k] - F.o[1], p.halfW + 2.5]);
    }
    return out;
  };
  const busy = (list, a, h, wide, top) => list.some(([x, y, r]) => {
    if (y > top + 3) return false; // over it all
    if (Math.abs(x) + r < a && y < h - 9 && y > -4) return false; // through the opening
    if (Math.abs(x) + r < a && y <= -4) return false; // under the road, between the legs
    return Math.abs(x) - r < wide;
  });
  const every = Math.round(150 / main.ds);
  const count = Math.floor(N / every);
  let k = 0;
  for (let c = 0; c < count; c++) {
    const i0 = Math.round((c + 0.42) * (N / count));
    // a red one, a blue one further on, and now and then a close pair
    const pair = c % 3 === 1 ? 2 : 1;
    for (let q = 0; q < pair; q++) {
      const red = (c + q) % 2 === 0;
      for (const slide of [0, 6, -6, 12, -12]) {
        const i = main.wrap(i0 + slide + Math.round((q * 34) / main.ds));
        if (main.warpK?.[i] > 0) continue;
        const F = frame(i), list = traffic(F, i, 16);
        let ok = false;
        for (const g of [0, 5, 12, 22, 34]) {
          const a = hw + 5 + g, h = 13 + g * 0.75 + (c % 4 === 2 ? 4 : 0), t = 3.1 + g * 0.05;
          const wide = red ? a + t * 3.2 : a + t * 6.5, top = red ? h + t * 9 : h + t * 6;
          if (busy(list, a, h, wide, top)) continue;
          const floor = world.floorY - F.o[1] - 1;
          const G = L.g(red ? M.R : M.B, F.o[0], F.o[2]);
          if (red) redGate(G, F, a, h, t, 0, 2, floor);
          else blueGate(G, F, a, h, t, 3, floor);
          // (the chase camera keeps out of the legs)
          for (const s of [-1, 1]) {
            const W = red ? t : t * 5, p = at(F, s * (a + W / 2), 0, 0);
            L.solids.push({ mask: red ? M.R : M.B, cx: p[0], cy: p[1] + (h + floor) / 2, cz: p[2], hw: W / 2, hh: (h - floor) / 2, hd: red ? t / 2 : t * 2.5, cs: Math.cos(F.yaw), sn: Math.sin(F.yaw) });
          }
          ok = true;
          k++;
          break;
        }
        if (ok) break;
      }
    }
  }
  return k;
}

// ------------------------------------------------------------------ the red world's far country: a pyramid made of pyramids
// Five half-size copies of itself, down to a stepped one with lit windows.
function pyramid(G, x, y, z, w, h, yaw, level, seed) {
  if (level === 0) {
    const n = 3;
    for (let k = 0; k < n; k++) {
      const s = 1 - (k / n) * 0.94, y0 = y + (h * k) / n, y1 = y0 + h / n;
      const X = (w * s) / 2;
      const c = Math.cos(yaw), q = Math.sin(yaw);
      const P = (a, b, yy, f = 1) => [x + (a * c + b * q) * X * f, yy, z + (-a * q + b * c) * X * f];
      for (const [a, b, d, e] of [[-1, -1, 1, -1], [1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1]]) {
        G.mat([0.30, 0.030, 0.022], 0.38, 0.75, 0, KIND.RED_FACADE, (seed + k * 0.31) % 1, 60);
        G.quad(P(a, b, y0), P(d, e, y0), P(d, e, y1, 0.965), P(a, b, y1, 0.965), null, [[0, 30], [2 * X, 30], [2 * X, 30 + y1 - y0], [0, 30 + y1 - y0]]);
        if (k === 1) continue;
        G.mat([1, 0.10, 0.03], 0.4, 0, k ? 3 : 1.5);
        G.quad(P(a, b, y1 - 0.012 * w, 0.985), P(d, e, y1 - 0.012 * w, 0.985), P(d, e, y1 + 0.012 * w, 0.985), P(a, b, y1 + 0.012 * w, 0.985));
      }
      G.mat([0.42, 0.13, 0.05], 0.4, 0.9);
      G.quad(P(-1, -1, y1), P(1, -1, y1), P(1, 1, y1), P(-1, 1, y1), [0, 1, 0]);
    }
    return;
  }
  const c = Math.cos(yaw), q = Math.sin(yaw), d = w / 4;
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) pyramid(G, x + (a * c + b * q) * d, y, z + (-a * q + b * c) * d, w / 2, h / 2, yaw, level - 1, (seed + a * 0.13 + b * 0.29 + 1) % 1);
  pyramid(G, x, y + h / 2, z, w / 2, h / 2, yaw, level - 1, (seed + 0.5) % 1);
}

// ------------------------------------------------------------------ the cube bored through with cubes (a Menger sponge)
// Drawn as one box: the light is walked into its bores in the shader, and where it comes out the far side there's nothing
// there, so you see the sky through it. Three levels of bore for twelve triangles.
const SPONGE = `
  // distance to the sponge: the cube -1..1, less three square bores a level. lv: the level of bore nearest
  float sponge(vec3 p, out float lv){
    vec3 b = abs(p) - 1.0;
    float d = max(b.x, max(b.y, b.z)), s = 1.0; lv = 0.0;
    for (int m = 0; m < DEPTH; m++) {
      vec3 a = mod(p * s, 2.0) - 1.0;
      s *= 3.0;
      vec3 r = abs(1.0 - 3.0 * abs(a));
      float c = (min(max(r.x, r.y), min(max(r.y, r.z), max(r.z, r.x))) - 1.0) / s;
      if (c > d) { d = c; lv = float(m) + 1.0; }
    }
    return d;
  }
  // from o along d: where it lands (w < 0: straight through)
  vec4 bore(vec3 o, vec3 d, out vec3 n, out float lv){
    vec3 k = (sign(d) - o) / d;
    float end = min(k.x, min(k.y, k.z)), t = 0.0, h = 1.0;
    for (int q = 0; q < STEPS; q++) {
      h = sponge(o + d * t, lv);
      if (h < 0.0012 || t > end) break;
      t += h;
    }
    if (t >= end - 0.001) return vec4(o, -1.0);
    vec3 p = o + d * t; float z; vec2 e = vec2(0.0016, 0.0);
    n = normalize(vec3(sponge(p + e.xyy, z) - sponge(p - e.xyy, z), sponge(p + e.yxy, z) - sponge(p - e.yxy, z), sponge(p + e.yyx, z) - sponge(p - e.yyx, z)) + 1e-5);
    return vec4(p, t);
  }`;
function spongeMesh(L, mask, list) {
  const red = mask === M.R;
  const m = new THREE.MeshStandardMaterial({ roughness: 0.3, metalness: 0.7, color: red ? 0x5a100c : 0x14305e });
  patchNext(m, {
    per: L.per(mask), key: `sponge${red ? 'R' : 'B'}`,
    vertPars: 'varying vec3 vLo; varying vec3 vRay; flat varying vec4 vAx; flat varying float vSz;',
    vert: `{ mat3 q = mat3(instanceMatrix); float s2 = dot(q[0], q[0]); vLo = position; vRay = (transpose(q) * (vWP - cameraPosition)) / s2; vAx = vec4(normalize(q[0]), 0.0); vSz = sqrt(s2); }`,
    pars: `varying vec3 vLo; varying vec3 vRay; flat varying vec4 vAx; flat varying float vSz;\n#define DEPTH 3\n#define STEPS 34\n${SPONGE}`,
    body: `
      vec3 sn; float lv;
      vec4 hit = bore(vLo * 0.9995, normalize(vRay), sn, lv);
      if (hit.w < 0.0) discard;
      vec3 X = vAx.xyz, Z = vec3(-X.z, 0.0, X.x) * -1.0;
      vec3 wnn = X * sn.x + vec3(0.0, 1.0, 0.0) * sn.y + Z * sn.z;
      nBump = (viewMatrix * vec4(wnn, 0.0)).xyz * 60.0;
      vec3 hp = hit.xyz;
      vec2 fc = abs(sn.x) > 0.5 ? hp.zy : abs(sn.y) > 0.5 ? hp.xz : hp.xy;
      float deep = 1.0 - max(abs(hp.x), max(abs(hp.y), abs(hp.z)));
      // plates, their joints, and fine windows on what faces out
      vec2 g = fc * 13.5, id = floor(g), q = fract(g);
      float fw = max(fwidth(g.x), fwidth(g.y)), near = 1.0 - smoothstep(0.25, 0.8, fw);
      float seam = max(step(q.x, 0.05), step(q.y, 0.05)) * near;
      float r = fract(sin(dot(id + floor(hp.xy * 3.0) * 7.0, vec2(12.9898, 78.233))) * 43758.5453);
      vec3 grain = texture2D(uNoise, fc * 1.7).rgb;
      diffuseColor.rgb *= (0.75 + 0.5 * r) * (0.75 + 0.5 * grain.r) * (1.0 - 0.6 * seam);
      nRough = ${red ? '0.34' : '0.14'} + 0.18 * r; nMetal = ${red ? '0.8' : '0.9'};
      // the further in, the darker the metal and the brighter the light that lives there
      diffuseColor.rgb *= 1.0 - 0.7 * smoothstep(0.0, 0.6, deep);
      // and it stands in its own shade toward the water
      diffuseColor.rgb *= 0.5 + 0.5 * smoothstep(-1.0, 0.2, hp.y);
      vec3 hot = ${red ? 'vec3(1.0, 0.16, 0.03)' : 'vec3(0.03, 0.34, 1.0)'};
      float in1 = smoothstep(0.02, 0.75, deep);
      nEmis += hot * in1 * (${red ? '1.5' : '1.25'});
      // a line of light round the mouth of every bore
      float rim = smoothstep(0.035, 0.0, deep) * step(0.004, deep) * step(0.5, lv);
      nEmis += hot * rim * (0.35 + 1.25 * near);
      // rows of windows between the bores
      // (whole floors are lit together, a room or two dark in each)
      float flr = fract(sin(dot(vec2(id.y, floor(hp.y * 1.5) + floor(vSz)), vec2(41.3, 289.1))) * 43758.5453);
      float win = step(0.52, flr * 0.7 + r * 0.3) * step(0.12, q.x) * step(q.x, 0.9) * step(0.38, q.y) * step(q.y, 0.70) * (0.5 + 0.8 * r) * step(deep, 0.004) * step(abs(sn.y), 0.5);
      nEmis += hot * mix(0.10, win, near) * step(deep, 0.004) * step(abs(sn.y), 0.5) * ${red ? '1.1' : '0.9'};`,
  });
  L.extra.push({ mask, mat: m });
  const g = new THREE.BoxGeometry(2, 2, 2);
  const o = new THREE.InstancedMesh(g, m, list.length);
  const Q = new THREE.Matrix4(), S = new THREE.Vector3();
  list.forEach((c, k) => { Q.makeRotationY(c.yaw).scale(S.setScalar(c.r)).setPosition(c.x, c.y, c.z); o.setMatrixAt(k, Q); });
  o.computeBoundingSphere();
  L.world.group.add(o);
}

// ------------------------------------------------------------------ the far country, inside the lap and round it
function farCountry(world) {
  const L = world.layers, y = world.floorY, m = world.main;
  const cubes = { [M.R]: [], [M.B]: [] };
  let cx = 0, cz = 0;
  for (let i = 0; i < m.N; i++) { cx += m.px[i] / m.N; cz += m.pz[i] / m.N; }
  let R = 0;
  for (const p of world.paths) for (let i = 0; i < p.N; i += 4) R = Math.max(R, Math.hypot(p.px[i] - cx, p.pz[i] - cz));
  const clear = (x, z) => {
    let d = 1e9;
    for (const p of world.paths) for (let i = 0; i < p.N; i += 3) d = Math.min(d, Math.hypot(p.px[i] - x, p.pz[i] - z) - p.halfW);
    return d;
  };
  const yaw0 = Math.atan2(m.thx[0], m.thz[0]);
  // a cube standing in the sea, with smaller ones stacked on its shoulder and its crown
  const cube = (mask, x, z, r, yaw, seed) => {
    cubes[mask].push({ x, y: y + r * 0.86, z, r, yaw });
    let yy = y + r * 1.86, q = r;
    const n = seed > 0.35 ? (seed > 0.7 ? 3 : 2) : 1;
    for (let k = 1; k < n; k++) {
      const s = q / 3 + (q * 0.28) * (k === 1 ? 1 : 0.4);
      const off = (q - s) * (roll(seed, k) > 0.5 ? 0.99 : 0);
      cubes[mask].push({ x: x + Math.cos(yaw) * off, y: yy + s, z: z - Math.sin(yaw) * off, r: s, yaw });
      yy += s * 2;
      q = s;
    }
  };
  const put = (x, z, size, red, seed, level) => {
    const yaw = roll(seed, 4) * 1.5;
    // (each world keeps to its own shape, with a few of the other's)
    if (red ? roll(seed, 9) > 0.22 : roll(seed, 9) > 0.93) pyramid(L.g(red ? M.R : M.B, x, z), x, y - 1, z, size, size * 0.92, yaw, level, roll(seed, 2));
    else cube(red ? M.R : M.B, x, z, size * 0.4, yaw, roll(seed, 6));
  };
  // inside and close by: as big as the room between the roads allows
  const step = 92, half = Math.ceil((R + 60) / step);
  for (let a = -half; a <= half; a++) for (let b = -half; b <= half; b++) {
    const s = a * 31.7 + b * 7.3 + 5;
    const x = cx + (a + (roll(s, 1) - 0.5) * 0.45) * step, z = cz + (b + (roll(s, 2) - 0.5) * 0.45) * step;
    const d = clear(x, z);
    const size = Math.min(84, (d - 13) * 1.36);
    if (size < 24 || d > 170) continue;
    const g = roll(s, 3);
    put(x, z, size * (0.8 + 0.2 * roll(s, 8)), g > 0.5, s, size > 60 ? 2 : 1);
  }
  // the horizon: giants, thinning out toward the sun and the moon
  const n = 40;
  for (let k = 0; k < n; k++) {
    const a = ((k + roll(k, 21) * 0.6) / n) * Math.PI * 2, rr = R + 170 + roll(k, 22) * 430;
    const da = (yaw) => Math.abs(Math.atan2(Math.sin(a - yaw), Math.cos(a - yaw)));
    if (da(yaw0 + 0.4) < 0.25 || da(yaw0 - 0.46) < 0.25) continue;
    const near = da(yaw0) < 0.9;
    const red = Math.cos(a - yaw0 - 0.4) - Math.cos(a - yaw0 + 0.46) + (roll(k, 23) - 0.5) * 1.1 > 0;
    const x = cx + Math.sin(a) * rr, z = cz + Math.cos(a) * rr;
    put(x, z, (near ? 70 : 120) + roll(k, 24) ** 2 * (near ? 60 : 190), red, k * 3.1 + 900, 2);
  }
  for (const mask of [M.R, M.B]) if (cubes[mask].length) spongeMesh(L, mask, cubes[mask]);
}

// ------------------------------------------------------------------ the sky's own: a sponge the size of a moon, turning
const SKY_FRAG = `
  varying vec3 vP; uniform vec3 uEye; uniform mat3 uTurn; uniform float uFl;
  ${SKY_GLSL}
  #define DEPTH 3
  #define STEPS 46
  ${SPONGE}
  void main(){
    vec3 ray = normalize(vP), o = -uEye * uTurn, d = ray * uTurn; // (the cube's own axes)
    d = sign(d) * max(abs(d), vec3(1e-4));
    vec3 a = (-1.0 - o) / d, b = (1.0 - o) / d, lo = min(a, b), hi = max(a, b);
    float t0 = max(lo.x, max(lo.y, lo.z)), t1 = min(hi.x, min(hi.y, hi.z));
    if (t0 > t1) discard;
    vec3 n; float lv;
    vec4 h = bore((o + d * (t0 + 0.0005)) * 0.9998, d, n, lv);
    if (h.w < 0.0) discard;
    vec3 N = uTurn * n;
    float deep = 1.0 - max(abs(h.x), max(abs(h.y), abs(h.z)));
    float dn = pow(1.0 - deep * 0.62, 2.0);
    // lit red from the sun's side, blue from the moon's
    vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), normalize(uEye)));
    vec3 R = vec3(1.0, 0.14, 0.05), B = vec3(0.05, 0.36, 1.0);
    // (three-quarter light, so each face takes its own share)
    vec3 up = vec3(0.0, 1.0, 0.0), toEye = -normalize(uEye);
    float kr = max(dot(N, normalize(side * 0.9 + toEye * 0.25 + up * 0.25)), 0.0), kb = max(dot(N, normalize(-side * 0.9 + toEye * 0.25 + up * 0.25)), 0.0);
    vec3 c = uSunW * R * kr * kr * 1.25 + uMoonW * B * kb * kb * 1.25;
    // with one world open the other side of it is in that world's shade
    if (uSunW * uMoonW < 0.9) c += (uSunW > uMoonW ? R * vec3(0.5, 0.2, 0.6) : B * vec3(0.3, 0.35, 0.5)) * (kr + kb) * 0.35;
    vec3 pl = texture2D(uNoise, (abs(n.x) > 0.5 ? h.yz : abs(n.y) > 0.5 ? h.xz : h.xy) * 0.7).rgb;
    c *= dn * (0.55 + 0.9 * pl.r);
    // fire in its bores on the one side, ice on the other
    float in1 = smoothstep(0.12, 0.8, deep), hf = smoothstep(-0.25, 0.25, dot(uTurn * h.xyz, side));
    float only = abs(uSunW - uMoonW);
    c += (uSunW * vec3(1.0, 0.26, 0.05) * mix(hf, 1.0, only) + uMoonW * vec3(0.06, 0.46, 1.0) * mix(1.0 - hf, 1.0, only)) * in1 * 1.5;
    // it's a long way off: the sky lies over it
    c = mix(c, skyBase(ray), 0.16) + skyGlow(ray) * 0.15;
    gl_FragColor = vec4(c, 1.0);
  }`;
function skyCube(env, world) {
  const m = world.main, yaw = Math.atan2(m.thx[0], m.thz[0]) - 0.03, el = 0.43;
  const dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
  // (units: the cube is 2 across, so its distance sets its size in the sky)
  const eye = dir.clone().multiplyScalar(7.2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...NEXT, uEye: { value: eye }, uTurn: { value: new THREE.Matrix3() } },
    vertexShader: 'varying vec3 vP; void main(){ vP = position; vec4 q = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position * 100.0, 1.0); q.z = q.w * 0.9999; gl_Position = q; }',
    fragmentShader: SKY_FRAG, depthWrite: false, side: THREE.BackSide, fog: false,
  });
  const g = new THREE.SphereGeometry(1.78, 24, 12);
  g.translate(eye.x, eye.y, eye.z);
  const o = new THREE.Mesh(g, mat);
  o.renderOrder = -9;
  o.frustumCulled = false;
  env.group.add(o);
  env.skyCube = { o, mat, turn: new THREE.Matrix4(), e: new THREE.Euler() };
}

// ------------------------------------------------------------------ the road: a carpet of squares within squares let into the tarmac
const ROAD_PARS = `
  // how far p is inside a carpet cell's middle square, at three scales: x the inlay, y its lit edge
  vec2 carpet(vec2 p, float fw){
    vec2 o = vec2(0.0); float k = 1.0;
    for (int i = 0; i < 3; i++) {
      vec2 q = abs(fract(p) - 0.5); float e = max(q.x, q.y), w = fw * k * 1.2 + 0.004;
      float inn = 1.0 - smoothstep(0.1667 - w, 0.1667 + w, e);
      o.x = max(o.x, inn * (1.0 - 0.25 * float(i)));
      o.y = max(o.y, (1.0 - smoothstep(0.0, w + 0.008 * k, abs(e - 0.1667))) * (1.0 - 0.3 * float(i)) * (1.0 - smoothstep(0.1, 0.4, fw * k)));
      p *= 3.0; k *= 3.0;
    }
    return o;
  }`;
const ROAD = `
  vec2 cp = vec2(s, x) / 7.0 + vec2(0.0, 0.5);
  vec2 cq = carpet(cp, max(fwidth(cp.x), fwidth(cp.y)));
  float body = 1.0 - smoothstep(hw - 1.75, hw - 1.6, ax);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.030, 0.028, 0.040) * (0.7 + 0.8 * n1.r), cq.x * body * 0.75);
  nRough = mix(nRough, min(nRough, 0.16 + 0.12 * n1.r), cq.x * body);
  nMetal = mix(nMetal, 0.75, cq.x * body * 0.7);
  // a wave of light runs out along the edges now and then, red from the left, blue from the right
  float run = pow(max(0.0, sin(6.2832 * (s / 63.0 - uTime * 0.35))), 8.0);
  nEmis += (side > 0.5 ? vec3(0.03, 0.30, 1.0) : vec3(1.0, 0.06, 0.05)) * cq.y * body * (0.05 + 0.55 * run);`;

export default {
  skyline: farCountry,
  decor: (world, L) => gates(world, L),
  road: { all: ROAD },
  roadPars: ROAD_PARS,
  env: skyCube,
  envUpdate(env, dt, t) {
    const S = env.skyCube;
    if (!S) return;
    S.e.set(0.62 + 0.1 * Math.sin(t * 0.03), t * 0.045, 0.3);
    S.mat.uniforms.uTurn.value.setFromMatrix4(S.turn.makeRotationFromEuler(S.e));
  },
};
