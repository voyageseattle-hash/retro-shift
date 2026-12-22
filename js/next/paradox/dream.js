// DREAM FOLD in NEXT GEN: the paper city, made of real paper, foil and glass. The ground is a sheet of dark foil still
// creased from its folding, with wet avenues pressed into it; the towers are folded (pleated shafts, glass cut corner to
// corner, storeys that twist one way and then the other with light coming through the paper); lanterns, darts and a sky
// of paper moons on threads; and under the edge of the sheet there's nothing but cloud. The layout, the districts' moves
// and every roll of the course's dice are the CLASSIC city's (world/dreamcity.js calls in here in place of its lines).
// How a folded course is lit: world/fold.js foldNext. What each entry at the end does: next/courses.js.

import * as THREE from '../../../vendor/three.js';
import { M } from '../../world/shift.js';
import { NEXT, KIND, SKY_GLSL, patchNext } from '../shade.js';
import { Geo, LOOK, chamfered, norm, cross, sub } from '../geo.js';
import { worldOf } from '../layers.js';

const TAU = Math.PI * 2;
const PAPER = { red: [0.46, 0.022, 0.026], blue: [0.016, 0.085, 0.40] };
const FOIL = { red: [0.95, 0.30, 0.10], blue: [0.42, 0.62, 0.92] };
const GLOW = { red: [1, 0.16, 0.05], blue: [0.05, 0.34, 1] };
const FACADE = { red: KIND.RED_FACADE, blue: KIND.BLUE_FACADE };

// ------------------------------------------------------------------ folded towers
const spin = ([x, z], a) => [x * Math.cos(a) + z * Math.sin(a), z * Math.cos(a) - x * Math.sin(a)];

// A flat facet whose texture runs in metres along it and up it, looking away from (cx, cz).
function facet(G, cx, cz, y0, ...P) {
  let n = norm(cross(sub(P[1], P[0]), sub(P[P.length - 1], P[0])));
  const mx = P.reduce((s, p) => s + p[0], 0) / P.length - cx, mz = P.reduce((s, p) => s + p[2], 0) / P.length - cz;
  if (n[0] * mx + n[2] * mz + (Math.hypot(mx, mz) < 0.01 ? n[1] : 0) < 0) n = n.map((v) => -v);
  const l = Math.hypot(n[0], n[2]) || 1, tx = n[2] / l, tz = -n[0] / l;
  const uv = P.map((p) => [(p[0] - cx) * tx + (p[2] - cz) * tz + 40, p[1] - y0]);
  if (P.length === 3) G.tri(P[0], P[1], P[2], n, uv);
  else G.quad(P[0], P[1], P[2], P[3], n, uv);
}

const rectOut = (w, d) => [[w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2], [-w / 2, -d / 2]];
const ringAt = (x, y, z, out, s = 1, a = 0) => out.map((p) => { const [q, r] = spin(p, a); return [x + q * s, y, z + r * s]; });
function lights(G, wk, P, r = 0.09, k = 2.6, closed = true) {
  G.mat(LOOK[wk].hot, 0.4, 0, k);
  for (let i = 0; i < (closed ? P.length : P.length - 1); i++) G.beam(P[i], P[(i + 1) % P.length], r);
}

// An accordion outline: each side of the rectangle folded in and out.
function pleats(w, d, deep) {
  const out = [];
  const C = rectOut(w, d);
  for (let s = 0; s < 4; s++) {
    const a = C[s], b = C[(s + 1) % 4];
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(2, Math.round(L / 3.6));
    const nx = -(a[0] + b[0]) / L, nz = -(a[1] + b[1]) / L; // inward (the sides are square to the axes)
    const il = Math.hypot(nx, nz) || 1;
    for (let k = 0; k < n; k++) {
      const t0 = k / n, t1 = (k + 0.5) / n;
      out.push([a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0]);
      out.push([a[0] + (b[0] - a[0]) * t1 + (nx / il) * deep, a[1] + (b[1] - a[1]) * t1 + (nz / il) * deep]);
    }
  }
  return out;
}

// A folded lid: every side of the outline rises to a point (or, long shapes, to a ridge), in foil.
function lid(G, wk, x, y, z, w, d, rh, ridge, seed) {
  const o = 0.45; // eaves
  const C = ringAt(x, y, z, rectOut(w + o * 2, d + o * 2));
  const long = w >= d;
  const half = ridge ? Math.abs(w - d) / 2 + Math.min(w, d) * 0.18 : 0;
  const r0 = [x - (long ? half : 0), y + rh, z - (long ? 0 : half)], r1 = [x + (long ? half : 0), y + rh, z + (long ? 0 : half)];
  // corners: +x-z, +x+z, -x+z, -x-z
  const near = long ? [r1, r1, r0, r0] : [r0, r1, r1, r0];
  for (let i = 0; i < 4; i++) {
    const j = (i + 1) % 4;
    // each face is creased down its middle, one half paper, one half foil
    const m = [(C[i][0] + C[j][0]) / 2, y + rh * 0.04, (C[i][2] + C[j][2]) / 2], t = near[i].map((v, q) => (v + near[j][q]) / 2);
    G.mat(PAPER[wk], 0.5, 0.15, 0, KIND.PLAIN, seed);
    facet(G, x, z, y, C[i], m, t, near[i]);
    G.mat(FOIL[wk], 0.3, 1, 0, KIND.PLAIN, seed);
    facet(G, x, z, y, m, C[j], near[j], t);
  }
  G.mat(LOOK[wk].skin, 0.6, 0.3);
  G.quad(C[0], C[1], C[2], C[3], [0, -1, 0]);
  lights(G, wk, C, 0.07, 2.4);
  if (half) lights(G, wk, [r0, r1], 0.08, 2.4, false);
  return near;
}

