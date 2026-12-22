// ECHO RUINS in NEXT GEN (what each entry does: next/courses.js). What's left of something enormous that once stood in both
// worlds: triumphal arches over the road, colonnades beside it, stairs that climb to nothing, a great gate in the sea. Each
// ruin is broken, and the other world holds the part that's missing: RED has it in basalt and bronze with embers in the
// cracks, BLUE in marble and glass. With both worlds open the two halves make the whole thing again.

import * as THREE from '../../../vendor/three.js';
import { M } from '../../world/shift.js';
import { WAVE } from '../../world/fx.js';
import { NEXT, SKY_GLSL } from '../shade.js';
import { LOOK, arr } from '../geo.js';
import { Quarry, S, chunk, dice } from './ruins-stone.js';

const TAU = Math.PI * 2;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const flute = (n, dip = 0.88) => Array.from({ length: n * 2 }, (_, k) => { const a = (k / (n * 2)) * TAU, r = k % 2 ? dip : 1; return [Math.cos(a) * r, Math.sin(a) * r]; });
const gon = (n, r = 1, off = 0) => Array.from({ length: n }, (_, k) => [Math.cos(((k + off) / n) * TAU) * r, Math.sin(((k + off) / n) * TAU) * r]);
const SHAFT = flute(11), ROUND = gon(20), OCT = gon(8, 1, 0.5);
const other = (m) => (m === M.R ? M.B : M.R);

// ------------------------------------------------------------------ keeping off the roads
// Is an upright post of radius r from y0 to y1 clear of every road (with headroom over it and the deck under it)?
function free(world, x, z, r, y0 = -1e9, y1 = 1e9) {
  for (const p of world.paths) {
    const R = (p.halfW + 3 + r) ** 2;
    for (let i = 0; i < p.N; i += 2) {
      if ((p.px[i] - x) ** 2 + (p.pz[i] - z) ** 2 < R && p.py[i] + 11 > y0 && p.py[i] - 4 < y1) return false;
    }
  }
  return true;
}
// Something big and solid, for the chase camera to keep out of (race.js boom).
const solid = (world, mask, cx, cy, cz, w, h, d, yaw = 0) => world.layers.solids.push({ mask, cx, cy, cz, hw: w / 2, hh: h / 2, hd: d / 2, cs: Math.cos(yaw), sn: Math.sin(yaw) });

// ------------------------------------------------------------------ the pieces
const mat = (G, name, kind, live = 0, rough = 0.78, metal = 0, seed = 0, k = 1) => G.mat(G.w[name].map((c) => c * k), rough, metal, live, kind, seed);

// Rubble heaped at a foot.
function rubble(G, x, y, z, r, n, rnd, live = 0.5) {
  for (let k = 0; k < n; k++) {
    const a = rnd() * TAU, d = r * Math.sqrt(rnd()), s = 1.2 + rnd() ** 2 * 4.2;
    mat(G, rnd() < 0.7 ? 'stone' : 'dark', rnd() < 0.4 ? S.BREAK : S.PLAIN, live, 0.8, 0, rnd());
    chunk(G, x + Math.cos(a) * d, y + s * 0.25, z + Math.sin(a) * d, s * 1.3, s * 0.8, s, rnd);
  }
}

// A torn end: a cluster of broken blocks with the light of the stone's own world in them. dir: which way it broke off.
function tear(G, p, dir, w, h, d, n, rnd, live = 1.0) {
  for (let k = 0; k < n; k++) {
    const s = 0.35 + rnd() * 0.5;
    const e = (rnd() - 0.25) * h;
    mat(G, rnd() < 0.5 ? 'stone' : 'dark', S.BREAK, live, 0.85, 0, rnd(), 0.9);
    chunk(G, p[0] + dir[0] * e + (rnd() - 0.5) * w * 0.7, p[1] + dir[1] * e + (rnd() - 0.5) * Math.min(w, d) * 0.4, p[2] + dir[2] * e + (rnd() - 0.5) * d * 0.7, w * s, h * (0.5 + rnd() * 0.6), d * s, rnd);
  }
}

// A stretch of fluted column from y0 to y1, of one whole that would stand from b0 to b1. foot/head: with its base or capital.
function column(G, x, z, r, y0, y1, b0, b1, rnd, { foot = false, head = false, torn = 0 } = {}) {
  const n = Math.max(1, Math.round((y1 - y0) / 12));
  const seed = rnd();
  const at = (y) => 1 - 0.17 * Math.max(0, (y - b0) / (b1 - b0)) ** 1.6; // (it narrows upward, as they do)
  for (let k = 0; k < n; k++) {
    const a = y0 + ((y1 - y0) * k) / n, b = y0 + ((y1 - y0) * (k + 1)) / n;
    const off = 0.05 * r;
    mat(G, 'stone', S.PLAIN, 0.8, 0.7, 0, seed + k * 0.07, 0.85 + 0.3 * rnd());
    G.prism(x + (rnd() - 0.5) * off, z + (rnd() - 0.5) * off, SHAFT.map(([p, q]) => [p * r, q * r]), a + 0.05, b - 0.05, { s0: at(a), s1: at(b), a0: k * 0.03, cap: k === n - 1 || (k === 0 && torn < 0) });
  }
  if (foot) {
    mat(G, 'stone', S.ASHLAR, 0.5, 0.75, 0, seed);
    G.box(x, b0 - 0.9, z, r * 3.1, 1.8, r * 3.1, 0, 0.18);
    G.prism(x, z, ROUND.map(([p, q]) => [p * r, q * r]), b0, b0 + 0.9, { s0: 1.36, s1: 1.12, smooth: true });
  }
  if (head) {
    const s = at(b1);
    mat(G, 'metal', S.BRONZE, 0, 0.42, 0.85, seed);
    G.prism(x, z, ROUND.map(([p, q]) => [p * r, q * r]), y1 - 0.2, y1 + 0.5, { s0: s * 1.1, s1: s * 1.1, smooth: true });
    mat(G, 'stone', S.PLAIN, 0.4, 0.7, 0, seed);
    G.prism(x, z, ROUND.map(([p, q]) => [p * r, q * r]), y1 + 0.5, y1 + 2.2, { s0: s * 1.02, s1: s * 1.5, smooth: true });
    G.box(x, y1 + 2.7, z, r * 2.9, 1.0, r * 2.9, 0, 0.12);
  }
  if (torn) tear(G, [x, torn > 0 ? y1 : y0, z], [0, torn, 0], r * 1.7, r * 1.1, r * 1.7, 5, rnd, 1.2);
}

// One wedge-shaped block of an arch, from angle a0 to a1; half thickness t outward from radius r, half width b along the axis.
function voussoir(G, c, u, v, w, r, a0, a1, t, b, look, groove = null) {
  const fr = [a0, a1].map((a) => {
    const d = [u.x * Math.cos(a) + v.x * Math.sin(a), u.y * Math.cos(a) + v.y * Math.sin(a), u.z * Math.cos(a) + v.z * Math.sin(a)];
    return { p: [c.x + d[0] * r, c.y + d[1] * r, c.z + d[2] * r], s: d, t: w };
  });
  // an archivolt: three fasciae stepping out, a heavy moulding round the back
  const T = t, B = b;
  const sec = [[-T, -B * 0.74], [-T, B * 0.74], [-T * 0.35, B * 0.78], [-T * 0.35, B * 0.94], [T * 0.6, B * 0.94], [T * 0.75, B * 1.12], [T, B * 1.12], [T, -B * 1.12], [T * 0.75, -B * 1.12], [T * 0.6, -B * 0.94], [-T * 0.35, -B * 0.94], [-T * 0.35, -B * 0.78]];
  G.sweep(fr, sec, { base: look });
  if (groove) {
    // light let into the inner face
    const e = Math.min(0.22, B * 0.07), pt = (f, q) => [0, 1, 2].map((k) => f.p[k] - f.s[k] * (T + 0.05) + f.t[k] * q);
    G.mat(...groove);
    G.quad(pt(fr[0], -e), pt(fr[0], e), pt(fr[1], e), pt(fr[1], -e), fr[0].s.map((x) => -x));
  }
}

