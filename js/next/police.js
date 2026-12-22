// The police chase in NEXT GEN (game/police.js runs it; nothing here decides anything). Four real cars: a hot pink getaway
// coupe and three black-and-white cruisers with a light bar that strobes over everything near them, plus the shootout's
// tracers and target marks. All of it belongs to the overlap, so through a lens it's gone.

import * as THREE from '../../vendor/three.js';
import { M } from '../world/shift.js';
import { NEXT } from './shade.js';

// ------------------------------------------------------------------ bodies
// A shell over sections { z, w, y0, y1, e }: half width, underside, top, and how square its shoulders are.
function shell(G, S, n = 14) {
  const at = (q, k) => {
    const a = Math.PI * (k / n), c = Math.cos(a), s = Math.sin(a), e = q.e ?? 0.45;
    return [Math.sign(c) * Math.abs(c) ** e * q.w, q.y0 + s ** e * (q.y1 - q.y0), q.z];
  };
  const P = S.map((q) => Array.from({ length: n + 1 }, (_, k) => at(q, k)));
  const nrm = (i, k) => {
    const a = P[i][Math.max(0, k - 1)], b = P[i][Math.min(n, k + 1)], c = P[Math.max(0, i - 1)][k], d = P[Math.min(S.length - 1, i + 1)][k];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - c[0], d[1] - c[1], d[2] - c[2]];
    const m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const o = m[0] * P[i][k][0] + m[1] * (P[i][k][1] - S[i].y0 + 0.02) < 0 ? -1 : 1, l = Math.hypot(...m) || 1;
    return m.map((x) => (x * o) / l);
  };
  for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < n; k++) {
    G.quad(P[i][k], P[i][k + 1], P[i + 1][k + 1], P[i + 1][k], [nrm(i, k), nrm(i, k + 1), nrm(i + 1, k + 1), nrm(i + 1, k)]);
  }
  for (const [i, s] of [[0, -1], [S.length - 1, 1]]) for (let k = 0; k < n; k++) G.tri([0, S[i].y0, S[i].z], P[i][k], P[i][k + 1], [0, 0, s]);
}
function wheel(G, x, z, r, hot) {
  const s = Math.sign(x), n = 18, w = 0.17;
  const rim = (q, k, X) => { const a = (k / n) * Math.PI * 2; return [X, r + Math.sin(a) * q, z + Math.cos(a) * q]; };
  for (let k = 0; k < n; k++) {
    const a = ((k + 0.5) / n) * Math.PI * 2;
    G.mat([0.012, 0.012, 0.014], 0.7, 0.1);
    G.quad(rim(r, k, x - w), rim(r, k + 1, x - w), rim(r, k + 1, x + w), rim(r, k, x + w), [0, Math.sin(a), Math.cos(a)]);
    G.quad(rim(r, k, x + s * w), rim(r, k + 1, x + s * w), rim(r * 0.72, k + 1, x + s * w), rim(r * 0.72, k, x + s * w), [s, 0, 0]);
    G.mat(k % 3 ? [0.02, 0.02, 0.025] : [0.5, 0.5, 0.55], 0.25, 0.95);
    G.quad(rim(r * 0.7, k, x + s * w * 0.8), rim(r * 0.7, k + 1, x + s * w * 0.8), rim(r * 0.1, k + 1, x + s * w * 1.05), rim(r * 0.1, k, x + s * w * 1.05), [s, 0, 0]);
  }
  G.mat(hot, 0.4, 0, 1.8);
  for (let k = 0; k < n; k++) G.beam(rim(r * 0.74, k, x + s * (w + 0.01)), rim(r * 0.74, k + 1, x + s * (w + 0.01)), 0.012);
}
const GLASS = [0.006, 0.008, 0.012];

