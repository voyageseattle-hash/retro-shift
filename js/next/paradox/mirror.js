// MIRROR HOUSE in NEXT GEN (what each entry does: next/courses.js): a travelling palace of mirrors under a canvas big top.
// The red half of the show is lacquer and gilt, the blue half midnight enamel and silver. world/mirrors.js still lays the
// glass out and draws what's in it; at each piece it puts up it asks `house` here for a solid one instead of its lines.

import * as THREE from '../../../vendor/three.js';
import { M, colorForMask } from '../../world/shift.js';
import { WAVE } from '../../world/fx.js';
import { ACCESS } from '../../core/access.js';
import { mulberry32 } from '../../core/util.js';
import { NEXT, KIND, SKY_GLSL, patchNext } from '../shade.js';
import { LOOK, arr, redTower, blueTower } from '../geo.js';
import { worldOf } from '../layers.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const TAU = Math.PI * 2;

// What each half of the show is made of.
const SHOW = {
  red: { lacquer: [0.30, 0.012, 0.016], pad: [0.42, 0.016, 0.03], gilt: [0.95, 0.36, 0.13], jewel: [1, 0.12, 0.05], bulb: [1, 0.40, 0.12] },
  blue: { lacquer: [0.010, 0.045, 0.20], pad: [0.012, 0.085, 0.42], gilt: [0.62, 0.74, 0.88], jewel: [0.05, 0.42, 1], bulb: [0.30, 0.66, 1] },
  both: { lacquer: [0.12, 0.02, 0.2], pad: [0.2, 0.03, 0.36], gilt: [0.7, 0.55, 0.9], jewel: [0.6, 0.12, 1], bulb: [0.8, 0.5, 1] },
  all: { lacquer: [0.07, 0.06, 0.09], pad: [0.16, 0.13, 0.2], gilt: [0.75, 0.66, 0.58], jewel: [0.9, 0.8, 1], bulb: [1, 0.9, 0.85] },
};
const show = (mask) => SHOW[worldOf(mask)];

// Where the ball hangs and how it has turned: the road and the ground catch its spots of light.
const BALL = { uBall: { value: new THREE.Vector4(0, 0, 0, 30) }, uTurn: { value: 0 } };
const SPOTS = `
  uniform vec4 uBall; uniform float uTurn;
  // the mirror ball's light, one soft square from each of its tiles, turning slowly over everything
  float ballSpots(vec3 p){
    vec3 d = p - uBall.xyz;
    vec2 a = vec2((atan(d.z, d.x) + uTurn) * 26.0, atan(length(d.xz), -d.y) * 26.0);
    vec2 id = floor(a), f = abs(fract(a) - 0.5);
    float r = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
    float w = max(fwidth(a.y), 0.02);
    return step(0.80, r) * smoothstep(0.20 + w, 0.12, max(f.x, f.y)) * (0.4 + 0.6 * fract(r * 71.0)) * smoothstep(0.9, 0.3, w);
  }`;

// ------------------------------------------------------------------ helpers
// (points along a, up and out of a wall: a frame to build on)
const lift = (p, d) => V(p.x, p.y + d, p.z);
function sweepBetween(G, a, b, s, t, sec, base, looks) {
  G.sweep([a, b].map((p) => ({ p: arr(p), s: arr(s), t: arr(t) })), sec, { base, looks });
}
const rectSec = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
// a picture frame's section: [out of the wall, away from the picture], ogee-ish
const MOULD = [[-0.1, 0], [0.16, 0], [0.24, 0.09], [0.2, 0.2], [0.34, 0.3], [0.38, 0.44], [0.26, 0.56], [-0.1, 0.56]];

// ------------------------------------------------------------------ marquee bulbs: glass globes with a hot filament
const BULB_VERT = `
  #include <clipping_planes_pars_vertex>
  attribute float aSeq; uniform float uPx;
  varying float vSeq, vCov, vSize; varying vec3 vWP;
  void main(){
    vSeq = aSeq;
    vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz;
    vec4 mvPosition = viewMatrix * w;
    gl_Position = projectionMatrix * mvPosition;
    float want = uPx * 0.36 / max(-mvPosition.z, 0.1);
    gl_PointSize = clamp(want, 1.5, 34.0); vSize = gl_PointSize;
    // (too small for a pixel, it covers only part of one)
    vCov = min(1.0, want / 1.5); vCov *= vCov;
    #include <clipping_planes_vertex>
  }`;
const BULB_FRAG = `
  #include <clipping_planes_pars_fragment>
  uniform vec3 uCol, uWaveC; uniform float uTime, uCalm, uFrom, uTo, uLv, uWaveR;
  varying float vSeq, vCov, vSize; varying vec3 vWP;
  void main(){
    #include <clipping_planes_fragment>
    float lv = mix(uFrom, uTo, step(distance(vWP, uWaveC), uWaveR)) * uLv;
    if (lv < 0.5) discard;
    vec2 q = gl_PointCoord * 2.0 - 1.0;
    float r = length(q);
    if (r > 1.0) discard;
    float lit = smoothstep(0.45, 0.75, fract(vSeq * 0.25 - uTime * 1.3));
    float on = mix(0.30 + 0.70 * lit, 0.7, uCalm);
    float heart = exp(-r * r * 5.0), glint = smoothstep(0.30, 0.10, distance(q, vec2(-0.35, -0.42))) * 0.5;
    vec3 c = uCol * (0.35 + 0.9 * (1.0 - r) + 1.6 * heart) * on + vec3(1.0, 0.95, 0.9) * (heart * 0.7 * on + glint * 0.3);
    float edge = smoothstep(1.0, 1.0 - 2.5 / vSize, r);
    gl_FragColor = vec4(c, vCov * mix(1.0, edge, step(4.0, vSize)));
  }`;

class Bulbs {
  constructor(L) {
    this.L = L;
    this.sets = new Map();
    this.px = { value: 720 };
    this.calm = { value: 0 };
    this.n = 0;
  }
  run(a, b, mask, gap = 1.3) {
    gap *= 1.15;
    let S = this.sets.get(mask);
    if (!S) this.sets.set(mask, (S = { p: [], q: [] }));
    const n = Math.max(1, Math.round(a.distanceTo(b) / gap));
    for (let k = 0; k < n; k++) {
      S.p.push(a.x + ((b.x - a.x) * k) / n, a.y + ((b.y - a.y) * k) / n, a.z + ((b.z - a.z) * k) / n);
      S.q.push(this.n++);
    }
  }
  build(group) {
    for (const [mask, S] of this.sets) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3));
      g.setAttribute('aSeq', new THREE.Float32BufferAttribute(S.q, 1));
      const m = new THREE.ShaderMaterial({
        vertexShader: BULB_VERT, fragmentShader: BULB_FRAG, transparent: true, depthWrite: false, clipping: true, fog: false,
        uniforms: { ...WAVE, ...this.L.per(mask), uTime: NEXT.uTime, uCol: { value: V(...show(mask).bulb) }, uPx: this.px, uCalm: this.calm },
      });
      const o = new THREE.Points(g, m);
      o.frustumCulled = false;
      o.renderOrder = 4;
      group.add(o);
    }
  }
}

