// TOPPLE RUN's scenery in NEXT GEN: everything that stands still. The same things in the same places as CLASSIC's
// (world/dominoes.js dominoDecor, world/domino-art.js), made of what they'd be made of.

import * as THREE from '../../../vendor/three.js';
import { M } from '../../world/shift.js';
import { GLYPH } from '../../world/domino-art.js';
import { laneAt, craneSpot, CRANE_H, GARAGE } from '../../world/dominoes.js';
import { bulk } from '../parts.js';
import { toys, T, PAINT, paintOf } from './kit.js';
import { dominoShade, stillShade } from './domino-shade.js';
import { dominoMesh, TONE } from './domino-live.js';

const TAU = Math.PI * 2;
const V = () => new THREE.Vector3();
const PINK = [0.75, 0.16, 0.26], TEAL = [0.04, 0.42, 0.36], AMBER = [0.85, 0.30, 0.03];
const BULBS = [[1, 0.62, 0.12], [1, 0.22, 0.34], [0.12, 0.85, 0.62], [1, 0.36, 0.06]];
const INK = { D: [[[0, 0], [0, 1], [0.6, 1], [1, 0.7], [1, 0.3], [0.6, 0], [0, 0]]], M: [[[0, 0], [0, 1], [0.5, 0.35], [1, 1], [1, 0]]] };
const LETTERS = 'ABCRSTUNXEHO★';
const worldOf = (k) => (k % 2 ? M.R : M.B);
const plastic = (c, r = 0.16) => [c, r, 0, 0, T.PLASTIC];

