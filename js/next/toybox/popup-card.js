// PAGE TURNER's cut-outs in NEXT GEN: every pop-up is built up from sheets of printed board, glued one in front of the other,
// with real thickness, folds that catch the light, foil and lit windows. The outlines are CLASSIC's (world/popupshapes.js),
// so what stands where, and how big, is the same; the pictures on them are drawn here in board.
//
// Local space: x across, y up, z the way the road runs, so a driver coming up the road sees the -z face.

import * as THREE from '../../../vendor/three.js';
import { T, PAINT, ToyGeo } from './kit.js';
import { worldOf } from '../layers.js';
import { hash, mix3, dark } from '../parts.js';

const TAU = Math.PI * 2;
// board stock by world: deep, main, second, pale, and the light behind the holes
const STOCK = {
  red: { deep: [0.17, 0.008, 0.016], main: [0.60, 0.022, 0.024], two: [0.82, 0.10, 0.045], pale: [0.86, 0.50, 0.34], hot: [1, 0.36, 0.08], lamp: [1, 0.50, 0.16] },
  blue: { deep: [0.008, 0.022, 0.15], main: [0.014, 0.085, 0.56], two: [0.04, 0.30, 0.78], pale: [0.42, 0.66, 0.88], hot: [0.20, 0.72, 1], lamp: [0.42, 0.80, 1] },
  all: { deep: [0.16, 0.10, 0.07], main: [0.52, 0.44, 0.33], two: [0.68, 0.60, 0.46], pale: [0.80, 0.74, 0.62], hot: [1, 0.66, 0.22], lamp: [1, 0.76, 0.4] },
};
STOCK.both = STOCK.all;

class Card {
  constructor(G, shape, mask, { seed = 0, faces = [-1, 1], t = 0.4 } = {}) {
    this.G = G;
    this.S = shape;
    this.C = STOCK[worldOf(mask)];
    this.seed = seed;
    this.faces = faces;
    this.t = t;
    this.pitch = Math.max(0.22, Math.min(0.9, 0.16 + shape.h * 0.016)); // the halftone screen: finer on small pieces
  }
  r(k) { return hash(this.seed * 37.1 + k, k * 1.7); }
  // materials
  board(c, ink = 0.3, e = 0) { return [c, 0.8, 0, e, T.CARD, ink, this.pitch]; }
  foil(c = PAINT.brass) { return [c, 0.24, 1, 0, T.METAL, this.seed]; }
  lamp(k = 1.3, c = this.C.lamp) { return [c, 0.4, 0, k, T.LAMP]; }

