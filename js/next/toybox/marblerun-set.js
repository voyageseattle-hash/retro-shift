// DROP TOWER in NEXT GEN: the set. The snap-together track's shell, its turned posts, the pieces that stand beside the road,
// and the glass marbles rolling through all of it. Where things stand and how the marbles run follow CLASSIC's art pass
// (world/marblerun-art.js); what they are made of is a designer marble run in varnished wood, moulded plastic and glass.

import * as THREE from '../../../vendor/three.js';
import { M } from '../../world/shift.js';
import { ToyGeo, T, PAINT } from './kit.js';

const STRIDE = 17, UV = 13; // (a vertex's length, and where it keeps its texture coordinates: next/geo.js)

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const TAU = Math.PI * 2;
const A = M.ALL;
export const TOY = [PAINT.yellow, [0.05, 0.42, 0.24], [0.80, 0.20, 0.025], [0.20, 0.44, 0.03], [0.66, 0.085, 0.30], [0.24, 0.07, 0.52]];
export const toy = (k) => TOY[((Math.floor(k) % 6) + 6) % 6];
export const SEC = 25.2; // metres a piece of track (road.js lays 252 m to a whole number of joints, so the colours close up)
export const arr = (p) => [p.x, p.y, p.z];

// Turned on a lathe, the grain running along the axis (ToyGeo.lathe lays it round the piece).
export function turned(G, p, prof, o) {
  const from = G.n;
  G.lathe(p, prof, o);
  turn(G, from);
}
export function stave(G, ...a) { // a bar of wood, likewise
  const from = G.n;
  G.beam(...a);
  turn(G, from);
}
function turn(G, from) {
  for (let i = from; i < G.n; i++) { const k = i * STRIDE + UV, u = G.a[k]; G.a[k] = G.a[k + 1]; G.a[k + 1] = u; }
}
// A ball of glass: the swirl drawn over it closes up behind, and twists on its way from pole to pole.
export function glass(G, r, n) {
  const m = n >> 1;
  const at = (i, j) => { const a = (i / n) * TAU, b = (j / m) * Math.PI; return [Math.sin(b) * Math.cos(a), -Math.cos(b), Math.sin(b) * Math.sin(a)]; };
  const uv = (i, j) => [(i / n + (j / m) * 0.45) * (1 / 0.21), (j / m) * 2.4];
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const q = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]], N = q.map((e) => at(...e));
    G.quad(...N.map((e) => e.map((x) => x * r)), N, q.map((e) => uv(...e)));
  }
}
// A turned post: foot, waist, beads under the top.
export function post(G, x, y0, y1, z, r = 0.9, seed = 0, n = 10) {
  const h = y1 - y0;
  if (h < 1) return;
  G.mat(PAINT.wood, 0.24, 0, 0, T.WOOD, seed);
  const p = h < 7 ? [[r, 0], [r, h]] : [[r * 1.7, 0], [r * 1.7, 0.9], [r * 1.15, 1.5], [r * 0.86, 3], [r, h * 0.5], [r * 0.86, h - 4.6], [r * 1.35, h - 4.1], [r * 1.35, h - 3.6], [r * 0.9, h - 3.1], [r * 1.5, h - 1.6], [r * 1.5, h - 0.5], [r * 1.1, h]];
  turned(G, [x, y0, z], p, { n });
}
// A ring lying flat (a rim, a collar).
export function hoopRing(G, c, r, t, n = 32, seg = 6) {
  G.tube(Array.from({ length: n }, (_, k) => [c[0] + Math.cos((k / n) * TAU) * r, c[1], c[2] + Math.sin((k / n) * TAU) * r]), t, { n: seg, closed: true });
}

