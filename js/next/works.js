// The road works crew (game/construction.js) in NEXT GEN: the same pieces at the same size with the same moving parts, as
// real plant. The red world's are lacquered iron with amber lamps, the blue world's glass and steel.

import * as THREE from '../../vendor/three.js';
import { M } from '../world/shift.js';
import { KIND } from './shade.js';
import { LOOK, chamfered } from './geo.js';

const PAINT = {
  red: { body: [0.62, 0.035, 0.018], dark: [0.055, 0.03, 0.03], trim: LOOK.red.trim, lamp: [1, 0.30, 0.04], band: [0.95, 0.72, 0.55] },
  blue: { body: [0.018, 0.13, 0.62], dark: [0.03, 0.04, 0.06], trim: LOOK.blue.trim, lamp: [0.12, 0.55, 1], band: [0.62, 0.80, 0.95] },
};
const TAU = Math.PI * 2;
const circle = (r, n = 16) => Array.from({ length: n }, (_, k) => [Math.cos((k / n) * TAU) * r, Math.sin((k / n) * TAU) * r]);

// L: the course's layers; mask: whose world. Returns a maker of meshes that break up into scrap when hit.
function kit(L, mask) {
  const P = PAINT[mask === M.B ? 'blue' : 'red'];
  const part = (fill, scrap = P.body) => {
    const m = L.piece(mask, (G) => fill(G, P));
    m.userData.hull = true;
    m.userData.scrap = scrap;
    return m;
  };
  const group = (...parts) => { const g = new THREE.Group(); g.add(...parts); return g; };
  return { P, part, group };
}
// A lamp in its own group, so it can pulse: a lens in a collar.
const lampPart = (K, r, col = K.P.lamp) => {
  const m = K.part((G) => { G.mat(col, 0.3, 0, 4); G.prism(0, 0, circle(r, 12), -r * 0.7, r * 0.8, { s1: 0.7, smooth: true }); });
  m.userData.hull = false;
  return m;
};
// A round drum along x.
function drum(G, x, y, z, r, w, n = 18) {
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU, b = ((k + 1) / n) * TAU;
    const p = (q, s) => [x + (s * w) / 2, y + Math.sin(q) * r, z + Math.cos(q) * r], N = (q) => [0, Math.sin(q), Math.cos(q)];
    G.quad(p(a, -1), p(a, 1), p(b, 1), p(b, -1), [N(a), N(a), N(b), N(b)]);
    for (const s of [-1, 1]) G.tri([x + (s * w) / 2, y, z], p(a, s), p(b, s), [s, 0, 0]);
  }
}

export function nextCone(L, mask) {
  const K = kit(L, mask);
  return K.group(K.part((G, P) => {
    G.mat(P.dark, 0.7, 0.1);
    G.box(0, 0.05, 0, 1.0, 0.1, 1.0, 0, 0.04);
    // the cone in five courses: paint, a reflective band, paint, a band, paint
    const r = (y) => 0.38 - (y - 0.1) * 0.35;
    const cut = [0.1, 0.42, 0.58, 0.68, 0.8, 0.98];
    for (let k = 0; k < 5; k++) {
      if (k % 2) G.mat(P.band, 0.3, 0.1, 0.55);
      else G.mat(P.body, 0.38, 0.05, 0.3);
      G.prism(0, 0, circle(1), cut[k], cut[k + 1], { s0: r(cut[k]), s1: r(cut[k + 1]), smooth: true, cap: k === 4 });
    }
  }));
}

