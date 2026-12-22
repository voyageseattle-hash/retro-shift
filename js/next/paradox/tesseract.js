// HYPERCUBE in NEXT GEN (what each entry does: next/courses.js). A machine the size of a city, a cube inside a cube: beams
// of machined metal with light let into them, faces of etched glass, a corner beacon where edges meet, and a crystal of
// smaller cubes hanging round it. It stands on a floor of black mirror cut like cubes seen corner-on, inside the frame of
// the next cube out, under a hypercube turning in the sky. The course folds twice a lap; tesseract-fold.js moves it all.

import * as THREE from '../../../vendor/three.js';
import { M } from '../../world/shift.js';
import { WAVE } from '../../world/fx.js';
import { FOLD, HYPER, ANG, BEAMS, ALL_CORNERS, FACES } from '../../world/tesseract.js';
import { Geo, LOOK, arr, sub, norm, cross, len } from '../geo.js';
import { KIND, NEXT, SKY_GLSL } from '../shade.js';
import { worldOf } from '../layers.js';
import { POSE, FOLD_PARS, setPose, rides, shadowMaterial, bindRide } from './tesseract-fold.js';

const D = Math.PI / 180;
const RO = 640;
const hash = (k) => { const s = Math.sin(k * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };

// ------------------------------------------------------------------ corners and how they move
// A corner's height in each pose, less its height as built.
const CORNER = new Map(ALL_CORNERS.map(([id, c]) => [id, { id, x: c.x, y: c.h, z: c.z, outer: c.outer }]));
const lifts = (c) => (c.lift ||= [1, 2].map((k) => FOLD.phases[k](c.x, c.z, c.y, c.outer) - c.y));

// A builder whose pieces each say how they ride. add(ride, draw): ride(p) gives [d1, d2, g1, g2, tx, tz].
class Rider {
  constructor() {
    this.G = new Geo();
    this.parts = [];
  }
  add(ride, draw) {
    const from = this.G.n;
    draw(this.G);
    this.parts.push([from, this.G.n, ride]);
  }
  mesh(mat, depth) {
    const g = this.G.buffer();
    const a = this.G.a, F = new Float32Array(this.G.n * 4), Q = new Float32Array(this.G.n * 2);
    for (const [from, to, ride] of this.parts) for (let v = from; v < to; v++) {
      const r = ride(a[v * 17], a[v * 17 + 1], a[v * 17 + 2]);
      F.set(r.slice(0, 4), v * 4);
      Q.set(r.slice(4), v * 2);
    }
    g.setAttribute('aFold', new THREE.BufferAttribute(F, 4));
    g.setAttribute('aFt', new THREE.BufferAttribute(Q, 2));
    const m = new THREE.Mesh(g, mat);
    m.frustumCulled = false; // (each is the whole figure: always in sight)
    m.castShadow = m.receiveShadow = true;
    m.customDepthMaterial = depth;
    return m;
  }
}
// Riding between two corners (or a corner and the ground, b null): the whole length leans.
function between(a, b) {
  const la = lifts(a), lb = b ? lifts(b) : [0, 0];
  const bx = b ? b.x : a.x, bz = b ? b.z : a.z;
  const dx = bx - a.x, dz = bz - a.z, L = Math.hypot(dx, dz);
  return (x, y, z) => {
    const t = Math.min(1, Math.max(0, L > 1 ? ((x - a.x) * dx + (z - a.z) * dz) / (L * L) : (y - a.y) / ((b ? b.y : a.ground) - a.y)));
    const at = (k) => la[k] + (lb[k] - la[k]) * t;
    return L > 1 ? [at(0), at(1), (lb[0] - la[0]) / L, (lb[1] - la[1]) / L, dx / L, dz / L] : [at(0), at(1), 0, 0, 0, 0];
  };
}

// ------------------------------------------------------------------ a machined beam
// Square, its edges cut, a channel down each side with light in the bottom of it, and a collar every so often.
function girder(G, a, b, h, K, { light = 2.2, bay = 32, skin = K.skin.map((x) => x * 2.2), glow = K.light } = {}) {
  const d = sub(b, a), L = len(d), w = d.map((x) => x / L);
  const s = Math.abs(w[1]) > 0.98 ? [1, 0, 0] : norm(cross(w, [0, 1, 0])), t = norm(cross(s, w));
  const at = (u) => ({ p: [a[0] + w[0] * u, a[1] + w[1] * u, a[2] + w[2] * u], s, t });
  const c = h * 0.28, g = h * 0.17, deep = h * 0.16;
  const sec = [], looks = {};
  for (let q = 0; q < 4; q++) {
    const R = (x, y) => (q === 0 ? [x, y] : q === 1 ? [-y, x] : q === 2 ? [-x, -y] : [y, -x]);
    const k = sec.length;
    sec.push(R(-h + c, -h), R(-g, -h), R(-g, -h + deep), R(g, -h + deep), R(g, -h), R(h - c, -h));
    looks[k + 2] = [glow, 0.4, 0, light];
    looks[k + 1] = looks[k + 3] = [K.trim, 0.3, 1];
    looks[k + 5] = [K.trim, 0.24, 1]; // the cut edge is bare metal
  }
  G.sweep([at(0), at(L)], sec, { base: [skin, 0.27, 0.85, 0, KIND.PANEL, (L * 0.013) % 1], looks });
  const H = h * 1.2, C = h * 0.4;
  const ring = [[-H, -H + C], [-H + C, -H], [H - C, -H], [H, -H + C], [H, H - C], [H - C, H], [-H + C, H], [-H, H - C]];
  const n = Math.max(1, Math.round(L / bay));
  for (let k = 0; k <= n; k++) {
    const u = Math.min(L - h * 0.5, Math.max(h * 0.5, (k / n) * L));
    G.sweep([at(u - h * 0.42), at(u + h * 0.42)], ring, { base: [K.trim, 0.26, 1] });
  }
}

// The twelve edges of a cube of side s, as bars of half width r, with a block at each corner.
function cage(G, s, r, K, light) {
  const h = s / 2;
  G.mat(K.skin.map((x) => x * 2.4), 0.25, 0.85);
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    G.beam([-h, i * h, j * h], [h, i * h, j * h], r);
    G.beam([i * h, -h, j * h], [i * h, h, j * h], r);
    G.beam([i * h, j * h, -h], [i * h, j * h, h], r);
  }
  G.mat(K.trim, 0.22, 1);
  for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) G.box(i * h, j * h, k * h, r * 3.4, r * 3.4, r * 3.4, 0, r * 0.7);
  // light along the inner side of every bar
  G.mat(K.light, 0.4, 0, light);
  const e = h - r * 1.02, f = r * 0.42;
  for (const i of [-1, 1]) for (const j of [-1, 1]) {
    G.beam([-h, i * e, j * e], [h, i * e, j * e], f);
    G.beam([i * e, -h, j * e], [i * e, h, j * e], f);
    G.beam([i * e, j * e, -h], [i * e, j * e, h], f);
  }
}
// What's inside: red is a furnace block, plates with fire between them; blue a block of ice.
function heart(G, s, wk) {
  const K = LOOK[wk];
  if (wk === 'blue') {
    G.mat([0.02, 0.24, 0.85], 0.08, 0, 0.1, KIND.ICE, 0.3);
    G.box(0, 0, 0, s, s, s, 0, s * 0.09);
    return;
  }
  G.mat(K.hot, 0.5, 0, 2.3);
  G.box(0, 0, 0, s * 0.86, s * 0.86, s * 0.86, 0, 0.05);
  G.mat(K.skin.map((x) => x * 3.2), 0.25, 0.8, 0, KIND.PANEL, 0.6);
  const q = s * 0.25, w = s * 0.415, t = s * 0.09, o = s * 0.46;
  for (const a of [-1, 1]) for (const i of [-1, 1]) for (const j of [-1, 1]) {
    G.box(a * o, i * q, j * q, t, w, w, 0, t * 0.4);
    G.box(i * q, a * o, j * q, w, t, w, 0, t * 0.4);
    G.box(i * q, j * q, a * o, w, w, t, 0, t * 0.4);
  }
}
const built = (draw) => { const G = new Geo(); draw(G); return G.buffer(); };
const TILT = new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.atan(Math.SQRT1_2), 0, Math.PI / 4)); // on its corner, like the course

