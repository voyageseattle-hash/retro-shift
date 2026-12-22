// ORBITAL LOOPS in NEXT GEN (what each entry does: next/courses.js).

import { M } from '../../world/shift.js';
import { mulberry32 } from '../../core/util.js';
import { KIND } from '../shade.js';
import { LOOK, arr, redTower, blueTower } from '../geo.js';
import { V, UP, dark } from '../parts.js';

// Over the weather: a road strung between ring stations above a sea of cloud, a banded giant with rings filling the sky
// (env.js). Each station is a wheel from one world with the other's turning inside it.
function orbital(world, L) {
  const main = world.main;
  const rnd = mulberry32(4407);
  for (let i = 30; i < main.N; i += 110) {
    const s = (i / 110) % 2 < 1 ? 1 : -1;
    const c = main.point(i, s * (main.halfW + 46), 38, V());
    const u = V(main.thx[i], 0, main.thz[i]).normalize(), r = V(main.rightX(i), 0, main.rightZ(i));
    station(world, L, c, u, r, s > 0 ? M.R : M.B, s > 0 ? M.B : M.R, i);
  }
  let cx = 0, cz = 0;
  for (let i = 0; i < main.N; i++) { cx += main.px[i] / main.N; cz += main.pz[i] / main.N; }
  for (let k = 0; k < 34; k++) satellite(L, k % 2 ? M.R : M.B, cx + (rnd() - 0.5) * 900, world.maxY + 24 + rnd() * 110, cz + (rnd() - 0.5) * 900, rnd() * 6.28, 0.8 + rnd() * 1.1);
}

function station(world, L, c, u, r, outer, inner, seed) {
  L.hoop(outer, c, u, UP, 36, 6, 72);
  const G = L.g(outer, c.x, c.z);
  const K = outer === M.R ? LOOK.red : LOOK.blue;
  // berths round the rim: lit cabins on its outer face, beacons between them
  const w = r;
  const n = 18;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const d = V().addScaledVector(u, Math.cos(a)).addScaledVector(UP, Math.sin(a));
    const t = V().addScaledVector(u, -Math.sin(a)).addScaledVector(UP, Math.cos(a));
    const P = (q, z, e = 0) => arr(c.clone().addScaledVector(d, q).addScaledVector(w, z).addScaledVector(t, e));
    if (Math.sin(a) < -0.86) continue; // (the lowest hang nearest the road)
    G.mat(dark(K.skin, 2.2), 0.3, 0.85, 0, KIND.PANEL, (k * 0.37) % 1);
    G.beam(P(41.4, -2.4), P(41.4, 2.4), 1.5, 2.6);
    G.mat(K.hot, 0.4, 0, 1.5);
    for (const z of [-1, 1]) G.beam(P(41.6, z * 2.46, -1.8), P(41.6, z * 2.46, 1.8), 0.36, 0.05);
    G.mat(K.trim, 0.25, 1);
    G.beam(P(43.8, 0), P(47, 0), 0.1);
    G.mat(K.light, 0.4, 0, 5);
    G.box(...P(47.1, 0), 0.5, 0.5, 0.5, 0, 0.05);
    if (k % 3 === 0) G.halo(P(47.1, 0), 4.5, dark(K.light, 0.8));
  }
  // the wheel inside: a piece of its own, turning if there's room for it to
  const room = world.paths.every((p) => { for (let i = 0; i < p.N; i += 2) if (Math.hypot(p.px[i] - c.x, p.py[i] - c.y, p.pz[i] - c.z) < 31 + p.halfW) return false; return true; });
  const Ki = inner === M.R ? LOOK.red : LOOK.blue;
  const o = L.piece(inner, (H) => {
    const O = V();
    const skin = inner === M.R ? [0.50, 0.018, 0.022] : [0.012, 0.085, 0.50];
    L.arc(H, O, V(1, 0, 0), UP, 28 + 1.5, 1.5, 1.86, 64, Math.PI * 2, 0, [skin, 0.22, 0.45, 0, KIND.PANEL, 0.4], [Ki.light, 0.4, 0, 3.2]);
    H.mat(Ki.trim, 0.22, 1);
    if (room) {
      // spokes to a hub, where the drive burns
      for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2; H.beam([Math.cos(a) * 28, Math.sin(a) * 28, 0], [Math.cos(a) * 4, Math.sin(a) * 4, 0], 0.32, 0.5); }
      H.mat(dark(Ki.skin, 2.4), 0.25, 0.9, 0, KIND.PANEL, 0.2);
      L.arc(H, O, V(1, 0, 0), UP, 4, 0.9, 2.4, 24, Math.PI * 2, 0, [dark(Ki.skin, 2.4), 0.25, 0.9, 0, KIND.PANEL, 0.2], [Ki.hot, 0.4, 0, 3.4]);
    }
  });
  o.position.copy(c);
  const yaw = Math.atan2(-r.z, r.x);
  o.rotation.y = yaw;
  world.group.add(o);
  if (room) world.animated.push((t) => { o.rotation.y = yaw + t * 0.22 + seed; });
}