export function nextBarrier(L, mask) {
  const K = kit(L, mask), len = 0.95;
  const g = K.group(K.part((G, P) => {
    const prof = [[-0.42, 0], [-0.42, 0.10], [-0.33, 0.24], [-0.17, 0.90], [-0.13, 0.95], [0.13, 0.95], [0.17, 0.90], [0.33, 0.24], [0.42, 0.10], [0.42, 0]];
    G.sweep([{ p: [0, 0, -len], s: [1, 0, 0], t: [0, 1, 0] }, { p: [0, 0, len], s: [1, 0, 0], t: [0, 1, 0] }], prof, { base: [P.body.map((c) => c * 0.8), 0.3, 0.3, 0, KIND.PANEL, 0.3] });
    // chevrons of light down both faces, leaning the way they point
    for (const s of [-1, 1]) {
      const at = (z, y) => [s * (0.33 - ((y - 0.24) / 0.66) * 0.16 + 0.012), y, z];
      for (let k = 0; k < 4; k++) {
        const z = -len + 0.08 + k * 0.45;
        G.mat(P.band, 0.35, 0.1, 0.9);
        G.quad(at(z, 0.28), at(z + 0.17, 0.28), at(z + 0.42, 0.86), at(z + 0.25, 0.86), [s * 0.97, 0.24, 0]);
      }
    }
    G.mat(P.trim, 0.25, 1);
    for (const z of [-len + 0.04, len - 0.04]) G.box(0, 0.93, z, 0.36, 0.10, 0.10, 0, 0.02);
    G.mat(P.dark, 0.4, 0.8);
    G.box(0, 1.0, 0, 0.26, 0.12, 0.26, 0, 0.03);
  }));
  const lamp = lampPart(K, 0.15);
  lamp.position.y = 1.16;
  g.add(lamp);
  g.userData.lamp = lamp;
  return g;
}

