// RELATIVITY ROOM in NEXT GEN (what each entry does: next/courses.js). A lamp-lit stairwell in cut stone and gold: flights
// of steps up both sides of every road, round arches with lanterns, arcades on all six walls, and stone people walking
// them whichever way they think is down. Stone is there in every lens; the red and blue worlds are terracotta and slate.
//
// Two coordinate spaces: everything beside a road is built in the course's own flat world and tagged with its stair's cell
// (world/rooms.js turns it onto its wall); the walls and the floating flights (frame) stand in the room itself.

import * as THREE from '../../../vendor/three.js';
import { M, RED, BLUE } from '../../world/shift.js';
import { mulberry32 } from '../../core/util.js';
import { Geo, sub, cross, norm, len } from '../geo.js';
import { NEXT, patchNext } from '../shade.js';
import { worldOf } from '../layers.js';

const TAU = Math.PI * 2;
const PERIOD = 14; // samples of road from one lantern to the next: six steps down, a landing, six up, a landing
const SPACING = 3528 / 130; // the same, in the road's own metres (road.js wraps the lap to a whole number of 252 m)
const BOX = { c: [-57, -5, 8], d: [465, 440, 615] }; // the walls: outside every stair

const STONE = { all: [0.44, 0.39, 0.34], red: [0.50, 0.10, 0.065], blue: [0.075, 0.17, 0.42], both: [0.28, 0.12, 0.42] };
const PALE = { all: [0.52, 0.46, 0.38], red: [0.56, 0.14, 0.085], blue: [0.13, 0.26, 0.55], both: [0.40, 0.2, 0.55] };
const GLOW = { all: [1, 0.58, 0.2], red: [1, 0.12, 0.04], blue: [0.06, 0.36, 1], both: [0.6, 0.12, 1] };
const GOLD = [0.95, 0.55, 0.16];
const CUT = 0, SMOOTH = 1, METAL = 2, LAMP = 3, GLASS = 4; // what a stone material's face is

// ------------------------------------------------------------------ the stone
// The same vertex layout as the kit's, read differently: aM = roughness, metalness, light, what it is. Light isn't a flat
// figure here but what the lanterns throw on that corner, worked out once when the piece is built (bake).
const STONE_BODY = `
  float what = floor(vK + 0.5);
  float shine = vL;
  nRough = vRM.x; nMetal = vRM.y;
  vec4 grit = texture2D(uNoise, vUv2 * 0.31);
  vec4 broad = texture2D(uNoise, vUv2 * 0.027 + vSd.x);
  vec3 lampc = lensLight(vec3(1.0, 0.50, 0.17));
  if (what < 1.5) {
    float n = grit.r * 0.6 + broad.r * 0.4;
    diffuseColor.rgb *= 0.62 + 0.76 * n;
    nRough = clamp(nRough + (grit.r - 0.5) * 0.35, 0.2, 1.0);
    nBump += (viewMatrix * vec4(vec3(grit.b - 0.5, grit.a - 0.5, grit.b - grit.a) * 0.35, 0.0)).xyz;
    if (what < 0.5) {
      // cut blocks in a running bond, each its own shade, their edges eased
      vec2 q = vUv2 / vec2(2.6, 1.3);
      q.x += 0.5 * mod(floor(q.y), 2.0);
      vec2 id = floor(q), f = fract(q) - 0.5;
      float fw = max(fwidth(q.x), fwidth(q.y));
      float far = smoothstep(0.12, 0.6, fw);
      vec2 e = (0.5 - abs(f)) * vec2(2.6, 1.3);
      float seam = 1.0 - smoothstep(0.02, 0.07 + fw * 0.8, min(e.x, e.y));
      float r = fract(sin(dot(id + vSd.x * 9.0, vec2(12.9898, 78.233))) * 43758.5453);
      diffuseColor.rgb *= mix((0.74 + 0.5 * r) * (1.0 - 0.72 * seam), 0.92, far);
      nRough += seam * 0.3 * (1.0 - far);
      shine *= 1.0 - 0.6 * seam * (1.0 - far);
    }
    nEmis += diffuseColor.rgb * lampc * shine;
  } else if (what < 2.5) {
    // beaten gold (through a lens, that lens's metal)
    diffuseColor.rgb = lensLight(diffuseColor.rgb) * (0.8 + 0.4 * grit.r);
    nRough = clamp(nRough + (grit.r - 0.5) * 0.25, 0.08, 1.0);
    nBump += (viewMatrix * vec4((grit.b - 0.5) * 0.12, (grit.a - 0.5) * 0.12, 0.0, 0.0)).xyz;
    nEmis += diffuseColor.rgb * lampc * shine * 0.5;
  } else if (what < 3.5) {
    // a lantern's glass, brightest at its heart
    vec3 V = normalize(cameraPosition - vWP);
    float core = pow(abs(dot(normalize(vWN), V)), 1.5);
    nEmis += lensLight(diffuseColor.rgb) * (0.7 + 2.6 * core) * vRM.x * 2.0;
    diffuseColor.rgb = vec3(0.02);
  } else {
    // a leaded window with a lit room behind it
    vec2 q = vUv2 / vec2(1.9, 2.6);
    vec2 id = floor(q);
    vec2 e = 0.5 - abs(fract(q) - 0.5);
    float fw = max(fwidth(q.x), fwidth(q.y));
    float lead = 1.0 - smoothstep(0.035, 0.06 + fw, min(e.x, e.y));
    lead = mix(lead, 0.12, smoothstep(0.3, 1.0, fw));
    float r = fract(sin(dot(id + vSd.x * 7.0, vec2(12.9898, 78.233))) * 43758.5453);
    float up = clamp(vUv2.y / max(vSd.y, 1.0), 0.0, 1.0);
    nEmis += diffuseColor.rgb * (0.22 + 0.75 * r * r + 0.5 * broad.r) * (1.05 - 0.6 * up) * (1.0 - lead) * vRM.x;
    diffuseColor.rgb = vec3(0.03); nRough = 0.12; nMetal = 0.4;
  }`;
function stoneMaterial(per) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.7, metalness: 0 });
  return patchNext(m, {
    per, key: 'stone', neutral: false,
    vertPars: 'attribute vec4 aM;\nattribute vec4 aU;\nflat varying vec2 vRM;\nflat varying float vK;\nvarying float vL;\nvarying vec2 vUv2;\nflat varying vec2 vSd;',
    vert: 'vRM = aM.xy; vL = aM.z; vK = aM.w; vUv2 = aU.xy; vSd = aU.zw;',
    pars: 'flat varying vec2 vRM; flat varying float vK; varying float vL; varying vec2 vUv2; flat varying vec2 vSd;',
    body: STONE_BODY,
    // (gold catches the lamps, stone hardly shines)
    envK: '(vK > 1.5 ? 1.0 : 0.45)',
  });
}

// The lanterns' light on every corner of a batch: near ones only, by the angle it faces them.
const REACH = 46;
function bake(G, lamps) {
  const grid = new Map();
  const K = (x, y, z) => `${x}|${y}|${z}`;
  const cell = (v) => Math.floor(v / REACH);
  for (const l of lamps) {
    const k = K(cell(l.p[0]), cell(l.p[1]), cell(l.p[2]));
    if (!grid.has(k)) grid.set(k, []);
    grid.get(k).push(l);
  }
  const a = G.a;
  let lastKey = '', near = [];
  for (let o = 0; o < G.n * 17; o += 17) {
    if (a[o + 12] > 2.5) continue;
    const x = a[o], y = a[o + 1], z = a[o + 2], cx = cell(x), cy = cell(y), cz = cell(z);
    const k = K(cx, cy, cz);
    if (k !== lastKey) {
      lastKey = k;
      near = [];
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (let q = -1; q <= 1; q++) near.push(...(grid.get(K(cx + i, cy + j, cz + q)) || []));
    }
    let e = 0;
    for (const l of near) {
      const dx = l.p[0] - x, dy = l.p[1] - y, dz = l.p[2] - z;
      const d = Math.hypot(dx, dy, dz);
      if (d > REACH) continue;
      const nl = (dx * a[o + 3] + dy * a[o + 4] + dz * a[o + 5]) / (d || 1);
      const f = 1 - d / REACH;
      e += (l.k * Math.max(0, nl * 0.75 + 0.25) * f * f) / (1 + (d / l.r) ** 2);
    }
    a[o + 11] = Math.min(e, 3.2);
  }
}

