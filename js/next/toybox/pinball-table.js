// FLIPPER ALLEY's machine in NEXT GEN: everything on the table that stands still. The layout is CLASSIC's (world/pinball-art.js,
// world/pinball-scenery.js): the same pieces in the same places and worlds, made of what a real machine is made of. Nothing
// here collides.

import * as THREE from '../../../vendor/three.js';
import { M } from '../../world/shift.js';
import { TABLE, SC, V3, tableY } from '../../world/pinball.js';
import { roomFn } from '../../world/pinball-scenery.js';
import { arr, norm, sub } from '../geo.js';
import { bulk } from '../parts.js';
import { toys, paintOf, T, PAINT } from './kit.js';

const TAU = Math.PI * 2;
const CHROME = [PAINT.chrome, 0.10, 1, 0, T.METAL];
const BLACK = [[0.016, 0.015, 0.02], 0.12, 0, 0, T.PLASTIC];
export const AMBER = [1, 0.46, 0.10];
const RUBBER = [[0.62, 0.60, 0.56], 0.75, 0, 0, T.RUBBER];
const X = [1, 0, 0], Z = [0, 0, 1];
export const starOut = (r, k = 0.42, n = 5) => Array.from({ length: n * 2 }, (_, i) => { const a = (i / (n * 2)) * TAU, q = i % 2 ? r * k : r; return [Math.sin(a) * q, Math.cos(a) * q]; });

// A flat plate over an outline of world points [x, z] at height y, `d` thick.
export function plate(G, out, y, d, top, side = top) {
  const tri = THREE.ShapeUtils.triangulateShape(out.map(([x, z]) => new THREE.Vector2(x, z)), []);
  G.mat(...top);
  for (const f of tri) {
    G.tri(...f.map((i) => [out[i][0], y, out[i][1]]), [0, 1, 0], f.map((i) => out[i]));
    G.tri(...f.map((i) => [out[i][0], y - d, out[i][1]]), [0, -1, 0], f.map((i) => out[i]));
  }
  G.mat(...side);
  let area = 0;
  out.forEach((a, i) => { const b = out[(i + 1) % out.length]; area += a[0] * b[1] - b[0] * a[1]; });
  const s = Math.sign(area) || 1;
  out.forEach((a, i) => {
    const b = out[(i + 1) % out.length];
    G.quad([a[0], y - d, a[1]], [b[0], y - d, b[1]], [b[0], y, b[1]], [a[0], y, a[1]], norm([(b[1] - a[1]) * s, 0, (a[0] - b[0]) * s]));
  });
}
const circle = (x, z, r, n = 20) => Array.from({ length: n }, (_, k) => [x + Math.cos((k / n) * TAU) * r, z + Math.sin((k / n) * TAU) * r]);
const starAt = (x, z, r, a = 0, k = 0.42, n = 5) => starOut(r, k, n).map(([p, q]) => [x + p * Math.cos(a) + q * Math.sin(a), z - p * Math.sin(a) + q * Math.cos(a)]);

// A rubber ring round a post.
const ringOn = (G, p, r, t, n = 12) => G.lathe(p, Array.from({ length: 7 }, (_, k) => [r + Math.cos((k / 6) * TAU) * t, Math.sin((k / 6) * TAU) * t]), { n });

