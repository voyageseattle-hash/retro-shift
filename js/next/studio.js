// The garage turntable in NEXT GEN: the same lights and reflections the courses use, over a black mirror floor.

import * as THREE from '../../vendor/three.js';
import { WAVE } from '../world/fx.js';
import { NEXT, LENS_TINT, noiseTexture, patchNext } from './shade.js';
import { bakeSkies, LIGHTS } from './env.js';

export class NextStudio {
  constructor(scene) {
    this.scene = scene;
    // (the title's course may be waiting behind the garage: it gets its own sky back)
    const was = [NEXT.uSunDir, NEXT.uMoonDir, NEXT.uLensA, NEXT.uLensB].map((u) => [u, u.value.clone()]);
    const haze = NEXT.uHaze.value, space = NEXT.uSpace.value, wave = WAVE.uWaveR.value;
    this.restore = () => {
      for (const [u, v] of was) u.value.copy(v);
      NEXT.uHaze.value = haze;
      NEXT.uSpace.value = space;
      WAVE.uWaveR.value = wave;
    };
    scene.userData.next = true;
    scene.background = new THREE.Color(0x030208);
    scene.fog = null;
    NEXT.uNoise.value = noiseTexture();
    NEXT.uSunDir.value.set(-0.62, 0.16, -0.77).normalize();
    NEXT.uMoonDir.value.set(0.62, 0.27, -0.74).normalize();
    NEXT.uSunW.value = NEXT.uMoonW.value = 1;
    NEXT.uHaze.value = NEXT.uSpace.value = 0;
    WAVE.uWaveR.value = 1e7;
    this.key = new THREE.DirectionalLight(0xffffff, 3);
    this.fill = new THREE.DirectionalLight(0xffffff, 2);
    this.top = new THREE.DirectionalLight(0xffffff, 0.8);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 0.5);
    this.key.position.set(-6, 5, 4);
    this.fill.position.set(7, 4, 2);
    this.top.position.set(0, 10, 3);
    scene.add(this.key, this.fill, this.top, this.hemi);
    const per = { uFrom: { value: 1 }, uTo: { value: 1 }, uLv: { value: 1 } };
    const floor = patchNext(new THREE.MeshStandardMaterial({ color: 0x07070a, roughness: 0.22, metalness: 0.4 }), {
      per, key: 'studio', envK: '0.35', neutral: true,
      body: `
        float r = length(vWP.xz);
        nRough = 0.14 + 0.22 * texture2D(uNoise, vWP.xz * 0.12).r;
        float a = abs(r - 3.62), b = abs(r - 3.92);
        float side = smoothstep(-0.6, 0.6, vWP.x);
        nEmis += mix(vec3(1.0, 0.05, 0.05), vec3(0.02, 0.32, 1.0), side) * (smoothstep(0.045, 0.02, a) * 3.0 + smoothstep(0.02, 0.008, b) * 2.0 + exp(-a * 3.0) * 0.10);
        diffuseColor.rgb *= smoothstep(16.0, 5.0, r);`,
    });
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(40, 64), floor);
    this.floor.rotation.x = -Math.PI / 2;
    scene.add(this.floor);
  }
  update(mode, app) {
    this.envs ||= bakeSkies(app);
    this.scene.environment = this.envs[mode].texture;
    this.scene.environmentIntensity = 0.9;
    NEXT.uLensA.value.copy(LENS_TINT[mode]);
    NEXT.uLensB.value.copy(LENS_TINT[mode]);
    const L = LIGHTS[mode];
    this.key.color.setRGB(...L.key);
    this.key.intensity = L.ki;
    this.fill.color.setRGB(...L.fill);
    this.fill.intensity = L.fi;
    this.hemi.color.setRGB(...L.sky);
    this.hemi.intensity = L.hi;
    const t = LENS_TINT[mode];
    this.top.color.setRGB(...(t.w ? [t.x, t.y, t.z] : [0.9, 0.85, 1]));
  }
  dispose() {
    for (const e of Object.values(this.envs || {})) e.dispose();
    this.envs = null;
    this.restore();
  }
}
