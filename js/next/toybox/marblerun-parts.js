// DROP TOWER in NEXT GEN: the pieces that move, and the tubes. Each is put in place by T.set (world/marblerun.js), the clock
// the physics runs on, exactly where CLASSIC's drawing of it goes.

import * as THREE from '../../../vendor/three.js';
import { M } from '../../world/shift.js';
import { clamp } from '../../core/util.js';
import { patchNext, NEXT } from '../shade.js';
import { ToyGeo, T, PAINT, paintOf } from './kit.js';
import { V, TAU, arr, toy, post, hoopRing, abc } from './marblerun-set.js';

const A = M.ALL;
const UP = V(0, 1, 0);
const HOT = [1, 0.36, 0.05];

// ------------------------------------------------------------------ the lift
export function lift(world, K, main, S, floor) {
  const { i0, i1 } = S.lift, hw = main.halfW + 1.9;
  const at = (i, lat, h) => arr(main.point(i, lat, h, V()));
  for (let i = i0; i < i1; i += 2) {
    const G = K.g(A, main.px[i], main.pz[i]);
    for (const s of [-1, 1]) {
      G.mat(PAINT.yellow, 0.2, 0, 0, T.PLASTIC);
      G.beam(at(i, s * hw, 2.7), at(i + 2, s * hw, 2.7), 0.32, 0.38);
      G.beam(at(i, s * hw, -0.9), at(i + 2, s * hw, -0.9), 0.32, 0.45);
      G.mat(PAINT.steel, 0.25, 1, 0, T.METAL);
      G.beam(at(i, s * hw, (i - i0) % 4 ? 2.5 : -0.7), at(i + 2, s * hw, (i - i0) % 4 ? -0.7 : 2.5), 0.13);
      if ((i - i0) % 24 === 0) {
        const a = main.point(i, s * hw, -1.2, V());
        post(G, a.x, floor, a.y, a.z, 1.3, (i * 0.07) % 1);
      }
      if ((i - i0) % 12 === 0) {
        G.mat([1, 0.5, 0.12], 0.3, 0, 1.8, T.LAMP);
        const p = at(i, s * hw, 3.3);
        G.sphere(...p, 0.34, 8);
        world.layers.g(A, p[0], p[2]).halo(p, 2.2, [0.5, 0.22, 0.05]);
      }
    }
  }
  // the sprockets at each end
  for (const i of [i0 - 4, i1 + 6]) {
    const c = main.point(i, 0, 0, V()), r = [main.rightX(i), 0, main.rightZ(i)], f = [main.thx[i], 0, main.thz[i]];
    const G = K.g(A, c.x, c.z);
    for (const s of [-1, 1]) {
      const p = [c.x + r[0] * s * (hw + 1.2), c.y - 1, c.z + r[2] * s * (hw + 1.2)];
      G.mat([0.80, 0.20, 0.025], 0.2, 0, 0, T.PLASTIC);
      G.lathe(p, [[1.6, -0.5], [4.5, -0.5], [4.8, 0], [4.5, 0.5], [1.6, 0.5], [1.6, -0.5]], { axis: r, n: 28, smooth: false });
      for (let k = 0; k < 14; k++) {
        const a = (k / 14) * TAU, q = (R) => [p[0] + f[0] * Math.cos(a) * R, p[1] + Math.sin(a) * R, p[2] + f[2] * Math.cos(a) * R];
        G.beam(q(4.4), q(5.4), 0.34, 0.42);
      }
      G.mat(PAINT.brass, 0.18, 1, 0, T.METAL);
      G.lathe(p, [[0, -1], [1.7, -1], [1.7, 1], [0, 1.2]], { axis: r, n: 16, smooth: false });
    }
  }
  // the cleats and the chain that carries them
  const n = 30, LINKS = 8, per = n * LINKS;
  const cg = new ToyGeo(), lg = new ToyGeo(), W = main.halfW - 1;
  cg.mat(PAINT.yellow, 0.22, 0, 0, T.PLASTIC);
  cg.box(0, 0.02, 0, W * 2, 0.2, 0.62, 0, 0.07);
  cg.mat([1, 0.5, 0.1], 0.3, 0, 0.9, T.LAMP);
  cg.box(0, 0.135, 0, W * 1.9, 0.04, 0.16, 0, 0.01);
  lg.mat(PAINT.chrome, 0.14, 1, 0, T.METAL);
  const link = [];
  for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU; link.push([Math.cos(a) * 0.32, 0, Math.sin(a) * 0.32 + Math.sign(Math.sin(a) || 1) * 0.42]); }
  lg.tube(link, 0.11, { n: 5, closed: true });
  const cleats = new THREE.InstancedMesh(cg.buffer(), K.mat(A), n), chain = new THREE.InstancedMesh(lg.buffer(), K.mat(A), per * 2);
  cleats.frustumCulled = chain.frustumCulled = false;
  cleats.receiveShadow = chain.receiveShadow = true;
  world.group.add(cleats, chain);
  const a = V(), b = V(), x = V(), y = V(), z = V(), m = new THREE.Matrix4(), len = (i1 - i0) * main.ds;
  S.draw.push((s) => {
    const run = (s.t * 38) / len;
    for (let k = 0; k < per; k++) {
      const f = (i0 + ((k / per + run) % 1) * (i1 - i0)) / main.N;
      const i = main.index(f);
      x.set(main.rightX(i), main.tb[i], main.rightZ(i)).normalize();
      z.set(main.tx[i], main.ty[i], main.tz[i]);
      y.crossVectors(z, x);
      if (y.y < 0) y.negate(), x.negate();
      if (k % LINKS === 0) {
        main.pointF(f, 0, 0.12, a);
        cleats.setMatrixAt(k / LINKS, m.makeBasis(x, y, z).setPosition(a));
      }
      for (const e of [0, 1]) {
        main.pointF(f, (e ? 1 : -1) * (main.halfW - 0.55), 0.35, b);
        m.makeBasis(k % 2 ? y : x, k % 2 ? a.copy(x).negate() : y, z).setPosition(b);
        chain.setMatrixAt(k + e * per, m);
      }
    }
    cleats.instanceMatrix.needsUpdate = chain.instanceMatrix.needsUpdate = true;
  });
}