// ------------------------------------------------------------------ the figure
class SolidFrame {
  constructor(world) {
    const L = world.layers;
    this.group = new THREE.Group();
    setPose([1, 0, 0]);
    // everything the kit makes here rides (its materials are patched as they're made)
    const mat = L.mat.bind(L);
    L.mat = (mask) => rides(mat(mask));
    for (const m of L.uber.values()) rides(m);
    for (const o of world.group.children) if (o.userData.road) rides(o.material);
    const depth = shadowMaterial();
    const P = (c) => [c.x, c.y, c.z];
    const ground = world.floorY;
    const sets = new Map();
    const R = (mask) => sets.get(mask) || (sets.set(mask, new Rider()), sets.get(mask));
    // the edges no road runs along
    for (const [ia, ib, mask, cut = 5] of BEAMS) {
      const a = CORNER.get(ia), b = CORNER.get(ib);
      const d = sub(P(b), P(a)), f = cut / len(d);
      const p0 = P(a).map((x, q) => x + d[q] * f), p1 = P(b).map((x, q) => x - d[q] * f);
      R(mask).add(between(a, b), (G) => girder(G, p0, p1, mask === M.R ? 1.8 : mask === M.B ? 2.6 : 1.4, LOOK[worldOf(mask)], { bay: mask === M.R ? 24 : 36 }));
    }
    // a leg from each hexagon corner to the floor
    for (const [id] of ALL_CORNERS) {
      if (id[1] > '5') continue;
      const c = CORNER.get(id), out = id[0] === 'O', mask = out ? M.B : M.R, K = LOOK[worldOf(mask)];
      c.ground = ground;
      const top = c.y + (out ? 8 : -2.4), r = out ? 3 : 1.9;
      R(mask).add(between(c, null), (G) => {
        girder(G, [c.x, ground, c.z], [c.x, top, c.z], r, K, { bay: 18 });
        G.mat(K.trim, 0.4, 0.9);
        G.box(c.x, ground + 1.4, c.z, r * 5, 2.8, r * 5, Math.PI / 4, 0.5);
        G.mat(K.light, 0.4, 0, 2.2);
        G.box(c.x, ground + 2.95, c.z, r * 4.2, 0.2, r * 4.2, Math.PI / 4, 0.02);
      });
    }
    for (const [mask, r] of sets) this.group.add(r.mesh(L.mat(mask), depth));
    // the axis the hub's four corners sit on, the one line here that never folds
    this.group.add(L.piece(M.ALL, (G) => {
      const N = LOOK.all, y0 = ground, y1 = 620;
      G.mat([0.8, 0.72, 1], 0.4, 0, 2.2);
      G.beam([0, y0, 0], [0, y1, 0], 0.34);
      G.mat(N.trim, 0.2, 1);
      for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) G.beam([x, y0, z], [x, y1, z], 0.2);
      for (let y = y0 + 12; y < y1; y += 16) G.box(0, y, 0, 2.7, 0.7, 2.7, 0, 0.2);
      G.box(0, y0 + 2, 0, 12, 4, 12, Math.PI / 4, 0.8);
    }));
    // four square frames turning round it, high up
    this.crown = [[150, 250, M.B], [96, 330, M.R], [60, 395, M.B], [36, 445, M.R]].map(([s, y, mask], k) => {
      const o = L.piece(mask, (G) => {
        const h = s / 2;
        for (const i of [-1, 1]) {
          girder(G, [-h, 0, i * h], [h, 0, i * h], 1 + s * 0.016, LOOK[worldOf(mask)], { bay: s / 4 });
          girder(G, [i * h, 0, -h], [i * h, 0, h], 1 + s * 0.016, LOOK[worldOf(mask)], { bay: s / 4 });
        }
      });
      o.position.y = y;
      o.castShadow = false;
      o.userData.w = (k % 2 ? -1 : 1) * (0.1 + k * 0.05);
      this.group.add(o);
      return o;
    });
    // a cube in a cube at every corner, the outer cube's three times the size
    const inst = (geo, mask, n, shadow = true) => {
      const o = new THREE.InstancedMesh(geo, L.mat(mask), n);
      o.frustumCulled = false;
      o.castShadow = shadow;
      o.receiveShadow = shadow;
      this.group.add(o);
      return o;
    };
    this.inst = inst;
    const n = ALL_CORNERS.length;
    this.cages = inst(built((G) => cage(G, 7, 0.3, LOOK.blue, 2.2)), M.B, n);
    this.hearts = inst(built((G) => heart(G, 3.4, 'red')), M.R, n);
    this.ties = inst(built((G) => {
      G.mat(LOOK.both.light, 0.3, 0.2, 1.8);
      for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) G.beam([x * 3.4, y * 3.4, z * 3.4], [x * 1.7, y * 1.7, z * 1.7], 0.09);
    }), M.X, n);
    this.nodes = ALL_CORNERS.map(([id]) => ({ c: CORNER.get(id), big: id[0] === 'O' }));
    this.buildFaces(world);
    this.t = 0;
    this.set([1, 0, 0]);
    world.animated.push((t) => {
      this.t = t;
      for (const o of this.crown) o.rotation.y = t * o.userData.w;
      this.place();
    });
  }

  set(w) {
    setPose(w);
    this.w = w;
    this.place();
  }
  place() {
    const w = this.w;
    this.nodes.forEach(({ c, big }, k) => {
      const [d1, d2] = lifts(c), s = big ? 3 : 1;
      _p.set(c.x, c.y + d1 * (w[1] || 0) + d2 * (w[2] || 0) + (big ? 30 : 13), c.z);
      _s.setScalar(s);
      _m.compose(_p, TILT, _s);
      this.cages.setMatrixAt(k, _m);
      this.ties.setMatrixAt(k, _m);
      this.hearts.setMatrixAt(k, _m.multiply(_m2.makeRotationY(this.t * 0.9)));
    });
    for (const o of [this.cages, this.ties, this.hearts]) o.instanceMatrix.needsUpdate = true;
  }

  // The cubes' faces: panes of thin glass, clear until you look along them, etched with rhombs that crowd in to the hub.
  buildFaces(world) {
    const N = 8;
    for (const mask of [M.B, M.R]) {
      const p = [], f = [], uv = [];
      for (const [ids, m] of FACES) {
        if (m !== mask) continue;
        const C = ids.map((id) => CORNER.get(id));
        // stop short of the edges: a road or a beam runs along each
        const e = 16 / Math.hypot(C[1].x - C[0].x, C[1].z - C[0].z);
        const at = (i, j) => {
          const u = e + ((1 - 2 * e) * i) / N, v = e + ((1 - 2 * e) * j) / N;
          const W = [(1 - u) * (1 - v), u * (1 - v), u * v, (1 - u) * v];
          const mix = (get) => W.reduce((a, w, q) => a + w * get(C[q]), 0);
          p.push(mix((c) => c.x), mix((c) => c.y), mix((c) => c.z));
          f.push(mix((c) => lifts(c)[0]), mix((c) => lifts(c)[1]));
          uv.push(u, v);
        };
        for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) at(i + a, j + b);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      g.setAttribute('aRide', new THREE.Float32BufferAttribute(f, 2));
      g.setAttribute('aUv', new THREE.Float32BufferAttribute(uv, 2));
      const K = LOOK[worldOf(mask)];
      const o = new THREE.Mesh(g, new THREE.ShaderMaterial({
        transparent: true, depthWrite: false, side: THREE.DoubleSide, clipping: true, premultipliedAlpha: true,
        blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
        uniforms: { ...NEXT, ...WAVE, ...world.layers.per(mask), ...POSE, uSide: { value: mask === M.B ? 640 : 300 }, uCol: { value: new THREE.Vector3(...K.light) }, uHot: { value: new THREE.Vector3(...K.hot) } },
        vertexShader: `#include <clipping_planes_pars_vertex>
          attribute vec2 aRide, aUv; uniform vec2 uFoldW; varying vec3 vP; varying vec2 vU;
          void main(){ vU = aUv; vP = position; vP.y += dot(aRide, uFoldW); vec4 mvPosition = viewMatrix * vec4(vP, 1.0); gl_Position = projectionMatrix * mvPosition;
          #include <clipping_planes_vertex>
          }`,
        fragmentShader: `#include <clipping_planes_pars_fragment>
          varying vec3 vP; varying vec2 vU; uniform vec3 uCol, uHot, uWaveC; uniform float uWaveR, uFrom, uTo, uLv, uHaze, uSide;
          ${SKY_GLSL}
          void main(){
            #include <clipping_planes_fragment>
            float lv = mix(uFrom, uTo, 1.0 - smoothstep(uWaveR - 40.0, uWaveR, distance(vP, uWaveC))) * uLv;
            if (lv < 0.01) discard;
            vec3 v = vP - cameraPosition; float dist = length(v); vec3 V = v / dist;
            vec3 n = normalize(cross(dFdx(vP), dFdy(vP))); if (dot(n, V) > 0.0) n = -n;
            float c = -dot(n, V), fr = pow(1.0 - c, 4.0);
            // the etching: an L at each step out from the hub, and fine rules between
            float m = max(vU.x, vU.y), q = log(m / 0.13) / log(0.86 / 0.13) * 7.0, fw = fwidth(q);
            float wide = 1.0 / (m * uSide * 0.27); // a metre, in steps
            float w0 = 0.32 * wide, w1 = 0.09 * wide;
            float ln = smoothstep(w0 + fw, w0, abs(q - floor(q + 0.5))) * step(q, 7.3) * min(1.0, 2.0 * w0 / fw + 0.12);
            float fine = smoothstep((w1 + fw) * 4.0, w1 * 4.0, abs(q * 4.0 - floor(q * 4.0 + 0.5))) * min(1.0, 2.0 * w1 / fw) * 0.3;
            // a slow pulse of light running out along it
            float run = pow(max(0.0, sin(q * 0.9 - uTime * 1.1)), 12.0);
            vec3 r = reflect(V, n); r.y = abs(r.y) + 0.02;
            vec3 sky = skyBase(normalize(r)) + skyGlow(normalize(r));
            float a = 0.05 + 0.45 * fr;
            vec3 col = (sky * 0.8 + uCol * 0.05) * a + uCol * (ln * (0.55 + 1.2 * run) + fine) + uHot * ln * run * 0.5;
            float fog = exp(-dist * uHaze * 0.5);
            gl_FragColor = vec4(col * fog * lv, a * 0.75 * lv);
          }`,
      }));
      o.frustumCulled = false;
      o.renderOrder = 4;
      this.group.add(o);
    }
  }
}
const _p = new THREE.Vector3(), _s = new THREE.Vector3(), _m = new THREE.Matrix4(), _m2 = new THREE.Matrix4(), _q = new THREE.Quaternion();

