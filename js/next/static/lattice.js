// SHIFT LATTICE in NEXT GEN (what each entry does: next/courses.js): a city hung on cables over the sea. Ten great pylons
// stand round the lap, turn about: RED's are riveted portal frames in lacquer and bronze, BLUE's are bare chrome wishbones
// with light down their masts. Their stays carry the road (it has no columns here), main cables run from head to head, and
// the city hangs from those: towers built downward, tied to each other by nets of cable and bridges. Everything is placed
// round the roads as they are, so nothing crosses one lower than a safe height.

import * as THREE from '../../../vendor/three.js';
import { M } from '../../world/shift.js';
import { mulberry32 } from '../../core/util.js';
import { NEXT, SKY_GLSL, KIND, patchNext } from '../shade.js';
import { Geo, LOOK, chamfered, rounded, sub, norm, cross, len, redTower, blueTower } from '../geo.js';

const RED = { lacquer: [0.50, 0.026, 0.02], bronze: [0.46, 0.17, 0.06], dark: [0.10, 0.022, 0.02], ...LOOK.red };
const BLUE = { chrome: [0.50, 0.60, 0.72], deep: [0.03, 0.12, 0.34], ...LOOK.blue };
const mix3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const off = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k, p[2] + d[2] * k];
const UP = [0, 1, 0];
const isRed = (mask) => mask === M.R || mask === M.RO;

// ------------------------------------------------------------------ keeping clear of the roads
class Roads {
  constructor(world) {
    this.cells = new Map();
    for (const p of world.paths) for (let i = 0; i < p.N; i += 2) {
      const q = { path: p, x: p.px[i], y: p.py[i], z: p.pz[i], hw: p.halfW };
      const k = this.key(q.x, q.z);
      if (!this.cells.has(k)) this.cells.set(k, []);
      this.cells.get(k).push(q);
    }
  }
  key(x, z) { return `${Math.floor(x / 50)}|${Math.floor(z / 50)}`; }
  // Is a road within `pad` of the point across the ground, and between `below` under it and `above` over it? `but`: an
  // anchor { path, p, r } whose own stretch of road doesn't count.
  hits(x, y, z, pad, above = 12, below = 4, but = null) {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      for (const q of this.cells.get(this.key(x + a * 50, z + b * 50)) || []) {
        if (y > q.y + above || y < q.y - below) continue;
        if (but && q.path === but.path && (q.x - but.p[0]) ** 2 + (q.z - but.p[2]) ** 2 < but.r * but.r) continue;
        if ((q.x - x) ** 2 + (q.z - z) ** 2 < (q.hw + pad) ** 2) return true;
      }
    }
    return false;
  }
  column(x, z, pad) { return this.hits(x, 0, z, pad, 1e5, 1e5); }
  line(pts, pad = 1.5, but = null, above = 12) {
    for (let k = 1; k < pts.length; k++) {
      const n = Math.ceil(len(sub(pts[k], pts[k - 1])) / 5);
      for (let q = 0; q <= n; q++) if (this.hits(...mix3(pts[k - 1], pts[k], q / n), pad, above, 4, but)) return true;
    }
    return false;
  }
}

// ------------------------------------------------------------------ steel cable
// Tubes with their own material: strands laid round them, a sheath, collars, and pulses of light running down the line.
const CABLE_BODY = `
  float al = vC.x, an = vC.y, r = vC.w;
  float lay = an * 8.0 + al * 0.30 / max(r, 0.12);
  float fw = fwidth(lay), near = 1.0 - smoothstep(0.25, 0.8, fw);
  float strand = abs(fract(lay) - 0.5) * 2.0;
  float groove = smoothstep(0.0, 0.5, strand);
  diffuseColor.rgb *= mix(0.62, 0.22 + 0.9 * groove, near);
  nRough = mix(0.34, 0.24 + 0.4 * (1.0 - groove), near); nMetal = 0.95;
  float cq = abs(fract(al / 14.0) - 0.5) * 14.0;
  float collar = 1.0 - smoothstep(0.30, 0.34 + fwidth(cq), cq);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.04), collar * (1.0 - smoothstep(60.0, 200.0, distance(vWP, cameraPosition))));
  vec3 lamp = uGlow;
  float far = smoothstep(50.0, 200.0, distance(vWP, cameraPosition));
  nEmis += lamp * collar * 0.9 * (1.0 - far);
  // current: a bright head with a tail behind it
  float p = fract(al / 110.0 - uTime * 0.42 + vC.z);
  nEmis += lamp * (pow(p, 26.0) * 4.5 + pow(p, 7.0) * 0.55) * (1.0 - 0.6 * far);
  // (from far off a cable is a hair, so it carries a little light of its own)
  nEmis += lamp * (0.10 + 0.22 * far);`;