export function dominoSet(world, L) {
  const K = toys(world), main = world.main, N = main.N, ds = main.ds, hw = main.halfW, lap = N * ds;
  const rugY = world.floorY + 0.05;
  let seed = 181818;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const idx = (s) => Math.round(s / ds);
  const yawAt = (i) => Math.atan2(main.rightZ(i), -main.rightX(i));
  const clear = (x, z, r) => {
    for (const p of world.paths) for (let i = 0; i < p.N; i += 2) if ((p.px[i] - x) ** 2 + (p.pz[i] - z) ** 2 < (p.halfW + r) ** 2) return false;
    return true;
  };
  const spares = { [M.R]: [], [M.B]: [] }; // whole dominoes that never fall: one instanced lot each
  const spare = (mask, x, y, z, yaw, flat = false) => {
    const m = new THREE.Matrix4().makeRotationY(yaw);
    if (flat) m.multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)).multiply(new THREE.Matrix4().makeTranslation(0, -3.8, 0));
    m.setPosition(V().setFromMatrixPosition(m).add(new THREE.Vector3(x, y, z)));
    const n = spares[mask].length;
    spares[mask].push({ m, pips: [1 + ((n * 7 + 3) % 6), 1 + ((n * 5 + 1) % 6)], colour: (mask === M.R ? TONE.red : TONE.blue)[n % 3] });
  };

  const dark = new Map(); // the shade under what stands on the rug
  const shade = (mask, ...a) => { if (!dark.has(mask)) dark.set(mask, []); dark.get(mask).push(a); };

  // ---------------------------------------------------------------- pieces
  // an alphabet block: painted wood with a raised frame and a thick letter on every side
  const block = (mask, x, y0, z, s, yaw, ch, colour = null) => {
    const G = K.g(mask, x, z), W = paintOf(mask);
    const face = colour || W.paint;
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    G.mat(mask === M.ALL ? [0.55, 0.36, 0.17] : W.deep.map((v, q) => v * 1.6 + W.paint[q] * 0.25), 0.36, 0, 0, T.WOOD, (x * 0.37) % 1);
    G.box(x, y0 + s / 2, z, s, s, s, yaw, s * 0.055);
    const h = s / 2;
    for (const [n, r, top] of [[[0, 1], [1, 0]], [[0, -1], [-1, 0]], [[1, 0], [0, -1]], [[-1, 0], [0, 1]], [null, [1, 0], true]]) {
      const at = (u, v, o = 0) => {
        const a = (u - 0.5) * s, b = (v - 0.5) * s;
        const lx = top ? a : n[0] * (h + o) + r[0] * a, lz = top ? -b : n[1] * (h + o) + r[1] * a, ly = top ? h + o : b;
        return [x + lx * cs + lz * sn, y0 + h + ly, z - lx * sn + lz * cs];
      };
      const run = (pts, k0, k1, w) => { for (let q = 0; q + 1 < pts.length; q++) G.beam(at(k0 + pts[q][0] * (k1 - k0), k0 + pts[q][1] * (k1 - k0)), at(k0 + pts[q + 1][0] * (k1 - k0), k0 + pts[q + 1][1] * (k1 - k0)), w); };
      G.mat(...plastic(face, 0.2));
      run([[0, 0], [1, 0], [1, 1], [0, 1], [0, 0]], 0.09, 0.91, s * 0.035);
      G.mat(...plastic(mask === M.ALL ? PAINT.cherry : PAINT.white, 0.22));
      for (const st of GLYPH[ch] || GLYPH.O) run(st, 0.27, 0.73, s * 0.045);
    }
    if (y0 < rugY + 0.5) shade(mask, x, y0, z, s, s, yaw, s * 0.3);
    bulk(L, mask, x, y0 + h, z, s, s, s, yaw);
  };
  const marble = (x, z, r) => {
    const mask = worldOf(Math.round(rnd() * 8)), G = K.g(mask, x, z);
    G.mat(rnd() < 0.5 ? paintOf(mask).paint : paintOf(mask).pale, 0.03, 0.1, 0, T.MARBLE, rnd());
    shade(mask, x, rugY, z, r * 0.5, r * 0.5, 0, r * 0.9);
    G.sphere(x, rugY + r, z, r, 22);
  };
  const beach = (x, z, r) => {
    const ax = [0.35, 0.85, 0.39];
    for (let q = 0; q < 6; q++) {
      const mask = q % 2 ? M.ALL : worldOf(q / 2), G = K.g(mask, x, z);
      G.mat(...plastic(q % 2 ? PAINT.white : paintOf(mask).paint, 0.2));
      G.lathe([x, rugY + r, z], Array.from({ length: 15 }, (_, i) => [Math.sin((i / 14) * Math.PI) * r, -Math.cos((i / 14) * Math.PI) * r]), { axis: ax, from: (q / 6) * TAU, arc: TAU / 6, n: 7 });
    }
    const G = K.g(M.ALL, x, z);
    G.mat(...plastic(PAINT.yellow));
    for (const f of [-1, 1]) G.lathe([x, rugY + r, z].map((v, q) => v + ax[q] * f * r * 0.985), [[r * 0.16, 0], [r * 0.12, r * 0.03 * f], [0, r * 0.035 * f]], { axis: ax });
    shade(M.ALL, x, rugY, z, r * 0.5, r * 0.5, 0, r * 0.9);
    bulk(L, M.ALL, x, rugY + r, z, r * 1.6, r * 2, r * 1.6, 0);
  };
  const crayon = (mask, x, z, len, r, yaw, colour = null) => {
    const G = K.g(mask, x, z), W = paintOf(mask), c = colour || W.paint;
    shade(mask, x, rugY, z, r * 0.8, len * 0.9, yaw, r * 1.1);
    const d = [Math.sin(yaw), 0, Math.cos(yaw)], p = [x, rugY + r, z];
    G.mat(c, 0.42, 0, 0, T.PLASTIC, 0.3);
    G.lathe(p, [[0, -len / 2], [r * 0.94, -len / 2], [r * 0.94, len * 0.34], [r * 0.6, len * 0.36], [r * 0.2, len / 2], [0, len / 2 + r * 0.1]], { axis: d, n: 18, smooth: false });
    G.mat(c.map((v) => v * 0.55 + 0.02), 0.8, 0, 0, T.CARD, 0.25, r * 0.2);
    G.lathe(p, [[r, -len * 0.42], [r, len * 0.28]], { axis: d, n: 18 });
    G.mat(PAINT.black, 0.7, 0, 0, T.RUBBER);
    for (const s of [-0.38, -0.35, 0.21, 0.24]) G.lathe(p, [[r * 1.015, len * s], [r * 1.015, len * s + r * 0.28]], { axis: d, n: 18 });
  };
  const stacker = (x, z, s) => {
    const G = K.g(M.ALL, x, z);
    G.mat(PAINT.wood, 0.28, 0, 0, T.WOOD, 0.4);
    shade(M.ALL, x, rugY, z, 6 * s, 6 * s, 0, 3.4 * s);
    G.lathe([x, rugY, z], [[5.2 * s, 0], [5.3 * s, 0.4 * s], [4.9 * s, 0.85 * s], [0.5 * s, 0.85 * s], [0.45 * s, 15 * s], [0, 15 * s]], { n: 32 });
    G.mat(...plastic(PAINT.yellow));
    G.sphere(x, rugY + 15.4 * s, z, 1.0 * s, 20);
    for (let k = 0; k < 5; k++) {
      const r = (4.6 - k * 0.7) * s, H = K.g(worldOf(k), x, z);
      H.mat(...plastic(k > 1 ? paintOf(worldOf(k)).pale : paintOf(worldOf(k)).paint));
      const t = 1.2 * s;
      H.lathe([x, rugY + (2.15 + k * 2.45) * s, z], Array.from({ length: 13 }, (_, q) => [r - t + Math.cos((q / 12) * TAU) * t, Math.sin((q / 12) * TAU) * t]), { n: 28 });
    }
  };
  const heap = (x, z, yaw, n) => {
    for (let k = 0; k < n; k++) spare(worldOf(k), x, rugY + 0.5 + k * 0.92, z, yaw + k * 0.55, true);
    spare(worldOf(n), x + Math.cos(yaw) * 8, rugY, z - Math.sin(yaw) * 8, yaw + 0.5);
  };
  // a hardback lying flat: boards, spine, the edges of its pages
  const book = (x, y0, y1, z, w, d, yaw, k) => {
    const G = K.g(M.ALL, x, z), h = y1 - y0, c = [PAINT.wine, PAINT.navy, TEAL, PAINT.yellow, PINK][k % 5].map((v) => v * 0.8 + 0.008);
    const cs = Math.cos(yaw), sn = Math.sin(yaw), at = (a, b) => [x + a * cs + b * sn, z - a * sn + b * cs];
    G.mat(c, 0.55, 0, 0, T.FELT, 0.2 * k);
    if (y0 < rugY + 0.5) shade(M.ALL, x, rugY, z, w, d, yaw, 2.6);
    const t = Math.min(0.28, h * 0.14);
    for (const y of [y0 + t / 2, y1 - t / 2]) G.box(x, y, z, w, t, d, yaw, 0.06);
    const [sx, sz] = at(0, d / 2 - 0.15);
    G.box(sx, (y0 + y1) / 2, sz, w, h, 0.3, yaw, 0.1);
    G.mat(PAINT.brass, 0.25, 1, 0, T.METAL);
    for (const f of [-0.36, -0.3, 0.3, 0.36]) { const [bx, bz] = at(f * w, d / 2 + 0.01); G.box(bx, (y0 + y1) / 2, bz, 0.3, h * 0.96, 0.08, yaw, 0.02); }
    G.mat(PAINT.cream, 0.9, 0, 0, T.CARD, 0.02, 0.4);
    const leaves = Math.max(2, Math.round((h - 2 * t) / 0.34));
    for (let q = 0; q < leaves; q++) { const [px, pz] = at(0, -0.25); G.box(px, y0 + t + ((h - 2 * t) * (q + 0.5)) / leaves, pz, w - 0.7 - (q % 2) * 0.1, ((h - 2 * t) / leaves) * 0.9, d - 0.8, yaw, 0.02); }
    bulk(L, M.ALL, x, (y0 + y1) / 2, z, w, h, d, yaw);
  };

  // ---------------------------------------------------------------- the lanes' own scenery
  for (const path of world.paths) {
    const d = path.def;
    if (!d) continue;
    if (d.rail) for (let s = 4; s < path.length - 4; s += 1.15) {
      // the row TOP EDGE runs along
      const f = laneAt(path, s), h = f.y - rugY - 0.12, k = Math.round(s / 1.15);
      if (h < 0.9) continue;
      const mask = worldOf(k), G = K.g(mask, f.x, f.z), yaw = Math.atan2(f.fx, f.fz);
      G.mat(...plastic((mask === M.R ? TONE.red : TONE.blue)[k % 3], 0.13));
      if (k % 3 === 0) shade(M.ALL, f.x, rugY, f.z, 5, 3.6, yaw, 2, 0.75);
      G.box(f.x, rugY + h / 2, f.z, 5, h, 0.94, yaw, 0.12);
      G.mat(PAINT.cream, 0.25, 0, 0.12, T.PLASTIC);
      for (const sd of [-1, 1]) for (const y of [0.25, 0.5, 0.75]) if (h > 4) G.lathe([f.x - f.fz * sd * 2.48, rugY + h * y, f.z + f.fx * sd * 2.48], [[0.26, 0], [0.2, 0.05], [0, 0.05]], { axis: [-f.fz * sd, 0, f.fx * sd], n: 10 });
    }
    if (d.book) {
      const g = path.bookGap;
      for (let s = 10; s < path.length - 10; s += 13) {
        const f = laneAt(path, s), top = f.y - 0.85;
        if ((f.i > g.i0 - 4 && f.i < g.i1 + 4) || top - rugY < 0.7) continue;
        const n = Math.max(1, Math.round((top - rugY) / 2.4));
        for (let k = 0; k < n; k++) book(f.x, rugY + ((top - rugY) * k) / n, rugY + ((top - rugY) * (k + 1)) / n - 0.03, f.z, path.halfW * 2 + 3 - (k % 2) * 1.5, 11.5, Math.atan2(f.fx, f.fz) + Math.sin(s * 1.7 + k * 2.3) * 0.16, k + Math.round(s / 13));
      }
    }
    if (d.dominoes?.spur) for (const [u, w, h, lat] of [[0.1, 15, 8, 0], [0.145, 13, 6, 1.5], [0.19, 14, 9, -1], [0.12, 9, 4.5, 0.5]]) {
      // the domino boxes over the mouth of the BLUE SPUR: lacquered tins with a lid, and a domino printed on each side
      const f = laneAt(path, u * path.length), y0 = f.y + (u === 0.12 ? 8 : 0);
      const x = f.x - f.fz * lat, z = f.z + f.fx * lat, yaw = Math.atan2(f.fx, f.fz) + lat * 0.07;
      const G = K.g(M.R, x, z), cs = Math.cos(yaw), sn = Math.sin(yaw);
      const at = (a, y, b) => [x + a * cs + b * sn, y0 + y, z - a * sn + b * cs];
      G.mat(PAINT.cherry, 0.2, 0, 0, T.PLASTIC, u);
      G.box(x, y0 + h * 0.36, z, w * 0.97, h * 0.72, 8.7, yaw, 0.3);
      G.mat(PAINT.wine.map((v) => v * 1.6), 0.18, 0, 0, T.PLASTIC, u);
      G.box(x, y0 + h * 0.86, z, w, h * 0.28, 9, yaw, 0.35);
      G.mat(PAINT.brass, 0.22, 1, 0, T.METAL);
      G.box(x, y0 + h * 0.715, z, w * 1.005, 0.2, 9.05, yaw, 0.05);
      for (const s of [-1, 1]) {
        const nrm = [sn * s, 0, cs * s];
        G.mat(PAINT.cream, 0.4, 0, 0.1, T.PLASTIC);
        G.quad(at(-w * 0.3, h * 0.12, s * 4.38), at(w * 0.3, h * 0.12, s * 4.38), at(w * 0.3, h * 0.6, s * 4.38), at(-w * 0.3, h * 0.6, s * 4.38), nrm);
        G.mat(PAINT.cherry, 0.3, 0, 0.35, T.PLASTIC);
        G.box(...at(0, h * 0.36, s * 4.4), 0.2, h * 0.4, 0.08, yaw, 0.01);
        for (const a of [-0.22, -0.08, 0.08, 0.22]) for (const b of [0.25, 0.47]) G.lathe(at(a * w, h * b, s * 4.39), [[h * 0.055, 0], [0, 0.06]], { axis: nrm, n: 32 });
        // its name along the lid, in raised gold; a gold line round the picture
        G.mat(PAINT.brass, 0.2, 1, 0.12, T.METAL);
        const lw = w * 0.085;
        'DOMINO'.split('').forEach((ch, q) => { for (const st of INK[ch] || GLYPH[ch]) for (let e = 0; e + 1 < st.length; e++) { const g = (p) => at((w * (q - 2.5) * 0.14 + (p[0] - 0.5) * lw) * s, h * (0.79 + p[1] * 0.14), s * 4.53); G.beam(g(st[e]), g(st[e + 1]), h * 0.011); } });
        const C = [[-0.3, 0.12], [0.3, 0.12], [0.3, 0.6], [-0.3, 0.6]];
        for (let q = 0; q < 4; q++) { const [a, b] = C[q], [c, e] = C[(q + 1) % 4]; G.beam(at(a * w, h * b, s * 4.38), at(c * w, h * e, s * 4.38), 0.09); }
      }
      G.mat(PAINT.brass, 0.25, 1, 0, T.METAL);
      for (const a of [-1, 1]) for (const b of [-1, 1]) G.box(...at(a * w * 0.475, 0.5, b * 4.25), 0.9, 1.0, 0.9, yaw, 0.12);
      if (u !== 0.12) shade(M.R, x, y0, z, w, 9, yaw, 2.6);
      bulk(L, M.R, x, y0 + h / 2, z, w, h, 9, yaw);
    }
    if (d.dominoes?.crane) {
      const c = craneSpot(world, path);
      craneTower(K, L, c);
      shade(M.ALL, c.x, rugY, c.z, 9, 9, 0.4, 2.6);
    }
  }
  garage(K, L, rugY, shade);
  // spare dominoes left standing in a spiral in the middle of the rug
  let cx = 0, cz = 0;
  for (let i = 0; i < N; i++) { cx += main.px[i] / N; cz += main.pz[i] / N; }
  for (let k = 0; k < 54; k++) {
    const a = k * 0.42, r = 26 + k * 2.1;
    spare(worldOf(k), cx + Math.cos(a) * r, rugY, cz + Math.sin(a) * r, -a);
  }

  // ---------------------------------------------------------------- the rug: a plaited border, and its fringe
  const step = Math.max(1, Math.round(2.4 / ds));
  for (const side of [1, -1]) {
    const mid = hw + 7;
    // (it stops for any other lane that crosses the rug here)
    const open = [];
    for (let i = 0; i <= N; i += step) {
      const p = main.point(i % N, side * mid, 0, V());
      open[i] = world.paths.every((q) => { if (q === main) return true; for (let k = 0; k < q.N; k += 2) if (q.py[k] < rugY + 5 && (q.px[k] - p.x) ** 2 + (q.pz[k] - p.z) ** 2 < (q.halfW + 4.5) ** 2) return false; return true; });
    }
    const strand = (mask, ph, col) => {
      // (a length of plait per map square's worth, so what's behind you isn't drawn)
      const run = Math.round(120 / ds / step) * step;
      for (let i0 = 0; i0 < N; i0 += run) {
        let pts = [];
        const lay = () => {
          if (pts.length > 1) { const G = K.g(mask, pts[0][0], pts[0][2]); G.mat(col, 0.95, 0, 0, T.FELT, ph); G.tube(pts, 0.95, { n: 6 }); }
          pts = [];
        };
        for (let i = i0; i <= Math.min(N, i0 + run); i += step) {
          if (!open[i]) { lay(); continue; }
          const a = (i / N) * Math.round(lap / 11) * TAU + ph;
          const p = main.point(i % N, side * (mid + Math.sin(a) * 2.3), 0, V());
          pts.push([p.x, rugY + 0.62 + Math.cos(a * 2) * 0.36, p.z]);
        }
        lay();
      }
    };
    strand(M.R, 0, [0.55, 0.05, 0.05]);
    strand(M.B, TAU / 3, [0.03, 0.14, 0.55]);
    strand(M.ALL, (2 * TAU) / 3, [0.62, 0.42, 0.14]);
    for (let i = 0, q = 0; i < N; i += Math.max(1, Math.round(1.7 / ds)), q++) {
      if (!open[Math.round(i / step) * step]) continue;
      const a = main.point(i, side * (hw + 10.2), 0, V()), b = main.point(i, side * (hw + 13 + (q % 3) * 0.5), 0, V());
      const G = K.g(worldOf(q), a.x, a.z);
      G.mat(q % 2 ? [0.5, 0.06, 0.05] : [0.04, 0.16, 0.5], 0.95, 0, 0, T.FELT);
      G.beam([a.x, rugY + 0.4, a.z], [b.x, rugY + 0.12, b.z], 0.2, 0.16);
    }
  }

  // ---------------------------------------------------------------- fairy lights on pencils
  const gapI = idx(46), posts = [];
  for (let i = 0; i < N - gapI / 2; i += gapI) {
    const p = main.point(i, hw + 15.5, 0, V());
    if (!clear(p.x, p.z, 4)) { posts.push(null); continue; }
    posts.push(p);
    const mask = worldOf(posts.length), G = K.g(mask, p.x, p.z), W = paintOf(mask), at = [p.x, rugY, p.z];
    shade(mask, p.x, rugY, p.z, 1.2, 1.2, 0, 1.6);
    G.mat(PINK, 0.6, 0, 0, T.RUBBER);
    G.lathe(at, [[1.0, 0], [1.0, 0.9]], { n: 14 });
    G.mat(PAINT.brass, 0.25, 1, 0, T.METAL);
    G.lathe(at, [[1.02, 0.9], [1.1, 1.1], [1.02, 1.3], [1.1, 1.5], [1.02, 1.8]], { n: 14 });
    G.mat(W.paint, 0.18, 0, 0, T.PLASTIC);
    G.lathe(at, [[1.0, 1.8], [1.0, 11.2]], { n: 6, smooth: false });
    G.mat([0.6, 0.38, 0.18], 0.6, 0, 0, T.WOOD);
    G.lathe(at, [[1.0, 11.2], [0.3, 13.2]], { n: 12 });
    G.mat(W.paint, 0.4, 0, 0, T.PLASTIC);
    G.lathe(at, [[0.3, 13.2], [0, 14]], { n: 10 });
  }
  let bulb = 0;
  for (let k = 0; k < posts.length; k++) {
    const a = posts[k], b = posts[(k + 1) % posts.length];
    if (!a || !b) continue;
    const G = K.g(M.ALL, a.x, a.z), air = L.g(M.ALL, a.x, a.z), n = 8;
    const at = (u) => [a.x + (b.x - a.x) * u, rugY + 13.4 - 4.6 * Math.sin(u * Math.PI), a.z + (b.z - a.z) * u];
    G.mat([0.03, 0.05, 0.03], 0.6, 0, 0, T.RUBBER);
    G.tube(Array.from({ length: 17 }, (_, q) => at(q / 16)), 0.1, { n: 5 });
    for (let q = 1; q < n; q++) {
      const p = at(q / n), c = BULBS[bulb++ % 4];
      G.mat([0.03, 0.05, 0.03], 0.5, 0, 0, T.RUBBER);
      G.lathe([p[0], p[1] - 0.62, p[2]], [[0.3, 0], [0.3, 0.55], [0.1, 0.65]], { n: 8 });
      G.mat(c, 0.2, 0, 2.1, T.LAMP);
      G.lathe([p[0], p[1] - 0.6, p[2]], [[0.28, 0], [0.62, -0.5], [0.52, -1.0], [0.2, -1.5], [0, -1.62]], { n: 10 });
      air.halo([p[0], p[1] - 1.3, p[2]], 3.6, c.map((v) => v * 0.34));
      air.pool([p[0], rugY + 0.3, p[2]], [1, 0, 0], [0, 0, 1], 6, c.map((v) => v * 0.10));
    }
  }

  // ---------------------------------------------------------------- gateways of blocks over the road
  const gate = (s, word) => {
    const i = idx(s), yaw = yawAt(i), B = 6.4;
    const out = main.point(i, hw + 6.5, 0, V()), inn = main.point(i, -(hw + 6.5), 0, V());
    if (!clear(out.x, out.z, 3.2) || !clear(inn.x, inn.z, 3.2)) return false;
    let n = 0;
    for (const p of [out, inn]) {
      for (let k = 0; k < 3; k++) block(worldOf(n + k), p.x, rugY + k * B, p.z, B, yaw + (k === 1 ? 0.12 : -0.05), word[(n + k) % word.length]);
      n += 3;
    }
    const mid = main.point(i, 0, 0, V()), rx = main.rightX(i), rz = main.rightZ(i), G = K.g(M.ALL, mid.x, mid.z), y = rugY + 3 * B;
    G.mat(PAINT.wood, 0.24, 0, 0, T.WOOD, 0.3);
    G.box(mid.x, y + 1.1, mid.z, hw * 2 + 13 + B, 2.2, B * 0.9, yaw, 0.22);
    // the roof block: a painted wedge, with an arch cut through it
    const roof = [[-7, 0], [7, 0], [0, 5.5]];
    G.mat(...plastic(AMBER, 0.24));
    G.cutout([mid.x, y + 2.2, mid.z], roof, B * 0.8, yaw, plastic(PAINT.yellow, 0.22));
    // bulbs along both edges of the lintel, lighting the road under it
    const air = L.g(M.ALL, mid.x, mid.z), fx = Math.sin(yaw), fz = Math.cos(yaw);
    G.mat([1, 0.66, 0.26], 0.2, 0, 2.1, T.LAMP);
    for (const f of [-1, 1]) for (let q = -5; q <= 5; q++) {
      const p = [mid.x + (rx * q * hw) / 5 + fx * f * B * 0.47, y + 0.55, mid.z + (rz * q * hw) / 5 + fz * f * B * 0.47];
      G.sphere(...p, 0.42, 10);
      if (q % 2) air.halo(p, 2.6, [0.5, 0.26, 0.09]);
    }
    air.pool([mid.x, main.py[i] + 0.09, mid.z], [rx, 0, rz], [fx, 0, fz], hw, [0.20, 0.11, 0.04], 1.3);
    return true;
  };
  const words = ['TOP', 'PLE', 'RUN', 'SHIFT', 'RED', 'BLUE'];
  for (let k = 0, made = 0; k < 14 && made < 6; k++) for (let nudge = 0; nudge < 60; nudge += 20) if (gate(lap * ((k + 0.42) / 14) + nudge, words[made % 6])) { made++; break; }

  // ---------------------------------------------------------------- toys left out round the outside
  for (let s = 18, k = 0; s < lap - 10; s += 21 + rnd() * 13, k++) {
    const i = idx(s), p = main.point(i, hw + 25 + rnd() * 34, 0, V());
    if (!clear(p.x, p.z, 16)) continue;
    const yaw = yawAt(i) + (rnd() - 0.5) * 1.6, pick = k % 7;
    if (pick === 0 || pick === 4) {
      let w = 8 + rnd() * 5, y = rugY;
      for (let q = 0, n = 1 + Math.floor(rnd() * 3); q < n; q++) {
        const warm = (k + q) % 5 === 0;
        block(warm ? M.ALL : worldOf(k + q), p.x + (rnd() - 0.5) * q * 1.6, y, p.z + (rnd() - 0.5) * q * 1.6, w, yaw + q * 0.45, LETTERS[Math.floor(rnd() * LETTERS.length)], warm ? [PAINT.yellow, PINK, TEAL][(k + q) % 3] : null);
        y += w;
        w *= 0.82;
      }
    } else if (pick === 1) {
      const warm = k % 3 === 0;
      crayon(warm ? M.ALL : worldOf(k), p.x, p.z, 26 + rnd() * 12, 2.3, yaw, warm ? [TEAL, PINK, AMBER][k % 3] : null);
      if (rnd() < 0.6) crayon(worldOf(k + 1), p.x + Math.cos(yaw) * 7, p.z - Math.sin(yaw) * 7, 22 + rnd() * 8, 2.3, yaw + 0.5);
    } else if (pick === 2 || pick === 5) {
      for (let q = 0, n = 3 + Math.floor(rnd() * 3); q < n; q++) { const a = (q / n) * TAU + rnd(); marble(p.x + Math.cos(a) * (6 + rnd() * 5), p.z + Math.sin(a) * (6 + rnd() * 5), 2.4 + rnd() * 2.6); }
    } else if (pick === 3) stacker(p.x, p.z, 1.5 + rnd() * 0.7);
    else heap(p.x, p.z, yaw, 3 + Math.floor(rnd() * 3));
  }
  for (const [u, lat, kind, size, word] of [[0.06, 86, 'ball', 30], [0.2, 96, 'tower', 26, 'TOY'], [0.36, 80, 'ball', 22], [0.47, 100, 'tower', 30, 'BOX'], [0.63, 84, 'crayons'], [0.74, 92, 'tower', 24, 'CUP'], [0.9, 90, 'stacker', 5.2]]) {
    const p = main.point(idx(lap * u), hw + lat, 0, V());
    if (!clear(p.x, p.z, 40)) continue;
    const yaw = Math.atan2(cx - p.x, cz - p.z);
    if (kind === 'ball') beach(p.x, p.z, size);
    else if (kind === 'tower') for (let q = 0, y = rugY; q < 3; q++) {
      const sz = size * (1 - q * 0.14);
      block(q === 1 ? M.ALL : worldOf(q / 2 + (u > 0.4 ? 1 : 0)), p.x, y, p.z, sz, yaw + (q - 1) * 0.3, word[q], q === 1 ? PAINT.yellow : null);
      y += sz;
    }
    else if (kind === 'crayons') {
      crayon(M.R, p.x, p.z, 90, 7, yaw + 1.2);
      crayon(M.B, p.x + 26, p.z + 12, 80, 7, yaw + 1.7);
      crayon(M.ALL, p.x - 18, p.z + 30, 70, 7, yaw + 0.8, TEAL);
    } else stacker(p.x, p.z, size);
  }
  // the spares go in once the batches are made (their shadows come and go with their world)
  const build = L.build;
  L.build = () => {
    const g = build();
    for (const mask of [M.R, M.B]) {
      const o = dominoMesh(world, mask, [5, 7.6, 0.9], spares[mask]);
      spares[mask].forEach((d, k) => o.setMatrixAt(k, d.m));
      g.add(o, dominoShade(world, mask, [5, 7.6, 0.9], o));
    }
    for (const [mask, list] of dark) g.add(stillShade(world, mask, list));
    return g;
  };
}