  // a sheet cut to an outline, `p` metres proud of the main board on each face
  sheet(out, p, d, mat) {
    for (const s of p === 0 ? [0] : this.faces) {
      this.G.mat(...mat);
      this.G.cutout([0, 0, s * (this.t / 2 + p)], out, d, 0, [dark(PAINT.white, 0.8), 0.85, 0, 0, T.CARD, 0.04, 1]);
    }
  }
  // a flat patch printed or let into the board: [x, y] four corners
  patch(a, b, c, d, p, mat) {
    this.G.mat(...mat);
    for (const s of this.faces) {
      const z = s * (this.t / 2 + p);
      this.G.quad([a[0], a[1], z], [b[0], b[1], z], [c[0], c[1], z], [d[0], d[1], z], [0, 0, s], [a, b, c, d]);
    }
  }
  rect(x0, y0, x1, y1, p, mat) { this.patch([x0, y0], [x1, y0], [x1, y1], [x0, y1], p, mat); }
  // a strip of board standing proud: a ledge, a mullion, a stripe
  slab(x0, y0, x1, y1, p, mat) {
    this.G.mat(...mat);
    for (const s of this.faces) {
      const z0 = s * this.t * 0.5, z1 = s * (this.t / 2 + p);
      this.G.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, s]);
      this.G.quad([x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1], [0, 1, 0]);
      this.G.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
      this.G.quad([x0, y0, z0], [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [-1, 0, 0]);
      this.G.quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0]);
    }
  }
  // a drawn line, as a thin strip lying on the board
  ink(x0, y0, x1, y1, w, p, mat) {
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, nx = (-(y1 - y0) / l) * w * 0.5, ny = ((x1 - x0) / l) * w * 0.5;
    this.patch([x0 + nx, y0 + ny], [x1 + nx, y1 + ny], [x1 - nx, y1 - ny], [x0 - nx, y0 - ny], p, mat);
  }
  // CLASSIC's inner lines, printed
  lines(w, mat, p = 0.03, from = 0, to = this.S.segs.length) {
    const q = this.S.segs;
    for (let k = from; k < to; k += 4) this.ink(q[k], q[k + 1], q[k + 2], q[k + 3], w, p, mat);
  }
  disc(cx, cy, r, p, d, mat, n = 18) {
    this.sheet(Array.from({ length: n }, (_, k) => [cx + Math.cos((k / n) * TAU) * r, cy + Math.sin((k / n) * TAU) * r]), p, d, mat);
  }
  // a cloud of round puffs in three depths of board
  puffs(list, mats) {
    list.forEach(([x, y, r], k) => this.disc(x, y, r, 0.15 + (k % 3) * 0.3, 0.2, mats[k % mats.length], 14));
  }
  scaled(kx, ky, dx = 0) { return this.S.pts.map(([x, y]) => [x * kx + dx, y * ky]); }
  // a band lying along the outline between two points of it, `h` deep: snow, foam, battlements
  band(pts, h, p, mat) {
    for (let k = 0; k + 1 < pts.length; k++) {
      const [a, b] = [pts[k], pts[k + 1]];
      this.patch(a, b, [b[0], Math.max(0, b[1] - h)], [a[0], Math.max(0, a[1] - h * (0.7 + 0.5 * (k % 2)))], p, mat);
    }
  }
  // folded relief: the outline creased toward a ridge standing out of the board, every fold catching its own light
  folds(ridge, out, mats, p = 0.05) {
    const P = this.S.pts;
    for (const s of this.faces) for (let k = 0; k + 1 < P.length; k++) {
      const a = P[k], b = P[k + 1], z = s * (this.t / 2 + p), m = (a[0] + b[0]) / 2;
      let c = ridge[0], best = 1e9;
      for (const q of ridge) if (Math.abs(q[0] - m) < best) (best = Math.abs(q[0] - m)), (c = q);
      this.G.mat(...mats[k % mats.length]);
      this.G.tri([a[0], a[1], z], [b[0], b[1], z], [c[0], c[1], s * (this.t / 2 + out)], null, [a, b, c]);
    }
    // and between the ridge's own points, down to the paper
    for (const s of this.faces) for (let k = 0; k + 1 < ridge.length; k++) {
      const a = ridge[k], b = ridge[k + 1], z = s * (this.t / 2 + out);
      this.G.mat(...mats[(k + 1) % mats.length]);
      this.G.tri([a[0], a[1], z], [b[0], b[1], z], [(a[0] + b[0]) / 2, 0, s * (this.t / 2 + p)], null, [a, b, [(a[0] + b[0]) / 2, 0]]);
    }
  }
  // what holds a pop-up up: a glue tab folded forward on the page, and two struts behind a tall one
  mount(strut) {
    const { w, h } = this.S, G = this.G;
    if (w > 3) {
      const a = w * 0.36, d = Math.min(2.4, 0.5 + w * 0.06), q = d * 0.6;
      G.mat(...this.board(this.C.pale, 0.08));
      for (const s of this.faces) G.quad([-a, 0.06, 0], [a, 0.06, 0], [a - q, 0.05, s * d], [-a + q, 0.05, s * d], [0, 1, 0]);
    }
    if (strut && h > 12 && w > 6) for (const s of [-1, 1]) {
      const x = s * w * 0.24, y = h * 0.42, z = h * 0.3, e = Math.min(1.6, w * 0.05);
      G.mat(...this.board(PAINT.cream, 0.12));
      G.quad([x - e, y, 0], [x + e, y, 0], [x + e, 0.05, z], [x - e, 0.05, z]);
      G.quad([x - e, 0.07, z], [x + e, 0.07, z], [x + e * 0.7, 0.07, z + 1.4], [x - e * 0.7, 0.07, z + 1.4], [0, 1, 0]);
    }
  }
}