class Cables {
  constructor(L) {
    this.L = L;
    this.sets = new Map();
    this.n = 0;
  }
  // The line of a cable from a to b, hanging `sag` metres at its middle.
  static curve(a, b, sag, n) {
    return Array.from({ length: n + 1 }, (_, k) => { const t = k / n, p = mix3(a, b, t); p[1] -= sag * 4 * t * (1 - t); return p; });
  }
  add(mask, pts, r, sides = 6) {
    const mid = pts[pts.length >> 1];
    const key = `${mask}|${Math.floor(mid[0] / 300)}|${Math.floor(mid[2] / 300)}`;
    let S = this.sets.get(key);
    if (!S) this.sets.set(key, (S = { mask, p: [], n: [], c: [], ix: [] }));
    const base = S.p.length / 3;
    const phase = (this.n++ * 0.618) % 1;
    let al = 0;
    for (let k = 0; k < pts.length; k++) {
      const d = norm(sub(pts[Math.min(k + 1, pts.length - 1)], pts[Math.max(k - 1, 0)]));
      const s = norm(cross(Math.abs(d[1]) > 0.95 ? [1, 0, 0] : UP, d)), t = cross(d, s);
      if (k) al += len(sub(pts[k], pts[k - 1]));
      for (let q = 0; q <= sides; q++) {
        const a = (q / sides) * Math.PI * 2, c = Math.cos(a), e = Math.sin(a);
        const n = [s[0] * c + t[0] * e, s[1] * c + t[1] * e, s[2] * c + t[2] * e];
        S.p.push(pts[k][0] + n[0] * r, pts[k][1] + n[1] * r, pts[k][2] + n[2] * r);
        S.n.push(...n);
        S.c.push(al, q / sides, phase, r);
        if (k && q) { const o = base + k * (sides + 1) + q, u = o - sides - 1; S.ix.push(u - 1, o - 1, o, u - 1, o, u); }
      }
    }
  }
  build(group) {
    const mats = new Map();
    for (const S of this.sets.values()) {
      let m = mats.get(S.mask);
      if (!m) {
        const red = isRed(S.mask);
        m = new THREE.MeshStandardMaterial({ color: red ? new THREE.Color(0.40, 0.13, 0.06) : new THREE.Color(0.42, 0.55, 0.70), side: THREE.DoubleSide });
        patchNext(m, { per: this.L.per(S.mask), key: 'cable', vertPars: 'attribute vec4 aC;\nvarying vec4 vC;', vert: 'vC = aC;', pars: 'varying vec4 vC;\nuniform vec3 uGlow;', body: CABLE_BODY, uniforms: { uGlow: { value: new THREE.Color(...(red ? [1, 0.13, 0.03] : [0.10, 0.48, 1])) } } });
        this.L.extra.push({ mask: S.mask, mat: m });
        mats.set(S.mask, m);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(S.n, 3));
      g.setAttribute('aC', new THREE.Float32BufferAttribute(S.c, 4));
      g.setIndex(S.ix);
      g.computeBoundingSphere();
      group.add(new THREE.Mesh(g, m));
    }
  }
}

// ------------------------------------------------------------------ steelwork
// A box truss from a to b: four chords, braced on every face, w0 wide at a and w1 at b. u, v: its section's axes.
function truss(G, a, b, w0, w1, u, v, bays, { chord = RED.lacquer, brace = RED.bronze, r = 0.4, light = null, k2 = 0.45, flat = 1 } = {}) {
  const at = (t, i, j) => { const w = (w0 + (w1 - w0) * t) / 2, p = mix3(a, b, t); return off(off(p, u, i * w), v, j * w * flat); };
  const C = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  const thin = (t) => r * (1 - 0.35 * t);
  G.mat(chord, 0.28, 0.8, 0, KIND.PANEL, 0.31);
  for (const [i, j] of C) for (let q = 0; q < 3; q++) G.beam(at(q / 3, i, j), at((q + 1) / 3, i, j), thin(q / 3));
  G.mat(brace, 0.34, 0.95);
  for (let q = 0; q < bays; q++) {
    const t0 = q / bays, t1 = (q + 1) / bays;
    for (let e = 0; e < 4; e++) {
      const [i, j] = C[e], [m, n] = C[(e + 1) % 4];
      const s = (q + e) % 2;
      G.beam(at(t0, s ? i : m, s ? j : n), at(t1, s ? m : i, s ? n : j), thin(t0) * k2, thin(t0) * k2);
      G.beam(at(t1, i, j), at(t1, m, n), thin(t1) * k2 * 1.15);
    }
  }
  if (light) {
    // a lit shaft up the inside (a lift, cable cars of light)
    G.mat(light, 0.4, 0, 1.5);
    G.beam(mix3(a, b, 0.02), mix3(a, b, 0.98), Math.min(w0, w1) * 0.085);
  }
}

function solid(L, mask, p, w, h, d, yaw) {
  L.solids.push({ mask, cx: p[0], cy: p[1], cz: p[2], hw: w / 2, hh: h / 2, hd: d / 2, cs: Math.cos(yaw), sn: Math.sin(yaw) });
}

// Where cables meet: a drum (red) or a polished ball in a ring (blue).
function hub(G, p, r, red) {
  const c = red ? chamfered(r * 2, r * 2, r * 0.55) : rounded(r * 2, r * 2, 12, 1);
  if (red) {
    G.mat(RED.lacquer, 0.26, 0.8, 0, KIND.PANEL, 0.2);
    G.prism(p[0], p[2], c, p[1] - r * 0.8, p[1] + r * 0.8);
    G.prism(p[0], p[2], c, p[1] - r * 1.3, p[1] - r * 0.8, { s0: 0.4, s1: 1 });
    G.mat(RED.bronze, 0.3, 1);
    for (const y of [-0.8, 0.62]) G.prism(p[0], p[2], c, p[1] + y * r, p[1] + (y + 0.18) * r, { s0: 1.12, s1: 1.12 });
    G.mat(RED.hot, 0.4, 0, 2.6);
    G.prism(p[0], p[2], c, p[1] - r * 0.12, p[1] + r * 0.12, { s0: 1.03, s1: 1.03, cap: false });
  } else {
    G.mat(BLUE.chrome, 0.08, 1);
    const n = 5;
    for (let k = 0; k < n; k++) { const a = (k / n - 0.5) * Math.PI, b = ((k + 1) / n - 0.5) * Math.PI; G.prism(p[0], p[2], c, p[1] + Math.sin(a) * r, p[1] + Math.sin(b) * r, { s0: Math.max(0.02, Math.cos(a)), s1: Math.max(0.02, Math.cos(b)), smooth: true, cap: false }); }
    G.mat(BLUE.hot, 0.3, 0, 2.4);
    G.prism(p[0], p[2], c, p[1] - r * 0.1, p[1] + r * 0.1, { s0: 1.05, s1: 1.05, smooth: true, cap: false });
  }
}

// A lamp on a drop line: a cage (red) or a glass bulb (blue) round a light.
function lantern(G, p, red) {
  const o = red ? chamfered(3, 3, 0.8) : rounded(2.8, 2.8, 10, 1);
  G.mat(red ? RED.bronze : BLUE.chrome, 0.25, 1);
  G.prism(p[0], p[2], o, p[1] + 1.4, p[1] + 2.6, { s1: 0.15, smooth: !red });
  G.prism(p[0], p[2], o, p[1] - 2.4, p[1] - 1.4, { s0: 0.15, s1: 1, smooth: !red });
  G.mat(red ? RED.hot : BLUE.hot, 0.4, 0, 1.9);
  G.prism(p[0], p[2], o, p[1] - 1.4, p[1] + 1.4, { s0: 0.8, s1: 0.8, smooth: !red, cap: false });
}