function cruiser(G) {
  const white = [0.62, 0.63, 0.70], black = [0.012, 0.012, 0.018];
  G.mat(white, 0.2, 0.25);
  shell(G, [[-2.42, 0.86, 0.34, 0.86], [-2.2, 0.95, 0.26, 0.96], [-1.2, 1.0, 0.2, 0.99], [-0.95, 1.0, 0.2, 0.98]].map(([z, w, y0, y1]) => ({ z, w, y0, y1, e: 0.34 })));
  G.mat([0.03, 0.03, 0.045], 0.22, 0.4);
  shell(G, [[0.95, 1.0, 0.2, 0.96], [1.4, 0.99, 0.2, 0.90], [2.1, 0.93, 0.24, 0.76], [2.42, 0.80, 0.32, 0.62]].map(([z, w, y0, y1]) => ({ z, w, y0, y1, e: 0.34 })));
  G.mat(white, 0.2, 0.25);
  shell(G, [[-0.95, 1.005, 0.2, 0.985], [0, 1.01, 0.2, 0.98], [0.95, 1.005, 0.2, 0.965]].map(([z, w, y0, y1]) => ({ z, w, y0, y1, e: 0.34 })));
  // the glasshouse, and a white roof on it
  G.mat(GLASS, 0.05, 0.7);
  shell(G, [[-1.65, 0.70, 0.88, 0.98], [-0.95, 0.80, 0.88, 1.40], [-0.3, 0.80, 0.88, 1.47], [0.45, 0.80, 0.88, 1.43], [1.35, 0.72, 0.86, 0.93]].map(([z, w, y0, y1]) => ({ z, w, y0, y1, e: 0.5 })));
  G.mat(white, 0.2, 0.25);
  G.box(0, 1.46, -0.28, 1.16, 0.07, 1.25, 0, 0.03);
  for (const s of [-1, 1]) {
    // livery: a violet blade of light down the flank, its number panel, mirrors, sills
    G.mat([0.45, 0.06, 1], 0.4, 0, 2.2);
    G.beam([s * 1.005, 0.70, -0.94], [s * 1.005, 0.70, 0.94], 0.02, 0.035);
    G.beam([s * 0.99, 0.70, -0.94], [s * 0.93, 0.84, -2.1], 0.02, 0.025);
    G.mat(black, 0.4, 0.6);
    G.box(s * 1.02, 1.02, 0.78, 0.2, 0.13, 0.12, 0, 0.03);
    G.box(s * 0.98, 0.24, 0, 0.12, 0.14, 2.2, 0, 0.03);
    // lamps
    G.mat([1, 0.92, 0.8], 0.3, 0, 3.6);
    G.box(s * 0.58, 0.60, 2.36, 0.36, 0.06, 0.14, s * 0.18, 0.02);
    G.mat([1, 0.03, 0.03], 0.3, 0, 3.4);
    G.box(s * 0.52, 0.74, -2.42, 0.62, 0.06, 0.06, 0, 0.015);
    G.box(s * 0.79, 0.62, -2.41, 0.06, 0.24, 0.06, 0, 0.015);
    // the push bar
    G.mat([0.05, 0.05, 0.06], 0.3, 0.9);
    G.beam([s * 0.36, 0.26, 2.55], [s * 0.32, 0.86, 2.52], 0.045);
    for (const z of [-1.42, 1.45]) wheel(G, s * 0.90, z, 0.40, [0.45, 0.06, 1]);
  }
  G.mat([0.05, 0.05, 0.06], 0.3, 0.9);
  for (const y of [0.36, 0.58, 0.8]) G.beam([-0.6, y, 2.54], [0.6, y, 2.54], 0.04);
  G.box(0, 0.40, -2.40, 1.5, 0.22, 0.14, 0, 0.04);
  // the bar's plinth
  G.box(0, 1.53, -0.25, 1.3, 0.05, 0.34, 0, 0.02);
}
function getaway(G) {
  const pink = [0.80, 0.02, 0.26], black = [0.01, 0.01, 0.014];
  G.mat(pink, 0.16, 0.5);
  shell(G, [[-2.32, 0.96, 0.40, 0.80], [-2.0, 1.05, 0.28, 0.90], [-1.3, 1.08, 0.2, 0.90], [-0.4, 0.98, 0.2, 0.74], [0.5, 0.98, 0.2, 0.70], [1.4, 1.04, 0.2, 0.76], [2.0, 0.95, 0.2, 0.56], [2.36, 0.74, 0.24, 0.38]].map(([z, w, y0, y1]) => ({ z, w, y0, y1, e: 0.42 })), 18);
  G.mat(GLASS, 0.04, 0.75);
  shell(G, [[-1.7, 0.55, 0.70, 0.88], [-0.9, 0.72, 0.62, 1.16], [-0.2, 0.76, 0.6, 1.24], [0.4, 0.74, 0.6, 1.12], [1.25, 0.60, 0.58, 0.70]].map(([z, w, y0, y1]) => ({ z, w, y0, y1, e: 0.62 })), 18);
  G.mat(black, 0.35, 0.5);
  G.box(0, 0.2, 2.15, 1.8, 0.05, 0.6, 0, 0.02);
  G.box(0, 0.42, -2.3, 1.7, 0.26, 0.16, 0, 0.05);
  G.box(0, 1.22, -2.02, 2.16, 0.05, 0.46, 0, 0.02);
  for (const s of [-1, 1]) {
    G.beam([s * 0.6, 0.85, -1.85], [s * 0.66, 1.2, -2.02], 0.035, 0.1);
    G.box(s * 1.08, 1.2, -2.02, 0.04, 0.3, 0.5, 0, 0.015);
    G.mat([1, 0.9, 1], 0.3, 0, 3.4);
    G.beam([s * 0.44, 0.47, 2.27], [s * 0.86, 0.56, 1.98], 0.03, 0.04);
    G.mat([1, 0.06, 0.38], 0.4, 0, 2.4);
    G.beam([s * 1.0, 0.24, -1.0], [s * 1.0, 0.24, 1.0], 0.02, 0.03);
    // a shot-up pair of pipes, still lit
    G.mat([1, 0.45, 0.12], 0.4, 0, 2.6);
    G.box(s * 0.42, 0.42, -2.39, 0.18, 0.1, 0.04, 0, 0.02);
    G.mat(black, 0.35, 0.5);
    for (const z of [-1.38, 1.42]) wheel(G, s * 0.95, z, 0.41, [1, 0.06, 0.38]);
  }
  G.mat([0.9, 0.9, 1], 0.25, 0.3);
  for (const x of [-0.17, 0.17]) G.beam([x, 0.735, 1.32], [x * 0.7, 0.50, 2.08], 0.07, 0.012);
  G.mat([1, 0.05, 0.32], 0.4, 0, 3.8);
  G.box(0, 0.70, -2.34, 1.7, 0.06, 0.05, 0, 0.015);
  G.box(0, 1.25, -2.25, 2.0, 0.025, 0.03, 0, 0.005);
}

