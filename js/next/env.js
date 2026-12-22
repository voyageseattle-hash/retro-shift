// The space round a NEXT GEN course: a real sky with a sun on the left and a moon on the right of the start straight, clouds
// lit by both, the light they throw (with shadows), reflections baked from that sky for each lens, a sea or a city floor, and
// a skyline that belongs to the two worlds. Through a lens only that world's sky is left.

import * as THREE from '../../vendor/three.js';
import { MODE_TINT, BOTH, RED, BLUE, M } from '../world/shift.js';
import { damp } from '../core/util.js';
import { mulberry32 } from '../core/util.js';
import { NEXT, SKY_GLSL } from './shade.js';
import { redTower, blueTower } from './geo.js';

const VERT_SKY = 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }';
const FRAG_SKY = (env) => `
  varying vec3 vD;
  uniform float uFlash;
  ${SKY_GLSL}
  float fbm(vec2 p){
    return texture2D(uNoise, p).r * 0.55 + texture2D(uNoise, p * 2.7 + 0.31).r * 0.28 + texture2D(uNoise, p * 7.3 + 0.17).r * 0.17;
  }
  void main(){
    vec3 d = normalize(vD);
    vec3 c = skyBase(d) + skyGlow(d);
    float k = skySide(d);
    float y = max(d.y, 0.0);
    // stars, fewer toward the sun
    vec3 sp = d * 180.0;
    vec3 ip = floor(sp);
    float st = fract(sin(dot(ip, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
    float sd = length(fract(sp) - 0.5);
    c += step(0.9965, st) * smoothstep(0.28, 0.0, sd) * smoothstep(0.06, 0.5, y) * mix(vec3(1.2, 0.6, 0.45), vec3(0.6, 0.9, 1.4), k) * (0.35 + 0.65 * k) * 1.3;
    // the sun: huge, low, cut by bands of cloud
    float s = dot(d, uSunDir);
    float disc = smoothstep(0.9836, 0.9841, s);
    float sy = (d.y - uSunDir.y) / 0.18;
    vec3 sun = mix(vec3(1.5, 0.05, 0.10), vec3(2.1, 0.72, 0.10), smoothstep(-0.9, 0.9, sy));
    float bands = fbm(vec2(atan(d.x, d.z) * 0.45 + uTime * 0.0006, d.y * 6.5));
    float cut = smoothstep(0.50, 0.56, bands + 0.16 * smoothstep(0.35, -1.0, sy) - 0.05);
    c = mix(c, sun * (1.0 - 0.86 * cut), disc * uSunW);
    // the moon: big, cratered, lit from one side
    float m = dot(d, uMoonDir);
    if (m > 0.98 && uMoonW > 0.0) {
      vec3 mx = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonDir)), my = cross(uMoonDir, mx);
      vec2 q = vec2(dot(d, mx), dot(d, my)) / 0.118;
      float r = length(q);
      if (r < 1.02) {
        vec3 nn = vec3(q, sqrt(max(0.0, 1.0 - r * r)));
        float mare = fbm(q * 0.23 + 0.4), cr = fbm(q * 0.9 + 0.1);
        float li = max(dot(nn, normalize(vec3(-0.55, 0.35, 0.75))), 0.0);
        vec3 moon = mix(vec3(0.16, 0.42, 0.85), vec3(0.75, 1.15, 1.55), smoothstep(0.38, 0.62, mare) * 0.7 + 0.3 * cr) * (0.08 + 1.5 * li);
        c = mix(c, moon, smoothstep(1.0, 0.985, r) * uMoonW);
      }
    }
    // clouds: two sheets, lit from the sun's side and the moon's
    if (d.y > 0.004) {
      vec2 cp = d.xz / (d.y + 0.16);
      float a = fbm(cp * 0.055 + uTime * 0.0004), a2 = fbm(cp * 0.055 + uTime * 0.0004 + uSunDir.xz * 0.02);
      float dens = smoothstep(0.50, 0.72, a) * smoothstep(0.0, 0.12, d.y);
      float rim = clamp((a - a2) * 7.0 + 0.45, 0.0, 1.4);
      vec3 lit = mix(vec3(1.5, 0.30, 0.13), vec3(0.09, 0.36, 0.95), k) * rim * (0.35 + 1.6 * exp(-y * 4.0));
      vec3 dark = skyBase(d) * 0.30;
      float near = max(pow(max(s, 0.0), 24.0) * uSunW, pow(max(m, 0.0), 24.0) * uMoonW * 0.7);
      c = mix(c, dark + lit * (0.32 + near * 1.2), dens * 0.82);
      // high thin streaks
      float ci = fbm(vec2(cp.x * 0.16 + cp.y * 0.05, cp.y * 0.022 - cp.x * 0.012) + 0.5);
      c += mix(vec3(0.55, 0.10, 0.09), vec3(0.04, 0.14, 0.42), k) * smoothstep(0.52, 0.8, ci) * exp(-y * 2.2) * 0.55;
    }
    c += uFlash * vec3(0.5, 0.6, 0.9) * exp(-y * 2.0);
    // below the horizon
    if (d.y < 0.0) c = mix(${env ? 'skyBase(vec3(d.x, 0.02, d.z)) * 0.30' : 'haze(d)'}, c, smoothstep(-0.02, 0.0, d.y));
    gl_FragColor = vec4(c, 1.0);
  }`;