// ------------------------------------------------------------------ the pylons
// Both give back where their cables leave from: heads[side] for the main cables, and stay(side, t) up the upper part.
function redPylon(L, c, s, f, deck, floor, H, hw) {
  const G = L.g(M.R, c[0], c[2]);
  const yaw = Math.atan2(f[0], f[2]);
  const at = (lat, y) => [c[0] + s[0] * lat, y, c[2] + s[2] * lat];
  const L0 = hw + 19, L1 = hw + 5.5, top = deck + H;
  const lat = (y) => L0 + (L1 - L0) * Math.min(1, (y - floor) / (top - floor));
  for (const k of [-1, 1]) {
    truss(G, at(k * L0, floor), at(k * L1, top), 9, 5.2, s, f, 15, { r: 0.62, light: RED.hot });
    // footing, and plated panels low down where you pass it
    G.mat([0.2, 0.17, 0.16], 0.8, 0.05, 0, KIND.CONCRETE, 0.4);
    G.box(...at(k * L0, floor + 3), 18, 6, 18, yaw, 0.8);
    G.mat(RED.light, 0.4, 0, 2.2);
    G.box(...at(k * L0, floor + 6.2), 16, 0.35, 16, yaw, 0.05);
    for (const y of [deck + 6, deck + H * 0.3, deck + H * 0.62]) {
      const w = 9.6 - 3.8 * ((y - floor) / (top - floor));
      G.mat(RED.lacquer, 0.24, 0.75, 0, KIND.PANEL, 0.6);
      G.box(...at(k * lat(y), y), w + 0.8, 3.4, w + 0.8, yaw, 0.35);
      G.mat(RED.bronze, 0.3, 1);
      for (const e of [-1.9, 1.9]) G.box(...at(k * lat(y), y + e), w + 1.8, 0.5, w + 1.8, yaw, 0.12);
      G.mat(RED.hot, 0.4, 0, 2.6);
      G.box(...at(k * lat(y), y), w + 0.9, 0.34, w + 0.9, yaw, 0.04);
    }
    for (let q = 0; q < 4; q++) { const y = deck - 6 + q * 14; solid(L, M.R, at(k * lat(y), y), 9.5, 14, 9.5, yaw); }
    // the head: a lacquered house with a fire in it, a bronze cap and a mast
    G.mat(RED.dark, 0.35, 0.8, 0, KIND.RED_FACADE, 0.37 + k * 0.1, 20);
    G.prism(...[at(k * L1, 0)[0], at(k * L1, 0)[2]], chamfered(9.5, 9.5, 1.6), top, top + 11, { s1: 0.9, a0: yaw });
    G.mat(RED.bronze, 0.28, 1);
    for (const y of [top - 0.6, top + 10.4]) G.prism(at(k * L1, 0)[0], at(k * L1, 0)[2], chamfered(11.4, 11.4, 2), y, y + 1.1, { a0: yaw });
    G.mat(RED.hot, 0.4, 0, 3);
    G.prism(at(k * L1, 0)[0], at(k * L1, 0)[2], chamfered(10, 10, 1.6), top + 11.5, top + 12.3, { a0: yaw, cap: false });
    G.mat(RED.lacquer, 0.25, 0.85, 0, KIND.PANEL, 0.1);
    G.prism(at(k * L1, 0)[0], at(k * L1, 0)[2], chamfered(8.6, 8.6, 1.6), top + 12.3, top + 27, { s1: 0.06, a0: yaw });
    G.mat(RED.light, 0.4, 0, 6);
    G.beam(at(k * L1, top + 26), at(k * L1, top + 32), 0.14);
  }
  // portal beams across, the lowest well over the road
  for (const y of [deck + H * 0.3, deck + H * 0.62, deck + H * 0.97]) {
    const x = lat(y) - 3;
    truss(G, at(-x, y), at(x, y), 5.4, 5.4, UP, f, 7, { r: 0.42, light: RED.hot });
  }
  // a rose of struts in the upper bay
  const m = deck + H * 0.8, rr = Math.min(lat(m) - 4, H * 0.12);
  const ring = Array.from({ length: 13 }, (_, k) => off(at(Math.cos(k / 6 * Math.PI) * rr, m), UP, Math.sin(k / 6 * Math.PI) * rr));
  G.mat(RED.lacquer, 0.25, 0.85);
  for (let k = 0; k < 12; k++) G.beam(ring[k], ring[k + 1], 0.5, 0.9);
  G.mat(RED.hot, 0.4, 0, 2.4);
  for (let k = 0; k < 12; k++) G.beam(mix3(ring[k], at(0, m), 0.07), mix3(ring[k + 1], at(0, m), 0.07), 0.16, 0.5);
  G.mat(RED.bronze, 0.3, 1);
  for (let k = 0; k < 6; k++) G.beam(ring[k], ring[k + 6], 0.22);
  return { heads: [at(-L1, top + 5), at(L1, top + 5)], stay: (k, t) => at(k * lat(deck + H * (0.62 + 0.34 * t)), deck + H * (0.62 + 0.34 * t)), top: top + 30 };
}