// ------------------------------------------------------------------ glass marbles
// Instanced by world and map square, so the ones behind you cost nothing. A marble sits still or rolls down a line.
const SQ = 380;
export class Marbles {
  constructor(world, K) {
    this.world = world;
    this.K = K;
    this.sets = new Map();
    this.k = 0;
  }
  put(b, p) {
    const mask = b.mask ?? (this.k++ % 2 ? M.B : M.R);
    const key = `${mask}|${Math.floor(p.x / SQ)}|${Math.floor(p.z / SQ)}`;
    let s = this.sets.get(key);
    if (!s) this.sets.set(key, (s = { mask, list: [] }));
    s.list.push(b);
  }
  still(at, r = 1.2, mask) {
    this.put({ r, at, mask }, at);
  }
  roll(pts, n = 1, speed = 9, r = 1.1, mask) {
    const cum = [0];
    for (let i = 1; i < pts.length; i++) cum.push(cum[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const len = cum[cum.length - 1];
    for (let k = 0; k < n; k++) this.put({ r, pts, cum, len, speed, phase: (k / n) * len, mask }, pts[0]);
  }
  build() {
    const G = {};
    for (const [mask, col] of [[M.R, [1, 0.045, 0.03]], [M.B, [0.02, 0.22, 1]]]) {
      const g = new ToyGeo();
      g.mat(col, 0.03, 0.1, 0, T.MARBLE, mask * 0.17);
      glass(g, 1, 14);
      G[mask] = g.buffer();
    }
    const q = new THREE.Quaternion(), at = V(), d = V(), ax = V(), sc = V(), m4 = new THREE.Matrix4(), c = new THREE.Color();
    const movers = [];
    for (const { mask, list } of this.sets.values()) {
      const mesh = new THREE.InstancedMesh(G[mask], this.K.mat(mask), list.length);
      const box = new THREE.Box3();
      list.forEach((b, k) => {
        for (const p of b.pts || [b.at]) box.expandByPoint(p);
        const h = (k * 0.618) % 1;
        mesh.setColorAt(k, c.setRGB(mask === M.R ? 1 : 1, mask === M.R ? 0.6 + h * 5 : 0.5 + h * 1.6, 1)); // cherry to amber, cobalt to ice
        if (b.pts) return movers.push([mesh, k, b]);
        q.setFromAxisAngle(ax.set(Math.sin(k * 2.1), 0.4, Math.cos(k * 3.7)).normalize(), k * 1.7);
        mesh.setMatrixAt(k, m4.compose(b.at, q, sc.setScalar(b.r)));
      });
      mesh.boundingSphere = box.expandByScalar(3).getBoundingSphere(new THREE.Sphere());
      mesh.receiveShadow = true;
      this.world.group.add(mesh);
    }
    const move = (t) => {
      for (const [mesh, k, b] of movers) {
        const s = (t * b.speed + b.phase) % b.len;
        let i = 1;
        while (i < b.cum.length - 1 && b.cum[i] < s) i++;
        const u = (s - b.cum[i - 1]) / (b.cum[i] - b.cum[i - 1] || 1);
        at.copy(b.pts[i - 1]).lerp(b.pts[i], u);
        d.copy(b.pts[i]).sub(b.pts[i - 1]);
        ax.set(d.z, 0, -d.x);
        if (ax.lengthSq() < 1e-6) ax.set(1, 0, 0);
        q.setFromAxisAngle(ax.normalize(), (s / b.r) % TAU);
        mesh.setMatrixAt(k, m4.compose(at, q, sc.setScalar(b.r)));
        mesh.instanceMatrix.needsUpdate = true;
      }
    };
    move(0);
    this.world.animated.push(move);
  }
}

// ------------------------------------------------------------------ the track's shell
// A moulded lip over the barrier, a deep side, a belly: one toy colour to a piece, a cream collar at every joint.
const LIP = [[0.16, 1.17], [0.2, 1.52], [0.42, 1.74], [0.86, 1.74], [1.12, 1.5], [1.16, -1.0], [0.8, -1.72], [-4.2, -1.9]];
export function trackShell(world, K, main, T0, clear) {
  const floor = world.floorY, hw = main.halfW, N = main.N;
  const lap = Math.round((N * main.ds) / 252) * 252;
  const at = (i) => (i / N) * lap;
  const p = V();
  const pt = (i, s, q, grow = 0) => arr(main.point(i, s * (hw + q[0] + (q[0] > 0.5 ? grow : 0)), q[1] + (q[1] > 1 ? grow : q[1] < 0 ? -grow : 0), p));
  const strip = (G, i, j, s, grow = 0) => {
    for (let k = 0; k < LIP.length - 1; k++) {
      const a = LIP[k], b = LIP[k + 1];
      const u0 = at(i), u1 = u0 + (j - i) * main.ds;
      const w = Math.hypot(b[0] - a[0], b[1] - a[1]);
      G.quad(pt(i, s, a, grow), pt(j, s, a, grow), pt(j, s, b, grow), pt(i, s, b, grow), null, [[u0, k * 2], [u1, k * 2], [u1, k * 2 + w], [u0, k * 2 + w]]);
    }
  };
  let last = -1;
  for (let i = 0; i < N; i += 2) {
    if (main.hide?.[i] || main.hide?.[main.wrap(i + 2)] || main.mask[i] !== M.ALL) continue;
    const sec = Math.floor((at(i) + 0.01) / SEC), col = toy(sec);
    const G = K.g(A, main.px[i], main.pz[i]);
    const joint = sec !== last;
    last = sec;
    const j = Math.min(i + 2, i % 2 ? N : N + 1);
    for (const s of [-1, 1]) {
      if (!(s < 0 ? main.railL[i] : main.railR[i])) continue;
      G.mat(col, 0.2, 0, 0, T.PLASTIC, 0.3);
      strip(G, i, j, s);
      if (joint) {
        G.mat(PAINT.white, 0.24, 0, 0, T.PLASTIC, 0.6);
        strip(G, i, i + 1, s, 0.16);
      }
    }
    if (!joint) continue;
    // under every other joint, a cross bar on two turned posts
    if (sec % 2 === 0 && !(i >= T0.lift.i0 - 4 && i <= T0.lift.i1 + 6)) {
      const ends = [-1, 1].map((s) => arr(main.point(i, s * (hw - 1.2), -2.3, V())));
      if (ends.every((e) => e[1] - floor > 4 && clear(e[0], e[2], e[1] - 8, -hw + 3))) {
        G.mat(PAINT.wood, 0.26, 0, 0, T.WOOD, (sec * 0.31) % 1);
        stave(G, ends[0], ends[1], 0.55, 0.45);
        for (const e of ends) post(G, e[0], floor, e[1] - 0.3, e[2], 0.95, (sec * 0.17) % 1);
      }
    }
  }
}

// ------------------------------------------------------------------ the pieces beside the road
// P(x, y, z): x away from the road, y up, z the way the road runs. G: where to draw. B: the marbles.
const PIECES = {
  // posts with grooved ramps zigzagging down between them
  zigzag(P, k, G, B, yaw) {
    const W = 9, top = 19;
    for (const x of [-0.4, W + 0.4]) {
      const a = P(x, 0, 0);
      post(G, a.x, a.y, a.y + top + 2.6, a.z, 0.62, (k * 0.37) % 1, 10);
      G.mat(PAINT.brass, 0.2, 1, 0, T.METAL);
      G.sphere(a.x, a.y + top + 3.1, a.z, 0.75, 12);
    }
    const path = [];
    for (let q = 0; q < 4; q++) {
      const y = top - q * 4.6, [xa, xb] = q % 2 ? [W - 0.4, 0.8] : [0.4, W - 0.8];
      G.mat(toy(k + q + 1), 0.18, 0, 0, T.PLASTIC);
      const b = (z, h, r, r2) => G.beam(arr(P(xa, y + h, z)), arr(P(xb, y - 1.7 + h, z)), r, r2);
      b(0, -0.2, 1.5, 0.2);
      for (const z of [-1.4, 1.4]) b(z, 0.45, 0.17, 0.6);
      path.push(P(xa, y + 1.1, 0), P(xb, y - 0.6, 0));
    }
    path.push(P(0.8, 1.1, 0));
    B.roll(path, 3, 8);
  },
  // a spun metal funnel on three legs
  funnel(P, k, G, B) {
    const c = P(6, 0, 0);
    G.mat(toy(k), 0.16, 0, 0, T.PLASTIC);
    G.lathe(arr(c), [[0.7, 3], [0.75, 6.9], [1.5, 7.5], [3, 9.5], [4.6, 12], [6.2, 15], [6.55, 15.2], [6.5, 15.45], [6.1, 15.3], [4.4, 12.1], [2.8, 9.7], [1.2, 7.9]], { n: 24 });
    G.mat(PAINT.chrome, 0.1, 1, 0, T.METAL);
    hoopRing(G, [c.x, c.y + 15.35, c.z], 6.4, 0.2, 24, 5);
    for (let q = 0; q < 3; q++) {
      const a = (q / 3) * TAU + 0.4;
      G.mat(PAINT.wood, 0.25, 0, 0, T.WOOD, q * 0.3);
      stave(G, [c.x + Math.cos(a) * 5, c.y, c.z + Math.sin(a) * 5], [c.x + Math.cos(a) * 6.2, c.y + 15, c.z + Math.sin(a) * 6.2], 0.36);
    }
    const path = [];
    for (let q = 0; q <= 40; q++) {
      const u = q / 40, a = u * 3.2 * TAU, r = 5.2 - 4.2 * u;
      path.push(P(6 + Math.cos(a) * r, 15.6 - 7.4 * u * (0.5 + 0.5 * u), Math.sin(a) * r));
    }
    path.push(P(6, 1.2, 0));
    B.roll(path, 2, 11);
  },
  // the wheel that lifts marbles back to the top
  wheel(P, k, G, B) {
    const cx = 6.5, cy = 10, R = 7.4;
    const C = (a, r, z) => P(cx + Math.cos(a) * r, cy + Math.sin(a) * r, z);
    for (const z of [-1.4, 1.4]) {
      G.mat(toy(k), 0.18, 0, 0, T.PLASTIC);
      G.tube(Array.from({ length: 28 }, (_, q) => arr(C((q / 28) * TAU, R, z))), 0.42, { n: 6, closed: true });
      G.mat(PAINT.wood, 0.26, 0, 0, T.WOOD, 0.4);
      for (let q = 0; q < 8; q++) stave(G, arr(C((q / 8) * TAU, 0.6, z)), arr(C((q / 8) * TAU, R - 0.2, z)), 0.24, 0.2);
      for (const e of [-1, 1]) stave(G, arr(P(cx + e * 5, 0, z * 1.6)), arr(P(cx, cy + 0.6, z * 1.6)), 0.42, 0.34);
    }
    G.mat(PAINT.brass, 0.18, 1, 0, T.METAL);
    G.beam(arr(P(cx, cy, -2.9)), arr(P(cx, cy, 2.9)), 0.62);
    const path = [];
    for (let q = 0; q <= 24; q++) path.push(C((q / 24) * TAU, R - 1.2, 0));
    for (let q = 0; q < 8; q++) {
      const a = (q / 8) * TAU;
      G.mat(toy(k + 1 + q), 0.18, 0, 0, T.PLASTIC);
      G.quad(arr(C(a, R - 2.5, -1.4)), arr(C(a, R - 2.5, 1.4)), arr(C(a + 0.05, R + 0.2, 1.4)), arr(C(a + 0.05, R + 0.2, -1.4)));
      G.quad(arr(C(a, R - 2.5, -1.4)), arr(C(a, R - 2.5, 1.4)), arr(C(a + 0.2, R - 2.3, 1.4)), arr(C(a + 0.2, R - 2.3, -1.4)));
    }
    B.roll(path, 4, 5);
  },
  // xylophone stairs: enamelled bars on a wooden frame
  xylo(P, k, G, B, yaw) {
    const n = 8, dir = k % 2 ? 1 : -1, path = [];
    for (let q = 0; q < n; q++) {
      const z = dir * (-8 + q * 2.3), y = 10.5 - q * 1.05, l = 9 - q * 0.55;
      const c = P(1 + l / 2, y, z);
      G.mat(toy(q), 0.12, 0.35, 0, T.PLASTIC);
      G.box(c.x, c.y, c.z, l, 0.42, 1.8, yaw, 0.12);
      G.mat(PAINT.chrome, 0.12, 1, 0, T.METAL);
      for (const x of [2, 1 + l - 1]) { const b = P(x, y + 0.26, z); G.box(b.x, b.y, b.z, 0.5, 0.2, 0.5, yaw, 0.06); }
      path.push(P(4, y + 1.2, z));
      if (q < n - 1) path.push(P(4, y + 2.6, z + dir * 1.15));
    }
    G.mat(PAINT.wood, 0.26, 0, 0, T.WOOD, 0.7);
    for (const x of [2, 6]) {
      stave(G, arr(P(x, 9.8, dir * -8.6)), arr(P(x, 2, dir * 8.6)), 0.3, 0.42);
      for (const z of [-7.6, 7.6]) stave(G, arr(P(x, 0, z)), arr(P(x, z * dir < 0 ? 9.3 : 2.4, z)), 0.36);
    }
    B.roll(path, 2, 7, 1);
  },
  // stacking rings on a peg
  rings(P, k, G, B) {
    const c = P(6, 0, 0);
    G.mat(PAINT.wood, 0.24, 0, 0, T.WOOD, 0.2);
    turned(G, arr(c), [[0.8, 0], [0.8, 16.4], [0.4, 16.6]], { n: 10 });
    for (let q = 0; q < 5; q++) {
      const r = 6.4 - q * 1.05, y = 1.35 + q * 2.7;
      G.mat(toy(k + q), 0.15, 0, 0, T.PLASTIC);
      G.lathe([c.x, c.y + y, c.z], [[0.8, -0.9], [r - 1, -1.3], [r + 0.1, -0.95], [r + 0.5, 0], [r + 0.1, 0.95], [r - 1, 1.3], [0.8, 0.9]], { n: 22 });
    }
    B.still(P(6, 18.2, 0), 1.7);
  },
  // alphabet blocks, with marbles left on them
  blocks(P, k, G, B) {
    const yaw = (k * 1.7) % 1.2;
    const o = P(5.5, 3, 0), p = P(6.5, 8.2, 0.6);
    abc(G, o.x, o.y, o.z, 6, yaw, toy(k), PAINT.cream, k);
    abc(G, p.x, p.y, p.z, 4.4, yaw + 0.5, toy(k + 3), PAINT.cream, k + 3);
    B.still(P(4, 7.3, -1.5), 1.3);
    B.still(P(3.6, 7.2, 1.6), 1.2);
    B.still(P(6.5, 11.9, 0.6), 1.5);
    B.still(P(1, 1.3, 3.5), 1.3);
    B.still(P(1.6, 1.1, -4), 1.1);
  },
};
// A building block: a coloured cube, cream panels let into its faces, a letter standing proud on four of them.
const GLYPH = [
  [[-0.24, -0.27, 0, 0.27], [0.24, -0.27, 0, 0.27], [-0.13, -0.05, 0.13, -0.05]], // A
  [[-0.24, 0.27, 0.24, 0.27], [0, 0.27, 0, -0.27]], // T
  [[-0.22, -0.27, 0.22, 0.27], [-0.22, 0.27, 0.22, -0.27]], // X
  [[-0.22, 0.27, 0.22, 0.27], [0.22, 0.27, -0.22, -0.27], [-0.22, -0.27, 0.22, -0.27]], // Z
  [[-0.2, 0.27, -0.2, -0.27], [0.2, 0.27, 0.2, -0.27], [-0.2, 0, 0.2, 0]], // H
];
export function abc(G, x, y, z, s, yaw, col, panel, k = 0) {
  G.mat(col, 0.2, 0, 0, T.PLASTIC, 0.1);
  G.box(x, y, z, s, s, s, yaw, s * 0.045);
  const g = GLYPH[((k % 5) + 5) % 5];
  for (let f = 0; f < 4; f++) {
    const a = yaw + (f * Math.PI) / 2, nx = Math.sin(a), nz = Math.cos(a), rx = Math.cos(a), rz = -Math.sin(a);
    const at = (u, v, d) => [x + rx * u * s + nx * (s / 2 + d), y + v * s, z + rz * u * s + nz * (s / 2 + d)];
    G.mat(panel, 0.35, 0, 0, T.WOOD, f * 0.2);
    G.quad(at(-0.38, -0.38, 0.03), at(0.38, -0.38, 0.03), at(0.38, 0.38, 0.03), at(-0.38, 0.38, 0.03), [nx, 0, nz]);
    G.mat(col, 0.2, 0, 0.12, T.PLASTIC, 0.1);
    for (const [u0, v0, u1, v1] of g) G.beam(at(u0, v0, 0.08), at(u1, v1, 0.08), s * 0.05, s * 0.05);
  }
}

export function buildSet(world, K, main, T0, B, clear) {
  const floor = world.floorY, hw = main.halfW;
  const ORDER = ['zigzag', 'blocks', 'funnel', 'xylo', 'wheel', 'rings'];
  const step = Math.max(6, Math.round(30 / main.ds)), gap = 6;
  let slot = 0;
  for (let i = Math.round(step / 2); i < main.N; i += step, slot++) {
    const free = [];
    const rx0 = main.rightX(i), rz0 = main.rightZ(i), fx = main.thx[i], fz = main.thz[i];
    for (const s of [-1, 1]) {
      const y = main.py[i] - 1, rx = rx0 * s, rz = rz0 * s;
      const cx = main.px[i] + rx * (hw + gap + 5.5), cz = main.pz[i] + rz * (hw + gap + 5.5);
      if (!clear(cx, cz, y, 8.5)) continue;
      free.push(s);
      const ox = main.px[i] + rx * (hw + gap), oz = main.pz[i] + rz * (hw + gap);
      const P = (x, h, z) => V(ox + rx * x + fx * z, y + h, oz + rz * x + fz * z);
      const k = slot * 2 + (s > 0 ? 1 : 0);
      const G = K.g(A, cx, cz);
      // the plate it stands on, on a post of its own
      G.mat(toy(k + 1), 0.2, 0, 0, T.PLASTIC, 0.5);
      G.lathe([cx, y, cz], [[0, -1.3], [6.6, -1.3], [8, -0.9], [8.2, -0.3], [8, 0], [0, 0]], { n: 24, smooth: false });
      post(G, cx, floor, y - 1.2, cz, 1.5, (k * 0.23) % 1);
      const kind = ORDER[(slot + (s > 0 ? 3 : 0)) % ORDER.length];
      PIECES[kind === 'blocks' && main.hide?.[i] ? 'rings' : kind](P, k, G, B, Math.atan2(-rz, rx));
    }
    // a wooden marble channel over the road
    if (slot % 3 === 1 && free.length === 2) {
      const j = i + Math.round(step / 2), s = slot % 2 ? 1 : -1;
      const ends = [-s, s].map((q) => main.point(j, q * (hw + gap + 1), 0, V()));
      if (!ends.every((e) => clear(e.x, e.z, main.py[j], 1))) continue;
      const G = K.g(A, ends[0].x, ends[0].z);
      const f = V(main.thx[j], 0, main.thz[j]);
      const path = [], c = [];
      for (let q = 0; q <= 14; q++) {
        const u = q / 14, p = ends[0].clone().lerp(ends[1], u);
        p.y = main.py[j] + 19 + 6 * (1 - (2 * u - 1) ** 2) - 6 * u;
        c.push(p);
        path.push(p.clone().setY(p.y + 1.15));
      }
      for (let q = 0; q < 14; q++) {
        const at = (p, z, h) => arr(p.clone().addScaledVector(f, z).setY(p.y + h));
        G.mat(PAINT.wood, 0.24, 0, 0, T.WOOD, (slot * 0.3) % 1);
        stave(G, at(c[q], 0, -0.2), at(c[q + 1], 0, -0.2), 1.3, 0.2);
        G.mat(toy(slot), 0.18, 0, 0, T.PLASTIC);
        for (const z of [-1.4, 1.4]) G.beam(at(c[q], z, 0.4), at(c[q + 1], z, 0.4), 0.2, 0.65);
      }
      for (const [e, h] of [[ends[0], 19], [ends[1], 13]]) post(G, e.x, floor, main.py[j] + h - 0.3, e.z, 1.1, 0.4);
      B.roll(path, 3, 10);
    }
  }
}
