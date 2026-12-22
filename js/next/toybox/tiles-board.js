// SLIDE FIFTEEN's board in NEXT GEN: the rig of world/slidefifteen.js (which owns where everything is and when it moves),
// drawn solid. The same pieces come and go on the same clock as in CLASSIC: only what they're made of differs.

import * as THREE from '../../../vendor/three.js';
import { TILE, SIZE, FRAME, DX, DZ, cellX, cellZ, mouthCell } from '../../world/slidepuzzle.js';
import { M, RED, BLUE, BOTH } from '../../world/shift.js';
import { REFL } from '../../world/fx.js';
import { patchNext, NEXT } from '../shade.js';
import { roadMaterial } from '../road.js';
import { arr } from '../geo.js';
import { toys, T, PAINT, WORLD } from './kit.js';
import { bed } from './tiles-bed.js';

const { HW } = FRAME;
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
export const DEPTH = -8; // the tray's floor (as CLASSIC's: slideart.js)
const OUT = [[0, 1], [1, 0], [0, -1], [-1, 0]];
const RUN = [[1, 0], [0, -1], [-1, 0], [0, 1]];
const SOLID = () => ({ uFrom: { value: 1 }, uTo: { value: 1 }, uLv: { value: 1 } });
const FONT = '"Arial Black", "Arial Rounded MT Bold", "Helvetica Neue", Impact, sans-serif';
const EN = [0.62, 0.56, 0.44]; // the tiles' ivory

// ------------------------------------------------------------------ the picture on the board
// One texture of the solved board, as masks: r the big numbers, g the studio's mark across all fifteen, b the small numbers
// and the numbers' shadow line. The enamel itself is worked out in the shader, so it stays sharp under the wheels.
let BOARD = null;
function boardMask() {
  if (BOARD) return BOARD;
  const S = 2048, C = S / 4;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.fillStyle = '#000';
  g.fillRect(0, 0, S, S);
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  g.globalCompositeOperation = 'lighter';
  for (let cell = 0; cell < 15; cell++) {
    const x = (cell % 4) * C + C / 2, y = (cell >> 2) * C + C / 2, n = String(cell + 1);
    g.font = `900 ${n.length > 1 ? 250 : 330}px ${FONT}`;
    g.fillStyle = '#f00';
    g.fillText(n, x, y + 14);
    g.fillStyle = g.strokeStyle = '#00f';
    g.lineWidth = 16;
    g.strokeText(n, x, y + 14);
    g.fillText(n, x, y + 14);
    g.font = `900 58px ${FONT}`;
    for (let q = 0; q < 4; q++) {
      g.save();
      g.translate(x, y);
      g.rotate((q * Math.PI) / 2);
      g.fillText(n, -C / 2 + 84, -C / 2 + 86);
      g.restore();
    }
  }
  BOARD = new THREE.CanvasTexture(cv);
  BOARD.anisotropy = 8;
  BOARD.userData.shared = true;
  const img = new Image();
  img.onload = () => {
    const t = document.createElement('canvas');
    t.width = S;
    t.height = Math.round(S * 0.795);
    const c = t.getContext('2d');
    c.drawImage(img, 0, 0, t.width, t.height);
    c.globalCompositeOperation = 'source-in';
    c.fillStyle = '#0f0';
    c.fillRect(0, 0, t.width, t.height);
    g.filter = 'blur(2.5px)'; // (its finest lines would break into crumbs at this size: only the bold ones are let in)
    g.drawImage(t, 0, (S - t.height) / 2);
    g.filter = 'none';
    BOARD.needsUpdate = true;
  };
  img.src = 'assets/splash/ff-lines.webp';
  return BOARD;
}

// The tiles' faces: ivory and honey enamel in rays from the middle of the board (they line up when it's solved), gilt let in.
function faceMaterial(uSolved) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.12, metalness: 0 });
  return patchNext(m, {
    per: SOLID(), key: 'tilesface', neutral: true, uniforms: { ...REFL, uBoard: { value: boardMask() }, uSolved },
    vertPars: 'attribute vec2 aB; varying vec2 vB; uniform mat4 uReflM; varying vec4 vRf;', vert: 'vB = aB; vRf = uReflM * vec4(vWP, 1.0);',
    pars: `varying vec2 vB; varying vec4 vRf; uniform sampler2D uBoard, uRefl; uniform float uSolved, uReflK;
      float gilt(float m){ float w = clamp(fwidth(m) * 0.75, 0.03, 0.5); return smoothstep(0.5 - w, 0.5 + w, m); }`,
    body: `
      vec4 bm = texture2D(uBoard, vec2(vB.x, 1.0 - vB.y));
      vec2 c = vB - 0.5; vec2 q = fract(vB * 4.0) - 0.5;
      float r = length(c), an = atan(c.x, -c.y) / 6.2832 * 32.0, fa = abs(fract(an) - 0.5) - 0.25, wa = fwidth(vB.x) * 32.0 / 6.2832 / max(r, 0.02) + 1e-4;
      float ray = smoothstep(-wa, wa, fa);
      float disc = smoothstep(0.1202, 0.1198, r);
      vec4 nz = texture2D(uNoise, vB * 9.0), nf = texture2D(uNoise, vB * 61.0);
      vec3 ivory = vec3(0.66, 0.60, 0.48), honey = vec3(0.70, 0.36, 0.07);
      vec3 en = mix(mix(ivory, honey, ray), vec3(0.74, 0.44, 0.10), disc);
      en *= 0.88 + 0.22 * nz.r;
      // a darker band inside the chrome, with a thin gilt wire
      float e = max(abs(q.x), abs(q.y));
      float band = smoothstep(0.4395, 0.4405, e), wire = smoothstep(0.0022, 0.0012, abs(e - 0.440)) + smoothstep(0.0009, 0.0004, abs(r - 0.12) - 0.0012);
      en = mix(en, vec3(0.045, 0.022, 0.016), band);
      float num = gilt(bm.r), ink = gilt(bm.b), mark = gilt(bm.g * 1.15) * (1.0 - band);
      en = mix(en, vec3(0.05, 0.018, 0.012), ink);
      float gold = clamp(max(max(num, mark), wire), 0.0, 1.0);
      diffuseColor.rgb = mix(en, vec3(0.95, 0.56, 0.14) * (0.8 + 0.4 * nz.g), gold);
      nMetal = gold * 0.5;
      nRough = mix(0.09 + 0.10 * nz.r, 0.24 + 0.20 * nf.r, gold);
      // the inlay's edge catches the light
      nBump += (viewMatrix * vec4(dFdx(bm.r) + dFdx(bm.g), 0.0, dFdy(bm.r) + dFdy(bm.g), 0.0)).xyz * 0.5;
      nEmis += vec3(1.0, 0.46, 0.10) * gold * (0.055 + uSolved);`,
    light: `
      if (uReflK > 0.0) {
        vec2 uv = vRf.xy / vRf.w + (nz.ba - 0.5) * 0.008;
        float fres = 0.05 + 0.95 * pow(1.0 - max(dot(normalize(cameraPosition - vWP), normalize(vWN)), 0.0), 4.6);
        vec3 rc = vec3(0.0);
        for (int i = 0; i < 4; i++) rc += min(texture2D(uRefl, uv + vec2(0.0, (float(i) - 1.0) * 0.007)).rgb, vec3(2.0)) * 0.25;
        outgoingLight += rc * fres * uReflK * (1.0 - smoothstep(60.0, 190.0, distance(vWP, cameraPosition)));
      }`,
    envK: '(uReflK > 0.0 ? 0.45 : 1.0)',
  });
}