// ------------------------------------------------------------------ shapes, in a frame of their own
// F: { o: origin, u: across, v: up, w: along }, unit arrays. P(F, x, y, z) is a point, D a direction.
const P = (F, x, y, z) => [F.o[0] + F.u[0] * x + F.v[0] * y + F.w[0] * z, F.o[1] + F.u[1] * x + F.v[1] * y + F.w[1] * z, F.o[2] + F.u[2] * x + F.v[2] * y + F.w[2] * z];
const D = (F, x, y, z) => norm([F.u[0] * x + F.v[0] * y + F.w[0] * z, F.u[1] * x + F.v[1] * y + F.w[1] * z, F.u[2] * x + F.v[2] * y + F.w[2] * z]);
const at = (F, x, y, z) => ({ ...F, o: P(F, x, y, z) });
const FLAT = { u: [1, 0, 0], v: [0, 1, 0], w: [0, 0, 1] };

const stone = (G, wk, seed = 0, k = 1) => G.mat(k === 1 ? STONE[wk] : STONE[wk].map((v) => v * k), 0.78, 0.02, 0, CUT, seed);
const pale = (G, wk, seed = 0) => G.mat(PALE[wk], 0.6, 0.02, 0, SMOOTH, seed);
const gold = (G, rough = 0.26) => G.mat(GOLD, rough, 1, 0, METAL);
const lampOn = (G, wk = 'all', k = 1) => G.mat(GLOW[wk], k, 0, 0, LAMP);

// A box, centred across and along, standing on y0. Split up its height (n) so lamplight can fall off down it.
function block(G, F, x, y0, z, w, h, d, n = 1, lids = 3) {
  const X = w / 2, Z = d / 2;
  for (let k = 0; k < n; k++) {
    const a = y0 + (h * k) / n, b = y0 + (h * (k + 1)) / n;
    for (const s of [-1, 1]) {
      G.quad(P(F, x + s * X, a, z - Z), P(F, x + s * X, a, z + Z), P(F, x + s * X, b, z + Z), P(F, x + s * X, b, z - Z), D(F, s, 0, 0), [[z - Z, a], [z + Z, a], [z + Z, b], [z - Z, b]]);
      G.quad(P(F, x - X, a, z + s * Z), P(F, x + X, a, z + s * Z), P(F, x + X, b, z + s * Z), P(F, x - X, b, z + s * Z), D(F, 0, 0, s), [[x - X, a], [x + X, a], [x + X, b], [x - X, b]]);
    }
  }
  for (const [bit, y, s] of [[1, y0, -1], [2, y0 + h, 1]]) if (lids & bit) G.quad(P(F, x - X, y, z - Z), P(F, x + X, y, z - Z), P(F, x + X, y, z + Z), P(F, x - X, y, z + Z), D(F, 0, s, 0), [[x - X, z - Z], [x + X, z - Z], [x + X, z + Z], [x - X, z + Z]]);
}
// A turned shape: profile [[radius, y], ...] about the v axis. half: only the front (z > 0), for columns let into a wall.
function lathe(G, F, x, z, prof, seg = 10, half = false) {
  const span = half ? Math.PI : TAU;
  for (let i = 0; i < prof.length - 1; i++) {
    const [r0, y0] = prof[i], [r1, y1] = prof[i + 1];
    const sl = Math.hypot(r1 - r0, y1 - y0) || 1, ny = -(r1 - r0) / sl, nr = (y1 - y0) / sl;
    for (let k = 0; k < seg; k++) {
      const a0 = (k / seg) * span, a1 = ((k + 1) / seg) * span;
      const c0 = Math.cos(a0), s0 = Math.sin(a0), c1 = Math.cos(a1), s1 = Math.sin(a1);
      const n0 = D(F, c0 * nr, ny, s0 * nr), n1 = D(F, c1 * nr, ny, s1 * nr);
      const R = Math.max(r0, r1);
      G.quad(P(F, x + c0 * r0, y0, z + s0 * r0), P(F, x + c1 * r0, y0, z + s1 * r0), P(F, x + c1 * r1, y1, z + s1 * r1), P(F, x + c0 * r1, y1, z + s0 * r1), [n0, n1, n1, n0], [[a0 * R, y0], [a1 * R, y0], [a1 * R, y1], [a0 * R, y1]]);
    }
  }
}
// A tapering limb between two points given in F, with rounded ends.
function limb(G, F, a, b, ra, rb, seg = 6) {
  const A = P(F, ...a), B = P(F, ...b);
  const w = norm(sub(B, A)), L = len(sub(B, A));
  const s = norm(cross(Math.abs(w[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0], w)), t = cross(w, s);
  lathe(G, { o: A, u: s, v: w, w: t }, 0, 0, [[0.01, -ra * 0.7], [ra, 0.0], [rb, L], [0.01, L + rb * 0.7]], seg);
}
// One of the room's people: a faceless artist's mannequin, mid-stride up the w axis. S: height in metres.
function figure(G, F0, S, phase = 0, color = null) {
  const k = S / 1.8, F = F0;
  const s = (a) => a.map((v) => v * k);
  if (color) G.mat(color, 0.42, 0.02, 0, SMOOTH, phase);
  const g = phase % 1 > 0.5 ? 1 : -1;
  // legs: one planted, one lifted to the next step
  limb(G, F, s([0.09 * g, 0.92, 0]), s([0.1 * g, 0.48, -0.08]), 0.092 * k, 0.062 * k);
  limb(G, F, s([0.1 * g, 0.48, -0.08]), s([0.1 * g, 0.06, -0.24]), 0.06 * k, 0.04 * k);
  limb(G, F, s([-0.09 * g, 0.92, 0]), s([-0.1 * g, 0.78, 0.36]), 0.092 * k, 0.062 * k);
  limb(G, F, s([-0.1 * g, 0.78, 0.36]), s([-0.1 * g, 0.4, 0.3]), 0.06 * k, 0.04 * k);
  limb(G, F, s([0.1 * g, 0.04, -0.26]), s([0.1 * g, 0.03, -0.08]), 0.045 * k, 0.035 * k, 5);
  limb(G, F, s([-0.1 * g, 0.38, 0.28]), s([-0.1 * g, 0.37, 0.46]), 0.045 * k, 0.035 * k, 5);
  // the body, one turned piece: hips, waist, shoulders, neck
  const T = { ...at(F, 0, 0.88 * k, 0), v: D(F, 0, 1, 0.12), w: D(F, 0, -0.12, 1) };
  lathe(G, T, 0, 0, [[0.02, -0.08], [0.135, -0.02], [0.15, 0.06], [0.112, 0.2], [0.15, 0.4], [0.17, 0.5], [0.12, 0.57], [0.05, 0.6], [0.048, 0.68]].map(([r, y]) => [r * k, y * k]), 9);
  // the head: a smooth egg
  lathe(G, T, 0, 0.01 * k, [[0.005, 0.64], [0.07, 0.67], [0.1, 0.76], [0.098, 0.84], [0.06, 0.92], [0.005, 0.945]].map(([r, y]) => [r * k, y * k]), 9);
  // arms, swung against the legs
  for (const [e, f] of [[g, 1], [-g, -1]]) {
    limb(G, F, s([0.17 * e, 1.37, 0.06]), s([0.23 * e, 1.1, 0.06 + 0.12 * f]), 0.05 * k, 0.038 * k);
    limb(G, F, s([0.23 * e, 1.1, 0.06 + 0.12 * f]), s([0.2 * e, 0.92, 0.06 + 0.34 * f]), 0.037 * k, 0.026 * k);
  }
}
// A hanging lantern: a gold cage round a lit glass, centred on F's origin. r: its half width.
function lantern(G, F, r, wk = 'all') {
  lampOn(G, wk, 1);
  lathe(G, F, 0, 0, [[0.02, -r * 1.15], [r * 0.62, -r * 0.8], [r * 0.78, r * 0.5], [r * 0.3, r * 1.0], [0.02, r * 1.02]], 6);
  gold(G);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * TAU, c = Math.cos(a), s = Math.sin(a);
    const q = [[0.66, -0.86], [0.86, 0.52], [0.4, 1.12]].map(([m, y]) => P(F, c * m * r, y * r, s * m * r));
    G.beam(q[0], q[1], r * 0.045);
  }
  lathe(G, F, 0, 0, [[0.02, -r * 1.4], [r * 0.2, -r * 1.2], [r * 0.7, -r * 0.92], [r * 0.7, -r * 0.8]], 6);
  lathe(G, F, 0, 0, [[r * 0.92, r * 0.5], [r * 0.92, r * 0.6], [r * 0.42, r * 1.1], [r * 0.2, r * 1.3], [r * 0.12, r * 1.6], [0.01, r * 1.65]], 6);
}
// A column on a square foot: base, shaft swelling a little, capital with a gold collar. Returns nothing; h: foot to top.
function column(G, F, x, z, r, y0, h, wk, seg = 12, half = false) {
  pale(G, wk);
  block(G, F, x, y0, half ? z + r * 0.35 : z, r * 2.9, r * 0.6, half ? r * 2.2 : r * 2.9);
  const y1 = y0 + h;
  lathe(G, F, x, z, [[r * 1.35, y0 + r * 0.6], [r * 1.42, y0 + r * 0.85], [r * 1.1, y0 + r * 1.15], [r, y0 + r * 1.4]], seg, half);
  stone(G, wk, x * 0.13);
  const n = Math.max(2, Math.round(h / 14)), pr = [];
  for (let k = 0; k <= n; k++) { const t = k / n; pr.push([r * (1 - 0.13 * t * t), y0 + r * 1.4 + (h - r * 3.6) * t]); }
  lathe(G, F, x, z, pr, seg, half);
  gold(G);
  lathe(G, F, x, z, [[r * 0.87, y1 - r * 2.2], [r * 1.02, y1 - r * 2.1], [r * 1.02, y1 - r * 1.9], [r * 0.9, y1 - r * 1.8]], seg, half);
  pale(G, wk);
  lathe(G, F, x, z, [[r * 0.9, y1 - r * 1.8], [r * 1.0, y1 - r * 1.3], [r * 1.45, y1 - r * 0.6]], seg, half);
  block(G, F, x, y1 - r * 0.6, half ? z + r * 0.35 : z, r * 3.1, r * 0.6, half ? r * 2.3 : r * 3.1);
}
// The stones of an arch: springing at y, inner radius r (squashed by k), thickness t, from z0 to z1.
function voussoirs(G, F, y, r, k, t, z0, z1, wk, seg = 14) {
  const q = (R, a, z) => P(F, -Math.cos(a) * R, y + Math.sin(a) * (r * k + (R - r)), z);
  for (let i = 0; i < seg; i++) {
    const a = (i / seg) * Math.PI, b = ((i + 1) / seg) * Math.PI, m = (a + b) / 2;
    const key = i === seg >> 1 && seg % 2;
    const T = t * (key ? 1.35 : i % 2 ? 1 : 1.08), pr = key ? 0.35 : i % 2 ? 0 : 0.12;
    if (key) gold(G, 0.35);
    else if (i % 2) stone(G, wk, i * 0.31);
    else pale(G, wk, i * 0.17);
    const N = D(F, -Math.cos(m), Math.sin(m), 0), I = N.map((v) => -v);
    const L = r * (b - a);
    G.quad(q(r, a, z0), q(r, b, z0), q(r, b, z1), q(r, a, z1), I, [[0.1, 0.1], [L, 0.1], [L, z1 - z0], [0.1, z1 - z0]]);
    G.quad(q(r + T, a, z0 - pr), q(r + T, b, z0 - pr), q(r + T, b, z1 + pr), q(r + T, a, z1 + pr), N);
    for (const [z, s] of [[z0 - pr, -1], [z1 + pr, 1]]) G.quad(q(r, a, z), q(r, b, z), q(r + T, b, z), q(r + T, a, z), D(F, 0, 0, s), [[0.1, 0.1], [L, 0.1], [L, T], [0.1, T]]);
  }
}