function bluePylon(L, c, s, f, deck, floor, H, hw) {
  const G = L.g(M.B, c[0], c[2]);
  const yaw = Math.atan2(f[0], f[2]);
  const at = (lat, y) => [c[0] + s[0] * lat, y, c[2] + s[2] * lat];
  const L0 = hw + 20, join = deck + H * 0.56, top = deck + H;
  // the wishbone: two legs that lean in as they rise and run together into one blade
  const legAt = (t) => { const y = floor + (join - floor) * t; return [L0 * Math.pow(1 - t, 0.72) + 1.9 * t, y]; };
  for (const k of [-1, 1]) {
    const n = 18, P = Array.from({ length: n + 1 }, (_, q) => { const [x, y] = legAt(q / n); return at(k * x, y); });
    const fr = P.map((p, q) => { const d = norm(sub(P[Math.min(n, q + 1)], P[Math.max(0, q - 1)])); return { p, s: norm(cross(f, d)), t: f }; });
    const sec = [[-1.5, -2.6], [-1.9, -1.9], [-1.9, 1.9], [-1.5, 2.6], [1.5, 2.6], [1.9, 1.9], [1.9, -1.9], [1.5, -2.6]];
    const steel = [BLUE.chrome, 0.16, 0.95, 0, KIND.PANEL, 0.2];
    // (light let into the face that looks at the road, and the one that looks away)
    G.sweep(fr, [...sec.slice(0, 2), [-1.9, -0.35], [-1.9, 0.35], ...sec.slice(2, 6), [1.9, 0.35], [1.9, -0.35], ...sec.slice(6)], { base: steel, looks: { 2: [BLUE.hot, 0.3, 0, 2.4], 8: [BLUE.hot, 0.3, 0, 2.4] } });
    G.mat([0.2, 0.23, 0.28], 0.7, 0.1, 0, KIND.CONCRETE, 0.7);
    G.prism(at(k * L0, 0)[0], at(k * L0, 0)[2], rounded(17, 17, 20, 0.8), floor, floor + 5, { s1: 0.8, a0: yaw, smooth: true });
    G.mat(BLUE.hot, 0.3, 0, 2);
    G.prism(at(k * L0, 0)[0], at(k * L0, 0)[2], rounded(14.2, 14.2, 20, 0.8), floor + 5, floor + 5.4, { a0: yaw, smooth: true, cap: false });
    for (let q = 0; q < 5; q++) { const y = deck - 6 + q * 9, [x] = legAt((y - floor) / (join - floor)); if (x > hw + 1) solid(L, M.B, at(k * x, y), 6, 10, 5.5, yaw); }
  }
  // glass ties between the legs, high over the road
  for (const y of [deck + H * 0.37, deck + H * 0.46]) {
    const [x] = legAt((y - floor) / (join - floor));
    G.mat([0.02, 0.2, 0.75], 0.1, 0, 0, KIND.ICE, 0.3);
    G.box(...at(0, y), x * 2, 2.2, 3, -yaw * 0 + yaw, 0.3);
    G.mat(BLUE.chrome, 0.12, 1);
    for (const e of [-1.35, 1.35]) G.box(...at(0, y + e), x * 2, 0.4, 3.8, yaw, 0.1);
  }
  // the blade, cut into by a slot of light, with ribs where the stays leave
  const out = rounded(7.6, 6.2, 20, 0.7);
  G.mat(BLUE.chrome, 0.12, 0.98, 0, KIND.PANEL, 0.8);
  G.prism(c[0], c[2], out, join - 3, top, { s1: 0.5, a0: yaw, smooth: true, segs: 3 });
  G.mat(BLUE.hot, 0.3, 0, 2.6);
  for (const k of [-1, 1]) G.beam(off(at(0, join + 1), f, k * 3.0), off(at(0, top - 4), f, k * 1.62), 0.34, 0.25);
  for (let q = 0; q < 7; q++) {
    const t = q / 6, y = join + 6 + (top - join - 10) * t, w = 1 - 0.5 * ((y - join + 3) / (top - join + 3));
    G.mat(BLUE.chrome, 0.1, 1);
    G.prism(c[0], c[2], out, y - 0.5, y + 0.5, { s0: w * 1.22, s1: w * 1.22, a0: yaw, smooth: true });
    G.mat(BLUE.light, 0.3, 0, 3);
    G.prism(c[0], c[2], out, y - 0.16, y + 0.16, { s0: w * 1.25, s1: w * 1.25, a0: yaw, smooth: true, cap: false });
  }
  G.mat([0.04, 0.3, 0.9], 0.08, 0, 0, KIND.ICE, 0.5);
  G.prism(c[0], c[2], out, top, top + 17, { s0: 0.5, s1: 0.03, a0: yaw, smooth: true });
  G.mat(BLUE.hot, 0.3, 0, 7);
  G.beam(at(0, top + 16), at(0, top + 25), 0.12);
  return { heads: [at(-1.8, top - 3), at(1.8, top - 3)], stay: (k, t) => at(k * 1.6, join + 6 + (top - join - 10) * t), top: top + 20 };
}