// ------------------------------------------------------------------ painted stickers: toy blocks' faces, the lid's label
let SHEET = null;
function sheetTexture() {
  if (SHEET) return SHEET;
  const S = 2048, C = S / 8;
  const cv = document.createElement('canvas');
  cv.width = cv.height = S;
  const g = cv.getContext('2d');
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.lineJoin = 'round';
  const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); };
  const INK = ['#d9940f', '#2e7a56', '#5b3a8c', '#c4622a'];
  const face = (i, text, k, shape) => {
    const x = (i % 8) * C, y = (i >> 3) * C, ink = INK[k % 4];
    g.fillStyle = ink;
    g.fillRect(x, y, C, C);
    g.fillStyle = '#efe3c6';
    rr(x + 22, y + 22, C - 44, C - 44, 22);
    g.fill();
    g.strokeStyle = ink;
    g.lineWidth = 5;
    rr(x + 36, y + 36, C - 72, C - 72, 14);
    g.stroke();
    g.fillStyle = ink;
    if (shape) {
      g.beginPath();
      for (let q = 0; q < 10; q++) {
        const a = -Math.PI / 2 + (q / 10) * TAU, r = q % 2 ? 32 : 72;
        g[q ? 'lineTo' : 'moveTo'](x + C / 2 + Math.cos(a) * r, y + C / 2 + 6 + Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
    } else {
      g.font = `900 ${text.length > 1 ? 112 : 146}px ${FONT}`;
      g.fillText(text, x + C / 2, y + C / 2 + 8);
    }
  };
  for (let k = 1; k <= 16; k++) face(k - 1, String(k), k);
  'ABCXYZ'.split('').forEach((ch, i) => face(16 + i, ch, i));
  face(22, '', 0, true);
  face(23, '', 3, true);
  // the lid's label
  const ly = 3 * C;
  g.fillStyle = '#efe3c6';
  g.fillRect(0, ly, S, 2 * C);
  g.fillStyle = '#3b1420';
  rr(24, ly + 24, S - 48, 2 * C - 48, 56);
  g.fill();
  g.strokeStyle = '#d9940f';
  g.lineWidth = 12;
  rr(46, ly + 46, S - 92, 2 * C - 92, 44);
  g.stroke();
  g.font = `900 250px ${FONT}`;
  g.fillStyle = '#efe3c6';
  g.fillText('SLIDE', 520, ly + C + 10);
  g.fillStyle = '#f2ae2c';
  g.fillText('FIFTEEN', 1420, ly + C + 10, 1060);
  SHEET = new THREE.CanvasTexture(cv);
  SHEET.colorSpace = THREE.SRGBColorSpace;
  SHEET.anisotropy = 8;
  SHEET.userData.shared = true;
  return SHEET;
}
const rect = (col, row, w = 1, h = 1) => [col / 8, 1 - (row + h) / 8, (col + w) / 8, 1 - row / 8];
export const STICK = { num: (k) => rect((k - 1) % 8, (k - 1) >> 3), glyph: (i) => rect(i % 8, 2), star: rect(6, 2), label: rect(0, 3, 8, 2) };
function stickerMaterial() {
  const m = new THREE.MeshStandardMaterial({ map: sheetTexture(), roughness: 0.35, metalness: 0, side: THREE.DoubleSide });
  return patchNext(m, {
    per: SOLID(), key: 'tilesprint', neutral: true,
    body: 'float wr = texture2D(uNoise, vWP.xz * 0.09 + vWP.y * 0.07).r; diffuseColor.rgb *= diffuseColor.rgb * 0.35 + 0.55; diffuseColor.rgb *= 0.82 + 0.3 * wr; nRough = 0.30 + 0.35 * wr;',
  });
}
// Printed quads gathered into one mesh.
export class Prints {
  constructor() { this.p = []; this.n = []; this.uv = []; }
  // a, b along the bottom (left to right as it's read), c, d back along the top
  quad(a, b, c, d, [u0, v0, u1, v1]) {
    const n = b.clone().sub(a).cross(d.clone().sub(a)).normalize();
    for (const [p, u, v] of [[a, u0, v0], [b, u1, v0], [c, u1, v1], [a, u0, v0], [c, u1, v1], [d, u0, v1]]) {
      this.p.push(p.x, p.y, p.z);
      this.n.push(n.x, n.y, n.z);
      this.uv.push(u, v);
    }
  }
  mesh(mat) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(this.uv, 2));
    const o = new THREE.Mesh(g, mat);
    o.receiveShadow = true;
    return o;
  }
}
// A painted wooden block with a sticker on each face.
export function toyBlock(G, Q, x, y0, z, s, yaw, rc, paint = PAINT.cream) {
  G.mat(paint, 0.4, 0, 0, T.PLASTIC, (x * 0.13 + z * 0.07) % 1);
  G.box(x, y0 + s / 2, z, s, s, s, yaw, s * 0.055);
  if (!rc) return;
  const c = Math.cos(yaw), n = Math.sin(yaw), h = s / 2 + 0.03, k = s * 0.43;
  const P = (a, b, d) => V(x + a * c + d * n, y0 + s / 2 + b, z - a * n + d * c);
  Q.quad(P(-k, -k, h), P(k, -k, h), P(k, k, h), P(-k, k, h), rc);
  Q.quad(P(k, -k, -h), P(-k, -k, -h), P(-k, k, -h), P(k, k, -h), rc);
  Q.quad(P(h, -k, k), P(h, -k, -k), P(h, k, -k), P(h, k, k), rc);
  Q.quad(P(-h, -k, -k), P(-h, -k, k), P(-h, k, k), P(-h, k, -k), rc);
  Q.quad(P(-k, h, k), P(k, h, k), P(k, h, -k), P(-k, h, -k), rc);
}

