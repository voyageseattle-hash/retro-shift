// TOPPLE RUN's moving pieces in NEXT GEN: the dominoes, the book, the crane's boom and the toy cars. What they do and when is
// all world/dominoes.js; these are only their bodies, put exactly where CLASSIC's would be.

import * as THREE from '../../../vendor/three.js';
import { M } from '../../world/shift.js';
import { patchNext } from '../shade.js';
import { Geo } from '../geo.js';
import { dominoShade } from './domino-shade.js';
import { toys, T, PAINT } from './kit.js';

const FLAT = Math.PI / 2;
const clamp01 = (x) => Math.max(0, Math.min(1, x));
const _m = new THREE.Matrix4();

// ------------------------------------------------------------------ a domino's material
// aP: pips on each half, a seed, and what it's made of (0 cast resin, 1 a striped slab, 2 a painted plank). aC: its colour.
const PARS = 'varying vec3 vL, vX, vY; flat varying vec4 vP4; flat varying vec3 vC3; uniform vec3 uDim;';
const BODY = (light) => `
  vec3 vw = normalize(cameraPosition - vWP);
  float rim = pow(1.0 - abs(dot(normalize(vWN + 1e-6), vw)), 3.0);
  vec2 p = vec2(vL.x, vL.y - uDim.y * 0.5);
  float aa = max(fwidth(p.x), fwidth(p.y)) + 0.004;
  float face = smoothstep(uDim.z * 0.5 - 0.03, uDim.z * 0.5 - 0.01, abs(vL.z));
  vec3 g = texture2D(uNoise, p * 0.09 + vP4.z * 7.0).rga;
  vec3 bx = (viewMatrix * vec4(vX, 0.0)).xyz, by = (viewMatrix * vec4(vY, 0.0)).xyz;
  vec3 col = vC3;
  nRough = 0.13; nMetal = 0.0;
  if (vP4.w > 1.5) {
    // a painted plank, the grain showing through and the paint rubbed off its edges
    float gr = texture2D(uNoise, vec2(p.x * 0.02, p.y * 0.55) + vP4.z).r, wear = smoothstep(0.52, 0.66, g.x + 0.25 * smoothstep(0.7, 0.0, min(uDim.x * 0.5 - abs(p.x), uDim.y * 0.5 - abs(p.y))));
    col = mix(col * (0.7 + 0.5 * gr), vec3(0.34, 0.17, 0.07) * (0.6 + 0.8 * gr), wear);
    nRough = 0.34 + 0.3 * wear;
  } else if (vP4.w > 0.5) {
    // the slabs right across a cut: black and yellow
    float f = fract((p.x + p.y) / 1.5), w = fwidth((p.x + p.y) / 1.5) + 1e-3;
    float s = smoothstep(0.0, w, f) * (1.0 - smoothstep(0.5, 0.5 + w, f));
    col = mix(vec3(0.015), col, s);
    nEmis += col * s * 0.45;
  } else {
    // cast resin: slow swirls of a deeper shade
    float sw = texture2D(uNoise, vec2(p.x * 0.05, p.y * 0.03) + vP4.z * 5.0 + g.x * 0.12).r;
    col *= 0.62 + 0.75 * smoothstep(0.35, 0.62, sw);
    float scr = smoothstep(0.60, 0.75, g.x);
    nRough += 0.16 * scr;
  }
  if (face > 0.0 && (vP4.w < 0.5 || vP4.w > 1.5)) {
    // a line routed round the face, a bar across it, a brass pin, and pips drilled out and filled with enamel
    vec2 e = abs(p) - (uDim.xy * 0.5 - 0.42);
    float ring = length(max(e + 0.25, 0.0)) + min(max(e.x, e.y) + 0.25, 0.0) - 0.25;
    float line = 1.0 - smoothstep(0.035, 0.035 + aa, abs(ring));
    float bar = (1.0 - smoothstep(0.075, 0.075 + aa, abs(p.y))) * step(abs(p.x), uDim.x * 0.40);
    vec2 cell = vec2(uDim.x * 0.27, uDim.y * 0.14);
    float hf = p.y > 0.0 ? 1.0 : -1.0, n = hf > 0.0 ? vP4.x : vP4.y;
    vec2 q = vec2(p.x, p.y - hf * uDim.y * 0.25), c = clamp(floor(q / cell + 0.5), -1.0, 1.0);
    float on = 0.0;
    if (c == vec2(0.0)) on = mod(n, 2.0);
    else if (c.x != 0.0 && c.y != 0.0) on = c.x * c.y > 0.0 ? step(1.5, n) : step(3.5, n);
    else if (c.y == 0.0) on = step(5.5, n);
    vec2 d = q - c * cell;
    float r = length(d), R = min(uDim.x * 0.095, 0.62);
    float pip = on * (1.0 - smoothstep(R - aa, R, r)) * face;
    float lip = on * smoothstep(R * 1.28, R * 1.05, r) * (1.0 - pip) * face;
    float pin = (1.0 - smoothstep(0.30, 0.30 + aa, length(p))) * face;
    float cut = max(line, bar) * face * (1.0 - pin);
    col = mix(col, vec3(0.62, 0.36, 0.12), cut * 0.9); nMetal = mix(nMetal, 1.0, cut); nRough = mix(nRough, 0.3, cut);
    col = mix(col, col * 0.3, lip);
    col = mix(col, vec3(0.80, 0.74, 0.62), pip);
    float flip = sign(vL.z);
    nBump += (bx * d.x + by * d.y) / R * pip * 0.55 - (bx * d.x + by * d.y) / R * lip * 0.4;
    col = mix(col, vec3(0.80, 0.45, 0.14), pin); nMetal = mix(nMetal, 1.0, pin); nRough = mix(nRough, 0.18, pin);
    nBump -= (bx * p.x + by * p.y) * 2.2 * pin;
    nEmis += vec3(${light.map((x) => x.toFixed(3)).join(',')}) * pip * (0.34 + 0.22 * smoothstep(R, 0.0, r));
  }
  diffuseColor.rgb = col;
  nEmis += vC3 * (0.05 + 0.30 * rim);`;

