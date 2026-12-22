// SHIFT TUNNELS in NEXT GEN (what each entry does: next/courses.js). The full pipe is parts.js nextPipe.

import { M } from '../../world/shift.js';
import { KIND } from '../shade.js';
import { LOOK, arr, norm, sub } from '../geo.js';
import { V, UP, dark, mix3, tube, hash } from '../parts.js';

// Two linings that take turns. RED is a foundry bore, plated and closed in, furnace ports in its walls; BLUE is a glass
// gallery, open to the night between steel hoops. With both worlds open each keeps one side of the road and they meet at a
// spine overhead; through a lens its own lining closes over the other side too.
const STEP = 5;
function tunnelAt(world, i) {
  const m = world.main;
  return Math.sin((i / m.N) * Math.PI * 2 * 3) > -0.3 && !(m.warpK?.[i] > 0 || m.warpK?.[m.wrap(i + 2)] > 0);
}

function tunnels(world, L) {
  const main = world.main, hw = main.halfW, c = hw * 0.35;
  const at = (i, lat, y) => arr(main.wpoint(main.wrap(i), lat, y, V()));
  const R = hw + 4.5, Q = hw + 3.5;
  // the two sections, from beside the deck up to the spine: [across, up]
  const RED = [[hw + 0.9, -0.7], [R, c], [R / 2, c + R * 0.866], [0.8, c + R * 0.866]];
  const BLUE = [[Q * 0.866, -0.7], [Q * 0.866, c + Q / 2], [0.8, c + Q - 0.8 * 0.577]];
  const open = (i, s) => {
    for (const p2 of world.paths) {
      if (p2 === main) continue;
      for (const k of [0, 2, 5]) {
        const q = at(i + k, s * (hw + 3), 2);
        for (let j = 0; j < p2.N; j += 2) if ((p2.px[j] - q[0]) ** 2 + (p2.pz[j] - q[2]) ** 2 < (p2.halfW + 2.2) ** 2 && Math.abs(p2.py[j] - q[1]) < 9) return true;
      }
    }
    return false;
  };
  for (let i = 0; i + STEP < main.N; i += STEP) {
    if (!tunnelAt(world, i)) continue;
    const first = i < STEP || !tunnelAt(world, i - STEP), last = i + STEP * 2 >= main.N || !tunnelAt(world, i + STEP);
    if (!tunnelAt(world, i + STEP)) continue;
    const bay = i / STEP;
    const [x, , z] = at(i, 0, 0);
    // the spine, in every world: what the linings hang from
    const S = L.roof(M.ALL, x, z);
    const y = c + R * 0.866 + 0.4;
    S.mat([0.10, 0.10, 0.115], 0.34, 0.85, 0, KIND.PANEL, 0.3);
    S.beam(at(i, 0, y), at(i + STEP, 0, y), 0.95, 0.7);
    for (const s of [-1, 1]) {
      S.mat(s < 0 ? LOOK.red.light : LOOK.blue.light, 0.4, 0, 2.8);
      S.beam(at(i, s * 0.55, y - 0.74), at(i + STEP, s * 0.55, y - 0.74), 0.09, 0.05);
    }
    for (const s of [-1, 1]) {
      const gap = open(i, s);
      foundryBay(L.roof(s < 0 ? M.R : M.RO, x, z), at, i, s, RED, bay, gap, first, last, hw);
      glassBay(L.roof(s < 0 ? M.BO : M.B, x, z), at, i, s, BLUE, bay, gap, first, last, hw);
    }
  }
  bores(world, L);
}