// The cars as meshes: draw(cars, seen, beat) after the chase has placed them.
export class ChaseCars {
  constructor(world, group, n) {
    const L = world.layers;
    const bar = (s, on) => (G) => {
      G.mat(s < 0 ? [1, 0.03, 0.05] : [0.03, 0.22, 1], 0.2, 0, on ? 6.5 : 0.25);
      G.box(s * 0.34, 1.61, -0.25, 0.56, 0.12, 0.28, 0, 0.04);
    };
    this.at = Array.from({ length: n }, (_, k) => {
      const root = new THREE.Group();
      root.matrixAutoUpdate = false;
      root.add(L.piece(M.X, k ? cruiser : getaway));
      const bars = k ? [bar(-1, 0), bar(-1, 1), bar(1, 0), bar(1, 1)].map((f) => L.piece(M.X, f)) : [];
      root.add(...bars, wash(k ? null : [1, 0.05, 0.34]));
      root.visible = false;
      group.add(root);
      return { root, bars, wash: root.children[root.children.length - 1] };
    });
  }
  draw(cars, seen, beat) {
    cars.forEach((c, k) => {
      const V = this.at[k];
      // (solid things don't fade: it's there once it's more there than not)
      V.root.visible = seen && c.alpha > 0.35;
      if (!V.root.visible) return;
      V.root.matrix.copy(c.m);
      V.root.matrixWorldNeedsUpdate = true;
      if (!k) return;
      const q = (beat + c.k * 2) % 4, left = q < 2, hot = q % 2 === 0;
      [!left, left, left, !left].forEach((on, i) => (V.bars[i].visible = on));
      V.wash.material.uniforms.uC.value.setRGB(...(left ? [1, 0.03, 0.06] : [0.03, 0.24, 1])).multiplyScalar(hot ? 1 : 0.45);
    });
  }
}
// What a car's lights throw on the road round it: one soft pool, drawn over the deck.
function wash(col) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    uniforms: { uC: { value: new THREE.Color(...(col || [0, 0, 0])) } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vP; uniform vec3 uC; void main(){ vec2 q = vP / vec2(5.2, 7.5); float d = dot(q, q); float under = 1.0 - smoothstep(0.7, 1.4, length(vP / vec2(1.0, 2.3))); gl_FragColor = vec4(uC * (pow(max(0.0, 1.0 - d), 2.5) * 0.42) * (1.0 - 0.55 * under), 1.0); }',
  });
  const g = new THREE.PlaneGeometry(10.4, 15).rotateX(-Math.PI / 2);
  const o = new THREE.Mesh(g, m);
  o.position.y = 0.07;
  o.renderOrder = 5;
  return o;
}