export function pinballTable(world, L) {
  const K = world.pinball, main = world.main, Q = toys(world);
  const { x0, x1, z0, z1 } = TABLE;
  const P = (x, z, h = 0) => arr(V3(x, z, h));
  const g = (mask, p) => Q.g(mask, p[0], p[2]);
  const room = roomFn(world);
  const lights = (world.pinballLights = { bulbs: [], inserts: [] }); // pinball-parts.js makes these: they chase
  const bulb = (p, r = 0.8, col = AMBER, mask = M.ALL) => lights.bulbs.push({ p, r, col, mask });
  const at = (path, i, lat, h) => arr(path.point(i, lat, h, new THREE.Vector3()));
  const wire = (G, pts, r, mat = CHROME, n = 7, closed = false) => { G.mat(...mat); G.tube(pts, r, { n, closed }); };

  // ---- lamp inserts let into the playfield: round ones wherever there's room, arrowheads beside the lanes
  let row = 0;
  for (let z = z0 + 30; z < z1 - 10; z += 27, row++) {
    let col = 0;
    for (let x = x0 + 24 + (row % 2) * 16; x < x1 - 16; x += 32, col++) {
      if (Math.hypot(x - 20, z - 468) < 80) continue;
      const p = P(x, z, -0.66), d = room(p[0], p[2]);
      if (d < 5.5) continue;
      lights.inserts.push({ p, r: Math.min(5.2, d - 3.4), mask: (row + col) % 2 ? M.R : M.B, ph: ((row * 0.31 + col * 0.17) % 1 + 1) % 1 });
    }
  }
  for (let i = 8; i < main.N; i += 14) for (const s of [-1, 1]) {
    const lat = s * (main.halfW + 4.5), c = at(main, i + 1, lat, -0.6);
    if (room(c[0], c[2]) < 1.4) continue;
    lights.inserts.push({ p: c, r: 1.9, mask: s < 0 ? M.R : M.B, ph: (i / 84) % 1, yaw: Math.atan2(main.thx[i], main.thz[i]) });
  }

  // ---- a pop bumper: skirt, moulded body, a wide lit cap with a printed star
  const bumper = (p, r, mask) => {
    const G = g(M.ALL, p), H = g(mask, p), W = paintOf(mask), h = r * 0.95, [x, y, z] = p;
    G.mat(...CHROME);
    G.lathe([x, y, z], [[r * 1.24, 0], [r * 1.2, 0.35], [r * 0.95, 0.5]], { n: 28 });
    G.mat([0.42, 0.37, 0.29], 0.3, 0, 0, T.PLASTIC);
    G.lathe([x, y, z], [[r * 1.02, 0.3], [r * 0.9, r * 0.16], [r * 0.66, r * 0.3], [r * 0.58, r * 0.55], [r * 0.62, h]], { n: 28 });
    bulk(L, M.ALL, x, y + h * 0.6, z, r * 1.7, h * 1.3, r * 1.7, 0);
    H.mat(W.paint, 0.05, 0, 0.22, T.CANDY, 0.3);
    H.lathe([x, y + h, z], [[r * 0.6, -0.04], [r * 0.96, 0.02], [r * 1.03, r * 0.07], [r * 1.0, r * 0.15], [r * 0.86, r * 0.22], [r * 0.34, r * 0.27], [0, r * 0.28]], { n: 32 });
    H.mat(W.hot, 0.2, 0, 1.5, T.LAMP);
    ringOn(H, [x, y + h - 0.12, z], r * 0.93, r * 0.035, 32);
    plate(H, starAt(x, z, r * 0.62, r), y + h + r * 0.29, r * 0.12, [[0.8, 0.74, 0.6], 0.12, 0, 0.25, T.PLASTIC]);
    G.mat(...CHROME);
    G.lathe([x, y + h, z], [[r * 0.12, r * 0.26], [r * 0.12, r * 0.33], [0, r * 0.36]], { n: 12 });
    L.g(mask, x, z).pool([x, tableY(z) - 0.5, z], X, Z, r * 2.5, W.light.map((c) => c * 0.34));
  };
  // ---- a flasher: an amber dome on a chrome collar
  const flasher = (p, r, mask) => {
    const G = g(M.ALL, p), H = g(mask, p), W = paintOf(mask), h = r * 1.5, [x, y, z] = p;
    G.mat(...BLACK);
    G.lathe([x, y, z], [[r * 0.5, 0], [r * 0.42, h * 0.3], [r * 0.34, h]], { n: 16 });
    H.mat(W.paint, 0.12, 0, 0.05, T.PLASTIC);
    H.lathe([x, y + h, z], [[r * 0.4, 0], [r * 1.02, r * 0.1], [r * 1.05, r * 0.24], [r * 0.9, r * 0.3]], { n: 24 });
    G.mat(...CHROME);
    G.lathe([x, y + h, z], [[r * 0.98, r * 0.28], [r * 0.98, r * 0.38], [r * 0.86, r * 0.4]], { n: 24 });
    G.mat(AMBER, 0.05, 0, 0.5, T.CANDY, 0.7);
    G.lathe([x, y + h + r * 0.36, z], Array.from({ length: 8 }, (_, k) => { const a = (k / 7) * (Math.PI / 2); return [Math.cos(a) * r * 0.86, Math.sin(a) * r * 0.95]; }), { n: 24 });
    L.g(M.ALL, x, z).halo([x, y + h + r * 0.8, z], r * 2.4, [0.34, 0.14, 0.03]);
  };
  const spots = [];
  for (let x = x0 + 14; x < x1 - 10; x += 9) for (let z = z0 + 14; z < z1 - 10; z += 9) {
    if (Math.hypot(x - 20, z - 468) < 70) continue;
    const c = P(x, z, -0.7), d = room(c[0], c[2]);
    if (d >= 6) spots.push({ c, d });
  }
  spots.sort((a, b) => b.d - a.d);
  const placed = [];
  for (const s of spots) {
    const r = Math.min(11, s.d - 2.2) * 0.8;
    if (placed.some((q) => Math.hypot(q.c[0] - s.c[0], q.c[2] - s.c[2]) < (q.r + r) * 1.3 + 7)) continue;
    placed.push({ c: s.c, r });
    if (placed.length > 44) break;
  }
  placed.forEach(({ c, r }, k) => {
    const mask = (Math.round(c[0] / 30) + Math.round(c[2] / 30)) % 2 ? M.R : M.B;
    if (k % 3 === 2 || r < 4.2) flasher(c, Math.min(r, 6.5), mask);
    else bumper(c, r, mask);
  });
  // (inserts give way to what stands on them)
  lights.inserts = lights.inserts.filter((n) => !placed.some((q) => Math.hypot(q.c[0] - n.p[0], q.c[2] - n.p[2]) < q.r * 1.25 + n.r + 0.4));

  // ---- the slingshots: a rubber band round three posts, a lit plastic over it
  for (const [sx, mask] of [[-1, M.R], [1, M.B]]) {
    let best = null;
    for (let x = 30; x <= 150; x += 6) for (let z = 140; z <= 300; z += 6) {
      const p = P(sx * x, z), d = room(p[0], p[2]);
      if (!best || d > best.d) best = { x: sx * x, z, d };
    }
    if (!best || best.d < 12) continue;
    const r = Math.min(26, best.d - 4) / SC;
    const pts = [[best.x - sx * r * 0.55, best.z - r * 0.8], [best.x + sx * r * 0.5, best.z - r * 0.55], [best.x - sx * r * 0.45, best.z + r]].map(([x, z]) => P(x, z, -0.7));
    const G = g(M.ALL, pts[0]), W = paintOf(mask);
    for (const p of pts) post(G, p, 3.4);
    G.mat(...RUBBER);
    for (let k = 0; k < 3; k++) G.tube([pts[k], pts[(k + 1) % 3]].map((p) => [p[0], p[1] + 2, p[2]]), 0.34, { n: 8 });
    const y = Math.max(...pts.map((p) => p[1])) + 4.2;
    const H = g(mask, pts[0]);
    plate(H, pts.map((p) => [p[0], p[2]]), y, 0.35, [W.paint, 0.05, 0, 0.3, T.CANDY]);
    const m = [0, 2].map((q) => (pts[0][q] + pts[1][q] + pts[2][q]) / 3);
    plate(H, starAt(m[0], m[1], r * 0.28), y + 0.12, 0.1, [W.hot, 0.2, 0, 0.7, T.PLASTIC]);
  }

  // A moulded post, chrome screw on top.
  function post(G, p, h, col = [0.55, 0.5, 0.42]) {
    G.mat(col, 0.14, 0, 0, T.PLASTIC);
    G.lathe(p, [[0.95, 0], [0.95, 0.3], [0.55, 0.55], [0.46, h * 0.5], [0.62, h * 0.86], [0.8, h * 0.93], [0.8, h]], { n: 12 });
    G.mat(...CHROME);
    G.lathe([p[0], p[1] + h, p[2]], [[0.5, 0], [0.5, 0.22], [0.3, 0.4], [0, 0.42]], { n: 10 });
  }

  // ---- along the lanes
  const hw = main.halfW, step = Math.max(1, Math.round(12 / main.ds));
  const clearAt = (i, lat, need = 1.2) => { const p = main.point(i, lat, 0, new THREE.Vector3()); return room(p.x, p.z) >= need; };
  const last = [null, null];
  for (let i = step, n = 1; i < main.N - step; i += step, n++) {
    for (const s of [-1, 1]) {
      const k = s < 0 ? 0 : 1, lat = s * (hw + 2.4);
      if (!clearAt(i, lat)) { last[k] = null; continue; }
      const mask = (n + k) % 2 ? M.R : M.B, p = at(main, i, lat, -0.7);
      const G = g(M.ALL, p), H = g(mask, p), W = paintOf(mask);
      post(G, p, 5.2);
      H.mat(W.paint, 0.55, 0, 0.12, T.RUBBER);
      for (const y of [1.7, 2.6]) ringOn(H, [p[0], p[1] + y, p[2]], 0.75, 0.36);
      if (n % 2) bulb([p[0], p[1] + 6.2, p[2]], 0.62);
      const q = last[k];
      if (q && q.n === n - 1) {
        const m = [0, 1, 2].map((e) => (q.p[e] + p[e]) / 2);
        G.mat(...RUBBER);
        G.tube([[q.p[0], q.p[1] + 2.15, q.p[2]], [m[0], m[1] + 1.9, m[2]], [p[0], p[1] + 2.15, p[2]]], 0.17, { n: 6 });
      }
      last[k] = { p, n };
    }

    // a wire gate over the lane, a lit plate hung in it
    if (n % 6 === 0 && clearAt(i, hw + 3.4) && clearAt(i, -(hw + 3.4))) {
      const mask = (n / 6) % 2 ? M.R : M.B, W = paintOf(mask);
      const E = [-1, 1].map((s) => at(main, i, s * (hw + 3.4), -0.7));
      const y = Math.max(E[0][1], E[1][1]) + 10.5;
      const G = g(M.ALL, E[0]), H = g(mask, E[0]);
      for (const e of E) {
        G.mat(...BLACK);
        G.lathe(e, [[1.7, 0], [1.7, 0.5], [1.2, 0.9]], { n: 16 });
        H.mat(W.paint, 0.12, 0, 0.1, T.PLASTIC);
        H.lathe([e[0], e[1] + 2.4, e[2]], [[0.7, 0], [1.05, 0.2], [1.05, 1.6], [0.7, 1.8]], { n: 14 });
      }
      // one bent wire, up, over and down, and a second under it
      const u = norm(sub(E[1], E[0]));
      const bend = (e, d) => [[e[0], e[1], e[2]], [e[0], y - 1.6, e[2]], [e[0] + u[0] * d * 0.45, y - 0.45, e[2] + u[2] * d * 0.45], [e[0] + u[0] * d * 1.6, y, e[2] + u[2] * d * 1.6]];
      wire(G, [...bend(E[0], 1), ...bend(E[1], -1).reverse()], 0.36, CHROME, 9);
      const lerp = (t, dy) => [E[0][0] + (E[1][0] - E[0][0]) * t, y + dy, E[0][2] + (E[1][2] - E[0][2]) * t];
      wire(G, [lerp(0.28, -0.75), lerp(0.72, -0.75)], 0.16);
      for (const t of [0.32, 0.5, 0.68]) wire(G, [lerp(t, 0), lerp(t, -1.2)], 0.12);
      const c = lerp(0.5, -2.8), yaw = Math.atan2(main.thx[i], main.thz[i]), wd = Math.hypot(E[1][0] - E[0][0], E[1][2] - E[0][2]) * 0.4;
      G.mat(...CHROME);
      G.box(c[0], c[1], c[2], wd + 0.5, 3.9, 0.28, yaw, 0.1);
      H.mat(W.paint, 0.06, 0, 0.42, T.CANDY);
      H.box(c[0], c[1], c[2], wd, 3.4, 0.5, yaw, 0.12);
      H.mat(W.hot, 0.2, 0, 0.9, T.PLASTIC);
      for (const o of [-1, 0, 1]) {
        const cx = c[0] + u[0] * o * wd * 0.3, cz = c[2] + u[2] * o * wd * 0.3;
        H.cutout([cx, c[1], cz], starOut(o ? 0.8 : 1.35), 0.62, yaw);
      }
      for (const e of E) bulb([e[0], y + 0.4, e[2]], 0.9);
    }

    // a raised plastic one side, a bank of standup targets the other
    if (n % 6 === 3) {
      const side = ((n - 3) / 6) % 2 ? 1 : -1, pm = ((n - 3) / 6) % 4 < 2 ? M.R : M.B, W = paintOf(pm);
      const ln = Math.max(2, Math.round(16 / main.ds));
      if (clearAt(i, side * (hw + 6), 3) && clearAt(i + ln, side * (hw + 6), 3) && clearAt(i + (ln >> 1), side * (hw + 9), 1)) {
        const C = [[i, 1.6], [i + ln, 1.6], [i + ln, 10.5], [i + (ln >> 1), 13], [i, 8]].map(([ii, lat]) => at(main, ii, side * (hw + lat), -0.7));
        const y = Math.max(C[0][1], C[1][1]) + 8.1;
        const G = g(M.ALL, C[0]), H = g(pm, C[0]);
        const m = [0, 2].map((q) => C.reduce((a, p) => a + p[q], 0) / 5);
        const shrink = (k) => C.map((p) => [m[0] + (p[0] - m[0]) * k, m[1] + (p[2] - m[1]) * k]);
        plate(H, shrink(1), y, 0.4, [W.paint, 0.05, 0, 0.26, T.CANDY], [W.hot, 0.1, 0, 0.8, T.CANDY]);
        plate(H, shrink(0.78), y + 0.06, 0.05, [W.deep, 0.1, 0, 0.1, T.CARD, 0.35, 0.7]);
        plate(H, starAt(m[0], m[1], 3.6, i), y + 0.16, 0.12, [[0.8, 0.62, 0.3], 0.12, 0, 0.35, T.PLASTIC]);
        C.forEach((p, k) => { if (k !== 3) post(G, [m[0] + (p[0] - m[0]) * 0.9, p[1], m[1] + (p[2] - m[1]) * 0.9], y - p[1] - 0.35); });
        L.g(pm, C[0][0], C[0][2]).pool([m[0], tableY(m[1]) - 0.5, m[1]], X, Z, 10, W.light.map((c) => c * 0.26));
      }
      const o = -side, tm = pm === M.R ? M.B : M.R, gap = Math.max(1, Math.round(4.2 / main.ds));
      if (clearAt(i, o * (hw + 6.5), 2.5) && clearAt(i + gap * 4, o * (hw + 6.5), 2.5)) for (let k = 0; k < 4; k++) {
        const i0 = i + k * gap, a = at(main, i0, o * (hw + 5.4), -0.7), b1 = at(main, i0 + gap, o * (hw + 5.4), -0.7);
        const b = [0, 1, 2].map((q) => a[q] + (b1[q] - a[q]) * 0.8), hh = 4.9 + (k % 2) * 1.2;
        const c = [(a[0] + b[0]) / 2, Math.max(a[1], b[1]) + hh / 2 + 0.4, (a[2] + b[2]) / 2];
        const wd = Math.hypot(b[0] - a[0], b[2] - a[2]), yaw = Math.atan2(-(b[2] - a[2]), b[0] - a[0]);
        const mk = k % 2 ? tm : M.ALL, V = paintOf(mk), H = g(mk, c), G = g(M.ALL, c);
        const fc = [Math.sin(yaw), 0, Math.cos(yaw)], toRoad = at(main, i0, 0, 0), sg = fc[0] * (toRoad[0] - c[0]) + fc[2] * (toRoad[2] - c[2]) > 0 ? 1 : -1;
        H.mat(mk === M.ALL ? PAINT.yellow : V.paint, 0.1, 0, 0.08, T.PLASTIC);
        H.box(c[0], c[1], c[2], wd, hh, 0.7, yaw, 0.18);
        // a bullseye proud of its face
        [[1.45, [0.75, 0.72, 0.66], 0.1], [1.0, mk === M.ALL ? PAINT.dark : V.deep, 0.05], [0.5, mk === M.ALL ? AMBER : V.hot, 1.1]].forEach(([r, col, li], q) => {
          H.mat(col, 0.12, 0, li, T.PLASTIC);
          const d = 0.36 + q * 0.07;
          H.lathe([c[0] + fc[0] * sg * d, c[1], c[2] + fc[2] * sg * d], [[r, -0.05], [r, 0.06], [0, 0.06]], { axis: [fc[0] * sg, 0, fc[2] * sg], n: 20 });
        });
        wire(G, [[c[0], c[1] + 1, c[2]], [c[0] - fc[0] * sg * 1.6, c[1] - 0.4, c[2] - fc[2] * sg * 1.6], [c[0] - fc[0] * sg * 1.8, tableY(c[2]) - 0.7, c[2] - fc[2] * sg * 1.8]], 0.2);
      }
    }
  }

  // ---- a steel guide wire on every lane's coping
  for (const path of world.paths) {
    if (path === K.wire || path === K.trough) continue;
    for (const s of [-1, 1]) {
      let run = [];
      const flush = () => { if (run.length > 1) wire(g(run.mask, run[0]), run, 0.17, CHROME, 6); run = []; };
      const end = path.closed ? path.N : path.N - 1;
      for (let i = 0; i <= end; i++) {
        const k = path.closed ? i % path.N : i;
        const on = (s < 0 ? path.railL[k] : path.railR[k]) && path.mask[k] && !path.hide?.[k];
        if (!on) { flush(); continue; }
        run.mask ??= path.mask[k];
        run.push(at(path, k, s * (path.halfW + 0.42), 1.34));
        if (run.length > 60) { const e = run[run.length - 1], m = run.mask; flush(); run.mask = m; run.push(e); }
      }
      flush();
    }
  }

  cabinet(world, { Q, L, P, g, bulb, wire });
  roads(world, { L, P, g, at, wire, post, bulb });
  backbox(world, { L, P, g, bulb });
}