// ------------------------------------------------------------------ the pictures, by the shape's own kind
const DRAW = {
  building(K, w, h, style, top) {
    const { C } = K, a = w / 2, small = h < 12;
    const main = K.r(1) < 0.55 ? C.main : K.r(1) < 0.8 ? C.two : mix3(C.main, C.deep, 0.5);
    K.sheet(K.S.pts, 0, K.t, K.board(main, 0.42));
    const rows = Math.max(2, Math.round(top / 5)), cols = Math.max(2, Math.round(w / 5));
    const x0 = -a * 0.84, cw = (w * 0.84) / cols, rh = (top * 0.86) / rows, y0 = top * 0.1;
    // the front: a second sheet, its windows cut out and lit from behind
    for (let r = 0; r < rows; r++) {
      const y = y0 + r * rh;
      K.slab(x0 - w * 0.03, y - rh * 0.09, -x0 + w * 0.03, y + rh * 0.05, small ? 0.12 : 0.32, K.board(C.pale, 0.12));
      const floorOn = K.r(r * 7 + 3);
      for (let c = 0; c < cols; c++) {
        const x = x0 + c * cw, on = K.r(r * 31 + c * 5) * 0.6 + floorOn * 0.4 > 0.46;
        K.rect(x + cw * 0.17, y + rh * 0.2, x + cw * 0.83, y + rh * 0.84, 0.03, on ? K.lamp(0.75 + 0.5 * K.r(r + c * 9)) : [C.deep, 0.12, 0.3, 0, T.PLASTIC]);
        if (rows * cols < 60) K.slab(x + cw * 0.46, y + rh * 0.2, x + cw * 0.54, y + rh * 0.84, 0.08, K.board(main, 0.2));
      }
    }
    for (const s of [-1, 1]) K.slab(s * a * 0.93 - w * 0.03, 0, s * a * 0.93 + w * 0.03, top * 0.985, small ? 0.16 : 0.42, K.board(C.two, 0.2));
    K.slab(-a, top - rh * 0.16, a, top, small ? 0.2 : 0.55, K.foil());
    if (style === 0) {
      K.slab(-a * 0.2, h, a * 0.2, h + 2, 0.3, K.board(C.pale, 0.1));
      K.G.mat(...K.foil(PAINT.chrome));
      K.G.beam([0, h + 2, 0], [0, h + 2 + h * 0.18, 0], small ? 0.06 : 0.18);
      K.disc(0, h + 2 + h * 0.18, small ? 0.16 : 0.5, 0.01, 0.1, K.lamp(1.8, C.hot), 8);
    } else if (style === 1) {
      K.slab(-a * 0.65, h * 0.835, a * 0.65, h * 0.85, 0.4, K.foil());
      K.slab(-a * 0.3, h * 0.985, a * 0.3, h, 0.4, K.foil());
      for (let k = -1; k <= 1; k++) K.rect(k * a * 0.34 - a * 0.08, h * 0.65, k * a * 0.34 + a * 0.08, h * 0.79, 0.03, K.lamp(1));
      K.rect(-a * 0.12, h * 0.88, a * 0.12, h * 0.96, 0.03, K.lamp(1.2));
    } else {
      K.sheet([[-a * 1.06, h * 0.785], [0, h * 1.01], [a * 1.06, h * 0.785]], small ? 0.12 : 0.4, 0.2, K.board(C.deep, 0.35));
      K.disc(0, h * 0.86, Math.min(a * 0.22, h * 0.045), small ? 0.25 : 0.55, 0.1, K.lamp(1.2), 14);
    }
  },
  clockTower(K, h) {
    const { C } = K, a = h * 0.11;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.4));
    K.sheet([[-a * 1.35, h * 0.815], [0, h * 1.01], [a * 1.35, h * 0.815]], 0.35, 0.3, K.board(C.deep, 0.3));
    K.slab(-a * 1.3, h * 0.775, a * 1.3, h * 0.82, 0.8, K.foil());
    for (const s of [-1, 1]) K.slab(s * a * 0.86 - a * 0.1, 0, s * a * 0.86 + a * 0.1, h * 0.775, 0.4, K.board(C.two, 0.2));
    for (let r = 1; r < 6; r++) {
      const y = (r / 6) * h * 0.55;
      K.slab(-a, y - h * 0.006, a, y + h * 0.006, 0.55, K.board(C.pale, 0.1));
      for (const s of [-1, 0, 1]) K.rect(s * a * 0.45 - a * 0.13, y - h * 0.07, s * a * 0.45 + a * 0.13, y - h * 0.02, 0.03, K.r(r * 3 + s) > 0.35 ? K.lamp(1) : [C.deep, 0.1, 0.3, 0, T.PLASTIC]);
    }
    const y = h * 0.66;
    K.disc(0, y, a * 0.8, 0.2, 0.3, K.foil(), 24);
    K.disc(0, y, a * 0.68, 0.38, 0.1, K.lamp(0.9, PAINT.white), 24);
    for (let k = 0; k < 12; k++) K.ink(Math.sin((k / 12) * TAU) * a * 0.5, y + Math.cos((k / 12) * TAU) * a * 0.5, Math.sin((k / 12) * TAU) * a * 0.62, y + Math.cos((k / 12) * TAU) * a * 0.62, a * 0.05, 0.46, K.board(C.deep, 0));
    K.ink(0, y, 0, y + a * 0.5, a * 0.07, 0.48, K.board(C.deep, 0));
    K.ink(0, y, a * 0.35, y + a * 0.06, a * 0.09, 0.49, K.board(C.deep, 0));
  },
  bus(K, w, h) {
    const { C } = K, a = w / 2;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.2, 0.18));
    K.rect(-a * 0.84, h * 0.5, a * 0.84, h * 0.86, 0.06, [C.deep, 0.08, 0.3, 0, T.PLASTIC]);
    for (const s of [-1, 1]) K.rect(s * a * 0.43 - a * 0.36, h * 0.54, s * a * 0.43 + a * 0.36, h * 0.82, 0.09, K.lamp(0.8));
    K.slab(-a, h * 0.36, a, h * 0.43, 0.14, K.foil());
    K.slab(-a * 0.9, h * 0.9, a * 0.9, h * 0.97, 0.18, K.lamp(1.8, C.hot));
    for (const s of [-1, 1]) {
      K.disc(s * a * 0.7, h * 0.24, 0.3, 0.1, 0.14, K.lamp(2.0, C.hot), 12);
      K.disc(s * a * 0.55, 0.45, 0.46, 0.05, 0.3, [PAINT.black, 0.8, 0, 0, T.RUBBER], 14);
    }
  },
  arch(K, kind, w, h, gapW, gapH) {
    const { C } = K, a = w / 2, g = gapW / 2;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.45));
    // a thick moulding round the way through, foil on its inner edge
    const hole = [[g, 0], [g, gapH * 0.7], [g * 0.6, gapH * 0.95], [0, gapH], [-g * 0.6, gapH * 0.95], [-g, gapH * 0.7], [-g, 0]];
    for (const [k0, k1, p, m] of [[1.0, 1.24, 0.55, K.board(C.two, 0.25)], [1.0, 1.06, 0.75, K.foil()]]) for (let k = 0; k < 6; k++) {
      const [p0, p1] = [hole[k], hole[k + 1]], up = (q, s) => [q[0] * s, q[1] * (1 + (s - 1) * 0.8)];
      K.patch(up(p0, k0), up(p1, k0), up(p1, k1), up(p0, k1), p, m);
    }
    if (kind === 'castle') {
      const t = a * 0.3;
      // courses of stone, each block its own shade
      for (let r = 0; r < 9; r++) for (let c = 0; c < 14; c++) {
        const x = -a + ((c + (r % 2) * 0.5) / 14) * w, y = (r / 9) * h * 0.7, tower = Math.abs(x + w / 28) > a - t;
        if (x + w / 14 > a || K.r(r * 17 + c) < 0.45 || (Math.abs(x + w / 28) < g * 1.4 && y < gapH * 1.25)) continue;
        K.slab(x + 0.12, y + 0.12, x + w / 14 - 0.12, y + h * 0.078 - 0.12, tower ? 0.7 : 0.22, K.board(mix3(C.main, C.two, K.r(r * 5 + c * 3)), 0.3));
      }
      for (const s of [-1, 1]) {
        const x = s * (a - t / 2);
        K.sheet([[x - t * 0.62, h * 1.0], [x, h * 1.3], [x + t * 0.62, h * 1.0]], 0.3, 0.3, K.board(C.deep, 0.3));
        K.slab(x - t * 0.56, h * 0.955, x + t * 0.56, h * 1.0, 0.9, K.foil());
        K.rect(x - t * 0.09, h * 0.45, x + t * 0.09, h * 0.62, 0.74, K.lamp(1.4));
        K.G.mat(...K.foil());
        K.G.beam([x, h * 1.28, 0], [x, h * 1.3 + 7, 0], 0.14);
        K.sheet([[x, h * 1.3 + 7], [x + 5, h * 1.3 + 5.4], [x, h * 1.3 + 3.8]], 0.02, 0.1, K.board(C.pale, 0.2));
      }
      for (let k = -2; k <= 2; k++) K.slab((k / 3) * g - 0.22, gapH * 0.72, (k / 3) * g + 0.22, gapH * (1 - 0.06 * k * k), 0.2, K.foil(PAINT.steel));
    } else if (kind === 'wave') {
      K.band(K.S.pts.slice(0, 9), h * 0.10, 0.5, K.board(PAINT.white, 0.1, 0.1));
      for (let k = 0; k < 3; k++) K.band(K.S.pts.slice(1, 7).map(([x, y]) => [x * (0.88 - k * 0.1), y * (0.86 - k * 0.13)]), h * 0.045, 0.3 + k * 0.1, K.board([C.pale, C.two, C.pale][k], 0.15));
    } else {
      K.band(K.S.pts.slice(0, 11), h * 0.12, 0.5, K.board(C.deep, 0.3));
      for (const s of [-1, 1]) {
        const x = s * a * 0.68;
        K.patch([x - 1.6, h * 0.08], [x + 1.2, h * 0.08], [x + 0.5, h * 0.7], [x - 0.6, h * 0.72], 0.2, K.lamp(1.5, C.hot));
      }
    }
  },
  wave(K, w, h) {
    const { C } = K, P = K.S.pts;
    K.sheet(P, 0, K.t, K.board(C.main, 0.4));
    K.band(P.slice(1, -1), h * 0.13, 0.12, K.board(PAINT.white, 0.06, 0.12));
    K.sheet(K.scaled(0.985, 0.72, w * 0.004), h * 0.05 + 0.15, 0.14, K.board(C.two, 0.28));
    K.band(K.scaled(0.985, 0.72, w * 0.004).slice(1, -1), h * 0.05, h * 0.05 + 0.26, K.board(C.pale, 0.05));
    K.sheet(K.scaled(0.96, 0.42, -w * 0.01), h * 0.10 + 0.25, 0.14, K.board(mix3(C.main, C.deep, 0.35), 0.3));
    K.band(K.scaled(0.96, 0.42, -w * 0.01).slice(1, -1), h * 0.04, h * 0.10 + 0.37, K.foil(PAINT.chrome));
  },
  ship(K, w, h) {
    const { C, G } = K, a = w / 2, d = h * 0.26;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.45));
    K.slab(-a * 0.9, d * 0.86, a * 0.88, d * 0.98, 0.35, K.foil());
    K.patch([-a * 0.80, d * 0.1], [a * 0.76, d * 0.1], [a * 0.82, d * 0.36], [-a * 0.87, d * 0.36], 0.2, K.board(C.two, 0.2));
    for (let k = 0; k < 7; k++) {
      K.disc(-a * 0.6 + k * a * 0.21, d * 0.6, d * 0.12, 0.2, 0.16, K.foil(), 12);
      K.disc(-a * 0.6 + k * a * 0.21, d * 0.6, d * 0.08, 0.3, 0.06, K.lamp(1.2), 10);
    }
    [-0.45, 0.05, 0.5].forEach((m, k) => {
      const x = a * m, top = h * (k === 1 ? 1 : 0.84);
      G.mat(PAINT.wood, 0.4, 0, 0, T.WOOD, K.seed);
      G.beam([x, d * 0.9, 0], [x, top, 0], w * 0.007 + 0.05);
      [[0.12, 0.5, 0.26], [0.56, 0.88, 0.19]].forEach(([f0, f1, sw], q) => {
        const y0 = d + (top - d) * f0, y1 = d + (top - d) * f1, X = a * sw;
        // canvas, bellied: three panels folded out from the mast
        for (const s of K.faces) for (let j = 0; j < 4; j++) {
          const u = [j / 4, (j + 1) / 4], z = u.map((v) => s * (0.3 + Math.sin(v * Math.PI) * X * 0.32));
          const px = (v, up) => x + (v * 2 - 1) * X * (up ? 0.8 : 1);
          G.mat(...K.board(j % 2 ? PAINT.white : C.pale, 0.12, 0.05));
          G.quad([px(u[0], 0), y0, z[0]], [px(u[1], 0), y0, z[1]], [px(u[1], 1), y1, z[1]], [px(u[0], 1), y1, z[0]]);
        }
        G.mat(PAINT.wood, 0.4, 0, 0, T.WOOD, 0.4);
        G.beam([x - X * 0.9, y1, 0], [x + X * 0.9, y1, 0], w * 0.004 + 0.04);
        void q;
      });
      K.sheet([[x, top], [x + a * 0.13, top - h * 0.03], [x, top - h * 0.06]], 0.02, 0.08, K.board(C.two, 0.1));
    });
    G.mat(...K.foil(PAINT.cream));
    G.beam([-a, d * 1.25, 0], [a * 0.05, h, 0], w * 0.0016 + 0.02);
    G.beam([a * 0.05, h, 0], [a, d * 1.35, 0], w * 0.0016 + 0.02);
    K.band([[-a * 1.05, d * 0.10], [-a * 0.6, d * 0.24], [-a * 0.2, d * 0.12], [a * 0.2, d * 0.26], [a * 0.6, d * 0.12], [a * 0.9, d * 0.24]], d * 0.3, 0.6, K.board(PAINT.white, 0.08));
  },
  lighthouse(K, h) {
    const { C } = K, a = h * 0.1;
    K.sheet(K.S.pts, 0, K.t, K.board(PAINT.white, 0.12));
    for (let r = 0; r < 5; r += 2) {
      const y0 = (r / 5) * h * 0.78, y1 = ((r + 1) / 5) * h * 0.78, x = (y) => a * (1 - 0.4 * (y / (h * 0.78)));
      K.patch([-x(y0), y0], [x(y0), y0], [x(y1), y1], [-x(y1), y1], 0.14, K.board(C.main, 0.3));
    }
    K.slab(-a * 0.92, h * 0.775, a * 0.92, h * 0.82, 0.8, K.foil());
    K.rect(-a * 0.42, h * 0.825, a * 0.42, h * 0.915, 0.1, K.lamp(2.1, C.lamp));
    K.sheet([[-a * 0.66, h * 0.915], [0, h * 1.01], [a * 0.66, h * 0.915]], 0.3, 0.3, K.board(C.main, 0.2));
    // the beams: vellum, lit
    for (const s of [-1, 1]) K.sheet([[s * a * 0.5, h * 0.875], [s * h * 0.42, h * 0.95], [s * h * 0.42, h * 0.8]], 0.02, 0.06, K.board(C.pale, 0.35, 0.32));
  },
  fin(K, h) {
    const { C } = K;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.3, 0.3));
    K.sheet(K.S.pts.map(([x, y]) => [x * 0.72, y * 0.78]), 0.12, 0.1, K.board(C.two, 0.15, 0.25));
    K.band([[-h * 0.85, h * 0.12], [-h * 0.55, h * 0.3], [-h * 0.2, h * 0.15], [h * 0.15, h * 0.3], [h * 0.6, h * 0.12]], h * 0.3, 0.32, K.board(PAINT.white, 0.08, 0.15));
  },
  whaleTail(K, h) {
    const { C } = K;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.45));
    K.sheet(K.S.pts.map(([x, y]) => [x * 0.78, y * 0.9 + h * 0.05]).filter((p, k) => k > 0 && k < 10), 0.3, 0.2, K.board(C.two, 0.3));
    K.puffs([[-h * 0.28, h * 0.05, h * 0.1], [h * 0.28, h * 0.05, h * 0.1], [-h * 0.12, h * 0.08, h * 0.11], [h * 0.13, h * 0.07, h * 0.1], [0, h * 0.03, h * 0.12]], [K.board(PAINT.white, 0.08), K.board(C.pale, 0.15), K.board(C.two, 0.15)]);
  },
  crag(K, w, h) {
    const { C } = K;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.35));
    K.folds([[-w * 0.24, h * 0.42], [w * 0.04, h * 0.6], [w * 0.27, h * 0.36]], w * 0.13, [K.board(C.main, 0.35), K.board(C.two, 0.25), K.board(C.pale, 0.2), K.board(C.two, 0.4)]);
  },
  cone(K, w, h) {
    const { C, G } = K, a = w / 2;
    K.sheet(K.S.pts, 0, K.t, K.board(C.deep, 0.2));
    K.folds([[-a * 0.42, h * 0.3], [-a * 0.14, h * 0.62], [a * 0.12, h * 0.58], [a * 0.44, h * 0.28]], w * 0.05, [K.board(C.main, 0.5), K.board(C.deep, 0.2), K.board(mix3(C.main, C.two, 0.4), 0.4), K.board(C.main, 0.3)]);
    // lava: torn strips, white-hot in the middle, lying down the folds
    for (const [x, l] of [[-0.12, 0.5], [0.02, 0.7], [0.13, 0.42]]) {
      let px = a * x, py = h * 0.93;
      for (let k = 0; k < 6; k++) {
        const nx = px + a * (x * 0.5 + 0.05 * Math.sin(k * 2.3 + x * 9)), ny = py - (h * l) / 5, wd = w * (0.028 - k * 0.0022), p = w * 0.05 * Math.min(1, (h * 0.95 - py) / (h * 0.3)) + 0.4;
        K.ink(px, py, nx, ny, wd * 1.7, p, K.board(C.two, 0.1, 0.5));
        K.ink(px, py, nx, ny, wd * 0.8, p + 0.15, K.lamp(1.9, C.hot));
        px = nx;
        py = ny;
      }
    }
    K.band(K.S.pts.slice(2, 7), h * 0.07, 0.5, K.lamp(1.8, C.hot));
    const m = [K.board(PAINT.white, 0.35), K.board(C.pale, 0.35), K.board(C.two, 0.3, 0.12)];
    K.puffs([[0, h * 1.1, h * 0.09], [h * 0.1, h * 1.2, h * 0.08], [-h * 0.07, h * 1.24, h * 0.085], [h * 0.02, h * 1.34, h * 0.09], [-h * 0.13, h * 1.37, h * 0.055], [h * 0.13, h * 1.36, h * 0.06]], m);
    void G;
  },
  flame(K) {
    const { C } = K;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.12, 0.45));
    K.sheet(K.scaled(0.985, 0.76, 0.35), 0.22, 0.14, K.board(C.two, 0.1, 0.75));
    K.sheet(K.scaled(0.96, 0.5, -0.3), 0.48, 0.14, K.lamp(1.9, C.hot));
    K.sheet(K.scaled(0.93, 0.26, 0.2), 0.74, 0.14, K.lamp(1.7, [1, 0.72, 0.3]));
  },
  steam(K, w, h) {
    const { C } = K;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.2, 0.42));
    K.sheet(K.scaled(0.985, 0.8, 0.3), 0.22, 0.14, K.board(C.two, 0.15, 0.4));
    K.sheet(K.scaled(0.96, 0.56, -0.3), 0.48, 0.14, K.board(C.pale, 0.12, 0.45));
    // a curl of foil on each puff
    K.lines(0.22, K.lamp(1.3, C.hot), 0.6);
    void w; void h;
  },
  palm(K, h) {
    const { C } = K, a = h * 0.035, cx = a * 1.9, cy = h * 0.86, r = h * 0.32;
    K.sheet(K.S.pts, 0, K.t, K.board(mix3(PAINT.wood, C.main, 0.5), 0.5));
    for (let k = 0; k < 9; k++) {
      const an = (k / 8) * Math.PI, ux = Math.cos(an), uy = Math.sin(an);
      const mid = [cx + ux * r * 0.55, cy + uy * r * 0.7 + r * 0.08], tip = [cx + ux * r * 1.08, cy + uy * r * 0.42 - r * 0.28];
      const nx = -uy * r * 0.13, ny = ux * r * 0.13 + r * 0.05;
      const out = [[cx, cy], [mid[0] - nx, mid[1] - ny], tip, [mid[0] + nx, mid[1] + ny]];
      K.sheet(out, 0.05 + (k % 3) * 0.16, 0.1, K.board([C.main, C.two, mix3(C.main, C.two, 0.5)][k % 3], 0.3));
      K.ink(cx, cy, mid[0], mid[1], r * 0.02, 0.12 + (k % 3) * 0.16, K.board(C.pale, 0));
    }
    for (const s of [-0.8, 0.8]) K.disc(cx + s * a, cy - a * 0.6, a * 0.9, 0.5, 0.2, K.board(C.deep, 0.1), 10);
  },
  lamp(K, h) {
    const { C } = K, a = h * 0.035;
    K.sheet(K.S.pts, 0, K.t, K.board(C.deep, 0.1));
    K.patch([-h * 0.115, h * 0.85], [h * 0.115, h * 0.85], [h * 0.085, h * 0.95], [-h * 0.085, h * 0.95], 0.04, K.lamp(2.1));
    K.slab(-a * 3, 0, a * 3, 0.45, 0.2, K.foil());
    K.slab(-h * 0.15, h * 0.825, h * 0.15, h * 0.845, 0.14, K.foil());
  },
  tree(K, h) {
    const { C } = K, r = h * 0.3, cy = h - r;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.45));
    K.disc(-r * 0.18, cy - r * 0.08, r * 0.72, 0.12, 0.1, K.board(C.two, 0.3), 12);
    K.disc(r * 0.2, cy + r * 0.25, r * 0.42, 0.26, 0.1, K.board(C.pale, 0.3), 10);
  },
  house(K, w, h) {
    const { C } = K, a = w / 2;
    K.sheet(K.S.pts, 0, K.t, K.board(C.pale, 0.2));
    K.sheet([[-a * 1.22, h * 0.57], [0, h * 1.02], [a * 1.22, h * 0.57]], 0.14, 0.12, K.board(C.main, 0.4));
    K.rect(-a * 0.2, 0, a * 0.2, h * 0.36, 0.04, K.board(C.deep, 0.1));
    for (const s of [-1, 1]) K.rect(s * a * 0.57 - a * 0.18, h * 0.24, s * a * 0.57 + a * 0.18, h * 0.48, 0.04, K.lamp(1.4));
  },
  stopSign(K, h) {
    const { C } = K, r = h * 0.2, cy = h - r;
    K.sheet(K.S.pts, 0, K.t, K.board(PAINT.white, 0.05));
    K.disc(0, cy, r * 0.86, 0.05, 0.05, K.board(C.main, 0.08, 0.3), 8);
    K.rect(-r * 0.52, cy - r * 0.13, r * 0.52, cy + r * 0.13, 0.12, K.board(PAINT.white, 0));
  },
  buoy(K, h) {
    const { C } = K, a = h * 0.22;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.2));
    K.patch([-a * 1.18, h * 0.12], [a * 1.18, h * 0.12], [a * 1.07, h * 0.26], [-a * 1.07, h * 0.26], 0.06, K.board(PAINT.white, 0.05));
    K.rect(-a * 0.32, h * 0.52, a * 0.32, h * 0.62, 0.06, K.board(PAINT.white, 0.05));
    K.disc(0, h * 0.9, a * 0.26, 0.05, 0.08, K.lamp(2, C.hot), 10);
  },
  sailboat(K, h) {
    const { C } = K, a = h * 0.5;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.3));
    K.sheet([[a * 0.0, h * 0.94], [a * 0.68, h * 0.31], [0, h * 0.31]], 0.08, 0.08, K.board(PAINT.white, 0.15));
    K.sheet([[-a * 0.16, h * 0.9], [-a * 0.16, h * 0.28], [-a * 0.75, h * 0.28]], 0.02, 0.08, K.board(C.pale, 0.3));
    K.rect(-a * 0.92, h * 0.15, a * 0.92, h * 0.195, 0.06, K.foil());
  },
  reeds(K) {
    const { C } = K;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.4));
    K.sheet(K.scaled(-0.9, 0.74), 0.16, 0.08, K.board(C.two, 0.25));
  },
  fish(K, h) {
    const { C } = K;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.35));
    K.patch([-h * 0.12, h * 0.55], [h * 0.05, h * 0.42], [h * 0.12, h * 0.72], [0, h * 0.86], 0.05, K.board(C.pale, 0.35));
    K.disc(h * 0.07, h * 0.86, h * 0.045, 0.08, 0.05, K.board(PAINT.white, 0), 8);
    K.disc(h * 0.075, h * 0.862, h * 0.02, 0.14, 0.03, K.board(PAINT.black, 0), 6);
    K.band([[-h * 0.45, h * 0.05], [-h * 0.2, h * 0.14], [h * 0.05, h * 0.05], [h * 0.35, h * 0.13]], h * 0.14, 0.2, K.board(PAINT.white, 0.05));
  },
  fern(K, h) {
    const { C } = K;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.35));
    K.sheet(K.scaled(0.62, 0.86), 0.1, 0.08, K.board(C.two, 0.2));
    K.ink(0, h * 0.06, 0, h * 0.9, h * 0.02, 0.18, K.board(C.pale, 0));
  },
  vent(K, h) {
    const { C } = K, a = h * 0.5;
    K.sheet(K.S.pts, 0, K.t, K.board(C.deep, 0.2));
    K.folds([[-a * 0.3, h * 0.25], [a * 0.3, h * 0.24]], h * 0.14, [K.board(C.main, 0.4), K.board(C.two, 0.3), K.board(C.main, 0.2)]);
    K.patch([-a * 0.2, h * 0.5], [a * 0.2, h * 0.5], [a * 0.18, h * 0.6], [-a * 0.16, h * 0.6], 0.12, K.lamp(1.9, C.hot));
    K.puffs([[0, h * 0.8, h * 0.13], [h * 0.12, h * 0.96, h * 0.1], [-h * 0.06, h * 1.04, h * 0.08]], [K.board(PAINT.white, 0.2), K.board(C.pale, 0.25)]);
  },
  dino(K, h) {
    const { C } = K;
    K.sheet(K.S.pts, 0, K.t, K.board(C.main, 0.4));
    K.patch([-h * 0.5, h * 0.24], [h * 0.3, h * 0.24], [h * 0.34, h * 0.4], [-h * 0.45, h * 0.38], 0.05, K.board(C.pale, 0.3));
    for (let k = 0; k < 6; k++) {
      const x = -h * 0.56 + k * h * 0.15, y = h * (0.53 + 0.06 * Math.sin(k * 0.6));
      K.sheet([[x, y], [x + h * 0.06, y + h * 0.13], [x + h * 0.12, y + h * 0.01]], 0.02, 0.08, K.board(C.two, 0.15));
    }
    K.disc(h * 0.62, h * 0.94, h * 0.03, 0.06, 0.05, K.lamp(1.6), 8);
  },
};