const VERT_FLOOR = `
  #include <clipping_planes_pars_vertex>
  varying vec3 vWP;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
  }`;
// The sea: it mirrors the sky function itself, broken up by two sets of waves, so the sun and the moon each lay a road of light.
const FRAG_SEA = `
  #include <clipping_planes_pars_fragment>
  varying vec3 vWP; uniform float uHaze;
  ${SKY_GLSL}
  void main(){
    #include <clipping_planes_fragment>
    vec3 v = vWP - cameraPosition; float dist = length(v); vec3 V = v / dist;
    vec2 p = vWP.xz;
    vec2 w = (texture2D(uNoise, p * 0.0065 + uTime * vec2(0.004, 0.0023)).ba - 0.5) * 0.9
           + (texture2D(uNoise, p * 0.023 - uTime * vec2(0.006, -0.009)).ba - 0.5) * 0.7
           + (texture2D(uNoise, p * 0.11 + uTime * vec2(-0.02, 0.014)).ba - 0.5) * 0.45 * exp(-dist * 0.004);
    vec3 n = normalize(vec3(w.x, 1.0 / (0.42 + 0.5 * exp(-dist * 0.0016)), w.y));
    vec3 r = reflect(V, n); r.y = abs(r.y) + 0.015; r = normalize(r);
    float f = 0.03 + 0.97 * pow(1.0 - max(dot(-V, n), 0.0), 5.0);
    float s = max(dot(r, uSunDir), 0.0), m = max(dot(r, uMoonDir), 0.0);
    vec3 sky = skyBase(r) + skyGlow(r) * 0.8;
    sky += uSunW * vec3(4.2, 1.3, 0.35) * pow(s, 420.0) * 1.6 + uMoonW * vec3(0.8, 1.5, 2.2) * pow(m, 420.0) * 1.3;
    float k = skySide(V);
    vec3 deep = mix(vec3(0.030, 0.004, 0.012), vec3(0.002, 0.014, 0.045), k);
    vec3 c = mix(deep, sky, clamp(f * 1.15 + 0.10, 0.0, 1.0));
    float fo = 1.0 - exp(-dist * uHaze * 0.8);
    gl_FragColor = vec4(mix(c, haze(V), fo), 1.0);
  }`;