// ------------------------------------------------------------------ the shootout
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0);
// A tracer or a sight: a round beam of light, white in the middle. from/to are THREE vectors; `opacity` as a material's.
export class Beam {
  constructor(color, r) {
    const g = new THREE.CylinderGeometry(1, 1, 1, 10, 1, true).translate(0, 0.5, 0);
    this.material = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      uniforms: { uC: { value: new THREE.Color(color) }, uK: { value: 1 }, uFade: { value: 0 } },
      vertexShader: 'varying vec3 vN, vV; varying float vY; void main(){ vY = position.y; vec4 p = modelViewMatrix * vec4(position, 1.0); vV = -p.xyz; vN = normalMatrix * vec3(normal.x, 0.0, normal.z); gl_Position = projectionMatrix * p; }',
      fragmentShader: 'varying vec3 vN, vV; varying float vY; uniform vec3 uC; uniform float uK, uFade; void main(){ float f = abs(dot(normalize(vN), normalize(vV))); gl_FragColor = vec4((uC * f * f * 1.4 + vec3(1.0) * pow(f, 14.0) * 1.6) * uK * mix(1.0, (1.0 - vY) * (1.0 - vY), uFade), 1.0); }',
    });
    Object.defineProperty(this.material, 'opacity', { get: () => this.material.uniforms.uK.value, set: (v) => (this.material.uniforms.uK.value = v) });
    this.mesh = new THREE.Mesh(g, this.material);
    this.mesh.frustumCulled = false;
    this.mesh.renderOrder = 6;
    this.r = r;
  }
  aim(from, to) {
    const l = _a.copy(to).sub(from).length() || 1e-3;
    this.mesh.position.copy(from);
    this.mesh.quaternion.setFromUnitVectors(_y, _a.multiplyScalar(1 / l));
    this.mesh.scale.set(this.r, l, this.r);
    return this;
  }
}
export function tracer(from, to, color) {
  const b = new Beam(color, 0.16).aim(from, to);
  return b.mesh;
}
export function sight(color) {
  const b = new Beam(color, 0.05), o = b.mesh;
  o.material.opacity = 0;
  o.userData.aim = (x0, y0, z0, x1, y1, z1) => b.aim(_a.set(x0, y0, z0).clone(), _b.set(x1, y1, z1));
  return o;
}