export function nextDigger(L, mask) {
  const K = kit(L, mask);
  // tracks: shoes round a rounded run, wheels inside
  const g = K.group(K.part((G, P) => {
    for (const x of [-1.15, 1.15]) {
      const run = [];
      const n = 40, R = 0.43, Z = 1.72;
      for (let k = 0; k < n; k++) {
        const s = (k / n) * (4 * Z + TAU * R);
        if (s < 2 * Z) run.push([-Z + s, 0.45 + R, 0]);
        else if (s < 2 * Z + Math.PI * R) { const a = (s - 2 * Z) / R; run.push([Z + Math.sin(a) * R, 0.45 + Math.cos(a) * R, a]); }
        else if (s < 4 * Z + Math.PI * R) run.push([Z - (s - 2 * Z - Math.PI * R), 0.45 - R, Math.PI]);
        else { const a = (s - 4 * Z - Math.PI * R) / R; run.push([-Z - Math.sin(a) * R, 0.45 - Math.cos(a) * R, a + Math.PI]); }
      }
      for (let k = 0; k < n; k++) {
        const [z, y] = run[k], [z1, y1] = run[(k + 1) % n];
        G.mat(P.dark, 0.5, 0.8);
        const mz = (z + z1) / 2, my = (y + y1) / 2, d = [(z1 - z) * 0.42, (y1 - y) * 0.42];
        G.beam([x - 0.4, my, mz], [x + 0.4, my, mz], Math.max(0.05, Math.abs(d[0]) + 0.02), Math.max(0.05, Math.abs(d[1]) + 0.02));
      }
      G.mat(P.trim, 0.3, 1);
      for (const z of [-Z, -0.86, 0, 0.86, Z]) drum(G, x, 0.45, z, Math.abs(z) > 1.5 ? 0.35 : 0.27, 0.62);
      G.mat(P.body.map((c) => c * 0.5), 0.35, 0.6);
      G.box(x, 0.62, 0, 0.5, 0.18, 3.0, 0, 0.04);
    }
    G.mat(P.dark, 0.4, 0.8);
    G.box(0, 0.72, 0, 1.7, 0.36, 2.2, 0, 0.08);
    G.prism(0, 0, circle(0.85, 20), 0.88, 1.02, { smooth: true });
  }, [0.3, 0.06, 0.04]));
  const upper = new THREE.Group();
  upper.position.y = 1.0;
  upper.add(K.part((G, P) => {
    // the house, its engine louvres, the counterweight round the back
    G.mat(P.body, 0.22, 0.35, 0, KIND.PANEL, 0.4);
    G.prism(0, -0.35, chamfered(2.5, 2.5, 0.22), 0.05, 1.32, { s1: 0.97 });
    G.prism(0, -1.45, chamfered(2.6, 0.85, 0.3), 0.0, 1.05, {});
    G.mat(P.dark, 0.5, 0.7);
    G.box(0.55, 1.36, -0.7, 1.1, 0.14, 1.3, 0, 0.04);
    for (let k = 0; k < 6; k++) for (const s of [-1, 1]) G.box(s * 1.25, 0.42 + k * 0.13, -0.9, 0.06, 0.05, 0.85, 0, 0.01);
    G.mat(P.trim, 0.25, 1);
    G.prism(0.9, -1.5, circle(0.09, 10), 1.0, 1.95, { smooth: true });
    G.prism(0.9, -1.5, circle(0.12, 10), 1.9, 2.05, { smooth: true });
    // hazard band across the counterweight, and its tail lamps
    G.mat(P.band, 0.4, 0, 0, KIND.HAZARD, 0, 0.3);
    G.quad([-0.95, 0.42, -1.885], [0.95, 0.42, -1.885], [0.95, 0.72, -1.885], [-0.95, 0.72, -1.885], [0, 0, -1]);
    G.mat(P.lamp, 0.4, 0, 4);
    for (const s of [-1, 1]) G.box(s * 0.85, 0.24, -1.89, 0.3, 0.1, 0.05, 0, 0.01);
    // the cab: dark glass in a frame, lit from inside
    G.mat([0.02, 0.012, 0.014], 0.06, 0.6);
    G.box(-0.75, 1.02, 1.2, 0.92, 1.24, 1.14, 0, 0.05);
    G.mat(P.body, 0.22, 0.35);
    for (const x of [-1.22, -0.28]) for (const z of [0.62, 1.78]) G.box(x, 1.0, z, 0.09, 1.34, 0.09, 0, 0.02);
    G.box(-0.75, 1.68, 1.2, 1.1, 0.1, 1.3, 0, 0.03);
    G.box(-0.75, 0.40, 1.2, 1.04, 0.16, 1.24, 0, 0.03);
    G.mat(P.lamp, 0.4, 0, 1.6);
    G.box(-0.75, 1.55, 1.2, 0.7, 0.05, 1.17, 0, 0.01);
    // work lights over the windscreen
    G.mat([1, 0.62, 0.35], 0.3, 0, 5);
    for (const x of [-1.05, -0.45]) G.box(x, 1.79, 1.8, 0.2, 0.12, 0.08, 0, 0.02);
  }));
  const beacon = lampPart(K, 0.18, [1, 0.36, 0.03]);
  beacon.position.set(-0.75, 1.86, 1.0);
  upper.add(beacon);
  const ram = (G, P, a, b, r) => {
    const m = a.map((v, q) => v + (b[q] - v) * 0.55);
    G.mat(P.dark, 0.35, 0.8);
    G.beam(a, m, r);
    G.mat([0.6, 0.6, 0.62], 0.12, 1);
    G.beam(m, b, r * 0.55);
  };
  // a cranked arm: cheeks, a spine and pins
  const arm = (len, h0, h1, w, bend) => K.part((G, P) => {
    const n = 6;
    const y = (u) => Math.sin(u * Math.PI) * bend;
    G.mat(P.body, 0.24, 0.35, 0, KIND.PANEL, 0.7);
    for (let k = 0; k < n; k++) {
      const u = k / n, v = (k + 1) / n, hu = (h0 + (h1 - h0) * u) / 2, hv = (h0 + (h1 - h0) * v) / 2, x = w / 2;
      const A = (s, t, q, H) => [s * x, y(q) + t * H, q * len];
      for (const s of [-1, 1]) G.quad(A(s, -1, u, hu), A(s, 1, u, hu), A(s, 1, v, hv), A(s, -1, v, hv), [s, 0, 0]);
      for (const t of [-1, 1]) G.quad(A(-1, t, u, hu), A(1, t, u, hu), A(1, t, v, hv), A(-1, t, v, hv));
    }
    G.mat(P.trim, 0.25, 1);
    drum(G, 0, 0, 0, h0 * 0.42, w * 1.25, 14);
    drum(G, 0, 0, len, h1 * 0.52, w * 1.3, 14);
    ram(G, P, [0, y(0.25) + h0 * 0.75, len * 0.2], [0, y(0.8) + h1 * 0.85, len * 0.86], 0.09);
  });
  const boom = new THREE.Group();
  boom.position.set(0.5, 1.3, 0.9);
  boom.add(arm(3.4, 0.62, 0.42, 0.46, 0.34));
  const stick = new THREE.Group();
  stick.position.set(0, 0, 3.4);
  stick.add(arm(2.8, 0.44, 0.28, 0.34, 0.06));
  const bucket = new THREE.Group();
  bucket.position.set(0, 0, 2.8);
  bucket.add(K.part((G, P) => {
    // a scoop: a curved back between two cheeks, teeth along the lip
    const n = 8, W = 0.55;
    const p = (k) => { const a = 0.5 + (k / n) * 3.0; return [-0.42 - Math.cos(a) * 0.46, 0.28 - Math.sin(a) * 0.46]; };
    G.mat(P.dark, 0.4, 0.85);
    for (let k = 0; k < n; k++) {
      const [y0, z0] = p(k), [y1, z1] = p(k + 1);
      G.quad([-W, y0, z0], [W, y0, z0], [W, y1, z1], [-W, y1, z1]);
      for (const s of [-1, 1]) G.tri([s * W, -0.42, 0.28], [s * W, y0, z0], [s * W, y1, z1], [s, 0, 0]);
    }
    const [ly, lz] = p(0), [my, mz] = p(n);
    G.mat(P.trim, 0.2, 1);
    for (let q = -2; q <= 2; q++) for (const [y, z] of [[my, mz]]) G.beam([q * 0.25, y, z], [q * 0.25, y - 0.08, z + 0.26], 0.05, 0.035);
    G.beam([-W, my, mz], [W, my, mz], 0.05);
    G.beam([-W, ly, lz], [W, ly, lz], 0.04);
    drum(G, 0, 0, 0, 0.2, 0.7, 12);
  }));
  stick.add(bucket);
  boom.add(stick);
  upper.add(boom);
  g.add(upper);
  g.userData = { upper, boom, stick, bucket, beacon };
  return g;
}