// ------------------------------------------------------------------ over the road
// A square inside a square, joined at the corners: the frames you drive through. A: the outer one, B: the inner.
function gate(L, A, B, ma, mb) {
  const at = (mask) => L.g(mask, A[0].x, A[0].z);
  const post = (mask, a, b, r, bright) => {
    const K = LOOK[worldOf(mask)];
    girder(at(mask), arr(a), arr(b), r, K, { bay: 6, light: bright });
  };
  for (const q of [1, 2, 3]) post(ma, A[q], A[(q + 1) % 4], 0.62, 2.6);
  for (let q = 0; q < 4; q++) post(mb, B[q], B[(q + 1) % 4], 0.3, 2.8);
  const G = at(M.X);
  G.mat(LOOK.both.light, 0.3, 0.3, 1.6);
  for (let q = 0; q < 4; q++) G.beam(arr(A[q]), arr(B[q]), 0.1);
  const K = LOOK[worldOf(ma)], g = at(ma);
  g.mat(K.trim, 0.25, 1);
  for (const q of [2, 3]) g.box(A[q].x, A[q].y, A[q].z, 2, 2, 2, 0, 0.3);
}

// The board over the grid: hung in a frame of its own.
function boardFrame(L, main, i, board, W, H) {
  const G = L.g(M.ALL, board.position.x, board.position.z);
  const P = (lat, y) => arr(main.point(i, lat, y));
  const e = main.halfW + 1.2, y = 7 + H + 0.5;
  G.mat([0.09, 0.09, 0.1], 0.3, 0.9, 0, KIND.PANEL, 0.4);
  for (const s of [-1, 1]) G.beam(P(s * e, -0.4), P(s * e, y), 0.42);
  G.beam(P(-e, y), P(e, y), 0.42);
  const yaw = board.rotation.y;
  G.box(board.position.x, board.position.y, board.position.z, W + 0.5, H + 0.5, 0.4, yaw, 0.08);
  G.mat(LOOK.both.light, 0.4, 0, 2.2);
  for (const s of [-1, 1]) G.box(board.position.x, board.position.y + s * (H / 2 + 0.3), board.position.z, W + 0.3, 0.1, 0.46, yaw, 0.01);
  board.translateZ(0.24);
}