function dominoMaterial(L, mask, dim) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide });
  const light = { [M.R]: [1, 0.46, 0.26], [M.B]: [0.42, 0.78, 1], [M.BO]: [0.42, 0.78, 1] }[mask] || [1, 0.8, 0.5];
  patchNext(m, {
    per: L.per(mask), key: `domino${mask}`, neutral: mask === M.ALL, uniforms: { uDim: { value: new THREE.Vector3(...dim) } },
    vertPars: 'attribute vec4 aP; attribute vec3 aC; varying vec3 vL, vX, vY; flat varying vec4 vP4; flat varying vec3 vC3;',
    vert: 'vL = position; vP4 = aP; vC3 = aC; vX = normalize(mat3(modelMatrix) * instanceMatrix[0].xyz); vY = normalize(mat3(modelMatrix) * instanceMatrix[1].xyz);',
    pars: PARS, body: BODY(light),
  });
  L.extra.push({ mask, mat: m });
  return m;
}

// A slab standing on y = 0 with its edges rolled over: the bevels take the normals of the faces they join, so they shade round.
export function slabGeometry(w, h, t, b) {
  const G = new Geo();
  const X = w / 2, Y = h / 2, Z = t / 2, x = X - b, y = Y - b, z = Z - b;
  const v = (a, c, d) => [a, c + Y, d];
  for (const s of [-1, 1]) {
    const nx = [s, 0, 0], ny = [0, s, 0], nz = [0, 0, s];
    G.quad(v(s * X, -y, -z), v(s * X, -y, z), v(s * X, y, z), v(s * X, y, -z), nx);
    G.quad(v(-x, s * Y, -z), v(x, s * Y, -z), v(x, s * Y, z), v(-x, s * Y, z), ny);
    G.quad(v(-x, -y, s * Z), v(x, -y, s * Z), v(x, y, s * Z), v(-x, y, s * Z), nz);
    for (const q of [-1, 1]) {
      const my = [0, q, 0], mz = [0, 0, q];
      G.quad(v(s * X, q * y, -z), v(s * X, q * y, z), v(s * x, q * Y, z), v(s * x, q * Y, -z), [nx, nx, my, my]);
      G.quad(v(s * X, -y, q * z), v(s * X, y, q * z), v(s * x, y, q * Z), v(s * x, -y, q * Z), [nx, nx, mz, mz]);
      G.quad(v(-x, s * Y, q * z), v(x, s * Y, q * z), v(x, s * y, q * Z), v(-x, s * y, q * Z), [ny, ny, mz, mz]);
      for (const e of [-1, 1]) G.tri(v(s * X, q * y, e * z), v(s * x, q * Y, e * z), v(s * x, q * y, e * Z), [s * 0.577, q * 0.577, e * 0.577]);
    }
  }
  const P = new Float32Array(G.n * 3), N = new Float32Array(G.n * 3), S = 17;
  for (let k = 0; k < G.n; k++) {
    P.set(G.a.subarray(k * S, k * S + 3), k * 3);
    N.set(G.a.subarray(k * S + 3, k * S + 6), k * 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(N, 3));
  return g;
}

// An instanced lot of them. list: { pips, colour [r, g, b], kind }
export function dominoMesh(world, mask, dim, list) {
  const L = world.layers;
  const g = slabGeometry(...dim, Math.min(0.17, dim[2] * 0.22));
  const P = new Float32Array(list.length * 4), C = new Float32Array(list.length * 3);
  list.forEach((d, k) => {
    P.set([d.pips[0], d.pips[1], (k * 0.618034) % 1, d.kind || 0], k * 4);
    C.set(d.colour, k * 3);
  });
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(P, 4));
  g.setAttribute('aC', new THREE.InstancedBufferAttribute(C, 3));
  const o = new THREE.InstancedMesh(g, dominoMaterial(L, mask, dim), list.length);
  o.frustumCulled = false;
  o.castShadow = o.receiveShadow = true;
  o.userData.mask = mask;
  o.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  L.meshes.push(o);
  return o;
}

