// The quake (game/quake.js) in NEXT GEN: cracked tarmac with its edges heaved up, boulders of each world's stone, lava with
// a skin on it, mountains that burn, and a road torn down to its foundations. The game's own code still decides everything
// and still moves its line drawings, which other code breaks into scraps; they're only taken out of the camera's sight
// here, and what's below is laid over the same numbers.

import * as THREE from '../../vendor/three.js';
import { M } from '../world/shift.js';
import { clamp, smoothstep } from '../core/util.js';
import { NEXT, SKY_GLSL, patchNext } from './shade.js';
import { Geo } from './geo.js';
import { S, RUIN, PULSE, chunk, dice, stoneMaterial } from './static/ruins-stone.js';
import { nextGantry } from './props.js';

const SOLID = { uFrom: { value: 1 }, uTo: { value: 1 }, uLv: { value: 1 } }; // (there in every lens)
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();
const FAR = 420; // metres: past this a zone isn't worth re-laying

// Out of every camera's sight, but still there for the code that owns it.
const hush = (o) => o.traverse((q) => q.layers.disable(0));

const LAVA_PARS = `
  uniform float rFrom, rTo, rLv;
  // how hot it is here: the lava is the red world's, on each side of a shift's ring
  float redHere(vec3 p){
    float ww = 5.0 + uWaveR * 0.12;
    return mix(rFrom, rTo, 1.0 - smoothstep(uWaveR - ww, uWaveR, distance(p, uWaveC))) * rLv;
  }
  // molten rock under a skin: x how much of the skin is open, y a heat to colour by
  vec3 lava(vec2 p, float t, float open){
    // rafts: cells that drift, soft-cornered, with the melt showing between them
    vec2 w = (texture2D(uNoise, p * 0.012 + t * vec2(0.003, 0.002)).rg - 0.5) * 1.6;
    vec2 q = (p + w) * 0.36 + t * vec2(0.05, 0.02);
    vec2 g = floor(q), f = q - g;
    float d1 = 9.0, d2 = 9.0;
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 o = vec2(float(i), float(j)), h = fract(sin(vec2(dot(g + o, vec2(127.1, 311.7)), dot(g + o, vec2(269.5, 183.3)))) * 43758.5453);
      vec2 r = o + 0.5 + 0.36 * sin(t * 0.25 + 6.283 * h) - f;
      float d = dot(r, r);
      if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d;
    }
    float b = texture2D(uNoise, (p + w) * 0.05 - t * vec2(0.004, 0.009)).r;
    float seam = sqrt(d2) - sqrt(d1) + (b - 0.5) * 0.16;
    float hot = 1.0 - smoothstep(open * 0.06, 0.06 + open * 0.34, seam);
    float core = 1.0 - smoothstep(0.0, 0.03 + open * 0.12, seam);
    return vec3(hot, core, b);
  }
  vec3 heatCol(float h){ return mix(mix(vec3(0.55, 0.015, 0.0), vec3(1.7, 0.22, 0.015), smoothstep(0.0, 0.55, h)), vec3(2.3, 1.05, 0.22), smoothstep(0.5, 1.0, h)); }`;

// A sheet that lies on the road: position is in the world, aK holds what the shader needs.
function sheetMaterial(redPer, key, pars, body, extra = {}) {
  const m = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.6, metalness: 0, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  return patchNext(m, {
    per: SOLID, key: `quake-${key}`, vertPars: 'attribute vec4 aK; varying vec4 vK;', vert: 'vK = aK;', pars: `varying vec4 vK;\n${LAVA_PARS}\n${pars}`, body,
    uniforms: { rFrom: redPer.uFrom, rTo: redPer.uTo, rLv: redPer.uLv, ...extra },
  });
}
function sheet(n, mat, order = 4) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute('normal', new THREE.BufferAttribute(Float32Array.from({ length: n * 3 }, (_, k) => (k % 3 === 1 ? 1 : 0)), 3));
  g.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(n * 4), 4));
  const o = new THREE.Mesh(g, mat);
  o.frustumCulled = false;
  o.receiveShadow = true;
  o.renderOrder = order;
  o.visible = false;
  return o;
}

