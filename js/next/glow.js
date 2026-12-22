// Light in the air: a soft halo round a lamp, a shaft falling from it, the pool it leaves on the road. Flat pieces turned to
// the eye in the vertex shader, one additive batch for each world, so they come and go with it (shade.js's dissolve levels).

import * as THREE from '../../vendor/three.js';
import { M } from '../world/shift.js';
import { WAVE } from '../world/fx.js';
import { NEXT } from './shade.js';

const VERT = `
  #include <clipping_planes_pars_vertex>
  attribute vec3 aB, aC; attribute vec4 aQ;
  uniform vec3 uWaveC; uniform float uWaveR, uFrom, uTo, uLv, uHaze;
  uniform vec4 uLensA, uLensB;
  varying vec3 vC; varying vec3 vQ;
  void main(){
    vec3 p = position;
    float r = aQ.w, k = 1.0;
    if (aQ.z < 0.5) {
      // a halo: faces the eye, and stands a little nearer than its lamp so the lamp doesn't cut it in half
      vec3 v = cameraPosition - p; float d = length(v);
      p += v / d * min(r * 0.5, d * 0.4);
      p += (vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]) * aQ.x + vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]) * aQ.y) * r;
      k = smoothstep(1.0, r * 1.5 + 4.0, d); // (you drive through it, not into a white frame)
    } else if (aQ.z < 1.5) {
      // a shaft from p to aB, turned about its own line; seen along that line there's nothing to see
      vec3 ax = normalize(aB - p), m = mix(p, aB, aQ.y);
      vec3 v = normalize(cameraPosition - m), s = cross(ax, v);
      float l = length(s);
      p = m + s / max(l, 1e-3) * aQ.x * r * mix(0.10, 1.0, aQ.y);
      k = l * smoothstep(1.0, 9.0, distance(cameraPosition, m));
    }
    vQ = aQ.xyz;
    float dist = distance(p, cameraPosition);
    float inside = 1.0 - smoothstep(uWaveR - 6.0, uWaveR, distance(position, uWaveC));
    float lv = mix(uFrom, uTo, inside) * uLv;
    vec3 c = aC;
    #ifdef NEUTRAL
      vec4 L = mix(uLensA, uLensB, inside);
      c = mix(c, max(c.r, max(c.g, c.b)) * mix(L.rgb, vec3(1.0), 0.2), L.w);
    #endif
    vC = c * lv * k * exp(-dist * uHaze * 0.7);
    vec4 mvPosition = viewMatrix * vec4(p, 1.0);
    gl_Position = projectionMatrix * mvPosition;
    #include <clipping_planes_vertex>
  }`;
const FRAG = `
  #include <clipping_planes_pars_fragment>
  varying vec3 vC; varying vec3 vQ;
  void main(){
    #include <clipping_planes_fragment>
    float a;
    // (held to their range: a smoothing sample just off the edge of a sheet seen side on reads far past it, and squared that's a flash)
    if (vQ.z > 0.5 && vQ.z < 1.5) { float x = max(0.0, 1.0 - vQ.x * vQ.x); a = x * x * pow(1.0 - clamp(vQ.y, 0.0, 1.0), 1.4); }
    else { float q = max(0.0, 1.0 - dot(vQ.xy, vQ.xy)); a = q * q * (0.35 + 0.65 * q * q); }
    gl_FragColor = vec4(vC * a, 1.0);
  }`;

const C4 = [[-1, -1], [1, -1], [1, 1], [-1, 1]];

// list: { t: 0 halo | 1 shaft | 2 pool, p, b, r, c, n? } from Geo.halo, Geo.shaft and Geo.pool.
export function glowMesh(list, mask, per) {
  const n = list.length;
  const P = new Float32Array(n * 12), B = new Float32Array(n * 12), C = new Float32Array(n * 12), Q = new Float32Array(n * 16), I = new Uint32Array(n * 6);
  list.forEach((h, k) => {
    for (let q = 0; q < 4; q++) {
      const o = (k * 4 + q) * 3, [x, y] = C4[q];
      const p = h.t === 2 ? [0, 1, 2].map((e) => h.p[e] + h.u[e] * x * h.r + h.v[e] * y * h.r * (h.long || 1)) : h.p;
      P.set(p, o);
      B.set(h.b || h.p, o);
      C.set(h.c, o);
      Q.set([x, h.t === 1 ? (y + 1) / 2 : y, h.t, h.r], (k * 4 + q) * 4);
    }
    I.set([0, 1, 2, 0, 2, 3].map((q) => k * 4 + q), k * 6);
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.setAttribute('aB', new THREE.BufferAttribute(B, 3));
  g.setAttribute('aC', new THREE.BufferAttribute(C, 3));
  g.setAttribute('aQ', new THREE.BufferAttribute(Q, 4));
  g.setIndex(new THREE.BufferAttribute(I, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { ...NEXT, ...WAVE, ...per }, vertexShader: VERT, fragmentShader: FRAG, defines: mask === M.ALL ? { NEUTRAL: 1 } : {},
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false, clipping: true,
  });
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false; // (the pieces are placed in the shader)
  o.renderOrder = 6;
  o.matrixAutoUpdate = false;
  return o;
}
