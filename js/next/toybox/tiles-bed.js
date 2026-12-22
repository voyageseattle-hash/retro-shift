// What SLIDE FIFTEEN's puzzle was left among: pillows and a headboard, a teddy bear, the box's lid, the tile that was never
// in the box, blocks, marbles, crayons, and a string of warm bulbs round the frame. The same things in the same places as
// CLASSIC's (world/slideart.js), made of cloth, plush, wood and glass.

import * as THREE from '../../../vendor/three.js';
import { SIZE, FRAME } from '../../world/slidepuzzle.js';
import { M } from '../../world/shift.js';
import { arr } from '../geo.js';
import { T, PAINT, WORLD } from './kit.js';
import { STICK, grain, toyBlock } from './tiles-print.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;

// A smooth surface from a function of (i, j): four-cornered patches with the surface's own normals.
function sheet(G, nu, nv, P, flip = 1) {
  const N = (i, j) => {
    const a = P(i + 0.02, j), b = P(i - 0.02, j), c = P(i, j + 0.02), d = P(i, j - 0.02);
    return arr(a.sub(b).cross(c.sub(d)).multiplyScalar(flip).normalize());
  };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
    const q = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]];
    G.quad(...q.map(([a, b]) => arr(P(a, b))), q.map(([a, b]) => N(a, b)), q.map(([a, b]) => [a * 2.2, b * 2.2]));
  }
}
// A ball or an egg, turned by yaw.
function egg(G, c, rx, ry, rz, yaw = 0, n = 24, m = 14) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  sheet(G, n, m, (i, j) => {
    const th = Math.PI * Math.min(0.995, Math.max(0.005, j / m)), ph = (TAU * i) / n;
    const x = Math.sin(th) * Math.cos(ph) * rx, z = Math.sin(th) * Math.sin(ph) * rz;
    return V(c.x + x * cs + z * sn, c.y + Math.cos(th) * ry, c.z - x * sn + z * cs);
  }, 1);
}

function pillow(G, P, cx, y0, cz, hx, hz, h, yaw, paint) {
  const cs = Math.cos(yaw), sn = Math.sin(yaw), n = 18;
  const at = (u, v, up) => {
    const x = hx * u * (1 - 0.07 * v * v), z = hz * v * (1 - 0.07 * u * u);
    const full = Math.sqrt(Math.max(0, (1 - u ** 4) * (1 - v ** 4)));
    const crease = 0.05 * Math.sin(u * 9 + v * 4) * Math.sin(v * 7 - u * 3) * full;
    const y = h * (0.32 + (up ? 0.68 : -0.32) * full + (up ? crease : 0));
    return V(cx + x * cs + z * sn, y0 + y, cz - x * sn + z * cs);
  };
  const sq = (k) => { const t = (k / n) * 2 - 1; return Math.sign(t) * (1 - (1 - Math.min(1, Math.abs(t))) ** 1.5); };
  G.mat([0.60, 0.56, 0.50], 0.95, 0, 0, T.FELT, cz * 0.01);
  sheet(G, n, n, (i, j) => at(sq(i), sq(j), true), -1);
  sheet(G, n, n, (i, j) => at(sq(i), sq(j), false), 1);
  // the piping round its seam, in a world's colour
  const e = [];
  for (let s = 0; s < 4; s++) for (let k = 0; k < 12; k++) {
    const t = (k / 12) * 2 - 1;
    e.push(arr(at(...[[t, -1], [1, t], [-t, 1], [-1, -t]][s], true)));
  }
  P.mat(paint, 0.5, 0, 0.1, T.FELT);
  P.tube(e, 1.7, { n: 8, closed: true });
}

