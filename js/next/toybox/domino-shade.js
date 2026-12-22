// The dark where a thing meets the rug, whatever the sun is doing: soft patches laid flat under TOPPLE RUN's dominoes and toys.
// They come and go with whatever stands on them.

import * as THREE from '../../../vendor/three.js';
import { COMMON_UNIFORMS } from '../shade.js';

const FRAG = `
  uniform vec3 uWaveC; uniform float uWaveR, uFrom, uTo, uLv;
  varying vec2 vQ; varying vec3 vW; varying vec4 vK;
  void main(){
    float inside = 1.0 - smoothstep(uWaveR - 5.0 - uWaveR * 0.12, uWaveR, distance(vW, uWaveC));
    vec2 q = max(abs(vQ) - vK.xy, 0.0) / vK.z;
    float a = max(0.0, 1.0 - length(q));
    gl_FragColor = vec4(0.0, 0.0, 0.0, a * a * vK.w * mix(uFrom, uTo, inside) * uLv);
  }`;

function patch(world, mask, vert, geo, n, matrices) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, side: THREE.DoubleSide,
    uniforms: { ...COMMON_UNIFORMS(), ...world.layers.per(mask) },
    vertexShader: `varying vec2 vQ; varying vec3 vW; varying vec4 vK; void main(){ ${vert} gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }`,
    fragmentShader: FRAG,
  });
  world.layers.extra.push({ mask, mat: m });
  const o = new THREE.InstancedMesh(geo, m, n);
  if (matrices) o.instanceMatrix = matrices;
  o.frustumCulled = false;
  o.renderOrder = -1;
  return o;
}
const square = () => new THREE.PlaneGeometry(2, 2);

// Under a lot of dominoes (it reads their matrices, so it follows them down): what each covers of the ground, and a bit more.
export function dominoShade(world, mask, [w, h, t], mesh) {
  return patch(world, mask, `
    mat4 M = modelMatrix * instanceMatrix;
    float on = length(M[0].xyz);
    vec2 X = normalize(M[0].xz + 1e-6), F = vec2(-X.y, X.x);
    float fall = dot(M[1].xz, F) * ${h.toFixed(2)}, half_ = ${(t / 2).toFixed(3)} * abs(M[1].y), pad = 1.5;
    float lo = min(0.0, fall) - half_ , hi = max(0.0, fall) + half_;
    vec2 half2 = vec2(${(w / 2).toFixed(2)}, (hi - lo) * 0.5);
    vQ = position.xy * (half2 + pad);
    vec2 g = M[3].xz + X * vQ.x + F * (vQ.y + (hi + lo) * 0.5);
    vW = vec3(g.x, M[3].y - ${(t / 2).toFixed(3)} * abs(M[2].y) + 0.05, g.y);
    vK = vec4(max(half2 - 0.25, 0.0), pad + 0.25, on < 0.5 ? 0.0 : 0.85);`, square(), mesh.count, mesh.instanceMatrix);
}

// Under things that stay put. list: [x, y, z, width, depth, yaw, how far it spreads, how dark]
export function stillShade(world, mask, list) {
  const o = patch(world, mask, `
    vec4 a = instanceMatrix[0], b = instanceMatrix[1];
    float c = cos(b.y), s = sin(b.y);
    vQ = position.xy * (vec2(a.w, b.x) + b.z);
    vW = vec3(a.x + vQ.x * c + vQ.y * s, a.y + 0.05, a.z - vQ.x * s + vQ.y * c);
    vK = vec4(max(vec2(a.w, b.x) - b.z * 0.2, 0.0), b.z * 1.2, b.w);`, square(), list.length);
  list.forEach(([x, y, z, w, d, yaw = 0, pad = 2, dark = 0.8], k) => o.instanceMatrix.array.set([x, y, z, w / 2, d / 2, yaw, pad, dark], k * 16));
  return o;
}
