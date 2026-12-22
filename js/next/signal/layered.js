// LAYERED GRID in NEXT GEN (what each entry does: next/courses.js).

import { M } from '../../world/shift.js';
import { mulberry32 } from '../../core/util.js';
import { KIND } from '../shade.js';
import { LOOK, arr } from '../geo.js';
import { V, UP, dark, tube, free, bulk } from '../parts.js';

// An interchange: the road climbs through portals over a lit street grid, while each world runs its own elevated railway
// over the top, a bronze viaduct with night expresses and a glass tube line with a maglev.
function layered(world, L) {
  const main = world.main;
  const rnd = mulberry32(2207);
  for (let i = 10; i < main.N; i += 40) {
    const k = i / 40;
    const red = k % 2 < 1;
    portal(world, L, i, red ? M.R : M.B, red);
    // the other world's, set higher and askew, hung with lamps
    skewFrame(L, main, i, red ? M.B : M.R, !red);
  }
  for (let i = 0; i < main.N; i += 11) for (const s of [-1, 1]) {
    const p = main.point(i, s * (main.halfW + 30), 0, V());
    if (!free(world, p.x, p.z, 14)) continue;
    const h = 30 + rnd() * 60;
    L.tower((i + (s > 0 ? 1 : 0)) % 2 ? M.R : M.B, p.x, world.floorY, p.z, 10 + rnd() * 5, h, 10 + rnd() * 5, Math.atan2(main.thx[i], main.thz[i]) + (rnd() - 0.5) * 0.3);
  }
  railway(world, L, M.R, 0.42, -0.12);
  railway(world, L, M.B, -0.92, 0.16);
}

function portal(world, L, i, mask, red) {
  const main = world.main, hw = main.halfW;
  const p = main.point(i, 0, 0, V());
  const yaw = Math.atan2(main.thx[i], main.thz[i]);
  const G = L.g(mask, p.x, p.z);
  const K = red ? LOOK.red : LOOK.blue;
  const at = (lat, y, f = 0) => { const q = main.point(i, lat, 0, V()); return [q.x + main.thx[i] * f, q.y + y, q.z + main.thz[i] * f]; };
  for (const s of [-1, 1]) {
    const q = main.point(i, s * (hw + 3), 0, V());
    const top = q.y + 16, y0 = world.floorY;
    bulk(L, mask, q.x, (top + y0) / 2, q.z, 2.2, top - y0, 2.2, yaw);
    if (red) {
      // a riveted leg, waisted, on a stone foot
      G.mat(dark(K.skin, 2.2), 0.34, 0.8, 0, KIND.PANEL, 0.3 + s * 0.1);
      G.box(q.x, (top + q.y - 2) / 2, q.z, 1.5, top - q.y + 2, 1.9, yaw, 0.14);
      G.mat(K.trim, 0.28, 1);
      for (const y of [-1.6, 2.2, 10.4, 15.2]) G.box(q.x, q.y + y, q.z, 2.0, 0.34, 2.4, yaw, 0.06);
      for (const f of [-1, 1]) G.beam(at(s * (hw + 3), 9.6, f * 0.7), at(s * (hw - 3.2), 16.2, f * 0.7), 0.2, 0.32);
      G.mat(K.light, 0.4, 0, 2.8);
      for (const f of [-1, 1]) G.beam(at(s * (hw + 3), 2.8, f * 1.0), at(s * (hw + 3), 9.8, f * 1.0), 0.05, 0.16);
    } else {
      // a pair of steel blades leaning together, light held between them
      G.mat(K.trim, 0.18, 1);
      for (const f of [-1, 1]) G.beam(at(s * (hw + 3.4), -2, f * 1.7), at(s * (hw + 2.6), 16.4, f * 0.55), 0.22, 0.5);
      G.mat(K.hot, 0.4, 0, 2.6);
      G.beam(at(s * (hw + 3.2), 0.6), at(s * (hw + 2.75), 15), 0.07, 0.07);
    }
    G.mat([0.2, 0.2, 0.22], 0.8, 0.05, 0, KIND.CONCRETE, 0.4);
    const h = q.y - 2 - y0;
    if (h > 1) G.box(q.x, y0 + h / 2, q.z, 2.4, h, 2.8, yaw, 0.3);
  }
  // the crosspiece
  const w = hw + 6;
  if (red) {
    const n = 12;
    G.mat(dark(K.skin, 2.6), 0.3, 0.8, 0, KIND.PANEL, 0.6);
    for (const y of [15.6, 18.6]) for (const f of [-1, 1]) G.beam(at(-w, y, f), at(w, y, f), 0.2, 0.26);
    G.mat(K.trim, 0.3, 1);
    for (let k = 0; k < n; k++) for (const f of [-1, 1]) G.beam(at(-w + (2 * w * k) / n, k % 2 ? 18.6 : 15.6, f), at(-w + (2 * w * (k + 1)) / n, k % 2 ? 15.6 : 18.6, f), 0.1, 0.12);
    G.mat(K.light, 0.4, 0, 0, KIND.HAZARD, 0, 0.9);
    for (const f of [-1, 1]) G.quad(at(-w * 0.62, 16.4, f * 1.24), at(w * 0.62, 16.4, f * 1.24), at(w * 0.62, 17.6, f * 1.24), at(-w * 0.62, 17.6, f * 1.24), [main.thx[i] * f, 0, main.thz[i] * f]);
  } else {
    G.mat(K.skin.map((x) => x * 1.8), 0.2, 0.9, 0, KIND.PANEL, 0.2);
    G.box(p.x, p.y + 17, p.z, w * 2, 1.3, 2.6, yaw, 0.4);
    G.mat(K.hot, 0.3, 0, 3);
    for (const f of [-1, 1]) G.beam(at(-w * 0.96, 16.7, f * 1.32), at(w * 0.96, 16.7, f * 1.32), 0.06, 0.1);
  }
  // floods under it, thrown on the road
  for (const lat of [-hw * 0.5, hw * 0.5]) {
    const c = red ? [1, 0.45, 0.16] : [0.35, 0.75, 1];
    G.mat(c, 0.4, 0, 3.2);
    G.box(...at(lat, 15.2), 2.2, 0.14, 0.7, yaw, 0.02);
    G.halo(at(lat, 15.0), 2.6, dark(c, 0.55));
    G.shaft(at(lat, 15.1), at(lat, 0.05), 4.6, dark(c, 0.085));
    G.pool(at(lat, 0.06), arr(V(main.rightX(i), 0, main.rightZ(i))), [main.thx[i], main.ty?.[i] || 0, main.thz[i]], 4.4, dark(c, 0.13), 1.5);
  }
}

