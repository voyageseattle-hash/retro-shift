// NEXT GEN versions of the things standing on the road: blocks, blast doors, pillars, SHIFT shards and item gates. Each is
// built to the exact size the CLASSIC one has (track.js addObstacle), since that's what you hit.

import * as THREE from '../../vendor/three.js';
import { M } from '../world/shift.js';
import { KIND, NEXT, patchNext } from './shade.js';
import { LOOK } from './geo.js';
import { worldOf } from './layers.js';

export function nextObstacle(L, { type, w, h, len, mask }, root) {
  const wk = worldOf(mask);
  const K = LOOK[wk];
  const W = w * 2, D = len * 2;
  const seed = (L.world.obstacles.length * 0.618) % 1;
  const add = (fill) => {
    const m = L.piece(mask, fill);
    root.add(m);
    return m;
  };
  if (type === 'wall' || type === 'gate') {
    add((G) => {
      const x0 = -W / 2, n = Math.max(1, Math.round(W / 3.4)), pw = W / n;
      if (wk === 'blue') {
        // a dam of lit ice in a steel frame
        for (let k = 0; k < n; k++) {
          G.mat([0.02, 0.24, 0.85], 0.1, 0.0, 0.0, KIND.ICE, seed + k * 0.31);
          G.box(x0 + pw * (k + 0.5), 0.1, 0, pw * 0.94, h * 0.84, D * 0.62, 0, 0.16);
        }
        G.mat(K.trim, 0.22, 1);
        for (let k = 0; k <= n; k++) G.box(x0 + pw * k, 0, 0, 0.26, h, D * 0.86, 0, 0.05);
      } else {
        // a blast door: ribbed armour plates
        for (let k = 0; k < n; k++) {
          const x = x0 + pw * (k + 0.5);
          G.mat(K.skin.map((c) => c * 3.2), 0.3, 0.7, 0, KIND.PANEL, seed + k * 0.31);
          G.box(x, 0, 0, pw * 0.96, h * 0.9, D * 0.7, 0, 0.18);
          G.mat(K.trim, 0.3, 0.95);
          for (const s of [-1, 1]) G.box(x, h * 0.02, s * D * 0.37, pw * 0.16, h * 0.7, D * 0.16, 0, 0.06);
        }
      }
      // top rail, foot, and a lit band of chevrons on both faces
      G.mat(K.trim, 0.3, 0.95);
      G.box(0, h / 2 - 0.2, 0, W, 0.4, D, 0, 0.08);
      G.box(0, -h / 2 + 0.2, 0, W, 0.4, D, 0, 0.08);
      G.mat(K.hot, 0.4, 0, 5);
      for (const s of [-1, 1]) G.box(0, h / 2 - 0.2, s * (D / 2 + 0.02), W * 0.96, 0.12, 0.06, 0, 0.01);
      G.mat(K.light, 0.4, 0, 0, KIND.HAZARD, 0, 0.7);
      for (const s of [-1, 1]) G.quad([-W * 0.49, -0.35, s * (D * 0.45 + 0.04)], [W * 0.49, -0.35, s * (D * 0.45 + 0.04)], [W * 0.49, 0.35, s * (D * 0.45 + 0.04)], [-W * 0.49, 0.35, s * (D * 0.45 + 0.04)], [0, 0, s]);
    });
    return;
  }
  if (type === 'pillar') {
    add((G) => {
      G.mat(K.skin.map((c) => c * 2.6), 0.26, 0.8, 0, KIND.PANEL, seed);
      G.box(0, 0, 0, W * 0.92, h, D * 0.92, 0, 0.3);
      G.mat(K.hot, 0.4, 0, 5);
      for (const y of [-0.3, 0, 0.3]) G.box(0, y * h, 0, W * 0.98, 0.16, D * 0.98, 0, 0.3);
    });
    return;
  }
  // a block: red is an armoured furnace cube, blue a cube of ice held in a frame; the heart turns inside
  add((G) => {
    if (wk === 'blue') {
      G.mat([0.02, 0.22, 0.8], 0.08, 0, 0, KIND.ICE, seed);
      G.box(0, 0, 0, W * 0.86, h * 0.86, D * 0.86, 0, 0.2);
      G.mat(K.trim, 0.2, 1);
    } else {
      G.mat(K.hot, 0.5, 0, 1.6);
      G.box(0, 0, 0, W * 0.8, h * 0.8, D * 0.8, 0, 0.1);
      G.mat(K.skin.map((c) => c * 3.4), 0.26, 0.75, 0, KIND.PANEL, seed);
      // armour with a gap of fire between the plates
      for (const s of [-1, 1]) {
        for (const a of [-1, 1]) for (const b of [-1, 1]) {
          G.box(s * W * 0.45, a * h * 0.23, b * D * 0.23, W * 0.1, h * 0.42, D * 0.42, 0, 0.05);
          G.box(a * W * 0.23, b * h * 0.23, s * D * 0.45, W * 0.42, h * 0.42, D * 0.1, 0, 0.05);
          G.box(a * W * 0.23, s * h * 0.45, b * D * 0.23, W * 0.42, h * 0.1, D * 0.42, 0, 0.05);
        }
      }
      G.mat(K.trim, 0.25, 1);
    }
    const e = Math.min(W, h) * 0.075;
    for (const s of [-1, 1]) for (const t of [-1, 1]) {
      G.box(0, s * (h - e) * 0.5, t * (D - e) * 0.5, W, e, e, 0, 0.03);
      G.box(s * (W - e) * 0.5, 0, t * (D - e) * 0.5, e, h, e, 0, 0.03);
      G.box(s * (W - e) * 0.5, t * (h - e) * 0.5, 0, e, e, D, 0, 0.03);
    }
  });
}

