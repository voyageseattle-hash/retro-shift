// PAGE TURNER's pages in NEXT GEN: the two open sheets, the leaf that curls over, the sea's varnish, the lip of THE FLIP and
// the cut-outs' materials. game/popup.js runs the book (what is up, what is folded, whose page it is) and asks this for the
// things it moves, so both styles keep the same time.

import * as THREE from '../../../vendor/three.js';
import { M } from '../../world/shift.js';
import { BOOK, pageY } from '../../world/tracks-popup.js';
import { patchNext, NEXT } from '../shade.js';
import { hash } from '../parts.js';
import { toys, T, PAINT, ToyGeo } from './kit.js';
import { drawCard, CardTuft } from './popup-card.js';
import { CUT, DROP } from './popup.js';

const { W, D } = BOOK;
const RES = 2; // the printing is drawn at twice CLASSIC's size
const SOLID = () => ({ uFrom: { value: 1 }, uTo: { value: 1 }, uLv: { value: 1 } });
const NX = 56; // strips across a page

// A spread's two plates in one texture: red line, blue line, red tone, blue tone.
function pack(r, b) {
  const w = r.width, h = r.height;
  const A = r.getContext('2d').getImageData(0, 0, w, h).data, B = b.getContext('2d').getImageData(0, 0, w, h).data;
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y * w + x) * 4, o = ((h - 1 - y) * w + x) * 4; // (v runs up the page)
    out[o] = A[i];
    out[o + 1] = B[i];
    out[o + 2] = A[i + 2];
    out[o + 3] = B[i + 2];
  }
  return texture(out, w, h, THREE.RGBAFormat);
}
function texture(data, w, h, format) {
  const t = new THREE.DataTexture(data, w, h, format);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.unpackAlignment = 1;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}
// Where the paper is cut away for the road, in grey: 1 in the cut, falling to 0 a few metres out (the shade beside it).
function cutMap(world) {
  const w = 1024, h = Math.round((w * D) / (2 * W)), c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d'), px = w / (2 * W);
  g.fillStyle = '#000';
  g.fillRect(0, 0, w, h);
  g.lineCap = 'butt';
  g.lineJoin = 'round';
  for (let q = 8; q >= 0; q--) for (const p of world.paths) {
    const v = Math.round(255 * (q ? 0.42 * (1 - q / 9) : 1));
    g.strokeStyle = `rgb(${v},${v},${v})`;
    g.lineWidth = (p.halfW + CUT + (q ? q * 1.3 : 0.3)) * 2 * px;
    g.beginPath();
    for (let i = 0; i < p.N; i++) g[i ? 'lineTo' : 'moveTo']((W - p.px[i]) * px, h - (p.pz[i] + D / 2) * px);
    if (p.closed) g.closePath();
    g.stroke();
  }
  const d = g.getImageData(0, 0, w, h).data, out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) out[(h - 1 - y) * w + x] = d[(y * w + x) * 4];
  return texture(out, w, h, THREE.RedFormat);
}

const PAGE_PARS = `
  varying vec2 vPg;
  uniform sampler2D uPrint, uCut; uniform float uSpread;
  uniform float uRF, uRT, uRL, uBF, uBT, uBL;
  float plate(float a, float b, float l){
    float inside = 1.0 - smoothstep(uWaveR - 5.0 - uWaveR * 0.12, uWaveR, distance(vWP, uWaveC));
    return clamp(mix(a, b, inside) * l, 0.0, 1.0);
  }
  float dots(vec2 p, float ang, float pitch, float tone){
    float c = cos(ang), s = sin(ang);
    vec2 q = mat2(c, s, -s, c) * p / pitch;
    float px = max(fwidth(q.x), fwidth(q.y)), r = sqrt(clamp(tone, 0.0, 1.0)) * 0.66;
    return mix(1.0 - smoothstep(r - px, r + px, length(fract(q) - 0.5)), tone, smoothstep(0.3, 0.8, px));
  }`;