// ------------------------------------------------------------------ the cabinet: lacquered boards with side art, steel rails, legs
function cabinet(world, { L, P, g, bulb, wire }) {
  const { x0, x1, z0, z1 } = TABLE;
  const WALL = 26;
  // one board from table point a to b, lo to hi; `out` which way is outside
  const board = (ax, az, bx, bz, k, lo, hi, thick = 5) => {
    const a = P(ax, az, 0), b = P(bx, bz, 0), G = g(M.ALL, a);
    const d = norm([b[0] - a[0], 0, b[2] - a[2]]);
    const mid = [0, tableY(330 * SC), 330 * SC];
    let n = [d[2], 0, -d[0]]; // inward
    if (n[0] * (mid[0] - a[0]) + n[2] * (mid[2] - a[2]) < 0) n = [-n[0], 0, -n[2]];
    const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
    const at = (u, y, o) => [a[0] + (b[0] - a[0]) * u - n[0] * o, a[1] + (b[1] - a[1]) * u + y, a[2] + (b[2] - a[2]) * u - n[2] * o];
    const u0 = ax * 1.3 + az, uv = (y0, y1) => [[u0, y0], [u0 + len, y0], [u0 + len, y1], [u0, y1]];
    // the inner face: black lacquer; the kickboard along its foot is wood
    G.mat([0.030, 0.012, 0.030], 0.13, 0, 0, T.PLASTIC);
    G.quad(at(0, lo, 0), at(1, lo, 0), at(1, hi, 0), at(0, hi, 0), n, uv(lo, hi));
    G.mat(PAINT.wood, 0.16, 0, 0, T.WOOD, 0.3);
    G.quad(at(0, -0.8, -0.5), at(1, -0.8, -0.5), at(1, lo - 0.6, -0.5), at(0, lo - 0.6, -0.5), n, uv(-0.8, lo));
    G.mat(PAINT.brass, 0.18, 1, 0, T.METAL);
    G.quad(at(0, lo - 0.6, -0.7), at(1, lo - 0.6, -0.7), at(1, lo + 0.2, -0.7), at(0, lo + 0.2, -0.7), n);
    G.quad(at(0, lo + 0.2, -0.7), at(1, lo + 0.2, -0.7), at(1, lo + 0.2, 0), at(0, lo + 0.2, 0), [0, 1, 0]);
    // outside: painted wood
    G.mat(PAINT.wine, 0.2, 0, 0, T.WOOD, 0.7);
    G.quad(at(0, -24, thick), at(1, -24, thick), at(1, hi, thick), at(0, hi, thick), n.map((x) => -x), uv(-24, hi));
    // the steel rail capping it
    G.mat(...CHROME);
    const cap = [[-1.1, -1.4], [-1.1, 0.5], [-0.5, 1.1], [thick + 0.5, 1.1], [thick + 1.1, 0.5], [thick + 1.1, -1.4]];
    for (let q = 0; q < cap.length - 1; q++) {
      const [o0, y0] = cap[q], [o1, y1] = cap[q + 1];
      const e = [o1 - o0, y1 - y0], nn = norm([n[0] * e[1] , -(-e[0]), n[2] * e[1]]);
      G.quad(at(0, hi + y0, o0), at(1, hi + y0, o0), at(1, hi + y1, o1), at(0, hi + y1, o1), q === 2 ? [0, 1, 0] : [nn[0], Math.abs(nn[1]), nn[2]]);
    }
    if (hi < 20) return;
    // side art: a bolt in one world's ink, pennants in the other's, proud of the lacquer
    const mask = k % 2 ? M.R : M.B, other = mask === M.R ? M.B : M.R;
    const shape = (m, pts, mat, o) => {
      const H = g(m, a);
      H.mat(...mat);
      const p = pts.map(([u, w]) => at(u, lo + (hi - lo) * w, o));
      if (p.length === 3) H.tri(...p, n);
      else H.quad(...p, n);
    };
    const W = paintOf(mask), O = paintOf(other);
    const Zg = [[0.06, 0.12], [0.36, 0.60], [0.50, 0.30], [0.94, 0.74]];
    for (let q = 0; q < 3; q++) {
      const [p, r] = [Zg[q], Zg[q + 1]];
      shape(mask, [[p[0], p[1] - 0.03], [r[0], r[1] - 0.03], [r[0], r[1] + 0.21], [p[0], p[1] + 0.21]], [W.hot, 0.2, 0, 0.55, T.PLASTIC], -0.10);
      shape(mask, [[p[0], p[1]], [r[0], r[1]], [r[0], r[1] + 0.16], [p[0], p[1] + 0.16]], [W.paint, 0.12, 0, 0.22, T.CANDY], -0.18);
    }
    for (let q = 0; q < 4; q++) shape(other, [[(q + 0.1) / 4, 0.95], [(q + 0.9) / 4, 0.95], [(q + 0.5) / 4, 0.78]], [O.paint, 0.12, 0, 0.3, T.CANDY], -0.14);
    for (const u of [0.25, 0.75]) bulb(at(u, hi + 1.9, 0.2), 1.0);
    const G2 = L.g(M.ALL, a[0], a[2]);
    G2.pool(at(0.5, hi * 0.72, -0.6), d, [0, 1, 0], 13, [0.20, 0.085, 0.02], 0.7);
  };
  let k = 0;
  for (let z = z0; z < 540; z += 40, k++) {
    const zb = Math.min(540, z + 40);
    board(x0, z, x0, zb, k, 7, WALL);
    board(x1, z, x1, zb, k + 1, 7, WALL);
  }
  let prev = null;
  for (let q = 0; q <= 24; q++) {
    const a = (q / 24) * Math.PI, p = [Math.cos(a) * x1, 540 + Math.sin(a) * (z1 - 540)];
    if (prev) board(prev[0], prev[1], p[0], p[1], q, 10, WALL + 3, 3);
    prev = p;
  }
  for (let x = x0; x < x1; x += 58) board(x, z0, Math.min(x1, x + 58), z0, 0, 7, 13);
  for (let x = x0 + 29; x < x1; x += 58) bulb(P(x, z0 - 2, 15), 1.0);
  // the box under the table, and its chrome legs
  const G = g(M.ALL, P(0, 0));
  G.mat(PAINT.dark, 0.4, 0, 0, T.WOOD, 0.2);
  G.quad(P(x0, z0, -24), P(x1, z0, -24), P(x1, z1, -24), P(x0, z1, -24), [0, -1, 0]);
  G.quad(P(x0, z1, -24), P(x1, z1, -24), P(x1, z1, -1), P(x0, z1, -1), [0, 0, 1]);
  for (const [ax, az] of [[x0, z0], [x1, z0], [x1, z1], [x0, z1]]) {
    const p = P(ax * 0.96, az < 100 ? az + 14 : az - 14, -24), h = p[1] - world.floorY, H = g(M.ALL, p);
    H.mat(...CHROME);
    H.prism(p[0], p[2], [[5, -5], [5, 5], [-5, 5], [-5, -5]], world.floorY + 4, p[1] + 6, { s0: 0.72, s1: 1.1 });
    H.lathe([p[0], world.floorY, p[2]], [[6, 0], [6.4, 1.2], [3, 2.6], [1.4, 3], [1.4, 5]], { n: 20 });
    bulk(L, M.ALL, p[0], (p[1] + world.floorY) / 2, p[2], 9, h, 9, 0);
  }
  // the shooter lane's steel wall
  const S = [];
  for (let z = 150; z <= 470; z += 20) S.push(z);
  for (let q = 0; q < S.length - 1; q++) {
    const a = P(168, S[q], -0.7), b = P(168, S[q + 1], -0.7), H = g(M.ALL, a);
    H.mat(...CHROME);
    H.beam([a[0], a[1] + 2.2, a[2]], [b[0], b[1] + 2.2, b[2]], 0.35, 2.2);
    H.tube([[a[0], a[1] + 4.5, a[2]], [b[0], b[1] + 4.5, b[2]]], 0.5, { n: 8 });
  }
  // the apron's two cards: printed board in a steel holder
  const room = roomFn(world);
  for (const [sx, mask] of [[-1, M.R], [1, M.B]]) {
    let best = null;
    for (let x = 40; x <= 205; x += 8) for (let z = z0 + 10; z <= 60; z += 6) {
      const c = P(sx * x, z), d = room(c[0], c[2]);
      if (!best || d > best.d) best = { x: sx * x, z, d };
    }
    if (!best || best.d < 7) continue;
    const w = Math.min(16, best.d * 1.3), hh = Math.min(11, best.d * 0.9), c = P(best.x, best.z - 2, -0.7);
    const H = g(mask, c), W = paintOf(mask), F = [0, 3 / hh, 1]; // (faces up the table, leaning back)
    const f = (u, v, o = 0) => [c[0] + (u - 0.5) * w, c[1] + v * hh, c[2] - v * 3 + o];
    const rect = (u0, v0, u1, v1, o, mat) => { H.mat(...mat); H.quad(f(u0, v0, o), f(u1, v0, o), f(u1, v1, o), f(u0, v1, o), norm(F)); };
    rect(0, 0, 1, 1, 0, [W.paint, 0.4, 0, 0.1, T.CARD, 0.2, 0.6]);
    rect(0.05, 0.05, 0.95, 0.95, 0.06, [[0.62, 0.56, 0.44], 0.5, 0, 0.05, T.CARD, 0.05, 0.5]);
    rect(0.1, 0.76, 0.9, 0.9, 0.12, [W.paint, 0.3, 0, 0.3, T.PLASTIC]);
    for (let q = 0; q < 5; q++) rect(0.1, 0.62 - q * 0.12, q % 2 ? 0.7 : 0.9, 0.66 - q * 0.12, 0.12, [W.deep, 0.5, 0, 0, T.PLASTIC]);
    const G2 = g(M.ALL, c);
    wire(G2, [f(0, 0), f(1, 0), f(1, 1), f(0, 1)], 0.25, CHROME, 6, true);
    for (const u of [0.02, 0.98]) wire(G2, [f(u, 0.95), [f(u, 0)[0], c[1], c[2] - 7]], 0.2);
  }
}