function foundryBay(G, at, i, s, [P0, P1, P2, P3], bay, gap, first, last, hw) {
  const K = LOOK.red;
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const p = (k, q, out = 0) => at(i + k, s * (q[0] + out), q[1]);
  const plate = (a, b, k0 = 0, k1 = STEP, out = 0) => G.quad(p(k0, a, out), p(k1, a, out), p(k1, b, out), p(k0, b, out));
  const skin = dark(K.skin, 1.9);
  // the ribs: heavy castings, one each end of a bay
  const rib = (k, r, t) => {
    G.mat(dark(K.trim, 0.75), 0.34, 1, 0, KIND.PANEL, 0.2);
    if (!gap) {
      G.beam(p(k, P0), p(k, P1), r, t);
      G.beam(p(k, P1), p(k, P2), r, t);
    }
    G.beam(p(k, P2), p(k, P3), r, t);
    if (gap) return;
    G.mat(K.trim, 0.26, 1);
    G.box(...p(k, [P1[0] - 0.15, P1[1]]), 1.5, 1.5, 1.5, 0, 0.3);
    G.mat(K.hot, 0.4, 0, 2.2);
    const a = lerp(P1, P2, 0.10), b = lerp(P1, P2, 0.94);
    G.beam(p(k, [a[0] - t - 0.03, a[1] - 0.05]), p(k, [b[0] - t * 0.86 - 0.03, b[1] - t * 0.5 - 0.05]), 0.09, 0.03);
  };
  rib(0, 0.42, 0.55);
  if (last) rib(STEP, 0.42, 0.55);
  // the roof, and a flood in every other bay
  G.mat(skin, 0.4, 0.75, 0, KIND.PANEL, hash(bay));
  plate(P2, P3);
  if (bay % 2 === 0) {
    const q = [P2[0] * 0.62, P2[1] - 0.35];
    G.mat([1, 0.46, 0.15], 0.4, 0, 3.4);
    G.beam(p(1.6 | 0, q), p(4, q), 0.5, 0.12);
    const m = p(2, q), f = at(i + 2, s * hw * 0.42, 0.05);
    G.halo(m, 3.2, [0.75, 0.27, 0.07]);
    G.shaft(m, f, 4.4, [0.12, 0.045, 0.014]);
    G.pool(at(i + 2, s * hw * 0.42, 0.06), norm(sub(at(i + 2, 1, 0), at(i + 2, 0, 0))), norm(sub(at(i + 3, 0, 0), at(i + 2, 0, 0))), 4.6, [0.17, 0.06, 0.018], 1.5);
  }
  if (first || last) mouth(G, p, first ? 0 : STEP, first ? -1 : 1, [P0, P1, P2, P3], gap, K, s);
  if (gap) return;
  // the foot, and the pipes that run along it
  G.mat(skin, 0.42, 0.75, 0, KIND.PANEL, hash(bay, 1));
  plate(P0, P1);
  G.mat([0.30, 0.10, 0.045], 0.3, 0.95);
  tube(G, p(0, [P1[0] - 1.0, 2.0]), p(STEP, [P1[0] - 1.0, 2.0]), 0.34);
  G.mat([0.20, 0.20, 0.22], 0.32, 0.95);
  tube(G, p(0, [P1[0] - 0.75, 1.15]), p(STEP, [P1[0] - 0.75, 1.15]), 0.22);
  G.mat(K.trim, 0.3, 1);
  for (const k of [1, 4]) G.box(...p(k, [P1[0] - 0.95, 1.6]), 0.9, 1.7, 0.3, 0, 0.05);
  // the light that runs beside you
  G.mat(K.light, 0.4, 0, 3.1);
  G.beam(p(0, [P1[0] - 0.42, P1[1] + 0.85]), p(STEP, [P1[0] - 0.42, P1[1] + 0.85]), 0.05, 0.13);
  // the wall over it, in three courses; the middle one is what the bay is for
  const a = lerp(P1, P2, 0.30), b = lerp(P1, P2, 0.72);
  G.mat(skin, 0.38, 0.75, 0, KIND.PANEL, hash(bay, 2));
  plate(P1, a);
  plate(b, P2);
  const kind = hash(bay, s) < 0.24 ? 'open' : hash(bay, s) < 0.62 ? 'port' : 'plate';
  const back = 0.9;
  G.mat(dark(skin, 0.6), 0.5, 0.7, 0, KIND.PANEL, 0.7);
  // (the reveal round the recess)
  if (kind !== 'plate') {
    G.quad(p(0, a), p(STEP, a), p(STEP, a, back), p(0, a, back));
    G.quad(p(0, b), p(STEP, b), p(STEP, b, back), p(0, b, back));
  }
  if (kind === 'plate') {
    plate(a, b);
    G.mat(dark(skin, 1.4), 0.3, 0.85, 0, KIND.PANEL, hash(bay, 3));
    const u = lerp(a, b, 0.16), w = lerp(a, b, 0.84);
    G.quad(p(1, u, -0.22), p(4, u, -0.22), p(4, w, -0.22), p(1, w, -0.22));
    G.mat(K.trim, 0.28, 1);
    for (const [q0, q1, k0, k1] of [[u, u, 1, 4], [w, w, 1, 4], [u, w, 1, 1], [u, w, 4, 4]]) G.beam(p(k0, q0, -0.2), p(k1, q1, -0.2), 0.13);
  } else if (kind === 'port') {
    // a furnace behind louvres
    G.mat([1, 0.24, 0.04], 0.5, 0, 1.25, KIND.LED);
    plate(a, b, 0, STEP, back);
    G.mat(dark(K.trim, 0.55), 0.35, 1);
    for (let q = 0; q <= 5; q++) { const e = lerp(a, b, q / 5); G.beam(p(0, e, 0.1), p(STEP, e, 0.1), 0.34, 0.07); }
    const m = lerp(a, b, 0.5);
    G.halo(p(2, [m[0] - 0.8, m[1]]), 5.4, [0.34, 0.085, 0.016]);
  } else {
    // open to the sky, barred
    G.mat(dark(K.trim, 0.8), 0.3, 1);
    for (const k of [1, 2, 3, 4]) G.beam(p(k, a, 0.1), p(k, b, 0.1), 0.09, 0.2);
  }
}