// Draws a shape as card into G, about the origin. o: seed, tab, strut, small (one face of detail: it's only seen from the road).
export function drawCard(G, shape, mask, o = {}) {
  const t = o.t ?? (o.small ? 0.24 : Math.max(0.4, Math.min(0.9, shape.h * 0.012)));
  const K = new Card(G, shape, mask, { seed: o.seed ?? 0, faces: o.small ? [-1] : [-1, 1], t });
  const draw = DRAW[shape.kind];
  if (draw) draw(K, ...shape.arg);
  else K.sheet(shape.pts, 0, t, K.board(K.C.main, 0.35));
  if (o.tab) K.mount(o.strut);
}

// Copies a drawn piece into another batch, standing at (x, y, z) and turned by yaw.
export function stamp(dst, src, x, y, z, yaw) {
  const c = Math.cos(yaw), s = Math.sin(yaw), S = 17, n = src.n * S;
  while ((dst.n + src.n + 1) * S > dst.a.length) {
    const b = new Float32Array(dst.a.length * 2);
    b.set(dst.a);
    dst.a = b;
  }
  const A = dst.a, B = src.a;
  let o = dst.n * S;
  for (let i = 0; i < n; i += S, o += S) {
    A[o] = x + B[i] * c + B[i + 2] * s;
    A[o + 1] = y + B[i + 1];
    A[o + 2] = z - B[i] * s + B[i + 2] * c;
    A[o + 3] = B[i + 3] * c + B[i + 5] * s;
    A[o + 4] = B[i + 4];
    A[o + 5] = -B[i + 3] * s + B[i + 5] * c;
    for (let q = 6; q < S; q++) A[o + q] = B[i + q];
  }
  dst.n += src.n;
}

// The little pieces along the road, all of one world's on one page in one mesh (world/popupprint.js Tuft's calls).
export class CardTuft {
  constructor(kit) {
    this.kit = kit;
    this.G = new ToyGeo();
    this.n = 0;
    this.list = [];
  }
  add(shape, x, y, z, yaw) { this.list.push([shape, x, y, z, yaw]); }
  build(layers, mask) {
    const g = new THREE.Group();
    if (!this.list.length) return g;
    for (const [shape, x, y, z, yaw] of this.list) {
      const one = new ToyGeo();
      drawCard(one, shape, mask, { small: true, seed: hash(x, z) });
      stamp(this.G, one, x, y, z, yaw);
    }
    const o = new THREE.Mesh(this.G.buffer(), this.kit.mat(mask));
    o.castShadow = o.receiveShadow = true;
    o.userData.mask = mask;
    layers.meshes.push(o);
    g.add(o);
    this.G = this.list = null;
    return g;
  }
}