function mast(G, wk, x, y, z, h) {
  G.mat(LOOK[wk].trim, 0.25, 1);
  G.beam([x, y, z], [x, y + h, z], 0.1);
  G.mat(LOOK[wk].hot, 0.3, 0, 6);
  G.box(x, y + h, z, 0.34, 0.34, 0.34, 0, 0.02);
}

// One tower on the plot (w by d) at (x, y0, z), no higher than `top` over y0.
export function foldedTower(S, mask, x, y0, z, w, h, d, top, far) {
  const wk = worldOf(mask), K = LOOK[wk], G = S.g(mask, x, z);
  const seed = Math.abs(Math.sin(x * 12.9 + z * 78.2 + w * 3.1) * 43.7) % 1;
  const r = (k) => { const s = Math.sin(seed * 91.7 + k * 47.3) * 43758.5; return s - Math.floor(s); };
  const small = Math.min(w, d);
  const wall = (y = 0) => G.mat(K.skin, wk === 'red' ? 0.42 : 0.3, 0.75, 0, FACADE[wk], seed + y * 0.013, h);
  // ---- a low one: a glazed box under a folded lid
  if (h < 13) {
    const rh = small * (0.3 + 0.2 * r(1));
    h = Math.max(4, Math.min(h, top - rh));
    wall();
    G.prism(x, z, rectOut(w, d), y0, y0 + h, { cap: false });
    lid(G, wk, x, y0 + h, z, w, d, rh, r(2) > 0.4, seed);
    return;
  }
  // a foot of folded paper round the big ones
  G.mat(FOIL[wk].map((c) => c * 0.5), 0.36, 1);
  G.prism(x, z, chamfered(w + 1.4, d + 1.4, 1.2), y0, y0 + 1.5, { s1: 0.94 });
  const style = r(3);
  if (style < 0.27) {
    // ---- PLEATED: an accordion shaft, gathered to a point like a closed parasol
    const rh = small * (0.7 + 0.5 * r(4));
    const body = Math.max(8, Math.min(h, top - rh - 2));
    const out = pleats(w, d, Math.min(1.5, small * 0.1));
    wall();
    G.prism(x, z, out, y0 + 1.5, y0 + body, { s1: 0.93, cap: false });
    G.mat(FOIL[wk], 0.28, 1);
    G.prism(x, z, out, y0 + body, y0 + body + rh, { s0: 0.99, s1: 0.03, cap: false });
    // foil down the outer creases, and a band of light where the parasol opens
    if (!far) {
      G.mat(FOIL[wk], 0.3, 1);
      for (let k = 0; k < out.length; k += 2) { const [a, b] = out[k]; G.beam([x + a, y0 + 1.5, z + b], [x + a * 0.93, y0 + body, z + b * 0.93], 0.1); }
    }
    G.mat(K.hot, 0.4, 0, 2.6);
    G.prism(x, z, out, y0 + body - 0.35, y0 + body, { s0: 0.955, s1: 0.955, cap: false });
    mast(G, wk, x, y0 + body + rh * 0.96, z, 2);
  } else if (style < 0.5) {
    // ---- TWISTED: storeys that turn one way and then the other, each side cut in two; half of it is lit paper
    const W = w * 0.86, D = d * 0.86, H = Math.min(h, top - 3) - 1.5;
    const n = Math.max(2, Math.round(H / 7.5)), step = H / n;
    const base = chamfered(W, D, small * 0.24);
    const turn = 0.2 + 0.12 * r(5);
    const ring = (k) => ringAt(x, y0 + 1.5 + k * step, z, base, 1 - 0.18 * (k / n) - (k % 2) * 0.035, (k % 2 ? turn : 0));
    let A = ring(0);
    for (let k = 0; k < n; k++) {
      const B = ring(k + 1);
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8, up = k % 2 === 0;
        const [t1, t2] = up ? [[A[i], A[j], B[j]], [A[i], B[j], B[i]]] : [[A[i], A[j], B[i]], [A[j], B[j], B[i]]];
        G.mat(PAPER[wk], 0.4, 0, 0, KIND.ICE, seed + k * 0.37 + i * 0.11);
        facet(G, x, z, y0, ...t1);
        wall(k);
        facet(G, x, z, y0, ...t2);
      }
      if (!far || k === n - 1) lights(G, wk, B, 0.075, 2.2);
      A = B;
    }
    G.mat(FOIL[wk], 0.3, 1);
    for (let i = 0; i < 8; i++) facet(G, x, z, y0, A[i], A[(i + 1) % 8], [x, y0 + 1.5 + H + 2.6, z]);
  } else if (style < 0.76) {
    // ---- CUT: a glass shaft folded corner to corner, square at the foot, square again at the head but turned
    const tip = 1.2 + small * 0.22;
    const H = Math.min(h * 1.08, top - tip);
    const A = ringAt(x, y0 + 1.5, z, rectOut(w * 0.96, d * 0.96));
    const mid = [[w / 2, 0], [0, d / 2], [-w / 2, 0], [0, -d / 2]];
    const B = ringAt(x, y0 + H, z, mid, 0.9);
    for (let i = 0; i < 4; i++) {
      const j = (i + 1) % 4;
      wall();
      facet(G, x, z, y0, A[i], A[j], B[i]);
      wall(17);
      facet(G, x, z, y0, B[i], A[j], B[j]);
      G.mat(FOIL[wk], 0.25, 1);
      G.beam(A[i], B[i], 0.16);
      G.beam(A[j], B[i], 0.16);
      facet(G, x, z, y0, B[i], B[j], [x, y0 + H + tip, z]);
    }
    lights(G, wk, B, 0.13, 3);
  } else {
    // ---- STACKED: boxes on boxes, each under a folded collar
    const n = h > 30 ? 3 : 2;
    const rh = small * 0.3;
    const H = Math.min(h * 1.1, top - rh);
    let y = y0 + 1.5, W = w * 0.96, D = d * 0.96;
    for (let k = 0; k < n; k++) {
      const hh = ((H - 1.5) * [0.5, 0.3, 0.2][k]) / (n === 2 ? 0.8 : 1);
      wall(k * 9);
      G.prism(x, z, rectOut(W, D), y, y + hh, { cap: false });
      y += hh;
      if (k < n - 1) {
        // the collar flares out over the storey below and folds in to the one above
        G.mat(PAPER[wk], 0.45, 0.2);
        G.prism(x, z, rectOut(W, D), y - 1.5, y, { s0: 1.13, s1: 1, cap: false });
        G.mat(FOIL[wk], 0.3, 1);
        G.prism(x, z, rectOut(W, D), y, y + 1.2, { s0: 1, s1: 0.74 });
        lights(G, wk, ringAt(x, y - 1.5, z, rectOut(W, D), 1.13), 0.09, 2.6);
        W *= 0.74;
        D *= 0.74;
      }
    }
    lid(G, wk, x, y, z, W, D, rh, false, seed);
  }
}

