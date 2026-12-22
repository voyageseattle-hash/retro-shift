// PAGE TURNER in NEXT GEN (what each entry does: next/courses.js; the bedroom and the toy materials: kit.js, room.js).
// The book itself: a block of thick cream leaves on a cloth-bound cover, the road die-cut through the top ones. The printed
// pages, the leaf that turns and the pop-ups are popup-book.js and popup-card.js (hung in by game/popup.js).

import * as THREE from '../../../vendor/three.js';
import { TOYBOX } from './room.js';
import { toys, T, PAINT } from './kit.js';
import { M } from '../../world/shift.js';
import { BOOK, pageY } from '../../world/tracks-popup.js';

const { W, D } = BOOK;
export const CUT = 5; // how far outside the road the paper is cut (as the printing is, game/popup.js)
export const DROP = 0.8; // the paper lies this far under the road
const PAPER = [0.66, 0.57, 0.43];
const LEAVES = 9;

function book(world) {
  const K = toys(world);
  const floor = world.floorY;
  // the leaves under the open pages, each a little further out than the one over it: a stair of thick paper edges
  const y = (bx, q) => Math.max(floor + 1.9, pageY(bx) - DROP - q * 1.05 - (q ? 0.1 : 0));
  const N = 24;
  for (const s of [-1, 1]) for (let q = 0; q < LEAVES; q++) {
    const fan = q * 0.85, X = W + fan, Z = D / 2 + fan * 0.45;
    const shade = 0.72 + 0.28 * ((q * 0.618) % 1);
    for (const e of [-1, 1]) for (let k = 0; k < N; k++) {
      // the cut edge along the head and the foot, then the step out to the next leaf
      const a = (s * X * k) / N, b = (s * X * (k + 1)) / N;
      const G = K.g(M.ALL, -a, e * Z);
      G.mat(PAPER.map((c) => c * shade), 0.8, 0, 0, T.CARD, 0.05, 0.7);
      G.quad([-a, y(a, q), e * Z], [-b, y(b, q), e * Z], [-b, y(b, q + 1), e * Z], [-a, y(a, q + 1), e * Z], [0, 0, e]);
      G.quad([-a, y(a, q + 1), e * Z], [-b, y(b, q + 1), e * Z], [-b, y(b, q + 1), e * (Z + 0.45)], [-a, y(a, q + 1), e * (Z + 0.45)], [0, 1, 0]);
    }
    for (let k = 0; k < 12; k++) {
      const z0 = -Z + (2 * Z * k) / 12, z1 = -Z + (2 * Z * (k + 1)) / 12;
      const G = K.g(M.ALL, -s * X, z0);
      G.mat(PAPER.map((c) => c * shade), 0.8, 0, 0, T.CARD, 0.05, 0.7);
      G.quad([-s * X, y(X, q), z0], [-s * X, y(X, q), z1], [-s * X, y(X, q + 1), z1], [-s * X, y(X, q + 1), z0], [-s, 0, 0]);
      G.quad([-s * X, y(X, q + 1), z0], [-s * X, y(X, q + 1), z1], [-s * (X + 0.85), y(X, q + 1), z1], [-s * (X + 0.85), y(X, q + 1), z0], [0, 1, 0]);
    }
  }
  // the cover: cloth over board, brass at the corners, the spine's ribs, a ribbon to keep the place
  const cw = W + 18, cd = D / 2 + 14;
  for (let k = 0; k < 6; k++) {
    const x0 = -cw + (2 * cw * k) / 6, G = K.g(M.ALL, x0 + cw / 6, 0);
    G.mat([0.20, 0.022, 0.05], 0.9, 0, 0, T.FELT);
    G.box(x0 + cw / 6, floor + 0.9, 0, cw / 3 + 0.05, 1.8, cd * 2, 0, 0.3);
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const G = K.g(M.ALL, sx * cw, sz * cd), P = (a, b, h) => [sx * (cw + 0.3 - a), floor + h, sz * (cd + 0.3 - b)];
    G.mat(PAINT.brass, 0.22, 1, 0, T.METAL);
    G.tri(P(0, 0, 2.0), P(34, 0, 2.0), P(0, 34, 2.0), [0, 1, 0], [[0, 0], [34, 0], [0, 34]]);
    G.quad(P(0, 0, 0), P(34, 0, 0), P(34, 0, 2), P(0, 0, 2), [0, 0, sz]);
    G.quad(P(0, 0, 0), P(0, 34, 0), P(0, 34, 2), P(0, 0, 2), [sx, 0, 0]);
    G.sphere(sx * (cw - 9), floor + 2, sz * (cd - 9), 1.6, 12);
  }
  for (const e of [-1, 1]) {
    const G = K.g(M.ALL, 0, e * cd);
    G.mat(PAINT.brass, 0.3, 1, 0, T.METAL);
    G.tube([[-26, floor + 2, e * (cd - 4)], [0, floor + 3.4, e * (cd - 4)], [26, floor + 2, e * (cd - 4)]], 0.8);
    // head and tail bands, striped silk, down in the gutter
    for (let k = -8; k < 8; k++) {
      G.mat(k % 2 ? PAINT.cream : PAINT.wine, 0.7, 0, 0, T.FELT);
      G.box(k * 1.1 + 0.55, pageY(0) - DROP - 1.4, e * (D / 2 + 0.6), 1.05, 2.4, 1.6, 0, 0.3);
    }
  }
  dieCut(world, K);
}