// The city floor: blocks, wet avenues between them with traffic running on them, windows low down. Seen from the
// expressway overhead, through the towers.
const FRAG_CITY = `
  #include <clipping_planes_pars_fragment>
  varying vec3 vWP; uniform float uHaze; uniform vec4 uLensB;
  ${SKY_GLSL}
  float h2(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main(){
    #include <clipping_planes_fragment>
    vec3 v = vWP - cameraPosition; float dist = length(v); vec3 V = v / dist;
    vec2 p = vWP.xz / 58.0;
    vec2 id = floor(p), f = abs(fract(p) - 0.5) * 58.0; // metres from a block's middle
    float road = max(step(22.0, f.x), step(22.0, f.y));
    float n = texture2D(uNoise, vWP.xz * 0.02).r;
    float k = skySide(V);
    vec3 c = mix(vec3(0.020, 0.010, 0.014), vec3(0.008, 0.012, 0.024), k) * (0.6 + n);
    // courts and roofs in the blocks
    vec2 r = floor(vWP.xz / 7.25);
    float on = step(0.80, h2(r + 3.0)) * (1.0 - road);
    vec2 rf = abs(fract(vWP.xz / 7.25) - 0.5);
    vec3 lamp = mix(vec3(1.0, 0.24, 0.07), vec3(0.08, 0.42, 1.0), uSunW > uMoonW ? 0.0 : uMoonW > uSunW ? 1.0 : step(0.5, h2(id)));
    c += lamp * on * smoothstep(0.5, 0.1, max(rf.x, rf.y)) * 0.35;
    // cars: beads of light, white one way and red the other (one colour through a lens)
    for (int q = 0; q < 2; q++) {
      vec2 a = q == 0 ? vWP.xz : vWP.zx;
      float g = a.x / 58.0, lane = (fract(g) - 0.5) * 58.0;
      float dir = sign(lane), off = 29.0 - abs(lane);
      float on2 = smoothstep(1.1, 0.4, abs(off - 3.4));
      float sp = a.y * 0.06 - dir * uTime * 0.9 + h2(vec2(floor(g + 0.5), dir)) * 9.0;
      float bead = pow(max(0.0, sin(sp) * sin(sp * 0.37 + 1.7)), 24.0);
      vec3 cc = uLensB.w > 0.5 ? uLensB.rgb : (dir > 0.0 ? vec3(1.0, 0.08, 0.05) : vec3(0.7, 0.85, 1.0));
      c += cc * on2 * bead * 5.0;
      c += lamp * smoothstep(7.0, 0.0, off) * 0.05;
    }
    // wet streets under a bright sky
    vec3 rr = normalize(vec3(V.x + (n - 0.5) * 0.12, abs(V.y) + 0.03, V.z));
    c += (skyBase(rr) + skyGlow(rr) * 0.6) * (0.05 + 0.5 * pow(1.0 - abs(V.y), 4.0)) * (0.35 + 0.65 * road);
    float fo = 1.0 - exp(-dist * uHaze * 1.25);
    gl_FragColor = vec4(mix(c, haze(V), fo), 1.0);
  }`;

const SUN = { [BOTH]: [1, 1], [RED]: [1, 0], [BLUE]: [0, 1] };

// How each lens lights a course: the key (sun or moon), the fill from the other side, the sky overhead.
export const LIGHTS = {
  [BOTH]: { key: [1.0, 0.42, 0.20], ki: 3.4, fill: [0.16, 0.42, 1.0], fi: 2.6, sky: [0.42, 0.16, 0.62], hi: 0.75 },
  [RED]: { key: [1.0, 0.34, 0.12], ki: 3.3, fill: [1.0, 0.06, 0.09], fi: 1.3, sky: [0.62, 0.07, 0.07], hi: 0.55 },
  [BLUE]: { key: [0.42, 0.72, 1.0], ki: 2.8, fill: [0.04, 0.22, 1.0], fi: 1.5, sky: [0.04, 0.18, 0.66], hi: 0.6 },
};

// Reflections: the sky seen from the road, once for each lens. Done on the first frame, when there's a renderer.
export function bakeSkies(app) {
  const envs = {};
  const scene = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), new THREE.ShaderMaterial({ uniforms: { ...NEXT }, vertexShader: VERT_SKY, fragmentShader: FRAG_SKY(true), side: THREE.BackSide, depthWrite: false }));
  scene.add(dome);
  const keep = [NEXT.uSunW.value, NEXT.uMoonW.value];
  for (const mode of [BOTH, RED, BLUE]) {
    [NEXT.uSunW.value, NEXT.uMoonW.value] = SUN[mode];
    envs[mode] = app.pmrem.fromScene(scene, 0.015, 0.1, 500);
  }
  [NEXT.uSunW.value, NEXT.uMoonW.value] = keep;
  dome.geometry.dispose();
  dome.material.dispose();
  return envs;
}