function skewFrame(L, main, i, mask, red) {
  const p = main.point(i, 0, 0, V());
  const yaw = Math.atan2(main.thx[i], main.thz[i]) + 0.5;
  const G = L.g(mask, p.x, p.z);
  const K = red ? LOOK.red : LOOK.blue;
  const w = (main.halfW + 6) * 0.7;
  const at = (x, y, z) => [p.x + x * Math.cos(yaw) + z * Math.sin(yaw), p.y + 24 + y, p.z - x * Math.sin(yaw) + z * Math.cos(yaw)];
  G.mat(K.trim, 0.25, 1);
  for (const y of [-0.8, 0.8]) for (const z of [-1, 1]) G.beam(at(-w, y, z), at(w, y, z), 0.12);
  for (let k = 0; k <= 10; k++) for (const z of [-1, 1]) G.beam(at(-w + (w * k) / 5, -0.8, z), at(-w + (w * Math.min(10, k + 1)) / 5, 0.8, z), 0.06);
  G.mat(K.light, 0.4, 0, 2.4);
  G.beam(at(-w, -0.95, 0), at(w, -0.95, 0), 0.1, 0.05);
  for (const s of [-1, 1]) G.halo(at(s * w, 0, 0), 2.4, dark(K.light, 0.6));
}