export function nextCrane(L, mask, height, reach, tx) {
  const K = kit(L, mask), half = 1.1;
  const g = K.group(K.part((G, P) => {
    G.mat(P.dark, 0.6, 0.4, 0, KIND.CONCRETE, 0.4);
    G.box(0, 0.35, 0, 3.6, 0.9, 3.6, 0, 0.1);
    for (const [x, z] of [[-half, -half], [half, -half], [half, half], [-half, half]]) { G.mat(P.body, 0.28, 0.4); G.beam([x, 0, z], [x, height, z], 0.13); }
    for (let y = 0, q = 0; y < height - 0.1; y += 2.4, q++) {
      const y1 = Math.min(height, y + 2.4);
      for (const [a, b] of [[[-half, -half], [half, -half]], [[half, -half], [half, half]], [[half, half], [-half, half]], [[-half, half], [-half, -half]]]) {
        G.mat(P.body, 0.28, 0.4);
        G.beam([a[0], y1, a[1]], [b[0], y1, b[1]], 0.08);
        G.beam(q % 2 ? [a[0], y, a[1]] : [a[0], y1, a[1]], q % 2 ? [b[0], y1, b[1]] : [b[0], y, b[1]], 0.06);
      }
    }
    G.mat(P.trim, 0.25, 1);
    G.prism(0, 0, circle(1.7, 20), height - 0.35, height, { smooth: true });
    G.mat(P.lamp, 0.4, 0, 3);
    G.prism(0, 0, circle(1.73, 20), height - 0.22, height - 0.14, { smooth: true, cap: false });
  }));
  const top = new THREE.Group();
  top.position.y = height;
  const jw = 0.7, jh = 1.1, ay = jh + 4.5;
  top.add(K.part((G, P) => {
    G.mat(P.body, 0.28, 0.4);
    for (const z of [-jw, jw]) {
      G.beam([-6, 0, z], [reach, 0, z], 0.1);
      G.beam([-6, jh, z], [reach - 1.5, jh, z], 0.08);
      G.beam([reach - 1.5, jh, z], [reach, 0, z], 0.08);
    }
    G.beam([reach, 0, -jw], [reach, 0, jw], 0.1);
    for (let x = -6; x <= reach; x += 2.5) {
      const x1 = Math.min(reach - 1.5, x + 2.5);
      for (const z of [-jw, jw]) { G.beam([x, 0, z], [(x + x1) / 2, jh, z], 0.045); G.beam([(x + x1) / 2, jh, z], [x1, 0, z], 0.045); }
      G.beam([Math.min(x, reach - 1.5), jh, -jw], [Math.min(x, reach - 1.5), jh, jw], 0.05);
      G.beam([x, 0, -jw], [x, 0, jw], 0.05);
    }
    for (const [x, z] of [[-half, -half], [half, -half], [half, half], [-half, half]]) G.beam([x, jh, z], [0, ay, 0], 0.1);
    G.mat(P.trim, 0.2, 1);
    G.beam([0, ay, 0], [reach - 2, jh, 0], 0.045);
    G.beam([0, ay, 0], [reach * 0.5, jh, 0], 0.04);
    G.beam([0, ay, 0], [-5.5, jh, 0], 0.05);
    G.mat([0.2, 0.2, 0.22], 0.8, 0.05, 0, KIND.CONCRETE, 0.6);
    for (let k = 0; k < 3; k++) G.box(-5.55 + k * 0.56, -0.6, 0, 0.5, 1.4, 2.2, 0, 0.06);
    // the driver's cab under the slew ring, lit
    G.mat(P.dark, 0.1, 0.7);
    G.box(1.7, -0.75, -1.3, 1.3, 1.5, 1.2, 0, 0.1);
    G.mat(P.lamp, 0.3, 0, 1.4);
    G.box(1.75, -0.55, -1.3, 1.24, 0.5, 1.26, 0, 0.03);
    G.mat(P.dark, 0.35, 0.8);
    G.box(tx, -0.35, 0, 1.2, 0.5, 1.0, 0, 0.08);
    G.mat(P.lamp, 0.4, 0, 3);
    G.box(tx, -0.35, 0, 1.24, 0.08, 1.04, 0, 0.01);
    // a run of light along the jib over the road
    for (const z of [-jw, jw]) G.box(reach * 0.55, -0.12, z, reach * 0.8, 0.05, 0.08, 0, 0.01);
  }));
  const lamps = [[0, ay + 0.3, 0], [reach - 0.3, 0.3, 0]].map(([x, y, z]) => {
    const l = lampPart(K, 0.26, [1, 0.36, 0.03]);
    l.position.set(x, y, z);
    top.add(l);
    return l;
  });
  g.add(top);
  // the cables: one-metre rods, stretched and aimed each frame (poseCable)
  const cable = new THREE.Group();
  for (let k = 0; k < 2; k++) cable.add(K.part((G, P) => { G.mat(P.trim, 0.3, 1); G.beam([0, 0, 0], [0, 1, 0], 0.045); }));
  // the load: a glass case in a steel frame, slung from its corners
  const crate = K.group(K.part((G, P) => {
    const ice = mask === M.B;
    G.mat(ice ? [0.02, 0.24, 0.85] : P.body, 0.1, ice ? 0 : 0.5, 0, ice ? KIND.ICE : KIND.PANEL, 0.4);
    G.box(0, 0, 0, 1.78, 1.78, 1.78, 0, 0.08);
    G.mat(P.trim, 0.22, 1);
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      G.box(0, s * 0.92, t * 0.92, 2, 0.16, 0.16, 0, 0.03);
      G.box(s * 0.92, 0, t * 0.92, 0.16, 2, 0.16, 0, 0.03);
      G.box(s * 0.92, t * 0.92, 0, 0.16, 0.16, 2, 0, 0.03);
      G.beam([s * 0.9, -0.9, t * 0.97], [-s * 0.9, 0.9, t * 0.97], 0.04);
      G.beam([t * 0.97, -0.9, s * 0.9], [t * 0.97, 0.9, -s * 0.9], 0.04);
      G.beam([s, 1, t], [0, 2.4, 0], 0.03);
    }
    G.mat(P.dark, 0.3, 0.9);
    G.box(0, 2.45, 0, 0.34, 0.34, 0.9, 0, 0.06);
  }));
  g.add(cable, crate);
  g.userData = { top, cable, crate, tx, height, cableLen: height - 2.2 - 1.0, lamps };
  return g;
}
const _a = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
export function poseCable(cable, k, x0, y0, z0, x1, y1, z1) {
  const o = cable.children[k];
  _a.set(x0 - x1, y0 - y1, z0 - z1);
  o.position.set(x1, y1, z1);
  o.scale.set(1, _a.length(), 1);
  o.quaternion.setFromUnitVectors(_up, _a.normalize());
}