// ------------------------------------------------------------------ batches
class Yard {
  constructor(world) {
    this.world = world;
    this.L = world.layers;
    this.geos = new Map();
    this.lamps = [];
    this.mats = new Map();
  }
  mat(mask) {
    let m = this.mats.get(mask);
    if (!m) {
      m = stoneMaterial(this.L.per(mask));
      this.mats.set(mask, m);
      this.L.extra.push({ mask, mat: m });
    }
    return m;
  }
  // The builder for a piece of the course at p (its own flat coordinates).
  g(mask, p) {
    const reg = this.world.room.cellAt(p[0], p[2]);
    const r = this.world.room.inside(reg, p[0], p[2]) < 16 ? -1 : reg.k;
    const S = r < 0 ? 90 : 1e4;
    return this.key(mask, `${mask}|${r}|${Math.floor(p[0] / S)}|${Math.floor(p[2] / S)}`, r);
  }
  key(mask, key, region) {
    let G = this.geos.get(key);
    if (!G) {
      this.geos.set(key, (G = new Geo()));
      G.mask = mask;
      G.region = region;
    }
    return G;
  }
  lamp(p, k = 1, r = 9) {
    this.lamps.push({ p, k: k * 3.2, r });
  }
  finish(group, room) {
    for (const G of this.geos.values()) {
      if (!G.n) continue;
      bake(G, this.lamps);
      const o = new THREE.Mesh(G.buffer(), this.mat(G.mask));
      o.matrixAutoUpdate = false;
      if (room) {
        o.castShadow = o.receiveShadow = true;
        room.tagMesh(o, G.region);
      }
      group.add(o);
    }
    this.geos.clear();
  }
}

const yardOf = (world) => (world.yard ||= new Yard(world)); // (the pipe is built before the rest)

// ------------------------------------------------------------------ beside the roads
// Is any road (but this stretch of this one) within r of p across the ground, and between lo and hi above it?
function crowded(world, path, i, p, r, lo, hi) {
  for (const q of world.paths) for (let j = 0; j < q.N; j += 2) {
    if (q === path) {
      const d = Math.abs(j - i);
      if (Math.min(d, path.closed ? path.N - d : d) < 26) continue;
    }
    const dy = q.py[j] - p[1];
    if (dy > lo && dy < hi && (q.px[j] - p[0]) ** 2 + (q.pz[j] - p[2]) ** 2 < (r + q.halfW) ** 2) return true;
  }
  return false;
}
const frameAt = (path, i) => {
  const c = path.point(i, 0, 0, new THREE.Vector3());
  return { o: [c.x, c.y, c.z], u: [path.rightX(i), 0, path.rightZ(i)], v: [0, 1, 0], w: norm([path.thx[path.wrap(i)], 0, path.thz[path.wrap(i)]]) };
};

function decor(world, L) {
  const Y = yardOf(world);
  // the walls that hide a lens road (covers.js) are curtain walls here, not towers
  const tower = L.tower;
  L.tower = function (mask, x, y0, z, w, h, d, yaw = 0, color = null) {
    if (Math.min(w, d) < 2) return tower.call(this, mask, x, y0, z, w, h, d, yaw, color);
    this.solids.push({ mask, cx: x, cy: y0 + h / 2, cz: z, hw: w / 2, hh: h / 2, hd: d / 2, cs: Math.cos(yaw), sn: Math.sin(yaw) });
    curtain(Y, mask, x, y0, z, w, h, d, yaw);
  };
  flights(world, Y);
  spirals(world, Y);
  arches(world, Y);
}