// The hatch over a secret bore: a heavy six-sided collar and an iris of steel blades with ice between them. Returns the
// part that turns.
export function nextDoor(L, r, mask, root) {
  const K = LOOK[worldOf(mask)];
  const P = (a, q, z) => [Math.sin(a) * q, Math.cos(a) * q, z];
  root.add(L.piece(mask, (G) => {
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2, b = ((k + 1) / 6) * Math.PI * 2;
      G.mat(K.skin.map((c) => c * 2.4), 0.26, 0.85, 0, KIND.PANEL, 0.3);
      G.beam(P(a, r, 0), P(b, r, 0), 0.75, 0.6);
      G.mat(K.trim, 0.2, 1);
      G.box(...P(a, r, 0), 1.5, 1.5, 1.6, 0, 0.25);
      G.mat(K.hot, 0.4, 0, 2.6);
      for (const z of [-0.62, 0.62]) G.beam(P(a, r * 0.93, z), P(b, r * 0.93, z), 0.07, 0.05);
    }
  }));
  const iris = L.piece(mask, (G) => {
    const n = 9;
    for (let k = 0; k < n; k++) {
      const a = (k / n) * Math.PI * 2, z = (k % 3) * 0.09 - 0.09;
      G.mat(k % 3 === 1 ? [0.02, 0.22, 0.8] : K.trim, k % 3 === 1 ? 0.1 : 0.2, k % 3 === 1 ? 0 : 1, 0, k % 3 === 1 ? KIND.ICE : KIND.PANEL, k * 0.17);
      // a blade: from the collar in, curving past the middle
      let p0 = P(a, r * 0.95, z), p1 = P(a + 0.95, r * 0.95, z);
      for (let q = 1; q <= 5; q++) {
        const t = q / 5, a2 = a + t * 1.15, c0 = P(a2, r * (0.95 - 0.78 * t), z), c1 = P(a2 + 0.95 * (1 - t * 0.55), r * (0.95 - 0.70 * t), z);
        G.quad(p0, p1, c1, c0, [0, 0, 1]);
        G.quad(p0, p1, c1, c0, [0, 0, -1]);
        p0 = c0;
        p1 = c1;
      }
    }
    G.mat(K.hot, 0.4, 0, 2.4);
    for (let k = 0; k < 6; k++) G.beam(P((k / 6) * 6.2832, r * 0.17, 0), P(((k + 1) / 6) * 6.2832, r * 0.17, 0), 0.16, 0.06);
  });
  root.add(iris);
  return iris;
}