// vPg: across both pages 0..1, up the page 0..1.
const PAGE_BODY = `
  vec2 pm = vPg * vec2(${(2 * W).toFixed(1)}, ${D.toFixed(1)});
  float cut = texture2D(uCut, vPg).r;
  if (cut > 0.72) discard;
  vec4 tx = texture2D(uPrint, vPg);
  float rl = plate(uRF, uRT, uRL), bl = plate(uBF, uBT, uBL);
  vec4 f1 = texture2D(uNoise, pm * 0.045), f2 = texture2D(uNoise, pm * 0.43);
  float near = 1.0 - smoothstep(0.05, 0.6, max(fwidth(pm.x), fwidth(pm.y)));
  // cream stock: fibres, a slight cockle, darker into the gutter and under the cut edge
  vec3 stock = vec3(0.50, 0.425, 0.31) * (0.90 + 0.14 * f1.r + 0.14 * (f2.r - 0.5) * near);
  float gut = abs(pm.x - ${W.toFixed(1)});
  stock *= 1.0 - 0.62 * exp(-gut * 0.09);
  stock *= 1.0 - 0.9 * cut;
  // two inks through their screens, laid over each other
  float ton = uSpread < 0.5 ? 0.85 : 1.2, rt = tx.b * ton, bt = tx.a * ton;
  float rd = dots(pm, 1.309, 1.7, rt) * rl, bd = dots(pm, 0.262, 1.7, bt) * bl;
  vec3 c = stock;
  c *= mix(vec3(1.0), vec3(0.80, 0.045, 0.055), rd * 0.94);
  c *= mix(vec3(1.0), vec3(0.030, 0.17, 0.80), bd * 0.94);
  float rk = smoothstep(0.12, 0.55, tx.r) * rl, bk = smoothstep(0.12, 0.55, tx.g) * bl;
  c = mix(c, vec3(0.115, 0.004, 0.012), rk * 0.92);
  c = mix(c, vec3(0.004, 0.012, 0.12), bk * 0.92);
  diffuseColor.rgb = c;
  nRough = 0.78; nMetal = 0.0;
  nBump += (viewMatrix * vec4((f1.b - 0.5) * 0.10 + (f2.b - 0.5) * 0.16 * near, 0.0, (f1.a - 0.5) * 0.10 + (f2.a - 0.5) * 0.16 * near, 0.0)).xyz;
  // gold foil: the frame, the folios and the words
  vec2 ed = min(vec2(min(pm.x, ${(2 * W).toFixed(1)} - pm.x), min(pm.y, ${D.toFixed(1)} - pm.y)), vec2(gut, 1e3));
  float words = step(${(D - 78).toFixed(1)}, pm.y) * step(${(W - 266).toFixed(1)}, pm.x) * step(pm.x, ${(W + 292).toFixed(1)});
  float foil = max(rk, bk) * max(step(min(ed.x, ed.y), 17.5), words);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.50, 0.15), foil);
  nRough = mix(nRough, 0.24 + 0.2 * f1.r, foil); nMetal = mix(nMetal, 1.0, foil);
  nEmis += vec3(0.85, 0.42, 0.1) * foil * 0.06;
  if (uSpread > 0.5 && uSpread < 1.5) {
    // THE SEA: spot varnish on the water, rippling
    float v = smoothstep(0.03, 0.12, bt) * bl;
    vec2 w1 = texture2D(uNoise, pm * 0.020 + uTime * vec2(0.006, 0.004)).ba - 0.5, w2 = texture2D(uNoise, pm * 0.071 - uTime * vec2(0.010, 0.006)).ba - 0.5;
    nRough = mix(nRough, 0.09, v);
    nBump += (viewMatrix * vec4(w1.x + w2.x * 0.6, 0.0, w1.y + w2.y * 0.6, 0.0)).xyz * 0.42 * v;
  } else if (uSpread > 1.5) {
    // THE VOLCANO: the rivers are torn out of the page, and it's lit from underneath
    float n = texture2D(uNoise, pm * 0.09).r - 0.5, hot = smoothstep(0.40, 0.46, tx.b + n * 0.16) * rl * (1.0 - foil);
    float lip = smoothstep(0.30, 0.40, tx.b + n * 0.16) * rl * (1.0 - hot);
    float fl = texture2D(uNoise, pm * 0.028 - uTime * vec2(0.010, 0.016)).r, crust = smoothstep(0.50, 0.62, texture2D(uNoise, pm * 0.06 - uTime * vec2(0.006, 0.010)).r);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.52, 0.38), lip * 0.8);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.03, 0.005, 0.005), hot);
    nEmis += mix(vec3(1.0, 0.10, 0.02), vec3(1.0, 0.42, 0.07), smoothstep(0.4, 0.62, fl)) * hot * (1.45 - 1.15 * crust);
    nEmis += vec3(1.0, 0.16, 0.03) * lip * 0.16;
  }
  // light through the sheet
  nEmis += diffuseColor.rgb * (1.0 - nMetal) * 0.05;`;