// ------------------------------------------------------------------ scenery
// The crystal: one cube in a cube at a point of the lattice. Gathered here, drawn all together (build).
function atom(world, p, s, redOut) {
  (world.atoms ||= []).push([p.x, p.y, p.z, s, redOut]);
}
// A stack of cubes, each six tenths of the one under it and turned on it: the two worlds floor by floor.
function stackInto(get, x, z, y, yaw, size, k, levels = 5) {
  let s = size;
  for (let q = 0; q < levels; q++) {
    const wk = (k + q) % 2 ? 'red' : 'blue', K = LOOK[wk], G = get(wk);
    const a = yaw + q * 0.5236, cy = y + s / 2, e = Math.max(0.5, s * 0.022);
    G.mat(K.skin, 0.36, 0.8, 0, wk === 'red' ? KIND.RED_FACADE : KIND.BLUE_FACADE, hash(k * 7 + q), s);
    G.box(x, cy, z, s * 0.96, s * 0.96, s * 0.96, a, s * 0.02);
    // its twelve edges, in metal, with a line of light under the top ones
    const cs = Math.cos(a), sn = Math.sin(a), h = s / 2 - e;
    const P = (i, j, l) => [x + i * cs + l * sn, cy + j, z - i * sn + l * cs];
    G.mat(K.trim, 0.26, 1);
    for (const i of [-1, 1]) for (const j of [-1, 1]) {
      G.beam(P(-h, i * h, j * h), P(h, i * h, j * h), e);
      G.beam(P(i * h, -h, j * h), P(i * h, h, j * h), e);
      G.beam(P(i * h, j * h, -h), P(i * h, j * h, h), e);
    }
    G.box(x, y + s - e, z, s * 0.97, e * 0.8, s * 0.97, a, 0.1);
    G.mat(K.light, 0.4, 0, 2.6);
    const o = s / 2 + e * 0.05, yy = h - e * 1.5;
    for (const i of [-1, 1]) {
      G.beam(P(-h, yy, i * o), P(h, yy, i * o), e * 0.3);
      G.beam(P(i * o, yy, -h), P(i * o, yy, h), e * 0.3);
    }
    y += s;
    s *= 0.6;
  }
}
function stack(world, x, z, yaw, size, k) {
  stackInto((wk) => world.layers.g(wk === 'red' ? M.R : M.B, x, z), x, z, world.floorY, yaw, size, k);
  let s = size, y = world.floorY;
  for (let q = 0; q < 5; q++, y += s, s *= 0.6) {
    const a = yaw + q * 0.5236;
    world.layers.solids.push({ mask: (k + q) % 2 ? M.R : M.B, cx: x, cy: y + s / 2, cz: z, hw: s / 2, hh: s / 2, hd: s / 2, cs: Math.cos(a), sn: Math.sin(a) });
  }
}