// The row houses a lens-only road hides over (world/covers.js): a terrace, each house with its own folded roof.
function terrace(L, mask, x, y0, z, w, h, d, yaw) {
  const wk = worldOf(mask), G = L.g(mask, x, z), seed = Math.abs(Math.sin(x * 12.9 + z * 78.2) * 43.7) % 1;
  const e = Math.min(3.2, h * 0.3), D = d / 2, W = w / 2;
  const at = (a, y, b) => { const [p, q] = spin([a, b], yaw); return [x + p, y0 + y, z + q]; };
  G.mat(LOOK[wk].skin, wk === 'red' ? 0.42 : 0.3, 0.75, 0, FACADE[wk], seed, h);
  G.prism(x, z, rectOut(w - 0.6, d - 0.3), y0, y0 + h - e, { a0: yaw, cap: false });
  G.mat(PAPER[wk], 0.5, 0.15, 0, KIND.PLAIN, seed);
  for (const s of [-1, 1]) facet(G, x, z, y0, at(s * W, h - e, -D), at(s * W, h - e, D), at(s * W, h - 0.2, 0));
  for (const s of [-1, 1]) {
    G.mat(s < 0 ? FOIL[wk].map((c) => c * 0.8) : PAPER[wk].map((c) => c * 1.5 + 0.02), s < 0 ? 0.42 : 0.5, s < 0 ? 0.7 : 0.1);
    facet(G, x, z, y0, at(-W, h - e, s * D), at(W, h - e, s * D), at(W, h - 0.2, 0), at(-W, h - 0.2, 0));
  }
  G.mat(LOOK[wk].hot, 0.4, 0, 1.8);
  for (const s of [-1, 1]) G.beam(at(s * W, h - e, -D), at(s * W, h - 0.2, 0), 0.07);
  for (const s of [-1, 1]) G.beam(at(s * W, h - e, D), at(s * W, h - 0.2, 0), 0.07);
}

// ------------------------------------------------------------------ districts
// One district's batch: the calls dreamcity.js makes on its own Layers, kept to a mesh for each world in it.
export class District {
  constructor(L) {
    this.L = L;
    this.next = true;
    this.parts = new Map();
  }
  g(mask) {
    let G = this.parts.get(mask);
    if (!G) this.parts.set(mask, (G = new Geo()));
    return G;
  }
  // its slab: a folded tray, foil round the rim and light under it
  box(mask, x, y, z, w, h, d) {
    const wk = worldOf(mask), G = this.g(mask), K = LOOK[wk];
    const n = 6, st = d / n; // (in strips short enough to bend)
    for (let k = 0; k < n; k++) {
      const z0 = z - d / 2 + k * st, z1 = z0 + st, X = w / 2, Y = y + h / 2, e = 2.2;
      G.mat(PAPER[wk].map((c) => c * 0.35), 0.5, 0.4, 0, KIND.PANEL, 0.3);
      G.quad([x - X, Y, z0], [x + X, Y, z0], [x + X, Y, z1], [x - X, Y, z1], [0, 1, 0]);
      const f0 = k === 0 ? e : 0, f1 = k === n - 1 ? e : 0;
      G.quad([x - X + e, Y - 2.4, z0 + f0], [x + X - e, Y - 2.4, z0 + f0], [x + X - e, Y - 2.4, z1 - f1], [x - X + e, Y - 2.4, z1 - f1], [0, -1, 0]);
      G.mat(FOIL[wk], 0.32, 1);
      for (const s of [-1, 1]) {
        G.quad([x + s * X, Y, z0], [x + s * X, Y, z1], [x + s * (X - e), Y - 2.4, z1 - f1], [x + s * (X - e), Y - 2.4, z0 + f0], norm([s, -0.9, 0]));
        const zz = s < 0 ? z0 : z1;
        if (k === (s < 0 ? 0 : n - 1)) G.quad([x - X, Y, zz], [x + X, Y, zz], [x + X - e, Y - 2.4, zz - s * e], [x - X + e, Y - 2.4, zz - s * e], norm([0, -0.9, s]));
      }
      G.mat(K.light, 0.4, 0, 2.2);
      for (const s of [-1, 1]) G.beam([x + s * (X - 0.1), Y + 0.12, z0], [x + s * (X - 0.1), Y + 0.12, z1], 0.12);
      for (const s of [-1, 1]) G.beam([x + s * (X - e), Y - 2.5, z0 + f0], [x + s * (X - e), Y - 2.5, z1 - f1], 0.2);
    }
  }
  lineXYZ() {}
  build() {
    const g = new THREE.Group();
    for (const [mask, G] of this.parts) {
      const m = new THREE.Mesh(G.buffer(), this.L.mat(mask));
      m.castShadow = m.receiveShadow = true;
      m.userData.dreamMask = mask;
      g.add(m);
    }
    return g;
  }
}