// Broken road: slabs of it heaped up, still hot underneath.
export function nextSpoil(L, mask) {
  const K = kit(L, mask);
  return K.group(K.part((G, P) => {
    const q = (k, s) => { const v = Math.sin(k * 41.3 + s * 17.9) * 4375.85; return v - Math.floor(v); };
    G.mat(P.lamp, 0.6, 0, 1.4);
    G.prism(0, 0, circle(1.15, 9), 0.0, 0.5, { s1: 0.5 });
    for (let k = 0; k < 15; k++) {
      const a = k * 2.4, r = k < 9 ? 0.75 + 0.45 * q(k, 1) : 0.45 * q(k, 1), y = k < 9 ? 0.22 : 0.62 + 0.3 * q(k, 2);
      const c = [Math.cos(a) * r, y, Math.sin(a) * r], w = 0.34 + 0.36 * q(k, 3);
      G.mat(k % 3 ? [0.075, 0.06, 0.06] : P.body.map((v) => v * 0.45), 0.85, 0.1, 0, KIND.CONCRETE, q(k, 4));
      // a slab, tipped: a box leaning on the heap
      const tilt = [Math.cos(a) * 0.5, 0.75, Math.sin(a) * 0.5];
      G.beam(c.map((v, i) => v - tilt[i] * 0.14), c.map((v, i) => v + tilt[i] * 0.14), w, w * (0.6 + 0.4 * q(k, 5)));
    }
  }, [0.3, 0.12, 0.08]));
}