// Wood on a big piece: its grain drawn k times larger, and turned to run up it.
const STRIDE = 17; // (numbers a corner: geo.js)
export function grain(G, from, k = 0.2, turn = false) {
  for (let i = from; i < G.n; i++) {
    const o = i * STRIDE + 13, u = G.a[o], v = G.a[o + 1];
    G.a[o] = (turn ? v : u) * k;
    G.a[o + 1] = (turn ? u : v) * k;
  }
}

// ------------------------------------------------------------------ roads
// A road's points, in its platform's own space (nothing has moved or turned yet when this is drawn).
const inOwn = (path) => (i, lat, h = 0) => {
  const v = path.point(i, lat, h, V());
  return path.platform ? v.sub(path.platform.pos) : v;
};
class Decks {
  constructor(rig) { this.L = rig.world.layers; this.mats = new Map(); }
  mat(mask) {
    if (!this.mats.has(mask)) this.mats.set(mask, roadMaterial(this.L, mask));
    return this.mats.get(mask);
  }
  // The driving surface of some roads as one mesh.
  mesh(paths, mask, { lift = 0.03, half = null } = {}) {
    const p = [], n = [], r = [];
    for (const path of paths) {
      const P = inOwn(path), hw = half ?? path.halfW, cols = 2;
      for (let i = 0; i < path.N - 1; i++) for (let q = 0; q < cols; q++) {
        const x0 = -hw + (2 * hw * q) / cols, x1 = -hw + (2 * hw * (q + 1)) / cols;
        const c = [[i, x0], [i + 1, x0], [i + 1, x1], [i, x1]].map(([k, x]) => ({ p: P(k, x, lift), k, x }));
        const nn = c[1].p.clone().sub(c[0].p).cross(c[3].p.clone().sub(c[0].p)).normalize();
        if (!(nn.lengthSq() > 0.5)) continue;
        const up = nn.y > 0;
        if (!up) nn.negate();
        for (const k of up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
          p.push(c[k].p.x, c[k].p.y, c[k].p.z);
          n.push(nn.x, nn.y, nn.z);
          r.push(c[k].k * path.ds, c[k].x, hw, 0);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    g.setAttribute('aR', new THREE.Float32BufferAttribute(r, 4));
    const o = new THREE.Mesh(g, this.mat(mask));
    o.receiveShadow = true;
    return o;
  }
}
// Rails along a road where it has them: a moulded kerb with a lit slot. pick(i, side) says where.
function rails(G, path, K, pick = (i, s) => (s < 0 ? path.railL[i] : path.railR[i]), { foot = -0.5, out = 1 } = {}) {
  const P = inOwn(path), hw = path.halfW;
  const at = (i, s, lat, h) => arr(P(i, s * (hw + lat * out), h));
  for (const s of [-1, 1]) for (let i = 0; i < path.N - 1; i++) {
    if (!pick(i, s)) continue;
    const j = i + 1, u = i * path.ds, w = path.ds;
    const strip = (a, ya, b, yb) => G.quad(at(i, s, a, ya), at(j, s, a, ya), at(j, s, b, yb), at(i, s, b, yb), null, [[u, 0], [u + w, 0], [u + w, 0.6], [u, 0.6]]);
    G.mat(K.paint, 0.2, 0, 0, T.PLASTIC);
    strip(-0.45, 0.03, 0.0, 0.32);
    strip(0.0, 0.32, 0.1, 0.72);
    strip(0.1, 0.96, 0.22, 1.12);
    strip(0.66, 1.08, 0.72, foot);
    G.mat(K.trim, 0.2, 1, 0, T.METAL);
    strip(0.22, 1.12, 0.66, 1.08);
    G.mat(K.light, 0.4, 0, 2.0, T.LAMP);
    strip(0.12, 0.72, 0.12, 0.96);
    // (closed at its ends)
    for (const [k, on] of [[i, i > 0 && pick(i - 1, s)], [j, j < path.N - 1 && pick(j, s)]]) if (!on) {
      G.mat(K.trim, 0.2, 1, 0, T.METAL);
      G.quad(at(k, s, -0.05, foot), at(k, s, 0.72, foot), at(k, s, 0.68, 1.12), at(k, s, 0.1, 1.12));
    }
  }
}

// ------------------------------------------------------------------ the whole of it
export function buildBoard(rig) {
  const w = rig.world, L = w.layers, main = w.main, hw = main.halfW;
  const K = toys(w), D = new Decks(rig);
  const uSolved = { value: 0 };
  const prints = stickerMaterial(), faces = faceMaterial(uSolved);
  const Q = new Prints();
  // ---- the slip roads: the frame's own boards, bending down to the board
  const slips = rig.slips.flatMap(({ inn, out }) => [inn, out]);
  rig.group.add(D.mesh(slips, M.ALL, { lift: 0.0 }));
  for (const p of slips) {
    const G = K.g(M.ALL, p.px[0], p.pz[0]);
    rails(G, p, { paint: PAINT.wood, trim: PAINT.brass, light: [1, 0.55, 0.18] });
    // (their boards have thickness)
    const P = inOwn(p);
    G.mat(PAINT.dark, 0.4, 0, 0, T.WOOD, 0.4);
    for (let i = 0; i < p.N - 1; i++) {
      G.quad(arr(P(i, -HW - 0.7, -0.5)), arr(P(i + 1, -HW - 0.7, -0.5)), arr(P(i + 1, HW + 0.7, -0.5)), arr(P(i, HW + 0.7, -0.5)));
      for (const s of [-1, 1]) if (!(s < 0 ? p.railL[i] : p.railR[i])) G.quad(arr(P(i, s * HW, 0)), arr(P(i + 1, s * HW, 0)), arr(P(i + 1, s * (HW + 0.7), -0.5)), arr(P(i, s * (HW + 0.7), -0.5)));
    }
  }
  // ---- the tray: a felt floor marked out in cells, a varnished rim between the mouths, the frame's own sides
  {
    const G = K.g(M.ALL, SIZE / 2, SIZE / 2);
    for (let c = 0; c < 16; c++) {
      G.mat([0.030, 0.105, 0.070], 0.95, 0, 0, T.FELT, c * 0.07);
      const x = cellX(c), z = cellZ(c), h = TILE / 2;
      G.quad([x - h, DEPTH, z - h], [x + h, DEPTH, z - h], [x + h, DEPTH, z + h], [x - h, DEPTH, z + h], [0, 1, 0], [[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]]);
      Q.quad(V(x - 17, DEPTH + 0.08, z + 17), V(x + 17, DEPTH + 0.08, z + 17), V(x + 17, DEPTH + 0.08, z - 17), V(x - 17, DEPTH + 0.08, z - 17), c < 15 ? STICK.num(c + 1) : STICK.star);
    }
    G.mat(PAINT.brass, 0.3, 1, 0, T.METAL);
    for (let k = 0; k <= 4; k++) {
      G.box(k * TILE, DEPTH + 0.05, SIZE / 2, 0.5, 0.3, SIZE, 0, 0.06);
      G.box(SIZE / 2, DEPTH + 0.05, k * TILE, SIZE, 0.3, 0.5, 0, 0.06);
    }
    for (let side = 0; side < 4; side++) {
      const [ox, oz] = OUT[side], [tx, tz] = RUN[side];
      const cx = SIZE / 2 + (ox * SIZE) / 2, cz = SIZE / 2 + (oz * SIZE) / 2;
      const m = HW + 1.5;
      const cuts = [-200, -150 - m, -150 + m, -50 - m, -50 + m, 50 - m, 50 + m, 150 - m, 150 + m, 200];
      if (side === 1 || side === 2) cuts.splice(5, 0, -3, 3); // (where a crack lane comes out)
      for (let k = 0; k < cuts.length; k += 2) {
        const mid = (cuts[k] + cuts[k + 1]) / 2, len = cuts[k + 1] - cuts[k];
        const x = cx + tx * mid + ox * 1.9, z = cz + tz * mid + oz * 1.9;
        const G2 = K.g(M.ALL, x, z);
        G2.mat(PAINT.wood, 0.22, 0, 0, T.WOOD, (side * 4 + k) * 0.13);
        const yaw = tx ? 0 : Math.PI / 2;
        G2.box(x, (1.3 + DEPTH) / 2, z, len, 1.3 - DEPTH, 1.5, yaw, 0.28);
        G2.mat(PAINT.brass, 0.2, 1, 0, T.METAL);
        G2.box(x, 1.34, z, len - 0.8, 0.16, 0.5, yaw, 0.05);
      }
    }
  }
  const fy = w.floorY;
  for (let i = 0; i < main.N; i += 2) {
    const j = main.wrap(i + 2), u0 = i * main.ds, u1 = (i + 2) * main.ds;
    for (const [lat, base] of [[hw + 0.66, fy], [-(hw + 0.66), DEPTH]]) {
      const s = Math.sign(lat);
      const a = main.point(i, lat, -0.6, V()), b = main.point(j, lat, -0.6, V());
      const G = K.g(M.ALL, a.x, a.z);
      G.mat(PAINT.wood, 0.22, 0, 0, T.WOOD, s * 0.2 + 0.5);
      const pt = (k, o, y) => arr(main.point(k, lat + s * o, 0, V()).setY(y));
      const strip = (o0, y0, o1, y1) => G.quad(pt(i, o0, y0), pt(j, o0, y0), pt(j, o1, y1), pt(i, o1, y1), null, [[u0, y0], [u1, y0], [u1, y1], [u0, y1]]);
      const y0 = a.y;
      if (s > 0) {
        // the outside: a moulded side with a plinth and a brass line
        strip(0, y0, 0, y0 - 2);
        strip(0, y0 - 2, 0.9, y0 - 3);
        strip(0.9, y0 - 3, 0.9, base + 6);
        strip(0.9, base + 6, 2.4, base + 4.4);
        strip(2.4, base + 4.4, 2.4, base);
        G.mat(PAINT.brass, 0.25, 1, 0, T.METAL);
        strip(1.0, y0 - 6, 1.0, y0 - 6.5);
      } else strip(0, y0, 0, base);
    }
  }
  hole(rig, L, K, D);
  gates(rig, K);
  for (let k = 1; k <= 15; k++) tile(rig, rig.tiles[k], K, D, faces, prints);
  arches(rig, K);
  bed(rig, K, L, Q);
  const all = Q.mesh(prints);
  all.frustumCulled = false;
  rig.group.add(all);
  // ---- every frame: the same tells as CLASSIC's (slidefifteen.js animate)
  rig.solvedGlow = uSolved;
  w.animated.push((t) => animate(rig, t));
}

// A stretch of the frame's inner rail.
function railAlong(rig, G, span, K, barred = false) {
  const main = rig.world.main, hw = main.halfW;
  const P = (i, lat, h) => arr(main.point(i, -(hw + lat), h, V()));
  for (let k = 0; k < span.length - 1; k++) {
    const i = span[k], j = span[k + 1];
    if (j !== main.wrap(i + 1)) continue;
    const u = k * main.ds, v = u + main.ds;
    const strip = (a, ya, b, yb) => G.quad(P(i, a, ya), P(j, a, ya), P(j, b, yb), P(i, b, yb), null, [[u, 0], [v, 0], [v, 0.8], [u, 0.8]]);
    // (a barrier that lifts away is banded, so it never reads as the frame's own edge)
    G.mat(barred && Math.floor(k / 2) % 2 ? PAINT.white : K.paint, 0.2, 0, 0, T.PLASTIC);
    strip(-0.02, 0.0, 0.12, 0.72);
    strip(0.12, 0.98, 0.26, 1.16);
    strip(0.6, 1.16, 0.7, -0.4);
    G.mat(K.trim, 0.2, 1, 0, T.METAL);
    strip(0.26, 1.16, 0.6, 1.16);
    G.mat(K.light, 0.4, 0, 2.2, T.LAMP);
    strip(0.13, 0.72, 0.13, 0.98);
  }
}

// ---- a barrier across each mouth, there only while it's shut: one for each lens and one for both
function gates(rig, K) {
  for (const { inn, gate } of rig.slips) {
    gate.bars = {};
    for (const [lens, mask] of [[RED, M.RO], [BLUE, M.BO], [BOTH, M.X]]) {
      const span = lens === RED ? inn.mainSpan.filter((i) => !rig.crossed.has(i)) : inn.mainSpan;
      const o = K.mesh(mask, (G, P) => railAlong(rig, G, span, P, true));
      rig.group.add(o);
      gate.bars[lens] = o;
    }
  }
}

// ---- the empty slot, what's in it, and the cracks
function hole(rig, L, K, D) {
  const pl = rig.hole, main = rig.world.main;
  const [ns, ew] = pl.paths;
  const inHole = (o) => (pl.group.add(o), o);
  // the red crossroads under the board: a deck with a belly and a chrome kerb
  inHole(D.mesh([ns, ew], M.R));
  inHole(K.mesh(M.R, (G, C) => {
    for (const p of [ns, ew]) {
      rails(G, p, C);
      const P = inOwn(p);
      G.mat(C.deep, 0.35, 0, 0, T.PLASTIC);
      for (let i = 0; i < p.N - 1; i++) for (const s of [-1, 1]) {
        G.quad(arr(P(i, s * HW, 0)), arr(P(i + 1, s * HW, 0)), arr(P(i + 1, s * HW * 0.7, -1.1)), arr(P(i, s * HW * 0.7, -1.1)));
        G.quad(arr(P(i, 0, -1.1)), arr(P(i + 1, 0, -1.1)), arr(P(i + 1, s * HW * 0.7, -1.1)), arr(P(i, s * HW * 0.7, -1.1)));
      }
      G.mat(C.trim, 0.2, 1, 0, T.METAL);
      for (const u of [0.12, 0.3, 0.7, 0.88]) {
        const q = P(Math.round(u * (p.N - 1)), 0, 0);
        G.box(q.x, (q.y - 1 + DEPTH) / 2, q.z, 2.2, q.y - 1 - DEPTH, 2.2, 0, 0.3);
      }
    }
  }));
  // the peel-offs: a narrow lane while it leads into a crack, a barrier across its gap while it doesn't
  for (const peel of rig.peels) {
    const lit = new THREE.Group();
    lit.add(lane(D, peel, 1.2), K.mesh(M.RO, (G, C) => laneEdges(G, peel, 1.2, C)));
    const gap = (i, s, p) => (s < 0 ? p.gapL : p.gapR)[i] === peel;
    const bars = (mask) => K.mesh(mask, (G, C) => { for (const p of [ns, ew]) rails(G, p, C, (i, s) => gap(i, s, p)); });
    const bar = bars(M.RO);
    pl.group.add(lit, bar, bars(M.X));
    peel.lane = lit;
    peel.bar = bar;
  }
  // the Skimmer's cushion: a row of jets, and slats of blue glass hanging on the air they blow
  const A = inOwn(rig.air), N = rig.air.N;
  const air = new THREE.Group();
  air.add(K.mesh(M.BO, (G, C) => {
    for (let i = 1; i < N - 1; i++) {
      const c = arr(A(i, 0, -0.12));
      G.mat([0.05, 0.36, 0.95], 0.05, 0, i % 2 ? 0.18 : 0.05, T.CANDY, i * 0.1);
      G.box(c[0], c[1], c[2], rig.air.ds * 0.62, 0.16, HW * 2 - 1.6, 0, 0.06);
      if (i % 3 === 0) for (const lat of [-5, 0, 5]) {
        const q = arr(A(i, lat, 0));
        G.mat(C.trim, 0.2, 1, 0, T.METAL);
        G.lathe([q[0], DEPTH, q[2]], [[1.6, 0], [1.6, 0.6], [0.9, 1.6], [1.25, 2.2], [0.9, 2.2], [0.7, 1.6]], { n: 12 });
        G.mat(C.hot, 0.3, 0, 1.8, T.LAMP);
        G.lathe([q[0], DEPTH + 1.8, q[2]], [[0.85, 0], [0, 0.05]], { n: 12 });
      }
    }
    for (const s of [-1, 1]) {
      G.mat(C.light, 0.4, 0, 2.0, T.LAMP);
      for (let i = 0; i < N - 1; i++) G.beam(arr(A(i, s * (HW - 0.2), 0)), arr(A(i + 1, s * (HW - 0.2), 0)), 0.14, 0.1);
    }
  }));
  pl.group.add(air);
  rig.puffs = air;
  // the well's own light: a lit frame round its foot, and what that throws up the walls
  inHole(K.mesh(M.ALL, (G) => {
    for (const [r, y, e] of [[45.5, DEPTH + 0.35, 1.7]]) for (let s = 0; s < 4; s++) {
      const x = DX[s] * r, z = DZ[s] * r;
      G.mat(PAINT.chrome, 0.2, 1, 0, T.METAL);
      G.box(x * 1.012, y, z * 1.012, DX[s] ? 1.2 : r * 2 + 1.6, 0.7, DX[s] ? r * 2 + 1.6 : 1.2, 0, 0.15);
      G.mat([1, 0.62, 0.24], 0.4, 0, e, T.LAMP);
      G.box(x, y + 0.12, z, DX[s] ? 0.7 : r * 2 - 1, 0.5, DX[s] ? r * 2 - 1 : 0.7, 0, 0.1);
    }
  }, { shadow: false }));
  const glow = new THREE.PointLight(0xffb060, 130, 80, 1.3);
  glow.position.set(0, -2, 0);
  pl.group.add(glow);
  rig.wellLight = glow;
  // ---- the cracks: fixed narrow lanes under the level of the tiles, the last stretch with rails of its own
  const RC = WORLD.red;
  for (const c of rig.cracks) {
    const half = c.mainSpan ? 1.4 : 0.9;
    rig.group.add(lane(D, c, half));
    const G = K.g(M.RO, c.px[0], c.pz[0]);
    laneEdges(G, c, half, RC);
    if (c.mainSpan) rails(G, c, RC);
  }
  // where a crack lane comes up through the frame's rail, the rail is whole to the blue world and to both
  const taken = new Set(rig.slips.flatMap(({ inn, out }) => [...inn.mainSpan, ...out.mainSpan]));
  rig.crossed = new Set();
  const f = {};
  for (const c of rig.cracks) {
    if (!c.mainSpan) continue;
    for (const i of c.mainSpan) {
      const e = main.point(i, c.mainSide * main.halfW, 0, V());
      if (c.frame(e.x, e.z, -1, f, e.y) && Math.abs(f.lat) < c.halfW + 0.8) rig.crossed.add(i);
    }
    const free = c.mainSpan.filter((i) => !taken.has(i));
    if (!free.length) continue;
    const [x, z] = [main.px[free[0]], main.pz[free[0]]];
    railAlong(rig, K.g(M.B, x, z), free, WORLD.blue);
    railAlong(rig, K.g(M.RO, x, z), free.filter((i) => !rig.crossed.has(i)), RC);
  }
}
const lane = (D, path, half) => D.mesh([path], M.RO, { lift: 0.0, half });
function laneEdges(G, path, half, C) {
  const P = inOwn(path);
  for (let i = 0; i < path.N - 1; i++) for (const s of [-1, 1]) {
    G.mat(C.light, 0.4, 0, 2.2, T.LAMP);
    G.beam(arr(P(i, s * half, 0.05)), arr(P(i + 1, s * half, 0.05)), 0.09, 0.09);
    G.mat(C.trim, 0.25, 1, 0, T.METAL);
    G.beam(arr(P(i, s * half, -0.2)), arr(P(i + 1, s * half, -0.2)), 0.16, 0.16);
  }
}

// ---- a tile: a thick slab of enamel on wood in a chrome surround, its two roads, blocks and studs on its corners
function tile(rig, pl, K, D, faces, prints) {
  const k = pl.k, h = TILE / 2 - 1, y0 = -0.14, home = k - 1;
  const g = new THREE.PlaneGeometry(2 * h - 1, 2 * h - 1).rotateX(-Math.PI / 2);
  const pos = g.getAttribute('position'), b = [];
  for (let i = 0; i < pos.count; i++) b.push(((home % 4) + (pos.getX(i) + h) / (2 * h)) / 4, ((home >> 2) + (pos.getZ(i) + h) / (2 * h)) / 4);
  g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 2));
  const face = new THREE.Mesh(g, faces);
  face.position.y = y0 + 0.04;
  face.receiveShadow = true;
  pl.group.add(face, D.mesh([pl.paths[0]], M.RO), D.mesh([pl.paths[1]], M.BO));
  pl.group.add(K.mesh(M.RO, (G, C) => rails(G, pl.paths[0], C)), K.mesh(M.BO, (G, C) => rails(G, pl.paths[1], C)));

  const roads = rig.puzzle.roads[k], used = new Set(roads.flat());
  const bends = new Set(roads.filter(([a, c]) => (a + 2) % 4 !== c).map(([a, c]) => `${DX[a] + DX[c]},${DZ[a] + DZ[c]}`));
  const Q = new Prints();
  pl.group.add(K.mesh(M.ALL, (G) => {
    // the slab: ivory over a walnut core over a felt foot, brass between
    G.mat(EN, 0.14, 0, 0, T.PLASTIC, k * 0.07);
    G.box(0, -1.45, 0, 2 * h, 2.5, 2 * h, 0, 0.35);
    G.mat(PAINT.brass, 0.22, 1, 0, T.METAL);
    G.box(0, -2.85, 0, 2 * h - 0.5, 0.36, 2 * h - 0.5, 0, 0.04);
    G.mat(PAINT.wood, 0.25, 0, 0, T.WOOD, k * 0.13);
    G.box(0, -5.1, 0, 2 * h, 4.2, 2 * h, 0, 0.3);
    G.mat([0.05, 0.16, 0.11], 0.95, 0, 0, T.FELT);
    G.box(0, -7.5, 0, 2 * h - 1.2, 0.8, 2 * h - 1.2, 0, 0.1);
    // the chrome surround, open where a road crosses, a rounded post at each end of a gap
    for (let s = 0; s < 4; s++) {
      const ox = DX[s], oz = DZ[s], tx = DZ[s], tz = DX[s], gap = HW + 2.4;
      for (const [s0, s1] of used.has(s) ? [[-h, -gap], [gap, h]] : [[-h, h]]) {
        const F = (t) => ({ p: [ox * h + tx * t, y0, oz * h + tz * t], s: [-ox, 0, -oz], t: [0, 1, 0] });
        const chrome = [PAINT.chrome, 0.27, 1, 0, T.METAL, k * 0.1];
        G.sweep([F(s0), F(s1)], [[0, -0.7], [0, 0.95], [0.28, 1.3], [0.85, 1.3], [1.9, 0.05], [1.9, -0.7]], { base: chrome });
        if (!used.has(s)) continue;
        const e = s0 < 0 ? s1 : s0;
        G.mat(...chrome);
        G.lathe([ox * (h - 0.95) + tx * e, y0, oz * (h - 0.95) + tz * e], [[0.95, 0], [0.95, 1.5], [0.7, 1.95], [0, 2.1]], { n: 14 });
        G.mat([1, 0.62, 0.24], 0.3, 0, 1.5, T.LAMP);
        G.lathe([ox * (h - 0.95) + tx * e, y0 + 1.1, oz * (h - 0.95) + tz * e], [[0.98, 0], [0.98, 0.22]], { n: 14 });
      }
    }
    // number blocks on two corners no bend wraps round, brass studs on the rest
    const blocks = [[1, 1], [-1, -1], [1, -1], [-1, 1]].filter(([sx, sz]) => !bends.has(`${sx},${sz}`)).slice(0, 2);
    for (const [sx, sz] of [[1, 1], [1, -1], [-1, -1], [-1, 1]]) {
      const x = sx * 36, z = sz * 36, n = blocks.findIndex(([a, c]) => a === sx && c === sz);
      if (n < 0) {
        G.mat(PAINT.brass, 0.18, 1, 0, T.METAL);
        G.lathe([x, y0, z], [[3.4, 0], [3.4, 0.7], [2.9, 1.2], [1.4, 1.8], [0, 1.95]], { n: 24 });
        continue;
      }
      const yaw = (((k * 37 + n * 61) % 50) / 50 - 0.5) * 0.7, s = n ? 11 : 14;
      toyBlock(G, Q, x, y0, z, s, yaw, STICK.num(k), PAINT.yellow);
      if (!n) toyBlock(G, Q, x, y0 + s, z, 8.5, yaw + 0.6, STICK.star, [0.62, 0.20, 0.05]);
    }
  }));
  pl.group.add(Q.mesh(prints));
  // the arrows that light before it slides: a set for each way it can go
  pl.arrows = [0, 1, 2, 3].map((dir) => {
    const m = new THREE.Mesh(arrowGeo(dir), arrowMat(rig));
    m.visible = false;
    m.renderOrder = 4;
    pl.group.add(m);
    return m;
  });
}

// Three chevrons lying on the tile, and a pair standing on its leading edge, so they're seen from down the frame as well.
const ARROWS = [];
function arrowGeo(dir) {
  if (ARROWS[dir]) return ARROWS[dir];
  const fx = DX[dir], fz = DZ[dir], out = [];
  const chev = (at, size, w) => {
    for (const s of [-1, 1]) {
      const a = at(-size, s * size * 2.1), b = at(size, 0), c = at(size - w, 0), d = at(-size - w, s * size * 2.1);
      out.push(...a, ...b, ...c, ...a, ...c, ...d);
    }
  };
  for (let k = -1; k <= 1; k++) chev((u, v) => [fx * (k * 14 + u) - fz * v, 0.22, fz * (k * 14 + u) + fx * v], 6, 2.6);
  for (const e of [-24, 24]) chev((u, v) => [fx * 43 - fz * (e + v * 0.55), 6.5 + u * 0.9, fz * 43 + fx * (e + v * 0.55)], 2.6, 2.2);
  const g = (ARROWS[dir] = new THREE.BufferGeometry());
  g.setAttribute('position', new THREE.Float32BufferAttribute(out, 3));
  g.userData.shared = true;
  return g;
}
function arrowMat(rig) {
  const mk = () => new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, fog: false });
  rig._arrowDim ||= mk();
  return (rig._arrow ||= mk());
}