// Up both sides of every road: steps down to a landing and up to the next, treads above and stepped stone beneath, so the
// road is a staircase from wherever in the room you see it. A lantern on a post stands at each top landing.
function flights(world, Y) {
  for (const path of world.paths) {
    const hw = path.halfW, last = path.closed ? path.N : path.N - 1;
    const depth = (i) => {
      const s = ((i % PERIOD) + PERIOD) % PERIOD;
      return 0.35 + 0.95 * (s <= 7 ? Math.min(s, 6.5) : PERIOD - s);
    };
    const narrow = hw < 8;
    // the road's underside, a coffered stone soffit (on a spiral it's the ceiling over the turn below)
    for (let i = 0; i < last; i++) {
      const j = path.wrap(i + 1), mask = path.mask[i];
      if (!mask || path.mask[j] !== mask || path.warpK?.[i] > 0 || path.warpK?.[j] > 0) continue;
      const A = frameAt(path, i), wk = worldOf(mask), G = Y.g(mask, A.o), rib = i % 7 === 0;
      const E = (k, l, y) => path.wpoint(k, l, y, new THREE.Vector3()).toArray(); // (it banks with the road)
      for (let q = 0; q < 4; q++) {
        const l0 = hw * (q / 2 - 1), l1 = hw * ((q + 1) / 2 - 1), y = rib ? -2.3 : -1.62;
        rib ? pale(G, wk) : stone(G, wk, 0.6);
        G.quad(E(i, l0, y), E(i + 1, l0, y), E(i + 1, l1, y), E(i, l1, y), [0, -1, 0], [[l0, i * 2], [l0, i * 2 + 2], [l1, i * 2 + 2], [l1, i * 2]]);
      }
      if (rib) for (const [k, s] of [[i, -1], [i + 1, 1]]) G.quad(E(k, -hw, -2.3), E(k, hw, -2.3), E(k, hw, -1.6), E(k, -hw, -1.6), A.w.map((v) => v * s));
    }
    const [x0, x1] = narrow ? [0.8, 3] : [0.85, 4.4];
    for (const s of [-1, 1]) {
      const clear = [];
      for (let i = 0; i < path.N; i++) {
        const F = frameAt(path, i);
        clear.push(!!path.mask[i] && !(path.warpK?.[i] > 0) && !crowded(world, path, i, P(F, s * (hw + 3), -3, 0), 4, -3, 9));
      }
      for (let i = 0; i < last; i++) {
        const j = path.wrap(i + 1), mask = path.mask[i];
        if (!clear[i] || !clear[j] || path.mask[j] !== mask) continue;
        const wk = worldOf(mask);
        const A = frameAt(path, i), B = frameAt(path, j);
        const G = Y.g(mask, A.o);
        const y = -depth(i), y2 = -depth(i + 1), th = 1.3;
        const q = (F, x, yy) => P(F, s * (hw + x), yy, 0);
        const seed = (i * 0.37) % 1;
        pale(G, wk, seed);
        G.quad(q(A, x0, y), q(B, x0, y), q(B, x1, y), q(A, x1, y), [0, 1, 0], [[0, 0], [2, 0], [2, x1 - x0], [0, x1 - x0]]);
        // the tread's nose, a lip of paler stone, and its riser
        if (y !== y2) G.quad(q(B, x0, y), q(B, x1, y), q(B, x1, y2), q(B, x0, y2), A.w.map((v) => (y2 < y ? v : -v)), [[0, 0], [x1 - x0, 0], [x1 - x0, 1], [0, 1]]);
        stone(G, wk, seed);
        G.quad(q(A, x1, y), q(B, x1, y), q(B, x1, y - th), q(A, x1, y - th), A.u.map((v) => v * s), [[i * 2, y], [i * 2 + 2, y], [i * 2 + 2, y - th], [i * 2, y - th]]);
        G.quad(q(A, x0 - 3, y - th), q(B, x0 - 3, y - th), q(B, x1, y - th), q(A, x1, y - th), [0, -1, 0], [[0, 0], [2, 0], [2, 6], [0, 6]]);
        if (y !== y2) G.quad(q(B, x0 - 3, y - th), q(B, x1, y - th), q(B, x1, y2 - th), q(B, x0 - 3, y2 - th), A.w.map((v) => (y2 < y ? -v : v)), [[0, 0], [6, 0], [6, 1], [0, 1]]);
        // a low parapet along the outside, gold on its rail
        if (i % PERIOD === 0) {
          // the top landing: a pier, a lantern on it, and a carved corbel hanging under
          const x = x1 - 0.55;
          stone(G, wk, seed);
          const f = at(A, s * (hw + x), 0, 0);
          block(G, f, 0, -2.2, 0, 1.3, 3.0, 1.3, 2);
          pale(G, wk);
          block(G, f, 0, 0.8, 0, 1.6, 0.3, 1.6);
          lathe(G, at(A, s * (hw + (x0 + x1) / 2), 0, 0), 0, 0, [[0.05, -9.2], [0.5, -8.6], [0.35, -8.1], [0.9, -7], [1.5, -5], [1.9, -3], [2.1, -1.6]], 8);
          gold(G);
          lathe(G, f, 0, 0, [[0.34, 1.1], [0.16, 1.4], [0.1, 2.6], [0.17, 2.75], [0.1, 2.9], [0.12, 3.5], [0.3, 3.7]], 7);
          lantern(G, at(f, 0, 4.45, 0), 0.62, 'all');
          Y.lamp(P(f, 0, 4.4, 0), 1, 7);
          Y.posts ||= [];
          Y.posts.push(new THREE.Vector3(...P(f, -s * 0.8, 4.2, 0)));
        }
        if (i % PERIOD === 7 && (i / PERIOD | 0) % 3 === (s > 0 ? 1 : 0) && !narrow) {
          // somebody on the way up
          const n = (i / 7) % 5 | 0;
          const dir = n % 2 ? 1 : -1;
          const k = path.wrap(i + dir * 3), E = frameAt(path, k);
          const f = { ...at(E, s * (hw + 2.5), -depth(k), 0), w: E.w.map((v) => v * dir), u: E.u.map((v) => v * dir) };
          figure(G, f, 2.7, n * 0.23 + 0.1, PALE[wk]);
        }
      }
    }
  }
}

// Round arches over the main road, terracotta and slate in turn, on columns that end in carved corbels, a gold lantern
// hung from each crown.
function arches(world, Y) {
  const m = world.main, room = world.room;
  for (let i = 30; i < m.N; i += 55) {
    if (room.regionOf(m, i) < 0 || m.warpK?.[i] > 0) continue;
    const F = frameAt(m, i);
    if (crowded(world, m, i, F.o, 19, 2, 24) || crowded(world, m, i, F.o, 19, -9, 2)) continue;
    const mask = Math.floor(i / 55) % 2 ? M.R : M.B, wk = worldOf(mask);
    const G = Y.g(mask, F.o), r = m.halfW + 6.4;
    for (const s of [-1, 1]) {
      column(G, F, s * (r + 0.9), 0, 1.35, -5, 13, wk);
      pale(G, wk);
      lathe(G, F, s * (r + 0.9), 0, [[0.05, -13], [0.6, -12], [0.45, -11.3], [1.3, -9], [2.1, -5.4], [2.1, -5]], 8);
    }
    voussoirs(G, F, 8, r, 0.62, 1.9, -1.3, 1.3, wk, 17);
    // a gold line round the arch's face
    gold(G);
    let prev = null;
    for (let q = 0; q <= 20; q++) {
      const a = (q / 20) * Math.PI;
      const p = (z) => P(F, -Math.cos(a) * (r + 2.4), 8 + Math.sin(a) * (r * 0.62 + 2.4), z);
      const c = [p(-1.35), p(1.35)];
      if (prev) for (const e of [0, 1]) G.beam(prev[e], c[e], 0.13);
      prev = c;
    }
    const N = Y.g(M.ALL, F.o), top = 8 + r * 0.62, h = at(F, 0, top - 3.6, 0);
    gold(N);
    N.beam(P(F, 0, top, 0), P(F, 0, top - 1.8, 0), 0.07);
    lantern(N, h, 1.25);
    Y.lamp(h.o, 2.0, 11);
  }
}