// ------------------------------------------------------------------ the special lanes' own furniture
function roads(world, { L, P, g, at, wire, post, bulb }) {
  const K = world.pinball, main = world.main;
  // ---- the drain: a steel lip round the hole, and the dark walls going down
  const D = K.drain, lane = K.lane;
  const rim = [];
  for (let i = D.i0 + 1; i <= D.i1 - 1; i++) rim.push(at(lane, i, -12, -0.4));
  for (let i = D.i1 - 1; i > D.i0; i--) rim.push(at(lane, i, 12, -0.4));
  const mid = [0, 2].map((e) => rim.reduce((a, p) => a + p[e], 0) / rim.length);
  rim.forEach((p, k) => {
    const q = rim[(k + 1) % rim.length], G = g(M.ALL, p);
    p[1] = tableY(p[2]) - 0.4;
    q[1] = tableY(q[2]) - 0.4;
    G.mat([0.05, 0.016, 0.02], 0.35, 0, 0, T.WOOD, 0.4);
    G.quad([p[0], p[1] - 13, p[2]], [q[0], q[1] - 13, q[2]], [q[0], q[1], q[2]], p);
    G.mat([1, 0.10, 0.04], 0.2, 0, 1.5, T.LAMP);
    const lit = (e) => { const d = Math.hypot(e[0] - mid[0], e[2] - mid[1]); return [e[0] + ((mid[0] - e[0]) / d) * 0.5, e[1] - 1.6, e[2] + ((mid[1] - e[2]) / d) * 0.5]; };
    G.tube([lit(p), lit(q)], 0.16, { n: 6 });
  });
  wire(g(M.ALL, rim[0]), rim, 0.42, CHROME, 8, true);

  // ---- the centre ramp: tinted plastic sides on a chrome top wire, hoops over it, posts under it
  const ramp = K.ramp;
  for (const s of [-1, 1]) {
    const top = [];
    for (let i = 0; i < ramp.N; i++) {
      if (ramp.py[i] - tableY(ramp.pz[i]) < 1.2) { if (top.length) break; continue; }
      top.push(at(ramp, i, s * (ramp.halfW + 0.5), 3.4));
      if (i === ramp.N - 1) break;
    }
    if (top.length > 1) {
      wire(g(M.ALL, top[0]), top, 0.24);
      wire(g(M.ALL, top[0]), top.map((p) => [p[0], p[1] - 1.1, p[2]]), 0.14);
    }
  }
  for (let i = 0; i < ramp.N - 1; i++) {
    const lift = ramp.py[i] - tableY(ramp.pz[i]);
    if (lift < 1.2) continue;
    const c = at(ramp, i, 0, 0), G = g(M.ALL, c);
    if (i % 3 === 0) for (const s of [-1, 1]) wire(G, [at(ramp, i, s * (ramp.halfW + 0.5), 1), at(ramp, i, s * (ramp.halfW + 0.5), 3.4)], 0.11, CHROME, 5);
    if (i % 12 === 6) {
      const R = ramp.halfW + 1.4, rx = ramp.rightX(i), rz = ramp.rightZ(i);
      const arc = Array.from({ length: 19 }, (_, k) => { const a = (k / 18) * Math.PI; return [c[0] + rx * Math.cos(a) * R, c[1] + 0.8 + Math.sin(a) * R * 0.95, c[2] + rz * Math.cos(a) * R]; });
      wire(G, arc, 0.3, CHROME, 8);
      G.mat([1, 0.16, 0.5], 0.2, 0, 1.5, T.LAMP);
      G.tube(arc.slice(2, 17).map((p) => [p[0], p[1] - 0.42, p[2]]), 0.1, { n: 5 });
      for (const s of [-1, 1]) { const q = at(ramp, i, s * (ramp.halfW + 0.2), -0.9), y = tableY(q[2]) - 0.7; if (q[1] - y > 1) post(G, [q[0], y, q[2]], q[1] - y); }
    }
  }
  for (const s of [-1, 1]) {
    // its mouth: a flared steel catch
    const G = g(M.ALL, at(ramp, 0, 0, 0));
    G.mat(...CHROME);
    G.tri(at(ramp, 0, s * ramp.halfW, 0), at(ramp, 0, s * (ramp.halfW + 7), 4.5), at(ramp, 8, s * ramp.halfW, 3.4));
    wire(G, [at(ramp, 0, s * ramp.halfW, 0), at(ramp, 0, s * (ramp.halfW + 7), 4.5), at(ramp, 8, s * ramp.halfW, 3.4)], 0.22);
  }

  // ---- the wire ramp: a habitrail
  const W = K.wire;
  const lines = [[-2.9, 1.6], [2.9, 1.6], [-2.2, -0.7], [2.2, -0.7]];
  const runs = lines.map(() => []);
  const done = () => runs.forEach((r) => { if (r.length > 1) wire(g(M.ALL, r[0]), r, 0.2, CHROME, 7); r.length = 0; });
  for (let i = 0; i < W.N; i++) {
    const lift = W.py[i] - tableY(W.pz[i]);
    if (lift < 2) { done(); continue; }
    lines.forEach(([lat, y], k) => runs[k].push(at(W, i, lat, y)));
    if (runs[0].length > 50) { const e = runs.map((r) => r[r.length - 1]); done(); e.forEach((p, k) => runs[k].push(p)); }
    const c = at(W, i, 0, 0.4), G = g(M.ALL, c), rx = W.rightX(i), rz = W.rightZ(i);
    if (i % 6 === 0) wire(G, Array.from({ length: 15 }, (_, k) => { const a = -Math.PI * 1.16 + (k / 14) * Math.PI * 1.32; return [c[0] + rx * Math.cos(a) * 3.1, c[1] + Math.sin(a) * 3.1 + 0.2, c[2] + rz * Math.cos(a) * 3.1]; }), 0.2, CHROME, 6);
    if (i % 30 === 15) {
      const y = tableY(c[2]) - 0.7;
      wire(G, [[c[0], c[1] - 3, c[2]], [c[0], y, c[2]]], 0.36, CHROME, 10);
      G.lathe([c[0], y, c[2]], [[1.6, 0], [1.5, 0.4], [0.5, 0.8]], { n: 14 });
    }
  }
  done();

  // ---- the upper deck: red plastic over the secret lane, gone in BLUE
  const sec = K.secret, fr = {}, w = sec.halfW + 1.5, R = paintOf(M.R);
  let first = -1;
  for (let i = 0; i < sec.N - 1; i += 2) {
    const off = !main.frame(sec.px[i], sec.pz[i], -1, fr, sec.py[i]) || Math.abs(fr.lat) > main.halfW + sec.halfW + 1.5;
    if (!off) continue;
    if (first < 0) first = i;
    const q = Math.min(sec.N - 1, i + 2);
    const a = at(sec, i, -w, 5), b = at(sec, q, -w, 5), c = at(sec, q, w, 5), d = at(sec, i, w, 5), H = g(M.R, a);
    H.mat(R.paint, 0.06, 0, 0.12, T.CANDY, 0.4);
    H.quad(a, b, c, d, [0, 1, 0]);
    H.mat(R.deep, 0.2, 0, 0.1, T.PLASTIC);
    H.quad(at(sec, i, -w, -0.6), at(sec, q, -w, -0.6), b, a);
    H.quad(at(sec, i, w, -0.6), at(sec, q, w, -0.6), c, d);
    // printed chevrons on it, and lit edges
    H.mat(R.hot, 0.2, 0, i % 8 === 0 ? 0.6 : 0.2, T.PLASTIC);
    if (i % 4 === 0) for (const s of [-1, 1]) H.quad(at(sec, i, s * w * 0.8, 5.06), at(sec, i + 1, s * w * 0.8, 5.06), at(sec, q, 0, 5.06), at(sec, i + 1, 0, 5.06), [0, 1, 0]);
    H.mat(R.light, 0.2, 0, 1.6, T.LAMP);
    H.tube([a, b], 0.16, { n: 5 });
    H.tube([d, c], 0.16, { n: 5 });
  }
  if (first >= 0) {
    const a = at(sec, first, -w, -0.6), b = at(sec, first, w, -0.6), H = g(M.R, a);
    const c = [(a[0] + b[0]) / 2, a[1] + 2.8, (a[2] + b[2]) / 2], yaw = Math.atan2(sec.thx[first], sec.thz[first]);
    H.mat(R.paint, 0.08, 0, 0.18, T.CANDY);
    H.box(c[0], c[1], c[2], w * 2, 5.6, 0.7, yaw, 0.2);
    H.mat([0.8, 0.62, 0.3], 0.15, 0, 0.5, T.PLASTIC);
    H.cutout(c, starOut(2.2), 1.1, yaw);
  }
}