// ------------------------------------------------------------------ the seesaw
export function seesaw(world, K, main, S, PLANK) {
  const pl = S.plank, pv = pl.pivot, roadY = pv.y - PLANK.H;
  const G = K.g(A, pv.x, pv.z);
  for (const s of [-1, 1]) {
    const z = pv.z + s * (main.halfW + 2.6);
    G.mat([0.80, 0.20, 0.025], 0.18, 0, 0, T.PLASTIC);
    G.cutout([pv.x, roadY - 1.6, z], [[-6, 0], [-4.8, 0], [-1.6, 6.4], [1.6, 6.4], [4.8, 0], [6, 0], [6, -1.4], [-6, -1.4]].map(([a, b]) => [a, b]), 1.5);
    G.mat(PAINT.brass, 0.16, 1, 0, T.METAL);
    G.lathe([pv.x, pv.y - 0.4, z], [[0, -1.5], [1.1, -1.4], [1.1, 1.4], [0, 1.5]], { axis: [0, 0, 1], n: 18, smooth: false });
  }
  G.mat(PAINT.chrome, 0.1, 1, 0, T.METAL);
  G.tube([[pv.x, pv.y - 0.75, pv.z - main.halfW - 2.6], [pv.x, pv.y - 0.75, pv.z], [pv.x, pv.y - 0.75, pv.z + main.halfW + 2.6]], 0.42, { n: 12 });
  const hl = (PLANK.x1 - PLANK.x0) / 2, hw = PLANK.hw;
  const plank = K.mesh(A, (G) => {
    // laid in staves, varnished, rimmed in yellow
    for (let k = 0; k < 6; k++) {
      G.mat(PAINT.wood, 0.16, 0, 0, T.WOOD, k * 0.19);
      G.box(0, -0.28, -hw + (k + 0.5) * ((hw * 2) / 6), hl * 2, 0.56, (hw * 2) / 6 - 0.03, 0, 0.04);
    }
    G.mat(PAINT.yellow, 0.18, 0, 0, T.PLASTIC);
    for (const s of [-1, 1]) G.box(0, 0.1, s * (hw + 0.28), hl * 2 + 0.4, 1.7, 0.5, 0, 0.16);
    G.mat(PAINT.white, 0.24, 0, 0, T.PLASTIC);
    for (const s of [-1, 1]) G.box(s * (hl + 0.05), -0.3, 0, 0.5, 0.62, hw * 2, 0, 0.12);
    // chevrons let into it, pointing up
    G.mat([1, 0.16, 0.42], 0.3, 0, 1.15, T.LAMP);
    for (let x = -hl + 6; x < hl; x += 12) for (const s of [-1, 1]) G.beam([x, 0.02, s * 3.4], [x + 3, 0.02, 0], 0.2, 0.03);
    // the ball's channel down its left edge
    G.mat(PAINT.chrome, 0.12, 1, 0, T.METAL);
    for (const [y, z] of [[1.25, -0.9], [1.9, -1.55], [1.9, -0.25], [2.55, -0.9]]) G.tube([[-hl, y, -hw + z], [0, y, -hw + z], [hl, y, -hw + z]], 0.07, { n: 5 });
    for (let x = -hl; x <= hl + 0.1; x += 10) G.tube(Array.from({ length: 12 }, (_, q) => [x, 1.9 + Math.sin((q / 12) * TAU) * 0.72, -hw - 0.9 + Math.cos((q / 12) * TAU) * 0.72]), 0.09, { n: 5, closed: true });
  });
  const ball = K.mesh(A, (G) => { G.mat([0.8, 0.82, 0.86], 0.05, 1, 0, T.METAL); G.sphere(0, 0, 0, 0.55, 18); });
  plank.add(ball);
  plank.position.copy(pv);
  world.group.add(plank);
  S.draw.push((s) => {
    plank.rotation.z = pl.angle;
    ball.position.set((hl - 2) * (1 - 2 * s.ball), 1.9, -hw - 0.9);
    ball.rotation.z = -ball.position.x / 0.55;
  });
}