// ------------------------------------------------------------------ the mirror ball
function mirrorBall(world, r) {
  const group = new THREE.Group();
  const P = [], N = [], S = [];
  const rnd = mulberry32(99);
  const rows = 30;
  const at = (ph, th, q) => [Math.sin(ph) * Math.cos(th) * q, Math.cos(ph) * q, Math.sin(ph) * Math.sin(th) * q];
  for (let i = 0; i < rows; i++) {
    const p0 = ((i + 0.05) / rows) * Math.PI, p1 = ((i + 0.95) / rows) * Math.PI;
    const n = Math.max(6, Math.round(Math.sin(((i + 0.5) / rows) * Math.PI) * rows * 2));
    for (let k = 0; k < n; k++) {
      const t0 = ((k + 0.05) / n) * TAU, t1 = ((k + 0.95) / n) * TAU;
      const q = [at(p0, t0, r), at(p0, t1, r), at(p1, t1, r), at(p1, t0, r)];
      // (each tile is set a hair off true, which is what makes a ball glitter)
      const nn = V(...at((p0 + p1) / 2, (t0 + t1) / 2, 1)).add(V(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).multiplyScalar(0.16)).normalize();
      const s = rnd();
      for (const j of [0, 1, 2, 0, 2, 3]) {
        P.push(...q[j]);
        N.push(nn.x, nn.y, nn.z);
        S.push(s);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aS', new THREE.Float32BufferAttribute(S, 1));
  const L = world.layers;
  const tiles = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.04, metalness: 1, side: THREE.DoubleSide });
  patchNext(tiles, { per: L.per(M.ALL), key: 'mirrorball', neutral: true, vertPars: 'attribute float aS; flat varying float vS;', vert: 'vS = aS;', pars: 'flat varying float vS;', body: `
    vec3 r0 = reflect(normalize(vWP - cameraPosition), normalize(vWN));
    // the house in the glass: light and dark a tile at a time, and now and then a lamp dead on
    float k = fract(vS * 13.7 + r0.x * 1.3 + r0.y * 0.9);
    diffuseColor.rgb = vec3(0.45 + 0.5 * k);
    float hit = pow(max(0.0, sin(vS * 6.2832 + uTime * (0.35 + vS * 0.9))), 40.0);
    vec3 side = mix(vec3(1.0, 0.20, 0.08), vec3(0.10, 0.45, 1.0), step(0.5, fract(vS * 7.3)));
    side = side * (uSunW > uMoonW + 0.5 ? vec3(1.0, 0.4, 0.3) : vec3(1.0));
    nEmis += side * (0.10 + 0.35 * k * k) + (side + 0.6) * hit * 2.2;` });
  const ball = new THREE.Mesh(g, tiles);
  const core = new THREE.Mesh(new THREE.SphereGeometry(r * 0.975, 40, 20), new THREE.MeshStandardMaterial({ color: 0x050308, roughness: 0.6, metalness: 0.5 }));
  patchNext(core.material, { per: L.per(M.ALL), key: 'mirrorballcore' });
  // shafts of light out of it, soft at the edges and gone before they reach the road
  const bp = [], bc = [], bk = [];
  for (let k = 0; k < 14; k++) {
    const d = V(...at(Math.PI * (0.58 + 0.27 * rnd()), (k / 14) * TAU + rnd() * 0.25, 1));
    const len = 210 + rnd() * 150, wide = 9 + rnd() * 9;
    for (const q of [[0, -1], [1, -1], [1, 1], [0, -1], [1, 1], [0, 1]]) {
      bp.push(d.x, d.y, d.z);
      bc.push(q[0] * len + r * 0.98, q[1] * (0.6 + q[0] * wide), q[0], q[1]);
      bk.push(k % 2);
    }
  }
  const bg = new THREE.BufferGeometry();
  bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3));
  bg.setAttribute('aC', new THREE.Float32BufferAttribute(bc, 4));
  bg.setAttribute('aK', new THREE.Float32BufferAttribute(bk, 1));
  const beams = new THREE.Mesh(bg, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, clipping: true, fog: false,
    uniforms: { uSunW: NEXT.uSunW, uMoonW: NEXT.uMoonW },
    vertexShader: `#include <clipping_planes_pars_vertex>
      attribute vec4 aC; attribute float aK; varying vec3 vC;
      void main(){ vec3 o = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz; vec3 d = normalize(mat3(modelMatrix) * position);
        vec3 p = o + d * aC.x; vec3 s = normalize(cross(d, cameraPosition - p)); p += s * aC.y;
        vC = vec3(aC.zw, aK); vec4 mvPosition = viewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
      }`,
    fragmentShader: `#include <clipping_planes_pars_fragment>
      varying vec3 vC; uniform float uSunW, uMoonW;
      void main(){
        #include <clipping_planes_fragment>
        vec3 c = mix(vec3(1.0, 0.16, 0.05) * uSunW, vec3(0.06, 0.34, 1.0) * uMoonW, step(0.5, vC.z));
        float e = max(0.0, 1.0 - vC.y * vC.y), far = 1.0 - clamp(vC.x, 0.0, 1.0); // (a smoothing sample off the edge of a thin beam reads far outside it)
        gl_FragColor = vec4(c * e * e * far * far * 0.16, 1.0);
      }`,
  }));
  beams.frustumCulled = false;
  beams.renderOrder = 3;
  group.add(core, ball, beams);
  return group;
}

// ------------------------------------------------------------------ what stands in for world/mirrorart.js's HouseArt
class Show {
  constructor(world) {
    this.world = world;
    this.group = new THREE.Group();
    this.bulbs = new Bulbs(world.layers);
    world.group.add(this.group);
  }
  finish(world, at, r) {
    this.bulbs.build(this.group);
    this.ball = mirrorBall(world, r);
    this.ball.position.copy(at);
    this.group.add(this.ball);
    BALL.uBall.value.set(at.x, at.y, at.z, r);
  }
  update(dt, t, mode, instant, px) {
    if (px) this.bulbs.px.value = px;
    this.bulbs.calm.value = ACCESS.calm ? 1 : 0;
    const turn = t * (ACCESS.calm ? 0.02 : 0.07);
    if (this.ball) this.ball.rotation.y = turn;
    BALL.uTurn.value = turn;
  }
}

// ------------------------------------------------------------------ the canvas
function clothMaterial(L, mask) {
  const red = worldOf(mask) === 'red';
  const m = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0, side: THREE.DoubleSide });
  patchNext(m, { per: L.per(mask), key: `canvas${mask}`, vertPars: 'attribute vec3 aC; varying vec3 vC;', vert: 'vC = aC;', pars: 'varying vec3 vC;', envK: '0.35', body: `
    // vC: across the gore (0 to 1), metres down it from the peak, metres across it here
    float edge = min(vC.x, 1.0 - vC.x) * vC.z;
    float n = texture2D(uNoise, vec2(vC.x * vC.z * 0.05, vC.y * 0.011)).r;
    float fine = texture2D(uNoise, vec2(vC.x * vC.z, vC.y) * 0.31).r;
    vec3 dye = ${red ? 'vec3(0.62, 0.018, 0.030)' : 'vec3(0.012, 0.10, 0.60)'};
    vec3 cream = ${red ? 'vec3(0.95, 0.46, 0.22)' : 'vec3(0.40, 0.68, 0.95)'};
    float px = fwidth(edge) + 1e-3;
    // a pale stripe down the middle of each gore, piping at its seams, stitched bands across
    float pale = smoothstep(0.17 + px / vC.z, 0.17, abs(vC.x - 0.5));
    float pipe = 1.0 - smoothstep(0.35, 0.35 + px, edge);
    float band = fract(vC.y / 42.0), seam = 1.0 - smoothstep(0.0, 0.006 + px / 42.0, min(band, 1.0 - band));
    vec3 c = mix(dye, cream, pale * 0.62) * (0.62 + 0.6 * n) * (0.9 + 0.2 * fine);
    c *= 1.0 - 0.45 * seam;
    c = mix(c, cream * 0.8, pipe);
    diffuseColor.rgb = c;
    nRough = 0.42 + 0.3 * fine;
    // the wind in it
    float fold = sin(vC.x * 12.566 + n * 7.0) * 0.16 + (n - 0.5) * 0.5 + 0.05 * sin(vC.y * 0.16 - uTime * 0.9 + vC.x * 5.0);
    vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), normalize(vWN)) + 1e-4);
    nBump += (viewMatrix * vec4(T, 0.0)).xyz * fold;
    // daylight (and moonlight) coming through it, warmest where the sun stands behind
    vec3 vd = normalize(vWP - cameraPosition);
    float s = max(dot(vd, uSunDir), 0.0) * uSunW, mo = max(dot(vd, uMoonDir), 0.0) * uMoonW;
    float through = 0.17 + ${red ? '0.75 * pow(s, 3.0) + 0.10 * pow(mo, 3.0)' : '0.55 * pow(mo, 3.0) + 0.10 * pow(s, 3.0)'};
    nEmis += c * through * (0.75 + 0.5 * n + fold * 0.5);` });
  L.extra.push({ mask, mat: m });
  return m;
}