function build(world) {
  const L = world.layers, F = world.frame, y = world.floorY;
  // ---- the crystal
  const atoms = world.atoms || [];
  const cageOf = {}, S = 16;
  for (const wk of ['red', 'blue']) {
    cageOf[wk] = [built((G) => cage(G, S, 0.42, LOOK[wk], 2)), built((G) => heart(G, S * 0.45, wk))];
  }
  for (const redOut of [true, false]) {
    const A = atoms.filter((a) => a[4] === redOut);
    if (!A.length) continue;
    const c = F.inst(cageOf[redOut ? 'red' : 'blue'][0], redOut ? M.R : M.B, A.length, false);
    const h = F.inst(cageOf[redOut ? 'blue' : 'red'][1], redOut ? M.B : M.R, A.length, false);
    A.forEach(([x, py, z, s], k) => {
      _m.compose(_p.set(x, py, z), TILT, _s.setScalar(s / S));
      c.setMatrixAt(k, _m);
      h.setMatrixAt(k, _m);
    });
  }
  // ---- a city of stacks out past the figure, and the frame of the next cube out standing over it all
  const far = { red: new Geo(), blue: new Geo() };
  for (let k = 0; k < 40; k++) {
    const a = ((k + 0.5) / 40) * Math.PI * 2 + (hash(k) - 0.5) * 0.09, r = 1260 + hash(k + 50) * 420;
    stackInto((wk) => far[wk], r * Math.cos(a), r * Math.sin(a), y, hash(k + 90) * 3, 60 + hash(k + 130) ** 2 * 100, k, 4);
  }
  for (const wk of ['red', 'blue']) {
    const o = new THREE.Mesh(far[wk].buffer(), L.mat(wk === 'red' ? M.R : M.B));
    o.frustumCulled = false;
    F.group.add(o);
  }
  const R2 = 1750;
  const rim = ANG.map((g, k) => [R2 * Math.cos(g * D), y + (k % 2 ? 0 : 520), R2 * Math.sin(g * D)]);
  const apex = [0, y + 1500, 0];
  const giant = L.piece(M.ALL, (G) => {
    const skin = [0.07, 0.065, 0.085];
    const edge = (a, b, wk) => girder(G, a, b, 10, { ...LOOK.all, trim: [0.3, 0.3, 0.36] }, { bay: 120, skin, glow: LOOK[wk].light, light: 2.2 });
    for (let k = 0; k < 6; k++) edge(rim[k], rim[(k + 1) % 6], k % 2 ? 'red' : 'blue');
    for (const k of [0, 2, 4]) edge(rim[k], apex, k === 2 ? 'red' : 'blue');
  });
  giant.frustumCulled = giant.castShadow = giant.receiveShadow = false;
  F.group.add(giant);
}