// ------------------------------------------------------------------ the sheet
// The ground: foil creased into the squares and diagonals of its folding pattern, avenues pressed into the creases.
const SHEET = ({ X0, Z0, marks }) => `
  vec2 p = vWP.xz - vec2(${X0.toFixed(1)}, ${Z0.toFixed(1)});
  vec3 n1 = texture2D(uNoise, p * 0.05).rgb;
  vec4 n2 = texture2D(uNoise, p * 0.31);
  float far = smoothstep(0.15, 0.7, fwidth(p.x) + fwidth(p.y));
  vec2 g = p / 48.0, id = floor(g), f = fract(g);
  vec2 q = (0.5 - abs(f - 0.5)) * 48.0; // metres to the avenue either way
  float st = min(q.x, q.y);
  float road = 1.0 - smoothstep(5.0, 5.2, st);
  // the crease pattern: each block a pinwheel of triangles, the diagonal leaning the other way on the next
  float lean = mod(id.x + id.y, 2.0);
  vec2 h = fract(g * 2.0); vec2 hid = floor(g * 2.0);
  float l2 = mod(hid.x + hid.y + lean, 2.0);
  float dg = l2 > 0.5 ? h.y - h.x : h.x + h.y - 1.0;
  float side = step(0.0, dg);
  float tone = h21(hid + side * 0.37 + 0.5);
  vec2 tip = (vec2(h21(hid.yx + side * 3.1), h21(hid + side * 5.7 + 9.0)) - 0.5);
  float edge = min(abs(dg) * 17.0, min(min(h.x, 1.0 - h.x), min(h.y, 1.0 - h.y)) * 24.0);
  float crease = (1.0 - smoothstep(0.05, 0.34, edge)) * (1.0 - road);
  vec3 warm = vec3(0.30, 0.022, 0.030), cool = vec3(0.016, 0.075, 0.34);
  vec3 foil = lensLight(mix(warm, cool, smoothstep(0.35, 0.65, tone))) * (0.45 + 0.8 * h21(hid + side + 2.0));
  diffuseColor.rgb = foil * (0.65 + 0.7 * n1.r);
  nRough = 0.30 + 0.22 * n2.r; nMetal = 0.85;
  nBump += (viewMatrix * vec4(tip.x, 0.0, tip.y, 0.0)).xyz * 0.42 * (1.0 - road);
  nBump += (viewMatrix * vec4(n2.b - 0.5, 0.0, n2.a - 0.5, 0.0)).xyz * 0.25 * (1.0 - far);
  diffuseColor.rgb = mix(diffuseColor.rgb, foil * 2.2 + 0.05, crease * 0.8);
  // the avenues: wet, with a kerb of light and traffic on them
  float wet = smoothstep(0.42, 0.55, n1.r);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.034, 0.032, 0.044) * (0.6 + n2.r), road);
  nRough = mix(nRough, mix(0.55, 0.24, wet), road); nMetal = mix(nMetal, 0.0, road);
  float kerb = 1.0 - smoothstep(0.05, 0.05 + fwidth(st) + 0.06, abs(st - 5.25));
  vec3 kc = q.x < q.y ? vec3(1.0, 0.07, 0.05) : vec3(0.03, 0.30, 1.0);
  nEmis += kc * kerb * 1.1 * mix(1.0, 0.45, far);
  nEmis += kc * exp(-max(st - 5.2, 0.0) * 0.45) * (1.0 - road) * 0.035;
  for (int k = 0; k < 2; k++) {
    vec2 a = k == 0 ? p : p.yx;
    float gx = a.x / 48.0, ln = (fract(gx + 0.5) - 0.5) * 48.0, dir = sign(ln);
    float on = smoothstep(0.75, 0.25, abs(abs(ln) - 2.3)) + smoothstep(2.4, 0.4, abs(abs(ln) - 2.3)) * 0.16;
    float s = a.y * 0.085 - dir * uTime * 0.9 + h21(vec2(floor(gx + 0.5), dir + 3.0)) * 9.0;
    float car = pow(max(0.0, sin(s) * sin(s * 0.37 + 1.7)), 26.0);
    float dash = step(abs(ln), 0.09) * step(fract(a.y / 6.0), 0.5) * (1.0 - far);
    diffuseColor.rgb += vec3(0.4) * dash * road;
    nEmis += (dir > 0.0 ? vec3(1.0, 0.07, 0.04) : vec3(0.75, 0.85, 1.0)) * car * on * 3.6 * road;
  }
  // the folds themselves, marked on the sheet as a folding diagram marks them: long dashes for the first lap's crease,
  // dash and dot for the last's
  float mk = 0.0, halo = 0.0;
  ${marks.map((z, k) => `{ float dz = abs(vWP.z - ${z.toFixed(1)}), c = mod(p.x, ${k ? '20.0' : '16.0'});
    float run = ${k ? 'max(step(c, 10.0), step(14.0, c) * step(c, 16.0))' : 'step(c, 11.0)'};
    mk = max(mk, run * (1.0 - smoothstep(0.75, 0.75 + fwidth(vWP.z) + 0.05, dz))); halo += exp(-dz * 0.35); }`).join('\n')}
  nEmis += vec3(1.0, 0.72, 0.95) * mk * 1.9 + vec3(0.6, 0.25, 0.8) * halo * 0.05;
  nMetal *= 1.0 - mk;`;