// ------------------------------------------------------------------ the backbox
function backbox(world, { L, P, g, bulb }) {
  const bw = 330 * SC, b = P(0, TABLE.z1 + 26, 10), cy = b[1] + 62, G = g(M.ALL, b);
  const [x, , z] = b, H = 132, W = bw + 8;
  G.mat(PAINT.wine, 0.18, 0, 0, T.WOOD, 0.6);
  G.box(x, cy, z + 9, W + 14, H + 14, 28, 0, 3);
  G.mat(...BLACK);
  G.box(x, b[1] - 10, z + 6, bw * 0.55, 26, 22, 0, 2);
  bulk(L, M.ALL, x, cy, z, W + 14, H + 14, 30, 0);
  // a chrome frame round the glass
  G.mat(...CHROME);
  for (const s of [-1, 1]) {
    G.box(x + s * (W / 2 + 1.5), cy, z - 7, 5, H + 6, 5, 0, 1.2);
    G.box(x, cy + s * (H / 2 + 8.5) - s * 9, z - 7, W + 8, 5, 5, 0, 1.2);
  }
  L.g(M.ALL, x, z).halo([x, cy, z - 40], 150, [0.12, 0.05, 0.03]);
  // rays of lit plastic round it, red and blue in turn
  const rx = W / 2 + 9, ry = H / 2 + 9;
  for (let q = 0; q < 28; q++) {
    const e = (a, k) => { const c = Math.cos(a), s = Math.sin(a), t = 1 / Math.max(Math.abs(c) / rx, Math.abs(s) / ry); return [c * t * k, s * t * k]; };
    const am = ((q + 0.5) / 28) * TAU;
    if (Math.sin(am) < -0.55) continue;
    const mask = q % 2 ? M.R : M.B, V = paintOf(mask), J = g(mask, b), len = q % 4 < 2 ? 1.5 : 1.3;
    const tri = [e(((q + 0.18) / 28) * TAU, 1.02), e(((q + 0.82) / 28) * TAU, 1.02), e(am, len)];
    J.mat(V.paint, 0.08, 0, 0.3, T.CANDY, 0.2);
    J.cutout([x, cy, z + 4], tri, 3, 0, [V.hot, 0.2, 0, 1.0, T.LAMP]);
  }
  for (let q = 0; q < 44; q++) {
    const per = (q / 44) * 4, s = Math.floor(per), f = per - s, ax = W / 2 + 1.5, ay = H / 2 - 0.5;
    const px = s === 0 ? -ax + f * 2 * ax : s === 1 ? ax : s === 2 ? ax - f * 2 * ax : -ax;
    const py = s === 0 ? ay : s === 1 ? ay - f * 2 * ay : s === 2 ? -ay : -ay + f * 2 * ay;
    bulb([x + px, cy + py, z - 10.4], 1.7);
  }
  for (let k = 0; k < 18; k++) {
    const mask = k % 2 ? M.R : M.B;
    bulb([x + (k - 8.5) * (bw / 18), cy + H / 2 + 9.5, z - 4], 2.6, paintOf(mask).light, mask);
  }
}
