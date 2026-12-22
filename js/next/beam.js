// The BEAM item's wall of light (game/items.js) in NEXT GEN: a bright thread along its top and its foot, and between them a
// thin curtain you can see the road through, with light running back along it.

import * as THREE from '../../vendor/three.js';
import { NEXT } from './shade.js';

export function beamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, uniforms: { uTime: NEXT.uTime },
    vertexShader: 'attribute float aH; varying float vH; varying vec3 vP; void main(){ vH = aH; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying float vH; varying vec3 vP; uniform float uTime;
      void main(){
        float w = fwidth(vH) + 0.02;
        float edge = smoothstep(1.0 - 0.07 - w, 1.0 - 0.07, vH) + 0.6 * smoothstep(0.05 + w, 0.05, vH);
        float run = 0.5 + 0.5 * sin((vP.x + vP.z) * 0.9 + uTime * 14.0);
        float far = smoothstep(1.5, 9.0, distance(vP, cameraPosition));
        gl_FragColor = vec4(vec3(1.0, 0.72, 0.26) * (edge * 1.5 + (0.05 + 0.06 * run) * (0.4 + vH)) * (0.3 + 0.7 * far), 1.0);
      }`,
  });
}
export const beamHeights = (n) => new THREE.Float32BufferAttribute(Float32Array.from({ length: n * 6 }, (_, i) => [0, 0, 1, 0, 1, 1][i % 6]), 1);