// An elevated line straight across the map, humped to clear every road under it, with a train on it.
function railway(world, L, mask, yaw, off) {
  const red = mask === M.R;
  const K = red ? LOOK.red : LOOK.blue;
  const m = world.main;
  let cx = 0, cz = 0, R = 0;
  for (let i = 0; i < m.N; i++) { cx += m.px[i] / m.N; cz += m.pz[i] / m.N; }
  for (let i = 0; i < m.N; i++) R = Math.max(R, Math.hypot(m.px[i] - cx, m.pz[i] - cz));
  const dx = Math.sin(yaw), dz = Math.cos(yaw), rx = dz, rz = -dx;
  cx += rx * off * R * 2; cz += rz * off * R * 2;
  const step = 9, n = Math.ceil((R * 2 + 900) / step);
  const X = (k) => cx + dx * (k - n / 2) * step, Z = (k) => cz + dz * (k - n / 2) * step;
  // how high the roads come near each point, then the smoothest line over all of them
  const need = Array.from({ length: n + 1 }, (_, k) => {
    let y = world.floorY + (red ? 20 : 27);
    for (const p of world.paths) for (let i = 0; i < p.N; i += 2) if ((p.px[i] - X(k)) ** 2 + (p.pz[i] - Z(k)) ** 2 < (p.halfW + 7) ** 2) y = Math.max(y, p.py[i] + (red ? 28 : 31));
    return y;
  });
  let H = need.slice();
  const win = 14;
  H = H.map((_, k) => Math.max(...need.slice(Math.max(0, k - win), k + win + 1)));
  for (let q = 0; q < 3; q++) H = H.map((_, k) => { let a = 0, c = 0; for (let j = -win / 2; j <= win / 2; j++) { const v = H[Math.max(0, Math.min(n, k + j))]; a += v; c++; } return a / c; });
  const P = (k, lat = 0, y = 0) => { const f = Math.max(0, Math.min(n - 0.001, k)), a = Math.floor(f), h = H[a] + (H[a + 1] - H[a]) * (f - a); return [X(f) + rx * lat, h + y, Z(f) + rz * lat]; };
  for (let k = 0; k < n; k++) {
    const [x, , z] = P(k);
    const G = L.g(mask, x, z);
    if (red) {
      // twin plate girders with a walkway, a lit band along the foot
      G.mat(dark(K.skin, 2.2), 0.36, 0.8, 0, KIND.PANEL, 0.5);
      for (const s of [-1, 1]) G.beam(P(k, s * 2.1, -1.1), P(k + 1, s * 2.1, -1.1), 0.24, 1.1);
      G.quad(P(k, -2.1, -0.5), P(k + 1, -2.1, -0.5), P(k + 1, 2.1, -0.5), P(k, 2.1, -0.5));
      G.mat(K.trim, 0.3, 1);
      for (const s of [-1, 1]) {
        G.beam(P(k, s * 2.1, 0.1), P(k + 1, s * 2.1, 0.1), 0.42, 0.1);
        G.beam(P(k, s * 2.4, -2.1), P(k, s * 2.4, 0.05), 0.1, 0.16);
      }
      G.mat(K.light, 0.4, 0, 2.2);
      for (const s of [-1, 1]) G.beam(P(k, s * 2.37, -1.9), P(k + 1, s * 2.37, -1.9), 0.04, 0.09);
    } else {
      // one slender beam, hoops of steel round the tube the train flies through
      G.mat(K.trim, 0.2, 1);
      G.beam(P(k, 0, -0.9), P(k + 1, 0, -0.9), 0.8, 0.45);
      G.mat(K.hot, 0.3, 0, 2.4);
      for (const s of [-1, 1]) G.beam(P(k, s * 0.86, -0.9), P(k + 1, s * 0.86, -0.9), 0.04, 0.08);
      G.mat(K.trim, 0.2, 1);
      const c = P(k, 0, 1.5);
      L.arc(G, { x: c[0], y: c[1], z: c[2] }, V(rx, 0, rz), UP, 2.9, 0.12, 0.16, 20, Math.PI * 2, 0, [K.trim, 0.2, 1], [K.light, 0.4, 0, 1.6]);
      for (const a of [0.35, 1.2, 1.94, 2.79]) G.beam(P(k, Math.cos(a) * 2.9, 1.5 + Math.sin(a) * 2.9), P(k + 1, Math.cos(a) * 2.9, 1.5 + Math.sin(a) * 2.9), 0.05);
    }
    if (k % 4 === 0 && free(world, x, z, 5)) {
      const y1 = P(k)[1] - 2.2, h = y1 - world.floorY;
      if (red) {
        // a pointed bronze trestle
        G.mat(dark(K.skin, 1.8), 0.4, 0.75, 0, KIND.PANEL, 0.1);
        for (const s of [-1, 1]) G.beam([x + rx * s * 4.2, world.floorY, z + rz * s * 4.2], [x + rx * s * 1.7, y1, z + rz * s * 1.7], 0.5, 0.6);
        G.mat(K.trim, 0.3, 1);
        for (let q = 1; q < Math.floor(h / 8); q++) { const t = (q * 8) / h, w = 4.2 - 2.5 * t; G.beam([x - rx * w, world.floorY + t * h, z - rz * w], [x + rx * w, world.floorY + t * h, z + rz * w], 0.22); }
      } else {
        G.mat([0.2, 0.21, 0.24], 0.5, 0.3, 0, KIND.CONCRETE, 0.2);
        G.prism(x, z, Array.from({ length: 14 }, (_, q) => [Math.cos((q / 14) * 6.2832) * 1.5, Math.sin((q / 14) * 6.2832) * 1.5]), world.floorY, y1 + 0.9, { s0: 1.25, s1: 0.75, smooth: true });
      }
    }
  }
  // the train
  const cars = [];
  const len = red ? 17 : 21, count = 5;
  for (let q = 0; q < count; q++) {
    const end = q === 0 ? 1 : q === count - 1 ? -1 : 0;
    const o = L.piece(mask, (G) => coach(G, K, red, len - 1, end));
    world.group.add(o);
    cars.push(o);
  }
  const a = V(), b = V();
  world.animated.push((t) => {
    const span = n * step + 300;
    const lead = ((t * (red ? 46 : 74) + (red ? 420 : 900)) % span) - 40;
    cars.forEach((o, q) => {
      const s = (lead - q * len) / step;
      o.visible = s > 1 && s < n - 3;
      if (!o.visible) return;
      a.set(...P(s - len / step / 2)); b.set(...P(s + len / step / 2));
      o.position.lerpVectors(a, b, 0.5);
      o.lookAt(b);
    });
  });
}