function glassBay(G, at, i, s, [P0, P1, P2], bay, gap, first, last, hw) {
  const K = LOOK.blue;
  const lerp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const p = (k, q, out = 0) => at(i + k, s * (q[0] + out), q[1]);
  const steel = dark(K.trim, 0.85);
  // the hoops stand between the red ribs, so with both worlds open they alternate down the tunnel
  const hoop = (k) => {
    G.mat(steel, 0.18, 1);
    if (!gap) G.beam(p(k, P0), p(k, P1), 0.2, 0.42);
    G.beam(p(k, P1), p(k, P2), 0.2, 0.42);
    G.mat(K.hot, 0.35, 0, 2.3);
    if (!gap) G.beam(p(k, [P0[0] - 0.44, 1.4]), p(k, [P1[0] - 0.44, P1[1] - 0.3]), 0.05, 0.03);
    G.beam(p(k, [P1[0] - 0.5, P1[1] - 0.3]), p(k, [P2[0], P2[1] - 0.46]), 0.05, 0.03);
  };
  hoop(2);
  // the ridge glazing: rafters and purlins, a frosted light here and there
  G.mat(steel, 0.2, 1);
  for (const t of [0.0, 0.34, 0.68]) G.beam(p(0, lerp(P1, P2, t)), p(STEP, lerp(P1, P2, t)), 0.09, 0.14);
  G.beam(p(0, P1), p(0, P2), 0.07, 0.12);
  for (let q = 0; q < 3; q++) if (hash(bay, q + 5 + s) < 0.30) {
    G.mat([0.02, 0.17, 0.62], 0.1, 0, 0, KIND.ICE, hash(bay, q));
    const a = lerp(P1, P2, q * 0.34 + 0.03), b = lerp(P1, P2, Math.min(0.99, q * 0.34 + 0.31));
    G.quad(p(0, a, 0.05), p(2, a, 0.05), p(2, b, 0.05), p(0, b, 0.05));
  }
  if (bay % 2 === 1) {
    const q = [P1[0] * 0.52, P1[1] + 1.2];
    G.mat([0.45, 0.82, 1], 0.4, 0, 3);
    G.beam(p(1, q), p(4, q), 0.10, 0.10);
    G.mat(steel, 0.2, 1);
    for (const k of [1, 4]) G.beam(p(k, q), p(k, [q[0], q[1] + 3.0]), 0.03);
    const m = p(2, q), f = at(i + 2, s * hw * 0.5, 0.05);
    G.halo(m, 2.8, [0.16, 0.42, 0.72]);
    G.shaft(m, f, 4.2, [0.022, 0.062, 0.115]);
    G.pool(at(i + 2, s * hw * 0.5, 0.06), norm(sub(at(i + 2, 1, 0), at(i + 2, 0, 0))), norm(sub(at(i + 3, 0, 0), at(i + 2, 0, 0))), 4.4, [0.03, 0.095, 0.18], 1.6);
  }
  if (first || last) mouth(G, p, first ? 0 : STEP, first ? -1 : 1, [P0, P1, P2], gap, K, s);
  if (gap) return;
  // lit glass to shoulder height, clear glazing over it
  G.mat([0.015, 0.16, 0.60], 0.1, 0, 0, KIND.ICE, hash(bay, 9));
  for (const [k0, k1] of [[0, 2], [2, STEP]]) G.quad(p(k0, [P0[0], 0.9]), p(k1, [P0[0], 0.9]), p(k1, [P0[0], 3.3]), p(k0, [P0[0], 3.3]));
  G.mat(dark(K.skin, 1.7), 0.3, 0.9, 0, KIND.PANEL, 0.4);
  G.quad(p(0, P0), p(STEP, P0), p(STEP, [P0[0], 0.9]), p(0, [P0[0], 0.9]));
  G.mat(steel, 0.18, 1);
  for (const y of [0.9, 3.45, 6.8]) G.beam(p(0, [P0[0], y]), p(STEP, [P0[0], y]), 0.12, 0.12);
  for (const k of [0, 1, 3, 4]) G.beam(p(k, [P0[0], 0.9]), p(k, P1), 0.05, 0.1);
  G.mat(K.light, 0.4, 0, 3.1);
  G.beam(p(0, [P0[0] - 0.16, 3.45]), p(STEP, [P0[0] - 0.16, 3.45]), 0.05, 0.07);
  for (let q = 0; q < 6; q++) if (hash(bay, q + 11 + s) < 0.2) {
    G.mat([0.02, 0.17, 0.62], 0.1, 0, 0, KIND.ICE, hash(bay, q));
    const k = [0, 1, 3][q % 3], y0 = q < 3 ? 3.6 : 6.95, y1 = q < 3 ? 6.65 : P1[1] - 0.1;
    G.quad(p(k, [P0[0], y0]), p(k + 1, [P0[0], y0]), p(k + 1, [P0[0], y1]), p(k, [P0[0], y1]));
  }
}