// ---- a turned archway over each mouth; under its lintel, a lens's lamps while it's open to that lens
function arches(rig, K) {
  rig.lamps = [];
  for (const { gate } of rig.slips) {
    const { side, idx } = gate, cell = mouthCell(side, idx);
    const [ox, oz] = OUT[side], [tx, tz] = RUN[side];
    const mx = cellX(cell) + (DX[side] * TILE) / 2 + ox * 1.2, mz = cellZ(cell) + (DZ[side] * TILE) / 2 + oz * 1.2;
    const reach = HW + 2.6, top = 12, yaw = tx ? 0 : Math.PI / 2;
    const G = K.g(M.ALL, mx, mz);
    for (const s of [-1, 1]) {
      const x = mx + tx * s * reach, z = mz + tz * s * reach;
      G.mat(PAINT.wood, 0.2, 0, 0, T.WOOD, idx * 0.2 + side * 0.05);
      const n0 = G.n;
      G.box(x, (DEPTH + 1.8) / 2, z, 2.4, 1.8 - DEPTH, 2.4, yaw, 0.2);
      G.lathe([x, 1.8, z], [[1.0, 0], [1.25, 0.5], [0.8, 1.1], [0.72, 2], [1.05, 4], [1.0, 5.4], [0.7, 6.6], [1.15, 7.2], [0.9, 7.7], [1.1, 8.2]], { n: 14 });
      grain(G, n0, 0.7, true);
      G.mat(PAINT.brass, 0.18, 1, 0, T.METAL);
      G.lathe([x, 1.7, z], [[1.45, 0], [1.45, 0.3], [1.2, 0.42]], { n: 14 });
      G.sphere(x, top + 1.7, z, 1.15, 14);
    }
    G.mat(PAINT.wood, 0.2, 0, 0, T.WOOD, idx * 0.2 + 0.5);
    G.box(mx, top - 1.0, mz, 2 * reach + 3.4, 2.0, 2.3, yaw, 0.25);
    G.mat(PAINT.brass, 0.2, 1, 0, T.METAL);
    G.box(mx, top + 0.12, mz, 2 * reach + 3.8, 0.3, 2.7, yaw, 0.08);
    const set = {};
    for (const [lens, mask] of [[RED, M.RO], [BLUE, M.BO]]) {
      const o = K.mesh(mask, (B, C) => {
        const P = (t, y, f) => [mx + tx * t + ox * f, y, mz + tz * t + oz * f];
        B.mat(C.light, 0.3, 0, 2.2, T.LAMP);
        B.beam(P(-reach + 1.4, top - 2.35, 0), P(reach - 1.4, top - 2.35, 0), 0.32, 0.6);
        for (const s of [-1, 1]) B.beam(P(s * (reach - 1.2), top - 2.4, 0), P(s * (reach - 1.2), 2, 0), 0.12, 0.3);
        B.mat(C.hot, 0.3, 0, 1.9, T.LAMP);
        for (const a of [-5.6, 0, 5.6]) for (const s of [-1, 1]) B.beam(P(a + s * 2.4, top - 4.3, 0), P(a, top - 6.8, 0), 0.4, 0.3);
      }, { shadow: false });
      rig.group.add(o);
      set[lens] = o;
    }
    rig.lamps.push({ gate, set });
  }
}