// ------------------------------------------------------------------ the floor
// Black mirror cut into rhombs, three to a hexagon, so it's a floor of cubes seen corner-on. Each of a cube's three faces
// tips the sky's reflection its own way, the cuts between them carry light, and hexagons ring out from the figure.
const FLOOR = `
  #include <clipping_planes_pars_fragment>
  varying vec3 vWP; uniform float uHaze;
  ${SKY_GLSL}
  float hexD(vec2 p){ p = abs(p); return max(p.x, p.x * 0.5 + p.y * 0.8660254); } // flat sides facing x
  void main(){
    #include <clipping_planes_fragment>
    vec3 v = vWP - cameraPosition; float dist = length(v); vec3 V = v / dist;
    const vec2 is = vec2(1.0, 1.7320508);
    vec2 p = vWP.xz / 58.0;
    vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / is.xyxy) + 0.5;
    vec4 h = vec4(p - c.xy * is, p - (c.zw + 0.5) * is);
    vec4 r = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, c.xy) : vec4(h.zw, c.zw + 0.5);
    float an = mod(atan(r.y, r.x) - 0.5235988, 6.2831853) / 2.0943951;
    float facet = floor(an), w = fract(an);
    float id = fract(sin(dot(r.zw, vec2(12.9898, 78.233)) + facet * 4.1) * 43758.5453);
    float px = fwidth(p.x) + fwidth(p.y);
    // metres to the nearest cut: a spoke of the hexagon, or its rim
    float spoke = min(w, 1.0 - w) * 2.0943951 * length(r.xy), rimD = 0.5 - hexD(r.xy);
    float cut = min(spoke, rimD);
    float ln = smoothstep(0.012 + px * 0.6, 0.012, cut) / (1.0 + px * 9.0);
    float halo = exp(-cut * 22.0) * 0.16 / (1.0 + px * 5.0);
    float n = texture2D(uNoise, vWP.xz * 0.011).r, g = texture2D(uNoise, vWP.xz * 0.09).r;
    // the reflection, tipped facet by facet
    float ang = facet * 2.0943951 + 0.4;
    vec3 N = normalize(vec3(cos(ang) * 0.035 + (g - 0.5) * 0.02, 1.0, sin(ang) * 0.035));
    vec3 R = reflect(V, N); R.y = abs(R.y) + 0.01; R = normalize(R);
    float s = max(dot(R, uSunDir), 0.0), m = max(dot(R, uMoonDir), 0.0);
    vec3 sky = skyBase(R) + skyGlow(R) * 0.9 + uSunW * vec3(4.0, 1.2, 0.35) * pow(s, 300.0) + uMoonW * vec3(0.8, 1.5, 2.2) * pow(m, 300.0);
    float fr = 0.07 + 0.93 * pow(1.0 - max(-V.y, 0.0), 4.0);
    float k = skySide(V);
    vec3 col = mix(vec3(0.022, 0.006, 0.012), vec3(0.004, 0.012, 0.030), k) * (0.5 + 0.55 * facet + 0.5 * id) * (0.6 + n);
    col += sky * fr * (0.45 + 0.25 * facet);
    // light in the cuts, the two worlds' colours by which way they run; a wave of it crosses the floor now and then
    float t = facet < 0.5 ? 0.0 : facet < 1.5 ? 1.0 : 0.5;
    vec3 hue = mix(vec3(1.0, 0.09, 0.05), vec3(0.04, 0.36, 1.0), t);
    hue = mix(hue, uSunW > uMoonW ? vec3(1.0, 0.10, 0.04) : vec3(0.04, 0.36, 1.0), abs(uSunW - uMoonW));
    float H = hexD(vWP.zx);
    float run = pow(max(0.0, sin(H * 0.012 - uTime * 0.9)), 10.0);
    col += hue * (ln * (0.5 + 2.0 * run) + halo * (0.6 + 1.6 * run));
    // the rings
    float q = (H / ${RO.toFixed(1)} * 0.8660254 - 0.0) / 0.2165, qi = floor(q + 0.5), fw = fwidth(q);
    float ring = step(4.5, qi) * step(qi, 12.5) * smoothstep(0.012 + fw, 0.012, abs(q - qi)) / (1.0 + fw * 12.0);
    col += mix(vec3(1.0, 0.12, 0.05) * uSunW, vec3(0.05, 0.40, 1.0) * uMoonW, uSunW > uMoonW + 0.5 ? 0.0 : uMoonW > uSunW + 0.5 ? 1.0 : mod(qi, 2.0)) * ring * 1.8;
    float fo = 1.0 - exp(-dist * uHaze * 0.85);
    gl_FragColor = vec4(mix(col, haze(V), fo), 1.0);
  }`;