function bigTop(world, L, main, art) {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < main.N; i++) {
    x0 = Math.min(x0, main.px[i]); x1 = Math.max(x1, main.px[i]);
    z0 = Math.min(z0, main.pz[i]); z1 = Math.max(z1, main.pz[i]);
  }
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, rx = (x1 - x0) / 2 + 190, rz = (z1 - z0) / 2 + 190;
  const eave = world.maxY + 46, peak = world.maxY + 250, floor = world.floorY;
  world.bigTop = { cx, cz, rx, rz };
  const GORES = 72, SEG = 16, ACROSS = 6;
  const at = (k, f) => {
    const a = (k / GORES) * TAU, r = 0.03 + 0.97 * f;
    // (the canvas hangs between its ropes)
    const u = k - Math.floor(k), sag = 4 * u * (1 - u) * (1.2 + 5.5 * f);
    return V(cx + Math.cos(a) * rx * r, eave + (peak - eave) * (1 - f) ** 2.3 - sag, cz + Math.sin(a) * rz * r);
  };
  const cloth = new Map([[M.R, { p: [], n: [], c: [] }], [M.B, { p: [], n: [], c: [] }]]);
  const n0 = V(), e1 = V(), e2 = V();
  const normal = (k, f, u) => {
    const h = 0.02, a = at(k + Math.min(u, 0.97), f), b = at(k + Math.min(u, 0.97) + h, f), c = at(k + Math.min(u, 0.97), Math.min(1, f + 0.01)), d = at(k + Math.min(u, 0.97), Math.max(0, f - 0.01));
    n0.crossVectors(e1.subVectors(b, a), e2.subVectors(c, d)).normalize();
    return n0.y > 0 ? n0.negate() : n0; // (its good side is the inside)
  };
  for (let k = 0; k < GORES; k++) {
    const mask = k % 2 ? M.R : M.B, C = cloth.get(mask);
    const put = (f, u) => {
      const p = u >= 1 ? at(k + 1, f) : at(k + u, f), n = normal(k, f, u);
      C.p.push(p.x, p.y, p.z);
      C.n.push(n.x, n.y, n.z);
      C.c.push(u, f * 620, Math.max(0.6, (TAU / GORES) * (rx + rz) * 0.5 * (0.03 + 0.97 * f)));
    };
    for (let s = 0; s < SEG; s++) for (let q = 0; q < ACROSS; q++) {
      const f0 = s / SEG, f1 = (s + 1) / SEG, u0 = q / ACROSS, u1 = (q + 1) / ACROSS;
      for (const [f, u] of [[f0, u0], [f1, u0], [f1, u1], [f0, u0], [f1, u1], [f0, u1]]) put(f, u);
    }
    // the valance: a scallop hung from the eave, with a gilt hem and a bulb at its point
    const e = at(k, 1), g = at(k + 1, 1), T = show(mask), G = L.g(mask, e.x, e.z);
    const N = V(cx - e.x, 0, cz - e.z).normalize();
    const drop = (u) => 3 + 10 * Math.sin(u * Math.PI) ** 0.8;
    const E = (u, y) => { const p = at(k + Math.min(u, 0.9999), 1); if (u >= 1) p.copy(g); p.y -= y; return arr(p); };
    for (let q = 0; q < 10; q++) {
      const u0 = q / 10, u1 = (q + 1) / 10;
      G.mat(T.pad.map((x) => x * 1.1), 0.5, 0.05, 0.10);
      G.quad(E(u0, 0), E(u1, 0), E(u1, drop(u1)), E(u0, drop(u0)), arr(N));
      G.mat(T.gilt, 0.3, 0.9, 0.12);
      G.beam(E(u0, drop(u0)), E(u1, drop(u1)), 0.28);
      G.beam(E(u0, 0), E(u1, 0), 0.3);
    }
    art.bulbs.run(V(...E(0.5, 13.4)), V(...E(0.5, 13.5)), mask, 1);
    // its pole, wound with a stripe, a gilt ball on top, and a stay down to a stake
    const pole = Array.from({ length: 8 }, (_, q) => [Math.cos((q / 8) * TAU) * 1.0, Math.sin((q / 8) * TAU) * 1.0]);
    G.mat(T.lacquer.map((x) => x * 1.6), 0.25, 0.5);
    G.prism(e.x, e.z, pole, floor, e.y, { smooth: true });
    G.mat(T.gilt, 0.3, 0.9, 0.1);
    for (let y = floor + 4, q = 0; y < e.y - 4; y += 3, q++) G.beam([e.x + Math.cos(q * 0.9) * 1.02, y, e.z + Math.sin(q * 0.9) * 1.02], [e.x + Math.cos((q + 1) * 0.9) * 1.02, y + 3, e.z + Math.sin((q + 1) * 0.9) * 1.02], 0.13);
    G.prism(e.x, e.z, pole, e.y - 0.6, e.y + 1.4, { s0: 1.7, s1: 1.2, smooth: true });
    if (k % 2 === 0) {
      const w = [cx + (e.x - cx) * 1.14, floor, cz + (e.z - cz) * 1.14];
      G.mat([0.2, 0.18, 0.2], 0.7, 0.2);
      G.beam([e.x, e.y, e.z], w, 0.12);
    }
    // ropes of lamps up every fourth seam
    if (k % 4 === 0) for (let s = 3; s < SEG; s++) {
      const a = at(k, s / SEG), b = at(k, (s + 1) / SEG);
      a.y -= 1; b.y -= 1;
      art.bulbs.run(a, b, k % 8 ? M.R : M.B, 9);
    }
  }
  for (const [mask, C] of cloth) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(C.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(C.n, 3));
    g.setAttribute('aC', new THREE.Float32BufferAttribute(C.c, 3));
    const o = new THREE.Mesh(g, clothMaterial(L, mask));
    o.userData.roof = true; // (off the mini map)
    o.frustumCulled = false;
    world.group.add(o);
  }
  // the rigging the ball hangs in: hoops of truss under the canvas, and its cable
  const ball = V(cx, world.maxY + 132, cz);
  for (const f of [0.24, 0.52]) {
    const p = at(0, f), n = 72;
    const R = (k, dy, q) => { const a = (k / n) * TAU, r = 0.03 + 0.97 * f; return [cx + Math.cos(a) * (rx * r - q), p.y - 4 - dy, cz + Math.sin(a) * (rz * r - q)]; };
    for (let k = 0; k < n; k++) {
      const G = L.g(M.ALL, R(k, 0, 0)[0], R(k, 0, 0)[2]);
      G.mat([0.16, 0.15, 0.18], 0.35, 0.9);
      for (const [dy, q] of [[0, 0], [3, 0], [1.5, 2.6]]) G.beam(R(k, dy, q), R(k + 1, dy, q), 0.22);
      G.beam(R(k, 0, 0), R(k + 1, 3, 0), 0.12);
      G.beam(R(k, 3, 0), R(k + 1, 1.5, 2.6), 0.12);
      if (k % 3 === 0) {
        // a lamp can, looking down into the ring
        const c = R(k, 5, 1);
        G.mat([0.05, 0.05, 0.06], 0.4, 0.8);
        G.prism(c[0], c[2], [[1.1, 0], [0.55, 0.95], [-0.55, 0.95], [-1.1, 0], [-0.55, -0.95], [0.55, -0.95]], c[1] - 1.6, c[1] + 1.6, { s0: 1.2, s1: 0.7 });
        const H = L.g(k % 2 ? M.R : M.B, c[0], c[2]);
        H.mat(show(k % 2 ? M.R : M.B).bulb, 0.4, 0, 2.3);
        H.prism(c[0], c[2], [[1, 0], [0.5, 0.87], [-0.5, 0.87], [-1, 0], [-0.5, -0.87], [0.5, -0.87]], c[1] - 1.9, c[1] - 1.62, { smooth: true });
      }
    }
  }
  const G = L.g(M.ALL, cx, cz);
  G.mat([0.5, 0.42, 0.34], 0.3, 0.95);
  G.beam([cx, peak, cz], [cx, ball.y + 29, cz], 0.7);
  G.prism(cx, cz, Array.from({ length: 16 }, (_, k) => [Math.cos((k / 16) * TAU) * 5, Math.sin((k / 16) * TAU) * 5]), ball.y + 28, ball.y + 34, { s0: 1.2, s1: 0.4, smooth: true });
  return ball;
}