// The heart of each spiral: a round tower of dressed stone with lit windows, a red stair and a blue one winding up it.
function spirals(world, Y) {
  const m = world.main, rad = Math.PI / 180;
  for (const aT of [90, 314]) {
    const x = Math.cos(aT * rad) * 370, z = Math.sin(aT * rad) * 370;
    const y0 = world.floorY - 6, y1 = m.maxY + 22;
    const F = { ...FLAT, o: [x, 0, z] };
    const G = Y.g(M.ALL, F.o);
    const R = 13, n = 9;
    stone(G, 'all', 0.2);
    const pr = [];
    for (let k = 0; k <= n * 2; k++) pr.push([R, y0 + ((y1 - y0) * k) / (n * 2)]);
    lathe(G, F, 0, 0, pr, 28);
    for (let k = 0; k <= n; k++) {
      const y = y0 + ((y1 - y0) * k) / n;
      pale(G, 'all');
      lathe(G, F, 0, 0, [[R, y - 0.9], [R + 0.7, y - 0.5], [R + 0.9, y], [R + 0.9, y + 0.4], [R, y + 0.6]], 28);
      gold(G);
      lathe(G, F, 0, 0, [[R + 0.92, y + 0.05], [R + 1.0, y + 0.18], [R + 0.92, y + 0.32]], 28);
      if (k === n) continue;
      // arched windows, eight to a storey, turn about in each world's glass
      for (let q = 0; q < 8; q++) {
        const a = ((q + (k % 2) * 0.5) / 8) * TAU, W = { o: [x + Math.cos(a) * (R + 0.1), y, z + Math.sin(a) * (R + 0.1)], u: [-Math.sin(a), 0, Math.cos(a)], v: [0, 1, 0], w: [Math.cos(a), 0, Math.sin(a)] };
        const mk = (q + k) % 2 ? M.R : M.B;
        pane(Y.g(mk, F.o), W, 0, 3, 0, 3.0, 4.2, worldOf(mk), q * 0.13 + k * 0.7);
        const K = at(W, 0, 7.2, 0);
        voussoirs(G, K, 0, 1.5, 1, 0.55, -0.4, 0.5, 'all', 7);
        pale(G, 'all');
        block(G, W, 0, 2.5, 0.2, 4.2, 0.5, 1.0);
      }
    }
    // a crown of corbels top and bottom
    pale(G, 'all');
    for (const [y, s] of [[y1, 1], [y0, -1]]) lathe(G, F, 0, 0, s > 0 ? [[R, y], [R + 4, y + 4], [R + 4, y + 6], [R - 1, y + 6.5], [0.1, y + 13]] : [[0.1, y - 14], [3, y - 11], [2, y - 9], [R * 0.7, y - 4], [R + 1.4, y]], 28);
    // the two stairs
    for (const [mask, ph] of [[M.R, 0], [M.B, Math.PI]]) {
      const H = Y.g(mask, F.o), wk = worldOf(mask), per = 30, rise = 0.86;
      const N = Math.floor((y1 - y0 - 6) / rise);
      for (let k = 0; k < N; k++) {
        const a = ph + (k / per) * TAU, b = ph + ((k + 1) / per) * TAU, y = y0 + 3 + k * rise;
        const p = (r, t, h) => [x + Math.cos(t) * r, h, z + Math.sin(t) * r];
        const r0 = R - 0.2, r1 = R + 5.2, mid = (a + b) / 2;
        const T = [-Math.sin(a), 0, Math.cos(a)], O = [Math.cos(mid), 0, Math.sin(mid)];
        pale(H, wk, (k * 0.31) % 1);
        H.quad(p(r0, a, y), p(r0, b, y), p(r1, b, y), p(r1, a, y), [0, 1, 0]);
        H.quad(p(r0, a, y), p(r1, a, y), p(r1, a, y - rise), p(r0, a, y - rise), T.map((v) => -v));
        stone(H, wk, (k * 0.31) % 1);
        H.quad(p(r1, a, y), p(r1, b, y), p(r1, b, y - 1.7), p(r1, a, y - 1.7), O, [[k * 3.8, y], [k * 3.8 + 3.8, y], [k * 3.8 + 3.8, y - 1.7], [k * 3.8, y - 1.7]]);
        H.quad(p(r0, a, y - 1.7), p(r0, b, y - 1.7), p(r1, b, y - 1.7), p(r1, a, y - 1.7), [0, -1, 0]);
        H.quad(p(r0, a, y - 1.7), p(r1, a, y - 1.7), p(r1, a, y - 1.7 - rise), p(r0, a, y - 1.7 - rise), T);
        gold(H);
        H.beam(p(r1 - 0.2, a, y + 1.5), p(r1 - 0.2, b, y + 1.5 + rise), 0.1);
        if (k % 2 === 0) H.beam(p(r1 - 0.2, a, y), p(r1 - 0.2, a, y + 1.5), 0.05);
        if (k % 22 === 9) {
          const c = p(R + 2.8, mid, y);
          figure(H, { o: c, v: [0, 1, 0], w: [-Math.sin(mid), 0, Math.cos(mid)], u: O }, 2.9, (k * 0.17) % 1, PALE[wk]);
        }
        if (k % 15 === 4) {
          const c = p(R + 0.9, mid, y + 4.2);
          lantern(Y.g(M.ALL, F.o), { ...FLAT, o: c }, 0.7);
          Y.lamp([c[0] + O[0], c[1], c[2] + O[2]], 1.4, 8);
        }
      }
    }
  }
}

// An arched window pane, lit from inside: w wide, h to where its arch springs.
function pane(G, F, x, y, z, w, h, wk, seed, bright = 1.5) {
  G.mat(GLOW[wk], bright, 0.4, 0, GLASS, seed, h + w / 2);
  const N = D(F, 0, 0, 1), r = w / 2;
  G.quad(P(F, x - r, y, z), P(F, x + r, y, z), P(F, x + r, y + h, z), P(F, x - r, y + h, z), N, [[0, 0], [w, 0], [w, h], [0, h]]);
  for (let k = 0; k < 8; k++) {
    const a = (k / 8) * Math.PI, b = ((k + 1) / 8) * Math.PI;
    G.tri(P(F, x, y + h, z), P(F, x + Math.cos(a) * r, y + h + Math.sin(a) * r, z), P(F, x + Math.cos(b) * r, y + h + Math.sin(b) * r, z), N, [[r, h], [r + Math.cos(a) * r, h + Math.sin(a) * r], [r + Math.cos(b) * r, h + Math.sin(b) * r]]);
  }
}

// A length of curtain wall, w along the road it hides and d thick: buttressed, coursed, with lit slits and a parapet.
function curtain(Y, mask, x, y0, z, w, h, d, yaw) {
  const wk = worldOf(mask), G = Y.g(mask, [x, 0, z]);
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const F = { o: [x, y0, z], u: [c, 0, -s], v: [0, 1, 0], w: [s, 0, c] };
  const seed = Math.abs(Math.sin(x * 12.9 + z * 78.2) * 43.7) % 1;
  stone(G, wk, seed);
  block(G, F, 0, 0, 0, w, h - 1.6, d, 6, 0);
  pale(G, wk, seed);
  block(G, F, 0, h - 1.6, 0, w + 0.9, 1.0, d + 0.9);
  block(G, F, 0, h - 0.6, 0, w * 0.46, 1.7, d + 0.4);
  block(G, F, 0, h * 0.55, 0, w + 0.5, 0.6, d + 0.5);
  gold(G);
  for (const e of [-1, 1]) G.beam(P(F, (e * (w + 0.95)) / 2, h - 1.1, -d / 2), P(F, (e * (w + 0.95)) / 2, h - 1.1, d / 2), 0.12);
  const tall = h > 50;
  for (const e of [-1, 1]) for (const y of tall ? [h * 0.3, h * 0.64, h * 0.82] : [h * 0.34, h * 0.7]) {
    const f = { ...at(F, (e * w) / 2 + e * 0.06, y, 0), u: F.w.map((v) => -v * e), w: F.u.map((v) => v * e) };
    pane(G, f, 0, 0, 0, 1.5, 3.2, wk, seed + y, 1.25);
    voussoirs(G, at(f, 0, 3.2, 0), 0, 0.75, 1, 0.4, -0.2, 0.35, wk, 5);
  }
}

// The full pipe: a stone barrel vault, ribbed in gold, lamps along its shoulders.
function pipe(world, L, path, W) {
  const Y = yardOf(world), hw = path.halfW, v = new THREE.Vector3(), n = new THREE.Vector3(), r = new THREE.Vector3();
  const pt = (i, lat, h) => { path.bend(i, lat, h, v, n, r); return { p: [v.x, v.y, v.z], n: [n.x, n.y, n.z] }; };
  const BANDS = 12;
  const on = (i) => path.warpK[path.wrap(i)] > 0.02;
  for (let k = 0; k < W.n; k += 2) {
    const i = W.i0 + k, j = i + 2;
    if (!on(i) && !on(j)) continue;
    const G = Y.g(M.ALL, pt(i, 0, 0).p);
    const lat = (e, q) => hw + 0.15 + (e - hw) * (q / BANDS);
    for (const s of [-1, 1]) for (let q = 0; q < BANDS; q++) {
      const ei = path.ext[path.wrap(i)], ej = path.ext[path.wrap(j)];
      const a = pt(i, s * lat(ei, q), 0), b = pt(j, s * lat(ej, q), 0), c = pt(j, s * lat(ej, q + 1), 0), d = pt(i, s * lat(ei, q + 1), 0);
      const u = k * 2, l0 = lat(ei, q), l1 = lat(ei, q + 1);
      if (q === 4) lampStrip(G, k);
      else if (q % 4 === 0) gold(G, 0.4);
      else stone(G, 'all', 0.4);
      if (q === 4) {
        // a sunk channel with the light in it
        const m0 = 0.32, m1 = 0.5, mid = (A, B, t) => ({ p: A.p.map((x, y) => x + (B.p[y] - x) * t), n: A.n });
        const a1 = mid(a, d, m0), b1 = mid(b, c, m0), a2 = mid(a, d, m1), b2 = mid(b, c, m1);
        G.quad(a1.p, b1.p, b2.p, a2.p, [a.n, b.n, b.n, a.n]);
        stone(G, 'all', 0.4);
        G.quad(a.p, b.p, b1.p, a1.p, [a.n, b.n, b.n, a.n], [[u, l0], [u + 4, l0], [u + 4, l0 + 0.9], [u, l0 + 0.9]]);
        G.quad(a2.p, b2.p, c.p, d.p, [a.n, b.n, c.n, d.n], [[u, l0 + 1], [u + 4, l0 + 1], [u + 4, l1], [u, l1]]);
      } else G.quad(a.p, b.p, c.p, d.p, [a.n, b.n, c.n, d.n], [[u, l0], [u + 4, l0], [u + 4, l1], [u, l1]]);
    }
    if (k % 4 === 0 && on(i)) {
      // a rib, standing in from the wall and out behind it
      const e = path.ext[path.wrap(i)], f = [];
      const S = 26;
      for (let q = 0; q <= S; q++) {
        const la = -e + (2 * e * q) / S;
        if (Math.abs(la) < hw - 0.1) { f.push(null); continue; }
        const a = pt(i, la, 0), d = path.tx ? norm([path.tx[path.wrap(i)], path.ty[path.wrap(i)], path.tz[path.wrap(i)]]) : [0, 0, 1];
        f.push({ a: a.p.map((x, y) => x + a.n[y] * 0.5), b: a.p.map((x, y) => x - a.n[y] * 1.1), n: a.n, d });
      }
      const big = k % 12 === 0;
      const t = big ? 0.55 : 0.28;
      for (let q = 0; q < S; q++) {
        const A = f[q], B = f[q + 1];
        if (!A || !B) continue;
        const o = (X, y, e2) => X[y].map((x, z) => x + X.d[z] * e2);
        big ? gold(G, 0.3) : pale(G, 'all');
        G.quad(o(A, 'a', -t), o(A, 'a', t), o(B, 'a', t), o(B, 'a', -t), [A.n, A.n, B.n, B.n]);
        for (const e2 of [-1, 1]) G.quad(o(A, 'a', e2 * t), o(B, 'a', e2 * t), o(B, 'b', e2 * t), o(A, 'b', e2 * t), A.d.map((x) => x * e2));
        G.quad(o(A, 'b', -t), o(A, 'b', t), o(B, 'b', t), o(B, 'b', -t), A.n.map((x) => -x));
      }
    }
    // red arrows round the top for the Blade, there only in RED
    if (path.warpK[path.wrap(i)] > 0.97 && k % 4 === 0) {
      const H = Y.g(M.RO, pt(i, 0, 0).p), top = path.ext[path.wrap(i)];
      lampOn(H, 'red', 0.8);
      for (const s of [-1, 1]) for (const e of [-1, 1]) {
        const c = s * top * 0.95;
        const a = pt(i, c + e * 2.2, 0.56), b = pt(i + 2, c, 0.56), d = pt(i + 2.6, c, 0.56), g2 = pt(i + 0.6, c + e * 2.2, 0.56);
        H.quad(a.p, b.p, d.p, g2.p, a.n);
      }
    }
    if (k % 12 === 6 && on(i)) for (const s of [-1, 1]) Y.lamp(pt(i, s * lat(path.ext[path.wrap(i)], 4.4), 1.5).p, 1.1, 8);
  }
}
const lampStrip = (G) => lampOn(G, 'all', 0.55);