const _c = new THREE.Color(), WARM = new THREE.Color(1, 0.62, 0.16);
function animate(rig, t) {
  const B = rig.puzzle.at(rig.time);
  const solved = B.done >= rig.puzzle.steps.length && !B.moving;
  rig.solvedGlow.value = solved ? 0.55 + 0.2 * Math.sin(t * 2) : 0.0;
  const A = NEXT.uLensB.value; // (the lens the ring brings)
  if (A.w > 0) _c.setRGB(A.x * A.x, A.y * A.y, A.z * A.z).lerp(_w, 0.06);
  else _c.copy(WARM);
  rig._arrow.color.copy(_c).multiplyScalar(2.1);
  rig._arrowDim.color.copy(_c).multiplyScalar(0.55);
  rig.wellLight.color.copy(_c);
  const step = B.moving || B.next, then = B.moving ? B.next : B.after;
  const way = (st) => [0, 1, 2, 3].find((d) => st.to - st.from === DX[d] + 4 * DZ[d]);
  for (let k = 1; k <= 15; k++) {
    const pl = rig.tiles[k], mine = step && step.k === k, later = !mine && then && then.k === k;
    const dir = mine ? way(step) : later ? way(then) : -1;
    const lit = !mine || B.moving || !B.warn || Math.floor(t * 7) % 2 === 0;
    pl.arrows.forEach((m, d) => {
      m.visible = d === dir && lit;
      m.material = later ? rig._arrowDim : rig._arrow;
    });
    pl.group.position.copy(pl.pos);
    if (mine && B.warn) {
      // the rattle (the look only: the road under a craft stays put)
      pl.group.position.x += Math.sin(t * 61) * 0.22;
      pl.group.position.z += Math.sin(t * 47 + 1) * 0.22;
      pl.group.position.y += Math.abs(Math.sin(t * 38)) * 0.18;
    }
  }
  for (const g of rig.gates) for (const m of [RED, BLUE, BOTH]) g.bars[m].visible = !(g.open & m);
  for (const { gate, set } of rig.lamps) for (const m of [RED, BLUE]) set[m].visible = !!(gate.open & m);
  for (const peel of rig.peels) {
    peel.lane.visible = peel.live;
    peel.bar.visible = !peel.live;
  }
  rig.puffs.position.y = Math.sin(t * 3.1) * 0.12;
}
const _w = new THREE.Color(1, 1, 1);