// Which world holds each block of a round: `split` round it, with a ragged edge. Returns cb(k, mask, distance to a break).
const lookOf = (G, name, kind, live, rough, metal, seed, k = 1) => [G.w[name].map((c) => c * k), rough, metal, live, kind, seed];

// ------------------------------------------------------------------ the arches over the road
function greatArch(world, Q, i, mask, r, rnd) {
  const main = world.main;
  const c = main.point(i, 0, 5, V());
  const u = V(main.rightX(i), 0, main.rightZ(i));
  const w = arr(V().crossVectors(u, UP).normalize());
  const yaw = Math.atan2(main.thx[i], main.thz[i]);
  const t = 2.1 + r * 0.035, b = 3.0 + rnd() * 0.8;
  const R = r + t;
  const P = (a) => [c.x + u.x * Math.cos(a) * R, c.y + Math.sin(a) * R, c.z + u.z * Math.cos(a) * R];
  // it has to miss every other road
  for (const s of [1, -1]) if (!free(world, c.x + u.x * s * R, c.z + u.z * s * R, t + 2.5, world.floorY, c.y + 6)) return false;
  for (let k = 1; k < 16; k++) { const p = P((k / 16) * Math.PI); if (!free2(world, p, t + 2)) return false; }
  const n = Math.round((Math.PI * R) / 4.4);
  const cut = 0.36 + rnd() * 0.28; // where the two halves meet
  const seed = rnd();
  for (let k = 0; k < n; k++) {
    const a0 = (k / n) * Math.PI + 0.0025, a1 = ((k + 1) / n) * Math.PI - 0.0025;
    const e = (k + 0.5) / n - cut + (rnd() - 0.5) * 0.05;
    const mk = e < 0 ? mask : other(mask);
    const mid = P((a0 + a1) / 2);
    const G = Q.g(mk, c.x, c.z);
    const near = Math.abs(e) * n;
    const key = k === n >> 1;
    const jig = near < 3 ? (rnd() - 0.5) * 0.5 : (rnd() - 0.5) * 0.12;
    voussoir(G, { x: c.x + u.x * jig, y: c.y, z: c.z + u.z * jig }, u, UP, w, R + jig, a0, a1, t * (key ? 1.18 : 1), b * (key ? 1.1 : 0.97 + rnd() * 0.05), lookOf(G, 'stone', S.ASHLAR, near < 4 ? 1.3 : 0.6, 0.7, 0, seed + k * 0.13, 0.85 + rnd() * 0.35), lookOf(G, 'glow', S.GLOW, 2.2, 0.4, 0, 0));
    // the broken end: torn blocks reaching out toward the half that isn't there
    if (near < 1.1) {
      const s = e < 0 ? 1 : -1, a = e < 0 ? a1 : a0;
      const q = P(a), dir = [-u.x * Math.sin(a) * s, Math.cos(a) * s, -u.z * Math.sin(a) * s];
      tear(G, q, dir, t * 1.6, 2.4, t * 1.6, 6, rnd, 1.5);
    }
    void mid;
  }
  // what's still falling between them, hung in the air: there only while both worlds are
  {
    const a = cut * Math.PI, q = P(a), G = Q.g(M.X, c.x, c.z);
    for (let k = 0; k < 7; k++) {
      mat(G, 'glow', S.GLASS, 1.1, 0.2, 0, rnd());
      const s = 0.4 + rnd() * 0.9;
      chunk(G, q[0] + (rnd() - 0.5) * 6, q[1] + (rnd() - 0.2) * 7, q[2] + (rnd() - 0.5) * 6, s, s * 1.6, s, rnd);
    }
  }
  // the piers, down into the water
  for (const s of [1, -1]) {
    const mk = s > 0 ? mask : other(mask);
    const G = Q.g(mk, c.x, c.z);
    const x = c.x + u.x * s * R, z = c.z + u.z * s * R;
    const y0 = world.floorY - 2, h = c.y - y0;
    const box = (y, H, W, D, name = 'stone', kind = S.ASHLAR, live = 0.7, rough = 0.75, metal = 0) => { mat(G, name, kind, live, rough, metal, seed + s * 0.3); G.box(x, y, z, W, H, D, yaw, 0.16); };
    box(y0 + h / 2, h, t * 2, b * 2);
    box(c.y - 0.7, 1.4, t * 2.5, b * 2.5);
    box(c.y - 1.9, 0.9, t * 2.25, b * 2.25, 'metal', S.BRONZE, 0, 0.4, 0.85);
    box(c.y - 11.5, 1.2, t * 2.35, b * 2.35);
    box(y0 + 6, 12, t * 3.1, b * 2.9);
    // engaged columns on the faces you pass
    for (const f of [-1, 1]) {
      const fx = x + Math.sin(yaw) * f * b * 1.08, fz = z + Math.cos(yaw) * f * b * 1.08;
      column(G, fx, fz, 1.15, c.y - 10.9, c.y - 2.6, c.y - 10.9, c.y - 2.6, rnd);
      mat(G, 'glow', S.GLOW, 2.2);
      G.box(x + Math.sin(yaw) * f * (b * 1.27), c.y - 11.5, z + Math.cos(yaw) * f * (b * 1.27), t * 1.7, 0.14, 0.12, yaw, 0.02);
    }
    solid(world, mk, x, y0 + h / 2, z, t * 2, h, b * 2, yaw);
    rubble(Q.g(M.ALL, c.x, c.z), x, world.floorY, z, 9, 7, rnd, 0);
    rubble(G, x, world.floorY, z, 11, 6, rnd);
  }
  return true;
}
// A block hung at p: is it over a road with room to spare, or away from one?
function free2(world, p, r) {
  return free(world, p[0], p[2], r - 3, p[1] - r, p[1] + r);
}