// ------------------------------------------------------------------ the hanging city
function hangingRed(G, x, z, y0, y1, w, yaw, seed) {
  const out = chamfered(w, w, w * 0.2), mid = y0 + (y1 - y0) * 0.42;
  G.mat(RED.skin, 0.4, 0.75, 0, KIND.RED_FACADE, seed, y1 - y0);
  G.prism(x, z, out, mid, y1, { a0: yaw, v0: 30 });
  G.prism(x, z, out, y0 + w * 0.5, mid, { s0: 0.7, s1: 0.76, a0: yaw, v0: 30 });
  G.mat(RED.lacquer, 0.26, 0.85, 0, KIND.PANEL, seed);
  G.prism(x, z, out, y0 - w * 0.5, y0 + w * 0.5, { s0: 0.06, s1: 0.7, a0: yaw });
  G.prism(x, z, out, mid - 1.6, mid, { s0: 0.76, s1: 1.04, a0: yaw, cap: false });
  G.mat(RED.bronze, 0.3, 1);
  for (const [y, k] of [[y1 - 0.4, 1.12], [mid, 1.06], [y0 + w * 0.5, 0.78]]) G.prism(x, z, out, y, y + 0.9, { s0: k, s1: k, a0: yaw });
  G.mat(RED.hot, 0.4, 0, 2.8);
  for (const [y, k] of [[y1 - 1, 1.03], [mid - 1.9, 0.79], [y0 + w * 0.5 - 0.5, 0.72]]) G.prism(x, z, out, y, y + 0.35, { s0: k, s1: k, a0: yaw, cap: false });
  G.mat(RED.light, 0.4, 0, 6);
  G.beam([x, y0 - w * 0.5, z], [x, y0 - w * 0.5 - 5, z], 0.13);
}
function hangingBlue(G, x, z, y0, y1, w, yaw, seed) {
  const out = rounded(w, w * 0.86, 20, 0.5 + 0.4 * seed);
  G.mat(BLUE.skin, 0.28, 0.85, 0, KIND.BLUE_FACADE, seed, y1 - y0);
  G.prism(x, z, out, y0, y1, { s0: 0.62, a0: yaw, a1: yaw + (seed - 0.5) * 1.6, smooth: true, segs: 6, v0: 30 });
  G.mat([0.03, 0.26, 0.85], 0.08, 0, 0, KIND.ICE, seed);
  for (let k = 0; k < 4; k++) { const a = (k / 4) * Math.PI / 2, b = ((k + 1) / 4) * Math.PI / 2; G.prism(x, z, out, y0 - Math.sin(b) * w * 0.55, y0 - Math.sin(a) * w * 0.55, { s0: Math.max(0.02, Math.cos(b)) * 0.62, s1: Math.cos(a) * 0.62, a0: yaw, smooth: true, cap: false }); }
  // two seams of light up the glass
  G.mat(BLUE.light, 0.3, 0, 1.8);
  for (let q = 0; q < 2; q++) for (let e = 0; e < 4; e++) {
    const at = (t) => { const [px, pz] = out[(q * 10 + 2) % 20], a = yaw + (seed - 0.5) * 1.6 * t, k = (0.62 + 0.38 * t) * 1.01; return [x + (px * Math.cos(a) + pz * Math.sin(a)) * k, y0 + (y1 - y0) * t, z + (-px * Math.sin(a) + pz * Math.cos(a)) * k]; };
    G.beam(at(e / 4), at((e + 1) / 4), 0.17);
  }
  for (const t of [0, 0.36, 0.72, 1]) {
    const y = y0 + (y1 - y0) * t, k = 0.62 + 0.38 * t, a0 = yaw + (seed - 0.5) * 1.6 * t;
    G.mat(BLUE.chrome, 0.12, 1);
    G.prism(x, z, out, y - 0.6, y + 0.6, { s0: k * 1.08, s1: k * 1.08, a0, smooth: true });
    if (t > 0 && t < 1) continue;
    G.mat(BLUE.hot, 0.3, 0, 2.6);
    G.prism(x, z, out, y - 0.16, y + 0.16, { s0: k * 1.1, s1: k * 1.1, a0, smooth: true, cap: false });
  }
  // a glass dome on the roof, with the lights on
  G.mat([0.05, 0.32, 0.9], 0.08, 0, 0, KIND.ICE, seed);
  G.prism(x, z, out, y1 + 0.4, y1 + w * 0.2, { s0: 0.62, s1: 0.4, a0: yaw + (seed - 0.5) * 1.6, smooth: true });
}