// The gantry an overhead board hangs from: two raked legs and a box truss across the road, the board in a deep housing.
export function nextGantry(world, path, i, side, { W, H, lift, mid, mask, color, yaw }) {
  const L = world.layers;
  const p = (s, y) => { const q = path.wpoint(i, s * (path.halfW + 1.5), 0, new THREE.Vector3()); return [q.x, q.y + y, q.z]; };
  const G = L.g(M.ALL, mid.x, mid.z);
  const T = LOOK.all;
  const top = lift + H + 0.5;
  const a = p(-1, top), b = p(1, top);
  G.mat([0.09, 0.09, 0.10], 0.38, 0.85, 0, KIND.PANEL, 0.4);
  for (const [e, s] of [[a, -1], [b, 1]]) {
    const f = p(s, -0.4);
    G.box(f[0], f[1] + 0.9, f[2], 1.3, 1.9, 1.3, yaw, 0.18);
    G.beam([f[0], f[1], f[2]], [e[0], e[1] + 0.3, e[2]], 0.28, 0.42);
  }
  // the truss: four rails and its bracing
  const fx = Math.sin(yaw) * 0.45, fz = Math.cos(yaw) * 0.45;
  const at = (t, u, v) => [a[0] + (b[0] - a[0]) * t + fx * v, a[1] + (b[1] - a[1]) * t + u, a[2] + (b[2] - a[2]) * t + fz * v];
  G.mat(T.trim.map((x) => x * 0.4), 0.35, 0.95);
  for (const u of [0, 0.95]) for (const v of [-1, 1]) G.beam(at(0, u, v), at(1, u, v), 0.09);
  const n = Math.round((path.halfW * 2 + 3) / 1.6);
  for (let k = 0; k < n; k++) for (const v of [-1, 1]) G.beam(at(k / n, k % 2 ? 0.95 : 0, v), at((k + 1) / n, k % 2 ? 0 : 0.95, v), 0.05);
  // the housing goes with the board's own world
  const B = L.g(mask, mid.x, mid.z);
  const c = [mid.x, mid.y + lift + H / 2, mid.z];
  B.mat([0.05, 0.05, 0.06], 0.4, 0.8, 0, KIND.PANEL, 0.7);
  B.box(c[0], c[1], c[2], W + 0.5, H + 0.5, 0.4, yaw, 0.08);
  const K = new THREE.Color(color);
  B.mat([K.r, K.g, K.b], 0.4, 0, 1.7);
  B.box(c[0], c[1] - H / 2 - 0.3, c[2], W + 0.3, 0.08, 0.46, yaw, 0.01);
  B.box(c[0], c[1] + H / 2 + 0.3, c[2], W + 0.3, 0.08, 0.46, yaw, 0.01);
}

// A SHIFT shard: a cut crystal, white-hot inside.
export function nextShard(L, mask, root) {
  const g = new THREE.OctahedronGeometry(0.62, 0);
  g.scale(0.72, 1.25, 0.72);
  const K = LOOK[worldOf(mask)];
  const m = new THREE.MeshPhysicalMaterial({ color: 0x050508, roughness: 0.04, metalness: 0.3, clearcoat: 1, flatShading: true, side: THREE.DoubleSide });
  patchNext(m, { per: L.per(mask), key: `shard${mask}`, envK: '0.4', specK: '0.4', neutral: mask === M.ALL, body: `
    vec3 gn = normalize(floor(normalize(cross(dFdx(vWP), dFdy(vWP))) * 20.0 + 0.5)); // (steadied: far from the origin the slopes shimmer)
    vec3 vw = normalize(cameraPosition - vWP);
    float f = pow(1.0 - abs(dot(gn, vw)), 1.5);
    // cut glass: each facet bends the light inside it its own way, and the edges carry it
    float turn = 0.5 + 0.5 * dot(gn, normalize(cross(vec3(0.0, 1.0, 0.0), vw)));
    float in1 = pow(abs(sin(dot(vWP, gn.yzx) * 5.0 + turn * 9.0)), 8.0);
    vec3 hue = ${mask === M.ALL ? 'mix(vec3(0.05, 0.35, 1.0), vec3(1.0, 0.08, 0.14), smoothstep(0.25, 0.75, turn))' : `vec3(${K.light.map((c) => c.toFixed(3)).join(',')})`};
    nEmis += hue * (0.22 + 1.9 * f + 0.5 * in1) + vec3(${K.hot.map((c) => c.toFixed(3)).join(',')}) * (f * f * 0.9 + in1 * 0.12);` });
  L.extra.push({ mask, mat: m });
  const o = new THREE.Mesh(g, m);
  o.castShadow = true;
  root.add(o);
}