// A railway coach along z, its floor at y = 0: windows lit down both sides, a nose at the ends of the train.
function coach(G, K, red, len, end) {
  const z0 = -len / 2, z1 = len / 2;
  const w = red ? 1.5 : 1.6, h = red ? 3.3 : 3.0;
  const sec = red ? [[-w, 0.35], [w, 0.35], [w, h - 0.7], [w * 0.55, h], [-w * 0.55, h], [-w, h - 0.7]] : [[-w * 0.6, 0], [w * 0.6, 0], [w, 0.8], [w, h - 1.1], [w * 0.5, h], [-w * 0.5, h], [-w, h - 1.1], [-w, 0.8]];
  const cy = h / 2;
  const F = (z, k) => ({ p: [0, cy * (1 - k) * (red ? 1 : 0.55), z], s: [k, 0, 0], t: [0, k, 0] });
  const fr = [F(z0, 1), F(z1, 1)];
  if (end > 0) fr.push(...(red ? [F(z1 + 1.6, 0.72)] : [F(z1 + 2.2, 0.86), F(z1 + 4.6, 0.5), F(z1 + 5.8, 0.16)]));
  if (end < 0) fr.unshift(...(red ? [F(z0 - 1.6, 0.72)] : [F(z0 - 5.8, 0.16), F(z0 - 4.6, 0.5), F(z0 - 2.2, 0.86)]));
  G.sweep(fr, sec, { base: red ? [[0.34, 0.02, 0.018], 0.22, 0.65, 0, KIND.PANEL, 0.4] : [[0.42, 0.52, 0.64], 0.16, 0.95, 0, KIND.PANEL, 0.4] });
  G.mat(red ? [1, 0.52, 0.18] : [0.4, 0.8, 1], 0.3, 0, 1.5);
  const n = red ? 9 : 5;
  for (const s of [-1, 1]) for (let q = 0; q < n; q++) {
    const z = z0 + ((q + 0.5) / n) * len;
    G.box(s * (w + 0.01), red ? 1.75 : 1.45, z, 0.06, red ? 0.85 : 0.6, (len / n) * (red ? 0.62 : 0.88), 0, 0.01);
  }
  G.mat(K.trim, 0.25, 1);
  for (const s of [-1, 1]) G.box(s * (w + 0.02), red ? 1.1 : 0.9, 0, 0.08, 0.1, len, 0, 0.01);
  G.mat(K.light, 0.4, 0, 3);
  if (end) for (const s of [-1, 1]) G.box(s * 0.8, 1.0, end > 0 ? z1 + (red ? 1.62 : 4.2) : z0 - (red ? 1.62 : 4.2), 0.5, 0.2, 0.2, 0, 0.02);
}

export default { decor: layered, floor: 'city', haze: 0.0012 };