function decor(world, L) {
  const main = world.main, floor = world.floorY, rnd = mulberry32(4099);
  const roads = new Roads(world), cables = new Cables(L);
  const P3 = (path, i, lat, y) => { const v = path.wpoint(i, lat, y, new THREE.Vector3()); return [v.x, v.y, v.z]; };
  // ---- ten pylons, as near even round the lap as the roads allow, red and blue in turn
  const pylons = [];
  const COUNT = 10;
  for (let k = 0; k < COUNT; k++) {
    const red = k % 2 === 0, want = Math.round(((k + 0.32) / COUNT) * main.N);
    for (let e = 0; e < 60; e++) {
      const i = main.wrap(want + (e % 2 ? 1 : -1) * (e >> 1));
      const hw = main.halfW, c = P3(main, i, 0, 0), s = [main.rightX(i), 0, main.rightZ(i)], f = [main.thx[i], 0, main.thz[i]];
      const legs = [];
      for (const q of [-1, 1]) for (let y = -26; y < 60; y += 5) legs.push([c[0] + s[0] * q * (hw + 15 - y * 0.12), c[1] + y, c[2] + s[2] * q * (hw + 15 - y * 0.12)]);
      if (legs.some((p) => roads.hits(p[0], p[1], p[2], 7.5, 16, 8))) continue;
      const H = (red ? 118 : 138) + ((k * 37) % 5) * 7;
      pylons.push({ i, red, mask: red ? M.R : M.B, c, s, f, hw, ...(red ? redPylon : bluePylon)(L, c, s, f, c[1], floor, H, hw) });
      break;
    }
  }
  // ---- stays: a fan each side, each way, down to the edge of the road
  const anchor = (mask, p) => {
    const G = L.g(mask, p[0], p[2]), red = isRed(mask);
    G.mat(red ? RED.lacquer : BLUE.chrome, 0.25, 0.9);
    G.beam([p[0], p[1] - 1.2, p[2]], [p[0], p[1] + 0.2, p[2]], 0.38);
    G.mat(red ? RED.hot : BLUE.hot, 0.4, 0, 3);
    G.beam([p[0], p[1] - 0.04, p[2]], [p[0], p[1] + 0.12, p[2]], 0.42);
  };
  for (const Y of pylons) {
    for (const k of [-1, 1]) for (const way of [-1, 1]) for (let q = 1; q <= 8; q++) {
      const i = main.wrap(Y.i + way * Math.round((q * 12.5 + 4) / main.ds));
      if (main.mask[i] !== M.ALL) continue;
      const to = P3(main, i, k * (main.halfW + 1.15), 0.7), from = Y.stay(k, q / 8);
      const pts = Cables.curve(from, to, 1.5 + q * 0.35, 5);
      if (roads.line(pts, 0.6, { path: main, p: to, r: 12 })) continue;
      cables.add(Y.mask, pts, 0.2, 5);
      anchor(Y.mask, to);
    }
  }
  // ---- the other roads hang too, from the nearest head of their own world
  for (const path of world.paths) {
    if (path === main) continue;
    const own = path.def?.mask;
    const step = Math.round(22 / path.ds);
    for (let i = step; i < path.N - step; i += step) {
      if (!path.mask[i] || path.glide?.[i]) continue;
      const red = own === M.RO || (own !== M.BO && Math.floor(i / step) % 2 === 0);
      const mask = own === M.RO || own === M.BO ? own : red ? M.R : M.B;
      const near = pylons.filter((Y) => Y.red === red).map((Y) => [Y, Math.hypot(Y.c[0] - path.px[i], Y.c[2] - path.pz[i])]).sort((a, b) => a[1] - b[1]);
      for (const k of [-1, 1]) {
        const to = P3(path, i, k * (path.halfW + 1.1), 0.7);
        for (const [Y, d] of near.slice(0, 2)) {
          if (d > 260) break;
          const pts = Cables.curve(Y.heads[k < 0 ? 0 : 1], to, d * 0.03, 7);
          if (roads.line(pts, 0.6, { path, p: to, r: 12 })) continue;
          cables.add(mask, pts, 0.17, 5);
          anchor(mask, to);
          break;
        }
      }
    }
  }
  // ---- main cables, head to head round each world's ring, with lanterns hung along them
  for (const red of [true, false]) {
    const set = pylons.filter((Y) => Y.red === red);
    set.forEach((Y, n) => {
      const Z = set[(n + 1) % set.length];
      for (const k of [0, 1]) {
        const a = Y.heads[k], b = Z.heads[k], span = len(sub(a, b));
        let sag = span * 0.17;
        let pts = Cables.curve(a, b, sag, 26);
        while (roads.line(pts, 2, null, 30) && sag > 4) pts = Cables.curve(a, b, (sag *= 0.8), 26);
        cables.add(Y.mask, pts, 0.75, 8);
        for (let q = 3; q < 24; q += 3) {
          const p = pts[q], drop = 9 + 13 * rnd();
          const e = [p[0], p[1] - drop, p[2]];
          if (roads.hits(e[0], e[1] - 4, e[2], 4, 26, 1e5)) continue;
          cables.add(Y.mask, [p, e], 0.12, 4);
          lantern(L.g(Y.mask, p[0], p[2]), e, red);
        }
      }
    });
  }
  // ---- the hanging city: in the open water inside and outside the lap, each building slung from two heads
  const homes = [];
  const plots = [];
  for (let gx = -190; gx <= 610; gx += 50) for (let gz = -470; gz <= 500; gz += 50) plots.push([gx, gz, rnd()]);
  plots.sort((a, b) => a[2] - b[2]);
  for (const [gx, gz] of plots) {
    const x = gx + (rnd() - 0.5) * 34, z = gz + (rnd() - 0.5) * 34, r1 = rnd(), r2 = rnd(), r3 = rnd(), r4 = rnd();
    const w = 13 + r1 * 10;
    if (homes.length >= 64 || !roads.column(x, z, 130) || roads.column(x, z, 9 + w * 0.75)) continue;
    if (pylons.some((Y) => Math.hypot(Y.c[0] - x, Y.c[2] - z) < 48)) continue;
    const red = (Math.round(gx / 50) + Math.round(gz / 50)) % 2 === 0;
    const y0 = floor + 13 + r2 * 26, y1 = y0 + 30 + r3 * r3 * 62;
    const mask = red ? M.R : M.B, G = L.g(mask, x, z), yaw = r4 * 1.5;
    (red ? hangingRed : hangingBlue)(G, x, z, y0, y1, w, yaw, r4);
    solid(L, mask, [x, (y0 + y1) / 2, z], w, y1 - y0, w, yaw);
    // the yoke it hangs from
    const yoke = [x, y1 + w * 0.9, z];
    G.mat(red ? RED.lacquer : BLUE.chrome, 0.24, 0.9);
    for (let k = 0; k < 4; k++) { const a = yaw + Math.PI / 4 + (k * Math.PI) / 2; G.beam([x + Math.cos(a) * w * 0.44, y1, z + Math.sin(a) * w * 0.44], yoke, red ? 0.42 : 0.26); }
    hub(G, yoke, 2, red);
    homes.push({ red, mask, x, z, w, y0, y1, yoke });
    const near = pylons.filter((Y) => Y.red === red).sort((a, b) => Math.hypot(a.c[0] - x, a.c[2] - z) - Math.hypot(b.c[0] - x, b.c[2] - z));
    let slung = 0;
    for (const Y of near) {
      if (slung === 2) break;
      const a = Y.heads[homes.length % 2], pts = Cables.curve(a, yoke, len(sub(a, yoke)) * 0.07, 12);
      if (roads.line(pts, 1.5, null, 16)) continue;
      cables.add(mask, pts, 0.34);
      slung++;
    }
  }
  // the net between neighbours, and a bridge where two stand close
  homes.forEach((A, n) => {
    const near = homes.filter((B, m) => m > n && B.red === A.red).map((B) => [B, Math.hypot(A.x - B.x, A.z - B.z)]).sort((p, q) => p[1] - q[1]).slice(0, 2);
    for (const [B, d] of near) {
      if (d > 125) continue;
      const pts = Cables.curve(A.yoke, B.yoke, d * 0.12, 9);
      if (!roads.line(pts, 1.5, null, 14)) cables.add(A.mask, pts, 0.22, 5);
      const y = Math.max(A.y0, B.y0) + 9, dir = norm([B.x - A.x, 0, B.z - A.z]);
      const a = [A.x + dir[0] * A.w * 0.36, y, A.z + dir[2] * A.w * 0.36], b = [B.x - dir[0] * B.w * 0.36, y, B.z - dir[2] * B.w * 0.36];
      if (d > 92 || y > Math.min(A.y1, B.y1) - 4 || roads.line([a, b], 5, null, 24)) continue;
      const G = L.g(A.mask, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2), side = [-dir[2], 0, dir[0]];
      if (A.red) truss(G, a, b, 3.6, 3.6, UP, side, Math.round(d / 6), { r: 0.24, light: RED.hot });
      else {
        G.mat([0.02, 0.2, 0.75], 0.1, 0, 0, KIND.ICE, 0.4);
        G.beam(a, b, 1.3, 1.5);
        G.mat(BLUE.chrome, 0.12, 1);
        for (const e of [-1.7, 1.7]) G.beam(off(a, UP, e), off(b, UP, e), 1.7, 0.16);
      }
    }
  });
  // ---- the main road's own stiffening truss, slung under it
  const bay = 5;
  for (let i = 0; i + bay <= main.N; i += bay) {
    const j = i + bay;
    if (main.mask[main.wrap(i)] !== M.ALL || main.mask[main.wrap(j)] !== M.ALL) continue;
    const mid = P3(main, main.wrap(i + 2), 0, 0);
    if (roads.hits(mid[0], mid[1] - 7, mid[2], 12, 13, 5, { path: main, p: mid, r: 60 })) continue;
    const G = L.g(M.ALL, mid[0], mid[2]), hw = main.halfW * 0.62;
    const p = (q, lat, y) => P3(main, main.wrap(q), lat, y);
    G.mat([0.13, 0.13, 0.155], 0.36, 0.9);
    for (const k of [-1, 1]) {
      G.beam(p(i, k * hw * 0.6, -5), p(j, k * hw * 0.6, -5), 0.3);
      G.beam(p(i, k * hw, -1.4), p(i + 2, k * hw * 0.6, -5), 0.17);
      G.beam(p(i + 2, k * hw * 0.6, -5), p(j, k * hw, -1.4), 0.17);
      G.mat(k < 0 ? RED.light : BLUE.light, 0.4, 0, 2.6);
      G.beam(p(i, k * hw * 0.6 + k * 0.33, -5), p(i + 1, k * hw * 0.6 + k * 0.33, -5), 0.06, 0.12);
      G.mat([0.13, 0.13, 0.155], 0.36, 0.9);
    }
    G.beam(p(i, -hw * 0.6, -5), p(i, hw * 0.6, -5), 0.16);
  }
  cables.build(world.group);
}