// A strip of paper along bx, as a grid with its normals: at(k) gives [along, up] in the sheet's own plane.
function sheetGeo(u0, u1) {
  const g = new THREE.BufferGeometry(), n = (NX + 1) * 2;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
  const pg = new Float32Array(n * 2), idx = [];
  for (let k = 0; k <= NX; k++) for (let e = 0; e < 2; e++) {
    pg[(k * 2 + e) * 2] = u0 + ((u1 - u0) * k) / NX;
    pg[(k * 2 + e) * 2 + 1] = e;
    if (k && e) idx.push(2 * k - 2, 2 * k - 1, 2 * k, 2 * k - 1, 2 * k + 1, 2 * k);
  }
  g.setAttribute('aPg', new THREE.BufferAttribute(pg, 2));
  g.setIndex(idx);
  return g;
}
// X, Y: the section, k = 0..NX; lift: off along the normal. The world's x is -X (tracks-popup.js).
function lay(g, X, Y, lift, up) {
  const P = g.attributes.position, N = g.attributes.normal;
  for (let k = 0; k <= NX; k++) {
    const a = Math.max(0, k - 1), b = Math.min(NX, k + 1);
    let nx = -(Y[b] - Y[a]), ny = X[b] - X[a];
    const l = Math.hypot(nx, ny) || 1;
    nx /= l;
    ny /= l;
    for (let e = 0; e < 2; e++) {
      P.setXYZ(k * 2 + e, -(X[k] + nx * lift), Y[k] + ny * lift, e ? D / 2 : -D / 2);
      N.setXYZ(k * 2 + e, -nx * up, ny * up, 0);
    }
  }
  P.needsUpdate = N.needsUpdate = true;
}

export class NextBook {
  constructor(book, world, drawPrint) {
    this.book = book;
    this.L = world.layers;
    this.K = toys(world);
    this.L.meshes ||= [];
    this.tex = [0, 1, 2].map((i) => pack(drawPrint(i, 'r', world.paths, RES).image, drawPrint(i, 'b', world.paths, RES).image));
    this.cut = { value: cutMap(world) };
    this.none = { value: texture(new Uint8Array([0]), 1, 1, THREE.RedFormat) };
    this.X = new Float32Array(NX + 1);
    this.Y = new Float32Array(NX + 1);
    this.buildPages();
  }