function satellite(L, mask, x, y, z, yaw, k) {
  const red = mask === M.R, K = red ? LOOK.red : LOOK.blue;
  const G = L.g(mask, x, z);
  const cs = Math.cos(yaw), sn = Math.sin(yaw);
  const at = (a, b, c) => [x + (a * cs + c * sn) * k, y + b * k, z + (-a * sn + c * cs) * k];
  G.mat(dark(K.skin, 2.4), 0.26, 0.9, 0, KIND.PANEL, (x * 0.01) % 1);
  G.prism(x, z, Array.from({ length: 8 }, (_, q) => [Math.cos((q / 8) * 6.2832 + 0.39) * 2.4 * k, Math.sin((q / 8) * 6.2832 + 0.39) * 2.4 * k]), y - 3.2 * k, y + 3.2 * k, { a0: yaw });
  G.mat(K.trim, 0.2, 1);
  G.prism(x, z, Array.from({ length: 8 }, (_, q) => [Math.cos((q / 8) * 6.2832 + 0.39) * 2.5 * k, Math.sin((q / 8) * 6.2832 + 0.39) * 2.5 * k]), y + 1.6 * k, y + 2.2 * k, { a0: yaw });
  G.mat(K.hot, 0.4, 0, 2.6);
  G.prism(x, z, Array.from({ length: 8 }, (_, q) => [Math.cos((q / 8) * 6.2832 + 0.39) * 2.46 * k, Math.sin((q / 8) * 6.2832 + 0.39) * 2.46 * k]), y - 0.5 * k, y - 0.2 * k, { a0: yaw, cap: false });
  // the wings: dark cells in a bright frame
  for (const s of [-1, 1]) {
    G.mat(K.trim, 0.25, 1);
    G.beam(at(s * 2.2, 0, 0), at(s * 4, 0, 0), 0.16 * k);
    for (const c of [-2.3, 2.3]) G.beam(at(s * 4, 0, c), at(s * 13, 0, c), 0.1 * k);
    for (let q = 0; q <= 3; q++) G.beam(at(s * (4 + q * 3), 0, -2.3), at(s * (4 + q * 3), 0, 2.3), 0.08 * k);
    G.mat(red ? [0.10, 0.012, 0.010] : [0.008, 0.03, 0.12], 0.12, 0.6, 0, KIND.PANEL, 0.5);
    G.quad(at(s * 4, 0, -2.3), at(s * 13, 0, -2.3), at(s * 13, 0, 2.3), at(s * 4, 0, 2.3), [0, 1, 0]);
  }
  G.halo(at(0, -3.4, 0), 3.4 * k, dark(K.light, 0.9));
}

// What stands round the edge of that sky: cities on floating discs, and tethers going up out of sight.
function skyline(world, { sunDir, moonDir }) {
  const L = world.layers, m = world.main;
  let cx = 0, cz = 0, R = 0;
  for (let i = 0; i < m.N; i++) { cx += m.px[i] / m.N; cz += m.pz[i] / m.N; }
  for (const p of world.paths) for (let i = 0; i < p.N; i += 4) R = Math.max(R, Math.hypot(p.px[i] - cx, p.pz[i] - cz));
  const rnd = mulberry32(4411);
  const n = 26;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rnd() * 0.12, rr = R + 170 + rnd() * 520;
    const x = cx + Math.sin(a) * rr, z = cz + Math.cos(a) * rr;
    const d = V(Math.sin(a), 0, Math.cos(a));
    const red = d.dot(sunDir) - d.dot(moonDir) + (rnd() - 0.5) * 0.9 > 0;
    const mask = red ? M.R : M.B, K = red ? LOOK.red : LOOK.blue, G = L.g(mask, x, z);
    if (k % 4 === 0) {
      // a tether with its climbers
      const top = world.floorY + 1100;
      G.mat(dark(K.trim, 0.8), 0.3, 1);
      G.beam([x, world.floorY - 5, z], [x, top, z], 1.5);
      for (let q = 0; q < 7; q++) {
        const y = world.floorY + 40 + q * 120 + rnd() * 60;
        G.mat(dark(K.skin, 2), 0.3, 0.85, 0, KIND.PANEL, rnd());
        const o = Array.from({ length: 14 }, (_, e) => [Math.cos((e / 14) * 6.2832) * 7, Math.sin((e / 14) * 6.2832) * 7]);
        G.prism(x, z, o, y, y + 7, { smooth: true, s0: 0.7, s1: 1 });
        G.mat(K.light, 0.4, 0, 3);
        G.prism(x, z, o, y + 5.4, y + 6.2, { smooth: true, s0: 0.99, s1: 1.01, cap: false });
        G.halo([x, y + 5, z], 16, dark(K.light, 0.35));
      }
      continue;
    }
    const y = world.floorY + 14 + rnd() * 95, r = 26 + rnd() * 30;
    const disc = Array.from({ length: 22 }, (_, e) => [Math.cos((e / 22) * 6.2832) * r, Math.sin((e / 22) * 6.2832) * r]);
    G.mat(dark(K.skin, 1.8), 0.35, 0.8, 0, KIND.PANEL, rnd());
    G.prism(x, z, disc, y - 3, y, { smooth: true, s0: 1, s1: 1 });
    G.prism(x, z, disc, y - 3 - r * 0.75, y - 3, { smooth: true, s0: 0.08, s1: 0.86, cap: false });
    G.mat(K.light, 0.4, 0, 3);
    G.prism(x, z, disc, y - 2, y - 1.2, { smooth: true, s0: 1.01, s1: 1.01, cap: false });
    G.halo([x, y - 3 - r * 0.7, z], r * 0.6, dark(K.light, 0.7));
    const t = 5 + Math.floor(rnd() * 4);
    for (let q = 0; q < t; q++) {
      const b = q ? (q / (t - 1)) * Math.PI * 2 : 0, e = q ? r * 0.62 : 0, w = 9 + rnd() * 6;
      (red ? redTower : blueTower)(G, x + Math.cos(b) * e, y, z + Math.sin(b) * e, w, (q ? 24 : 60) + rnd() * 46, w, rnd() * 3, rnd());
    }
  }
}

export default { decor: orbital, floor: 'clouds', haze: 0.0008, space: 1, skyline, columns: 'keel' };