export class NextQuake {
  constructor(Q) {
    this.Q = Q;
    this.world = Q.race.world;
    this.rnd = dice(777);
    this.red = this.world.layers.per(M.R);
    this.group = new THREE.Group();
    Q.group.add(this.group);
    this.uErupt = { value: 0 };
    this.uGrow = { value: 0 };
    this.stone = new Map(); // mask -> material, for the pieces that move
    this.crackMat = sheetMaterial(this.red, 'crack', 'uniform float uErupt;', `
      // vK: along the crack in metres, -1..1 across it, how open it is, a seed
      float n = texture2D(uNoise, vec2(vK.x * 0.21 + vK.w, vK.y * 0.13 + vK.w)).r;
      float wob = (n - 0.5) * 0.9;
      float d = abs(vK.y + wob * 0.35) + wob * 0.35;
      float gape = 0.30 * vK.z;
      float hole = 1.0 - smoothstep(gape, gape + 0.10, d);
      float broken = 1.0 - smoothstep(gape + 0.1, gape + 0.62, d + (n - 0.5) * 0.7);
      float red = redHere(vWP);
      vec3 quake = vec3(0.55, 0.22, 1.0) * 1.5;
      float slow = texture2D(uNoise, vec2(vK.x * 0.05 - uTime * 0.02, vK.w)).r;
      float heart0 = 1.0 - smoothstep(0.0, gape * 0.95 + 0.02, d);
      vec3 fire = heatCol(0.30 + 0.55 * heart0 * slow * 1.6);
      float heart = 1.0 - smoothstep(0.0, gape * 0.95 + 0.02, d);
      nEmis = mix(quake, mix(vec3(0.05, 0.10, 0.20), fire, red), uErupt) * pow(heart, 1.4) * step(0.02, vK.z);
      nEmis += mix(quake * 0.22, fire * 0.12 * red, uErupt) * broken * (1.0 - hole) * smoothstep(gape + 0.42, gape, d);
      diffuseColor.rgb = mix(vec3(0.040, 0.034, 0.046) * (0.5 + n), vec3(0.004), hole);
      diffuseColor.a = max(hole, broken * 0.85) * smoothstep(0.0, 0.06, vK.z);
      nRough = 0.9;
      nBump = (viewMatrix * vec4((n - 0.5) * 1.2, 0.0, sign(vK.y) * 0.35, 0.0)).xyz * broken;`, { uErupt: this.uErupt });
    this.poolMat = sheetMaterial(this.red, 'pool', 'uniform float uErupt;', `
      // vK: metres along, metres across, distance in from the edge (0..1), how far it has come up
      float red = redHere(vWP);
      float n = texture2D(uNoise, vK.xy * 0.11).r, n2 = texture2D(uNoise, vK.xy * 0.37).r;
      float in1 = vK.z * 2.2 + (n - 0.5) * 0.55 + (n2 - 0.5) * 0.25 - (1.0 - vK.w) * 1.3;
      diffuseColor.a = smoothstep(0.02, 0.10, in1);
      float lip = 1.0 - smoothstep(0.10, 0.42, in1);
      vec3 l = lava(vK.xy, uTime, mix(0.55, 0.95, smoothstep(0.2, 0.9, vK.z)));
      vec4 r4 = texture2D(uNoise, vK.xy * 0.19 + 0.2);
      vec3 crust = vec3(0.050, 0.022, 0.018) * (0.4 + 1.3 * r4.r);
      vec3 cold = vec3(0.030, 0.036, 0.055) * (0.5 + 1.4 * r4.r);
      diffuseColor.rgb = mix(cold, crust, red);
      nRough = mix(0.42, 0.75, red);
      nBump = (viewMatrix * vec4((r4.b - 0.5) * 1.6, 0.0, (r4.a - 0.5) * 1.6, 0.0)).xyz * (1.0 - l.x * red);
      // through blue it's set hard: a faint cold line where the seams were
      nEmis = mix(vec3(0.02, 0.09, 0.22) * l.y * 0.7, heatCol(l.x * 0.62 + l.y * 0.4) * l.x, red);
      // where it meets the road it burns brightest: this is what you steer by
      float edge = smoothstep(0.02, 0.12, in1) * (1.0 - smoothstep(0.12, 0.34, in1));
      nEmis += mix(vec3(0.02, 0.10, 0.24), vec3(2.2, 0.62, 0.07) * (0.85 + 0.15 * sin(uTime * 4.0 + vK.x)), red) * edge;
      diffuseColor.rgb *= 1.0 - 0.5 * lip;`, { uErupt: this.uErupt });
    this.waveMat = sheetMaterial(this.red, 'wave', '', `
      // vK.x: how high the ground stands here, 0..1
      float n = texture2D(uNoise, vWP.xz * 0.21).r;
      diffuseColor.rgb = vec3(0.085, 0.080, 0.100) * (0.4 + n);
      nRough = 0.55;
      diffuseColor.a = smoothstep(0.04, 0.35, vK.x);
      vec3 tint = mix(vec3(1.0, 0.10, 0.16), vec3(0.08, 0.36, 1.0), smoothstep(-2.0, 2.0, vK.y));
      nEmis = lensLight(tint) * (pow(vK.x, 5.0) * 0.9 + smoothstep(0.03, 0.0, abs(n - 0.5)) * vK.x * 1.2);`);
    this.glowMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uNoise: NEXT.uNoise, uTime: NEXT.uTime, uK: { value: 0 } },
      vertexShader: 'attribute vec2 aG; varying vec2 vG; void main(){ vG = aG; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uK; varying vec2 vG;
        void main(){ float n = texture2D(uNoise, vec2(vG.x * 0.05, vG.y * 0.16 - uTime * 0.11)).r;
          float k = pow(1.0 - vG.y, 2.0) * smoothstep(0.30, 0.75, n + 0.25 * (1.0 - vG.y));
          gl_FragColor = vec4(vec3(1.5, 0.30, 0.03) * k * uK, 1.0); }`,
    });
    this.buildVolcanoes();
  }

  mat(mask) {
    let m = this.stone.get(mask);
    if (!m) this.stone.set(mask, (m = stoneMaterial(mask === M.ALL ? SOLID : this.world.layers.per(mask), mask === M.R ? 'red' : mask === M.B ? 'blue' : 'all', false)));
    return m;
  }

  // ---------------------------------------------------------------- the zones
  zone(z) {
    const rnd = this.rnd, main = this.world.main, hw = main.halfW;
    const N = (z.next = { cracks: [], pools: [] });
    for (const c of z.cracks) {
      for (const l of [c.l, c.glow, c.glow2]) hush(l);
      // each piece of the crack is a strip that narrows toward its tip
      const n = c.pts.length / 2;
      const mesh = sheet(n * 6, this.crackMat, 5);
      const chips = [];
      const K = mesh.geometry.getAttribute('aK');
      const seed = rnd();
      let u = 0;
      for (let k = 0; k < n; k++) {
        const [a, b] = [c.pts[k * 2], c.pts[k * 2 + 1]];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        for (const [q, [e, s]] of [[0, -1], [0, 1], [1, 1], [0, -1], [1, 1], [1, -1]].entries()) K.setXYZW(k * 6 + q, u + e * len, s, 1, seed);
        u += len;
        // slabs of road heaved up beside it
        if (Math.abs(a[1]) < hw - 1 && rnd() < 0.75) chips.push({ k, s: a[0] + (b[0] - a[0]) * rnd() + (rnd() - 0.5) * 1.6, lat: a[1] + (b[1] - a[1]) * rnd() + (rnd() - 0.5) * 1.6, r: 0.5 + rnd() * 0.75, a: rnd() * 6.3, tilt: 0.12 + rnd() * 0.3 });
      }
      const slab = new THREE.InstancedMesh(this.slabGeo(), this.mat(M.ALL), Math.max(1, chips.length));
      slab.frustumCulled = false;
      slab.castShadow = slab.receiveShadow = true;
      slab.count = 0;
      this.group.add(mesh, slab);
      N.cracks.push({ c, n, mesh, slab, chips });
    }
    hush(z.ripple.l);
    N.rows = Math.floor(z.n);
    N.cols = 8;
    N.wave = sheet(N.rows * N.cols * 6, this.waveMat, 4);
    this.group.add(N.wave);
    for (const p of z.pools) {
      for (const o of p.meshes) hush(o);
      const rows = p.rows * 3, cols = 10;
      const mesh = sheet(rows * cols * 6, this.poolMat, 4);
      // a stiffening crust: plates of it riding on the melt
      const plates = Array.from({ length: 16 }, () => ({ u: 0.08 + rnd() * 0.84, v: (rnd() - 0.5) * 1.5, r: 0.45 + rnd() * 0.75, a: rnd() * 6.3, ph: rnd() * 6 }));
      const crust = new THREE.InstancedMesh(this.slabGeo(), this.mat(M.R), plates.length);
      crust.frustumCulled = false;
      crust.visible = false;
      this.group.add(mesh, crust);
      N.pools.push({ p, rows, cols, mesh, plates, crust });
    }
    // the sign on a real gantry
    hush(z.sign.posts);
    this.gantry(z);
    if (z.shape) this.capture(z);
    if (z.lips) {
      for (const l of [z.lips[0].l, z.lips[1].l, z.seam.l, z.tear, z.seamGlow]) hush(l);
      this.buildRift(z);
    }
  }
  slabGeo() {
    if (this._slab) return this._slab;
    const G = new Geo();
    G.mat([0.10, 0.085, 0.11], 0.8, 0, 0, S.PLAIN, 0.4);
    chunk(G, 0, 0, 0, 1.7, 0.42, 1.25, dice(5), [0, 0, 0], 0.4);
    return (this._slab = G.buffer());
  }

  // The kit draws the road and its barriers outside the batches game/quake.js carries along with a plate, so they're caught
  // here the same way. In the rift the triangles over the gap are folded away once it opens.
  capture(z) {
    const main = this.world.main, hw = main.halfW;
    const seen = new Set(z.verts.map((v) => v.P));
    const S1 = [];
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (let k = 0; k < z.span; k++) {
      const i = main.wrap(z.i0 + k), x = main.px[i], zz = main.pz[i];
      S1.push([x, main.py[i], zz, main.rightX(i), main.rightZ(i), main.thx[i], main.thz[i]]);
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, zz); z1 = Math.max(z1, zz);
    }
    const pad = hw + 3;
    this.world.group.traverse((o) => {
      const P = o.geometry?.getAttribute?.('position');
      if (!P || seen.has(P) || !o.isMesh || o.isInstancedMesh || !(o.userData.road || o.userData.mask !== undefined)) return;
      const list = [];
      const deep = o.userData.quarry && o.userData.mask === M.ALL ? 7.2 : 3.5; // (the viaduct's arches go down with it)
      for (let v = 0; v < P.count; v++) {
        const x = P.getX(v), y = P.getY(v), zz = P.getZ(v);
        if (x < x0 - pad || x > x1 + pad || zz < z0 - pad || zz > z1 + pad) continue;
        let best = -1, bd = 1e9, bl = 0;
        for (let k = 0; k < S1.length; k++) {
          const s = S1[k], dx = x - s[0], dz = zz - s[2];
          const along = Math.abs(dx * s[5] + dz * s[6]);
          if (along > main.ds * 0.75) continue;
          const lat = dx * s[3] + dz * s[4], d = along + Math.abs(lat) * 0.01;
          if (Math.abs(lat) <= hw + 1.2 && y - s[1] < 3.5 && s[1] - y < deep && d < bd) { bd = d; best = k; bl = lat; }
        }
        if (best >= 0) list.push(v, best, bl, y);
      }
      if (list.length) {
        o.frustumCulled = false;
        z.verts.push({ P, list: Float32Array.from(list) });
      }
    });
    const gap = z.shape.gap;
    if (!gap) return;
    const a = Math.round(gap[0] / main.ds), b = Math.round(gap[1] / main.ds);
    z.next.fold = z.verts.map(({ P, list }) => {
      const tris = new Set();
      for (let q = 0; q < list.length; q += 4) if (list[q + 1] >= a && list[q + 1] < b) tris.add(Math.floor(list[q] / 3));
      return { P, tris: [...tris] };
    });
  }
  // After game/quake.js has moved a plate.
  plate(z, k) {
    if (!z.next.fold || k < 0.12) return;
    for (const { P, tris } of z.next.fold) for (const t of tris) {
      const v = t * 3, x = P.getX(v), y = P.getY(v), zz = P.getZ(v);
      P.setXYZ(v + 1, x, y, zz);
      P.setXYZ(v + 2, x, y, zz);
    }
  }

  // The tear: two broken walls of old road, footing and rock going down to a river of fire, with the deck's own edges
  // hanging over them.
  buildRift(z) {
    const cols = 26, rows = 6, rnd = this.rnd;
    const R = (z.next.rift = { cols, rows, jit: Array.from({ length: 2 }, () => Array.from({ length: (cols + 1) * (rows + 1) }, () => rnd())), blocks: [] });
    const G = new Geo();
    for (let k = 0; k < 2 * cols * rows * 6; k++) G.v([0, 0, 0], [0, 1, 0], 0, 0);
    const row = [[0.15, 0.14, 0.16], [0.20, 0.17, 0.17], [0.15, 0.085, 0.075], [0.12, 0.055, 0.045], [0.11, 0.035, 0.028], [0.10, 0.026, 0.02]];
    const g = G.buffer();
    R.mesh = new THREE.Mesh(g, this.mat(M.ALL));
    const col = g.getAttribute('color'), aM = g.getAttribute('aM'), aU = g.getAttribute('aU');
    for (let s = 0, v = 0; s < 2; s++) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) for (let q = 0; q < 6; q++, v++) {
      col.setXYZ(v, ...row[r]);
      aM.setXYZW(v, 0.85, 0, 0, S.BREAK);
      aU.setXYZW(v, c, r, s * 0.4 + 0.1, 1);
    }
    R.lava = sheet(cols * 6, this.poolMat, 3);
    const n = cols * 6;
    const gg = new THREE.BufferGeometry();
    gg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    gg.setAttribute('aG', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    R.glow = new THREE.Mesh(gg, this.glowMat);
    R.glow.renderOrder = 6;
    // blocks of the deck hanging off either lip
    R.slab = new THREE.InstancedMesh(this.slabGeo(), this.mat(M.ALL), 30);
    for (let k = 0; k < 30; k++) R.blocks.push({ e: k % 2, l: ((k + rnd()) / 30) * 2 - 1, r: 0.9 + rnd() * 1.1, a: (rnd() - 0.5) * 1.2, t: rnd(), d: rnd() });
    for (const o of [R.mesh, R.lava, R.glow, R.slab]) {
      o.frustumCulled = false;
      o.visible = false;
      this.group.add(o);
    }
    R.mesh.castShadow = R.mesh.receiveShadow = R.slab.castShadow = R.slab.receiveShadow = true;
  }

  drawZone(z, env, lv, viewer) {
    const N = z.next, main = this.world.main, hw = main.halfW, t = this.Q.t;
    main.point(z.i0 + Math.floor(z.n / 2), 0, 0, _a);
    const near = viewer.pos.distanceTo(_a) - z.len * 0.5 < FAR;
    const at = (s, lat, h, out) => {
      const x = s / main.ds, i = Math.floor(x);
      main.point(z.i0 + i, lat, h, _c);
      main.point(z.i0 + i + 1, lat, h, _d);
      return out.copy(_c).lerp(_d, x - i);
    };
    // (only re-laid when something has changed under them)
    const state = `${z.grow.toFixed(3)}|${z.k.toFixed(3)}`;
    const moved = near && N.state !== state;
    if (moved) N.state = state;
    for (const C of N.cracks) {
      const shown = Math.floor(C.n * z.grow);
      C.mesh.visible = near && shown > 0;
      C.slab.visible = near && shown > 0;
      if (!moved || !shown) continue;
      const P = C.mesh.geometry.getAttribute('position'), K = C.mesh.geometry.getAttribute('aK');
      for (let k = 0; k < C.n; k++) {
        const [a, b] = [C.c.pts[k * 2], C.c.pts[k * 2 + 1]];
        // open toward the root, closing to nothing at the tip
        const w = (e) => 0.35 + 0.85 * clamp((shown - k - e) / 3, 0, 1);
        const dx = b[0] - a[0], dl = b[1] - a[1], l = Math.hypot(dx, dl) || 1;
        const cl = (q) => clamp(q, -hw - 0.25, hw + 0.25);
        for (const [q, [e, s]] of [[0, -1], [0, 1], [1, 1], [0, -1], [1, 1], [1, -1]].entries()) {
          const p = e ? b : a, ww = w(e);
          if (k >= shown) P.setXYZ(k * 6 + q, 0, -1e4, 0);
          else {
            // (a little past the join, so the pieces run into each other)
            at(p[0] + (e ? 1 : -1) * (dx / l) * 0.25 + (dl / l) * s * ww, cl(p[1] + (e ? 1 : -1) * (dl / l) * 0.25 - (dx / l) * s * ww), 0.035, _a);
            P.setXYZ(k * 6 + q, _a.x, _a.y, _a.z);
          }
          K.setZ(k * 6 + q, clamp((shown - k - e) / 2.5, 0.12, 1));
        }
      }
      P.needsUpdate = K.needsUpdate = true;
      let n = 0;
      for (const h of C.chips) {
        const up = clamp((shown - h.k) / 4, 0, 1);
        if (!up) continue;
        at(h.s, clamp(h.lat, -hw + 0.6, hw - 0.6), -0.12 + 0.17 * up * h.r, _a);
        _q.setFromEuler(_e.set(h.tilt * up, h.a, h.tilt * 0.6 * up));
        C.slab.setMatrixAt(n++, _m.compose(_a, _q, _b.setScalar(h.r * 0.8)));
      }
      C.slab.count = n;
      C.slab.instanceMatrix.needsUpdate = true;
    }
    this.drawWave(z, N, env, at, near);
    for (const L of N.pools) this.drawPool(L, at, near, t);
    if (N.rift) this.drawRift(z, N.rift, at, near, lv, t);
  }

  // The ground rolls under you while it shakes.
  drawWave(z, N, env, at, near) {
    const main = this.world.main, hw = main.halfW, t = this.Q.t;
    N.wave.visible = near && env > 0.02;
    if (!N.wave.visible) return;
    const P = N.wave.geometry.getAttribute('position'), K = N.wave.geometry.getAttribute('aK'), Nn = N.wave.geometry.getAttribute('normal');
    const lift = (s) => Math.max(0, Math.sin(s * 0.2 - t * 10)) ** 2;
    let q = 0;
    for (let r = 0; r < N.rows; r++) {
      const s0 = r * main.ds, s1 = s0 + main.ds, w0 = lift(s0), w1 = lift(s1);
      const i = main.wrap(z.i0 + r);
      const sl = clamp((w1 - w0) * 0.55, -0.5, 0.5);
      const gap = !main.mask[i];
      for (let c = 0; c < N.cols; c++) {
        const l0 = -hw + (c / N.cols) * hw * 2, l1 = -hw + ((c + 1) / N.cols) * hw * 2;
        for (const [s, l, w] of [[s0, l0, w0], [s0, l1, w0], [s1, l1, w1], [s0, l0, w0], [s1, l1, w1], [s1, l0, w1]]) {
          const e = Math.cos((l / hw) * Math.PI * 0.5);
          at(s, l, 0.05 + env * 0.7 * w * (0.4 + 0.6 * e), _a);
          P.setXYZ(q, _a.x, gap ? -1e4 : _a.y, _a.z);
          Nn.setXYZ(q, -main.thx[i] * sl, 1, -main.thz[i] * sl);
          K.setXYZW(q++, w * env, l, 0, 0);
        }
      }
    }
    P.needsUpdate = K.needsUpdate = Nn.needsUpdate = true;
  }

  drawPool(L, at, near, t) {
    const p = L.p, on = p.on, mid = (p.lat0 + p.lat1) / 2, halfW = (p.lat1 - p.lat0) / 2, len = p.s1 - p.s0;
    const vis = near && on > 0.01;
    L.mesh.visible = L.crust.visible = vis;
    if (!vis) return;
    const half = (u) => halfW * (0.45 + 0.55 * Math.max(0, Math.sin(u * Math.PI)) ** 0.5);
    const state = `${p.z.k.toFixed(3)}|${on.toFixed(2)}`;
    if (L.state !== state) {
      L.state = state;
      const P = L.mesh.geometry.getAttribute('position'), K = L.mesh.geometry.getAttribute('aK');
      let q = 0;
      for (let r = 0; r < L.rows; r++) for (let c = 0; c < L.cols; c++) for (const [e, f] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
        // (out to exactly where it burns you: half() is the game's own outline)
        const u = (r + e) / L.rows, v = -1 + ((c + f) / L.cols) * 2, h = half(u) + 0.35;
        const s = p.s0 + u * len, l = mid + v * h;
        const e0 = (1 - Math.abs(v)) * h, e1 = Math.min(u, 1 - u) * len + 0.25, m = 2.6;
        // (the corners rounded off)
        const inn = Math.max(0, e0 < m && e1 < m ? m - Math.hypot(m - e0, m - e1) : Math.min(e0, e1)) / 3.0;
        // it stands a little proud of the road, thickest in the middle
        at(s, l, 0.045 + 0.10 * Math.min(1, inn) * on, _a);
        P.setXYZ(q, _a.x, _a.y, _a.z);
        K.setXYZW(q++, s, l, Math.min(1, inn), on);
      }
      P.needsUpdate = K.needsUpdate = true;
    }
    L.plates.forEach((k, n) => {
      const h = half(k.u);
      at(p.s0 + ((k.u + t * 0.004) % 0.84 + 0.08) * len, mid + k.v * 0.62 * h, 0.02 + Math.sin(t * 1.1 + k.ph) * 0.035, _a);
      _q.setFromEuler(_e.set(Math.sin(t * 0.8 + k.ph) * 0.07, k.a + t * 0.03, Math.cos(t * 0.9 + k.ph) * 0.07));
      L.crust.setMatrixAt(n, _m.compose(_a, _q, _b.set(k.r * on, k.r * 0.7 * on, k.r * on)));
    });
    L.crust.instanceMatrix.needsUpdate = true;
  }

  drawRift(z, R, at, near, lv, t) {
    const vis = near && z.k > 0.1;
    for (const o of [R.mesh, R.lava, R.glow, R.slab]) o.visible = vis;
    if (!vis) return;
    this.glowMat.uniforms.uK.value = z.k * (0.25 + 0.75 * lv);
    if (R.state === z.k) return;
    R.state = z.k;
    const [g0, g1] = z.shape.gap, main = this.world.main, hw = main.halfW + 0.7;
    const a = Math.round(g0 / main.ds) * main.ds, b = Math.round(g1 / main.ds) * main.ds;
    const deep = 11 * z.k;
    const P = R.mesh.geometry.getAttribute('position'), Nn = R.mesh.geometry.getAttribute('normal');
    const V = (s, r, c, out) => {
      const J = R.jit[s][r * (R.cols + 1) + c], f = r / R.rows;
      const l = -hw + (c / R.cols) * hw * 2;
      // each wall bulges and steps out as it goes down, to meet near the fire
      const out1 = (0.15 + 3.2 * f ** 1.3 + (J - 0.5) * (r ? 1.7 : 0.9)) * z.k;
      const edge = s ? b : a - main.ds * 1.0;
      at(edge, l, 0, out);
      const y = out.y;
      at(edge + (s ? -out1 : out1), l, 0, out);
      out.y = y - (r ? deep * f + (R.jit[s][((r * 31 + c * 7) % R.jit[s].length)] - 0.5) * 1.1 : 0.05);
      return out;
    };
    let v = 0;
    const A = [0, 1, 2, 3].map(() => new THREE.Vector3()), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
    const i0 = main.wrap(z.i0 + Math.round(g0 / main.ds)), fx = main.thx[i0], fz = main.thz[i0];
    for (let s = 0; s < 2; s++) for (let r = 0; r < R.rows; r++) for (let c = 0; c < R.cols; c++) {
      V(s, r, c, A[0]); V(s, r, c + 1, A[1]); V(s, r + 1, c + 1, A[2]); V(s, r + 1, c, A[3]);
      for (const T of [[0, 1, 2], [0, 2, 3]]) {
        const n = e1.subVectors(A[T[1]], A[T[0]]).cross(e2.subVectors(A[T[2]], A[T[0]])).normalize();
        if ((n.x * fx + n.z * fz) * (s ? -1 : 1) < 0) n.negate();
        for (const q of T) { P.setXYZ(v, A[q].x, A[q].y, A[q].z); Nn.setXYZ(v++, n.x, n.y, n.z); }
      }
    }
    P.needsUpdate = Nn.needsUpdate = true;
    // the fire at the bottom, and the light coming up off it
    const L = R.lava.geometry.getAttribute('position'), K = R.lava.geometry.getAttribute('aK');
    const W = R.glow.geometry.getAttribute('position'), U = R.glow.geometry.getAttribute('aG');
    const mid = (a + b) / 2;
    at(a - main.ds, 0, 0, _b);
    const yb = _b.y - deep + 1.6;
    for (let c = 0, q = 0; c < R.cols; c++) for (const [e, f] of [[0, 0], [0, 1], [1, 1], [0, 0], [1, 1], [1, 0]]) {
      const l = -hw + ((c + e) / R.cols) * hw * 2;
      at(mid + (f ? 5 : -5), l, 0, _a);
      L.setXYZ(q, _a.x, yb, _a.z);
      K.setXYZW(q, mid + (f ? 5 : -5), l, 0.9, 1);
      at(mid, l, 0, _a);
      W.setXYZ(q, _a.x, yb + f * 9 * z.k, _a.z);
      U.setXY(q++, l, f);
    }
    L.needsUpdate = K.needsUpdate = W.needsUpdate = U.needsUpdate = true;
    R.blocks.forEach((k, n) => {
      at(k.e ? b + 0.2 : a - main.ds - 0.2, k.l * (hw - 0.8), -0.45 - k.d * 0.5, _a);
      _q.setFromEuler(_e.set(0, Math.atan2(fx, fz), 0)).multiply(_q2.setFromEuler(_e.set((k.e ? -1 : 1) * (0.1 + k.t * 0.5) * z.k, k.a, 0)));
      R.slab.setMatrixAt(n, _m.compose(_a, _q, _b.set(k.r, 1.7, k.r * 1.2)));
    });
    R.slab.instanceMatrix.needsUpdate = true;
  }

  // ---------------------------------------------------------------- the mountains
  buildVolcanoes() {
    this.peaks = [];
    this.rockMat = patchNext(new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0 }), {
      per: SOLID, key: 'quake-peak', vertPars: 'attribute vec4 aK; varying vec4 vK;', vert: 'vK = aK;', pars: `varying vec4 vK; uniform float uErupt;\n${LAVA_PARS}`,
      uniforms: { rFrom: this.red.uFrom, rTo: this.red.uTo, rLv: this.red.uLv, uErupt: this.uErupt },
      body: `
        // vK: angle round it, height up it (0..1), how deep in a gully, metres
        float red = redHere(vWP);
        vec4 a = texture2D(uNoise, vWP.xz * 0.011), b = texture2D(uNoise, vec2(vK.x * 3.0, vK.y * 1.1));
        vec4 f = texture2D(uNoise, vWP.xz * 0.055 + vWP.y * 0.03);
        vec3 rock = mix(vec3(0.075, 0.062, 0.080), vec3(0.17, 0.095, 0.085), a.r) * (0.35 + 1.2 * f.r);
        rock *= 1.0 - 0.55 * vK.z;
        rock *= mix(1.0, 0.45, smoothstep(0.7, 1.0, vK.y));
        diffuseColor.rgb = rock;
        nRough = 0.92;
        nBump = (viewMatrix * vec4((f.b - 0.5) * 1.5 + (a.b - 0.5), 0.0, (f.a - 0.5) * 1.5 + (a.a - 0.5), 0.0)).xyz;
        // rivers of it down the gullies, running, widest near the top
        float path = vK.z + (b.r - 0.5) * 0.7 - 0.62 + 0.22 * vK.y;
        float reach = smoothstep(1.0 - uErupt * 1.02, 1.06 - uErupt * 0.95, vK.y + (b.g - 0.5) * 0.06);
        float river = smoothstep(0.0, 0.10, path) * reach;
        float run = texture2D(uNoise, vec2(vK.x * 5.0, vK.y * 1.4 + uTime * 0.018)).r;
        vec3 fire = heatCol(clamp(0.25 + run * 0.75 + 0.30 * smoothstep(0.05, 0.25, path), 0.0, 1.0));
        nEmis = fire * river * red * (0.45 + 0.75 * run);
        nEmis += vec3(1.0, 0.12, 0.015) * smoothstep(-0.28, 0.04, path) * reach * red * 0.16;
        // the rim, lit from inside
        nEmis += vec3(1.6, 0.30, 0.03) * smoothstep(0.93, 1.0, vK.y) * uErupt * red * 0.8;
        // through blue it has gone out: grey rock, a cold gleam where the rivers were
        nEmis += vec3(0.01, 0.05, 0.14) * river * (1.0 - red);`,
    });
    const smoke = (this.smokeMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...NEXT, uErupt: this.uErupt, rLv: { value: 1 } },
      vertexShader: `varying vec2 vU; varying vec3 vW; varying float vS;
        void main(){ vU = uv; vec4 c = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vS = fract(c.x * 0.013 + c.z * 0.007);
          vec3 v = cameraPosition - c.xyz; vec2 r = normalize(vec2(v.z, -v.x));
          // it leans with the wind, spreading as it climbs
          vec3 p = c.xyz + vec3(r.x, 0.0, r.y) * position.x * (0.35 + 1.3 * uv.y) + vec3(60.0, 0.0, 34.0) * uv.y * uv.y; p.y += position.y; vW = p;
          gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `varying vec2 vU; varying vec3 vW; varying float vS; uniform float uErupt, rLv; ${SKY_GLSL}
        void main(){
          vec2 q = vec2((vU.x - 0.5) * (0.35 + 1.3 * vU.y), vU.y * 1.7);
          vec2 w = texture2D(uNoise, q * 0.35 + vec2(vS, -uTime * 0.014)).ba - 0.5;
          float n = texture2D(uNoise, q * 0.42 + w * 0.10 + vec2(vS, -uTime * 0.030)).r;
          float m = texture2D(uNoise, q * 1.15 + w * 0.12 + vec2(vS * 2.0, -uTime * 0.045)).r;
          float d = n * 0.62 + m * 0.38;
          float body = 1.0 - smoothstep(0.10, 0.48, abs(vU.x - 0.5));
          float a = smoothstep(0.52 - 0.32 * body, 0.70 - 0.22 * body, d) * body * smoothstep(0.0, 0.03, vU.y) * smoothstep(1.0, 0.45, vU.y);
          vec3 dir = normalize(vW - cameraPosition);
          vec3 base = mix(vec3(0.05, 0.022, 0.030), haze(dir), 0.35 + 0.35 * vU.y);
          float lit = exp(-vU.y * 5.5);
          vec3 c = base * (0.55 + 0.9 * m) + vec3(1.5, 0.26, 0.03) * lit * smoothstep(0.35, 0.75, m) * rLv * uErupt * 1.3;
          gl_FragColor = vec4(c, a * (0.25 + 0.65 * uErupt));
        }`,
    }));
    this.jetMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uNoise: NEXT.uNoise, uTime: NEXT.uTime, uErupt: this.uErupt, rLv: smoke.uniforms.rLv },
      vertexShader: `varying vec2 vU; varying float vS; void main(){ vU = uv; vec4 c = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vS = fract(c.x * 0.013 + c.z * 0.007); vec3 v = cameraPosition - c.xyz; vec2 r = normalize(vec2(v.z, -v.x));
        vec3 p = c.xyz + vec3(r.x, 0.0, r.y) * position.x; p.y += position.y; gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`,
      fragmentShader: `uniform sampler2D uNoise; uniform float uTime, uErupt, rLv; varying vec2 vU; varying float vS;
        void main(){
          // a fountain: streaks going up the middle and falling away to the sides
          float x = (vU.x - 0.5) * 2.0, beat = 0.72 + 0.28 * sin(uTime * 1.9 + vS * 30.0);
          float top = beat * (1.0 - x * x * 1.5);
          float up = texture2D(uNoise, vec2(x / (0.25 + vU.y) * 0.55 + vS, vU.y * 0.55 - uTime * 0.38)).r;
          float dr = texture2D(uNoise, vec2(x * 1.7 + vS, vU.y * 0.9 - uTime * 0.20)).g;
          float k = smoothstep(0.42, 0.72, up + 0.30 * (1.0 - vU.y) - 0.5 * abs(x)) * smoothstep(top, top * 0.45, vU.y);
          k += step(0.985, dr) * smoothstep(top * 1.25, top * 0.7, vU.y) * 0.8;
          gl_FragColor = vec4(mix(vec3(1.5, 0.16, 0.01), vec3(2.0, 1.0, 0.25), k * (1.0 - vU.y)) * k * uErupt * rLv, 1.0);
        }`,
    });
  }
  volcano(V, R0, H) {
    hush(V.g);
    const h = (n) => { const s = Math.sin(n * 127.1 + V.x) * 43758.5; return s - Math.floor(s); };
    const nA = 84, nR = 26, Rc = V.Rc;
    const wob = Array.from({ length: 7 }, (_, k) => [k * 2 + 3, h(k) * 6.3, (h(k + 20) * 0.6 + 0.4) / (1 + k * 0.45)]);
    const pt = (i, j) => {
      const a = (i / nA) * Math.PI * 2, f = j / nR;
      // gullies cut down the slope, deepest halfway
      let g = 0;
      for (const [n, p, k] of wob) g += Math.sin(a * n + p + Math.sin(f * 5 + p) * 0.35) * k;
      const gully = smoothstep(-0.2, 1.6, g);
      const r = R0 * 1.12 * (1 - f) ** 1.45 + Rc * (1 - (1 - f) ** 1.45) + (h(i % nA + j * 97) - 0.5) * 2.2 * (1 - f * 0.6);
      const cut = gully * 9 * Math.sin(Math.min(1, f * 1.15) * Math.PI);
      const rim = f > 0.94 ? (h((i % nA) * 3 + 900) - 0.35) * 5 : 0;
      return { p: [Math.cos(a) * (r - cut * 0.6), f * H + rim - cut * 0.35 - 3 * (1 - f), Math.sin(a) * (r - cut * 0.6)], k: [i / nA, f, gully, r] };
    };
    const P = [], K = [], I = [];
    for (let j = 0; j <= nR; j++) for (let i = 0; i <= nA; i++) { const q = pt(i % nA, j); P.push(...q.p); K.push(i / nA, q.k[1], q.k[2], q.k[3]); }
    // down into the crater
    const base = (nR + 1) * (nA + 1);
    for (let i = 0; i <= nA; i++) { const a = (i / nA) * Math.PI * 2; P.push(Math.cos(a) * Rc * 0.5, H - 9, Math.sin(a) * Rc * 0.5); K.push(i / nA, 1, 1, 0); }
    const w = nA + 1;
    for (let j = 0; j <= nR; j++) for (let i = 0; i < nA; i++) { const o = j < nR ? j * w + i : nR * w + i, u = j < nR ? o + w : base + i; I.push(o, u, o + 1, o + 1, u, u + 1); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('aK', new THREE.Float32BufferAttribute(K, 4));
    g.setIndex(I);
    g.computeVertexNormals();
    this.rockMat.side = THREE.DoubleSide;
    const G = new THREE.Group();
    G.position.set(V.x, V.top - H, V.z);
    const rock = new THREE.Mesh(g, this.rockMat);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(Rc * 0.95, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(1.9, 0.5, 0.06), fog: false }));
    pool.rotation.x = -Math.PI / 2;
    pool.position.y = H - 6;
    const quad = (W, h1) => { const q = new THREE.PlaneGeometry(W, h1, 1, 8); q.translate(0, h1 / 2, 0); return q; };
    const smoke = new THREE.Mesh(quad(120, 300), this.smokeMat), jet = new THREE.Mesh(quad(46, 62), this.jetMat);
    smoke.position.y = H - 6;
    jet.position.y = H - 5;
    smoke.frustumCulled = jet.frustumCulled = false;
    smoke.renderOrder = 2;
    jet.renderOrder = 3;
    G.add(rock, pool, smoke, jet);
    this.group.add(G);
    this.peaks.push({ V, pool, jet, smoke });
  }

  // ---------------------------------------------------------------- loose rock and bombs
  boulder(mask, r, seed, live) {
    const G = new Geo(), rnd = dice(seed * 1e4), K = RUIN[mask === M.R ? 'red' : 'blue'];
    // a lump cut by planes: a ball whose corners are pulled in at random
    const ico = new THREE.IcosahedronGeometry(1, 3).getAttribute('position');
    const cut = Array.from({ length: 13 }, () => { const y = rnd() * 2 - 1, a = rnd() * 6.283, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q, 0.52 + rnd() * 0.3]; });
    const pull = (k) => {
      const p = [ico.getX(k), ico.getY(k), ico.getZ(k)];
      let s = 1;
      for (const c of cut) { const d = p[0] * c[0] + p[1] * c[1] + p[2] * c[2]; if (d > c[3]) s = Math.min(s, c[3] / d); }
      return p.map((x) => x * s * r * 1.28);
    };
    G.mat(K.stone.map((c) => c * (mask === M.R ? 1.7 : 0.9)), 0.95, 0, live, S.BREAK, rnd());
    for (let k = 0; k < ico.count; k += 3) G.tri(pull(k), pull(k + 1), pull(k + 2));
    const o = new THREE.Mesh(G.buffer(), this.mat(mask));
    o.castShadow = o.receiveShadow = true;
    return o;
  }
  rock(rk) {
    hush(rk.root);
    hush(rk.ring);
    const a = this.boulder(rk.mask, rk.r, this.rnd(), 1.7), b = this.boulder(rk.mask, rk.r * 0.55, this.rnd(), 1.7);
    a.scale.set(1.2, 0.88, 1.05);
    b.position.set(rk.r * 0.85, -rk.r * 0.3, rk.r * 0.5);
    rk.root.add(a, b);
    // where it will land: a closing ring of its world's light, filling as it comes
    const col = rk.mask === M.R ? [1, 0.07, 0.05] : [0.03, 0.36, 1];
    const mark = new THREE.Mesh(new THREE.CircleGeometry(1.25, 40), new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4,
      uniforms: { uC: { value: new THREE.Vector3(...col) }, uK: { value: 0 }, uTime: NEXT.uTime },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; uniform vec3 uC; uniform float uK, uTime;
        void main(){ float r = length(vP), a = atan(vP.y, vP.x), f = fwidth(r) + 0.01;
          float ring = smoothstep(0.86 - f, 0.90, r) * smoothstep(1.06 + f, 1.02, r);
          float tick = step(0.5, fract(a * 1.9099 + uTime * 0.6)) * smoothstep(1.08, 1.10, r) * smoothstep(1.24, 1.21, r);
          float fill = step(r, 0.9) * (0.10 + 0.16 * smoothstep(0.3, 0.9, r));
          gl_FragColor = vec4(uC * (ring * 2.2 + tick * 1.5 + fill) * uK, 1.0); }`,
    }));
    mark.rotation.x = -Math.PI / 2;
    mark.renderOrder = 6;
    rk.ring.add(mark);
    rk.mark = mark;
  }
  dropRock(rk) {
    rk.mark.geometry.dispose();
    rk.mark.material.dispose();
  }
  bomb(b) {
    hush(b.rock);
    hush(b.trail);
    const o = this.boulder(M.R, 1.75, this.rnd(), 2.6);
    b.rock.add(o);
    // its tail: three crossed blades of flame, bright at the rock
    this.tailMat ||= new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uNoise: NEXT.uNoise, uTime: NEXT.uTime },
      vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform sampler2D uNoise; uniform float uTime; varying vec2 vU;
        void main(){ float x = abs(vU.x - 0.5) * 2.0, n = texture2D(uNoise, vec2(vU.x * 0.35, vU.y * 0.5 + uTime * 0.9)).r;
          float k = smoothstep(0.0, 0.5, (1.0 - x) * (1.0 - vU.y) + (n - 0.55) * 0.9) * (1.0 - vU.y);
          gl_FragColor = vec4(mix(vec3(1.3, 0.10, 0.01), vec3(2.0, 0.95, 0.2), k) * k * 0.9, 1.0); }`,
    });
    if (!this.tailGeo) {
      const g = new THREE.BufferGeometry(), P = [], U = [], I = [];
      for (let q = 0; q < 3; q++) { const c = Math.cos((q / 3) * Math.PI), s = Math.sin((q / 3) * Math.PI), o1 = P.length / 3; for (const [x, z] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { P.push(x * c, x * s, z); U.push((x + 1) / 2, z); } I.push(o1, o1 + 1, o1 + 2, o1, o1 + 2, o1 + 3); }
      g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
      g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      g.setIndex(I);
      this.tailGeo = g;
    }
    b.tail = new THREE.Mesh(this.tailGeo, this.tailMat);
    b.tail.frustumCulled = false;
    b.tail.renderOrder = 6;
    b.body = o;
    this.group.add(b.tail);
  }
  dropBomb(b) {
    this.group.remove(b.tail);
    b.body.geometry.dispose();
  }

  // ---------------------------------------------------------------- per frame
  update(dt) {
    const Q = this.Q, t = Q.t;
    const want = Q.act >= 2 ? 1 : 0;
    this.uErupt.value += (want - this.uErupt.value) * (1 - Math.exp(-dt * 0.9));
    PULSE.uPulse.value = Q.env * 0.8 + (Q.act >= 3 ? 0.12 + 0.12 * Math.sin(t * 5) : 0);
    const W = this.red, red = Q.race.world.layers.wave ? W.uTo.value : W.uLv.value;
    this.smokeMat.uniforms.rLv.value += (red - this.smokeMat.uniforms.rLv.value) * (1 - Math.exp(-dt * 6));
    const e = this.uErupt.value;
    for (const p of this.peaks) {
      p.pool.material.color.setRGB(1.9 * e * red + 0.03, 0.5 * e * red + 0.03, 0.06 * e * red + 0.05);
      p.jet.visible = e * red > 0.02;
    }
    for (const rk of Q.rubble) rk.mark.material.uniforms.uK.value = rk.ring.material.opacity;
    for (const b of Q.bombs) {
      b.tail.visible = b.rock.visible;
      if (!b.tail.visible) continue;
      // laid back along the arc it came by
      const f = Math.min(1, b.t / b.T), u = Math.max(0, f - 0.02);
      _a.set(b.src.x + (b.x - b.src.x) * u, b.src.top + (b.y - b.src.top) * u + 4 * b.h * u * (1 - u), b.src.z + (b.z - b.src.z) * u);
      b.tail.position.copy(b.rock.position);
      b.tail.lookAt(_a);
      b.tail.scale.set(2.3, 2.3, 16 + 14 * f);
    }
  }
  gantry(z) {
    const world = this.world, main = world.main, L = world.layers, W = 11, H = (W * 200) / 512, lift = 6.5;
    const p = z.sign.board.parent.position, si = main.nearest(p.x, p.z, -1, p.y);
    nextGantry(world, main, si, 0, { W, H, lift, mid: p, mask: M.ALL, color: 0xff4fd8, yaw: Math.atan2(main.thx[si], main.thz[si]) });
    z.sign.board.translateZ(0.24);
    // (the course's own batches are closed by now, so this one is made up here)
    for (const G of L.geos.values()) {
      const o = new THREE.Mesh(G.buffer(), L.mat(G.mask));
      o.castShadow = o.receiveShadow = true;
      this.group.add(o);
    }
    L.geos.clear();
  }
}
const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _e = new THREE.Euler(), _m = new THREE.Matrix4();