export class NextEnvironment {
  constructor(world) {
    this.next = true;
    this.world = world;
    this.group = new THREE.Group();
    const m = world.main;
    let cx = 0, cz = 0;
    for (let i = 0; i < m.N; i++) {
      cx += m.px[i] / m.N;
      cz += m.pz[i] / m.N;
    }
    const y = world.floorY;
    this.center = new THREE.Vector3(cx, y, cz);
    // the sun to the left of the start straight, the moon to its right: the two halves of the road's own colours
    ({ sunDir: this.sunDir, moonDir: this.moonDir } = skyDirs(world));
    NEXT.uSunDir.value.copy(this.sunDir);
    NEXT.uMoonDir.value.copy(this.moonDir);
    NEXT.uSunW.value = NEXT.uMoonW.value = 1;
    NEXT.uFloorY.value = y;
    NEXT.uHaze.value = this.haze = world.def.decor === 'city' ? 0.0017 : 0.0010;
    this.mode = BOTH;
    this.pulse = 0;
    this.tint = { grid: new THREE.Color(), gridB: new THREE.Color(), fog: new THREE.Color(), top: new THREE.Color(), bot: new THREE.Color() };
    // ---- the dome
    const uniforms = { ...NEXT };
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(2500, 32, 16), new THREE.ShaderMaterial({ uniforms, vertexShader: VERT_SKY, fragmentShader: FRAG_SKY(false), side: THREE.BackSide, depthWrite: false, fog: false }));
    this.sky.renderOrder = -10;
    this.sky.frustumCulled = false;
    this.group.add(this.sky);
    // ---- the ground
    const city = world.def.decor === 'city';
    this.floor = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.ShaderMaterial({ uniforms, vertexShader: VERT_FLOOR, fragmentShader: city ? FRAG_CITY : FRAG_SEA, fog: false, clipping: true }));
    this.floor.rotation.x = -Math.PI / 2;
    this.floor.position.set(cx, y, cz);
    this.group.add(this.floor);
    // ---- light. The key light is the sun, or through the blue lens the moon; the other one fills from its own side.
    this.key = new THREE.DirectionalLight(0xffffff, 3);
    this.key.castShadow = true;
    this.key.shadow.mapSize.set(2048, 2048);
    const S = this.key.shadow.camera;
    S.left = S.bottom = -95;
    S.right = S.top = 95;
    S.near = 10;
    S.far = 520;
    this.key.shadow.bias = -0.0006;
    this.key.shadow.normalBias = 0.25;
    this.key.shadow.radius = 3;
    this.fill = new THREE.DirectionalLight(0xffffff, 1);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x000000, 0.5);
    // the glow a car sits in, so it reads against the road
    this.group.add(this.key, this.key.target, this.fill, this.fill.target, this.hemi);
    this.keyDir = new THREE.Vector3();
    this.lightNow = null;
    this.fog = new THREE.Fog(0x120818, 200, 1500); // (for the few things still drawn with plain materials)
    this.bg = new THREE.Color(0x000000);
    world.dress.env?.(this, world);
  }

  bake(app) {
    this.envs ||= bakeSkies(app);
  }
  dispose() {
    for (const e of Object.values(this.envs || {})) e.dispose();
    this.key.shadow.map?.dispose();
    this.envs = null;
  }

  // The mini map's picture (ui/coursemap.js): the course alone, lit, with no sky, sea or haze.
  forMap(mode, camera, t) {
    this.group.visible = true;
    this.sky.visible = this.floor.visible = false;
    this.mode = mode;
    this.update(0, t, camera);
    NEXT.uHaze.value = 0;
  }
  endMap(mode) {
    this.sky.visible = this.floor.visible = true;
    this.mode = mode;
    NEXT.uHaze.value = this.haze;
  }
  useView() {}
  setMode(mode) {
    this.mode = mode;
    this.pulse = 1;
  }

  update(dt, t, camera, scene = this.group.parent) {
    this.pulse = damp(this.pulse, 0, 3, dt);
    NEXT.uTime.value = t;
    const [sw, mw] = SUN[this.mode];
    const f = dt ? 1 - Math.exp(-9 * dt) : 1;
    NEXT.uSunW.value += (sw - NEXT.uSunW.value) * f;
    NEXT.uMoonW.value += (mw - NEXT.uMoonW.value) * f;
    this.sky.position.copy(camera.position);
    if (this.envs && scene?.isScene) {
      scene.environment = this.envs[this.mode].texture;
      scene.environmentIntensity = 0.95;
    }
    const W = LIGHTS[this.mode];
    const L = (this.lightNow ||= { key: [...W.key], ki: W.ki, fill: [...W.fill], fi: W.fi, sky: [...W.sky], hi: W.hi });
    for (const n of ['key', 'fill', 'sky']) for (let q = 0; q < 3; q++) L[n][q] += (W[n][q] - L[n][q]) * f;
    for (const n of ['ki', 'fi', 'hi']) L[n] += (W[n] - L[n]) * f;
    this.key.color.setRGB(...L.key);
    this.key.intensity = L.ki;
    this.fill.color.setRGB(...L.fill);
    this.fill.intensity = L.fi;
    this.hemi.color.setRGB(...L.sky);
    this.hemi.groundColor.setRGB(L.sky[0] * 0.2, L.sky[1] * 0.2, L.sky[2] * 0.2);
    this.hemi.intensity = L.hi;
    // (the lights stand higher than the discs do, or everything would be in shadow)
    const from = this.mode === BLUE ? this.moonDir : this.sunDir;
    const other = this.mode === BLUE ? this.sunDir : this.moonDir;
    const kd = this.keyDir.set(from.x, 0.62, from.z).normalize();
    const ahead = camera.getWorldDirection(_v).setY(0).normalize().multiplyScalar(58);
    // the shadow map follows the camera in whole texels, so shadows don't crawl
    const tex = 190 / 2048;
    const T = this.key.target.position.copy(camera.position).add(ahead);
    T.set(Math.round(T.x / tex) * tex, Math.round(T.y / 4) * 4, Math.round(T.z / tex) * tex);
    this.key.position.copy(T).addScaledVector(kd, 260);
    this.fill.target.position.copy(T);
    this.fill.position.copy(T).add(_w.set(other.x, 0.45, other.z).normalize().multiplyScalar(100));
    for (const l of [this.key, this.fill]) {
      l.target.updateMatrixWorld();
      l.updateMatrixWorld();
    }
    const tint = MODE_TINT[this.mode];
    this.tint.grid.set(tint.grid);
    this.tint.gridB.set(tint.gridB);
    this.fog.color.setRGB(L.sky[0] * 0.16, L.sky[1] * 0.12, L.sky[2] * 0.2);
    this.world.dress.envUpdate?.(this, dt, t, camera);
  }
}