export function layGround(world, L, o) {
  const { X0, X1, Z0, Z1, y0 } = o;
  // (from here on the course's plain towers are paper ones too)
  const kit = L.tower;
  L.tower = (mask, x, y, z, w, h, d, yaw = 0, color = null) => (Math.min(w, d) < 2 ? kit.call(L, mask, x, y, z, w, h, d, yaw, color) : terrace(L, mask, x, y, z, w, h, d, yaw));
  const pos = [], nor = [];
  const strip = (a, b, c, d, n) => { for (const p of [a, b, c, a, c, d]) { pos.push(...p); nor.push(...n); } };
  const DZ = 8;
  for (let z = Z0; z < Z1; z += DZ) strip([X0, y0, z], [X0, y0, z + DZ], [X1, y0, z + DZ], [X1, y0, z], [0, 1, 0]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  const mat = patchNext(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: 0xffffff }), {
    per: L.per(M.ALL), key: 'dreamsheet', neutral: true, body: SHEET(o),
    pars: 'float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
  });
  const m = new THREE.Mesh(g, mat);
  m.receiveShadow = true;
  world.group.add(m);
  // the sheet has a thickness: its cut edge, folded under, with a line of light along the lip
  for (let z = Z0; z < Z1; z += 16) {
    for (const s of [-1, 1]) {
      const X = s < 0 ? X0 : X1, G = L.g(M.ALL, X, z), wk = s < 0 ? 'blue' : 'red';
      const P = (dx, y, zz) => [X + s * dx, y0 + y, zz];
      G.mat([0.34, 0.33, 0.4], 0.3, 1);
      G.quad(P(0, 0, z), P(0, 0, z + 16), P(2.2, -1.4, z + 16), P(2.2, -1.4, z), norm([s, 0.8, 0]));
      G.quad(P(2.2, -1.4, z), P(2.2, -1.4, z + 16), P(-14, -4.5, z + 16), P(-14, -4.5, z), norm([s, -1.6, 0]));
      G.mat(LOOK[wk].light, 0.4, 0, 2.4);
      G.beam(P(2.2, -1.35, z), P(2.2, -1.35, z + 16), 0.22);
    }
    // its underside: plain foil, seen when a lens turns the city's back to you
    const G = L.g(M.ALL, 0, z);
    G.mat([0.12, 0.115, 0.15], 0.42, 0.9, 0, KIND.PANEL, 0.6);
    G.quad([X0 + 14, y0 - 4.5, z], [X1 - 14, y0 - 4.5, z], [X1 - 14, y0 - 4.5, z + 16], [X0 + 14, y0 - 4.5, z + 16], [0, -1, 0]);
  }
}

// ------------------------------------------------------------------ the air
// (these take the same rolls of the dice as the CLASSIC pieces they stand in for: world/dreampaper.js)
function loose(world, L, mask, G) {
  const m = new THREE.Mesh(G.buffer(), L.mat(mask));
  m.castShadow = true;
  m.userData.dreamMask = mask;
  world.group.add(m);
  return m;
}