// A portal's frame: a hexagon of dressed stone, gold on its arris, a thread of light round the opening. A lens road's is
// in its own world's stone, there only with it.
function portal(world, p) {
  const Y = yardOf(world), wk = worldOf(p.mask);
  const G = Y.g(p.mask, [p.C.x, 0, p.C.z]);
  const C = p.C.toArray(), n = p.n.toArray();
  const dir = p.verts.map((v) => norm(sub(v.toArray(), C)));
  const q = (k, r, d) => C.map((x, y) => x + dir[k % 6][y] * r + n[y] * d);
  // the section: [radius past the opening, depth], stepping back twice
  const T = p.r < 13 ? 0.6 : 1;
  const sec = [[0.02, -1.5], [0.5, -2.1], [2.2, -2.1], [2.4, -1.5], [3.4, -1.5], [3.4, 1.5], [2.4, 1.5], [2.2, 2.1], [0.5, 2.1], [0.02, 1.5]].map(([a, b]) => [a * T, b * T]);
  const N2 = [];
  for (let e = 0; e < sec.length; e++) {
    const a = sec[e], b = sec[(e + 1) % sec.length], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    N2.push([(b[1] - a[1]) / l, -(b[0] - a[0]) / l]);
  }
  for (let k = 0; k < 6; k++) {
    const o = norm(dir[k].map((x, y) => x + dir[(k + 1) % 6][y]));
    for (let e = 0; e < sec.length; e++) {
      const a = sec[e], b = sec[(e + 1) % sec.length];
      const N = norm(o.map((x, y) => x * N2[e][0] + n[y] * N2[e][1]));
      if (e === 0 || e === 8 || e === 2 || e === 6) gold(G, 0.3);
      else if (e === 9) lampOn(G, wk, 0.45);
      else e === 4 ? stone(G, wk, k * 0.2) : pale(G, wk, k * 0.2);
      const L = p.r, parts = e === 9 ? 1 : 3;
      for (let t = 0; t < parts; t++) {
        const m = (r, d, f) => q(k, p.r + r, d).map((x, y) => x + (q(k + 1, p.r + r, d)[y] - x) * f);
        const f0 = t / parts, f1 = (t + 1) / parts;
        G.quad(m(a[0], a[1], f0), m(a[0], a[1], f1), m(b[0], b[1], f1), m(b[0], b[1], f0), e === 9 ? o.map((x) => -x) : N, [[L * f0, a[1]], [L * f1, a[1]], [L * f1, b[1] + b[0]], [L * f0, b[1] + b[0]]]);
      }
    }
    // a boss at each corner
    gold(G);
    for (const s of [-1, 1]) {
      const c = q(k, p.r + 1.5 * T, s * 2.1 * T);
      const F = { o: c, v: n.map((x) => x * s), u: dir[k], w: cross(dir[k], n.map((x) => x * s)) };
      lathe(G, F, 0, 0, [[1.3 * T, 0], [1.3 * T, 0.3], [0.9 * T, 0.6], [0.05, 0.75]], 8);
    }
    if (p.r > 13 && (k === 0 || k === 3)) for (const s of [-1, 1]) {
      const c = q(k, p.r + 1.6, s * 4);
      lantern(G, { ...FLAT, o: c }, 0.8, 'all');
      Y.lamp(c, 1.6, 9);
    }
  }
}

// ------------------------------------------------------------------ the room itself
function frame(world) {
  const group = new THREE.Group();
  const Y = new Yard(world);
  Y.mats = world.yard.mats; // (the same stone)
  walls(Y);
  floaters(world, Y);
  Y.finish(group, null);
  return group;
}