// ------------------------------------------------------------------ the spring: one coil of sprung steel
export function spring(world, K, S, floor, { GAP, ISLAND, HOOPS }) {
  const sp = S.spring, p = sp.path, pitch = sp.span / HOOPS, R = 9.7, up = 7.2;
  const even = Array.from({ length: HOOPS }, (_, k) => sp.m0 + (k + 0.5) * pitch);
  const home = [];
  for (let k = 2; k >= 0; k--) home.push(sp.m0 - 2 - k * 3.2);
  for (let q = 0; q < 3; q++) for (let k = 0; k < 4; k++) home.push(sp.m0 + GAP + q * (GAP + ISLAND) + 3 + k * 6);
  for (let k = 0; k < 3; k++) home.push(sp.m0 + sp.span + 2 + k * 3.2);
  // the treads: a steel slat on each turn, edged in a toy colour
  const hw = p.halfW, hl = pitch / 2 + 0.15;
  const slats = even.map((_, k) => {
    const o = K.mesh(A, (G) => {
      G.mat(PAINT.steel, 0.22, 1, 0, T.METAL, k * 0.13);
      G.box(0, -0.22, 0, hw * 2, 0.44, hl * 2, 0, 0.05);
      G.mat(toy(k), 0.18, 0, 0, T.PLASTIC);
      for (const s of [-1, 1]) G.box(s * (hw - 0.22), 0.02, 0, 0.5, 0.56, hl * 2, 0, 0.1);
      G.mat(HOT, 0.3, 0, 1.3, T.LAMP);
      for (const s of [-1, 1]) G.box(0, 0.015, s * (hl - 0.16), hw * 1.8, 0.03, 0.12, 0, 0.005);
    });
    world.group.add(o);
    return o;
  });
  // the coil: three turns to a tread, a round wire, drawn again whenever it moves
  const TURN = 3, SEG = 26, SIDE = 6;
  const n = HOOPS * TURN * SEG;
  const g = new ToyGeo();
  g.mat([0.66, 0.68, 0.74], 0.13, 1, 0, T.METAL);
  for (let i = 0; i < n; i++) for (let q = 0; q < SIDE; q++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) g.v([i + a, (q + b) % SIDE, 0], [0, 1, 0], (i + a) * 2.3, b * 0.4);
  const src = g.buffer();
  const cnt = g.n, ring = new Uint32Array(cnt), side = new Uint8Array(cnt), sp0 = src.getAttribute('position');
  for (let i = 0; i < cnt; i++) { ring[i] = Math.round(sp0.getX(i)); side[i] = Math.round(sp0.getY(i)); }
  const pos = new THREE.BufferAttribute(new Float32Array(cnt * 3), 3).setUsage(THREE.DynamicDrawUsage), nor = new THREE.BufferAttribute(new Float32Array(cnt * 3), 3).setUsage(THREE.DynamicDrawUsage);
  src.setAttribute('position', pos);
  src.setAttribute('normal', nor);
  const coil = new THREE.Mesh(src, K.mat(A));
  coil.frustumCulled = false;
  coil.castShadow = coil.receiveShadow = true;
  world.group.add(coil);
  const c = V(), at = V(), hoop = new Float32Array(HOOPS), PX = new Float32Array((n + 1) * SIDE * 3), NX = new Float32Array((n + 1) * SIDE * 3);
  const cen = new Float32Array((n + 1) * 3), rad = new Float32Array((n + 1) * 3);
  const where = (u) => { // metres along at turn u of the treads
    const k = clamp(Math.floor(u - 0.5), 0, HOOPS - 2);
    return hoop[k] + (hoop[k + 1] - hoop[k]) * (u - 0.5 - k);
  };
  let was = null;
  S.draw.push((s) => {
    const still = Math.abs(s.shiver) < 1e-4;
    if (was === s.spring && still) return;
    was = still ? s.spring : null;
    for (let k = 0; k < HOOPS; k++) {
      hoop[k] = even[k] + (home[k] - even[k]) * s.spring + Math.sin(s.t * 34 + k * 1.7) * 0.5 * Math.abs(s.shiver) * 6;
      const f = clamp(hoop[k] / p.length, 0, 1), i = p.index(f);
      p.pointF(f, 0, 0.03, at);
      slats[k].position.copy(at);
      slats[k].rotation.y = Math.atan2(p.thx[i], p.thz[i]);
      slats[k].scale.z = 1 - 0.5 * s.spring;
    }
    for (let i = 0; i <= n; i++) {
      const f = clamp(where(i / (TURN * SEG)) / p.length, 0, 1), j = p.index(f), a = (i / SEG) * TAU - Math.PI / 2;
      p.pointF(f, 0, up, c);
      const co = Math.cos(a), si = Math.sin(a), o = i * 3;
      rad[o] = p.rightX(j) * co; rad[o + 1] = si; rad[o + 2] = p.rightZ(j) * co;
      cen[o] = c.x + rad[o] * R; cen[o + 1] = c.y + rad[o + 1] * R; cen[o + 2] = c.z + rad[o + 2] * R;
    }
    for (let i = 0; i <= n; i++) {
      const o = i * 3, o0 = Math.max(0, i - 1) * 3, o1 = Math.min(n, i + 1) * 3;
      let tx = cen[o1] - cen[o0], ty = cen[o1 + 1] - cen[o0 + 1], tz = cen[o1 + 2] - cen[o0 + 2];
      const tl = Math.hypot(tx, ty, tz) || 1;
      tx /= tl; ty /= tl; tz /= tl;
      const rx = rad[o], ry = rad[o + 1], rz = rad[o + 2];
      const bx = ry * tz - rz * ty, by = rz * tx - rx * tz, bz = rx * ty - ry * tx;
      for (let q = 0; q < SIDE; q++) {
        const co = Math.cos((q / SIDE) * TAU), si = Math.sin((q / SIDE) * TAU), k = (i * SIDE + q) * 3;
        for (let e = 0; e < 3; e++) {
          const d = (e === 0 ? rx : e === 1 ? ry : rz) * co + (e === 0 ? bx : e === 1 ? by : bz) * si;
          NX[k + e] = d;
          PX[k + e] = cen[o + e] + d * 0.24;
        }
      }
    }
    for (let v = 0; v < cnt; v++) {
      const k = (ring[v] * SIDE + side[v]) * 3, o = v * 3;
      pos.array[o] = PX[k]; pos.array[o + 1] = PX[k + 1]; pos.array[o + 2] = PX[k + 2];
      nor.array[o] = NX[k]; nor.array[o + 1] = NX[k + 1]; nor.array[o + 2] = NX[k + 2];
    }
    pos.needsUpdate = nor.needsUpdate = true;
  });
  // the clamps that hold its two ends, on posts
  for (const m of [sp.m0 - 14, sp.m0 + sp.span + 14]) {
    const i = Math.round(m / p.ds), q = p.point(i, 0, up, V()), r = [p.rightX(i), 0, p.rightZ(i)], f = [p.thx[i], 0, p.thz[i]];
    const G = K.g(A, q.x, q.z);
    G.mat(PAINT.yellow, 0.18, 0, 0, T.PLASTIC);
    G.lathe(arr(q), [[R + 1, -1], [R + 2.4, -0.8], [R + 2.4, 0.8], [R + 1, 1], [R + 0.7, 0], [R + 1, -1]], { axis: f, n: 40, smooth: false });
    G.mat(PAINT.brass, 0.18, 1, 0, T.METAL);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * TAU + 0.3; G.sphere(q.x + r[0] * Math.cos(a) * (R + 1.75), q.y + Math.sin(a) * (R + 1.75), q.z + r[2] * Math.cos(a) * (R + 1.75), 1.02, 8); }
    for (const s of [-1, 1]) post(G, q.x + r[0] * s * (R + 2), floor, q.y, q.z + r[2] * s * (R + 2), 1.2, 0.3);
  }
}