// Is (x, z) inside the cut of any road but `path`?
function inOther(world, path, x, z) {
  for (const q of world.paths) {
    if (q === path) continue;
    const r2 = (q.halfW + CUT - 0.5) ** 2;
    for (let j = 0; j < q.N; j += 2) if ((q.px[j] - x) ** 2 + (q.pz[j] - z) ** 2 < r2) return true;
  }
  return false;
}

// Both sides of the road: the cut edge of the page, and the next leaves down stepping in under the road.
function dieCut(world, K) {
  const y = (x) => pageY(-x) - DROP;
  const v = new THREE.Vector3();
  for (const path of world.paths) for (const s of [-1, 1]) {
    let prev = null;
    const end = path.closed ? path.N : path.N - 1;
    for (let i = 0; i <= end; i += 2) {
      const k = path.closed ? i % path.N : Math.min(i, path.N - 1);
      const at = (lat) => { path.point(k, s * lat, 0, v); return [v.x, v.z]; };
      const a = at(path.halfW + CUT + 0.35);
      const ok = Math.abs(a[0]) < W - 2 && Math.abs(a[1]) < D / 2 - 2 && !inOther(world, path, a[0], a[1]);
      const here = ok ? [a, at(path.halfW + CUT - 1.3), at(path.halfW + CUT - 2.9), at(path.halfW * 0.4)] : null;
      if (prev && here) {
        const G = K.g(M.ALL, a[0], a[1]);
        const dx = path.px[k] - a[0], dz = path.pz[k] - a[1], l = Math.hypot(dx, dz) || 1, n = [dx / l, 0, dz / l];
        for (let q = 0; q < 3; q++) {
          const h0 = q * 0.62 - 0.1, h1 = (q + 1) * 0.62;
          const P = (F, h, j) => [F[j][0], y(F[0][0]) - h, F[j][1]];
          G.mat(PAPER.map((c) => c * (1 - q * 0.17)), 0.8, 0, 0, T.CARD, 0.02, 0.6);
          G.quad(P(prev, h0, q), P(here, h0, q), P(here, h1, q), P(prev, h1, q), n);
          G.mat(PAPER.map((c) => c * (0.62 - q * 0.2)), 0.85, 0, 0, T.CARD, 0.2 + q * 0.12, 0.6);
          G.quad(P(prev, h1, q), P(here, h1, q), P(here, h1, q + 1), P(prev, h1, q + 1), [0, 1, 0]);
        }
      }
      prev = here;
    }
  }
}