// ------------------------------------------------------------------ colonnades
function colonnade(world, Q, at, mask, rnd, lift) {
  // at: [{ x, y, z, yaw }] along the road; y the road's height there
  const top = Math.max(...at.map((p) => p.y)) + lift;
  const echo = rnd() < 0.62; // the lost parts stand in the other world
  const b0 = world.floorY + 4;
  const r = 2.0 + rnd() * 0.5;
  const all = Q.g(M.ALL, at[0].x, at[0].z), A = Q.g(mask, at[0].x, at[0].z), B = Q.g(other(mask), at[0].x, at[0].z);
  const wave = rnd() * 6;
  at.forEach((p, k) => {
    // steps up out of the sea
    mat(all, 'dark', S.ASHLAR, 0, 0.8, 0, rnd());
    all.box(p.x, world.floorY - 0.4, p.z, r * 7, 2.8, r * 7, p.yaw, 0.25);
    mat(all, 'stone', S.ASHLAR, 0, 0.8, 0, rnd());
    all.box(p.x, world.floorY + 1.6, p.z, r * 5, 2.0, r * 5, p.yaw, 0.2);
    // each broke at its own height, near the road's so you see the break go by
    const y = Math.min(top - 4, p.y + 3 + (lift - 8) * (0.5 + 0.5 * Math.sin(wave + k * 1.9)) + rnd() * 3);
    column(A, p.x, p.z, r, b0, y, b0, top, rnd, { foot: true, torn: 1 });
    solid(world, mask, p.x, (b0 + y) / 2, p.z, r * 2, y - b0, r * 2);
    if (echo) {
      column(B, p.x, p.z, r, y + 0.6, top, b0, top, rnd, { head: true, torn: -1 });
      solid(world, other(mask), p.x, (y + top) / 2, p.z, r * 2, top - y, r * 2);
    } else rubble(A, p.x, world.floorY + 2, p.z, 8, 4, rnd);
    // the beam across to the next
    const q = at[k + 1];
    if (!q) return;
    const len = Math.hypot(q.x - p.x, q.z - p.z), ya = Math.atan2(q.x - p.x, q.z - p.z);
    const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2;
    if (echo) {
      const part = rnd();
      const G = part < 0.78 ? B : A;
      if (part > 0.9) return;
      mat(G, 'stone', S.ASHLAR, 0.7, 0.72, 0, rnd());
      G.box(mx, top + 4.2, mz, r * 1.9, 2.0, len - 0.3, ya, 0.1);
      mat(G, 'metal', S.BRONZE, 0, 0.4, 0.85, rnd());
      G.box(mx, top + 5.8, mz, r * 1.7, 1.2, len - 0.5, ya, 0.08);
      mat(G, 'stone', S.PLAIN, 0.4, 0.72, 0, rnd());
      G.box(mx, top + 6.9, mz, r * 2.7, 1.0, len - 0.2, ya, 0.2);
      mat(G, 'glow', S.GLOW, 2.0);
      for (const s of [-1, 1]) G.box(mx + Math.cos(ya) * s * r * 0.88, top + 5.8, mz - Math.sin(ya) * s * r * 0.88, 0.08, 0.16, len * 0.86, ya, 0.01);
    } else if (rnd() < 0.5) {
      // a drum or a lintel lying where it fell
      mat(A, 'stone', S.PLAIN, 0.6, 0.75, 0, rnd());
      chunk(A, mx, world.floorY + 1.6, mz, r * 1.8, r * 1.6, 10, rnd, [rnd() * 6, 0.12, 0.2], 0.1);
    }
  });
}

// ------------------------------------------------------------------ stairs to nowhere
function stairs(world, Q, x, z, yaw, h, mask, rnd) {
  const rise = 1.55, run = 2.3, W = 11, n = Math.round(h / rise);
  const f = [Math.sin(yaw), Math.cos(yaw)], s = [Math.cos(yaw), -Math.sin(yaw)];
  const y0 = world.floorY;
  const cut = Math.floor(n * (0.55 + rnd() * 0.12));
  const pt = (d, y, q) => [x + f[0] * d + s[0] * q * W * 0.5, y, z + f[1] * d + s[1] * q * W * 0.5];
  const seed = rnd();
  for (let k = 0; k < n; k++) {
    const G = Q.g(k < cut + (rnd() - 0.5) * 3 ? mask : other(mask), x, z);
    const d0 = k * run, d1 = d0 + run, y = y0 + (k + 1) * rise;
    const under = (d) => Math.max(y0 - 2, y0 + (d / run) * rise - 7 - 3 * Math.sin(d * 0.11));
    mat(G, 'stone', S.PLAIN, 0.5, 0.72, 0, seed + k * 0.03, 0.9 + rnd() * 0.25);
    G.quad(pt(d0, y, -1), pt(d0, y, 1), pt(d1, y, 1), pt(d1, y, -1), [0, 1, 0]);
    G.quad(pt(d0, y - rise, -1), pt(d0, y - rise, 1), pt(d0, y, 1), pt(d0, y, -1), [-f[0], 0, -f[1]]);
    mat(G, 'stone', S.ASHLAR, 0.8, 0.78, 0, seed);
    for (const q of [-1, 1]) G.quad(pt(d0, under(d0), q), pt(d1, under(d1), q), pt(d1, y, q), pt(d0, y, q), [s[0] * q, 0, s[1] * q], [[d0, under(d0) - y0], [d1, under(d1) - y0], [d1, y - y0], [d0, y - y0]]);
    mat(G, 'dark', S.ASHLAR, 0.8, 0.8, 0, seed);
    G.quad(pt(d0, under(d0), -1), pt(d1, under(d1), -1), pt(d1, under(d1), 1), pt(d0, under(d0), 1), [f[0] * 0.5, -1, f[1] * 0.5]);
    // a line of light under every fourth nosing
    if (k % 4 === 1) {
      mat(G, 'glow', S.GLOW, 1.9);
      G.quad(pt(d0 - 0.03, y - 0.42, -0.94), pt(d0 - 0.03, y - 0.42, 0.94), pt(d0 - 0.03, y - 0.26, 0.94), pt(d0 - 0.03, y - 0.26, -0.94), [-f[0], 0, -f[1]]);
    }
  }
  const G = Q.g(mask, x, z), O = Q.g(other(mask), x, z);
  tear(G, pt(cut * run, y0 + cut * rise - 2, 0), [f[0], 0.5, f[1]], 8, 4, 8, 8, rnd, 1.4);
  tear(O, pt(n * run, y0 + n * rise - 2, 0), [f[0], 0.5, f[1]], 8, 5, 8, 9, rnd, 1.4);
  // piers that carry it
  for (const [d, g] of [[cut * run * 0.55, G], [cut * run * 0.92, G], [n * run * 0.93, O]]) {
    const y1 = y0 + (d / run) * rise - 5;
    if (y1 - y0 < 6) continue;
    mat(g, 'stone', S.ASHLAR, 0.8, 0.78, 0, rnd());
    const p = pt(d, 0, 0);
    g.box(p[0], (y0 + y1) / 2, p[2], W * 0.8, y1 - y0, 5, yaw, 0.2);
    g.box(p[0], y0 + 2, p[2], W * 1.05, 5, 8, yaw, 0.3);
  }
}

// ------------------------------------------------------------------ rings half sunk in the sea
function sunkRing(world, Q, x, y, z, r, tilt, yaw, mask, rnd) {
  const u = V(Math.cos(yaw), 0, -Math.sin(yaw)), v = V(Math.sin(yaw) * Math.sin(tilt), Math.cos(tilt), Math.cos(yaw) * Math.sin(tilt));
  const w = arr(V().crossVectors(u, v).normalize());
  const n = 36, c = { x, y, z }, cut = 0.4 + rnd() * 0.2;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU;
    if (y + Math.sin(a) * r * Math.cos(tilt) < world.floorY - 6) continue;
    const e = (((k / n - 0.02) % 1) + 1) % 1;
    const G = Q.g(e < 0.25 + cut * 0.25 ? mask : other(mask), x, z);
    voussoir(G, c, u, v, w, r, a + 0.004, ((k + 1) / n) * TAU - 0.004, r * 0.045, r * 0.06, lookOf(G, k % 4 ? 'metal' : 'stone', k % 4 ? S.BRONZE : S.PLAIN, 0.6, k % 4 ? 0.4 : 0.7, k % 4 ? 0.85 : 0, rnd()), k % 4 ? null : lookOf(G, 'glow', S.GLOW, 2.2, 0.4, 0, 0));
  }
}

