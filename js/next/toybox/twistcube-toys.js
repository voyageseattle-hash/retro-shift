// The toys that stand on QUARTER TURN's cube: the same on every face, each on the cubie under it, so they ride its turns.
// Built once in a face's own space (x across, z along, y out of the face), then stamped on all six.

import { M } from '../../world/shift.js';
import { ToyGeo, T, PAINT, paintOf } from './kit.js';

const TAU = Math.PI * 2;
// the cube's colours, less the other world's
const STUDS = (mask) => (mask === M.R ? [PAINT.white, PAINT.coral, PAINT.yellow, PAINT.brass] : [PAINT.white, PAINT.sky, PAINT.yellow, PAINT.mint]);
const GOLD = [1, 0.56, 0.08];

export function faceToys({ S, R, D, HALF_W: HW, roadClear }) {
  const out = [];
  const cellOf = (a) => (a < -S / 2 ? -1 : a > S / 2 ? 1 : 0);
  const at = (u, v, mask) => {
    const cu = cellOf(u), cv = cellOf(v);
    let c = out.find((o) => o.cu === cu && o.cv === cv && o.mask === mask);
    if (!c) out.push((c = { cu, cv, mask, geo: new ToyGeo() }));
    return c.geo;
  };
  const worldOf = (k) => (k % 2 ? M.B : M.R);
  // a lantern: a glass bulb in a brass cage
  const lantern = (u, v, h, r, mask = M.ALL) => {
    const G = at(u, v, mask);
    G.mat(GOLD, 0.1, 0, 2.1, T.LAMP);
    G.lathe([u, h, v], [[0, -r], [r * 0.72, -r * 0.62], [r, 0], [r * 0.72, r * 0.62], [0, r]], { n: 12 });
    G.mat(PAINT.brass, 0.18, 1, 0, T.METAL);
    for (const s of [-1, 1]) G.lathe([u, h + s * r * 0.92, v], [[r * 0.62, -s * 0.12 * r], [r * 0.4, s * 0.3 * r], [0, s * 0.5 * r]], { n: 12 });
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * TAU + 0.4, c = Math.cos(a) * r * 1.08, s = Math.sin(a) * r * 1.08;
      G.tube([[u + c * 0.5, h - r * 0.9, v + s * 0.5], [u + c, h, v + s], [u + c * 0.5, h + r * 0.9, v + s * 0.5]], r * 0.07, { n: 5 });
    }
  };

  // ---- one toy on each corner sticker, out beyond the roundabout
  for (let k = 0; k < 4; k++) {
    const u = (k === 0 || k === 3 ? 1 : -1) * 103, v = (k < 2 ? 1 : -1) * 103;
    const mask = worldOf(k), L = paintOf(mask);
    const G = at(u, v, mask), Y = G; // (all of a toy goes with its world: no loose rings left hanging in the other)
    G.mat(L.deep, 0.2, 0, 0, T.PLASTIC);
    G.lathe([u, 0, v], [[20, 0], [20, 1], [19, 1.8], [0, 1.8]], { n: 32 });
    G.mat(L.light, 0.3, 0, 1.8, T.LAMP);
    G.lathe([u, 0, v], [[19.6, 1.5], [19.4, 2.0], [18.8, 1.95]], { n: 32 });
    if (k === 0) {
      // a ring stacker
      G.mat(L.trim, 0.2, 1, 0, T.METAL);
      G.lathe([u, 0, v], [[2.6, 1.5], [2.2, 31], [1.2, 33]], { n: 14 });
      [[16, 4.6], [13.5, 10], [11, 15.4], [8.5, 20.8], [6, 26]].forEach(([r, h], i) => {
        const Q = i % 2 ? Y : G;
        Q.mat(i % 2 ? PAINT.yellow : i === 2 ? L.pale : L.paint, 0.12, 0, 0, T.PLASTIC);
        const w = 2.65;
        Q.lathe([u, h, v], Array.from({ length: 9 }, (_, q) => { const a = -Math.PI / 2 + (q / 8) * Math.PI; return [r - w + Math.cos(a) * w, Math.sin(a) * w]; }), { n: 28 });
        Q.lathe([u, h, v], [[r - w, w], [2.4, w * 0.8]], { n: 28 });
        Q.lathe([u, h, v], [[2.4, -w * 0.8], [r - w, -w]], { n: 28 });
      });
      lantern(u, v, 35, 2.2, mask);
    } else if (k === 1) {
      // building blocks, each turned a little on the one under it
      let h = 1.8;
      [[20, 0], [15, 0.4], [10.5, 0.8], [6.5, 0.2]].forEach(([w, rot], i) => {
        const Q = i % 2 ? Y : G, t = w * 0.8;
        Q.mat(i % 2 ? PAINT.yellow : i ? L.pale : L.paint, 0.16, 0, 0, T.PLASTIC);
        Q.box(u, h + t / 2, v, w, t - 0.15, w, rot, w * 0.05);
        // studs, and a round window of the other tone on each side
        if (i < 3) for (const a of [-1, 1]) for (const b of [-1, 1]) {
          const x = a * w * 0.27, z = b * w * 0.27, c = Math.cos(rot), s = Math.sin(rot);
          if (Math.abs(a) && w > 12) Q.lathe([u + x * c + z * s, h + t - 0.1, v - x * s + z * c], [[w * 0.1, 0], [w * 0.1, 0.9], [0, 0.9]], { n: 12, smooth: false });
        }
        Q.mat(i % 2 ? PAINT.white : L.trim, 0.2, i % 2 ? 0 : 1, 0, i % 2 ? T.PLASTIC : T.METAL);
        for (let q = 0; q < 4; q++) {
          const a = rot + (q * Math.PI) / 2, n = [Math.sin(a), 0, Math.cos(a)];
          Q.lathe([u + n[0] * w * 0.5, h + t / 2, v + n[2] * w * 0.5], [[t * 0.3, -0.1], [t * 0.3, 0.25], [t * 0.22, 0.3], [t * 0.2, 0.05], [0, 0.05]], { axis: n, n: 16 });
        }
        h += t;
      });
      lantern(u, v, h + 3, 2, mask);
    } else if (k === 2) {
      // a maypole of pennants
      G.mat(L.trim, 0.2, 1, 0, T.METAL);
      G.lathe([u, 0, v], [[2.4, 1.5], [1.1, 5], [0.8, 36]], { n: 12 });
      lantern(u, v, 38, 2.2, mask);
      for (let j = 0; j < 4; j++) {
        const a = Math.PI / 4 + (j * Math.PI) / 2, ex = u + Math.cos(a) * 24, ez = v + Math.sin(a) * 24;
        const p = (t) => [u + (ex - u) * t, 34 - 33 * t - Math.sin(t * Math.PI) * 2.2, v + (ez - v) * t];
        Y.mat(PAINT.cream, 0.6, 0, 0, T.FELT);
        Y.tube([0, 0.2, 0.4, 0.6, 0.8, 1].map(p), 0.16, { n: 5 });
        Y.mat(PAINT.brass, 0.2, 1, 0, T.METAL);
        Y.lathe([ex, 0, ez], [[1.2, 0], [1, 1.4], [0, 1.8]], { n: 10 });
        for (let f = 1; f <= 6; f++) {
          const t0 = f / 7.6, t1 = t0 + 0.1, a0 = p(t0), a1 = p(t1), m = p((t0 + t1) / 2);
          const Q = f % 2 ? G : Y;
          Q.mat(f % 2 ? L.paint : PAINT.yellow, 0.8, 0, 0.12, T.FELT);
          Q.tri(a0, a1, [m[0], m[1] - 4.4, m[2]], null, [[0, 0], [3, 0], [1.5, 4]]);
        }
      }
    } else {
      // a spring, standing on end
      const pts = [];
      for (let j = 0; j <= 112; j++) { const a = (j / 16) * TAU; pts.push([u + Math.cos(a) * 11, 2.6 + j * 0.285, v + Math.sin(a) * 11]); }
      G.mat(PAINT.chrome, 0.1, 1, 0, T.METAL);
      G.tube(pts, 0.85, { n: 7 });
      G.mat(L.paint, 0.15, 0, 0, T.PLASTIC);
      G.lathe([u, 34.4, v], [[0, 0], [12.4, 0], [12.8, 0.8], [12.2, 1.8], [0, 2]], { n: 28 });
      G.lathe([u, 1.8, v], [[13, 0], [13, 1.4], [9, 1.8]], { n: 28 });
      lantern(u, v, 38.6, 2, mask);
    }
  }

  // ---- an arch over the two lanes at every edge, a lantern over each lane
  for (let k = 0; k < 4; k++) {
    const c = Math.round(Math.cos((k * Math.PI) / 2)), sn = Math.round(Math.sin((k * Math.PI) / 2));
    const X = (lat, rad, h) => [lat * c - rad * sn, h, lat * sn + rad * c];
    const mask = worldOf(k), L = paintOf(mask), RAD = 121, TOP = 13;
    const o = X(0, 100, 0), G = at(o[0], o[2], mask), Y = G;
    const yaw = -(k * Math.PI) / 2;
    for (const lat of [-38, 0, 38]) {
      const p = X(lat, RAD, 0);
      G.mat(L.paint, 0.14, 0, 0, T.PLASTIC);
      G.lathe(p, [[2.7, 0], [2.7, 0.9], [1.9, 1.6], [1.0, 2.6], [0.85, 6], [0.85, TOP - 1]], { n: 14 });
      G.mat(L.trim, 0.16, 1, 0, T.METAL);
      for (const h of [3.0, TOP - 2.6]) G.lathe([p[0], h, p[2]], [[0.95, 0], [1.3, 0.3], [0.95, 0.6]], { n: 14 });
      Y.mat(PAINT.brass, 0.18, 1, 0, T.METAL);
      Y.sphere(p[0], TOP + 3.3, p[2], 0.95, 12);
    }
    const b = X(0, RAD, TOP + 0.6);
    G.mat(L.paint, 0.14, 0, 0, T.PLASTIC);
    G.box(b[0], b[1], b[2], 79, 3.2, 2.0, yaw, 0.4);
    G.mat(L.light, 0.3, 0, 2.1, T.LAMP);
    for (const s of [-1, 1]) { const q = X(0, RAD + s * 1.02, TOP - 0.7); G.box(q[0], q[1], q[2], 76, 0.28, 0.1, yaw, 0.02); }
    // the six colours along it, as enamel studs
    for (let j = 0; j < 12; j++) {
      const q = X(-33 + j * 6, RAD, TOP + 0.9);
      Y.mat(STUDS(mask)[j % 4], 0.1, 0, 0.18, T.PLASTIC);
      Y.box(q[0], q[1], q[2], 3.7, 1.9, 2.5, yaw, 0.35);
    }
    for (const lat of [-D, D]) {
      const p = X(lat, RAD, 0);
      Y.mat(PAINT.brass, 0.2, 1, 0, T.METAL);
      Y.beam([p[0], 10.5, p[2]], [p[0], TOP - 0.8, p[2]], 0.12);
      lantern(p[0], p[2], 9, 1.3, mask);
    }
  }

  // ---- arrow boards: the red world's outside the bend, the blue world's inside it
  for (const [rad, mask, n, sign] of [[R + HW + 2.8, M.R, 32, 1], [R - HW - 2.8, M.B, 24, -1]]) {
    const L = paintOf(mask);
    for (let j = 0; j < n; j++) {
      const a = ((j + 0.5) / n) * TAU, u = Math.cos(a) * rad, v = Math.sin(a) * rad;
      if (!roadClear(u, v, HW + 2.4)) continue;
      if (sign < 0 && [u, v].some((w) => Math.abs(Math.abs(w) - D) < 10.5)) continue;
      const G = at(u, v, mask), tx = -Math.sin(a), tz = Math.cos(a), nx = Math.cos(a), nz = Math.sin(a);
      const B = (along, h, o = 0) => [u + tx * along + nx * o, h, v + tz * along + nz * o];
      G.mat(L.trim, 0.2, 1, 0, T.METAL);
      G.lathe([u, 0, v], [[0.9, 0], [0.75, 0.5], [0.22, 0.8], [0.22, 3.2]], { n: 10 });
      const yaw = Math.atan2(nx, nz);
      G.mat(L.deep, 0.22, 0, 0, T.PLASTIC);
      G.box(u, 4.95, v, 5.2, 3.9, 0.42, yaw, 0.12);
      G.mat(L.trim, 0.2, 1, 0, T.METAL);
      for (const h of [3.0, 6.9]) G.box(u, h, v, 5.4, 0.18, 0.55, yaw, 0.04);
      G.mat(L.light, 0.3, 0, 2.1, T.LAMP);
      for (const o of [-0.25, 0.25]) for (const e of [-1, 1]) G.quad(B(-1.9, 4.95 + e * 1.5, o), B(-0.5, 4.95 + e * 1.5, o), B(1.9, 4.95, o), B(0.5, 4.95, o), [nx * Math.sign(o), 0, nz * Math.sign(o)]);
    }
  }

  // ---- the hub: the spindle's cap in the middle of every face
  {
    const G = at(0, 0, M.ALL);
    G.mat(PAINT.chrome, 0.1, 1, 0, T.METAL);
    G.lathe([0, 0, 0], [[11.5, 0], [11.5, 1.4], [10.6, 2.4], [8.4, 2.6]], { n: 36 });
    G.mat(PAINT.violet, 0.1, 0, 0.1, T.CANDY);
    G.lathe([0, 0, 0], [[8.4, 2.6], [8.2, 4.6], [6.8, 5.6], [5.6, 5.8]], { n: 32 });
    G.mat(PAINT.brass, 0.14, 1, 0, T.METAL);
    G.lathe([0, 0, 0], [[5.6, 5.8], [5.4, 8.2], [3.4, 9.0], [1.4, 9.4], [1.0, 13.4]], { n: 28 });
    G.mat(GOLD, 0.2, 0, 1.8, T.LAMP);
    G.lathe([0, 0, 0], [[8.7, 2.5], [8.75, 2.9], [8.35, 3.0]], { n: 32 });
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * TAU;
      G.mat(PAINT.steel, 0.25, 1, 0, T.METAL);
      G.lathe([Math.cos(a) * 9.8, 2.3, Math.sin(a) * 9.8], [[0.7, 0], [0.7, 0.45], [0, 0.6]], { n: 6, smooth: false });
    }
    lantern(0, 0, 15.6, 2.4, M.ALL);
  }
  return out;
}

// Copies a canonical piece onto face F (n out, eu and ev across it) of a cube of half size H.
export function stampToys(dst, src, F, H) {
  const ST = 17, a = src.a, n = src.n;
  const need = (dst.n + n) * ST;
  if (need > dst.a.length) {
    const b = new Float32Array(need * 1.5 | 0);
    b.set(dst.a.subarray(0, dst.n * ST));
    dst.a = b;
  }
  const b = dst.a, E = F.eu.toArray(), N = F.n.toArray(), W = F.ev.toArray();
  for (let i = 0, o = dst.n * ST; i < n; i++, o += ST) {
    const s = i * ST;
    for (let q = 0; q < 3; q++) {
      b[o + q] = a[s] * E[q] + (a[s + 1] + H + 0.1) * N[q] + a[s + 2] * W[q];
      b[o + 3 + q] = a[s + 3] * E[q] + a[s + 4] * N[q] + a[s + 5] * W[q];
    }
    for (let q = 6; q < ST; q++) b[o + q] = a[s + q];
  }
  dst.n += n;
}