// The sign's gantry: two raked legs, a box beam and the board's housing, in no one world's colours.
export function nextWorksGantry(L, hw, { W, H, lift }) {
  const m = L.piece(M.ALL, (G) => {
    const top = lift + H + 0.45, x = hw + 1.5, T = LOOK.all.trim.map((c) => c * 0.4);
    for (const s of [-1, 1]) {
      G.mat([0.09, 0.09, 0.10], 0.38, 0.85, 0, KIND.PANEL, 0.4);
      G.box(s * x, 0.5, 0, 1.2, 1.8, 1.2, 0, 0.16);
      G.beam([s * x, -0.3, 0], [s * x, top + 0.3, 0], 0.28, 0.4);
      G.mat([1, 0.32, 0.04], 0.4, 0, 3);
      G.box(s * x, top + 0.42, 0, 0.3, 0.16, 0.3, 0, 0.03);
    }
    G.mat(T, 0.35, 0.95);
    for (const y of [0, 0.9]) for (const z of [-0.42, 0.42]) G.beam([-x, top - 0.2 + y - 0.45, z], [x, top - 0.2 + y - 0.45, z], 0.09);
    const n = Math.round((x * 2) / 1.6);
    for (let k = 0; k < n; k++) for (const z of [-0.42, 0.42]) G.beam([-x + (2 * x * k) / n, top - 0.65 + (k % 2) * 0.9, z], [-x + (2 * x * (k + 1)) / n, top - 0.65 + ((k + 1) % 2) * 0.9, z], 0.05);
    G.mat([0.05, 0.05, 0.06], 0.4, 0.8, 0, KIND.PANEL, 0.7);
    G.box(0, lift + H / 2, 0.24, W + 0.5, H + 0.5, 0.36, 0, 0.08);
    G.mat([1, 0.09, 0.55], 0.4, 0, 1.7);
    for (const s of [-1, 1]) G.box(0, lift + H / 2 + s * (H / 2 + 0.3), 0.2, W + 0.3, 0.08, 0.46, 0, 0.01);
  });
  m.userData.hull = true;
  m.userData.scrap = [0.3, 0.3, 0.34];
  return m;
}