// ------------------------------------------------------------------ the horizon: more of the same, going on for ever
function skyline(world) {
  const L = world.layers, floor = world.floorY, rnd = mulberry32(77);
  const cx = 200, cz = 10, cables = new Cables(L), ring = [];
  const n = 18;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rnd() * 0.12, R = 690 + rnd() * 260;
    const x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R, red = k % 2 === 0, H = 190 + rnd() * 130;
    const s = [Math.cos(a), 0, -Math.sin(a)], f = [Math.sin(a), 0, Math.cos(a)], G = L.g(red ? M.R : M.B, x, z);
    const at = (lat, y) => [x + s[0] * lat, floor + y, z + s[2] * lat];
    if (red) {
      for (const q of [-1, 1]) truss(G, at(q * 26, 0), at(q * 13, H), 13, 8, s, f, 9, { r: 1.3, k2: 0.55, light: RED.hot });
      for (const y of [0.35, 0.68, 0.98]) truss(G, at(-24 + 11 * y, H * y), at(24 - 11 * y, H * y), 8, 8, UP, f, 3, { r: 1, k2: 0.55 });
      G.mat(RED.light, 0.4, 0, 5);
      for (const q of [-1, 1]) G.beam(at(q * 13, H), at(q * 13, H + 26), 0.6);
    } else {
      G.mat(BLUE.chrome, 0.2, 0.9, 0, KIND.PANEL, 0.4);
      for (const q of [-1, 1]) G.beam(at(q * 34, 0), at(q * 2, H * 0.6), 3.2, 4);
      G.prism(x, z, rounded(12, 10, 14, 0.7), floor + H * 0.56, floor + H, { s1: 0.3, a0: Math.atan2(f[0], f[2]), smooth: true });
      G.mat(BLUE.hot, 0.3, 0, 3);
      G.beam(at(0, H * 0.6), at(0, H + 24), 0.6);
      for (const q of [-1, 1]) G.beam(off(at(q * 30, H * 0.07), f, -4.2), off(at(q * 3, H * 0.58), f, -4.2), 0.5, 0.3);
    }
    ring.push({ red, top: at(0, H * 0.97), x, z });
  }
  ring.forEach((A, k) => {
    const B = ring[(k + 2) % n], mask = A.red ? M.R : M.B;
    cables.add(mask, Cables.curve(A.top, B.top, 120, 16), 1.5, 5);
    // stays down to the water either way
    for (let q = 1; q <= 5; q++) for (const e of [-1, 1]) {
      const d = norm([Math.cos(k), 0, Math.sin(k)]);
      cables.add(mask, [A.top, [A.x + d[0] * e * q * 34, floor + 2, A.z + d[2] * e * q * 34]], 0.6, 4);
    }
  });
  // and the odd shore of towers between them
  for (let k = 0; k < 38; k++) {
    const a = (k / 38) * Math.PI * 2 + rnd() * 0.08, R = 880 + rnd() * 340, x = cx + Math.sin(a) * R, z = cz + Math.cos(a) * R;
    const red = rnd() > 0.5, h = 40 + rnd() ** 2 * 150, w = 20 + rnd() * 18;
    (red ? redTower : blueTower)(L.g(red ? M.R : M.B, x, z), x, floor, z, w, h, w, rnd() * 3, rnd());
  }
  cables.build(world.group);
}