// The matrix that puts a slab where dominoes.js write() draws domino d, leaning `ang` toward `dir`.
export function lean(d, ang, dir, out) {
  const cs = Math.cos(ang), sn = Math.sin(ang);
  const q = d.keep ? 1 : 1 - 0.86 * clamp01((ang - 1.05) / (FLAT - 1.05));
  const ch = (dir * d.t) / 2;
  const F = ch * (1 - q * cs), y = ch * dir * q * sn;
  // (its x runs the other way to CLASSIC's `a`, to keep the axes right-handed; a domino is the same either way round)
  return out.set(
    d.fz, d.fx * dir * sn, d.fx * q * cs, d.x + d.fx * F,
    0, cs, -dir * q * sn, d.y + y,
    -d.fx, d.fz * dir * sn, d.fz * q * cs, d.z + d.fz * F,
    0, 0, 0, 1,
  );
}

export const TONE = {
  red: [[0.60, 0.014, 0.020], [0.46, 0.010, 0.026], [0.70, 0.045, 0.020]],
  blue: [[0.010, 0.085, 0.58], [0.008, 0.05, 0.42], [0.012, 0.16, 0.66]],
};

class NextBatch {
  constructor(world, mask, list) {
    this.next = true;
    this.list = list;
    this.fp = new Float32Array(list.length * 24); // (the slabs' corners, for the pieces they break into)
    const d0 = list[0];
    const tones = mask === M.R ? TONE.red : TONE.blue;
    list.forEach((d, k) => { d.batch = this; d.slot = k; });
    this.mesh = dominoMesh(world, mask, [d0.w, d0.h, d0.t], list.map((d, k) => ({
      pips: d.pips, kind: d.slab ? 1 : d.plank ? 2 : 0,
      colour: d.slab ? [0.85, 0.46, 0.03] : d.plank ? (k % 2 ? [0.72, 0.13, 0.20] : [0.80, 0.43, 0.04]) : tones[(k * 7) % 3],
    })));
    world.group.add(this.mesh, dominoShade(world, mask, [d0.w, d0.h, d0.t], this.mesh));
  }
  write(d, ang, dir) {
    lean(d, ang, dir, _m);
    if (d.slab) {
      const v = new THREE.Vector3();
      let k = 0;
      for (const a of [-d.w / 2, d.w / 2]) for (const b of [0, d.h]) for (const c of [-d.t / 2, d.t / 2]) v.set(a, b, c).applyMatrix4(_m).toArray(this.fp, d.slot * 24 + 3 * k++);
    }
    if (d.gone) _m.makeScale(0, 0, 0);
    this.mesh.setMatrixAt(d.slot, _m);
    this.dirty = true;
  }
  flush() {
    if (!this.dirty) return;
    this.dirty = false;
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

// The book: one great board that falls across the gap, open at a picture.
class NextBook {
  constructor(world, d) {
    this.next = true;
    this.d = d;
    d.batch = this;
    d.slot = 0;
    const K = toys(world);
    this.mesh = K.mesh(M.ALL, (G) => {
      const { w, h, t } = d;
      G.mat(PAINT.wine, 0.45, 0, 0, T.FELT);
      G.box(0, h / 2, t * 0.32, w, h, t * 0.34, 0, 0.12); // the cover
      G.mat(PAINT.brass, 0.25, 1, 0, T.METAL);
      for (const s of [-1, 1]) for (const y of [0.7, h - 0.7]) G.box(s * (w / 2 - 0.7), y, t * 0.32, 1.5, 1.5, t * 0.38, 0, 0.1);
      G.mat(PAINT.white, 0.85, 0, 0, T.CARD, 0.02, 0.3);
      for (const s of [-1, 1]) for (let k = 0; k < 4; k++) G.box(s * (w / 4 - 0.05), h / 2, t * (0.12 - k * 0.14), w / 2 - 0.9 - k * 0.12, h - 0.9 - k * 0.1, t * 0.13, 0, 0.03);
    });
    const page = new THREE.Mesh(new THREE.PlaneGeometry(d.w - 1.5, d.h - 1.5), printed(world, pageTexture()));
    page.rotation.y = Math.PI;
    page.position.set(0, d.h / 2, -d.t / 2 - 0.01);
    page.receiveShadow = true;
    const front = new THREE.Mesh(new THREE.PlaneGeometry(d.w - 0.3, d.h - 0.3), printed(world, coverTexture(d.w / d.h), 0.4));
    front.position.set(0, d.h / 2, d.t * 0.49 + 0.015);
    front.receiveShadow = true;
    this.mesh.add(page, front);
    this.mesh.matrixAutoUpdate = false;
    this.mesh.frustumCulled = false;
    world.group.add(this.mesh);
  }
  write(d, ang, dir) {
    lean(d, ang, dir, this.mesh.matrix);
    this.mesh.matrixWorldNeedsUpdate = true;
  }
  flush() {}
}
let PAGE = null;
function pageTexture() {
  if (PAGE) return PAGE;
  const c = document.createElement('canvas');
  c.width = 1536;
  c.height = 576;
  const g = c.getContext('2d');
  const R = (x, y, w, h, f) => { g.fillStyle = f; g.fillRect(x, y, w, h); };
  R(0, 0, 1536, 576, '#efe2c4');
  // left page: the picture. A hill, a sun, a castle, and dominoes marching up to it
  g.save();
  g.beginPath();
  g.rect(40, 40, 690, 496);
  g.clip();
  const sky = g.createLinearGradient(0, 40, 0, 536);
  sky.addColorStop(0, '#2b5fb8');
  sky.addColorStop(1, '#f6b26a');
  R(40, 40, 690, 496, sky);
  const disc = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  disc(560, 230, 84, '#ffe08a');
  disc(560, 230, 62, '#fff2bf');
  disc(180, 760, 380, '#2f8f62');
  disc(620, 800, 400, '#246f50');
  g.fillStyle = '#b8323a';
  for (const [x, y, w, h] of [[250, 250, 150, 150], [225, 205, 46, 195], [378, 205, 46, 195], [300, 180, 50, 90]]) {
    g.fillRect(x, y, w, h);
    g.beginPath();
    g.moveTo(x - 8, y);
    g.lineTo(x + w / 2, y - Math.min(w, 60) * 1.1);
    g.lineTo(x + w + 8, y);
    g.fill();
  }
  disc(325, 372, 26, '#3a1420');
  for (let k = 0; k < 8; k++) {
    g.save();
    g.translate(430 + k * 38, 470 - Math.sin(k * 0.5) * 24);
    g.rotate(k < 3 ? -1.1 + k * 0.35 : 0);
    R(-9, -62, 18, 62, k % 2 ? '#1f4fd0' : '#d8342e');
    disc(0, -45, 4, '#fff');
    disc(0, -17, 4, '#fff');
    R(-7, -32, 14, 2, '#fff');
    g.restore();
  }
  g.restore();
  g.strokeStyle = '#7a4a24';
  g.lineWidth = 6;
  g.strokeRect(40, 40, 690, 496);
  // right page: the story
  g.fillStyle = '#4a2416';
  g.font = "64px Georgia, serif";
  g.fillText('The Longest Row', 826, 120);
  g.font = "34px Georgia, serif";
  ['They stood them up from wall to wall,', 'a red, a blue, a red, a blue,', 'and no one dared to breathe at all', 'until the last of them was through.', '', 'Then someone sneezed.'].forEach((t, k) => g.fillText(t, 830, 200 + k * 54));
  g.font = "26px Georgia, serif";
  g.fillText('14', 380, 566);
  g.fillText('15', 1140, 552);
  // the gutter's shade
  const gu = g.createLinearGradient(690, 0, 846, 0);
  gu.addColorStop(0, 'rgba(60,30,10,0)');
  gu.addColorStop(0.5, 'rgba(60,30,10,0.75)');
  gu.addColorStop(1, 'rgba(60,30,10,0)');
  R(690, 0, 156, 576, gu);
  PAGE = new THREE.CanvasTexture(c);
  PAGE.colorSpace = THREE.SRGBColorSpace;
  PAGE.anisotropy = 8;
  PAGE.userData.shared = true;
  return PAGE;
}
// its cover: cloth, stamped in gold
let COVER = null;
function coverTexture(aspect) {
  if (COVER) return COVER;
  const c = document.createElement('canvas'), H = 512, W = Math.round(H * aspect);
  c.width = W;
  c.height = H;
  const g = c.getContext('2d'), gold = '#e2ae52';
  g.fillStyle = '#6d1023';
  g.fillRect(0, 0, W, H);
  g.fillStyle = '#4c0a19';
  g.fillRect(W / 2 - 34, 0, 68, H);
  g.strokeStyle = g.fillStyle = gold;
  for (const x0 of [0, W / 2]) {
    g.lineWidth = 7;
    g.strokeRect(x0 + 50, 36, W / 2 - 100, H - 72);
    g.lineWidth = 2;
    g.strokeRect(x0 + 64, 50, W / 2 - 128, H - 100);
  }
  // front board: the title over a row going down
  g.textAlign = 'center';
  g.font = 'bold 74px Georgia, serif';
  g.fillText('The Longest', W * 0.75, 150);
  g.fillText('Row', W * 0.75, 226);
  const row = (x, y, n, s) => { for (let k = 0; k < n; k++) { g.save(); g.translate(x + (k - n / 2) * s * 0.62, y); g.rotate(k < n - 3 ? 0 : (k - n + 4) * 0.33); g.lineWidth = 4; g.strokeRect(-s * 0.16, -s, s * 0.32, s); g.beginPath(); g.moveTo(-s * 0.16, -s / 2); g.lineTo(s * 0.16, -s / 2); g.stroke(); for (const v of [0.25, 0.75]) { g.beginPath(); g.arc(0, -s * v, s * 0.05, 0, 7); g.fill(); } g.restore(); } };
  row(W * 0.75, 420, 7, 84);
  // back board: one domino
  g.save();
  g.translate(W * 0.25, H / 2);
  g.rotate(-0.3);
  g.lineWidth = 8;
  g.strokeRect(-70, -130, 140, 260);
  g.fillRect(-58, -4, 116, 8);
  for (const [x, y] of [[-34, -100], [34, -100], [0, -66], [-34, -32], [34, -32], [-34, 34], [34, 100], [0, 66]]) { g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); }
  g.restore();
  COVER = new THREE.CanvasTexture(c);
  COVER.colorSpace = THREE.SRGBColorSpace;
  COVER.anisotropy = 8;
  COVER.userData.shared = true;
  return COVER;
}
function printed(world, map, roughness = 0.75) {
  const m = new THREE.MeshStandardMaterial({ map, roughness, side: THREE.DoubleSide });
  patchNext(m, { per: world.layers.per(M.ALL), key: 'bookpage', neutral: true, body: 'nEmis += diffuseColor.rgb * 0.06;' });
  world.layers.extra.push({ mask: M.ALL, mat: m });
  return m;
}

export function nextBatches(world, all) {
  const groups = new Map(), out = [];
  for (const d of all) {
    if (d.run.book) { out.push(new NextBook(world, d)); continue; }
    const key = `${d.mask}|${d.w.toFixed(2)}|${d.h}|${d.t}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(d);
  }
  for (const list of groups.values()) out.push(new NextBatch(world, list[0].mask, list));
  return out;
}

// ------------------------------------------------------------------ a toy car, die-cast, wound up by a key in its back
// Nose along +z, wheels on y = 0, in the box CLASSIC's fills (that's what you hit).
export function nextCar(world, mask, k) {
  return toys(world).mesh(mask, (G, W) => {
    const paint = [W.paint, 0.12, 0, 0, T.PLASTIC, k * 0.2];
    G.mat(...paint);
    G.box(0, 1.55, 0, 4.1, 1.15, 8.7, 0, 0.42);
    G.box(0, 2.1, 2.9, 3.5, 0.5, 2.7, 0, 0.22); // bonnet
    G.box(0, 2.05, -3.4, 3.6, 0.45, 1.8, 0, 0.2);
    G.box(0, 3.62, -0.5, 2.9, 0.2, 2.6, 0, 0.09); // roof
    G.mat([0.01, 0.012, 0.016], 0.04, 0.3, 0, T.PLASTIC);
    G.prism(0, -0.5, [[1.7, -1.9], [1.7, 1.9], [-1.7, 1.9], [-1.7, -1.9]], 2.1, 3.56, { s0: 1, s1: 0.8 });
    G.mat(...paint);
    for (const s of [-1, 1]) for (const [a, b] of [[1.9, 1.52], [-1.9, -1.52], [0, 0]]) G.beam([s * 1.68, 2.1, a - 0.5], [s * 1.38, 3.6, b - 0.5], 0.09, 0.12);
    // a pale stripe over the bonnet and the roof
    G.mat(PAINT.white, 0.2, 0, 0, T.PLASTIC);
    G.box(0, 2.37, 2.9, 0.8, 0.04, 2.5, 0, 0.01);
    G.box(0, 3.74, -0.5, 0.8, 0.04, 2.4, 0, 0.01);
    G.mat(PAINT.chrome, 0.1, 1, 0, T.METAL);
    G.box(0, 1.15, 4.42, 4.0, 0.42, 0.24, 0, 0.1);
    G.box(0, 1.15, -4.42, 4.0, 0.42, 0.24, 0, 0.1);
    for (let q = -2; q <= 2; q++) G.box(q * 0.3, 1.72, 4.36, 0.1, 0.5, 0.12, 0, 0.02);
    for (const s of [-1, 1]) G.lathe([s * 1.35, 1.75, 4.3], [[0.5, 0], [0.52, 0.12], [0.4, 0.16]], { axis: [0, 0, 1], n: 18 });
    G.mat(W.hot, 0.2, 0, 2.0, T.LAMP);
    for (const s of [-1, 1]) G.lathe([s * 1.35, 1.75, 4.3], [[0.4, 0.14], [0.24, 0.22], [0, 0.24]], { axis: [0, 0, 1], n: 18 });
    G.mat(W.light, 0.3, 0, 1.8, T.LAMP);
    for (const s of [-1, 1]) G.box(s * 1.45, 1.75, -4.36, 0.8, 0.34, 0.1, 0, 0.03);
    for (const s of [-1, 1]) for (const z of [-2.9, 2.9]) {
      G.mat(...paint);
      G.lathe([s * 2.02, 1.1, z], [[1.32, -0.35], [1.36, 0.1], [1.22, 0.16]], { axis: [s, 0, 0], n: 20, from: 0, arc: Math.PI * 2 });
      G.mat(PAINT.black, 0.75, 0, 0, T.RUBBER);
      G.lathe([s * 1.55, 1.1, z], [[0.7, 0], [1.02, 0.04], [1.1, 0.16], [1.1, 0.56], [1.02, 0.68], [0.72, 0.7]], { axis: [s, 0, 0], n: 24 });
      G.mat(PAINT.chrome, 0.12, 1, 0, T.METAL);
      G.lathe([s * 1.55, 1.1, z], [[0.72, 0.62], [0.6, 0.56], [0.26, 0.6], [0.2, 0.72], [0, 0.74]], { axis: [s, 0, 0], n: 20 });
    }
    // the key
    G.mat(PAINT.brass, 0.18, 1, 0, T.METAL);
    G.tube([[0, 1.6, -4.4], [0, 1.6, -5.6]], 0.16, { n: 10 });
    for (const s of [-1, 1]) G.tube(Array.from({ length: 14 }, (_, q) => [0, 1.6 + s * 0.62 + Math.sin((q / 14) * 6.2832) * 0.55, -5.75 + Math.cos((q / 14) * 6.2832) * 0.5]), 0.15, { n: 8, closed: true });
  });
}

// ------------------------------------------------------------------ the crane's boom: five tubes that slide out of each other
export class NextCrane {
  constructor(world) {
    const K = toys(world), g = world.group;
    const add = (fill) => { const m = K.mesh(M.ALL, fill); m.frustumCulled = false; g.add(m); return m; };
    // (built one metre long and drawn out to reach)
    this.boom = add((G) => {
      for (let k = 0; k < 5; k++) {
        const r = 1.0 - k * 0.15, a = k / 5, b = (k + 1) / 5;
        G.mat(k % 2 ? PAINT.cream : PAINT.yellow, 0.25, 0, 0, T.PLASTIC, k * 0.2);
        G.beam([0, 0, a], [0, 0, b], r, r * 1.15);
        G.mat(PAINT.steel, 0.2, 1, 0, T.METAL);
        G.beam([0, 0, b - 0.012], [0, 0, b], r * 1.12, r * 1.27);
      }
    });
    this.back = add((G) => {
      G.mat(PAINT.yellow, 0.25, 0, 0, T.PLASTIC);
      G.beam([0, 0, 1], [0, 0, -9], 0.8, 0.9);
      G.mat(PAINT.cherry.map((x) => x * 0.8), 0.35, 0, 0, T.PLASTIC);
      G.box(0, -0.8, -8.2, 3.6, 3.4, 2.8, 0, 0.3);
      G.mat(PAINT.steel, 0.25, 1, 0, T.METAL);
      G.beam([-1.2, 0, 0.6], [0, 8, 0], 0.22);
      G.beam([1.2, 0, 0.6], [0, 8, 0], 0.22);
      G.beam([0, 0.6, -7], [0, 8, 0], 0.12);
      G.lathe([-0.35, 8, 0], [[0.3, 0], [0.8, 0.05], [0.6, 0.35], [0.8, 0.65], [0.3, 0.7]], { axis: [1, 0, 0], n: 18 });
    });
    const rope = (G) => { G.mat([0.09, 0.09, 0.10], 0.45, 1, 0, T.METAL); G.tube([[0, 0, 0], [0, 0, 1]], 0.13, { n: 6 }); };
    this.stay = add(rope);
    this.cable = add(rope);
    this.hook = add((G) => {
      G.mat(PAINT.cherry, 0.2, 0, 0, T.PLASTIC);
      G.box(0, 1.5, 0, 1.5, 1.7, 1.1, 0, 0.25);
      G.mat(PAINT.chrome, 0.12, 1, 0, T.METAL);
      G.tube(Array.from({ length: 15 }, (_, k) => { const a = 1.9 - (k / 14) * 4.6; return [Math.cos(a) * 0.95, -0.35 + Math.sin(a) * 0.95, 0]; }), 0.24, { n: 8 });
      G.mat(PAINT.steel, 0.2, 1, 0, T.METAL);
      G.lathe([-0.8, 1.5, 0], [[0, -0.06], [0.42, 0], [0.42, 1.6], [0, 1.66]], { axis: [1, 0, 0], n: 16 });
    });
    this.a = new THREE.Vector3();
    this.b = new THREE.Vector3();
  }
  // o spans from a to b
  span(o, a, b) {
    o.position.copy(a);
    o.up.set(0, 1, 0);
    if (Math.abs(b.x - a.x) + Math.abs(b.z - a.z) < 1e-3) o.up.set(1, 0, 0);
    o.lookAt(b);
    o.scale.set(1, 1, Math.max(0.01, a.distanceTo(b)));
  }
  // C: the crane (its foot, and `tip`, where the hook is); top: the height the boom turns at.
  aim(C, top) {
    const { a, b } = this, end = new THREE.Vector3(C.tip.x, top + 3, C.tip.z);
    this.span(this.boom, a.set(C.x, top, C.z), end);
    this.span(this.stay, b.set(C.x, top + 8, C.z), end);
    this.span(this.cable, end, C.tip);
    this.hook.position.copy(C.tip);
    this.back.position.copy(a);
    this.back.rotation.y = this.hook.rotation.y = Math.atan2(C.tip.x - C.x, C.tip.z - C.z);
  }
}