// ------------------------------------------------------------------ the tilt tray
export function tray(world, K, main, S, floor) {
  const tr = S.tray, { i0, i1, nb } = tr, hw = main.halfW;
  const mid = Math.round((i0 + i1) / 2), c = main.point(mid, 0, 0, V());
  // (laid out level, whatever the clock says now: the whole board is turned by the tilt below)
  const loc = (i, lat, h = 0) => {
    const q = main.wrap(i);
    return V(main.px[q] + main.rightX(q) * lat - c.x, main.py[q] + Math.tan(tr.bank[q]) * lat + h - c.y, main.pz[q] + main.rightZ(q) * lat - c.z);
  };
  const L = (i, lat, h) => arr(loc(i, lat, h));
  const f0 = (i1 - i0) * main.ds;
  // a point of the board by metres along and across
  const on = (u, lat, h = 0) => { const x = i0 + u / main.ds, i = Math.floor(x), t = x - i; return arr(loc(i, lat, h).lerp(loc(i + 1, lat, h), t)); };
  const board = K.mesh(A, (G) => {
    // the varnished sheet, with real holes in it
    const rim = [], V2 = (x, y) => new THREE.Vector2(x, y), ND = 20;
    for (let u = 0; u <= f0 + 0.01; u += 8) rim.push(V2(Math.min(u, f0), -hw));
    for (let u = f0; u >= -0.01; u -= 8) rim.push(V2(Math.max(0, u), hw));
    const holes = tr.holes.map((h) => Array.from({ length: ND }, (_, k) => V2((h.i - i0) * main.ds + Math.cos((k / ND) * TAU) * h.r, h.lat + Math.sin((k / ND) * TAU) * h.r)));
    const all = [...rim, ...holes.flat()];
    G.mat([0.42, 0.19, 0.065], 0.13, 0, 0, T.WOOD, 0.35);
    for (const t of THREE.ShapeUtils.triangulateShape(rim, holes)) G.tri(...t.map((k) => on(all[k].x, all[k].y)), [0, 1, 0], t.map((k) => [all[k].x, all[k].y]));
    G.mat(PAINT.dark, 0.5, 0, 0, T.WOOD, 0.1);
    G.quad(L(i0, -hw, -0.9), L(i1, -hw, -0.9), L(i1, hw, -0.9), L(i0, hw, -0.9), [0, -1, 0]);
    // holes: a black well, a brass lip, a ring of warning light let into the varnish round it
    for (const h of tr.holes) {
      const p = L(h.i, h.lat, 0);
      G.mat([0.004, 0.004, 0.005], 0.9, 0, 0, T.RUBBER);
      G.lathe([p[0], p[1] - 1.6, p[2]], [[0, 0], [h.r - 0.1, 0], [h.r, 1.62]], { n: ND, smooth: false });
      G.mat(PAINT.brass, 0.16, 1, 0, T.METAL);
      hoopRing(G, p, h.r + 0.05, 0.15, 24, 6);
      G.mat(HOT, 0.3, 0, 2.0, T.LAMP);
      hoopRing(G, p, h.r + 0.55, 0.09, 24, 4);
    }
    // the painted line, let into the wood, with its arrows
    G.mat([1, 0.16, 0.42], 0.3, 0, 1.2, T.LAMP);
    for (let i = i0; i < i1; i++) {
      if ((i - i0) % 2 === 0) G.beam(L(i, 0, 0.02), L(i + 1, 0, 0.02), 0.13, 0.03);
      if ((i - i0) % 8 === 0) for (const s of [-1, 1]) G.beam(L(i, s * 0.85, 0.02), L(i + 2, 0, 0.02), 0.11, 0.03);
    }
    G.mat(PAINT.cream, 0.4, 0, 0, T.PLASTIC);
    for (const s of [-1, 1]) for (let i = i0; i < i1; i += 4) G.beam(L(i, s * 0.95, 0), L(i + 4, s * 0.95, 0), 0.06, 0.025);
    // the rim: a dark rail with a brass strip
    for (const s of [-1, 1]) for (let i = i0; i < i1; i += 4) {
      G.mat(PAINT.dark, 0.2, 0, 0, T.WOOD, 0.6);
      G.beam(L(i, s * (hw + 0.45), 0.35), L(Math.min(i1, i + 4), s * (hw + 0.45), 0.35), 0.45, 1.25);
      G.mat(PAINT.brass, 0.16, 1, 0, T.METAL);
      G.beam(L(i, s * (hw + 0.45), 1.62), L(Math.min(i1, i + 4), s * (hw + 0.45), 1.62), 0.2, 0.06);
    }
  });
  board.position.copy(c);
  world.group.add(board);
  for (const h of tr.holes) h.pos = loc(h.i, h.lat, 0.06).add(c);
  // the walls (the race hits these: the same records as CLASSIC's, in the same order)
  for (const g of tr.gates) {
    const h = 3.2;
    const root = K.mesh(A, (G) => {
      G.mat(PAINT.wood, 0.2, 0, 0, T.WOOD, 0.8);
      for (let q = 0; q < 3; q++) G.box(0, 0.55 + q * 1.02, 0, g.w * 2, 0.98, 1, 0, 0.1);
      G.mat(PAINT.yellow, 0.2, 0, 0, T.PLASTIC);
      for (const s of [-1, 1]) G.box(s * (g.w - 0.3), h / 2 + 0.05, 0, 0.7, h + 0.2, 1.3, 0, 0.12);
      G.mat([1, 0.46, 0.05], 0.3, 0, 1.3, T.LAMP);
      for (const s of [-1, 1]) for (let x = -g.w + 1.1; x < g.w - 1.4; x += 1.7) G.beam([x, 0.5, s * 0.53], [x + 0.9, h - 0.5, s * 0.53], 0.2, 0.03);
    });
    root.userData.hull = true; // (what splinters off it: game/wreck.js)
    root.userData.scrap = [0.6, 0.28, 0.08];
    root.position.copy(loc(g.i, g.lat));
    root.rotation.y = Math.atan2(main.rightX(g.i), main.rightZ(g.i));
    board.add(root);
    const ob = { path: main, i: g.i, f: main.frac(g.i), lat: g.lat, w: g.w, len: 0.6, h, mask: A, type: 'plank', root, sweep: 0, phase: 0, baseLat: g.lat };
    world.obstacles.push(ob);
    g.ob = ob;
  }
  // the frame it hangs in
  const along = V(main.thx[mid], 0, main.thz[mid]);
  const flat = (i, lat, h) => arr(loc(i, lat, h).add(c));
  for (const s of [-1, 1]) {
    const a = flat(i0, s * (hw + 3.2), -2.6), b = flat(i1, s * (hw + 3.2), -2.6), m = a.map((x, k) => (x + b[k]) / 2);
    const G = K.g(A, m[0], m[2]);
    G.mat([0.05, 0.42, 0.24], 0.18, 0, 0, T.PLASTIC);
    G.beam(a, b, 0.8, 0.7);
    for (const q of [a, b, m]) post(G, q[0], floor, q[1] - 0.6, q[2], 1.2, 0.5);
  }
  for (const i of [i0, i1]) {
    const p = flat(i, 0, -1.9), G = K.g(A, p[0], p[2]);
    G.mat(PAINT.brass, 0.16, 1, 0, T.METAL);
    G.lathe(p, [[0, -1.6], [1.3, -1.4], [1.3, 1.4], [0, 1.6]], { axis: arr(along), n: 18, smooth: false });
    G.mat([0.05, 0.42, 0.24], 0.18, 0, 0, T.PLASTIC);
    G.beam(flat(i, -hw - 3.2, -2.9), flat(i, hw + 3.2, -2.9), 0.6, 0.6);
  }
  // the knob, on a gantry over the way in: brass, knurled, a lit pointer that turns before the board does
  const ik = i0 - nb - 2, G = K.g(A, main.px[ik], main.pz[ik]);
  for (const s of [-1, 1]) { const p = flat(ik, s * (hw + 3), 0); post(G, p[0], floor, p[1] + 10, p[2], 0.9, 0.2); }
  G.mat(PAINT.chrome, 0.12, 1, 0, T.METAL);
  G.tube([flat(ik, -hw - 3, 9.5), flat(ik, 0, 9.5), flat(ik, hw + 3, 9.5)], 0.4, { n: 10 });
  const knob = K.mesh(A, (G) => {
    G.mat(PAINT.brass, 0.17, 1, 0, T.METAL);
    G.lathe([0, 0, 0], [[0, -0.95], [3.5, -0.95], [4.1, -0.6], [4.1, 0.6], [3.5, 0.95], [2.6, 0.95], [2.3, 0.6], [0, 0.6]], { axis: [1, 0, 0], n: 36, smooth: false });
    G.lathe([0, 0, 0], [[2.3, -1], [0, -1.05]], { axis: [1, 0, 0], n: 20, smooth: false });
    for (let k = 0; k < 24; k++) { const a = (k / 24) * TAU; G.beam([-0.62, Math.cos(a) * 4.12, Math.sin(a) * 4.12], [0.62, Math.cos(a) * 4.12, Math.sin(a) * 4.12], 0.2, 0.14); }
    G.mat([1, 0.16, 0.42], 0.3, 0, 2.1, T.LAMP);
    for (const x of [-1.05, 1.05]) G.beam([x, 0.4, 0], [x, 3.5, 0], 0.3, 0.12);
  });
  knob.position.set(...flat(ik, 0, 9.5));
  const spin = new THREE.Group();
  spin.position.copy(knob.position);
  spin.rotation.y = Math.atan2(along.x, along.z) - Math.PI / 2;
  knob.position.set(0, 0, 0);
  spin.add(knob);
  world.group.add(spin);
  // the rubber mats at each end, twisting from the road to the board
  const rows = [];
  for (const [a, b] of [[i0 - nb, i0], [i1, i1 + nb]]) for (let i = a; i < b; i++) rows.push(i);
  const C = [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]];
  const fg = new ToyGeo();
  rows.forEach((i, q) => {
    fg.mat(q % 2 ? [0.80, 0.20, 0.025] : [0.05, 0.05, 0.06], 0.5, 0, 0, T.RUBBER);
    for (const [d, s] of C) fg.v(arr(main.point(i + d, s * hw, 0.02, V())), [0, 1, 0], (i + d) * 2, s * hw);
  });
  const flapG = fg.buffer(), fp = new THREE.BufferAttribute(new Float32Array(fg.n * 3), 3).setUsage(THREE.DynamicDrawUsage);
  flapG.setAttribute('position', fp);
  const flaps = new THREE.Mesh(flapG, K.mat(A));
  flaps.frustumCulled = false;
  flaps.receiveShadow = true;
  world.group.add(flaps);
  const a = V();
  S.draw.push((s) => {
    board.quaternion.setFromAxisAngle(along, -s.tilt);
    knob.rotation.x = s.knob * 1.9;
    let v = 0;
    for (const i of rows) for (const [d, e] of C) { main.point(i + d, e * hw, 0.02, a); fp.setXYZ(v++, a.x, a.y, a.z); }
    fp.needsUpdate = true;
  });
}