export function bed(rig, K, L, Q) {
  const w = rig.world, main = w.main, y = w.floorY;
  const lo = -FRAME.D - main.halfW, hi = SIZE + FRAME.D + main.halfW;
  const E = SIZE + FRAME.D + 110, W = SIZE - E;
  let s = 2020;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);

  // ---- the string of bulbs round the frame: turned posts with a brass cap, warm glass
  {
    const lat = main.halfW + 2.5, every = Math.max(8, Math.round(main.N / 66)), tops = [];
    for (let i = 0; i < main.N; i += every) {
      const p = main.point(i, lat, 0, V());
      const G = K.g(M.ALL, p.x, p.z);
      G.mat(PAINT.wood, 0.22, 0, 0, T.WOOD, (i * 0.07) % 1);
      G.lathe([p.x, p.y - 0.6, p.z], [[0.62, 0], [0.62, 1.2], [0.36, 1.7], [0.3, 4], [0.46, 5.6], [0.32, 6.3]], { n: 10 });
      G.mat(PAINT.brass, 0.18, 1, 0, T.METAL);
      G.lathe([p.x, p.y + 5.7, p.z], [[0.5, 0], [0.5, 0.35], [0.28, 0.7], [0, 0.95]], { n: 10 });
      tops.push(p.setY(p.y + 6.2));
    }
    tops.forEach((a, k) => {
      const b = tops[(k + 1) % tops.length], pts = [];
      for (let i = 0; i <= 7; i++) {
        const f = i / 7, p = a.clone().lerp(b, f);
        p.y -= 1.9 * 4 * f * (1 - f);
        pts.push(arr(p));
      }
      const G = K.g(M.ALL, a.x, a.z), H = L.g(M.ALL, a.x, a.z);
      G.mat([0.03, 0.05, 0.035], 0.6, 0, 0, T.RUBBER);
      G.tube(pts, 0.07, { n: 5 });
      for (let i = 1; i < 7; i++) {
        const [x, yy, z] = pts[i], c = [[1, 0.56, 0.18], [1, 0.74, 0.40], [1, 0.40, 0.12]][(k + i) % 3];
        G.mat(PAINT.brass, 0.3, 1, 0, T.METAL);
        G.lathe([x, yy - 0.42, z], [[0.2, 0], [0.2, 0.4]], { n: 6 });
        G.mat(c, 0.2, 0, 2.1, T.LAMP);
        G.lathe([x, yy - 1.3, z], [[0.02, 0], [0.34, 0.22], [0.38, 0.5], [0.2, 0.9]], { n: 8 });
        if (i % 2) H.halo?.([x, yy - 0.85, z], 2.6, c.map((q) => q * 0.42));
      }
    });
  }

  // ---- the headboard, along the wall end: turned posts, slats, an arched rail
  {
    const x = E - 9, z0 = W + 6, z1 = E - 6;
    const rise = (z) => 150 + 46 * Math.sin(((z - z0) / (z1 - z0)) * Math.PI);
    for (const z of [z0, (z0 + z1) / 2, z1]) {
      const G = K.g(M.ALL, x, z), top = rise(z) + 22;
      G.mat(PAINT.wood, 0.2, 0, 0, T.WOOD, 0.3);
      const n0 = G.n;
      G.lathe([x, y, z], [[11, 0], [11, 44], [8, 50], [10.5, 58], [8.5, 66], [9.5, top * 0.6], [8, top - 14], [11, top - 8], [11, top]], { n: 22 });
      grain(G, n0, 0.14, true);
      G.mat(PAINT.brass, 0.15, 1, 0, T.METAL);
      G.lathe([x, y + top, z], [[8, 0], [6, 2], [11, 9], [11.5, 13], [7, 20], [0, 23]], { n: 22 });
    }
    const n = 30;
    for (let i = 0; i < n; i++) {
      const z = z0 + ((z1 - z0) * (i + 0.5)) / n, h = rise(z) + 3, d = ((z1 - z0) / n) * 0.62;
      const G = K.g(M.ALL, x, z);
      G.mat(PAINT.wood, 0.22, 0, 0, T.WOOD, (i * 0.37) % 1);
      const n0 = G.n;
      G.box(x, y + (h + 28) / 2, z, 4.5, h - 28, d, 0, 0.8);
      grain(G, n0, 0.16, true);
      if (i % 3 === 1) {
        G.mat(PAINT.brass, 0.2, 1, 0, T.METAL);
        G.lathe([x - 2.2, y + 104, z], [[4.4, 0], [4.0, 0.8], [2.2, 1.4], [0, 1.6]], { n: 18, axis: [-1, 0, 0] });
      }
    }
    const fr = [];
    for (let i = 0; i <= 40; i++) { const z = z0 + ((z1 - z0) * i) / 40; fr.push({ p: [x, y + rise(z) + 4, z], s: [1, 0, 0], t: [0, 1, 0] }); }
    const G = K.g(M.ALL, x, SIZE / 2), n0 = G.n, sec = [[-6, -5], [-6, 2], [-3.5, 6], [3.5, 6], [6, 2], [6, -5]];
    G.sweep(fr, sec, { base: [PAINT.wood, 0.18, 0, 0, T.WOOD, 0.6] });
    G.mat(PAINT.wood, 0.2, 0, 0, T.WOOD, 0.8);
    G.box(x, y + 25, SIZE / 2, 9, 16, z1 - z0, 0, 1.5);
    grain(G, n0, 0.16);
  }

  // ---- two pillows against it, piped one in each world's colour
  pillow(K.g(M.ALL, hi, 82), K.g(M.R, hi, 82), hi + 50, y, 82, 36, 112, 44, 0.05, WORLD.red.paint);
  pillow(K.g(M.ALL, hi, 322), K.g(M.B, hi, 322), hi + 48, y, 322, 36, 108, 48, -0.07, WORLD.blue.paint);

  // ---- the teddy bear, sat at the corner, looking over the board
  {
    const bx = W + 62, bz = W + 62, u = 1.3, yaw = Math.PI / 4, cs = Math.cos(yaw), sn = Math.sin(yaw);
    const G = K.g(M.ALL, bx, bz);
    const at = (x, yy, z) => V(bx + (x * cs + z * sn) * u, y + yy * u, bz + (-x * sn + z * cs) * u);
    const FUR = [0.46, 0.21, 0.065], PAD = [0.70, 0.52, 0.32];
    const ball = (x, yy, z, rx, ry, rz, col, n = 26) => { G.mat(col, 0.95, 0, 0, T.FELT, (x + yy) * 0.01); egg(G, at(x, yy, z), rx * u, ry * u, rz * u, yaw, n, 14); };
    ball(0, 33, 0, 29, 34, 25, FUR, 34);
    ball(0, 31, 6.5, 19, 23, 20.5, PAD);
    ball(0, 84, 2, 22, 20, 20, FUR, 34);
    ball(0, 78, 19, 10, 8, 8, PAD);
    for (const k of [-1, 1]) {
      ball(k * 17, 102, 0, 8.5, 8.5, 4.5, FUR);
      ball(k * 17, 102, 2.2, 5.4, 5.4, 3.2, PAD, 16);
      ball(k * 32, 46, 9, 9, 21, 10, FUR);
      ball(k * 18, 10, 30, 11.5, 11, 21, FUR);
      ball(k * 18, 10, 46, 8, 8, 6, PAD, 18);
      G.mat([0.012, 0.008, 0.006], 0.04, 0, 0, T.PLASTIC);
      const e = at(k * 8.4, 88.5, 20.4);
      G.sphere(e.x, e.y, e.z, 2.5, 16);
    }
    G.mat([0.05, 0.02, 0.015], 0.25, 0, 0, T.PLASTIC);
    egg(G, at(0, 81.5, 26), 3.8 * u, 2.6 * u, 2.4 * u, yaw, 16, 10);
    const sm = [];
    for (let i = 0; i <= 10; i++) { const a = Math.PI * (1.12 + (0.76 * i) / 10); sm.push(arr(at(Math.cos(a) * 5.4, 77.4 + Math.sin(a) * 3.6, 27.4 - Math.abs(Math.cos(a)) * 2.1))); }
    G.tube(sm, 0.45, { n: 6 });
    // a stitched seam down the tummy, and a bow, half in each world
    const st = [];
    for (let i = 0; i <= 12; i++) { const a = -0.9 + (i / 12) * 1.8; st.push(arr(at(0, 31 + Math.sin(a) * 22.6, 6.8 + Math.cos(a) * 20.4))); }
    G.tube(st, 0.35, { n: 5 });
    for (const [k, mask, C] of [[-1, M.R, WORLD.red], [1, M.B, WORLD.blue]]) {
      const B = K.g(mask, bx, bz);
      B.mat(C.paint, 0.5, 0, 0.06, T.FELT);
      sheet(B, 14, 10, (i, j) => {
        const f = i / 14, a = (j / 10) * TAU, r = 1.4 + 6.4 * f ** 0.8 * (f > 0.86 ? 1 - ((f - 0.86) / 0.14) * 0.35 : 1);
        return at(k * (1 + f * 16), 64 + Math.sin(a) * r, 22 + Math.cos(a) * r * 0.42);
      }, k);
      egg(B, at(k * 1.2, 64, 23), 2.2 * u, 3.2 * u, 2.6 * u, yaw, 12, 8);
    }
  }

  // ---- the puzzle's box lid, propped up at the far corner: board, a printed label, the puzzle as the box shows it
  {
    const x0 = hi - 86, x1 = E - 12, zb = lo - 52, lean = 40, tall = 112, cx = (x0 + x1) / 2;
    const P = (u, v, o = 0) => V(x0 + (x1 - x0) * u, y + tall * v + o * 0.34, zb - lean * v + o * 0.94);
    const G = K.g(M.ALL, cx, zb);
    const plate = (u0, v0, u1, v1, o0, o1) => {
      const f = [P(u0, v0, o1), P(u1, v0, o1), P(u1, v1, o1), P(u0, v1, o1)].map(arr), b = [P(u0, v0, o0), P(u1, v0, o0), P(u1, v1, o0), P(u0, v1, o0)].map(arr);
      G.quad(...f);
      G.quad(...b);
      for (let i = 0; i < 4; i++) G.quad(f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]);
    };
    G.mat([0.23, 0.035, 0.07], 0.7, 0, 0, T.CARD, 0.35, 1.4);
    plate(0, 0, 1, 1, -1.2, 0);
    G.mat([0.60, 0.50, 0.33], 0.7, 0, 0, T.CARD, 0.1, 1);
    for (const r of [[-0.012, -0.01, 0.0, 1.01], [1, -0.01, 1.012, 1.01], [0, -0.01, 1, 0.006], [0, 0.994, 1, 1.01]]) plate(...r, -1.2, 9);
    Q.quad(P(0.06, 0.66, 0.3), P(0.94, 0.66, 0.3), P(0.94, 0.93, 0.3), P(0.06, 0.93, 0.3), STICK.label);
    for (let c = 0; c < 15; c++) {
      const u0 = 0.3 + (c % 4) * 0.1, v1 = 0.6 - (c >> 2) * 0.135;
      Q.quad(P(u0 + 0.006, v1 - 0.127, 0.4), P(u0 + 0.094, v1 - 0.127, 0.4), P(u0 + 0.094, v1 - 0.008, 0.4), P(u0 + 0.006, v1 - 0.008, 0.4), STICK.num(c + 1));
    }
    G.mat(PAINT.wood, 0.4, 0, 0, T.WOOD, 0.2);
    for (const u of [0.2, 0.8]) G.beam(arr(P(u, 0.8, -1.4)), [x0 + (x1 - x0) * u, y, zb - lean - 30], 1.6);
  }

  // ---- the sixteenth tile, propped by the W side
  {
    const x0 = lo - 74, x1 = lo - 20, z0 = 292, G = K.g(M.ALL, x0, z0);
    const P = (u, v, o = 0) => V(x0 + (x1 - x0) * u, y + 1.6 + 50 * v + o * 0.37, z0 + 20 * v - o * 0.93);
    const slab = (r0, r1, o0, o1, mat) => {
      G.mat(...mat);
      const c = (o) => [P(r0, r0, o), P(r1, r0, o), P(r1, r1, o), P(r0, r1, o)].map(arr), f = c(o1), b = c(o0);
      G.quad(...f);
      G.quad(...b);
      for (let i = 0; i < 4; i++) G.quad(f[i], f[(i + 1) % 4], b[(i + 1) % 4], b[i]);
    };
    slab(0, 1, -4.4, -1.6, [PAINT.wood, 0.25, 0, 0, T.WOOD, 0.4]);
    slab(0, 1, -1.5, -0.1, [PAINT.chrome, 0.13, 1, 0, T.METAL, 0.2]);
    slab(0.04, 0.96, -0.1, 0.25, [[0.62, 0.56, 0.44], 0.14, 0, 0, T.PLASTIC]);
    Q.quad(P(0.88, 0.12, 0.4), P(0.12, 0.12, 0.4), P(0.12, 0.88, 0.4), P(0.88, 0.88, 0.4), STICK.num(16));
    toyBlock(K.g(M.B, x0, z0), Q, (x0 + x1) / 2 + 6, y, z0 + 38, 26, 0.3, null, WORLD.blue.paint);
  }

  // ---- alphabet blocks, singly and in stacks (the same walk round the bed as CLASSIC's)
  const stack = (x, z, sizes, k) => {
    let yy = y, yaw = rnd() * 1.2;
    sizes.forEach((sz, i) => {
      const kind = (k + i) % 3, mask = kind === 0 ? M.ALL : kind === 1 ? M.R : M.B;
      const paint = kind === 0 ? [PAINT.yellow, PAINT.mint, PAINT.wood][(k + i) % 3] : kind === 1 ? WORLD.red.paint : WORLD.blue.paint;
      const G = K.g(mask, x, z);
      toyBlock(G, Q, x, yy, z, sz, yaw, kind === 0 ? STICK.glyph((k * 3 + i) % 8) : null, paint);
      if (kind) {
        // (a world's own block carries no sticker, since those are neutral: a raised disc in its trim)
        const C = kind === 1 ? WORLD.red : WORLD.blue;
        G.mat(C.trim, 0.2, 1, 0, T.METAL);
        for (let q = 0; q < 4; q++) {
          const a = yaw + (q * Math.PI) / 2, ax = [Math.sin(a), 0, Math.cos(a)];
          G.lathe([x + ax[0] * sz * 0.5, yy + sz / 2, z + ax[2] * sz * 0.5], [[sz * 0.3, 0], [sz * 0.28, sz * 0.03], [sz * 0.2, sz * 0.035], [sz * 0.17, 0.02 * sz]], { n: 22, axis: ax });
        }
      }
      yy += sz;
      yaw += 0.35 + rnd() * 0.5;
    });
  };
  stack(W + 58, E - 58, [44, 36, 30, 24], 0);
  stack(W + 112, E - 44, [34, 26], 1);
  stack(W + 40, E - 118, [30], 2);
  let k = 3;
  const sizes = () => (rnd() < 0.45 ? [30 + rnd() * 8, 22 + rnd() * 6] : [26 + rnd() * 12]);
  for (let x = 60; x < SIZE - 10; x += 62 + rnd() * 26) stack(x, hi + 34 + rnd() * 44, sizes(), k++);
  for (let x = 40; x < SIZE - 110; x += 62 + rnd() * 26) stack(x, lo - 34 - rnd() * 44, sizes(), k++);
  for (let z = 20; z < 250; z += 66 + rnd() * 24) stack(lo - 36 - rnd() * 40, z, sizes(), k++);

  // ---- marbles and crayons by the frame's foot
  for (let i = 0; i < 26; i++) {
    const side = i % 3, t = rnd(), off = 9 + rnd() * 16;
    const [x, z] = side === 0 ? [20 + t * 380, hi + off] : side === 1 ? [20 + t * 330, lo - off] : [lo - off, 10 + t * 380];
    const red = i % 2, C = red ? WORLD.red : WORLD.blue, G = K.g(red ? M.R : M.B, x, z);
    if (i % 4 === 3) {
      const len = 52 + rnd() * 26, a = rnd() * TAU, d = [Math.sin(a), 0, Math.cos(a)], r = 4.2;
      const p = [x - (d[0] * len) / 2, y + r, z - (d[2] * len) / 2];
      G.mat(C.paint, 0.45, 0, 0, T.PLASTIC);
      G.lathe(p, [[0, 0], [r, 0.3], [r, len * 0.84], [r * 0.75, len * 0.86], [1, len * 0.99], [0, len]], { axis: d, n: 16, smooth: false });
      G.mat(C.pale, 0.8, 0, 0, T.CARD, 0.3, 0.8);
      G.lathe(p, [[r * 1.05, len * 0.18], [r * 1.05, len * 0.74]], { axis: d, n: 16 });
    } else {
      const r = 6 + rnd() * 7;
      rnd();
      G.mat(C.pale, 0.03, 0, 0, T.MARBLE, i * 0.17);
      G.sphere(x, y + r, z, r, 26);
    }
  }
}