function skyDirs(world) {
  const m = world.main;
  const yaw0 = Math.atan2(m.thx[0], m.thz[0]);
  const dir = (yaw, el) => new THREE.Vector3(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
  return { sunDir: dir(yaw0 + 0.40, 0.155), moonDir: dir(yaw0 - 0.46, 0.27) };
}
// Far towers, half of each world, thinning out toward the sun and the moon so they set over open water. Part of the course's
// own batches (world/track.js builds it), so the skyline changes with the lens like everything else.
export function buildSkyline(world) {
  const { sunDir, moonDir } = skyDirs(world);
  const m = world.main;
  const y = world.floorY;
  let cx = 0, cz = 0;
  for (let i = 0; i < m.N; i++) {
    cx += m.px[i] / m.N;
    cz += m.pz[i] / m.N;
  }
  const rnd = mulberry32((world.def.seed || 1) * 77 + 5);
  let R = 0;
  for (const p of world.paths) for (let i = 0; i < p.N; i += 4) R = Math.max(R, Math.hypot(p.px[i] - cx, p.pz[i] - cz));
  const city = world.def.decor === 'city';
  const n = city ? 210 : 130;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + rnd() * 0.05;
    const rr = R + (city ? 90 : 190) + rnd() * (city ? 420 : 560);
    const x = cx + Math.sin(a) * rr, z = cz + Math.cos(a) * rr;
    const d = new THREE.Vector3(Math.sin(a), 0, Math.cos(a));
    const s = d.dot(sunDir), q = d.dot(moonDir);
    if (!city && (s > 0.965 || q > 0.965)) continue;
    const near = Math.max(s, q) > 0.9;
    const h = (near ? 30 : 60) + rnd() ** 2 * (city ? 260 : 190) * (near ? 0.35 : 1);
    const w = 16 + rnd() * 20;
    const red = s - q + (rnd() - 0.5) * 0.9 > 0;
    const G = world.layers.g(red ? M.R : M.B, x, z);
    (red ? redTower : blueTower)(G, x, y, z, w, h, w * (0.8 + rnd() * 0.4), rnd() * 3, rnd());
  }
}
const _v = new THREE.Vector3();
const _w = new THREE.Vector3();