// Six arcaded walls, each with its own idea of up: deep round-headed bays between engaged columns, a balustrade, a lamp in
// every other bay, and a tall lit window at the back of each, in the wall's own world.
function walls(Y) {
  const H = BOX.d.map((v) => v / 2), C = BOX.c;
  let fk = 0;
  for (const ax of [0, 1, 2]) for (const sg of [-1, 1]) {
    const others = [0, 1, 2].filter((v) => v !== ax);
    const p = others[fk % 3 === 1 ? 1 : 0], q = 3 - ax - p, flip = fk % 4 < 2 ? 1 : -1;
    const mask = fk % 2 ? M.R : M.B, wk = worldOf(mask);
    fk++;
    const e = (k, s) => [0, 1, 2].map((v) => (v === k ? s : 0));
    const o = [0, 0, 0];
    o[ax] = C[ax] + sg * H[ax];
    o[p] = C[p] - H[p];
    o[q] = C[q] - flip * H[q];
    const F = { o, u: e(p, 1), v: e(q, flip), w: e(ax, -sg) };
    const nx = Math.round((2 * H[p]) / 45), ny = Math.round((2 * H[q]) / 74);
    const bw = (2 * H[p]) / nx, bh = (2 * H[q]) / ny;
    for (let row = 0; row < ny; row++) for (let b = 0; b < nx; b++) {
      const tag = `${fk}|${b >> 2}|${row >> 1}`;
      const G = Y.key(M.ALL, `w${tag}`, -1);
      bay(Y, G, Y.key(mask, `g${tag}`, -1), at(F, b * bw, row * bh, 0), bw, bh, wk, (b * 7 + row * 3 + fk) % 11, (b + row) % 2 === 0);
    }
  }
}
function bay(Y, G, W, F, bw, bh, wk, pick, lit) {
  const x0 = 7.5, x1 = bw - 7.5, r = (x1 - x0) / 2, xm = bw / 2, foot = 4, ys = bh * 0.55, deep = -9, top = bh - 5;
  const seed = pick * 0.09;
  // the piers, in courses
  const N = 6;
  const face = (a, b, y, y2, z, n = [0, 0, 1]) => G.quad(P(F, a, y, z), P(F, b, y, z), P(F, b, y2, z), P(F, a, y2, z), D(F, ...n), [[a, y], [b, y], [b, y2], [a, y2]]);
  for (let k = 0; k < N; k++) {
    const y = (ys * k) / N, y2 = (ys * (k + 1)) / N;
    stone(G, 'all', seed);
    face(0, x0, y, y2, 0);
    face(x1, bw, y, y2, 0);
    // the reveals
    stone(G, 'all', seed, 0.62);
    for (const [x, s] of [[x0, 1], [x1, -1]]) G.quad(P(F, x, y, 0), P(F, x, y, deep), P(F, x, y2, deep), P(F, x, y2, 0), D(F, s, 0, 0), [[0, y], [9, y], [9, y2], [0, y2]]);
  }
  stone(G, 'all', seed);
  face(0, x0, ys, bh, 0);
  face(x1, bw, ys, bh, 0);
  // over the arch, and its soffit
  const S = 12;
  for (let k = 0; k < S; k++) {
    const a = Math.PI * (1 - k / S), b = Math.PI * (1 - (k + 1) / S);
    const ax = xm + Math.cos(a) * r, ay = ys + Math.sin(a) * r, bx = xm + Math.cos(b) * r, by = ys + Math.sin(b) * r;
    G.quad(P(F, ax, ay, 0), P(F, bx, by, 0), P(F, bx, bh, 0), P(F, ax, bh, 0), D(F, 0, 0, 1), [[ax, ay], [bx, by], [bx, bh], [ax, bh]]);
    const m = (a + b) / 2;
    G.quad(P(F, ax, ay, 0), P(F, bx, by, 0), P(F, bx, by, deep), P(F, ax, ay, deep), D(F, -Math.cos(m), -Math.sin(m), 0), [[k * 4, 0], [k * 4 + 4, 0], [k * 4 + 4, 9], [k * 4, 9]]);
  }
  // the back of the bay, in shade, and its floor
  stone(G, 'all', seed, 0.5);
  for (let k = 0; k < 4; k++) for (let j = 0; j < 4; j++) face(x0 + (r * j) / 2, x0 + (r * (j + 1)) / 2, foot + ((ys + r - foot) * k) / 4, foot + ((ys + r - foot) * (k + 1)) / 4, deep);
  pale(G, 'all', seed);
  G.quad(P(F, x0, foot, deep), P(F, x1, foot, deep), P(F, x1, foot, 0.8), P(F, x0, foot, 0.8), D(F, 0, 1, 0));
  face(x0, x1, 0, foot, 0.8);
  G.quad(P(F, x0, foot, 0.8), P(F, x1, foot, 0.8), P(F, x1, foot, 0), P(F, x0, foot, 0), D(F, 0, 1, 0));
  // the archivolt: paler stones standing proud
  voussoirs(G, at(F, xm, ys, 0), 0, r, 1, 2.6, -0.4, 0.9, 'all', 13);
  // an engaged column up each pier, a cornice across the top
  column(G, F, 0, 0.2, 2.6, 0, top, 'all', 6, true);
  pale(G, 'all', seed);
  block(G, F, xm, top, 1.4, bw, 1.6, 4.6, 1);
  block(G, F, xm, top + 1.6, 2.0, bw, 1.2, 6.2, 1);
  for (let k = 0; k < 7; k++) block(G, F, ((k + 0.5) * bw) / 7, top - 1.4, 1.6, 2.3, 1.4, 3.2, 1, 1);
  gold(G, 0.35);
  block(G, F, xm, top + 2.8, 2.0, bw, 0.4, 6.4, 1);
  // the balustrade
  pale(G, 'all', seed);
  for (let k = 0; k < 7; k++) lathe(G, F, x0 + ((k + 0.5) * r * 2) / 7, 0.1, [[0.55, foot], [0.85, foot + 1], [0.4, foot + 3]], 4);
  block(G, F, xm, foot + 3, 0.1, r * 2, 0.7, 1.7);
  // the window at the back, in the wall's own world
  const ww = r * 1.05;
  pane(W, F, xm, foot + 7, deep + 0.15, ww, ys * 0.62, wk, seed + 0.3, 0.9);
  voussoirs(G, at(F, xm, foot + 7 + ys * 0.62, deep), 0, ww / 2, 1, 1.2, 0, 0.7, 'all', 9);
  block(G, F, xm, foot + 6, deep + 0.6, ww + 3, 1, 1.4);
  if (lit) {
    const l = at(F, xm, ys + r - 8.5, -3.5);
    gold(G);
    G.beam(P(F, xm, ys + r, -3.5), P(l, 0, 3, 0), 0.14);
    lantern(G, l, 2.1);
    Y.lamp(l.o, 3.4, 15);
  }
  if (pick % 4 === 1) figure(G, { ...at(F, xm + r * 0.4, foot, -4), u: F.w, w: F.u }, 9, 0.3 + seed, PALE.all);
}

// The flights nobody drives: hung between the stairs in all six downs, a landing and a doorway at the top, people on them.
// Each is put where it's clear of every road, as the roads stand in the room.
function floaters(world, Y) {
  const rnd = mulberry32(4242), room = world.room;
  const v = new THREE.Vector3(), pts = [];
  for (const path of world.paths) for (let i = 0; i < path.N; i += 3) {
    path.point(i, 0, 3, v).applyMatrix4(room.cellAt(path.px[i], path.pz[i]).T);
    pts.push([v.x, v.y, v.z]);
  }
  const axes = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  const placed = [];
  for (let t = 0; t < 1400 && placed.length < 46; t++) {
    const o = [0, 1, 2].map((q) => BOX.c[q] + (rnd() - 0.5) * (BOX.d[q] - 40));
    const n = 9 + Math.floor(rnd() * 15), run = 2.4, rise = 1.7;
    const up = axes[Math.floor(rnd() * 6)];
    let fwd = axes[Math.floor(rnd() * 6)];
    if (fwd.some((x, q) => x && up[q])) fwd = axes[(axes.indexOf(up) + 2) % 6];
    const F = { o, u: cross(up, fwd), v: up, w: fwd };
    const line = [];
    for (let k = -2; k <= n + 5; k += 2) line.push(P(F, 0, Math.min(k, n) * rise + 4, k * run));
    if (line.some((p) => p.some((x, q) => Math.abs(x - BOX.c[q]) > BOX.d[q] / 2 - 14))) continue;
    if (line.some((p) => pts.some((r) => (r[0] - p[0]) ** 2 + (r[1] - p[1]) ** 2 + (r[2] - p[2]) ** 2 < 25 * 25))) continue;
    if (line.some((p) => placed.some((r) => (r[0] - p[0]) ** 2 + (r[1] - p[1]) ** 2 + (r[2] - p[2]) ** 2 < 17 * 17))) continue;
    placed.push(line[line.length >> 1]);
    flight(Y, F, n, run, rise, placed.length, rnd);
  }
}
function flight(Y, F, n, run, rise, id, rnd) {
  const mask = [M.ALL, M.R, M.B][id % 3], wk = worldOf(mask), W = 4.2;
  const G = Y.key(mask, `f${id}`, -1);
  for (let k = 0; k < n; k++) {
    const y = k * rise, z = k * run, th = 2.6;
    pale(G, wk, (k * 0.37) % 1);
    G.quad(P(F, -W, y + rise, z), P(F, W, y + rise, z), P(F, W, y + rise, z + run), P(F, -W, y + rise, z + run), D(F, 0, 1, 0));
    G.quad(P(F, -W, y, z), P(F, W, y, z), P(F, W, y + rise, z), P(F, -W, y + rise, z), D(F, 0, 0, -1));
    stone(G, wk, (k * 0.37) % 1);
    for (const s of [-1, 1]) G.quad(P(F, s * W, y + rise, z), P(F, s * W, y + rise, z + run), P(F, s * W, y + rise - th, z + run), P(F, s * W, y + rise - th, z), D(F, s, 0, 0), [[z, y + rise], [z + run, y + rise], [z + run, y + rise - th], [z, y + rise - th]]);
    G.quad(P(F, -W, y + rise - th, z), P(F, W, y + rise - th, z), P(F, W, y + rise - th, z + run), P(F, -W, y + rise - th, z + run), D(F, 0, -1, 0));
    G.quad(P(F, -W, y - th, z), P(F, W, y - th, z), P(F, W, y + rise - th, z), P(F, -W, y + rise - th, z), D(F, 0, 0, 1));
    if (k % 2 === 0) {
      gold(G);
      for (const s of [-1, 1]) G.beam(P(F, s * (W - 0.4), y + rise, z + run / 2), P(F, s * (W - 0.4), y + rise + 3, z + run / 2), 0.1);
    }
  }
  gold(G);
  for (const s of [-1, 1]) G.beam(P(F, s * (W - 0.4), rise + 3, run / 2), P(F, s * (W - 0.4), n * rise + 3, (n - 0.5) * run), 0.18);
  // a landing at each end; the top one has a doorway on it with a light over
  const T = at(F, 0, n * rise, n * run + 5);
  stone(G, wk, 0.1);
  block(G, T, 0, -2.6, 0, W * 2 + 1, 2.6, 10);
  block(G, at(F, 0, 0, -3.5), 0, -2.6, 0, W * 2 + 1, 2.6, 7);
  pale(G, wk);
  lathe(G, T, 0, 0, [[0.05, -11], [0.7, -10], [0.5, -9.2], [1.6, -7], [3.6, -3], [3.8, -2.6]], 8);
  for (const s of [-1, 1]) column(G, T, s * (W - 0.3), 3.6, 0.7, 0, 7.5, wk, 8);
  voussoirs(G, at(T, 0, 7.5, 3.6), 0, W - 1, 1, 1.4, -0.8, 0.8, wk, 11);
  const l = at(T, 0, 8.4, 3.6);
  lantern(G, l, 0.95);
  Y.lamp(l.o, 2.0, 10);
  gold(G);
  G.beam(P(T, 0, 7.5 + W - 1, 3.6), P(l, 0, 1.4, 0), 0.07);
  // the people
  const who = 1 + Math.floor(rnd() * 3);
  for (let q = 0; q < who; q++) {
    const k = Math.floor(rnd() * n), d = rnd() > 0.5 ? 1 : -1;
    figure(G, { ...at(F, (rnd() - 0.5) * W * 1.1, (k + 1) * rise, (k + 0.5) * run), u: F.u.map((x) => x * d), w: F.w.map((x) => x * d) }, 5.2, rnd(), PALE[wk]);
  }
}