export function paperLanterns(world, L, spots, rng) {
  const sets = [M.R, M.B, M.R, M.B].map((mask) => ({ mask, G: new Geo() }));
  for (const [x, y, z] of spots) {
    const { mask, G } = sets[Math.floor(rng() * 4)];
    const s = 1 + rng() * 0.7, wk = worldOf(mask), K = LOOK[wk];
    // eight pleats bellying out between two foil caps, lit from inside
    const n = 12, prof = [[-1.5, 0.45], [-0.8, 1.1], [0, 1.3], [0.8, 1.1], [1.5, 0.45]];
    const at = (k, [h, r]) => { const a = (k / n) * TAU, q = r * (k % 2 ? 0.86 : 1) * s; return [x + Math.cos(a) * q, y + h * s, z + Math.sin(a) * q]; };
    for (let i = 0; i < prof.length - 1; i++) for (let k = 0; k < n; k++) {
      G.mat(wk === 'red' ? [0.9, 0.07, 0.018] : [0.012, 0.16, 0.85], 0.6, 0, (i === 1 || i === 2 ? 1.0 : 0.4) * (k % 2 ? 0.55 : 1.15), KIND.PLAIN);
      facet(G, x, z, y, at(k, prof[i]), at((k + 1) % n, prof[i]), at((k + 1) % n, prof[i + 1]), at(k, prof[i + 1]));
    }
    G.mat(FOIL[wk], 0.25, 1);
    for (const t of [-1, 1]) G.prism(x, z, Array.from({ length: 6 }, (_, k) => [Math.cos((k / 6) * TAU) * 0.55 * s, Math.sin((k / 6) * TAU) * 0.55 * s]), y + (t * 1.62 - 0.14) * s, y + (t * 1.62 + 0.14) * s);
    G.beam([x, y - 1.7 * s, z], [x, y - 3.9 * s, z], 0.05);
    G.mat(K.hot, 0.4, 0, 2.4);
    G.box(x, y - 4 * s, z, 0.2, 0.5, 0.2, 0, 0.02);
  }
  sets.forEach(({ mask, G }, k) => {
    if (!G.n) return;
    const g = loose(world, L, mask, G);
    world.animated.push((t) => { g.position.y = Math.sin(t * 0.55 + k * 1.7) * 1.3; });
  });
}

export function paperDarts(world, L, mask, cx, y, cz, rng) {
  const G = new Geo(), wk = worldOf(mask);
  const dir = rng() < 0.5 ? 1 : -1;
  const n = 6 + Math.floor(rng() * 4);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU + rng() * 0.5, r = 15 + rng() * 17, s = 1.5 + rng() * 0.9;
    e.set(0, -a + (dir > 0 ? 0 : Math.PI), dir * 0.35, 'YXZ');
    m.compose(new THREE.Vector3(Math.cos(a) * r, (rng() - 0.5) * 9, Math.sin(a) * r), q.setFromEuler(e), new THREE.Vector3(s, s, s));
    const P = (x, yy, z) => new THREE.Vector3(x, yy, z).applyMatrix4(m).toArray();
    const nose = P(0, 0, 2.4), keel = P(0, -0.8, -1.5);
    for (const t of [-1, 1]) {
      const inn = P(t * 0.12, 0.12, -1.7), fold = P(t * 1.05, 0.62, -1.7), tip = P(t * 2.0, 0.38, -1.75);
      G.mat(PAPER[wk].map((c) => c * 1.7), 0.5, 0.1, 0.12);
      G.tri(nose, inn, fold);
      G.mat(FOIL[wk], 0.3, 1);
      G.tri(nose, fold, tip);
      G.mat(PAPER[wk], 0.5, 0.1, 0.1);
      G.tri(nose, inn, keel);
      G.mat(GLOW[wk], 0.4, 0, 2.2);
      G.beam(tip, P(t * 1.95, 0.38, -2.6), 0.05);
    }
  }
  const g = loose(world, L, mask, G);
  g.position.set(cx, y, cz);
  const w = (0.2 + rng() * 0.12) * dir, ph = rng() * 9;
  world.animated.push((t) => {
    g.rotation.y = -t * w + ph;
    g.position.y = y + Math.sin(t * 0.4 + ph) * 2;
  });
}