// The mark where a shot will land: brackets closing on the spot, a filling core, then a splash that cools. It answers the
// same calls as the CLASSIC one (hazards.js Telegraph).
export class Mark {
  constructor(color, waveColor, scorchColor, radius) {
    this.radius = radius;
    this.fx = new THREE.Group();
    const R = radius * 3.2;
    this.u = { uTime: NEXT.uTime, uC: { value: new THREE.Color(color) }, uW: { value: new THREE.Color(waveColor) }, uS: { value: new THREE.Color(scorchColor) }, uF: { value: 0 }, uA: { value: -1 }, uR: { value: radius } };
    const m = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: this.u,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `varying vec2 vP; uniform vec3 uC, uW, uS; uniform float uF, uA, uR, uTime;
        float ring(float r, float at, float w){ float d = abs(r - at) - w, f = fwidth(r); return 1.0 - smoothstep(0.0, f * 1.5, d); }
        void main(){
          float r = length(vP) / uR, a = atan(vP.y, vP.x); vec3 c = vec3(0.0);
          if (uA < 0.0) {
            float at = 1.0 + (1.0 - uF) * 1.1, turn = uTime * 1.4 + uF * 3.0;
            float seg = smoothstep(0.30, 0.34, abs(fract((a + turn) / 1.5708) - 0.5));
            c += uC * ring(r, at, 0.055) * seg * 2.0 + uC * exp(-abs(r - at) * 9.0) * 0.30;
            c += uC * ring(r, 1.0, 0.022) * 1.3;
            float tick = step(abs(fract(a / 0.3927) - 0.5), 0.09) * step(0.84, r) * step(r, 0.95);
            c += uC * tick * 1.2;
            c += uC * step(r, 1.0) * (0.05 + 0.55 * uF * uF * smoothstep(0.0, 1.0, r / max(uF, 0.05)) * step(r, uF));
            c += vec3(1.0) * ring(r, 0.0, 0.06) * (0.4 + uF);
          } else {
            c += uW * exp(-pow((r - 0.35 - uA * 4.6) * 5.0, 2.0)) * max(0.0, 1.0 - uA / 0.55) * 1.8;
            float jag = 0.62 + 0.10 * sin(a * 7.0) + 0.06 * sin(a * 13.0 + 1.0);
            float hot = max(0.0, 1.0 - uA / 3.2);
            c += uS * (1.0 - smoothstep(jag * 0.35, jag, r)) * hot * hot * 1.2;
          }
          gl_FragColor = vec4(c, 1.0);
        }`,
    });
    this.fx.add(new THREE.Mesh(new THREE.PlaneGeometry(R * 2, R * 2).rotateX(-Math.PI / 2), m));
    this.fx.children[0].renderOrder = 6;
    // a shaft of light climbs out of the spot as the shot comes
    this.shaft = new Beam(color, radius * 0.3).aim(new THREE.Vector3(), new THREE.Vector3(0, 1, 0));
    this.shaft.material.uniforms.uFade.value = 1;
    this.fx.add(this.shaft.mesh);
  }
  update(t, warn) {
    const f = Math.min(1, t / warn), w = t < warn;
    this.u.uF.value = f;
    this.u.uA.value = w ? -1 : t - warn;
    const ph = Math.max(0, f - 0.35) / 0.65;
    this.shaft.mesh.visible = w && ph > 0;
    this.shaft.mesh.scale.y = this.radius * (1.5 + 3.5 * ph);
    this.shaft.material.opacity = 0.22 * ph;
  }
  done(t, warn) {
    return t > warn + 3.2;
  }
  dispose() {
    this.fx.traverse((q) => { q.geometry?.dispose(); q.material?.dispose(); });
  }
}