// ------------------------------------------------------------------ the lattice moon
// Two geodesic shells turning against each other round a lit heart: a red one there in the red world, a blue one in the
// blue. Real struts and plates, far too big to be near.
function moon(env, world) {
  const G = new THREE.Group();
  const yaw0 = Math.atan2(world.main.thx[0], world.main.thz[0]), yaw = yaw0 + 2.5, el = 0.33;
  env.moonAt = new THREE.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
  const vert = `varying vec3 vN, vP, vC, vO; varying float vG;
    attribute vec3 color; attribute float aG;
    void main(){ vC = color; vG = aG; vO = position; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; gl_Position.z = min(gl_Position.z, gl_Position.w * 0.99998); }`;
  const shell = (detail, R, r, red) => {
    const ico = new THREE.IcosahedronGeometry(1, detail), e = new THREE.EdgesGeometry(ico, 0.5).getAttribute('position');
    const B = new Geo(), glow = [], from = (a, i) => [a.getX(i), a.getY(i), a.getZ(i)];
    const mark = (g) => { while (glow.length < B.n) glow.push(g); };
    const steel = red ? [0.42, 0.10, 0.05] : [0.34, 0.46, 0.62], lamp = red ? [1, 0.16, 0.04] : [0.10, 0.5, 1];
    const seen = new Set();
    for (let i = 0; i < e.count; i += 2) {
      const a = from(e, i), b = from(e, i + 1);
      B.mat(steel);
      B.beam(a, b, r, r * 1.7);
      mark(0);
      const key = a.map((x) => x.toFixed(2)).join();
      if (!seen.has(key)) {
        seen.add(key);
        B.beam(off(a, a, -r * 2), off(a, a, r * 2.6), r * 2.5);
        mark(0.1);
        B.mat(lamp);
        B.beam(off(a, a, r * 2), off(a, a, r * 3), r * 1.4);
        mark(1);
      }
    }
    // plates over some of the cells, thicker toward one pole: it's still being built
    const f = ico.getAttribute('position');
    for (let i = 0; i < f.count; i += 3) {
      const a = from(f, i), b = from(f, i + 1), c = from(f, i + 2), h = Math.abs(Math.sin(i * 12.9898) * 43758.5453) % 1;
      const y = (a[1] + b[1] + c[1]) / 3;
      if (h > 0.30 - y * 0.42) continue;
      const m = mix3(mix3(a, b, 0.5), c, 1 / 3), q = [a, b, c].map((p) => mix3(m, p, 0.86));
      B.mat(steel.map((x) => x * (0.35 + 0.5 * h)));
      B.tri(...q);
      mark(h < 0.09 ? 0.45 : 0.02);
    }
    const src = B.buffer(), g = new THREE.BufferGeometry();
    for (const n of ['position', 'normal', 'color']) {
      const s = src.getAttribute(n), d = new Float32Array(s.count * 3);
      for (let i = 0; i < s.count; i++) { d[i * 3] = s.getX(i); d[i * 3 + 1] = s.getY(i); d[i * 3 + 2] = s.getZ(i); }
      g.setAttribute(n, new THREE.BufferAttribute(d, 3));
    }
    g.setAttribute('aG', new THREE.Float32BufferAttribute(glow, 1));
    const m = new THREE.ShaderMaterial({
      uniforms: { ...NEXT }, side: THREE.DoubleSide, vertexShader: vert,
      fragmentShader: `varying vec3 vN, vP, vC, vO; varying float vG; ${SKY_GLSL}
        void main(){
          float w = ${red ? 'uSunW' : 'uMoonW'};
          vec3 cell = floor(vO * 9.0);
          if (w < 0.995 && w < 0.02 + fract(sin(dot(cell, vec3(12.9898, 78.233, 37.719))) * 43758.5453)) discard;
          vec3 V = normalize(cameraPosition - vP), n = normalize(vN);
          if (dot(n, V) < 0.0) n = -n;
          float back = smoothstep(0.35, -0.7, dot(normalize(vO), normalize(vO + V * 0.001)) - 1.0);
          vec3 c = vC * (0.10 + uSunW * vec3(3.0, 1.0, 0.42) * pow(max(dot(n, normalize(uSunDir + vec3(0.0, 0.35, 0.0))), 0.0), 1.2) + uMoonW * vec3(0.35, 1.1, 2.9) * pow(max(dot(n, normalize(uMoonDir + vec3(0.0, 0.3, 0.0))), 0.0), 1.2));
          // the heart lights the inside faces
          c += vC * vec3(${red ? '1.6, 0.35, 0.12' : '0.16, 0.7, 1.8'}) * max(dot(n, -normalize(vO)), 0.0);
          c += vC * 1.7 * vG * (0.75 + 0.25 * sin(uTime * 1.3 + vO.x * 9.0 + vO.y * 7.0));
          vec3 d = -V;
          c = mix(c, skyBase(d), 0.24 + 0.5 * exp(-max(d.y, 0.0) * 9.0));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    const o = new THREE.Mesh(g, m);
    o.scale.setScalar(R);
    return o;
  };
  env.shells = [shell(3, 480, 0.0085, true), shell(2, 350, 0.013, false)];
  const heart = new THREE.Mesh(new THREE.SphereGeometry(165, 40, 24), new THREE.ShaderMaterial({
    uniforms: { ...NEXT }, vertexShader: 'varying vec3 vN, vP, vO; void main(){ vO = normal; vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec3 vN, vP, vO; ${SKY_GLSL}
      void main(){
        vec3 V = normalize(cameraPosition - vP); float f = max(dot(normalize(vN), V), 0.0);
        float n = texture2D(uNoise, vO.xy * 0.45 + uTime * 0.004).r * 0.6 + texture2D(uNoise, vO.zy * 1.3 - uTime * 0.007).r * 0.4;
        float k = smoothstep(-0.35, 0.35, vO.x * 0.8 + n - 0.5);
        k = mix(k, step(uSunW, uMoonW), abs(uSunW - uMoonW));
        vec3 a = mix(vec3(0.7, 0.03, 0.02), vec3(2.2, 0.75, 0.16), smoothstep(0.42, 0.62, n)), b = mix(vec3(0.01, 0.10, 0.65), vec3(0.45, 1.25, 2.1), smoothstep(0.42, 0.62, n));
        gl_FragColor = vec4(mix(a, b, k) * (0.35 + 0.75 * f), 1.0);
      }`,
  }));
  G.add(...env.shells, heart);
  G.traverse((o) => { o.frustumCulled = false; o.renderOrder = -5; });
  env.moonGroup = G;
  env.group.add(G);
}

export default {
  columns: false,
  decor,
  skyline,
  // threads of light let into the road on the slant, with sparks running along them (the CLASSIC road's static, on wires)
  road: {
    all: `
    float t1 = (s + x) / 14.0, t2 = (s - x) / 14.0;
    float w1 = stripe(fract(t1) - 0.5, 0.0042), w2 = stripe(fract(t2) - 0.5, 0.0042);
    float r1 = pow(fract((s - x) / 60.0 - uTime * 0.55 + h11(floor(t1))), 18.0), r2 = pow(fract((s + x) / 60.0 - uTime * 0.47 + h11(floor(t2) + 9.0)), 18.0);
    float in1 = (1.0 - smoothstep(hw - 1.75, hw - 1.6, ax)) * (1.0 - smoothstep(60.0, 170.0, distance(vWP, cameraPosition)));
    nEmis += (vec3(1.0, 0.07, 0.04) * w1 * (0.16 + 2.4 * r1) + vec3(0.03, 0.34, 1.0) * w2 * (0.16 + 2.4 * r2)) * in1;`,
  },
  env(env, world) {
    env.haze = NEXT.uHaze.value = 0.00085;
    moon(env, world);
  },
  envUpdate(env, dt, t, camera) {
    env.moonGroup.visible = env.sky.visible;
    env.moonGroup.position.copy(camera.position).addScaledVector(env.moonAt, 1900);
    env.shells[0].rotation.set(0.35, t * 0.016, 0.1);
    env.shells[1].rotation.set(-0.5, -t * 0.027, 0.3);
  },
};