// The crane: a lattice mast in yellow steel on a ballasted foot, a slewing ring, and a cab with its light on. (The boom is
// domino-live.js NextCrane.)
function craneTower(K, L, c) {
  const G = K.g(M.ALL, c.x, c.z), yaw = 0.4, cs = Math.cos(yaw), sn = Math.sin(yaw), r = 1.55;
  const at = (a, y, b) => [c.x + a * cs + b * sn, c.y + y, c.z - a * sn + b * cs];
  G.mat(PAINT.steel, 0.3, 1, 0, T.METAL);
  G.box(c.x, c.y + 0.6, c.z, 9, 1.2, 9, yaw, 0.25);
  G.mat(PAINT.cherry.map((v) => v * 0.8), 0.3, 0, 0, T.PLASTIC);
  for (const a of [-1, 1]) for (const b of [-1, 1]) G.box(...at(a * 3.1, 2, b * 3.1), 2.2, 1.7, 2.2, yaw, 0.2);
  G.mat(PAINT.yellow, 0.24, 0, 0, T.PLASTIC);
  const C = [[-r, -r], [r, -r], [r, r], [-r, r]], n = 8;
  for (const [a, b] of C) G.beam(at(a, 1, b), at(a, CRANE_H, b), 0.26);
  for (let k = 0; k <= n; k++) for (let q = 0; q < 4; q++) {
    const [a, b] = C[q], [e, f] = C[(q + 1) % 4], y = 1.4 + ((CRANE_H - 1.8) * k) / n, y2 = 1.4 + ((CRANE_H - 1.8) * (k + 1)) / n;
    G.beam(at(a, y, b), at(e, y, f), 0.15);
    if (k < n) G.beam(at(k % 2 ? a : e, y, k % 2 ? b : f), at(k % 2 ? e : a, y2, k % 2 ? f : b), 0.13);
  }
  G.mat(PAINT.steel, 0.2, 1, 0, T.METAL);
  G.lathe(at(0, CRANE_H - 0.4, 0), [[0, 0], [2.7, 0], [2.9, 0.3], [2.7, 0.7], [2.3, 0.8], [2.3, 1.2], [0, 1.2]], { n: 28 });
  G.mat(PAINT.cherry, 0.18, 0, 0, T.PLASTIC);
  G.box(...at(2.9, CRANE_H - 2.6, 0), 2.8, 0.5, 3.4, yaw, 0.12);
  G.box(...at(2.9, CRANE_H + 0.3, 0), 3, 0.4, 3.6, yaw, 0.15);
  G.mat([1, 0.66, 0.28], 0.1, 0, 1.0, T.LAMP);
  G.box(...at(2.9, CRANE_H - 1.1, 0), 2.4, 2.5, 3.0, yaw, 0.1);
  G.mat(PAINT.cherry, 0.18, 0, 0, T.PLASTIC);
  for (const a of [1.6, 4.2]) for (const b of [-1.6, 0, 1.6]) G.beam(at(a, CRANE_H - 2.4, b), at(a, CRANE_H + 0.2, b), 0.12);
  L.g(M.ALL, c.x, c.z).halo(at(2.9, CRANE_H - 1.1, 0), 7, [0.34, 0.2, 0.08]);
  bulk(L, M.ALL, c.x, c.y + CRANE_H / 2, c.z, 4, CRANE_H, 4, yaw);
}