// ------------------------------------------------------------------ the sky's hypercube
// Sixteen corners (±1, ±1, ±1, ±1) turned in the fourth dimension and thrown back into three: the red world's cube passes
// through the blue one's and comes out again. Machined bars, lit by the same sun and moon, and a block at each corner.
class SkyCube {
  constructor(world) {
    const E = [];
    for (let k = 0; k < 16; k++) for (let bit = 0; bit < 4; bit++) if (!(k & (1 << bit))) E.push([k, k | (1 << bit), bit === 3 ? 2 : k & 8 ? 1 : 0]);
    this.E = E;
    const m = world.main, yaw = Math.atan2(m.thx[0], m.thz[0]) - 0.03, el = 0.36;
    this.dir = new THREE.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
    const mat = new THREE.ShaderMaterial({
      uniforms: { ...NEXT, uKick: { value: 0 } },
      vertexShader: `attribute float aSet; varying vec3 vL, vN, vD; varying float vSet;
        void main(){ vL = position; vSet = aSet; mat3 im = mat3(instanceMatrix);
          vec3 s = vec3(dot(im[0], im[0]), dot(im[1], im[1]), dot(im[2], im[2]));
          vN = normalize(mat3(modelMatrix) * (im * (normal / max(s, vec3(1e-4)))));
          vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vD = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: `varying vec3 vL, vN, vD; varying float vSet; uniform float uKick;
        ${SKY_GLSL}
        void main(){
          vec3 n = normalize(vN), V = normalize(vD), r = reflect(V, n);
          vec3 hot = vSet < 0.5 ? vec3(1.0, 0.10, 0.04) : vSet < 1.5 ? vec3(0.04, 0.36, 1.0) : vec3(0.5, 0.10, 1.0);
          vec3 base = vSet < 0.5 ? vec3(0.34, 0.05, 0.03) : vSet < 1.5 ? vec3(0.07, 0.15, 0.30) : vec3(0.14, 0.07, 0.24);
          vec3 c = base * (0.10 + uSunW * vec3(1.5, 0.6, 0.3) * max(dot(n, uSunDir), 0.0) + uMoonW * vec3(0.4, 0.8, 1.5) * max(dot(n, uMoonDir), 0.0));
          c += (skyBase(vec3(r.x, abs(r.y), r.z)) + skyGlow(r)) * base * 2.6;
          // the light let into each side of a bar
          vec2 a = abs(vL.xy) * 2.0; float side = min(a.x, a.y), end = abs(vL.z) * 2.0;
          float f = fwidth(side);
          if (vSet < 2.5) c += hot * smoothstep(0.24 + f, 0.24 - f, side) * step(end, 0.999) * (1.7 + uKick * 2.0);
          c = mix(c, haze(V), 0.16);
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.mat = mat;
    const box = new THREE.BoxGeometry(1, 1, 1);
    box.setAttribute('aSet', new THREE.InstancedBufferAttribute(new Float32Array([...E.map((e) => e[2]), ...Array.from({ length: 16 }, (_, k) => (k & 8 ? 1 : 0))]), 1));
    this.mesh = new THREE.InstancedMesh(box, mat, E.length + 16);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = -2;
    this.v = Array.from({ length: 16 }, (_, k) => [k & 1 ? 1 : -1, k & 2 ? 1 : -1, k & 4 ? 1 : -1, k & 8 ? 1 : -1]);
    this.p = this.v.map(() => new THREE.Vector4());
    this.mesh.quaternion.setFromEuler(new THREE.Euler(Math.atan(Math.SQRT1_2), 0.3, Math.PI / 4));
    this.a = 0.6;
    this.b = 0;
  }
  update(dt, camera) {
    HYPER.kick = Math.max(0, HYPER.kick - dt / FOLD.T);
    this.a += dt * (0.2 + HYPER.kick * 1.4);
    this.b += dt * 0.05;
    this.mat.uniforms.uKick.value = HYPER.kick;
    this.mesh.position.copy(camera.position).addScaledVector(this.dir, 1650);
    const ca = Math.cos(this.a), sa = Math.sin(this.a), cb = Math.cos(this.b), sb = Math.sin(this.b);
    this.v.forEach(([x, y, z, w], k) => {
      const w1 = x * sa + w * ca, s = 2.7 / (2.7 - w1);
      this.p[k].set((x * ca - w * sa) * s * 100, (y * cb - z * sb) * s * 100, (y * sb + z * cb) * s * 100, s);
    });
    // one cube alone through a lens: the other folds away to nothing
    const sun = NEXT.uSunW.value, moon = NEXT.uMoonW.value, on = [sun, moon, Math.max(0, sun + moon - 1)];
    let k = 0;
    for (const [i, j, set] of this.E) {
      const a = this.p[i], b = this.p[j], t = 8 * ((a.w + b.w) / 2) * on[set] * (set === 2 ? 0.6 : 1);
      _z.set(b.x - a.x, b.y - a.y, b.z - a.z);
      const L = _z.length() || 1;
      _q.setFromUnitVectors(_fwd, _z.multiplyScalar(1 / L));
      _m.compose(_p.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), _q, _s.set(t + 1e-3, t + 1e-3, L * (on[set] > 0.02 ? 1 : 1e-3)));
      this.mesh.setMatrixAt(k++, _m);
    }
    this.p.forEach((a, q) => {
      const s = 19 * a.w * on[q & 8 ? 1 : 0] + 1e-3;
      this.mesh.setMatrixAt(k++, _m.compose(_p.set(a.x, a.y, a.z), _q.identity(), _s.setScalar(s)));
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
const _z = new THREE.Vector3(), _fwd = new THREE.Vector3(0, 0, 1);

// ------------------------------------------------------------------ the road's finish
// The deck is paved like a floor of cubes: three rhombs to a hexagon in three finishes, each under a film that turns colour
// with the angle you see it from. The film shows where light grazes it, so it runs ahead of you down the road.
const PAVE = `
  float cut_, facet_; vec2 cell_;
  void pave(vec2 p){
    const vec2 is = vec2(1.0, 1.7320508);
    vec4 c = floor(vec4(p, p - vec2(0.5, 1.0)) / is.xyxy) + 0.5;
    vec4 h = vec4(p - c.xy * is, p - (c.zw + 0.5) * is);
    vec4 r = dot(h.xy, h.xy) < dot(h.zw, h.zw) ? vec4(h.xy, c.xy) : vec4(h.zw, c.zw + 0.5);
    float an = mod(atan(r.y, r.x) - 0.5235988, 6.2831853) / 2.0943951, w = fract(an);
    facet_ = floor(an); cell_ = r.zw;
    vec2 q = abs(r.xy);
    cut_ = min(min(w, 1.0 - w) * 2.0943951 * length(r.xy), 0.5 - max(q.x, q.x * 0.5 + q.y * 0.8660254));
  }`;
const finish = (a, b, c) => `
  pave(vWP.xz / 4.2);
  float px = fwidth(vWP.x) / 4.2 + fwidth(vWP.z) / 4.2, near = 1.0 - smoothstep(0.12, 0.5, px);
  float r1 = fract(sin(dot(cell_, vec2(12.9898, 78.233)) + facet_ * 2.7) * 43758.5453);
  float seam = smoothstep(0.016 + px, 0.016, cut_) * near;
  vec3 V = normalize(cameraPosition - vWP);
  float cs = clamp(abs(dot(V, normalize(vWN))), 0.0, 1.0);
  float ph = cs * 1.9 + distance(vWP, cameraPosition) * 0.0035 + near * (facet_ * 0.31 + r1 * 0.22) + uTime * 0.02;
  float iu = 0.5 - 0.5 * cos(6.2831853 * ph);
  vec3 film = mix(${a}, ${b}, smoothstep(0.1, 0.9, iu)) + ${c} * 4.0 * iu * (1.0 - iu);
  float in_ = 1.0 - smoothstep(hw - 1.75, hw - 1.6, ax) * NEUTRAL;
  float graze = pow(1.0 - cs, 3.0);
  diffuseColor.rgb = mix(diffuseColor.rgb, (diffuseColor.rgb * 0.55 + vec3(0.012)) * (0.45 + 0.75 * facet_) * (0.8 + 0.4 * r1), in_ * near * 0.9);
  diffuseColor.rgb = mix(diffuseColor.rgb, film * 0.35, in_ * 0.35);
  nRough = mix(nRough, mix(0.32, 0.10, facet_ * 0.5) + 0.10 * n1.r, in_ * 0.75);
  nMetal = mix(nMetal, 0.55, in_ * 0.7);
  diffuseColor.rgb *= 1.0 - 0.8 * seam * in_;
  nBump += (viewMatrix * vec4(cos(facet_ * 2.09), 0.0, sin(facet_ * 2.09), 0.0)).xyz * 0.022 * near * in_;
  nEmis += film * in_ * (0.012 + 0.16 * graze) * (0.6 + 0.35 * facet_ * near + 0.4 * (1.0 - near));
  nEmis += film * in_ * smoothstep(0.05, 0.0, abs(cut_ - 0.05)) * near * 0.05;`;
const RED = 'vec3(1.0, 0.07, 0.05)', BLUE = 'vec3(0.03, 0.34, 1.0)', VIO = 'vec3(0.40, 0.03, 0.62)';

export default {
  skyline: false,
  lamps: false,
  roadPars: `${PAVE}\n`,
  road: {
    all: finish(RED, BLUE, VIO).replace('NEUTRAL', '1.0'),
    red: finish('vec3(0.45, 0.01, 0.02)', 'vec3(1.0, 0.24, 0.05)', 'vec3(0.2, 0.0, 0.05)').replace('NEUTRAL', '0.0'),
    blue: finish('vec3(0.0, 0.05, 0.45)', 'vec3(0.08, 0.55, 1.0)', 'vec3(0.0, 0.08, 0.2)').replace('NEUTRAL', '0.0'),
  },
  frame: (world) => new SolidFrame(world),
  gate,
  atom,
  stack,
  board: boardFrame,
  build,
  ride: bindRide,
  env(env, world) {
    env.floor.material.dispose();
    env.floor.material = new THREE.ShaderMaterial({ uniforms: { ...NEXT }, vertexShader: env.floorVert || VERT_FLOOR, fragmentShader: FLOOR, fog: false, clipping: true });
    env.hyper = new SkyCube(world);
    env.group.add(env.hyper.mesh);
  },
  envUpdate(env, dt, t, camera) {
    env.hyper.mesh.visible = env.sky.visible;
    env.hyper.update(dt, camera);
  },
};
const VERT_FLOOR = `
  #include <clipping_planes_pars_vertex>
  varying vec3 vWP;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
  }`;
void FOLD_PARS;
