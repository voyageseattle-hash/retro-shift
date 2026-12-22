// Small parts and tests that courses share when they build their NEXT GEN scenery (js/next/courses).

import * as THREE from '../../vendor/three.js';
import { KIND } from './shade.js';
import { LOOK, arr, norm, sub, cross } from './geo.js';
import { M } from '../world/shift.js';
import { PIPE } from '../world/warp.js';

export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const UP = V(0, 1, 0);
export const dark = (c, k) => c.map((x) => x * k); // a colour, dimmer (or brighter)
export const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
// Chance that's the same every time: use this or mulberry32, never Math.random or world.rng (the race draws from that one).
export const hash = (a, b = 0) => { const s = Math.sin(a * 91.7 + b * 47.3 + 3.1) * 43758.5; return s - Math.floor(s); };

// A round bar from a to b.
export function tube(G, a, b, r, n = 8) {
  const w = norm(sub(b, a));
  const s = norm(cross(Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], w)), t = cross(w, s);
  const L = Math.hypot(...sub(b, a));
  const N = (k) => { const q = (k / n) * Math.PI * 2, c = Math.cos(q), z = Math.sin(q); return [s[0] * c + t[0] * z, s[1] * c + t[1] * z, s[2] * c + t[2] * z]; };
  const P = (o, m) => [o[0] + m[0] * r, o[1] + m[1] * r, o[2] + m[2] * r];
  for (let k = 0; k < n; k++) {
    const m = N(k), q = N(k + 1), u = (k / n) * Math.PI * 2 * r, u1 = ((k + 1) / n) * Math.PI * 2 * r;
    G.quad(P(a, m), P(b, m), P(b, q), P(a, q), [m, m, q, q], [[0, u], [L, u], [L, u1], [0, u1]]);
  }
}

// Is a point (x, z) clear of every road by r? Given a height y, roads more than `down` under it or `up` over it don't count.
export function free(world, x, z, r, y = null, down = 40, up = 40, skip = null) {
  for (const p of world.paths) {
    if (p === skip) continue;
    for (let i = 0; i < p.N; i += 2) {
      if ((p.px[i] - x) ** 2 + (p.pz[i] - z) ** 2 > (p.halfW + r) ** 2) continue;
      if (y === null || (p.py[i] > y - down && p.py[i] < y + up)) return false;
    }
  }
  return true;
}

// Tells the chase camera about something big it must not end up inside (race.js unclip). Cars never touch it.
export const bulk = (L, mask, cx, cy, cz, w, h, d, yaw) => L.solids.push({ mask, cx, cy, cz, hw: w / 2, hh: h / 2, hd: d / 2, cs: Math.cos(yaw), sn: Math.sin(yaw) });

// ------------------------------------------------------------------ the FULL PIPE (world/warp.js), in polished steel
// Plated walls that carry on the road's own curl, a flush ring of light every few metres (warm up the left wall, cool up the
// right, violet over the top), a ribbed shell outside. The Blade's line across the roof is there only in RED.
export function nextPipe(world, L, P, W) {
  const hw = P.halfW;
  const at = (i, lat, h) => arr(P.wpoint(i, lat, h, V()));
  const tone = (f, side) => (f > 0.72 ? LOOK.both.light : side < 0 ? LOOK.red.light : LOOK.blue.light);
  const BANDS = 10;
  for (let k = 0; k < W.n; k++) {
    const i = P.wrap(W.i0 + k), j = P.wrap(i + 1);
    if (P.warpK[i] < 0.02 && P.warpK[j] < 0.02) continue;
    const ei = P.ext[i], ej = P.ext[j];
    const c = at(i, 0, 0);
    const G = L.roof(M.ALL, c[0], c[2]);
    const lat = (e, side, f) => side * (hw + (e - hw) * f);
    for (const side of [-1, 1]) for (let q = 0; q < BANDS; q++) {
      const f0 = q / BANDS, f1 = (q + 1) / BANDS;
      const a = lat(ei, side, f0), b = lat(ej, side, f0), d = lat(ej, side, f1), e = lat(ei, side, f1);
      const u = k * P.ds, w0 = (ei - hw) * f0, w1 = (ei - hw) * f1;
      const uv = [[u, w0], [u + P.ds, w0], [u + P.ds, w1], [u, w1]];
      G.mat([0.15, 0.15, 0.175], 0.26, 0.9, 0, KIND.PANEL, 0.3);
      G.quad(at(i, a, -0.02), at(j, b, -0.02), at(j, d, -0.02), at(i, e, -0.02), null, uv);
      G.mat([0.09, 0.09, 0.11], 0.4, 0.85, 0, KIND.PANEL, 0.6);
      G.quad(at(i, a, -0.8), at(j, b, -0.8), at(j, d, -0.8), at(i, e, -0.8), null, uv);
      const col = tone((f0 + f1) / 2, side);
      const shut = Math.min(P.warpK[i], P.warpK[j]);
      if (k % 4 === 0 && ei - hw > 1 && shut > 0.8) {
        G.mat(col, 0.4, 0, 2.7);
        G.beam(at(i, a, 0.02), at(i, e, 0.02), 0.14, 0.035);
        G.mat([0.4, 0.4, 0.46], 0.25, 1);
        G.beam(at(i, a, -0.95), at(i, e, -0.95), 0.3, 0.26);
      }
      if ((q === 2 || q === 6) && shut > 0.8) {
        G.mat(dark(col, 0.9), 0.4, 0, 1.7);
        G.beam(at(i, a, 0.02), at(j, b, 0.02), 0.05, 0.03);
      }
    }
    // the lip of the ramp, where the walls are still opening
    if (Math.min(P.warpK[i], P.warpK[j]) <= 0.8) for (const side of [-1, 1]) {
      G.mat(tone(0, side), 0.4, 0, 2.2);
      G.beam(at(i, side * ei, 0.03), at(j, side * ej, 0.03), 0.16, 0.06);
    }
    if (P.warpK[i] > 0.97 && k % 4 === 0) {
      const H = L.roof(M.RO, c[0], c[2]);
      H.mat([1, 0.2, 0.05], 0.4, 0, 3.4);
      for (const side of [-1, 1]) {
        const l = side * ei * 0.97;
        for (const e of [-2.2, 2.2]) H.beam(at(i, l + e, 0.07), at(P.wrap(i + 2), l, 0.07), 0.16, 0.05);
      }
    }
  }
  // the mouths: a thick lit collar
  for (const k of [W.ramp, W.n - W.ramp]) {
    const i = P.wrap(W.i0 + k), e = P.ext[i];
    const c = at(i, 0, 0), G = L.roof(M.ALL, c[0], c[2]);
    for (let q = 0; q < 40; q++) {
      const l0 = -e + (2 * e * q) / 40, l1 = -e + (2 * e * (q + 1)) / 40;
      if (Math.abs(l0 + l1) / 2 < hw - 0.4) continue;
      G.mat([0.42, 0.42, 0.5], 0.2, 1);
      G.beam(at(i, l0, -0.75), at(i, l1, -0.75), 1.1, 0.72);
      G.mat(tone(Math.max(0, (Math.abs(l0) - hw) / (e - hw)), q < 20 ? -1 : 1), 0.4, 0, 3);
      G.beam(at(i, l0, 0.02), at(i, l1, 0.02), 0.5, 0.05);
    }
  }
}