// The toy cars' garage: a deck on blocks with a striped roof over it, a ramp down to the road, a brass bell at its head.
function garage(K, L, rugY, shade) {
  const { top, foot, deckY, slot, cars } = GARAGE;
  const l = Math.hypot(foot[0] - top[0], foot[1] - top[1]), ux = (foot[0] - top[0]) / l, uz = (foot[1] - top[1]) / l;
  const back = slot * (cars - 1) + 7, hw = 3.4, yaw = Math.atan2(ux, uz);
  const G = K.g(M.ALL, top[0], top[1]);
  const at = (a, y, d) => [top[0] - uz * a + ux * d, rugY + y, top[1] + ux * a + uz * d]; // across, up, along (0 the top of the ramp)
  G.mat(PAINT.wood, 0.26, 0, 0, T.WOOD, 0.6);
  const n = Math.round(back / 2.2);
  for (let k = 0; k < n; k++) G.box(...at(0, deckY - 0.18, (-back * (k + 0.5)) / n), hw * 2, 0.32, back / n - 0.06, yaw, 0.06);
  for (const s of [-1, 1]) {
    G.mat(PAINT.yellow, 0.2, 0, 0, T.PLASTIC);
    G.beam(at(s * (hw + 0.15), deckY + 0.05, 0.3), at(s * (hw + 0.15), deckY + 0.05, -back), 0.22, 0.5);
    G.mat(PAINT.cherry, 0.2, 0, 0, T.PLASTIC);
    G.beam(at(s * (hw + 0.15), deckY + 0.05, 0), at(s * (hw + 0.15), 0.2, l), 0.22, 0.45);
  }
  G.mat([0.78, 0.17, 0.10], 0.3, 0, 0, T.PLASTIC);
  G.quad(at(-hw, deckY - 0.04, 0), at(hw, deckY - 0.04, 0), at(hw, 0.02, l), at(-hw, 0.02, l));
  G.mat(PAINT.white, 0.4, 0, 0, T.PLASTIC);
  for (let k = 1; k < l / 1.6; k++) { const t = (k * 1.6) / l; G.beam(at(-hw, deckY * (1 - t), l * t), at(hw, deckY * (1 - t), l * t), 0.07, 0.05); }
  for (let d = 2.5, k = 0; d <= back; d += 11, k++) {
    G.mat([TEAL, PAINT.yellow, PINK][k % 3], 0.24, 0, 0, T.PLASTIC);
    const b = at(0, 0, -d);
    shade(M.ALL, b[0], rugY, b[2], 6.6, 9, yaw, 3);
    G.box(...at(0, (deckY - 0.35) / 2, -d), 5.4, deckY - 0.35, 5, yaw, 0.3);
  }
  // the roof: four posts a bay, striped board over the queue, a row of bulbs under its lip
  const air = L.g(M.ALL, top[0], top[1]), H = deckY + 6.2;
  for (let d = 1.5; d <= back - 1; d += 10.3) for (const s of [-1, 1]) {
    G.mat(PAINT.chrome, 0.15, 1, 0, T.METAL);
    G.tube([at(s * (hw + 0.8), 0, -d), at(s * (hw + 0.8), H, -d)], 0.22, { n: 10 });
  }
  const strips = Math.round(back / 2.8);
  for (let k = 0; k < strips; k++) for (const s of [-1, 1]) {
    G.mat(k % 2 ? PAINT.white : PAINT.cherry, 0.3, 0, 0, T.PLASTIC);
    const d0 = (-back * k) / strips, d1 = (-back * (k + 1)) / strips;
    G.quad(at(0, H + 1.7, d0), at(0, H + 1.7, d1), at(s * (hw + 1.5), H, d1), at(s * (hw + 1.5), H, d0));
    G.quad(at(s * (hw + 1.5), H, d0), at(s * (hw + 1.5), H, d1), at(s * (hw + 1.5), H - 0.9, d1), at(s * (hw + 1.5), H - 0.9, d0));
    G.mat([1, 0.66, 0.26], 0.2, 0, 2.0, T.LAMP);
    G.sphere(...at(s * (hw + 1.5), H - 1.15, (d0 + d1) / 2), 0.26, 8);
    if (k % 3 === 0) air.halo(at(s * (hw + 1.5), H - 1.15, (d0 + d1) / 2), 2.4, [0.4, 0.22, 0.08]);
  }
  const b = -(hw + 1.6);
  G.mat(PAINT.yellow, 0.2, 0, 0, T.PLASTIC);
  G.tube([at(b, 0, 1), at(b, deckY + 5.4, 1), at(b + 1.4, deckY + 6.4, 1)], 0.2, { n: 10 });
  G.mat(PAINT.brass, 0.12, 1, 0, T.METAL);
  G.lathe(at(b + 1.4, deckY + 4.9, 1), [[1.05, 0], [0.86, 0.16], [0.66, 0.9], [0.4, 1.3], [0, 1.42]], { n: 22 });
  G.sphere(...at(b + 1.4, deckY + 4.85, 1), 0.26, 10);
}