// ------------------------------------------------------------------ the sky: paper moons and stars on threads
// The same pieces at the same places as world/dreamsky.js, in creased foil that catches the sun and the moon.
const push = (S, m, ...P) => { for (const p of P) { const v = new THREE.Vector3(...p).applyMatrix4(m); S.push(v.x, v.y, v.z); } };
function thread(S, x, y0, y1, z) {
  const l = Math.hypot(x, z), a = (z / l) * 1.1, b = (-x / l) * 1.1;
  S.push(x - a, y0, z - b, x + a, y0, z + b, x + a, y1, z + b, x - a, y0, z - b, x + a, y1, z + b, x - a, y1, z - b);
}
export const paperSky = {
  crescent(R, _, S, at, yaw, top) {
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(at);
    const ir = R * 0.84, ix = R * 0.4, iy = R * 0.1, dd = Math.hypot(ix, iy), base = Math.atan2(iy, ix);
    const ao = Math.acos((dd * dd + R * R - ir * ir) / (2 * dd * R)), ai = Math.acos((dd * dd + ir * ir - R * R) / (2 * dd * ir));
    const N = 26;
    const P = (k) => {
      const u = k / N, a = base + ao + u * (TAU - 2 * ao), b = base + Math.PI - ai + u * 2 * ai;
      const z = k % 2 ? R * 0.07 : 0; // folded like a fan
      return [[Math.cos(a) * R, Math.sin(a) * R, z], [ix + Math.cos(b) * ir, iy + Math.sin(b) * ir, z]];
    };
    for (let k = 0; k < N; k++) {
      const [a, b] = P(k), [c, d] = P(k + 1);
      push(S, m, a, c, d, a, d, b);
    }
    thread(S, at.x, at.y + R * 0.99, top, at.z);
  },
  star(r, _, S, at, yaw, turn, top) {
    const m = new THREE.Matrix4().makeRotationY(yaw).setPosition(at);
    const P = (k) => { const a = (k / 8) * TAU + turn, rr = k % 2 ? r * 0.3 : r; return [Math.cos(a) * rr, Math.sin(a) * rr, 0]; };
    let hi = 0;
    for (let k = 0; k < 8; k++) {
      push(S, m, [0, 0, r * 0.26], P(k), P(k + 1));
      hi = Math.max(hi, P(k)[1]);
    }
    thread(S, at.x, at.y + hi - 1, top, at.z);
  },
  build(world, sets) {
    const sky = new THREE.Group();
    for (const [k, S] of Object.entries(sets)) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(S.fills, 3));
      g.computeVertexNormals();
      const c = k === 'r' ? '1.0, 0.13, 0.06' : k === 'b' ? '0.10, 0.42, 1.0' : '0.9, 0.8, 1.0';
      const mat = new THREE.ShaderMaterial({
        uniforms: { ...NEXT }, side: THREE.DoubleSide, transparent: true, depthWrite: false, fog: false,
        vertexShader: 'varying vec3 vN, vD; void main(){ vN = mat3(modelMatrix) * normal; vec4 w = modelMatrix * vec4(position, 1.0); vD = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }',
        fragmentShader: `varying vec3 vN, vD; uniform vec4 uLensB; ${SKY_GLSL}
          void main(){
            vec3 V = normalize(vD), n = normalize(vN); if (dot(n, V) > 0.0) n = -n;
            vec3 tone = vec3(${c});
            ${k === 'w' ? 'tone = mix(tone, uLensB.rgb, uLensB.w);' : ''}
            // foil: what it's turned to is what it shows
            vec3 R = reflect(V, n); R.y = abs(R.y);
            float s = max(dot(n, uSunDir), 0.0) * uSunW, m = max(dot(n, uMoonDir), 0.0) * uMoonW;
            vec3 c = tone * (0.16 + 0.75 * s + 0.75 * m) + (skyBase(R) + skyGlow(R)) * tone * 0.9;
            c = mix(c, haze(V), 0.12);
            gl_FragColor = vec4(c, ${k === 'r' ? 'smoothstep(0.02, 0.6, uSunW)' : k === 'b' ? 'smoothstep(0.02, 0.6, uMoonW)' : '1.0'});
          }`,
      });
      mat.userData.noFold = true;
      const o = new THREE.Mesh(g, mat);
      o.renderOrder = -2;
      o.frustumCulled = false;
      sky.add(o);
    }
    world.group.add(sky);
    world.dreamSky = sky;
    world.animated.push((t) => {
      sky.rotation.y = Math.sin(t * 0.07) * 0.03;
      sky.rotation.z = Math.sin(t * 0.11) * 0.012;
    });
  },
};

// ------------------------------------------------------------------ under the sheet: a floor of cloud
const CLOUD = `
  varying vec3 vWP; uniform float uHaze;
  ${SKY_GLSL}
  float fb(vec2 p){ return texture2D(uNoise, p).r * 0.55 + texture2D(uNoise, p * 2.7 + 0.31).r * 0.29 + texture2D(uNoise, p * 7.3 + 0.17).r * 0.16; }
  void main(){
    vec3 v = vWP - cameraPosition; float dist = length(v); vec3 V = v / dist;
    vec2 p = vWP.xz * 0.00055 + uTime * 0.0011;
    vec2 L = normalize(mix(uMoonDir.xz, uSunDir.xz, step(uMoonW, uSunW) * 0.999 + 0.0005));
    float a = fb(p), b = fb(p + L * 0.012);
    float lit = clamp((a - b) * 6.0 + 0.45, 0.0, 1.6);
    float k = skySide(V);
    vec3 warm = mix(vec3(0.09, 0.008, 0.035), vec3(0.95, 0.20, 0.09), lit * smoothstep(0.35, 0.65, a));
    vec3 cool = mix(vec3(0.006, 0.018, 0.075), vec3(0.09, 0.32, 0.85), lit * smoothstep(0.35, 0.65, a));
    vec3 c = mix(warm, cool, k) * 0.62;
    // (straight down there's no one direction for the distance to take its colour from)
    float down = smoothstep(0.12, 0.6, -V.y);
    vec3 deep = (vec3(0.30, 0.030, 0.045) * uSunW + vec3(0.012, 0.075, 0.30) * uMoonW) / max(uSunW + uMoonW, 0.5);
    c = mix(c, mix(warm * uSunW, cool * uMoonW, uSunW > 0.5 && uMoonW > 0.5 ? 0.5 : uMoonW) * 0.62, down);
    gl_FragColor = vec4(mix(c, mix(haze(V), deep, down), 1.0 - exp(-dist * 0.00035)), 1.0);
  }`;

// ------------------------------------------------------------------ shadows and culling on a sheet that bends
const _v = new THREE.Vector3(), _d = new THREE.Vector3(), _s = new THREE.Vector3();
let depth = null;
// The shadow map is taken of the open, flat city (that's the space everything is lit in), so its casters mustn't fold.
function castFlat(root) {
  depth ||= Object.assign(new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }), { userData: { noFold: true, shared: true } });
  root.traverse((o) => { if (o.isMesh && o.castShadow && !o.customDepthMaterial) o.customDepthMaterial = depth; });
}