// ------------------------------------------------------------------ the gate
// The one landmark: a round gate a hundred and eighty metres across, standing in the sea on the inside of the course. RED
// holds a little over half of its ring and BLUE the rest; the inner ring is shared out the other way.
function gate(world, Q, rnd) {
  const main = world.main;
  const i = Math.floor(main.N * 0.6);
  const p0 = main.point(i, 0, 0, V());
  const R = 90;
  let c = null;
  for (let d = 160; d < 420 && !c; d += 15) for (const s of [-1, 1]) {
    const q = main.point(i, s * d, 0, V());
    // it faces the cars on their way to it
    const from = main.point(Math.floor(main.N * 0.5), 0, 0, V());
    const n = from.sub(q).setY(0).normalize();
    const u = V(n.z, 0, -n.x);
    let ok = true;
    for (let k = -8; k <= 8 && ok; k++) ok = free(world, q.x + u.x * k * 13.5, q.z + u.z * k * 13.5, 16);
    if (ok && !c) c = { q, u, n };
  }
  if (!c) return;
  const { q, u, n } = c;
  const y0 = world.floorY;
  const C = { x: q.x, y: y0 + 70, z: q.z };
  void p0;
  const w = arr(n), yaw = Math.atan2(n.x, n.z);
  const N = 76, t = 8, b = 8;
  const at = (a, r) => [C.x + u.x * Math.cos(a) * r, C.y + Math.sin(a) * r, C.z + u.z * Math.cos(a) * r];
  const holds = (a) => { const e = ((a / TAU - 0.04) % 1 + 1) % 1; return e; };
  for (let k = 0; k < N; k++) {
    const a0 = (k / N) * TAU, a1 = ((k + 1) / N) * TAU, am = (a0 + a1) / 2;
    if (at(am, R)[1] < y0 - 14) continue;
    const e = holds(am) + (rnd() - 0.5) * 0.02;
    const mk = e < 0.36 || e > 0.80 ? M.R : M.B;
    const G = Q.g(mk, C.x, C.z);
    const near = Math.min(Math.abs(e - 0.36), Math.abs(e - 0.80)) * N;
    const j = near < 3 ? (rnd() - 0.5) * 2.2 : (rnd() - 0.5) * 0.4;
    voussoir(G, C, u, UP, w, R + j, a0 + 0.0035, a1 - 0.0035, t, b, lookOf(G, 'stone', S.ASHLAR, near < 5 ? 1.5 : 0.9, 0.7, 0, k * 0.17, 0.85 + rnd() * 0.35), lookOf(G, 'glow', S.GLOW, 2.2, 0.4, 0, 0));
    // bosses of bronze on both faces, every other block
    if (k % 2) for (const s of [-1, 1]) {
      const p = at(am, R + 1);
      mat(G, 'metal', S.BRONZE, 0, 0.35, 0.9, rnd());
      chunk(G, p[0] + n.x * s * b * 0.98, p[1], p[2] + n.z * s * b * 0.98, 3.4, 3.4, 2.4, rnd, [yaw, 0, am], 0.06);
      mat(G, 'glow', S.GLOW, 2.2);
      chunk(G, p[0] + n.x * s * (b + 1.05), p[1], p[2] + n.z * s * (b + 1.05), 1.1, 1.1, 0.5, rnd, [yaw, 0, am + 0.78], 0.02);
    }
    if (near < 1.1) {
      const s = Math.abs(e - 0.36) < 0.05 === (mk === M.R) ? 1 : -1;
      const p = at(s > 0 ? a1 : a0, R);
      tear(G, p, [-u.x * Math.sin(am) * s, Math.cos(am) * s, -u.z * Math.sin(am) * s], 12, 8, 12, 10, rnd, 1.8);
      // and pieces that never finished falling
      for (let f = 0; f < 9; f++) {
        const g = 8 + rnd() * 26, z = 2 + rnd() * 5;
        mat(G, 'stone', S.BREAK, 1.6, 0.8, 0, rnd());
        chunk(G, p[0] - u.x * Math.sin(am) * s * g + (rnd() - 0.5) * 16, p[1] + Math.cos(am) * s * g * 0.6 + (rnd() - 0.5) * 16, p[2] - u.z * Math.sin(am) * s * g + (rnd() - 0.5) * 16, z, z * 0.8, z, rnd);
      }
    }
  }
  // the inner ring, toothed, shared out the other way
  for (let k = 0; k < 60; k++) {
    const a0 = (k / 60) * TAU, a1 = ((k + 1) / 60) * TAU;
    const e = holds((a0 + a1) / 2);
    const G = Q.g(e < 0.30 || e > 0.86 ? M.B : M.R, C.x, C.z);
    voussoir(G, C, u, UP, w, 64 + (k % 3 ? 0 : 1.2), a0 + 0.004, a1 - 0.004, k % 3 ? 2.0 : 3.2, k % 3 ? 2.4 : 3.6, lookOf(G, 'metal', S.BRONZE, 0, 0.36, 0.9, k * 0.31), k % 3 ? null : lookOf(G, 'glow', S.GLOW, 2.2, 0.4, 0, 0));
  }
  for (let k = 0; k < 12; k++) {
    // struts between the two
    const a = ((k + 0.5) / 12) * TAU, e = holds(a);
    const G = Q.g(e < 0.36 || e > 0.80 ? M.R : M.B, C.x, C.z);
    mat(G, 'metal', S.BRONZE, 0, 0.4, 0.9, rnd());
    G.beam(at(a, 66), at(a, 83), 1.1, 1.5);
  }
  // the island it stands on: broken terraces, and a pylon either side
  const all = Q.g(M.ALL, C.x, C.z);
  for (const [k, [ww, dd, h, y]] of [[150, 70, 6, 1], [118, 52, 5, 6], [92, 38, 5, 10.5]].entries()) {
    mat(all, k % 2 ? 'stone' : 'dark', S.ASHLAR, 0, 0.8, 0, k * 0.3);
    all.box(C.x, y0 + y, C.z, ww, h, dd, yaw, 0.5);
  }
  rubble(all, C.x, y0 + 4, C.z, 80, 34, rnd, 0);
  for (const s of [-1, 1]) {
    const G = Q.g(s < 0 ? M.R : M.B, C.x, C.z);
    const x = C.x + u.x * s * 62 + n.x * 22, z = C.z + u.z * s * 62 + n.z * 22, h = s < 0 ? 58 : 46;
    mat(G, 'stone', S.ASHLAR, 1.1, 0.75, 0, rnd());
    G.prism(x, z, [[7, -5], [7, 5], [-7, 5], [-7, -5]], y0, y0 + h, { s0: 1.25, s1: 0.8, a0: yaw });
    mat(G, 'glow', S.GLOW, 1.5);
    for (let q = 0; q < 6; q++) G.box(x + n.x * 5.6, y0 + h * (0.3 + q * 0.09), z + n.z * 5.6, q % 2 ? 1.1 : 2.6, 0.5, 0.7, yaw, 0.05);
    tear(G, [x, y0 + h, z], [0, 1, 0], 9, 6, 7, 8, rnd, 1.4);
  }
  // the air inside the rings, while both worlds are open
  const film = new THREE.Mesh(new THREE.CircleGeometry(61, 64), filmMaterial(world.layers.per(M.X)));
  film.position.set(C.x, C.y, C.z);
  film.rotation.y = yaw;
  film.renderOrder = 3;
  world.group.add(film);
  world.layers.extra.push({ mask: M.X, mat: film.material });
  return { x: C.x, z: C.z };
}

