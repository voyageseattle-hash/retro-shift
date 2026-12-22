// SLIDE FIFTEEN's printed and inlaid things in NEXT GEN: the picture let into the tiles' faces, the stickers on the toy
// blocks and the box lid, the blocks themselves.

import * as THREE from '../../../vendor/three.js';
import { REFL } from '../../world/fx.js';
import { patchNext } from '../shade.js';
import { T, PAINT } from './kit.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const TAU = Math.PI * 2;
const SOLID = () => ({ uFrom: { value: 1 }, uTo: { value: 1 }, uLv: { value: 1 } });
const FONT = '"Arial Black", "Arial Rounded MT Bold", "Helvetica Neue", Impact, sans-serif';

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
export function faceMaterial(uSolved) {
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
export function stickerMaterial() {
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