// The road is printed board as well: ink-blue stock, a halftone that swells toward the kerbs, a gold foil line down the
// middle in stitches, and a coat of varnish the lights lie along.
const ROAD = `
  {
    float w = hw - 1.62;
    float fibre = 0.86 + 0.28 * n3.g;
    vec3 stock = vec3(0.038, 0.034, 0.066) * (0.75 + 0.6 * n1.r);
    // the screen
    vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * vec2(x, s) / 0.40;
    float fw = max(fwidth(q.x), fwidth(q.y));
    float tone = 0.05 + 0.50 * smoothstep(w * 0.45, w, ax) + 0.10 * sin(s * 0.0449 * 2.0);
    float rr = sqrt(clamp(tone, 0.0, 0.9)) * 0.56;
    float dot1 = mix(1.0 - smoothstep(rr - fw, rr + fw, length(fract(q) - 0.5)), tone, smoothstep(0.35, 0.9, fw));
    vec3 ink = lensLight(side > 0.5 ? vec3(0.030, 0.105, 0.42) : vec3(0.40, 0.030, 0.045));
    diffuseColor.rgb = mix(stock, ink, dot1 * 0.62) * fibre;
    nRough = mix(0.62, 0.30, smoothstep(0.42, 0.6, n2.r)); nMetal = 0.0;
    wetness = 0.30 * smoothstep(0.42, 0.6, n2.r);
    nBump = (viewMatrix * vec4((n3.b - 0.5) * 0.12, 0.0, (n3.a - 0.5) * 0.12, 0.0)).xyz;
    // the sheets the road is glued up from: a butt joint every 28 m, scored down the quarters
    float joint = every(s / 28.0, 0.004);
    diffuseColor.rgb *= 1.0 - 0.6 * joint;
    // foil: stitches down the quarters, a line inside each kerb
    float stitch = max(stripe(ax - hw * 0.5, 0.085) * every(s / 7.0, 0.55), stripe(ax - (hw - 1.66), 0.06));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.46, 0.14), stitch);
    nRough = mix(nRough, 0.26, stitch); nMetal = mix(nMetal, 0.9, stitch);
    nEmis += vec3(0.9, 0.52, 0.16) * stitch * 0.10;
    // kerbs in card, red and blue blocks on cream
    float kerb = smoothstep(hw - 1.32, hw - 1.28, ax), blk = every(s / 7.0, 0.5);
    vec3 kc = lensLight(side > 0.5 ? vec3(0.02, 0.12, 0.62) : vec3(0.66, 0.025, 0.03));
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.60, 0.53, 0.41), kc, blk) * fibre, kerb);
    nRough = mix(nRough, 0.7, kerb);
    nEmis *= 1.0 - 0.6 * smoothstep(1.5, 1.3, ax);
  }`;

// A road that only one world prints: one ink on its own board, crease lines for joints, gold tabs at the edges. Lit through
// the paper from beneath, so it still reads as that world's own; the light along its edge is the road's (next/road.js).
const ONE = (dark, ink, glow) => `
  {
    float led = stripe(ax - (hw - 0.4), 0.16), under = exp(-max(hw - 0.4 - ax, 0.0) * 0.9);
    vec2 q = mat2(0.8, -0.6, 0.6, 0.8) * vec2(x, s) / 0.5;
    float fw = max(fwidth(q.x), fwidth(q.y));
    // chevrons folded into the board, one ply up and one ply down
    float zig = s / 9.0 - ax * 0.09, ply = every(zig, 0.5), crease = max(every(zig, 0.018), every(zig + 0.5, 0.018));
    float tone = mix(0.16, 0.46, ply), rr = sqrt(tone) * 0.56;
    float d = mix(1.0 - smoothstep(rr - fw, rr + fw, length(fract(q) - 0.5)), tone, smoothstep(0.35, 0.9, fw));
    diffuseColor.rgb = mix(vec3(${dark}), vec3(${ink}), d) * (0.86 + 0.28 * n3.g) * (1.0 - 0.6 * crease);
    nRough = mix(0.36, 0.6, ply); nMetal = 0.0; wetness = 0.30 * (1.0 - ply);
    nEmis = vec3(${glow}) * (led * 3.4 + under * 0.14 + d * 0.05 + crease * (0.55 + 0.35 * sin(s * 0.09 - uTime * 3.0)));
    float foil = max(stripe(ax - (hw - 1.1), 0.07), stripe(ax - hw * 0.5, 0.07) * every(s / 7.0, 0.5));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.46, 0.14), foil);
    nRough = mix(nRough, 0.26, foil); nMetal = foil * 0.9;
  }`;

export default {
  ...TOYBOX('floor'),
  decor: book,
  road: {
    all: ROAD,
    red: ONE('0.11, 0.008, 0.014', '0.50, 0.035, 0.045', '1.0, 0.09, 0.03'),
    blue: ONE('0.006, 0.022, 0.10', '0.025, 0.15, 0.58', '0.05, 0.42, 1.0'),
  },
};