// The surround at a tunnel's mouth: the section again, grown outward, a lit line round its inner lip.
function mouth(G, p, k, dir, sec, gap, K, s) {
  const c = [0, 3.5];
  const grow = (q, m) => [q[0] + (q[0] > 1 ? (m * (q[0] - c[0])) / 14 : 0), q[1] + (q[1] > 1 ? (m * Math.max(0, q[1] - c[1])) / 13 : 0)];
  const e = k + dir * 0.7;
  const kk = Math.round(e * 1) === k ? k : k + dir;
  for (let q = gap ? sec.length - 2 : 0; q < sec.length - 1; q++) {
    const a = sec[q], b = sec[q + 1], A = grow(a, 2.4), B = grow(b, 2.4);
    G.mat(dark(K.skin, 2.4), 0.28, 0.85, 0, KIND.PANEL, 0.1 + q * 0.2);
    G.quad(p(kk, a), p(kk, b), p(kk, B), p(kk, A));
    G.quad(p(kk, A), p(kk, B), p(k, B), p(k, A));
    G.quad(p(kk, a), p(kk, b), p(k, b), p(k, a));
    G.mat(K.trim, 0.22, 1);
    G.beam(p(kk, A), p(kk, B), 0.2, 0.2);
    G.mat(K.hot, 0.4, 0, 2.8);
    G.beam(p(kk, grow(a, 0.35)), p(kk, grow(b, 0.35)), 0.16, 0.09);
  }
  const q = grow(sec[sec.length - 2], 1.2);
  G.halo(p(kk, q), 5, dark(K.light, 0.5));
  void s;
}

// The secret bores: the hatch that seals one (it's an obstacle, the same as in CLASSIC), and the twisting plated tube.
function bores(world, L) {
  const main = world.main;
  const K = LOOK.red;
  for (const b of world.paths) {
    if (!b.def?.hatch) continue;
    let j = 0;
    const fr = {};
    for (; j < b.N; j++) {
      if (!main.frame(b.px[j], b.pz[j], -1, fr)) break;
      if (Math.abs(fr.lat) > main.halfW + 3) break;
    }
    world.addObstacle({ type: 'wall', door: true, path: b.id, at: b.frac(Math.min(b.N - 1, j)), mask: M.B, r: b.halfW + 1.8, cy: b.halfW * 0.45 });
    let prev = null;
    for (let k = j + 3, n = 0; k < b.N - 6; k += 3, n++) {
      const c = b.point(k, 0, b.halfW * 0.35, V());
      const u = V(b.rightX(k), 0, b.rightZ(k));
      const r = b.halfW + 2.5, rot = n * 0.09;
      const P = Array.from({ length: 7 }, (_, q) => { const a = rot + (q / 6) * Math.PI * 2; return arr(c.clone().addScaledVector(u, Math.cos(a) * r).addScaledVector(UP, Math.sin(a) * r)); });
      const G = L.roof(M.RO, c.x, c.z);
      for (let q = 0; q < 6; q++) {
        G.mat(K.trim, 0.3, 1);
        G.beam(P[q], P[q + 1], 0.3, 0.34);
        if (n % 2 === 0) {
          G.mat(K.light, 0.4, 0, 2.2);
          const C = arr(c);
          G.beam(mix3(P[q], C, 0.06), mix3(P[q + 1], C, 0.06), 0.06, 0.03);
        }
        if (!prev) continue;
        G.mat(K.trim, 0.3, 1);
        G.beam(prev[q], P[q], 0.12);
        if ((n + q) % 4 === 0) continue; // (a slot left open)
        G.mat(dark(K.skin, 2), 0.36, 0.8, 0, KIND.PANEL, hash(n, q));
        G.quad(prev[q], P[q], P[q + 1], prev[q + 1]);
      }
      prev = P;
    }
  }
}

export default { decor: tunnels, lamps: (world, i) => !tunnelAt(world, i), flyover: [4, 8] };