// ------------------------------------------------------------------ the pieces world/mirrors.js asks for
export const house = {
  art: (world) => new Show(world),
  bigTop,

  // A length of hall wall between a and b (its foot, driver's side), h high: padded panels in a gilt frame on a dado.
  wall(L, mask, a, b, h, toRoad) {
    const T = show(mask), G = L.g(mask, a.x, a.z);
    const u = b.clone().sub(a), len = u.length();
    u.divideScalar(len);
    const n = toRoad.clone().addScaledVector(u, -toRoad.dot(u)).setY(0).normalize();
    const P = (s, y, o) => [a.x + u.x * s + n.x * o, a.y + u.y * s + y, a.z + u.z * s + n.z * o];
    const seed = Math.abs(Math.sin(a.x * 3.1 + a.z * 1.7));
    const slab = (s0, s1, y0, y1, o0, o1) => {
      G.quad(P(s0, y0, o1), P(s1, y0, o1), P(s1, y1, o1), P(s0, y1, o1), arr(n));
      G.quad(P(s0, y0, o0), P(s0, y0, o1), P(s0, y1, o1), P(s0, y1, o0), arr(u.clone().negate()));
      G.quad(P(s1, y0, o0), P(s1, y0, o1), P(s1, y1, o1), P(s1, y1, o0), arr(u));
      G.quad(P(s0, y1, o0), P(s1, y1, o0), P(s1, y1, o1), P(s0, y1, o1), [0, 1, 0]);
      G.quad(P(s0, y0, o0), P(s1, y0, o0), P(s1, y0, o1), P(s0, y0, o1), [0, -1, 0]);
    };
    const back = arr(n.clone().negate());
    G.mat(T.lacquer.map((x) => x * 0.5), 0.5, 0.3, 0, KIND.PANEL, seed);
    G.quad(P(0, 0, -0.3), P(len, 0, -0.3), P(len, h, -0.3), P(0, h, -0.3), back);
    G.mat(T.lacquer, 0.16, 0.35, 0, KIND.PANEL, seed);
    slab(0, len, 0, h, -0.3, 0);
    G.mat(T.lacquer.map((x) => x * 0.55), 0.2, 0.4);
    slab(0.1, len - 0.1, 0, 2.0, 0, 0.12);
    // gilt: skirting, dado rail, cornice, stiles
    G.mat(T.gilt, 0.28, 0.95);
    slab(0, len, 0, 0.35, 0, 0.2);
    slab(0, len, 2.05, 2.3, 0, 0.22);
    slab(-0.06, len + 0.06, h - 0.45, h, -0.34, 0.34);
    slab(0, 0.28, 2.3, h - 0.45, 0, 0.16);
    slab(len - 0.28, len, 2.3, h - 0.45, 0, 0.16);
    G.mat(T.jewel, 0.4, 0, 2.2);
    slab(0.3, len - 0.3, h - 0.62, h - 0.52, 0, 0.1);
    // the padding: diamonds that rise to a stud, two rows
    const y0 = 2.5, y1 = h - 0.8, cols = Math.max(2, Math.round((len - 0.8) / 2.6)), w = (len - 0.8) / cols, rows = 2, H = (y1 - y0) / rows;
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      const s = 0.4 + w * (c + 0.5), y = y0 + H * (r + 0.5);
      const m = P(s, y, 0.34), D = [P(s - w / 2, y, 0.03), P(s, y - H / 2, 0.03), P(s + w / 2, y, 0.03), P(s, y + H / 2, 0.03)];
      G.mat((c + r) % 2 ? T.pad : T.pad.map((x) => x * 0.35), 0.3, 0.25);
      for (let q = 0; q < 4; q++) {
        const A = D[q], B = D[(q + 1) % 4];
        const e = V(B[0] - A[0], B[1] - A[1], B[2] - A[2]).cross(V(m[0] - A[0], m[1] - A[1], m[2] - A[2])).normalize();
        G.tri(m, A, B, arr(e.dot(n) < 0 ? e.negate() : e));
      }
      G.mat(T.gilt, 0.25, 1);
      for (let q = 0; q < 4; q++) G.beam(D[q], D[(q + 1) % 4], 0.045);
      if ((c + r) % 2) {
        G.mat(T.jewel, 0.2, 0, 1.5);
        const j = 0.16;
        G.quad(P(s - j, y, 0.38), P(s, y - j * 1.6, 0.38), P(s + j, y, 0.38), P(s, y + j * 1.6, 0.38), arr(n));
      }
    }
  },

  // A proscenium across the road: two columns, a deep arch, painted spandrels, a cornice and a cut jewel for a keystone.
  doorway(world, L, mask, a, b, top, fwd, art) {
    const T = show(mask), G = L.g(mask, a.x, a.z);
    const u = b.clone().sub(a).setY(0), span = u.length();
    u.normalize();
    const f = fwd.clone().normalize(), yaw = Math.atan2(f.x, f.z);
    const foot = Math.min(a.y, b.y) - 1.2, hi = Math.max(a.y, b.y), SPRING = 6;
    const oct = (r) => Array.from({ length: 12 }, (_, k) => [Math.cos((k / 12) * TAU) * r, Math.sin((k / 12) * TAU) * r]);
    for (const [p, s] of [[a, -1], [b, 1]]) {
      const x = p.x + u.x * s * 0.7, z = p.z + u.z * s * 0.7;
      G.mat(T.lacquer.map((q) => q * 0.8), 0.22, 0.4, 0, KIND.PANEL, 0.3);
      G.box(x, (foot + p.y + 1.1) / 2, z, 2.1, p.y + 1.1 - foot, 2.1, yaw, 0.12);
      G.mat(T.lacquer.map((q) => q * 1.5), 0.13, 0.4);
      G.prism(x, z, oct(0.72), p.y + 1.1, p.y + SPRING, { s0: 1.05, s1: 0.92, smooth: true });
      G.mat(T.gilt, 0.25, 0.95);
      G.prism(x, z, oct(0.9), p.y + 1.1, p.y + 1.45, { smooth: true });
      G.prism(x, z, oct(0.78), p.y + SPRING * 0.55, p.y + SPRING * 0.55 + 0.25, { smooth: true });
      G.prism(x, z, oct(0.74), p.y + SPRING - 0.7, p.y + SPRING, { s0: 1, s1: 1.5, smooth: true });
      G.box(x, p.y + SPRING + 0.15, z, 2.5, 0.3, 2.5, yaw, 0.06);
      // a spiral of gilt up the shaft
      for (let q = 0; q < 14; q++) {
        const A = (k) => { const g = k * 0.8, y = p.y + 1.5 + (k / 14) * (SPRING - 2.3); return [x + Math.cos(g) * 0.75, y, z + Math.sin(g) * 0.75]; };
        G.beam(A(q), A(q + 1), 0.05);
      }
      // the pier above the capital, up to the beam
      G.mat(T.lacquer, 0.18, 0.4, 0, KIND.PANEL, 0.6);
      G.box(x, (p.y + SPRING + 0.3 + top) / 2, z, 1.7, top - p.y - SPRING - 0.3, 1.5, yaw, 0.08);
    }
    // the arch, as mirrorart strings its bulbs, given a moulded section
    const mid = a.clone().lerp(b, 0.5), pts = [], n = 28;
    for (let q = 0; q <= n; q++) {
      const th = (q / n) * Math.PI, p = a.clone().lerp(b, 0.5 - 0.5 * Math.cos(th));
      pts.push(p.setY(p.y + SPRING + Math.sin(th) * (top - SPRING - 0.5 - hi)));
    }
    const fr = pts.map((p, q) => {
      const d = pts[Math.min(n, q + 1)].clone().sub(pts[Math.max(0, q - 1)]).normalize();
      const s = V().crossVectors(d, f).normalize();
      if (s.dot(p.clone().sub(mid.clone().setY(hi + 2))) < 0) s.negate();
      return { p: arr(p), s: arr(s), t: arr(f) };
    });
    G.sweep(fr, [[0, -0.75], [0, 0.75], [0.18, 0.85], [0.3, 0.72], [0.5, 0.8], [0.5, -0.8], [0.3, -0.72], [0.18, -0.85]], { base: [T.gilt, 0.26, 0.95], looks: { 0: [T.lacquer.map((q) => q * 0.6), 0.2, 0.5] } });
    // spandrels: enamel, front and back, with a scatter of raised diamonds
    const face = (q, o) => arr(pts[q].clone().addScaledVector(f, o));
    const over = (q, o) => arr(V(pts[q].x, top, pts[q].z).addScaledVector(f, o));
    for (const o of [-0.5, 0.5]) for (let q = 0; q < n; q++) {
      G.mat(T.pad.map((x) => x * 0.8), 0.2, 0.35, 0.05);
      G.quad(face(q, o), face(q + 1, o), over(q + 1, o), over(q, o), arr(f.clone().multiplyScalar(Math.sign(o))));
    }
    for (const o of [-1, 1]) for (const s of [0.055, 0.13, 0.87, 0.945]) {
      const p = a.clone().lerp(b, s).setY(top - (s < 0.08 || s > 0.92 ? 1.9 : 1.1)).addScaledVector(f, o * 0.62), w = s < 0.08 || s > 0.92 ? 0.7 : 0.42;
      G.mat(T.jewel, 0.15, 0, 1.6);
      G.quad(arr(p.clone().addScaledVector(u, -w)), arr(lift(p, -w * 1.5)), arr(p.clone().addScaledVector(u, w)), arr(lift(p, w * 1.5)), arr(f.clone().multiplyScalar(o)));
      G.mat(T.gilt, 0.25, 0.95);
      const D = [p.clone().addScaledVector(u, -w), lift(p, -w * 1.5), p.clone().addScaledVector(u, w), lift(p, w * 1.5)].map(arr);
      for (let q = 0; q < 4; q++) G.beam(D[q], D[(q + 1) % 4], 0.07);
    }
    // the beam: a moulded cornice with a run of light under it
    const c = V(mid.x, top + 0.45, mid.z), W = span + 3.4;
    G.mat(T.lacquer, 0.16, 0.4, 0, KIND.PANEL, 0.2);
    G.box(c.x, c.y, c.z, W, 0.9, 1.7, yaw, 0.06);
    G.mat(T.gilt, 0.24, 0.95);
    G.box(c.x, c.y + 0.55, c.z, W + 0.5, 0.28, 2.2, yaw, 0.08);
    G.box(c.x, c.y + 0.8, c.z, W + 0.9, 0.24, 2.6, yaw, 0.08);
    G.box(c.x, c.y - 0.5, c.z, W, 0.16, 1.9, yaw, 0.05);
    // a crest of lozenges along the top
    for (let q = -3; q <= 3; q++) if (q) {
      const p = c.clone().addScaledVector(u, q * span * 0.15);
      const r = 0.75 - Math.abs(q) * 0.09;
      G.prism(p.x, p.z, [[r, 0], [0, 0.35], [-r, 0], [0, -0.35]], c.y + 0.9, c.y + 0.9 + r, { s0: 0.25, s1: 1, a0: yaw });
      G.prism(p.x, p.z, [[r, 0], [0, 0.35], [-r, 0], [0, -0.35]], c.y + 0.9 + r, c.y + 0.9 + r * 2.4, { s0: 1, s1: 0.02, a0: yaw });
    }
    // the keystone
    const K = L.g(M.ALL, mid.x, mid.z), k = lift(c, 0.2);
    K.mat(SHOW.all.gilt, 0.2, 1);
    K.box(k.x, k.y, k.z, 2.0, 2.0, 2.4, yaw, 0.3);
    for (const o of [-1, 1]) {
      const q = k.clone().addScaledVector(f, o * 1.24), tip = arr(q.clone().addScaledVector(f, o * 0.5));
      const D = [[-0.85, 0], [0, -1.2], [0.85, 0], [0, 1.2]].map(([s, y]) => arr(lift(q.clone().addScaledVector(u, s), y)));
      K.mat([0.95, 0.85, 1], 0.05, 0.1, 0.9);
      for (let e = 0; e < 4; e++) K.tri(tip, D[e], D[(e + 1) % 4]);
    }
    for (const o of [-0.95, 0.95]) {
      for (let q = 0; q < n; q += 2) art.bulbs.run(pts[q].clone().addScaledVector(f, o), pts[q + 2].clone().addScaledVector(f, o), mask, 1.15);
      for (const p of [a, b]) art.bulbs.run(lift(p, 1.4).addScaledVector(f, o * 0.6), lift(p, SPRING).addScaledVector(f, o * 0.6), mask, 1.4);
    }
  },

  // A hanging sheet of broken mirror: the glass, its cut edge, and the wires it's hung by.
  shard(L, mask, P, u, v) {
    const T = show(mask), G = L.g(mask, P[0].x, P[0].z);
    const n = V().crossVectors(u, v).normalize(), t = 0.22;
    const F = (p, s) => arr(p.clone().addScaledVector(n, s * t));
    G.mat(worldOf(mask) === 'red' ? [0.85, 0.42, 0.36] : [0.40, 0.62, 0.9], 0.03, 1);
    for (const s of [-1, 1]) for (let q = 1; q < P.length - 1; q++) G.tri(F(P[0], s), F(P[q], s), F(P[q + 1], s), arr(n.clone().multiplyScalar(s)));
    G.mat(T.jewel, 0.2, 0, 1.3);
    for (let q = 0; q < P.length; q++) G.quad(F(P[q], -1), F(P[(q + 1) % P.length], -1), F(P[(q + 1) % P.length], 1), F(P[q], 1));
    G.mat([0.2, 0.2, 0.22], 0.5, 0.8);
    const hi = [...P].sort((x, y) => y.y - x.y).slice(0, 2);
    for (const p of hi) G.beam(arr(p), [p.x, p.y + 60, p.z], 0.05);
  },

  // The frame round a length of glass. at(q, up): a point on the glass; n: out of it, toward the road.
  frame(world, L, { mask, strip, a, n, at, h, back, len }) {
    const T = show(mask), last = strip.length - 1;
    const base = [T.gilt, 0.24, 0.95];
    const run = (y, sgn) => {
      // (long pieces, cut where the road's height changes)
      const fr = strip.map((q) => ({ p: arr(at(q, y)), s: arr(n), t: [0, sgn, 0] }));
      for (let k = 0; k < last; k += 12) {
        const G = L.g(mask, fr[k].p[0], fr[k].p[2]);
        G.sweep(fr.slice(k, Math.min(last, k + 12) + 1), MOULD, { base, looks: { 3: [T.lacquer.map((x) => x * 1.3), 0.15, 0.4] } });
      }
    };
    run(h - 0.02, 1);
    if (back) run(0.3, -1);
    for (const [q, s] of [[strip[0], -1], [strip[last], 1]]) {
      const A = at(q, back ? -0.3 : -0.4), B = at(q, h + 0.5), G = L.g(mask, A.x, A.z), out = a.clone().multiplyScalar(s);
      sweepBetween(G, A, B, n, out, MOULD, base, { 3: [T.lacquer.map((x) => x * 1.3), 0.15, 0.4] });
      // a finial on each corner
      const c = B.clone().addScaledVector(out, 0.28).addScaledVector(n, 0.12);
      G.mat(...base);
      G.box(c.x, c.y, c.z, 0.9, 0.5, 0.9, Math.atan2(a.x, a.z), 0.08);
      G.mat(T.jewel, 0.15, 0, 1.8);
      const r = [[0.42, 0], [0, 0.42], [-0.42, 0], [0, -0.42]];
      G.prism(c.x, c.z, r, c.y + 0.25, c.y + 0.8, { s0: 0.3, s1: 1 });
      G.prism(c.x, c.z, r, c.y + 0.8, c.y + 1.7, { s0: 1, s1: 0.02 });
      if (back) {
        G.mat(T.lacquer.map((x) => x * 1.4), 0.25, 0.5);
        G.beam(arr(at(q, 0)), arr(at(q, world.floorY - q.y)), 0.35);
      }
    }
    // the sheets' joints: a fine silvered bead, with a gilt patera over every one
    let seam = 12;
    for (const q of strip) {
      if (q.s < seam || q.s > len - 6) continue;
      seam += 12;
      const G = L.g(mask, at(q, 0).x, at(q, 0).z), o = n.clone().multiplyScalar(0.05);
      G.mat(T.gilt.map((x) => x * 0.8), 0.2, 1);
      G.beam(arr(at(q, 0).add(o)), arr(at(q, h).add(o)), 0.045);
      const c = at(q, h + 0.28).addScaledVector(n, 0.42);
      G.mat(T.jewel, 0.15, 0, 1.7);
      G.box(c.x, c.y, c.z, 0.12, 0.42, 0.42, Math.atan2(-a.z, a.x) + Math.PI / 2, 0.04);
    }
    // the far side: boarded
    const b = n.clone().negate();
    for (let k = 0; k < last; k += 1) {
      const p = strip[k], q = strip[k + 1], G = L.g(mask, at(p, 0).x, at(p, 0).z);
      const o = b.clone().multiplyScalar(0.1);
      G.mat(T.lacquer.map((x) => x * 0.5), 0.6, 0.2, 0, KIND.PANEL, 0.4);
      G.quad(arr(at(p, 0).add(o)), arr(at(q, 0).add(o)), arr(at(q, h).add(o)), arr(at(p, h).add(o)), arr(b), [[p.s, 0], [q.s, 0], [q.s, h], [p.s, h]]);
    }
  },

  // The keystone over a looking-glass road: a cut stone in the hidden road's colour, there with both worlds open.
  keystone(L, c, a, n, routeMask) {
    const G = L.g(M.X, c.x, c.z), col = LOOK[worldOf(routeMask)];
    const at = (s, y, o) => [c.x + a.x * s + n.x * o, c.y + y, c.z + a.z * s + n.z * o];
    const D = [[-1.1, 0], [0, -1.4], [1.1, 0], [0, 1.4]];
    G.mat(col.light, 0.06, 0, 1.7);
    for (const s of [-1, 1]) for (let q = 0; q < 4; q++) G.tri(at(0, 0, 0.45 + s * 0.6), at(...D[q], 0.45), at(...D[(q + 1) % 4], 0.45));
    G.mat(SHOW.both.gilt, 0.2, 1);
    for (let q = 0; q < 4; q++) G.beam(at(D[q][0] * 1.12, D[q][1] * 1.12, 0.45), at(D[(q + 1) % 4][0] * 1.12, D[(q + 1) % 4][1] * 1.12, 0.45), 0.1);
    G.beam(at(0, -1.4, 0.3), at(0, -2.2, 0.2), 0.16);
  },

  // The barrier that stands where a mirror was, in the lens that hasn't got it.
  rail(L, path, i, j, side, mask) {
    const K = LOOK[worldOf(mask)], hw = path.halfW;
    const p = path.point(i, side * hw, 0, V()), G = L.g(mask, p.x, p.z);
    const P = (k, lat, y) => arr(path.point(k, side * lat, y, V()));
    const strip = (la, ya, lb, yb) => G.quad(P(i, la, ya), P(j, la, ya), P(j, lb, yb), P(i, lb, yb));
    G.mat(K.skin.map((x) => x * 2.4), 0.36, 0.75, 0, KIND.PANEL, 0.5);
    strip(hw + 0.62, -0.42, hw + 0.72, 1.02);
    strip(hw + 0.72, 1.02, hw + 0.6, 1.16);
    strip(hw + 0.6, 1.16, hw + 0.24, 1.16);
    strip(hw + 0.24, 1.16, hw + 0.13, 1.04);
    strip(hw + 0.13, 1.04, hw + 0.17, 0.84);
    strip(hw + 0.17, 0.66, hw - 0.02, 0);
    G.mat(K.light, 0.4, 0, 3);
    strip(hw + 0.17, 0.84, hw + 0.17, 0.66);
  },

  // A pair of glass doors across half the road. F(s, y): a point just proud of the glass, W wide and h high.
  // (a mesh of its own, so it can go when it's smashed)
  door(L, mask, c, t, r, F, W, h, thick) {
    const m = L.piece(mask, (G) => house.doorIn(G, mask, c, t, r, F, W, h, thick));
    L.world.group.add(m);
    return m;
  },
  doorIn(G, mask, c, t, r, F, W, h, thick) {
    const T = show(mask), yaw = Math.atan2(t.x, t.z);
    const base = [T.gilt, 0.24, 0.95], n = t.clone().negate();
    const O = (s, y, o = 0) => arr(F(s, y).addScaledVector(n, o));
    // (the leaves' far side and edges)
    const b = c.clone().addScaledVector(t, 0.06);
    G.mat(T.lacquer.map((x) => x * 0.8), 0.2, 0.4, 0, KIND.PANEL, 0.5);
    G.box(b.x, c.y + h / 2, b.z, W, h, thick * 2 - 0.16, yaw, 0.05);
    for (const [s, o] of [[0, -1], [W, 1]]) sweepBetween(G, F(s, -0.1), F(s, h + 0.4), n, r.clone().multiplyScalar(o), MOULD, base);
    sweepBetween(G, F(-0.5, h - 0.15), F(W + 0.5, h - 0.15), n, UP, MOULD, base);
    // two leaves: stiles, a kick plate, a transom, and long bars to push
    G.mat(...base);
    for (const s of [0.1, W / 2 - 0.07, W / 2 + 0.07, W - 0.1]) G.beam(O(s, 0), O(s, h - 0.1), 0.06);
    for (const y of [0.05, 0.55, h - 1.1]) G.beam(O(0, y), O(W, y), 0.06);
    for (const s of [-1, 1]) {
      const x = W / 2 + s * 0.45;
      G.beam(O(x, 0.95, 0.16), O(x, 2.5, 0.16), 0.055);
      for (const y of [1.1, 2.35]) G.beam(O(x, y), O(x, y, 0.16), 0.04);
      // a bevelled lozenge in each leaf
      const m = W / 2 + s * W * 0.27, D = [[m - 0.7, 3], [m, 2], [m + 0.7, 3], [m, 4]];
      for (let k = 0; k < 4; k++) G.beam(O(...D[k]), O(...D[(k + 1) % 4]), 0.045);
      G.mat(T.jewel, 0.15, 0, 1.7);
      G.quad(O(m - 0.16, 3, 0.05), O(m, 2.76, 0.05), O(m + 0.16, 3, 0.05), O(m, 3.24, 0.05), arr(n));
      G.mat(...base);
    }
    // lamps round the frame
    G.mat(T.bulb, 0.3, 0, 2);
    const lamp = (s, y) => { const p = F(s, y).addScaledVector(n, 0.42); G.prism(p.x, p.z, [[0.13, 0], [0.065, 0.11], [-0.065, 0.11], [-0.13, 0], [-0.065, -0.11], [0.065, -0.11]], p.y - 0.12, p.y, { s0: 0.4, s1: 1, smooth: true, cap: false }); G.prism(p.x, p.z, [[0.13, 0], [0.065, 0.11], [-0.065, 0.11], [-0.13, 0], [-0.065, -0.11], [0.065, -0.11]], p.y, p.y + 0.12, { s0: 1, s1: 0.4, smooth: true }); };
    for (let y = 0.7; y < h; y += 0.72) { lamp(-0.28, y); lamp(W + 0.28, y); }
    for (let s = 0; s <= W + 0.01; s += W / 12) lamp(s, h + 0.13);
  },

  // The glass. It shows the live picture when it has one and otherwise the sky it would face, and a lens change breaks it
  // into slivers along the ring.
  pane(L, plane, mask, uniforms) {
    return new THREE.ShaderMaterial({
      clipping: true, fog: false,
      uniforms: { ...NEXT, ...WAVE, ...L.per(mask), ...uniforms, uN: { value: plane.n } },
      vertexShader: `#include <clipping_planes_pars_vertex>
        attribute vec2 pl; uniform mat4 uTexM; varying vec4 vUv; varying vec2 vPl; varying vec3 vWP;
        void main(){ vec4 wp = modelMatrix * vec4(position, 1.0); vWP = wp.xyz; vUv = uTexM * wp; vPl = pl; vec4 mvPosition = viewMatrix * wp; gl_Position = projectionMatrix * mvPosition;
        #include <clipping_planes_vertex>
        }`,
      fragmentShader: `#include <clipping_planes_pars_fragment>
        uniform sampler2D uTex; uniform float uLive, uPass, uWarp, uLen, uH, uCrack, uBroke, uHaze, uFloorY;
        uniform vec3 uTint, uN, uWaveC, uWaveEdge; uniform vec2 uHit; uniform float uWaveR, uFrom, uTo, uLv;
        varying vec4 vUv; varying vec2 vPl; varying vec3 vWP;
        ${SKY_GLSL}
        float h1(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        void main(){
          #include <clipping_planes_fragment>
          if (uBroke > 0.5) discard;
          // slivers: long skewed triangles, each going at its own moment
          vec2 k = vec2(vPl.x * 0.55 + vPl.y * 0.21, vPl.y * 0.42 - vPl.x * 0.13), id = floor(k), kf = fract(k);
          float sl = h1(id * 2.0 + step(1.0, kf.x + kf.y));
          float ww = 5.0 + uWaveR * 0.12;
          float lv = mix(uFrom, uTo, 1.0 - smoothstep(uWaveR - ww, uWaveR, distance(vWP, uWaveC))) * uLv;
          float brk = 0.0;
          if (lv < 0.999) { if (lv < 0.03 + 0.94 * sl) discard; brk = 1.0 - lv; }
          vec2 uv = vUv.xy / vUv.w;
          // seen in another mirror (the INFINITY HALL), it shows its own picture again, dimmer: a hall inside the hall
          float live = uLive;
          if (uPass > 0.5) {
            vec2 e = min(uv, 1.0 - uv);
            live *= step(0.0, vUv.w) * smoothstep(0.0, 0.08, min(e.x, e.y)) * 0.72;
          }
          if (uWarp != 0.0) {
            float u = vPl.x / uLen - 0.5, v = vPl.y / uH - 0.5, br = 0.75 + 0.25 * sin(uTime * 1.1 + uLen);
            uv.x += uWarp * 0.11 * br * sin(u * 6.2832) * (1.0 - 1.6 * v * v) + 0.012 * sin(vPl.y * 2.4 + uTime * 2.0);
            uv.y += abs(uWarp) * 0.07 * br * sin(v * 3.1416 + uTime * 0.7) * cos(u * 3.1416);
          }
          float hd = distance(vPl, uHit), ang = atan(vPl.y - uHit.y, vPl.x - uHit.x);
          float ray = pow(abs(sin(ang * 5.5 + sin(hd * 1.7) * 0.6)), 28.0), web = pow(abs(sin(hd * 2.6 + sin(ang * 9.0) * 0.5)), 30.0) * step(hd, 5.0);
          float crack = uCrack * max(ray, web) * exp(-hd * 0.22);
          uv += crack * 0.03 + brk * (vec2(sl, h1(id + 4.0)) - 0.5) * 0.10;
          // a cut bevel round every 12 m sheet bends what's in it
          float sx = mod(vPl.x, 12.0), ex = max(min(min(sx, 12.0 - sx), min(vPl.x, uLen - vPl.x)), 0.0), ey = max(min(vPl.y, uH - vPl.y), 0.0);
          // (never less than nothing: on glass seen side on, a smoothing sample reads far past the edge, and exp() of that is a flash)
          float bev = 1.0 - smoothstep(0.20, 0.26, min(ex, ey));
          uv += bev * vec2(ex < ey ? 0.008 : 0.0, ex < ey ? 0.0 : 0.008);
          uv = clamp(uv, 0.002, 0.998);
          vec3 vd = vWP - cameraPosition; float dist = length(vd); vd /= dist;
          vec3 r = reflect(vd, normalize(uN)); r.y = max(r.y, 0.0) + 0.02; r = normalize(r);
          vec3 sky = haze(r) * 0.42 + uTint * 0.01;
          float dust = texture2D(uNoise, vPl * 0.09).r;
          vec3 refl = min(texture2D(uTex, uv).rgb, vec3(4.0)) * vec3(0.94, 0.95, 0.96);
          vec3 c = mix(sky, refl, live);
          c *= 1.0 + bev * 0.35;
          // old silvering: faint cloud, darker toward the foot and the edges
          c *= 0.90 + 0.12 * dust; c *= 1.0 - 0.35 * exp(-min(ex, ey) * 3.0);
          c += uTint * exp(-ey * 5.0) * 0.05 + vec3(0.8, 0.85, 1.0) * crack * 0.9 + uWaveEdge * brk * brk * 1.1;
          // (what's in the glass already has the haze of its own distance: only the sky stand-in takes the glass's)
          float low = exp(-max(vWP.y - uFloorY, 0.0) * 0.012), f = 1.0 - exp(-dist * uHaze * (0.35 + 1.1 * low));
          c = mix(c, haze(vd), f * (1.0 - live));
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
  },
};

// ------------------------------------------------------------------ the floor of the hall, and the ring under the canvas
// Polished marble in a harlequin: diamonds laid along the road, inlaid with brass, each stone its own piece.
const MARBLE = `
  vec3 hq_stone(vec2 cell, vec2 p, vec3 dark, vec3 light, float par){
    float n = texture2D(uNoise, p * 0.045 + cell * 0.37).r, n2 = texture2D(uNoise, p * 0.19 + cell.yx * 0.71).r;
    float vein = smoothstep(0.035, 0.0, abs(n + 0.25 * n2 - 0.62));
    vec3 c = mix(dark, light, par) * (0.65 + 0.7 * n2);
    return mix(c, mix(dark * 3.0 + 0.02, light * 1.8 + 0.05, par), vein * 0.55);
  }`;
const FLOOR = (dark, light, brass) => `
    vec2 q = vec2(x + s, x - s) / 2.8, w = fwidth(q);
    vec2 cell = floor(q), f = abs(fract(q) - 0.5);
    float melt = clamp(max(w.x, w.y) * 1.5, 0.0, 1.0), par = mod(cell.x + cell.y, 2.0);
    float third = fract(sin(dot(cell, vec2(41.3, 17.7))) * 4375.85);
    vec3 L1 = ${light}, D1 = ${dark};
    vec3 c = hq_stone(cell, vWP.xz, D1, L1, mix(par, 0.5, melt));
    float inlay = smoothstep(0.482 - max(w.x, w.y), 0.482, max(f.x, f.y)) * (1.0 - melt);
    float keep = 1.0 - smoothstep(hw - 1.62, hw - 1.58, ax); // (the kerbs and their light stay the kit's)
    c = mix(c, ${brass}, inlay);
    diffuseColor.rgb = mix(diffuseColor.rgb, c, keep);
    float dull = texture2D(uNoise, vWP.xz * 0.03).r;
    nRough = mix(nRough, mix(0.20 + 0.14 * smoothstep(0.35, 0.7, dull) + 0.05 * third, 0.42, inlay), keep);
    nMetal = mix(nMetal, inlay * 0.7, keep);
    wetness = mix(wetness, 0.62 + 0.3 * third - 0.4 * inlay, keep);
    // each stone is laid a hair out of true, so the reflections step from one to the next
    nBump = mix(nBump, (viewMatrix * vec4((third - 0.5) * 0.02, 0.0, (fract(third * 9.0) - 0.5) * 0.02, 0.0)).xyz * (1.0 - melt), keep);
    float sp = ballSpots(vWP) * keep;`;

const GROUND = `
  #include <clipping_planes_pars_fragment>
  varying vec3 vWP; uniform float uHaze; uniform vec4 uTent;
  ${SKY_GLSL}
  ${SPOTS}
  ${MARBLE}
  void main(){
    #include <clipping_planes_fragment>
    vec3 v = vWP - cameraPosition; float dist = length(v); vec3 V = v / dist;
    vec2 p = vWP.xz - uTent.xy;
    float ring = length(p / uTent.zw);
    vec2 q = vec2(p.x + p.y * 0.62, p.x - p.y * 0.62) / 24.0, w = fwidth(q), cell = floor(q), f = abs(fract(q) - 0.5);
    float melt = clamp(max(w.x, w.y) * 1.5, 0.0, 1.0), par = mix(mod(cell.x + cell.y, 2.0), 0.5, melt), h = fract(sin(dot(cell, vec2(41.3, 17.7))) * 4375.85);
    float side = step(0.5, h);
    vec3 col = mix(vec3(0.20, 0.008, 0.012) * uSunW, vec3(0.008, 0.045, 0.20) * uMoonW, side);
    if (abs(uSunW - uMoonW) > 0.5) col = uSunW > uMoonW ? vec3(0.17, 0.008, 0.010) * (0.5 + h) : vec3(0.006, 0.04, 0.17) * (0.5 + h);
    vec3 c = hq_stone(cell, vWP.xz * 0.3, vec3(0.010, 0.008, 0.014), col, par);
    float inlay = smoothstep(0.488 - max(w.x, w.y), 0.488, max(f.x, f.y)) * (1.0 - melt);
    float hoop = smoothstep(0.012, 0.004, abs(ring - 0.98)) + smoothstep(0.006, 0.002, abs(ring - 0.94));
    c = mix(c, vec3(0.30, 0.16, 0.07) * uSunW * (uMoonW > 0.5 ? 0.7 : 1.0) + vec3(0.05, 0.10, 0.18) * uMoonW, clamp(inlay + hoop, 0.0, 1.0));
    float n = texture2D(uNoise, vWP.xz * 0.02).r;
    vec3 r = normalize(vec3(V.x + (n - 0.5) * 0.05 + (h - 0.5) * 0.02, abs(V.y) + 0.01, V.z));
    float fr = 0.05 + 0.95 * pow(1.0 - abs(V.y), 5.0);
    // (under the canvas the sky it mirrors is only what shows below the eaves)
    vec3 sky = (skyBase(r) + skyGlow(r) * 0.9) * mix(1.0, smoothstep(0.55, 0.05, r.y), step(ring, 1.0));
    c = c * 0.8 + sky * fr * mix(0.75, 0.45, n);
    vec3 warm = vec3(1.0, 0.30, 0.10) * uSunW, cold = vec3(0.12, 0.45, 1.0) * uMoonW;
    c += mix(warm, cold, abs(uSunW - uMoonW) > 0.5 ? step(uSunW, uMoonW) : side) * ballSpots(vWP) * 0.5 * step(ring, 1.0);
    gl_FragColor = vec4(mix(c, haze(V), 1.0 - exp(-dist * uHaze * 1.1)), 1.0);
  }`;

// ------------------------------------------------------------------ outside: the rest of the fair, on the skyline
function wheel(L, mask, c, face, R) {
  const T = show(mask), u = V(-face.z, 0, face.x), G = L.g(mask, c.x, c.z);
  const P = (a, r, o) => arr(c.clone().addScaledVector(u, Math.cos(a) * r).add(V(0, Math.sin(a) * r, 0)).addScaledVector(face, o));
  const n = 24;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU, b = ((k + 1) / n) * TAU;
    for (const o of [-3, 3]) {
      G.mat(T.gilt.map((x) => x * 0.6), 0.35, 0.9);
      G.beam(P(a, R, o), P(b, R, o), 0.7);
      G.beam(P(a, R * 0.86, o), P(b, R * 0.86, o), 0.45);
      G.beam(P(a, 5, o), P(a, R, o), 0.35);
      G.mat(T.bulb, 0.4, 0, 2.1);
      G.beam(P(a, R * 0.93, o * 1.3), P(b, R * 0.93, o * 1.3), 0.5);
      if (k % 2) G.beam(P(a, 8, o * 1.25), P(a, R * 0.84, o * 1.25), 0.28);
    }
    const g = P(a, R + 1, 0);
    G.mat(k % 2 ? T.pad.map((x) => x * 1.5) : T.gilt.map((x) => x * 0.6), 0.3, 0.4);
    G.prism(g[0], g[2], Array.from({ length: 8 }, (_, q) => [Math.cos((q / 8) * TAU) * 3.4, Math.sin((q / 8) * TAU) * 3.4]), g[1] - 7, g[1] - 2, { s0: 0.8, s1: 1, smooth: true });
    G.mat(T.bulb, 0.4, 0, 1.6);
    G.prism(g[0], g[2], [[3, 0], [0, 3], [-3, 0], [0, -3]], g[1] - 2, g[1], { s0: 1.1, s1: 0.1 });
  }
  G.mat(T.lacquer.map((x) => x * 1.4), 0.3, 0.6, 0, KIND.PANEL);
  const y = L.world.floorY;
  for (const s of [-1, 1]) for (const o of [-6, 6]) G.beam(arr(c.clone().addScaledVector(face, o)), arr(c.clone().addScaledVector(u, s * R * 0.55).addScaledVector(face, o * 1.6).setY(y)), 1.6);
  G.beam(P(0, 0, -7), P(0, 0, 7), 3);
}
function booth(L, mask, x, z, r, h, seed) {
  const T = show(mask), G = L.g(mask, x, z), y = L.world.floorY, n = 16;
  const ring = Array.from({ length: n }, (_, k) => [Math.cos((k / n) * TAU) * r, Math.sin((k / n) * TAU) * r]);
  G.mat(T.pad.map((q) => q * 0.8), 0.6, 0.05, 0.05);
  G.prism(x, z, ring, y, y + h * 0.42, { cap: false });
  // a striped cone
  for (let k = 0; k < n; k++) {
    const a = ring[k], b = ring[(k + 1) % n], y0 = y + h * 0.42, m = 0.32, y1 = y + h * 0.66;
    const A = [x + a[0] * 1.1, y0, z + a[1] * 1.1], B = [x + b[0] * 1.1, y0, z + b[1] * 1.1], C = [x + b[0] * m, y1, z + b[1] * m], D = [x + a[0] * m, y1, z + a[1] * m];
    G.mat(k % 2 ? T.pad.map((q) => q * 1.4) : T.gilt.map((q) => q * 0.75), 0.6, 0.05, 0.14);
    G.quad(A, B, C, D);
    G.tri([x, y + h, z], D, C);
    G.mat(T.bulb, 0.4, 0, 1.8);
    G.beam(A, B, 0.35);
  }
  G.mat(T.gilt, 0.3, 0.9);
  G.beam([x, y + h, z], [x, y + h + 9, z], 0.35);
  G.mat(T.jewel, 0.4, 0, 1.2);
  G.tri([x, y + h + 9, z], [x, y + h + 5, z], [x + Math.cos(seed * 9) * 8, y + h + 7, z + Math.sin(seed * 9) * 8]);
}
function skyline(world) {
  const { cx, cz, rx, rz } = world.bigTop, L = world.layers, rnd = mulberry32(1212);
  const put = (a, d) => V(cx + Math.sin(a) * (rx + d), world.floorY, cz + Math.cos(a) * (rz + d));
  const sun = NEXT.uSunDir.value;
  void sun;
  for (let k = 0; k < 46; k++) {
    const a = (k / 46) * TAU + rnd() * 0.08, p = put(a, 70 + rnd() * 150), r = 14 + rnd() * 16;
    booth(L, k % 2 ? M.R : M.B, p.x, p.z, r, r * (1.9 + rnd() * 0.8), rnd());
  }
  for (const [a, mask, R] of [[-1.95, M.R, 72], [1.1, M.B, 80], [3.5, M.R, 64], [2.6, M.B, 70], [0.15, M.R, 66], [-0.6, M.B, 74]]) {
    const p = put(a, 260), f = V(cx - p.x, 0, cz - p.z).normalize();
    wheel(L, mask, p.setY(world.floorY + R + 14), f, R);
  }
  // the town behind it, far off
  for (let k = 0; k < 70; k++) {
    const a = (k / 70) * TAU + rnd() * 0.06, p = put(a, 420 + rnd() * 420), red = rnd() > 0.5, w = 18 + rnd() * 20, h = 60 + rnd() ** 2 * 190;
    (red ? redTower : blueTower)(L.g(red ? M.R : M.B, p.x, p.z), p.x, world.floorY, p.z, w, h, w, rnd() * 3, rnd());
  }
}

const GILT = 'vec3(0.36, 0.20, 0.07)', SILVER = 'vec3(0.20, 0.27, 0.36)';
export default {
  house,
  skyline,
  columns: false,
  lamps: false,
  bloom: 0.65,
  roadPars: SPOTS + MARBLE,
  roadUniforms: BALL,
  roadSpec: '0.3', // (polished stone: the lights' own glare off it held down, the mirror picture does the work)
  road: {
    all: `${FLOOR('vec3(0.012, 0.011, 0.016)', 'mix(vec3(0.17, 0.155, 0.175), third > 0.66 ? vec3(0.20, 0.009, 0.014) : third > 0.33 ? vec3(0.008, 0.045, 0.21) : vec3(0.19, 0.17, 0.19), 1.0)', `mix(${GILT}, ${SILVER}, side)`)}
    // through a lens the coloured stones are all that lens's
    if (uSunW - uMoonW > 0.5) { float g = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.16, 0.10) * g, 0.8 * keep); }
    if (uMoonW - uSunW > 0.5) { float g = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.10, 0.38, 1.0) * g, 0.8 * keep); }
    nEmis *= 1.0 - 0.75 * keep * step(1.6, ax);
    nEmis += mix(vec3(1.0, 0.24, 0.07), vec3(0.08, 0.42, 1.0), step(0.5, fract(third * 5.0))) * sp * 0.42;`,
    red: `${FLOOR('vec3(0.020, 0.006, 0.008)', 'vec3(0.20, 0.009, 0.014)', GILT)}
    nEmis *= 1.0 - keep; nEmis += vec3(1.0, 0.10, 0.03) * (inlay * 0.35 + sp * 0.4);`,
    blue: `${FLOOR('vec3(0.004, 0.010, 0.024)', 'vec3(0.008, 0.05, 0.22)', SILVER)}
    nEmis *= 1.0 - keep; nEmis += vec3(0.05, 0.40, 1.0) * (inlay * 0.35 + sp * 0.4);`,
  },
  env(env, world) {
    const { cx, cz, rx, rz } = world.bigTop;
    const m = env.floor.material;
    env.floor.material = new THREE.ShaderMaterial({ uniforms: { ...NEXT, ...BALL, uTent: { value: new THREE.Vector4(cx, cz, rx, rz) } }, vertexShader: m.vertexShader, fragmentShader: GROUND, fog: false, clipping: true });
    m.dispose();
    NEXT.uHaze.value = env.haze = 0.0008;
  },
};
void colorForMask;