// ------------------------------------------------------------------ the road's finish, and the light
// Mother-of-pearl laid in tumbling blocks: three rhombi that read as cubes lit from whichever side you decide is up. The
// tiling runs with the road, so it carries on round the pipe and through the corkscrew. Lantern light pools on it.
const ROAD_PARS = `
  vec4 tumble(vec2 p, out float seam){
    const vec2 ir = vec2(1.0, 1.7320508);
    vec2 ia = mod(p, ir) - ir * 0.5, ib = mod(p - ir * 0.5, ir) - ir * 0.5;
    vec2 g = dot(ia, ia) < dot(ib, ib) ? ia : ib;
    vec2 id = p - g;
    float ang = mod(atan(g.y, g.x) - 1.5707963 + 6.2831853, 6.2831853);
    float sec = floor(ang / 2.0943951), sa = mod(ang, 2.0943951);
    float hexd = 0.5 - max(abs(g.x), abs(g.x) * 0.5 + abs(g.y) * 0.8660254);
    seam = min(min(sa, 2.0943951 - sa) * length(g), hexd);
    return vec4(sec, id, hexd);
  }
  vec3 pearl(float t){
    t = abs(fract(t) * 2.0 - 1.0);
    vec3 a = vec3(1.0, 0.16, 0.24), b = vec3(1.0, 0.55, 0.45), c = vec3(0.55, 0.32, 0.95), d = vec3(0.16, 0.50, 1.0);
    return t < 0.33 ? mix(a, b, t * 3.0) : t < 0.66 ? mix(b, c, t * 3.0 - 1.0) : mix(c, d, t * 3.0 - 2.0);
  }`;
const road = (col, sheen, pool) => `
  float seam; vec4 T = tumble(vec2(x, s) / 3.3067, seam);
  float fw = fwidth(x / 3.3067) + fwidth(s / 3.3067);
  float inlay = smoothstep(hw - ${pool ? '1.6' : '0.6'}, hw - ${pool ? '1.7' : '0.75'}, ax);
  float grout = (1.0 - smoothstep(0.008, 0.022 + fw * 0.6, seam)) * (1.0 - smoothstep(0.2, 0.8, fw));
  float face = T.x < 0.5 ? 1.0 : T.x < 1.5 ? 0.42 : 0.13;
  face = mix(face, 0.5, smoothstep(0.25, 0.9, fw));
  float r = h11(dot(T.yz, vec2(3.1, 7.7)) + T.x);
  vec3 V = normalize(cameraPosition - vWP);
  float gl = pow(1.0 - abs(dot(V, normalize(vWN))), 2.0);
  vec3 sh = ${sheen};
  vec3 tile = ${col} * face * (0.75 + 0.5 * n1.r) * (0.85 + 0.3 * r) + sh * face * 0.10;
  tile = mix(tile, vec3(0.20, 0.11, 0.035), grout);
  diffuseColor.rgb = mix(diffuseColor.rgb, tile, inlay);
  nRough = mix(nRough, mix(0.16 + 0.22 * r + 0.10 * (n3.r - 0.5), 0.3, grout), inlay);
  nMetal = mix(nMetal, grout * 0.9, inlay);
  wetness = mix(wetness, 0.6, inlay);
  nBump = mix(nBump, (viewMatrix * vec4((r - 0.5) * 0.05, 0.0, (h11(r * 9.0) - 0.5) * 0.05, 0.0)).xyz * (1.0 - smoothstep(0.1, 0.5, fw)), inlay);
  nEmis = nEmis * mix(1.0, ${pool ? '0.75' : '0.5'}, inlay) + sh * face * (0.03 + 0.20 * gl) * inlay;
  // the lanterns' pools, down both sides
  float d = (fract(s / ${SPACING.toFixed(4)} + 0.5) - 0.5) * ${SPACING.toFixed(4)};
  float e = hw + 3.0 - ax;
  float lit = 26.0 / (26.0 + d * d + e * e * 0.9);
  nEmis += (diffuseColor.rgb + 0.012) * ${pool ? 'vec3(1.0, 0.50, 0.17)' : 'lensLight(vec3(1.0, 0.50, 0.17))'} * lit * 1.5;`;

let LAMPS = null, KEYS = null;
const _p = new THREE.Vector3();
export default {
  skyline: false,
  air: false,
  lamps: false,
  columns: false,
  road: {
    all: road('lensLight(vec3(0.30, 0.27, 0.29))', 'lensLight(pearl(T.x * 0.19 + gl * 1.3 + r * 0.12 + s * 0.004))', true),
    red: road('vec3(0.50, 0.07, 0.045)', 'vec3(1.0, 0.16, 0.06) * (0.4 + 0.6 * r)', false),
    blue: road('vec3(0.04, 0.15, 0.50)', 'vec3(0.08, 0.42, 1.0) * (0.4 + 0.6 * r)', false),
    both: road('vec3(0.24, 0.06, 0.46)', 'vec3(0.6, 0.16, 1.0) * (0.4 + 0.6 * r)', false),
  },
  roadPars: ROAD_PARS,
  decor,
  pipe,
  portal,
  frame,
  // (after the covers and signs: the stone goes in with the kit's own batches)
  build: (world) => world.yard.finish(world.layers.group, world.room),
  env(env, world) {
    // indoors: no weather, a little dust in the air
    env.haze = 0.00012;
    // two lamps that move to the lanterns either side of the car, so it's lit as it passes under them
    LAMPS = [0, 1].map(() => new THREE.PointLight(0xffa040, 0, 34, 1.6));
    env.group.add(...LAMPS);
    KEYS = [env.key, env.fill];
    env.posts = world.yard?.posts || [];
  },
  // (the room's walls stand in other coordinates: the car's own lamps don't reach them)
  lamps3d(on) {
    if (KEYS) for (const l of KEYS) l.intensity = on ? l.userData.k ?? l.intensity : (l.userData.k = l.intensity) * 0.4;
    for (const l of LAMPS || []) l.intensity = on ? l.userData.k || 0 : 0;
  },
  envUpdate(env, dt, t, camera) {
    const indoors = !!env.world.room?.scene;
    env.sky.visible = env.floor.visible = !indoors;
    // (the red lens's air is far brighter than the blue's: less of it, or the walls go flat)
    NEXT.uHaze.value = env.mode === RED ? 0.00003 : env.haze;
    // softer than daylight: a key from the well's top, the lanterns do the rest
    env.key.intensity *= 0.42;
    env.fill.intensity *= 0.42;
    env.hemi.intensity *= 0.9;
    if (env.group.parent) env.group.parent.environmentIntensity = 0.5;
    const at = env.world.layers.waveAt || camera.position;
    let a = null, b = null, da = 1e9, db = 1e9;
    for (const p of env.posts) {
      const d = p.distanceToSquared(at);
      if (d < da) { b = a; db = da; a = p; da = d; } else if (d < db) { b = p; db = d; }
    }
    LAMPS.forEach((l, k) => {
      const p = k ? b : a, d = Math.sqrt(k ? db : da);
      if (!p) return;
      l.position.copy(_p.copy(p));
      l.userData.k = 130 * Math.max(0, 1 - d / 26);
      l.intensity = l.userData.k;
      const m = env.mode;
      l.color.setRGB(...(m === RED ? [1, 0.12, 0.05] : m === BLUE ? [0.06, 0.36, 1] : [1, 0.55, 0.22]));
    });
  },
};