  // A printed sheet. set(i) turns it to a spread.
  page(side, cut = true) {
    const R = this.L.per(M.R), B = this.L.per(M.B);
    const u = { uPrint: { value: this.tex[0] }, uSpread: { value: 0 }, uCut: this.cut, uRF: R.uFrom, uRT: R.uTo, uRL: R.uLv, uBF: B.uFrom, uBT: B.uTo, uBL: B.uLv };
    const m = new THREE.MeshStandardMaterial({ side, roughness: 0.8, metalness: 0 });
    patchNext(m, { per: SOLID(), key: 'bookpage', uniforms: u, vertPars: 'attribute vec2 aPg;\nvarying vec2 vPg;', vert: 'vPg = aPg;', pars: PAGE_PARS, body: PAGE_BODY });
    m.set = (i) => { u.uPrint.value = this.tex[i]; u.uSpread.value = i; };
    void cut;
    return m;
  }
  buildPages() {
    const G = this.book.group, { X, Y } = this;
    const add = (geo, mat, shadow = false) => {
      const o = new THREE.Mesh(geo, mat);
      o.receiveShadow = true;
      o.castShadow = shadow;
      o.frustumCulled = false;
      G.add(o);
      return o;
    };
    this.base = {};
    for (const [key, s] of [['L', -1], ['R', 1]]) {
      const g = sheetGeo(0.5, 0.5 + s * 0.5);
      for (let k = 0; k <= NX; k++) {
        X[k] = (s * W * k) / NX;
        Y[k] = pageY(X[k]) - DROP;
      }
      lay(g, X, Y, 0, s);
      add(g, (this.base[key] = this.page(THREE.DoubleSide)));
    }
    // the leaf: one sheet with a face printed on each side
    this.leafGeo = [sheetGeo(0.5, 1), sheetGeo(0.5, 0)];
    this.top = this.page(THREE.DoubleSide);
    this.under = this.page(THREE.DoubleSide);
    this.leaf = [add(this.leafGeo[0], this.top, true), add(this.leafGeo[1], this.under, true)];
    // its cut edges, so it has a thickness against the light
    this.edgeMat = new THREE.MeshStandardMaterial({ color: new THREE.Color(0.75, 0.66, 0.5), roughness: 0.8, side: THREE.DoubleSide });
    patchNext(this.edgeMat, { per: SOLID(), key: 'bookedge', body: 'nEmis += diffuseColor.rgb * 0.12;' });
    const eg = new THREE.BufferGeometry(), idx = [];
    eg.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NX + 2) * 4 * 3), 3));
    eg.setAttribute('normal', new THREE.BufferAttribute(new Float32Array((NX + 2) * 4 * 3), 3));
    for (let k = 0; k < NX; k++) for (const e of [0, 2]) idx.push(k * 4 + e, k * 4 + e + 1, k * 4 + e + 4, k * 4 + e + 1, k * 4 + e + 5, k * 4 + e + 4);
    const q = (NX + 1) * 4;
    idx.push(q, q + 1, q + 2, q + 1, q + 3, q + 2);
    eg.setIndex(idx);
    this.leaf.push(add(eg, this.edgeMat));
    this.curl(0.001);
    this.showLeaf(false);
  }
  showLeaf(on) { for (const o of this.leaf) o.visible = on; }

  // The leaf on its way over: lifted by its root, the free edge trailing behind on the air.
  curl(theta) {
    const { X, Y } = this, ds = W / NX, s1 = Math.sin(theta), flat = Math.cos(theta);
    let x = 0, y = 0;
    for (let k = 0; k <= NX; k++) {
      const u = k / NX;
      // (lying down it follows the page's own swell, and the bend goes)
      const b0 = Math.abs(pageY(u * W)) * flat * Math.sign(flat);
      X[k] = x;
      Y[k] = y + (flat >= 0 ? b0 : b0) + pageY(0) - DROP + 0.3;
      const a = theta - 1.05 * s1 * u ** 1.4 + 0.10 * s1 * Math.sin(u * 7.0 - theta * 3.0);
      x += Math.cos(a) * ds;
      y += Math.sin(a) * ds;
    }
    const T1 = 0.28;
    lay(this.leafGeo[0], X, Y, T1, 1);
    lay(this.leafGeo[1], X, Y, -T1, -1);
    const P = this.leaf[2].geometry.attributes.position, N = this.leaf[2].geometry.attributes.normal;
    const A = this.leafGeo[0].attributes.position, B = this.leafGeo[1].attributes.position;
    for (let k = 0; k <= NX; k++) for (let e = 0; e < 2; e++) {
      const i = k * 2 + e;
      P.setXYZ(k * 4 + e * 2, A.getX(i), A.getY(i), A.getZ(i));
      P.setXYZ(k * 4 + e * 2 + 1, B.getX(i), B.getY(i), B.getZ(i));
      for (const j of [0, 1]) N.setXYZ(k * 4 + e * 2 + j, 0, 0, e ? 1 : -1);
    }
    const q = (NX + 1) * 4, tx = -(X[NX] - X[NX - 1]) / ds, ty = (Y[NX] - Y[NX - 1]) / ds;
    [[A, 0], [B, 0], [A, 1], [B, 1]].forEach(([S, e], j) => {
      const i = NX * 2 + e;
      P.setXYZ(q + j, S.getX(i), S.getY(i), S.getZ(i));
      N.setXYZ(q + j, tx, ty, 0);
    });
    P.needsUpdate = N.needsUpdate = true;
  }

  // The book as one view sees it (game/popup.js apply).
  apply(v, turning, theta) {
    this.base.R.set(v.page);
    this.base.L.set(turning ? v.from : v.page);
    this.showLeaf(turning);
    if (turning) {
      this.top.set(v.from);
      this.under.set(v.page);
      this.curl(theta);
    }
  }

  // ---------------------------------------------------------------- pop-ups
  // The board of a cut-out: one mesh, and copies of it for the layers behind.
  flaps(shape, mask, n, o) {
    const one = this.K.mesh(mask, (G) => drawCard(G, shape, mask, o));
    const out = [one];
    for (let k = 1; k < n; k++) {
      const c = one.clone();
      this.L.meshes.push(c);
      out.push(c);
    }
    return out;
  }
  tuft() { return new CardTuft(this.K); }
  // the slot a pull tab slides in: a dark cut across the road with a foil edge
  slot(mask, a, b, t) {
    return this.K.mesh(mask, (G, C) => {
      const P = (q, k, y) => [q.x + t.x * k, q.y + y, q.z + t.z * k];
      G.mat([0.012, 0.01, 0.016], 0.9, 0, 0, T.PLASTIC);
      G.quad(P(a, 0.55, 0), P(b, 0.55, 0), P(b, -0.55, 0), P(a, -0.55, 0), [0, 1, 0]);
      for (const s of [-1, 1]) {
        G.mat(C.trim, 0.25, 1, 0, T.METAL);
        G.quad(P(a, s * 0.55, 0.02), P(b, s * 0.55, 0.02), P(b, s * 0.95, 0.02), P(a, s * 0.95, 0.02), [0, 1, 0]);
        G.mat(C.hot, 0.4, 0, 1.5, T.LAMP);
        G.quad(P(a, s * 0.95, 0.03), P(b, s * 0.95, 0.03), P(b, s * 1.12, 0.03), P(a, s * 1.12, 0.03), [0, 1, 0]);
      }
    }, { shadow: false });
  }

  // THE SEA over the road: a sheet of clear varnish, waves running through it, foam where it meets the dry.
  water(m, list) {
    const p = [], w = [], idx = [], v = new THREE.Vector3(), cols = 6;
    for (const q of list) {
      const base = p.length / 3;
      for (let r = 0; r <= q.n; r++) for (let c = 0; c <= cols; c++) {
        m.point(m.wrap(q.i0 + r), (-1 + (2 * c) / cols) * (m.halfW - 0.1), 0.09, v);
        p.push(v.x, v.y, v.z);
        w.push(r * m.ds, (-1 + (2 * c) / cols) * m.halfW, q.n * m.ds);
        if (r && c) {
          const i = base + r * (cols + 1) + c;
          idx.push(i, i - 1, i - cols - 2, i, i - cols - 2, i - cols - 1);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(p.map((_, k) => (k % 3 === 1 ? 1 : 0)), 3));
    g.setAttribute('aW', new THREE.Float32BufferAttribute(w, 3));
    g.setIndex(idx);
    const mat = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.05 });
    patchNext(mat, {
      per: SOLID(), key: 'booksea', neutral: true, vertPars: 'attribute vec3 aW;\nvarying vec3 vW;', vert: 'vW = aW;', pars: 'varying vec3 vW;',
      body: `
        vec2 q = vWP.xz;
        vec4 a = texture2D(uNoise, q * 0.030 + uTime * vec2(0.020, 0.013)), b = texture2D(uNoise, q * 0.085 - uTime * vec2(0.030, 0.018));
        float end = min(vW.x, vW.z - vW.x) + (a.r - 0.5) * 5.0;
        float h = a.r * 0.62 + b.r * 0.38;
        // cut-paper bands of blue, with a pale edge on each
        float bandv = h * 9.0 + vW.x * 0.05, f = fract(bandv), fw = fwidth(bandv);
        vec3 deep = vec3(0.008, 0.10, 0.34), pale = vec3(0.05, 0.36, 0.70);
        diffuseColor.rgb = mix(deep, pale, fract(floor(bandv) * 0.381));
        float line = smoothstep(0.12 + fw, 0.12, f);
        float foam = smoothstep(2.6, 1.6, end) * smoothstep(-0.2, 0.4, end) + smoothstep(0.62, 0.74, b.r) * 0.35;
        nEmis += vec3(0.10, 0.52, 0.95) * line * 0.55 + vec3(0.55, 0.80, 1.0) * foam * 0.55 + diffuseColor.rgb * 0.16;
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.75), max(foam, line * 0.5));
        diffuseColor.a = smoothstep(-0.2, 0.2, end) * 0.90;
        nRough = 0.05; nMetal = 0.0;
        nBump += (viewMatrix * vec4(a.b + b.b - 1.0, 0.0, a.a + b.a - 1.0, 0.0)).xyz * 0.5;`,
    });
    const o = new THREE.Mesh(g, mat);
    o.receiveShadow = true;
    o.renderOrder = 1;
    return o;
  }

  // THE FLIP's lip: a stiff sheet with a rolled edge, gold chevrons up it that glow when it's up. Returns their material.
  lip(flap, w, len) {
    const N = 7, sec = (u) => (u < 0.8 ? [(u / 0.8) * len, 0] : [len + Math.sin(((u - 0.8) / 0.2) * 1.9) * 1.7, (1 - Math.cos(((u - 0.8) / 0.2) * 1.9)) * 1.75]);
    flap.add(this.K.mesh(M.ALL, (G) => {
      const U = [0, 0.2, 0.4, 0.6, 0.8, 0.85, 0.9, 0.95, 1];
      for (let k = 0; k + 1 < U.length; k++) {
        const [z0, y0] = sec(U[k]), [z1, y1] = sec(U[k + 1]);
        for (const [e, c] of [[0.05, [0.70, 0.60, 0.44]], [-0.22, [0.34, 0.27, 0.19]]]) {
          G.mat(c, 0.75, 0, 0, T.CARD, 0.1, 0.7);
          G.quad([-w, y0 + e, z0], [w, y0 + e, z0], [w, y1 + e, z1], [-w, y1 + e, z1]);
        }
        G.mat([0.78, 0.70, 0.54], 0.8, 0, 0, T.CARD, 0, 1);
        for (const s of [-1, 1]) G.quad([s * w, y0 - 0.22, z0], [s * w, y0 + 0.05, z0], [s * w, y1 + 0.05, z1], [s * w, y1 - 0.22, z1], [s, 0, 0]);
      }
      G.mat(PAINT.brass, 0.2, 1, 0, T.METAL);
      const [z, y] = sec(1);
      G.beam([-w, y, z], [w, y, z], 0.14);
      G.tube([[-w, -0.12, 0], [w, -0.12, 0]], 0.22);
    }));
    const mat = new THREE.MeshStandardMaterial({ color: 0xffd04a, roughness: 0.3, metalness: 0, side: THREE.DoubleSide });
    patchNext(mat, { per: SOLID(), key: 'booklip', neutral: true, body: 'nEmis += diffuseColor.rgb * 1.15; diffuseColor.rgb = min(diffuseColor.rgb, vec3(0.6)) * 0.5;' });
    const G = new ToyGeo();
    G.mat([1, 1, 1]);
    for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
      const z = 1.2 + k * 2.4;
      G.quad([s * w * 0.72, 0.1, z], [0, 0.1, z + 2.0], [0, 0.1, z + 3.0], [s * w * 0.72, 0.1, z + 1.0], [0, 1, 0]);
    }
    for (const u of [0.86, 0.96]) {
      const [z, y] = sec(u), [z1, y1] = sec(u + 0.04);
      G.quad([-w, y + 0.12, z - 0.06], [w, y + 0.12, z - 0.06], [w, y1 + 0.12, z1 - 0.06], [-w, y1 + 0.12, z1 - 0.06]);
    }
    flap.add(new THREE.Mesh(G.buffer(), mat));
    void N;
    return mat;
  }
  seed(x, z) { return hash(x, z); }
}
void NEXT;