// An item gate's crystal: cut glass, red one side of the seam and blue the other, a bright core inside and a steel ring
// turning round it. Anyone can take one in any lens, so through a lens the whole of it is that lens's colour.
const FREE = () => ({ uFrom: { value: 1 }, uTo: { value: 1 }, uLv: { value: 1 } });
const LOCAL = { vertPars: 'varying vec3 vLP;', vert: 'vLP = position;', pars: 'varying vec3 vLP;', neutral: true };
export function nextGate() {
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x08060c, roughness: 0.05, metalness: 0.2, clearcoat: 1, flatShading: true, transparent: true, depthWrite: false });
  patchNext(glass, { ...LOCAL, per: FREE(), key: 'gate', envK: '0.5', specK: '0.4', body: `
    vec3 gn = normalize(floor(normalize(cross(dFdx(vWP), dFdy(vWP))) * 20.0 + 0.5));
    vec3 vw = normalize(cameraPosition - vWP);
    float f = pow(1.0 - abs(dot(gn, vw)), 1.6);
    vec3 q = abs(vLP) / vec3(1.0, 1.35, 1.0);
    float e = min(q.x, min(q.y, q.z)), w = fwidth(e) * 0.8 + 0.003; // (an octahedron's edges lie where one of its axes is nought)
    float edge = 1.0 - smoothstep(w, w * 2.2, e);
    float in1 = pow(abs(sin(dot(vLP, vec3(3.1, 2.3, 2.7)) + dot(gn, vw) * 9.0)), 8.0);
    vec3 hue = mix(vec3(1.0, 0.07, 0.10), vec3(0.04, 0.34, 1.0), smoothstep(-0.05, 0.05, vLP.x));
    float turn = 0.5 + 0.5 * dot(gn, normalize(cross(vec3(0.0, 1.0, 0.0), vw)));
    float deep = 1.0 - smoothstep(0.0, 0.9, length(vLP));
    nEmis += hue * (0.10 + 0.55 * turn * turn + 1.3 * f + 0.75 * in1 + 0.8 * edge) + vec3(0.9, 0.75, 1.1) * (deep * deep * 0.5 + 0.10 * in1);
    diffuseColor.a = clamp(0.80 + 0.2 * f + edge, 0.0, 1.0);` });
  const steel = new THREE.MeshStandardMaterial({ color: 0x8c8a96, roughness: 0.22, metalness: 1 });
  patchNext(steel, { ...LOCAL, per: FREE(), key: 'gatering', body: `
    // a light let into its inner face, each half its own world's
    float rim = smoothstep(1.565, 1.535, length(vLP.xy));
    nEmis += mix(vec3(1.0, 0.07, 0.10), vec3(0.04, 0.34, 1.0), step(0.0, vLP.x)) * rim * 2.2;` });
  const heart = new THREE.MeshStandardMaterial({ color: 0x000000 });
  patchNext(heart, { ...LOCAL, per: FREE(), key: 'gatecore', body: 'nEmis += vec3(1.7, 1.45, 2.1);' });
  const g = new THREE.OctahedronGeometry(1, 0);
  g.scale(1, 1.35, 1);
  const c = new THREE.OctahedronGeometry(0.26, 0);
  c.scale(1, 1.5, 1);
  return { red: new THREE.Mesh(g, glass), blue: new THREE.Mesh(new THREE.TorusGeometry(1.6, 0.085, 10, 48), steel), core: new THREE.Mesh(c, heart) };
}