function filmMaterial(per) {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { uNoise: NEXT.uNoise, uTime: NEXT.uTime, uFrom: per.uFrom, uTo: per.uTo, uLv: per.uLv, uWaveR: WAVE.uWaveR, uWaveC: WAVE.uWaveC },
    vertexShader: 'varying vec2 vP; varying vec3 vW; void main(){ vP = position.xy / 61.0; vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }',
    fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uFrom, uTo, uLv, uWaveR; uniform vec3 uWaveC; varying vec2 vP; varying vec3 vW;
      void main(){
        // (a shift's ring takes it with it, like the stone)
        float here = mix(uFrom, uTo, step(distance(vW, uWaveC), uWaveR)) * uLv;
        if (here < 0.01) discard;
        float r = length(vP), a = atan(vP.y, vP.x);
        vec2 q = vec2(a * 0.32 + r * 0.55 - uTime * 0.012, r * 0.5 + uTime * 0.02);
        float n = texture2D(uNoise, q).r, m = texture2D(uNoise, q * 2.3 + 0.3 - uTime * 0.01).r;
        float w = smoothstep(0.52, 0.78, n * 0.6 + m * 0.45);
        float veil = smoothstep(0.06, 0.0, abs(n - 0.5)) * 0.35;
        vec3 c = mix(vec3(0.85, 0.05, 0.30), vec3(0.08, 0.22, 1.0), smoothstep(-0.6, 0.6, vP.x + (m - 0.5)));
        float edge = smoothstep(0.55, 1.0, r);
        gl_FragColor = vec4(c * (w * 0.55 + veil + edge * edge * 0.5) * (0.35 + 0.65 * edge) * here, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

// ------------------------------------------------------------------ the road's own ruin: a viaduct
// In place of the kit's columns, the road rides an old arcade: stone piers, and round arches between them where the main road
// runs clear of the others. It's there in every world.
function viaduct(world, Q) {
  for (const path of world.paths) {
    const hw = path.halfW, main = path === world.main;
    const bay = Math.round(26 / path.ds);
    const okAt = [];
    const clearUnder = (i) => {
      const x = path.px[i], z = path.pz[i];
      for (const p of world.paths) {
        if (p === path) continue;
        const R = (p.halfW + 3.5 + hw * 0.7) ** 2;
        for (let k = 0; k < p.N; k += 2) if ((p.px[k] - x) ** 2 + (p.pz[k] - z) ** 2 < R && p.py[k] < path.py[i] + 1.5) return false;
      }
      return true;
    };
    const n = Math.floor(path.N / bay);
    for (let q = 0; q < n; q++) {
      const i = q * bay + (main ? 0 : bay >> 1);
      okAt.push(i < path.N - 1 && path.mask[i] && path.py[i] - world.floorY > 7 && !(path.warpK?.[i] > 0) && !path.cling?.[i] && clearUnder(i) ? i : -1);
    }
    okAt.forEach((i, q) => {
      if (i < 0) return;
      const mask = path.mask[i] === M.ALL ? M.ALL : path.mask[i];
      const G = Q.g(mask, path.px[i], path.pz[i]);
      const x = path.px[i], z = path.pz[i], yaw = Math.atan2(path.thx[i], path.thz[i]);
      const top = path.py[i] - 1.5, y0 = world.floorY - 2, h = top - y0, s = q * 0.37;
      const W = hw * 1.3;
      mat(G, 'stone', S.ASHLAR, 0.4, 0.8, 0, s % 1);
      G.box(x, y0 + h / 2, z, W, h, 4.4, yaw, 0.2);
      G.box(x, y0 + 4.5, z, W * 1.25, 9, 7.4, yaw, 0.35);
      mat(G, 'dark', S.PLAIN, 0.3, 0.8, 0, s % 1, 1.5);
      G.box(x, y0 + 9.6, z, W * 1.32, 1.2, 8, yaw, 0.2);
      if (h > 14) G.box(x, top - 8.6, z, W * 1.1, 1.1, 5.6, yaw, 0.2);
      for (const e of [-1, 1]) {
        // a worn buttress up each side, a lamp let into it in that side's colour
        mat(G, 'stone', S.ASHLAR, 0.4, 0.8, 0, (s + 0.4) % 1, 0.9);
        G.box(x + Math.cos(yaw) * e * W * 0.53, y0 + h * 0.42, z - Math.sin(yaw) * e * W * 0.53, 2.2, h * 0.84, 2.6, yaw, 0.25);
        G.mat((mask === M.ALL ? (e < 0 ? LOOK.red : LOOK.blue) : LOOK[mask === M.R || mask === M.RO ? 'red' : mask === M.X ? 'both' : 'blue']).light, 0.4, 0, 2.2, S.GLOW);
        G.box(x + Math.cos(yaw) * e * (W * 0.53 + 1.12), top - 6, z - Math.sin(yaw) * e * (W * 0.53 + 1.12), 0.1, 2.6, 0.5, yaw, 0.02);
      }
      // the arch to the next pier
      const j0 = okAt[q + 1] ?? (path.closed ? okAt[0] : -1);
      if (j0 === undefined || j0 < 0) return;
      const j = j0 > i ? j0 : j0 + path.N;
      if (j - i > bay * 1.6) return;
      for (let k = i; k <= j; k++) if (path.mask[path.closed ? k % path.N : k] !== path.mask[i] || path.warpK?.[k % path.N] > 0 || path.cling?.[k % path.N]) return;
      const seg = 9;
      const fr = [];
      for (let k = 0; k <= seg; k++) {
        const f = i + ((j - i) * k) / seg, a = Math.floor(f), g = f - a;
        const P = path.point(a, 0, 0, V()).lerp(path.point(a + 1, 0, 0, V()), g);
        const ia = path.closed ? a % path.N : Math.min(a, path.N - 1);
        const t = Math.max(0, 1 - ((k / seg) * 2 - 1) ** 2) ** 0.5;
        fr.push({ P, r: [path.rightX(ia), path.rightZ(ia)], y: P.y - 11.5 + 8.4 * t, u: (f - i) * path.ds });
      }
      for (let k = 0; k < seg; k++) {
        const A = fr[k], B = fr[k + 1];
        const pt = (F, e, y) => [F.P.x + F.r[0] * e * W * 0.44, y, F.P.z + F.r[1] * e * W * 0.44];
        mat(G, 'stone', S.ASHLAR, 0.4, 0.8, 0, s % 1, 0.95);
        for (const e of [-1, 1]) {
          G.quad(pt(A, e, A.y), pt(B, e, B.y), pt(B, e, B.P.y - 1.4), pt(A, e, A.P.y - 1.4), [A.r[0] * e, 0, A.r[1] * e], [[A.u, A.y - y0], [B.u, B.y - y0], [B.u, B.P.y - y0], [A.u, A.P.y - y0]]);
        }
        mat(G, 'dark', S.PLAIN, 0.2, 0.85, 0, s % 1, 1.2);
        G.quad(pt(A, -1, A.y), pt(B, -1, B.y), pt(B, 1, B.y), pt(A, 1, A.y), [0, -1, 0]);
        // the ring of the arch, standing proud
        for (const e of [-1, 1]) {
          const q0 = pt(A, e * 1.05, A.y + 0.35), q1 = pt(B, e * 1.05, B.y + 0.35);
          mat(G, 'stone', S.PLAIN, 0.3, 0.75, 0, (k * 0.21 + s) % 1, 0.85 + ((k * 7) % 5) * 0.08);
          G.beam(q0, q1, 0.5, 0.62);
        }
      }
    });
  }
}

// ------------------------------------------------------------------ the scenery
function decor(world, L) {
  const Q = (world.quarry = new Quarry(world));
  const main = world.main;
  const rnd = dice(1010);
  viaduct(world, Q);
  const G = gate(world, Q, rnd);
  // the arches, one to every hundred and forty metres or so, nudged along until they fit
  const every = Math.round(146 / main.ds);
  const arches = [];
  for (let i = Math.round(60 / main.ds), k = 0; i < main.N - every * 0.4; i += every, k++) {
    const r = main.halfW + 8 + rnd() * 9;
    for (const d of [0, 4, -4, 8, -8, 13, -13, 18]) {
      if (main.warpK?.[main.wrap(i + d)] > 0) continue;
      if (greatArch(world, Q, main.wrap(i + d), k % 2 ? M.R : M.B, r, rnd)) { arches.push(i + d); break; }
    }
  }
  // the colonnades between them
  const step = Math.round(17 / main.ds);
  for (const s of [-1, 1]) {
    let run = [], k = 0, want = 5;
    const flush = () => {
      if (run.length >= 2) colonnade(world, Q, run, (k + (s > 0 ? 1 : 0)) % 2 ? M.R : M.B, rnd, 13 + rnd() * 13);
      if (run.length) k++;
      run = [];
      want = 3 + Math.floor(rnd() * 5);
    };
    let skip = 0;
    for (let i = 6; i < main.N; i += step) {
      if (skip > 0) { skip--; continue; }
      const p = main.point(i, s * (main.halfW + 15), 0, V());
      const nearArch = arches.some((a) => Math.abs(a - i) * main.ds < 15);
      if (nearArch || !free(world, p.x, p.z, 4) || (G && Math.hypot(p.x - G.x, p.z - G.z) < 100)) { flush(); continue; }
      run.push({ x: p.x, y: p.y, z: p.z, yaw: Math.atan2(main.thx[main.wrap(i)], main.thz[main.wrap(i)]) });
      if (run.length >= want) { flush(); skip = 1 + Math.floor(rnd() * 3); }
    }
    flush();
  }
  // stairs and rings, further out
  let kind = 0;
  for (let u = 0.045, tries = 0; u < 1 && tries < 60; u += 0.052, tries++) {
    const i = Math.floor(u * main.N);
    for (const s of kind % 2 ? [1, -1] : [-1, 1]) {
      const d = main.halfW + 46 + rnd() * 26;
      const p = main.point(i, s * d, 0, V());
      if (G && Math.hypot(p.x - G.x, p.z - G.z) < 130) continue;
      if (kind % 3 !== 2) {
        const yaw = Math.atan2(main.thx[i], main.thz[i]) + (rnd() - 0.5) * 0.5;
        const h = p.y - world.floorY + 20 + rnd() * 16, len = (h / 1.55) * 2.3 + 8;
        const f = [Math.sin(yaw), Math.cos(yaw)];
        let ok = true;
        for (let q = -10; q < len && ok; q += 8) ok = free(world, p.x + f[0] * q, p.z + f[1] * q, 10);
        if (!ok) continue;
        stairs(world, Q, p.x, p.z, yaw, h, kind % 2 ? M.R : M.B, rnd);
      } else {
        const r = 30 + rnd() * 12;
        let ok = true;
        for (let q = 0; q < 12 && ok; q++) ok = free(world, p.x + Math.cos(q) * r, p.z + Math.sin(q) * r, 6);
        if (!ok) continue;
        sunkRing(world, Q, p.x, p.y - 12, p.z, r, 0.35 + rnd() * 0.3, rnd() * 3, kind % 2 ? M.R : M.B, rnd);
        sunkRing(world, Q, p.x, p.y - 12, p.z, r * 0.78, -0.5, rnd() * 3, kind % 2 ? M.B : M.R, rnd);
      }
      kind++;
      break;
    }
  }
  void L;
}

// ------------------------------------------------------------------ the horizon
// Broken colonnades, domes with their roofs fallen in, stepped tombs: half of each world, thinning toward the sun and moon.
function skyline(world) {
  const Q = world.quarry, m = world.main, y = world.floorY;
  const rnd = dice(4242);
  let cx = 0, cz = 0, R = 0;
  for (let i = 0; i < m.N; i++) { cx += m.px[i] / m.N; cz += m.pz[i] / m.N; }
  for (const p of world.paths) for (let i = 0; i < p.N; i += 4) R = Math.max(R, Math.hypot(p.px[i] - cx, p.pz[i] - cz));
  const yaw0 = Math.atan2(m.thx[0], m.thz[0]);
  const lit = (a) => Math.max(Math.cos(a - yaw0 - 0.40), Math.cos(a - yaw0 + 0.46));
  for (let k = 0; k < 74; k++) {
    const a = (k / 74) * TAU + rnd() * 0.06;
    if (lit(a) > 0.972) continue;
    const low = lit(a) > 0.92 ? 0.5 : 1;
    const d = R + 170 + rnd() * 520;
    const x = cx + Math.sin(a) * d, z = cz + Math.cos(a) * d, yaw = a + (rnd() - 0.5) * 0.7;
    const side = Math.cos(a - yaw0 - 0.40) - Math.cos(a - yaw0 + 0.46) + (rnd() - 0.5) * 0.8 > 0;
    const mask = side ? M.R : M.B;
    const G = Q.g(mask, x, z), s = (1 + rnd() * 0.9) * low;
    const f = [Math.cos(yaw), -Math.sin(yaw)];
    const t = rnd();
    if (t < 0.38) {
      // a colonnade on a platform, its roof half gone
      const n = 6 + Math.floor(rnd() * 7), gap = 13 * s, h = 62 * s;
      mat(G, 'dark', S.ASHLAR, 0.5, 0.8, 0, rnd());
      G.box(x, y + 7 * s, z, n * gap + 14, 14 * s, 26 * s, yaw, 1);
      for (let q = 0; q < n; q++) {
        const o = (q - (n - 1) / 2) * gap, H = rnd() < 0.3 ? h * (0.3 + rnd() * 0.5) : h;
        mat(G, 'stone', S.PLAIN, 0.8, 0.75, 0, rnd());
        G.prism(x + f[0] * o, z + f[1] * o, OCT.map(([p, r]) => [p * 3.4 * s, r * 3.4 * s]), y + 14 * s, y + 14 * s + H, { s0: 1, s1: 0.82 });
        if (H === h && q < n - 1 && rnd() < 0.72) { mat(G, 'stone', S.ASHLAR, 0.8, 0.75, 0, rnd()); G.box(x + f[0] * (o + gap / 2), y + 14 * s + h + 4 * s, z + f[1] * (o + gap / 2), gap * 1.06, 8 * s, 10 * s, yaw, 0.4); }
      }
    } else if (t < 0.62) {
      // a dome, a bite out of its side
      const r = 34 * s, h = 34 * s, gone = rnd() * 16;
      mat(G, 'stone', S.ASHLAR, 0.9, 0.75, 0, rnd());
      G.prism(x, z, gon(16, r), y, y + h, { s0: 1.08, s1: 1 });
      mat(G, 'metal', S.BRONZE, 0, 0.45, 0.8, rnd());
      G.prism(x, z, gon(16, r), y + h, y + h + 4 * s, { s0: 1.08, s1: 1.08 });
      for (let q = 0; q < 16; q++) for (let v = 0; v < 6; v++) {
        const w = Math.min(Math.abs(q - gone), 16 - Math.abs(q - gone));
        if (w < 1.4 + v * 0.75 + rnd() * 0.8) continue;
        const pt = (i, j) => { const e = (i / 16) * TAU, g = (j / 6) * Math.PI * 0.5; return [x + Math.cos(e) * Math.cos(g) * r, y + h + 4 * s + Math.sin(g) * r * 0.95, z + Math.sin(e) * Math.cos(g) * r]; };
        const e = ((q + 0.5) / 16) * TAU, g = ((v + 0.5) / 6) * Math.PI * 0.5;
        mat(G, 'metal', S.BRONZE, 0, 0.4, 0.8, rnd(), 0.8 + rnd() * 0.4);
        G.quad(pt(q, v), pt(q + 1, v), pt(q + 1, v + 1), pt(q, v + 1), [Math.cos(e) * Math.cos(g), Math.sin(g), Math.sin(e) * Math.cos(g)]);
      }
      mat(G, 'glow', S.GLOW, 1.6);
      G.prism(x, z, gon(16, r), y + h * 0.9, y + h * 0.94, { s0: 1.03, s1: 1.03, cap: false });
    } else if (t < 0.82) {
      // a stepped tomb
      const w = 90 * s;
      for (let q = 0; q < 5; q++) { mat(G, q % 2 ? 'dark' : 'stone', S.ASHLAR, 1, 0.8, 0, rnd()); G.box(x, y + (q + 0.5) * 15 * s, z, w * (1 - q * 0.18), 15 * s, w * (1 - q * 0.18), yaw, 0.8); }
      mat(G, 'glow', S.GLOW, 1.8);
      G.box(x - Math.sin(a) * w * 0.14, y + 75 * s, z - Math.cos(a) * w * 0.14, 5 * s, 12 * s, 5 * s, yaw, 0.4);
      tear(G, [x, y + 77 * s, z], [0, 1, 0], 22 * s, 12 * s, 22 * s, 7, rnd, 1.3);
    } else {
      // a lone arch, a third of it fallen
      const r = 44 * s, u = V(f[0], 0, f[1]), w = arr(V().crossVectors(u, UP).normalize()), to = 0.55 + rnd() * 0.3;
      const c = { x, y: y + 34 * s, z };
      for (let q = 0; q < 16 * to; q++) voussoir(G, c, u, UP, w, r, (q / 16) * Math.PI, ((q + 1) / 16) * Math.PI - 0.01, 6 * s, 7 * s, lookOf(G, 'stone', S.ASHLAR, 1, 0.75, 0, rnd(), 0.85 + rnd() * 0.3));
      for (const e of [1, -1]) { mat(G, 'stone', S.ASHLAR, 0.8, 0.75, 0, rnd()); const h = e > 0 ? 34 * s : 22 * s; G.box(x + u.x * e * r, y + h / 2, z + u.z * e * r, 12 * s, h, 15 * s, yaw, 0.6); }
    }
  }
  Q.build();
}

// ------------------------------------------------------------------ the road
// Laid over the old one: its great worn flags show through the tarmac wherever that has gone.
const ROAD = `
  vec2 fl = vec2(s / 5.2, (x + hw) / 3.35); fl.x += 0.5 * mod(floor(fl.y), 2.0);
  vec2 fi = floor(fl), ff = abs(fract(fl) - 0.5);
  float fr1 = h11(fi.x * 1.7 + fi.y * 9.1);
  float field = 1.0 - smoothstep(hw - 1.75, hw - 1.6, ax);
  float bare = smoothstep(0.49, 0.53, n2.g * 0.0 + texture2D(uNoise, vec2(s, x) * 0.021 + 0.3).r + (n1.r - 0.5) * 0.22) * field;
  float jw = fwidth(fl.y) + fwidth(fl.x);
  float joint2 = max(smoothstep(0.482 - jw, 0.494, ff.y), smoothstep(0.488 - jw, 0.496, ff.x)) * (1.0 - smoothstep(0.3, 0.9, jw));
  vec3 flag = vec3(0.115, 0.108, 0.125) * (0.55 + 0.6 * fr1) * (0.5 + 1.0 * n1.r) * (1.0 - 0.75 * joint2);
  float keep = 1.0 - 0.55 * smoothstep(0.25, 0.5, diffuseColor.r); // (paint stays on top, worn)
  diffuseColor.rgb = mix(diffuseColor.rgb, flag, bare * keep);
  nRough = mix(nRough, 0.34 + 0.35 * n1.r, bare * 0.85 * (1.0 - wetness * 0.7));
  nBump += (viewMatrix * vec4((fr1 - 0.5) * 0.05, 0.0, (h11(fr1 * 7.0) - 0.5) * 0.05, 0.0)).xyz * bare;`;

// ------------------------------------------------------------------ the sky, the sea and the light
// The broken moon: most of a ball, and the rest of it adrift. It hangs at the horizon's distance and moves with the camera.
function brokenMoon(env) {
  const rnd = dice(99);
  const pos = [], nor = [], face = [];
  const R = 260;
  const put = (a, b, c, inside, off, spin) => {
    const e = b.clone().sub(a), f = c.clone().sub(a), n = e.cross(f).normalize();
    const mid = a.clone().add(b).add(c).divideScalar(3);
    if (n.dot(mid.clone().sub(spin.c)) < 0) { [b, c] = [c, b]; n.negate(); }
    for (const p of [a, b, c]) {
      const N = inside ? n : p.clone().normalize();
      const q = p.clone().sub(spin.c).applyAxisAngle(spin.ax, spin.a).add(spin.c).add(off);
      N.applyAxisAngle(spin.ax, spin.a);
      pos.push(q.x * R, q.y * R, q.z * R);
      nor.push(N.x, N.y, N.z);
      face.push(inside ? 1 : 0, p.x, p.y, p.z);
    }
  };
  // shards: the ball's faces shared out to the nearest of some seeds; each goes down to a point inside it
  const seeds = [];
  for (let k = 0; k < 64; k++) { const y = 1 - (2 * (k + 0.5)) / 64, a = k * 2.39996; const r = Math.sqrt(1 - y * y); seeds.push(V(Math.cos(a) * r, y, Math.sin(a) * r).add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.22)).normalize()); }
  const breach = V(0.80, 0.42, 0.42).normalize(); // where it was struck
  const shard = seeds.map((d) => {
    const q = d.dot(breach), k = Math.max(0, (q - 0.36) / 0.64);
    const o = d.clone().lerp(breach, 0.35).multiplyScalar(k > 0 ? 0.10 + k * k * 0.95 + rnd() * 0.35 * k : 0.012 * rnd());
    if (k > 0) o.add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.5 * k));
    return { off: o, spin: { c: d.clone().multiplyScalar(0.8), ax: V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), a: k * 1.6 * (rnd() - 0.3) }, depth: k > 0 ? 0.62 - 0.25 * rnd() : 0.45, k };
  });
  const ico = new THREE.IcosahedronGeometry(1, 11).getAttribute('position');
  const own = (p) => { let b = 0, bd = -2; seeds.forEach((s, k) => { const d = p.dot(s); if (d > bd) { bd = d; b = k; } }); return b; };
  const edges = new Map(), key = (p) => `${Math.round(p.x * 4e3)},${Math.round(p.y * 4e3)},${Math.round(p.z * 4e3)}`;
  for (let k = 0; k < ico.count; k += 3) {
    const [a, b, c] = [0, 1, 2].map((q) => V().fromBufferAttribute(ico, k + q));
    const o = own(a.clone().add(b).add(c).normalize()), S1 = shard[o];
    put(a, b, c, false, S1.off, S1.spin);
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      const id = [key(p), key(q)].sort().join('|') + '#' + o;
      if (edges.has(id)) edges.delete(id);
      else edges.set(id, { p, q, o });
    }
  }
  // the broken faces: from each shard's outline in to a rough floor
  for (const { p, q, o } of edges.values()) {
    const S1 = shard[o], c = seeds[o].clone().multiplyScalar(S1.depth);
    put(p.clone(), q.clone(), c, true, S1.off, S1.spin);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('aF', new THREE.Float32BufferAttribute(face, 4));
  // dust and splinters trailing off along the way it was struck
  const m = new THREE.ShaderMaterial({
    uniforms: { ...NEXT }, side: THREE.FrontSide, fog: false, transparent: true, depthWrite: true,
    vertexShader: `attribute vec4 aF; varying vec3 vN, vD; varying vec4 vF;
      void main(){ vF = aF; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vD = w.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = gl_Position.w * (0.99984 + 0.00012 * clamp((length(vD) - 1700.0) / 1000.0, 0.0, 1.0)); }`,
    fragmentShader: `varying vec3 vN, vD; varying vec4 vF; ${SKY_GLSL}
      void main(){
        vec3 n = normalize(vN), d = normalize(vD);
        vec3 a = abs(vF.yzw);
        vec2 q = a.x > a.y && a.x > a.z ? vF.zw : a.y > a.z ? vF.yw : vF.yz;
        float mare = texture2D(uNoise, q * 0.23 + 0.4).r, cr = texture2D(uNoise, q * 0.9 + 0.1).r, fi = texture2D(uNoise, q * 3.1).r;
        vec4 s1 = texture2D(uNoise, q * 0.9 + 0.1);
        n = normalize(n + vec3(s1.b - 0.5, s1.a - 0.5, 0.0) * 0.5);
        vec3 side = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonDir));
        float li = max(dot(n, normalize(-uMoonDir * 0.55 - side * 0.75 + vec3(0.0, 0.45, 0.0))), 0.0);
        vec3 skin = mix(vec3(0.16, 0.42, 0.85), vec3(0.75, 1.15, 1.55), smoothstep(0.38, 0.62, mare) * 0.7 + 0.3 * cr) * (0.05 + 1.5 * li);
        // inside it's still lit: cold fire in the broken faces
        float vein = smoothstep(0.06, 0.0, abs(fi - 0.5)) + 0.6 * smoothstep(0.05, 0.0, abs(cr - 0.5));
        vec3 core = vec3(0.05, 0.16, 0.36) * (0.25 + 1.2 * li) + vec3(0.10, 0.55, 1.25) * (0.10 + 0.85 * vein) * (1.15 - 0.8 * length(vF.yzw));
        vec3 c = mix(skin, core, vF.x);
        c = mix(c, skyBase(d) + skyGlow(d) * 0.5, 0.10 + 0.22 * exp(-max(d.y, 0.0) * 9.0));
        gl_FragColor = vec4(c, uMoonW);
      }`,
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.renderOrder = -8;
  // (the struck side turned to the camera's right, so the pieces drift over the course)
  const f = env.moonDir.clone().negate(), r = V().crossVectors(UP, f).normalize();
  o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(r, V().crossVectors(f, r), f));
  o.scale.setScalar(1.06);
  env.group.add(o);
  env.moon = o;
}

function dressEnv(env) {
  NEXT.uHaze.value = env.haze = 0.00125; // (sea mist round the stones)
  brokenMoon(env);
  const F = env.sky.material;
  const swap = (m, a, b) => { if (!m.fragmentShader.includes(a)) throw new Error(`ruins: ${a}`); m.fragmentShader = m.fragmentShader.replace(a, b); };
  swap(F, 'if (m > 0.98 && uMoonW > 0.0)', 'if (false)'); // (the kit's whole moon)
  // a nebula, torn across the top of the sky from the sun's side to the moon's
  swap(F, '    // clouds: two sheets', `    {
      vec3 ax = normalize(vec3(uSunDir.x + uMoonDir.x, 0.9, uSunDir.z + uMoonDir.z));
      vec3 e1 = normalize(cross(ax, vec3(0.0, 1.0, 0.0))), e2 = cross(e1, ax);
      vec2 q = vec2(dot(d, e1), dot(d, e2));
      float band = exp(-pow((q.y + 0.25 * sin(q.x * 2.3) - 0.05) * 2.2, 2.0)) * smoothstep(0.05, 0.4, y);
      float n1 = fbm(q * 0.16 + 0.1), n2 = fbm(q * 0.42 + n1 * 0.35 + 0.6);
      float fil = smoothstep(0.42, 0.72, n1 * 0.55 + n2 * 0.5);
      float vein = smoothstep(0.035, 0.0, abs(n2 - 0.5)) * smoothstep(0.4, 0.6, n1);
      vec3 rc = mix(vec3(0.55, 0.03, 0.12), vec3(1.0, 0.30, 0.10), fil), bc = mix(vec3(0.03, 0.10, 0.55), vec3(0.10, 0.50, 1.0), fil);
      c += (mix(rc, bc, k) * fil * 0.55 + mix(rc, bc, k) * vein * 0.5) * band;
    }
    // clouds: two sheets`);
  // the sea is shallow here: calmer, and old paving shows through it close by
  const G = env.floor.material;
  swap(G, 'vec3 n = normalize(vec3(w.x,', 'w *= 0.42; vec3 n = normalize(vec3(w.x,');
  swap(G, 'vec3 c = mix(deep, sky,', `
    {
      vec2 g = p + w * 3.0;
      vec2 b = g / vec2(13.0, 9.0); b.x += 0.5 * mod(floor(b.y), 2.0);
      vec2 id = floor(b), f2 = abs(fract(b) - 0.5);
      float r2 = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
      float wide = max(fwidth(b.x), fwidth(b.y));
      float jt = max(smoothstep(0.475 - wide, 0.49, f2.x), smoothstep(0.465 - wide, 0.485, f2.y));
      float there = smoothstep(0.44, 0.56, texture2D(uNoise, g * 0.0031).r) * step(0.18, r2);
      float st = texture2D(uNoise, g * 0.04).r;
      vec3 slab = mix(vec3(0.20, 0.050, 0.035), vec3(0.035, 0.13, 0.22), k) * (0.35 + 0.8 * r2) * (0.4 + st) * (1.0 - 0.8 * jt);
      // light rippling over the stones
      float ca = smoothstep(0.05, 0.0, abs(texture2D(uNoise, g * 0.05 + uTime * vec2(0.012, 0.007)).r - texture2D(uNoise, g * 0.047 - uTime * vec2(0.009, -0.011) + 0.4).r));
      slab += mix(vec3(0.32, 0.07, 0.02), vec3(0.03, 0.20, 0.40), k) * ca * 0.45;
      deep = mix(deep, slab, there * (1.0 - smoothstep(0.3, 0.9, wide)) * exp(-dist * 0.0035));
    }
    vec3 c = mix(deep, sky,`);
}

function envUpdate(env, dt, t, camera) {
  // (as far off as the dome, along the kit's own moon)
  env.moon.position.copy(camera.position).addScaledVector(env.moonDir, 2200);
  env.moon.visible = env.sky.visible && NEXT.uMoonW.value > 0.02;
  env.world.quarry?.shadows(env.mode);
}

export default { columns: false, lamps: false, decor, skyline, road: { all: ROAD }, env: dressEnv, envUpdate };