function follow(env, camera) {
  const world = env.world, fold = world.fold;
  const flat = camera.userData.flat || camera.position;
  const a = fold ? fold.angle(flat.z) : 0;
  camera.getWorldDirection(_d);
  const cs = Math.cos(a), sn = Math.sin(a);
  _d.set(_d.x, 0, _d.z * cs + _d.y * sn).normalize().multiplyScalar(58);
  const tex = 190 / 2048;
  const T = env.key.target.position.copy(flat).add(_d);
  T.set(Math.round(T.x / tex) * tex, Math.round(T.y / 4) * 4, Math.round(T.z / tex) * tex);
  env.key.position.copy(T).addScaledVector(env.keyDir, 260);
  env.key.target.updateMatrixWorld();
  env.key.updateMatrixWorld();
  if (world.dreamSky) world.dreamSky.position.set(camera.position.x, world.floorY, camera.position.z);
  // each batch is where the fold has carried it: a sphere round it there says whether it's in the picture. The ones near
  // the car are always drawn, since they may throw a shadow into it.
  for (const o of world.layers.meshes) {
    const S = (o.userData.flatS ||= o.geometry.boundingSphere.clone());
    if (!o.userData.foldCull) {
      o.userData.foldCull = true;
      o.boundingSphere = S.clone();
    }
    const near = _s.copy(S.center).sub(T).length() - S.radius < 135;
    o.castShadow = o.castShadow && near;
    o.frustumCulled = !near;
    o.boundingSphere.radius = S.radius * 1.08;
    _v.copy(S.center);
    fold ? fold.warp(_v, o.boundingSphere.center) : o.boundingSphere.center.copy(_v);
  }
  for (const o of (env.dreamLoose ||= world.group.children.flatMap((g) => (g.userData.dreamMask ? [g] : g.children.filter((c) => c.userData.dreamMask))))) {
    const S = (o.userData.flatS ||= o.geometry.boundingSphere.clone());
    if (!o.userData.foldCull) {
      o.userData.foldCull = true;
      o.boundingSphere = S.clone();
    }
    // (spheres are taken through the object's own matrix by the renderer, so this one is given in its terms)
    o.updateWorldMatrix(true, false);
    _v.copy(S.center).applyMatrix4(o.matrixWorld);
    const near = _s.copy(_v).sub(T).length() - S.radius < 125;
    o.castShadow = near && world.layers.level.get(o.userData.dreamMask) > 0;
    o.frustumCulled = !near;
    fold?.warp(_v, _v);
    o.boundingSphere.center.copy(o.worldToLocal(_v));
    o.boundingSphere.radius = S.radius * 1.08;
  }
}

// ------------------------------------------------------------------ the road: tarmac laid over creased foil
const ROAD = `
  {
    // the foil shows where the paint and the kerbs don't: triangles, each turned its own way to the sky
    vec2 q = vec2(x, s) / 2.8, c = floor(q), f = fract(q);
    float lean = mod(c.x + c.y, 2.0);
    float dg = lean > 0.5 ? f.y - f.x : f.x + f.y - 1.0;
    float sd = step(0.0, dg);
    float t1 = h11(dot(c, vec2(1.37, 7.91)) + sd * 3.3), t2 = h11(dot(c, vec2(5.13, 2.71)) + sd * 1.9 + 4.0);
    float near = 1.0 - smoothstep(0.25, 1.1, max(fwidth(q.x), fwidth(q.y)));
    float body = smoothstep(hw - 1.62, hw - 1.75, ax) * (1.0 - paint * wear);
    vec3 V = normalize(cameraPosition - vWP);
    float face = abs(dot(normalize(vWN), V));
    float ph = fract(face * 1.6 + mix(0.5, t1, near) * 0.8 + s * 0.0036);
    vec3 hue = ph < 0.34 ? mix(vec3(0.62, 0.03, 0.05), vec3(0.42, 0.04, 0.42), ph / 0.34) : ph < 0.67 ? mix(vec3(0.42, 0.04, 0.42), vec3(0.03, 0.16, 0.72), (ph - 0.34) / 0.33) : mix(vec3(0.03, 0.16, 0.72), vec3(0.62, 0.03, 0.05), (ph - 0.67) / 0.33);
    hue = lensLight(hue);
    float leaf = mix(0.42, 0.18 + 0.75 * t2 * t2, near);
    diffuseColor.rgb = mix(diffuseColor.rgb, hue * leaf + 0.012, body);
    nMetal = mix(nMetal, 0.82, body);
    nRough = mix(nRough, 0.30 + 0.20 * t1 + 0.12 * n3.r, body);
    nBump += (viewMatrix * vec4(t1 - 0.5, 0.0, t2 - 0.5, 0.0)).xyz * 0.30 * body * near;
    float e = min(min(f.x, 1.0 - f.x), min(min(f.y, 1.0 - f.y), abs(dg) * 0.707));
    float cr = (1.0 - smoothstep(0.004, 0.022, e)) * near * body;
    diffuseColor.rgb += hue * cr * 0.5;
    nEmis += hue * body * (0.035 + 0.10 * cr);
    wetness = 0.0;
  }`;

export default {
  skyline: false,
  air: false,
  road: { all: ROAD },
  env(env, world) {
    env.floor.material.dispose();
    env.floor.material = new THREE.ShaderMaterial({ uniforms: { ...NEXT }, fragmentShader: CLOUD, vertexShader: 'varying vec3 vWP; void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }' });
    env.floor.position.y = world.floorY - 75;
    env.haze = NEXT.uHaze.value = 0.00055;
  },
  envUpdate(env, dt, t, camera) {
    if (!env.world.layers.meshes) return;
    if (dt || !env.flatCast) castFlat((env.flatCast = env.group.parent || env.world.group));
    follow(env, camera);
  },
};