// The BRACE shield: a shell of light, clear where you look through it and bright round its rim, with a hex mesh in it.
export function nextShield() {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uTime: NEXT.uTime },
    vertexShader: 'varying vec3 vN, vV, vP; void main(){ vP = position; vec4 p = modelViewMatrix * vec4(position, 1.0); vV = -p.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }',
    fragmentShader: `varying vec3 vN, vV, vP; uniform float uTime;
      float hex(vec2 p){ p.x *= 1.1547; p.y += mod(floor(p.x), 2.0) * 0.5; p = abs(fract(p) - 0.5); return abs(max(p.x * 1.5 + p.y, p.y * 2.0) - 1.0); }
      void main(){
        float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.6);
        float h = 1.0 - smoothstep(0.02, 0.10, hex(vP.xz * 1.6 + vP.y));
        float sweep = 0.5 + 0.5 * sin(vP.y * 3.0 - uTime * 7.0);
        gl_FragColor = vec4(vec3(0.50, 0.26, 1.0) * (f * f * 1.1 + f * 0.16 + h * (0.02 + 0.4 * f) * (0.4 + sweep)), 1.0);
      }`,
  });
  return new THREE.Mesh(new THREE.SphereGeometry(2.7, 40, 24), m);
}

// Wreckage: a torn slab per piece of game/wreck.js's debris, tumbling as that says. Small hot ones (sparks) glow.
const _m = new THREE.Matrix4(), _x = new THREE.Vector3(), _y = new THREE.Vector3(), _z = new THREE.Vector3(), _k = new THREE.Color();
export function scrapMesh(n) {
  const g = new THREE.BoxGeometry(1, 1, 1);
  const mat = new THREE.MeshStandardMaterial({ roughness: 0.4, metalness: 0.7 });
  patchNext(mat, { per: { uFrom: { value: 1 }, uTo: { value: 1 }, uLv: { value: 1 } }, key: 'scrap', body: 'float hot = step(1.0, max(diffuseColor.r, diffuseColor.g)); nEmis += diffuseColor.rgb * hot;' });
  const m = new THREE.InstancedMesh(g, mat, n);
  m.setColorAt(0, _k.set(0xffffff));
  m.frustumCulled = false;
  m.castShadow = true;
  m.count = 0;
  return m;
}
export function drawScrap(mesh, P) {
  const cap = mesh.instanceMatrix.count;
  const from = Math.max(0, P.length - cap);
  let n = 0;
  for (let i = from; i < P.length; i++) {
    const q = P[i];
    const l = Math.hypot(q.hx, q.hy, q.hz) || 1e-3;
    const spark = q.max < 0.6;
    const s = Math.min(1, q.life / 0.4);
    _x.set(q.hx / l, q.hy / l, q.hz / l);
    _y.set(q.kx, q.ky, q.kz).addScaledVector(_x, -(_x.x * q.kx + _x.y * q.ky + _x.z * q.kz)).normalize();
    _z.crossVectors(_x, _y);
    const L = Math.min(1.1, l * 2) * s, w = (spark ? 0.025 : 0.10 + 0.22 * ((i * 0.618) % 1)) * s;
    _m.makeBasis(_x.multiplyScalar(L), _y.multiplyScalar(spark ? w : w * 0.18), _z.multiplyScalar(w));
    _m.setPosition(q.cx, q.cy, q.cz);
    mesh.setMatrixAt(n, _m);
    const k = spark ? 4 : 0.75;
    mesh.setColorAt(n, _k.setRGB(q.r * k, q.g * k, q.b * k));
    n++;
  }
  mesh.count = n;
  mesh.instanceMatrix.needsUpdate = true;
  mesh.instanceColor.needsUpdate = true;
}