// ------------------------------------------------------------------ the lens tubes: clear acrylic, light running through
function acrylic(L, mask) {
  const W = paintOf(mask), c = W.light.map((x) => x.toFixed(3)).join(','), h = W.hot.map((x) => x.toFixed(3)).join(',');
  const m = new THREE.MeshStandardMaterial({ color: 0x050508, roughness: 0.05, metalness: 0.1, transparent: true, depthWrite: false, side: THREE.DoubleSide });
  patchNext(m, {
    per: L.per(mask), key: `acrylic${mask}`, vertPars: 'attribute vec2 aT; varying vec2 vT;', vert: 'vT = aT;', pars: 'varying vec2 vT;',
    body: `
      nRough = 0.05; nMetal = 0.1;
      vec3 tw = normalize(vWN + 1e-6);
      float rim = pow(1.0 - abs(dot(tw, normalize(cameraPosition - vWP))), 2.2);
      float q = fract(vT.x / 44.0 - uTime * 0.9), pulse = exp(-pow((q - 0.5) * 9.0, 2.0));
      float seam = 0.0;
      for (int i = 0; i < 3; i++) { float e = abs(vT.y - (0.21 + 0.29 * float(i))); seam = max(seam, 1.0 - smoothstep(0.004, 0.004 + fwidth(vT.y) * 1.5, e)); }
      vec3 tc = vec3(${c}), th = vec3(${h});
      nEmis += tc * (0.05 + 0.55 * rim + 0.42 * pulse) + th * seam * (0.35 + 1.5 * pulse);
      diffuseColor.rgb = tc * 0.1;
      diffuseColor.a = clamp(0.13 + 0.5 * rim + 0.22 * pulse + 0.6 * seam, 0.0, 0.92);`,
  });
  L.extra.push({ mask, mat: m });
  return m;
}
export function tubes(world, K, L, main, bulk) {
  const fr = {};
  for (const b of world.paths) {
    const d = b.def;
    if (!d?.hatch) continue;
    const secret = d.label === 'SECRET CHUTE', cover = d.mask === M.BO ? M.R : M.B, W = paintOf(d.mask), CW = paintOf(cover);
    let j0 = -1;
    for (let j = 0; j < b.N && j0 < 0; j++) if (!main.frame(b.px[j], b.pz[j], -1, fr, b.py[j]) || Math.abs(fr.lat) > main.halfW + b.halfW + 1.5 || Math.abs(fr.y - b.py[j]) > 6) j0 = j;
    if (j0 < 0) continue;
    // the shell
    const r = b.halfW + 1.25, NA = 16, P = [], N = [], TT = [], a0 = -0.06 * Math.PI, span = 1.12 * Math.PI;
    const pt = (j, k) => { const a = a0 + (k / NA) * span; return [arr(b.point(j, Math.cos(a) * r, -0.5, V()).setY(b.py[j] - 0.5 + Math.sin(a) * r)), [b.rightX(j) * Math.cos(a), Math.sin(a), b.rightZ(j) * Math.cos(a)]]; };
    const from = j0 + 4, to = b.N - 8;
    for (let j = from; j < to; j += 2) for (let k = 0; k < NA; k++) for (const [e, f] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) {
      const [p, n] = pt(Math.min(to, j + e * 2), k + f);
      P.push(...p); N.push(...n); TT.push((j + e * 2) * b.ds, (k + f) / NA);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    g.setAttribute('aT', new THREE.Float32BufferAttribute(TT, 2));
    g.computeBoundingSphere();
    const o = new THREE.Mesh(g, acrylic(L, d.mask));
    o.renderOrder = 6;
    world.group.add(o);
    // clips that hold it together
    for (let j = from; j <= to; j += 9) {
      const G = K.g(d.mask, b.px[j], b.pz[j]);
      const end = j === from || j + 9 > to;
      G.mat(end ? W.paint : W.trim, 0.16, end ? 0 : 1, 0, end ? T.PLASTIC : T.METAL);
      G.tube(Array.from({ length: 17 }, (_, k) => { const [p, n] = pt(j, (k / 16) * NA); return p.map((x, q) => x + n[q] * 0.1); }), end ? 0.6 : 0.2, { n: 6 });
    }
    // what hides its mouth in the other lens
    const i = Math.min(b.N - 1, j0 + 3), c = b.point(i, 0, 0, V()), yaw = Math.atan2(b.thx[i], b.thz[i]), rx = Math.cos(yaw), rz = -Math.sin(yaw), fx = Math.sin(yaw), fz = Math.cos(yaw);
    const G = K.g(cover, c.x, c.z);
    if (secret) {
      // a cardboard box, flaps open, a strip of tape
      const at = (x, y, z) => [c.x + rx * x + fx * z, c.y + y, c.z + rz * x + fz * z];
      G.mat([0.16, 0.28, 0.46], 0.85, 0, 0, T.CARD, 0.12, 0.5);
      G.box(c.x, c.y + 5, c.z, 17, 10, 13, yaw, 0.1);
      for (const s of [-1, 1]) for (const [y0, y1, k] of [[0.2, 9.8, 0]]) G.quad(at(s * 8.5, y0, -6.5), at(s * 13.5, y0 + 0.4, -9.8), at(s * 13.5, y1 + 0.4, -9.8), at(s * 8.5, y1, -6.5), null, [[k, 0], [6, 0], [6, 10], [0, 10]]);
      G.quad(at(-8.5, 10, -6.5), at(8.5, 10, -6.5), at(8.5, 13.6, -9), at(-8.5, 13.6, -9));
      G.mat(PAINT.sky, 0.3, 0, 0, T.PLASTIC);
      G.box(c.x, c.y + 5.2, c.z, 2.2, 10, 13.1, yaw, 0.02);
      G.mat(PAINT.navy, 0.7, 0, 0, T.CARD, 0.1, 0.5);
      for (const s of [-1, 1]) { G.beam(at(5 * s, 3, -6.56), at(5 * s, 6.5, -6.56), 0.35, 0.05); G.beam(at(5 * s - 1, 5.4, -6.56), at(5 * s, 6.6, -6.56), 0.3, 0.05); G.beam(at(5 * s + 1, 5.4, -6.56), at(5 * s, 6.6, -6.56), 0.3, 0.05); }
      bulk(L, cover, c.x, c.y + 5, c.z, 17, 10, 13, yaw);
      const F = K.g(A, c.x, c.z);
      F.mat([0.40, 0.25, 0.12], 0.85, 0, 0, T.CARD, 0.15, 0.6);
      F.box(c.x, c.y + 0.06, c.z, 17.4, 0.1, 13.4, yaw, 0.02);
    } else {
      const size = 4.6;
      let n = 0;
      [[-1.5, -0.5, 0.5, 1.5], [-0.5, 0.5], [0]].forEach((row, level) => {
        for (const q of row) {
          const x = c.x + rx * q * size, z = c.z + rz * q * size, y = c.y + size / 2 + level * size, w = yaw + (level ? 0.12 * (q || 1) : 0);
          abc(G, x, y, z, size - 0.3, w, n % 2 ? CW.pale : CW.paint, cover === M.R ? [0.62, 0.30, 0.16] : [0.22, 0.42, 0.62], n++);
          bulk(L, cover, x, y, z, size - 0.3, size - 0.3, size - 0.3, w);
        }
      });
    }
  }
}

// The final lap's giant marbles (game/droptower.js rolls them): r metres of glass, a twist of colour, a bright heart.
export function giantMarble(world, mask, r) {
  const W = paintOf(mask);
  return world.toyKit.mesh(mask, (G) => {
    G.mat(W.light, 0.03, 0.1, 0, T.MARBLE, mask * 0.21);
    G.sphere(0, 0, 0, r, 36);
    // ribbons on the surface, so its roll shows from a long way back
    G.mat(W.hot, 0.1, 0, 0.9, T.LAMP);
    for (let k = 0; k < 3; k++) {
      const a = (k / 3) * Math.PI, u = [Math.cos(a), 0.35, Math.sin(a)], v = [-Math.sin(a) * 0.5, 0.85, Math.cos(a) * 0.5], lu = Math.hypot(...u), lv = Math.hypot(...v);
      G.tube(Array.from({ length: 32 }, (_, q) => { const t = (q / 32) * TAU; const p = [0, 1, 2].map((e) => (u[e] / lu) * Math.cos(t) + (v[e] / lv) * Math.sin(t)); const l = Math.hypot(...p); return p.map((x) => (x / l) * r * 0.985); }), 0.1, { n: 5, closed: true });
    }
  });
}
void UP; void NEXT;
