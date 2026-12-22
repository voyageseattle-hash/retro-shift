// VOID FIELD in NEXT GEN (what each entry does: next/courses.js). A causeway afloat on a drowned star field. A black hole
// stands over the end of the start straight, its disc half ember and half ice (whole, through a lens, in that lens's
// colour), and everything solid has come loose and is falling toward it: in RED, fractured slabs of foundry masonry with
// fire in the breaks; in BLUE, cut glass in steel. Below lies a black mirror with the hole and the stars in it.

import * as THREE from '../../../vendor/three.js';
import { M, BOTH, RED, BLUE } from '../../world/shift.js';
import { mulberry32 } from '../../core/util.js';
import { NEXT, KIND, SKY_GLSL } from '../shade.js';
import { LOOK, arr, sub, cross, dot, len, norm } from '../geo.js';

const TAU = Math.PI * 2;

// ------------------------------------------------------------------ the black hole
// Light bends round it, so what you see of the disc isn't an ellipse: its far side stands up over the shadow and a second,
// thinner image hangs under it. The bending never changes, so it's traced once, a ray per texel, into two small maps:
// A where a ray meets the disc (its first and second crossings, in the disc's own plane), B how
// far out those are (steady where the ray flips from one side of the disc to the other) and how far it's turned. The shader then only has to paint a turning disc through them. Lengths are in Schwarzschild radii.
const HOLE = { n: 256, ext: 12.5, r0: 2.7, r1: 10.4, tilt: 0.15, roll: -0.2, size: 0.62 }; // size: tan of the angle ext covers
let MAPS = null;
function holeMaps() {
  if (MAPS) return MAPS;
  const { n, ext, tilt } = HOLE;
  const A = new Uint16Array(n * n * 4), B = new Uint16Array(n * n * 4);
  const H = THREE.DataUtils.toHalfFloat;
  const ny = Math.cos(tilt), nz = -Math.sin(tilt); // the disc's normal; we look along +z from a little above it
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
    let x = ((i + 0.5) / n * 2 - 1) * ext, y = ((j + 0.5) / n * 2 - 1) * ext, z = -26;
    let vx = 0, vy = 0, vz = 1;
    const h2 = x * x + y * y; // (angular momentum squared, for a ray coming in straight)
    const hit = [];
    let inside = 0;
    let side = y * ny + z * nz;
    for (let k = 0; k < 260; k++) {
      const r2 = x * x + y * y + z * z, r = Math.sqrt(r2);
      if (r < 1.02) { inside = 1; break; }
      if (z > 26 || (r > 30 && z > 0)) break;
      const dt = Math.max(0.04, Math.min(1.2, (r - 0.9) * 0.16));
      const a = (-1.5 * h2) / (r2 * r2 * r);
      vx += a * x * dt; vy += a * y * dt; vz += a * z * dt;
      const X = x + vx * dt, Y = y + vy * dt, Z = z + vz * dt;
      const s2 = Y * ny + Z * nz;
      if (s2 * side < 0 && hit.length < 4) {
        const t = side / (side - s2);
        const px = x + (X - x) * t, py = y + (Y - y) * t, pz = z + (Z - z) * t;
        hit.push(px, -py * nz + pz * ny); // (the disc's own two axes)
      }
      side = s2;
      x = X; y = Y; z = Z;
    }
    const o = (j * n + i) * 4, v = Math.hypot(vx, vy, vz) || 1;
    for (let k = 0; k < 4; k++) A[o + k] = H(hit[k] ?? 99); // (a miss is far outside the disc, so nothing shows between it and a hit)
    for (const k of [0, 1]) B[o + k] = H(hit.length > k * 2 ? Math.hypot(hit[k * 2], hit[k * 2 + 1]) : 99);
    B[o + 2] = H(inside ? 0 : vx / v);
    B[o + 3] = H(inside ? 0 : vy / v);
  }
  MAPS = [A, B].map((d) => {
    const t = new THREE.DataTexture(d, n, n, THREE.RGBAFormat, THREE.HalfFloatType);
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    t.userData.shared = true; // (kept for the next race)
    return t;
  });
  return MAPS;
}

const U = {
  uHoleA: { value: null }, uHoleB: { value: null }, uFar: { value: 1 },
  uHole: { value: new THREE.Vector3(0, 0, 1) }, uHx: { value: new THREE.Vector3(1, 0, 0) }, uHy: { value: new THREE.Vector3(0, 1, 0) },
};
const f = (x) => x.toFixed(4);
const VOID_GLSL = `
  ${SKY_GLSL}
  uniform sampler2D uHoleA, uHoleB; uniform vec3 uHole, uHx, uHy;
  float nz(vec2 p){ return textureLod(uNoise, p, 0.0).r; }
  float star(vec3 d, float n, float cut){
    vec3 sp = d * n, ip = floor(sp);
    vec3 p3 = fract(ip * 0.1031);
    p3 += dot(p3, p3.zyx + 31.32);
    float h = fract((p3.x + p3.y) * p3.z);
    return step(cut, h) * smoothstep(0.34, 0.0, length(fract(sp) - 0.5)) * (0.35 + 0.65 * fract(h * 917.0));
  }
  // which world a part of the sky belongs to: 0 ember, 1 ice; a lens makes it all its own
  float worldK(float k){ return clamp(mix(k, step(uSunW, uMoonW), abs(uSunW - uMoonW)), 0.0, 1.0); }
  // the disc at p (its own plane): colour, and how much it hides
  vec4 disc(vec2 p, float r0, float k){
    float r = max(length(p), r0);
    float in_ = smoothstep(${f(HOLE.r0 * 0.92)}, ${f(HOLE.r0 * 1.12)}, r), out_ = 1.0 - smoothstep(${f(HOLE.r1 * 0.62)}, ${f(HOLE.r1)}, r);
    if (in_ * out_ <= 0.0) return vec4(0.0);
    // it turns faster the closer in, so the streaks shear: two turns of them, each let go before it winds up too tight
    float a = atan(p.y, p.x) / 6.2832, w = 1.9 / pow(r, 1.5);
    float n = 0.0;
    for (int i = 0; i < 2; i++) {
      float ph = fract(uTime / 26.0 + float(i) * 0.5);
      float A = a - w * (ph - 0.5) * 2.6;
      float s = nz(vec2(A * 2.0 + float(i) * 0.37, r * 0.105)) * 0.55 + nz(vec2(A * 5.0, r * 0.31 + 0.2)) * 0.45;
      n += s * (1.0 - abs(ph * 2.0 - 1.0));
    }
    float heat = pow(${f(HOLE.r0)} / r, 1.15);
    float lanes = 0.72 + 0.28 * sin(r * 5.0 + n * 9.0);
    float dens = smoothstep(0.30, 0.66, n + heat * 0.28) * lanes;
    vec3 ember = mix(vec3(0.75, 0.030, 0.035), mix(vec3(1.7, 0.27, 0.035), vec3(2.3, 1.25, 0.50), smoothstep(0.62, 1.0, heat)), smoothstep(0.22, 0.70, heat));
    vec3 ice = mix(vec3(0.020, 0.10, 0.80), mix(vec3(0.05, 0.52, 1.75), vec3(0.85, 1.65, 2.3), smoothstep(0.62, 1.0, heat)), smoothstep(0.22, 0.70, heat));
    // where the halves meet it burns violet
    float seam = 1.0 - abs(k * 2.0 - 1.0);
    vec3 c = mix(mix(ember, ice, k), vec3(1.25, 0.34, 1.9) * (0.35 + heat), seam * 0.55);
    float al = in_ * out_ * clamp(dens * 1.5, 0.0, 1.0);
    return vec4(c * (0.30 + 1.0 * dens) * al, al * 0.92);
  }
  vec3 voidSky(vec3 d, float rich){
    float k = skySide(d), y = max(d.y, 0.0);
    // deeper than the coast's sky: the horizon holds its colour, the rest falls away into space
    vec3 c = skyBase(d) * mix(1.0, 0.62, smoothstep(0.05, 0.5, y));
    float zz = dot(d, uHole);
    vec2 q = vec2(dot(d, uHx), dot(d, uHy)) / max(zz, 1e-3);
    float ang = length(q), on = step(0.0, zz);
    float hk = worldK(smoothstep(-0.11, 0.11, q.x));
    // the light it throws on everything round it
    vec3 em = vec3(1.0, 0.17, 0.05), ic = vec3(0.03, 0.30, 1.0);
    vec3 gl = mix(mix(em, ic, worldK(smoothstep(-0.7, 0.7, q.x))), vec3(0.55, 0.10, 0.85), 0.35 * (1.0 - abs(uSunW - uMoonW)) * exp(-q.x * q.x * 9.0));
    float az = acos(clamp(zz, -1.0, 1.0));
    c += gl * (0.55 * exp(-az * 3.4) + 0.12 * exp(-az * 1.1));
    // gas drawn in along long spirals
    if (rich > 0.0) {
      vec2 uv = (az > 1e-3 ? normalize(vec2(dot(d, uHx), dot(d, uHy)) + 1e-5) : vec2(1.0, 0.0));
      float a = atan(uv.y, uv.x) / 6.2832, l = log(az + 0.08);
      float s1 = nz(vec2(a * 1.0 + l * 0.42 + uTime * 0.0009, l * 0.22)), s2 = nz(vec2(a * 3.0 + l * 1.3 + uTime * 0.0016, l * 0.7 + 0.3));
      float arm = smoothstep(0.42, 0.74, s1 * 0.62 + s2 * 0.42);
      float thin = smoothstep(0.03, 0.0, abs(s2 - 0.5)) * smoothstep(0.35, 0.6, s1);
      vec3 gas = mix(vec3(0.62, 0.055, 0.075), vec3(0.030, 0.16, 0.68), k);
      gas = mix(gas, vec3(0.30, 0.05, 0.50), 0.6 * (1.0 - abs(k * 2.0 - 1.0)));
      c += gas * (arm * 0.85 + thin * 0.35) * (0.35 + 1.1 * exp(-az * 1.2)) * smoothstep(-0.02, 0.10, d.y);
      c *= 1.0 - 0.45 * smoothstep(0.48, 0.30, s1) * smoothstep(0.1, 0.4, y);
    }
    // the hole itself, and the stars, which it drags out of place
    vec4 B = vec4(0.0); vec4 dc = vec4(0.0);
    vec3 ds = d;
    vec2 m = q / ${f(HOLE.size)};
    if (on > 0.5 && max(abs(m.x), abs(m.y)) < 0.995) {
      vec2 uv = m * 0.5 + 0.5;
      B = texture2D(uHoleB, uv);
      float edge = 1.0 - smoothstep(0.75, 0.99, max(abs(m.x), abs(m.y)));
      ds = normalize(d + (uHx * B.z + uHy * B.w) * edge * 0.8);
      vec4 A = texture2D(uHoleA, uv);
      // (over the shadow only the disc's near side can show)
      vec4 d1 = disc(A.xy, B.x, hk) * (1.0 - step(length(m) * ${f(HOLE.ext)}, 2.6) * step(0.0, A.y)), d2 = disc(A.zw, B.y, hk) * smoothstep(2.62, 2.74, length(m) * ${f(HOLE.ext)});
      dc = vec4(d1.rgb + d2.rgb * (1.0 - d1.a), 1.0 - (1.0 - d1.a) * (1.0 - d2.a));
    }
    vec3 st = mix(vec3(1.3, 0.72, 0.55), vec3(0.62, 0.95, 1.5), k);
    float up = smoothstep(0.02, 0.35, ds.y) ;
    c += st * (star(ds, 190.0, 0.9945) * 1.2 + star(ds, 95.0, 0.9975) * 1.9) * (0.25 + 0.75 * up);
    // (rays closer than 2.6 radii never come out: a clean circle, whatever the map's grain)
    float rr = on > 0.5 ? length(m) * ${f(HOLE.ext)} : 99.0, shade = 1.0 - smoothstep(2.56, 2.64, rr);
    c *= 1.0 - shade;
    c = c * (1.0 - dc.a) + dc.rgb;
    // the last light that gets out: a thin bright ring round the shadow
    float ring = (exp(-pow((rr - 2.70) / 0.055, 2.0)) + 0.35 * exp(-max(rr - 2.64, 0.0) * 5.0)) * (1.0 - shade);
    c += mix(vec3(2.0, 0.95, 0.42), vec3(0.6, 1.4, 2.1), hk) * ring * 0.75 * (1.0 - dc.a * 0.6);
    return c;
  }`;

const VERT_SKY = 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }';
const FRAG_SKY = (env) => `
  varying vec3 vD; uniform float uFlash;
  ${VOID_GLSL}
  void main(){
    vec3 d = normalize(vD);
    vec3 c = voidSky(vec3(d.x, max(d.y, 0.0), d.z), 1.0) + uFlash * vec3(0.5, 0.6, 0.9) * exp(-max(d.y, 0.0) * 2.0);
    if (d.y < 0.0) c = mix(${env ? 'skyBase(vec3(d.x, 0.02, d.z)) * 0.25' : 'haze(d)'}, c, smoothstep(-0.02, 0.0, d.y));
    gl_FragColor = vec4(c, 1.0);
  }`;
const VERT_FLOOR = `
  #include <clipping_planes_pars_vertex>
  varying vec3 vWP;
  void main(){ vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
  }`;
// The mirror: the sky and the hole upside down in still black water, drowned stars under it, and mist lying on it in banks.
const FRAG_FLOOR = `
  #include <clipping_planes_pars_fragment>
  varying vec3 vWP; uniform float uHaze;
  ${VOID_GLSL}
  void main(){
    #include <clipping_planes_fragment>
    vec3 v = vWP - cameraPosition; float dist = length(v); vec3 V = v / dist;
    vec2 p = vWP.xz;
    vec2 w = (texture2D(uNoise, p * 0.0042 + uTime * vec2(0.0011, 0.0007)).ba - 0.5) * 0.085
           + (texture2D(uNoise, p * 0.027 - uTime * vec2(0.0021, -0.0027)).ba - 0.5) * 0.050 * exp(-dist * 0.006);
    vec3 r = reflect(V, normalize(vec3(w.x, 1.0, w.y)));
    r.y = max(r.y, 0.004);
    float fr = 0.30 + 0.70 * pow(1.0 - clamp(-V.y, 0.0, 1.0), 2.5);
    vec3 c = voidSky(normalize(r), 1.0) * fr * 0.78;
    // the drowned stars: lights at three depths, sliding under the surface as you pass
    float k = skySide(V);
    for (int i = 1; i <= 3; i++) {
      float dp = float(i) * 26.0;
      vec2 q = (p + V.xz / max(-V.y, 0.08) * dp) / (9.0 + float(i) * 5.0) + float(i) * 7.3;
      vec2 id = floor(q), g = fract(q) - 0.5;
      float h = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
      g += (vec2(fract(h * 71.0), fract(h * 137.0)) - 0.5) * 0.7;
      float px = max(fwidth(q.x), fwidth(q.y));
      float s = step(0.80, h) * (exp(-dot(g, g) * 900.0) * 2.2 + exp(-dot(g, g) * 60.0) * 0.16) * (1.0 - smoothstep(0.10, 0.30, px));
      vec3 lc = mix(vec3(1.0, 0.24, 0.08), vec3(0.10, 0.48, 1.0), worldK(step(0.5, fract(h * 311.0))));
      c += lc * s * (0.6 + 0.4 * sin(uTime * 0.7 + h * 90.0)) * smoothstep(0.02, 0.22, -V.y);
    }
    // mist
    float m1 = texture2D(uNoise, p * 0.0017 + uTime * vec2(0.0009, 0.0004)).r, m2 = texture2D(uNoise, p * 0.0061 - uTime * vec2(0.0013, 0.0006)).r;
    float mist = smoothstep(0.46, 0.80, m1 * 0.66 + m2 * 0.40);
    vec3 mc = haze(V) * 0.95 + mix(vec3(0.10, 0.012, 0.02), vec3(0.006, 0.05, 0.14), k);
    c = mix(c, mc, mist * 0.55);
    float fo = 1.0 - exp(-dist * uHaze * 0.62);
    gl_FragColor = vec4(mix(c, haze(V), fo), 1.0);
  }`;

const material = (vertexShader, fragmentShader, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...NEXT, ...U }, vertexShader, fragmentShader, fog: false, ...o });

function bake(app) {
  const envs = {}, scene = new THREE.Scene();
  const dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), material(VERT_SKY, FRAG_SKY(true), { side: THREE.BackSide, depthWrite: false }));
  scene.add(dome);
  const keep = [NEXT.uSunW.value, NEXT.uMoonW.value];
  for (const [mode, s, m] of [[BOTH, 1, 1], [RED, 1, 0], [BLUE, 0, 1]]) {
    NEXT.uSunW.value = s;
    NEXT.uMoonW.value = m;
    envs[mode] = app.pmrem.fromScene(scene, 0.015, 0.1, 500);
  }
  [NEXT.uSunW.value, NEXT.uMoonW.value] = keep;
  dome.geometry.dispose();
  dome.material.dispose();
  return envs;
}

const holeDir = (world, turn = 0, el = 0.36) => {
  const m = world.main, a = Math.atan2(m.thx[0], m.thz[0]) + turn;
  return new THREE.Vector3(Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el));
};
const HOLE_TURN = -0.02;

function env(E, world) {
  [U.uHoleA.value, U.uHoleB.value] = holeMaps();
  const h = holeDir(world, HOLE_TURN);
  const right = new THREE.Vector3().crossVectors(h, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(right, h);
  U.uHole.value.copy(h);
  U.uHx.value.copy(right).multiplyScalar(Math.cos(HOLE.roll)).addScaledVector(up, Math.sin(HOLE.roll));
  U.uHy.value.copy(up).multiplyScalar(Math.cos(HOLE.roll)).addScaledVector(right, -Math.sin(HOLE.roll));
  // no sun and no moon: the two halves of the disc light the course, each from its own side
  E.sunDir.copy(holeDir(world, 0.62, 0.16));
  E.moonDir.copy(holeDir(world, -0.62, 0.16));
  NEXT.uSunDir.value.copy(E.sunDir);
  NEXT.uMoonDir.value.copy(E.moonDir);
  NEXT.uHaze.value = E.haze = 0.00085;
  E.sky.material.dispose();
  E.sky.material = material(VERT_SKY, FRAG_SKY(false), { side: THREE.BackSide, depthWrite: false });
  E.floor.material.dispose();
  E.floor.material = material(VERT_FLOOR, FRAG_FLOOR, { clipping: true });
  E.bake = (app) => { E.envs ||= bake(app); };
}

// ------------------------------------------------------------------ broken things
// A convex solid is a list of faces { p: points, n: normal, t: what it's made of }. Cutting one along a plane caps it, so a
// slab can be broken into pieces, and every sharp edge taken off the same way.
function block(w, h, d) {
  const F = [];
  for (const [a, u, v, W, H, D] of [[0, 1, 2, w, h, d], [1, 2, 0, h, d, w], [2, 0, 1, d, w, h]]) for (const s of [-1, 1]) {
    const n = [0, 0, 0];
    n[a] = s;
    F.push({ n, t: a === 1 ? 'top' : 'side', p: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const q = [0, 0, 0]; q[a] = (s * W) / 2; q[u] = (i * H) / 2; q[v] = (j * D) / 2; return q; }) });
  }
  return F;
}
// What's left on the inner side of the plane n.p = d, or null.
function clip(F, n, d, t) {
  const out = [], rim = [];
  for (const q of F) {
    const p = [];
    for (let k = 0; k < q.p.length; k++) {
      const a = q.p[k], b = q.p[(k + 1) % q.p.length], da = dot(a, n) - d, db = dot(b, n) - d;
      if (da <= 0) p.push(a);
      if (da * db < 0) {
        const s = da / (da - db), c = [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s, a[2] + (b[2] - a[2]) * s];
        p.push(c);
        rim.push(c);
      }
    }
    if (p.length > 2) out.push({ ...q, p });
  }
  if (!out.length) return null;
  if (rim.length < 3) return out;
  const m = mean(rim), e = norm(cross(n, Math.abs(n[1]) > 0.9 ? [1, 0, 0] : [0, 1, 0])), g = cross(n, e);
  const pts = rim.map((p) => { const s = sub(p, m); return { p, a: Math.atan2(dot(s, g), dot(s, e)) }; }).sort((a, b) => a.a - b.a).map((x) => x.p).filter((p, k, l) => len(sub(p, l[(k + 1) % l.length])) > 1e-4);
  if (pts.length > 2) out.push({ n, t, p: pts });
  return out;
}
const mean = (P) => { const m = [0, 0, 0]; for (const p of P) for (let k = 0; k < 3; k++) m[k] += p[k] / P.length; return m; };
const middle = (F) => mean(F.flatMap((q) => q.p));
// Takes b metres off every edge.
function soften(F, b, lim = 0.92) {
  const at = new Map(), cuts = [];
  const key = (p) => p.map((x) => Math.round(x * 200)).join();
  F.forEach((q, i) => q.p.forEach((a, k) => {
    const c = q.p[(k + 1) % q.p.length], e = [key(a), key(c)].sort().join('|');
    const o = at.get(e);
    if (o === undefined) at.set(e, i);
    else if (o !== i) {
      const c1 = dot(F[o].n, q.n);
      if (c1 < lim) {
        const n = norm([F[o].n[0] + q.n[0], F[o].n[1] + q.n[1], F[o].n[2] + q.n[2]]);
        cuts.push([n, dot(a, n) - b * Math.sqrt(Math.max(0.05, (1 - c1) / 2))]);
      }
    }
  }));
  for (const [n, d] of cuts) F = clip(F, n, d, 'edge') || F;
  return F;
}
const ball = (r) => { const y = r() * 2 - 1, a = r() * TAU, s = Math.sqrt(1 - y * y); return [Math.cos(a) * s, y, Math.sin(a) * s]; };
// Breaks a solid into about n pieces, pushed `gap` metres apart from the middle (more the further out they are).
function shatter(F, n, gap, r, bias = null) {
  let bits = [F];
  while (bits.length < n) {
    bits.sort((a, b) => size(b) - size(a));
    const F0 = bits.shift(), c = middle(F0);
    let v = ball(r);
    if (bias) v = norm([v[0] + bias[0], v[1] + bias[1], v[2] + bias[2]]);
    const s = size(F0) * 0.12, d = dot(c, v) + (r() - 0.5) * s;
    const a = clip(F0, v, d, 'cut'), b = clip(F0, v.map((x) => -x), -d, 'cut');
    if (a) bits.push(a);
    if (b) bits.push(b);
    if (!a || !b) break;
  }
  const c0 = middle(F);
  return bits.map((b) => {
    const m = sub(middle(b), c0);
    return { F: b, move: m.map((x) => x * gap) };
  });
}
const size = (F) => { const c = middle(F); let m = 0; for (const q of F) for (const p of q.p) m = Math.max(m, len(sub(p, c))); return m; };

function turn(yaw, pitch, roll) {
  const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(pitch, yaw, roll, 'YXZ')).elements;
  return (p) => [m[0] * p[0] + m[4] * p[1] + m[8] * p[2], m[1] * p[0] + m[5] * p[1] + m[9] * p[2], m[2] * p[0] + m[6] * p[1] + m[10] * p[2]];
}
// Writes a solid's faces into a builder, turned by R and moved to c. look(face) sets the material and may answer with
// [middle, rim] colours for a face that glows from its middle.
function put(G, F, R, c, look, grain = 1) {
  for (const q of F) {
    const n = R(q.n), P = q.p.map((p) => { const a = R(p); return [a[0] + c[0], a[1] + c[1], a[2] + c[2]]; });
    const glow = look(G, q, n);
    let T = cross([0, 1, 0], n);
    T = len(T) < 0.05 ? [1, 0, 0] : norm(T);
    const Bt = cross(n, T), uv = (p) => [dot(p, T) * grain, dot(p, Bt) * grain + 400]; // (+400: clear of the grime at the foot of a tower's skin)
    const m = mean(P);
    for (let k = 0; k < P.length; k++) {
      const a = P[k], b = P[(k + 1) % P.length], g = cross(sub(a, m), sub(b, m));
      const tri = dot(g, n) < 0 ? [b, a] : [a, b];
      if (glow) {
        const col = G.col, mid = tri.map((p) => p.map((x, i) => m[i] + (x - m[i]) * 0.6));
        const V = (p, c2) => { G.col = c2; G.v(p, n, ...uv(p)); };
        const half = glow[0].map((x, i) => x * 0.45 + glow[1][i] * 0.55);
        V(m, glow[0]); V(mid[0], half); V(mid[1], half);
        V(mid[0], half); V(tri[0], glow[1]); V(tri[1], glow[1]);
        V(mid[0], half); V(tri[1], glow[1]); V(mid[1], half);
        G.col = col;
      } else {
        G.v(m, n, ...uv(m)); G.v(tri[0], n, ...uv(tri[0])); G.v(tri[1], n, ...uv(tri[1]));
      }
    }
  }
}

const RL = LOOK.red, BL = LOOK.blue;
// How the two worlds finish a face. big: it was part of a building, and still has its rooms.
const redLook = (seed, big) => (G, q, n) => {
  if (q.t === 'cut') {
    G.mat([1, 0.2, 0.03], 0.75, 0.0, 0.75, KIND.ICE, seed);
    return [[1.15, 0.26, 0.03], [0.10, 0.006, 0.004]];
  }
  if (q.t === 'edge') G.mat(RL.trim, 0.34, 0.95);
  else if (big && Math.abs(n[1]) < 0.75 && q.t === 'side') G.mat(RL.skin, 0.4, 0.75, 0, KIND.RED_FACADE, seed, 60);
  else G.mat([0.46, 0.036, 0.030], 0.26, 0.55, 0, KIND.PANEL, seed);
  return null;
};
const blueLook = (seed, big) => (G, q, n) => {
  if (q.t === 'cut') {
    G.mat([0.05, 0.4, 1], 0.1, 0.0, 0.4, KIND.ICE, seed);
    return [[0.16, 0.72, 1.25], [0.012, 0.09, 0.42]];
  }
  if (q.t === 'edge') G.mat([0.10, 0.26, 0.62], 0.22, 0.5, 0.22);
  else if (big && Math.abs(n[1]) < 0.8) G.mat(BL.skin, 0.3, 0.85, 0, KIND.BLUE_FACADE, seed, 60);
  else if (q.t === 'top') G.mat([0.10, 0.16, 0.26], 0.16, 0.95, 0, KIND.PANEL, seed);
  else {
    // (dark glass, with the light well inside it: each facet has its own share)
    const k = 0.35 + 1.1 * Math.abs(Math.sin(n[0] * 7.1 + n[1] * 4.3 + n[2] * 9.7 + seed * 9));
    G.mat([0.02, 0.17, 0.62], 0.06, 0.25, 0.9);
    return [[0.05 * k, 0.46 * k, 1.35 * k], [0.004, 0.030, 0.17]];
  }
  return null;
};
// A slab of masonry, or a gem: r is about its half length.
function redForm(r, R0) {
  const w = r * (0.7 + R0() * 0.5), h = r * (1.1 + R0() * 0.9), d = r * (0.35 + R0() * 0.4);
  return R0() < 0.5 ? block(w, h, d) : block(h, d, w);
}
function blueForm(r, R0) {
  const tall = 0.8 + R0() * 1.1;
  let F = block(r * 1.5, r * 2 * tall, r * 1.5).map((q) => ({ ...q, t: q.t === 'top' ? 'top' : 'side' }));
  // cut like a stone: facets round the waist, then the crown and the point
  const n = 5 + Math.floor(R0() * 4), a0 = R0() * TAU;
  for (let k = 0; k < n; k++) {
    const a = a0 + (k / n) * TAU;
    F = clip(F, [Math.cos(a), 0, Math.sin(a)], r * (0.52 + 0.1 * R0()), 'side') || F;
    for (const s of [-1, 1]) F = clip(F, norm([Math.cos(a + 0.3 * s), s * (0.45 + R0() * 0.5), Math.sin(a + 0.3 * s)]), r * (0.62 + 0.26 * tall), 'side') || F;
  }
  return F;
}

// Clear of every road? A ball of radius r at p keeps its distance beside a road, over it (room for the car, the camera and
// the boards) and under it.
function free(world, p, r) {
  for (const q of world.paths) for (let i = 0; i < q.N; i += 3) {
    const dx = q.px[i] - p[0], dz = q.pz[i] - p[2], reach = q.halfW + r + 7;
    if (dx * dx + dz * dz > reach * reach) continue;
    const dy = p[1] - q.py[i];
    if (dy > -(r + 6) && dy < r + 30) return false;
  }
  return true;
}
const solid = (L, mask, p, r) => L.solids.push({ mask, cx: p[0], cy: p[1], cz: p[2], hw: r * 0.8, hh: r * 0.8, hd: r * 0.8, cs: 1, sn: 0 });

function decor(world, L) {
  const main = world.main, r = mulberry32(6606);
  const hole = holeDir(world, HOLE_TURN);
  const mk = (red, rad) => {
    const F = red ? redForm(rad, r) : blueForm(rad, r);
    const n = red ? Math.min(8, 3 + Math.floor(rad / 2.5) + Math.floor(r() * 2)) : r() < 0.55 ? 2 + Math.floor(r() * 2) : 1;
    return shatter(F, n, red ? 0.16 + r() * 0.30 : 0.14 + r() * 0.2, r, red ? null : [0, 1.2, 0]).map((b) => ({ F: soften(b.F, Math.min(0.5, rad * 0.045)), move: b.move }));
  };
  // (nothing hangs in front of the hole as you come down the start straight)
  const blocks = (c, rad) => {
    for (let i = main.N - Math.round(main.N * 0.12), k = 0; k < main.N * 0.18; i += 6, k += 6) {
      const j = main.wrap(i), dx = c[0] - main.px[j], dy = c[1] - main.py[j] - 4, dz = c[2] - main.pz[j], l = Math.hypot(dx, dy, dz);
      if (Math.acos((dx * hole.x + dy * hole.y + dz * hole.z) / l) < 0.36 + rad / l) return true;
    }
    return false;
  };
  const v = new THREE.Vector3();
  let moving = 0;
  // ---- the field: small and middling ones all along the road
  for (let k = 0, tries = 0; k < 150 && tries < 1500; tries++) {
    const i = Math.floor(r() * main.N), s = r() < 0.5 ? -1 : 1;
    const big = r() < 0.22, rad = big ? 6 + r() * 7 : 1.3 + r() * r() * 4.5;
    main.point(i, s * (main.halfW + 9 + rad + r() * (big ? 120 : 70)), -10 + r() * r() * (big ? 80 : 62), v);
    const c = arr(v);
    if (c[1] < world.floorY + rad + 3 || !free(world, c, rad * 1.3) || blocks(c, rad)) continue;
    const red = k++ % 2 === 0, mask = red ? M.R : M.B, bits = mk(red, rad);
    const look = (red ? redLook : blueLook)(r(), false);
    const R = red ? turn(r() * TAU, (r() - 0.5) * 1.6, (r() - 0.5) * 1.6) : turn(r() * TAU, (r() - 0.5) * 0.7, (r() - 0.5) * 0.7);
    solid(L, mask, c, rad);
    // some of them turn, slowly, and rise and fall
    if (rad > 3 && moving < 26) {
      moving++;
      const o = L.piece(mask, (G) => { for (const b of bits) put(G, b.F, R, R(b.move), look); });
      const w = (r() - 0.5) * 0.22, ph = r() * TAU, amp = 0.6 + r() * 1.4;
      world.group.add(o);
      world.animated.push((t) => {
        o.position.set(c[0], c[1] + Math.sin(t * 0.35 + ph) * amp, c[2]);
        o.rotation.y = t * w;
      });
      continue;
    }
    for (const b of bits) put(L.g(mask, c[0], c[2]), b.F, R, R(b.move).map((x, q) => x + c[q]), look);
  }
  // ---- the giants: pieces of the two cities, some still falling, some already drowned to the waist
  const cx = main.px.reduce((a, b) => a + b, 0) / main.N, cz = main.pz.reduce((a, b) => a + b, 0) / main.N;
  for (let k = 0, tries = 0; k < 13 && tries < 400; tries++) {
    const a = (k / 13) * TAU + (r() - 0.5) * 0.4, rad = 34 + r() * 42, d = k % 4 === 3 ? 60 + r() * 60 : 380 + r() * 260;
    const drowned = r() < 0.45;
    const c = [cx + Math.sin(a) * d, drowned ? world.floorY + rad * 0.25 : world.floorY + rad * 1.2 + 20 + r() * 110, cz + Math.cos(a) * d];
    const dir = norm([c[0] - cx, 0, c[2] - cz]);
    if (dir[0] * hole.x + dir[2] * hole.z > 0.9 * Math.hypot(hole.x, hole.z)) { k++; continue; } // (nothing stands in front of the hole)
    if (!free(world, c, rad * 1.5) || blocks(c, rad)) continue;
    const red = k++ % 2 === 0, mask = red ? M.R : M.B, bits = mk(red, rad), look = (red ? redLook : blueLook)(r(), true);
    const R = turn(r() * TAU, (r() - 0.5) * 0.8, (r() - 0.5) * 0.8);
    solid(L, mask, c, rad);
    for (const b of bits) put(L.g(mask, c[0], c[2]), b.F, R, R(b.move).map((x, q) => x + c[q]), look, 0.5);
  }
  // ---- and the rest of them on the horizon: a skyline that sank
  for (let k = 0; k < 46; k++) {
    const a = (k / 46) * TAU + r() * 0.12, rad = 16 + r() * r() * 60, d = 560 + r() * 620;
    if (Math.sin(a) * hole.x + Math.cos(a) * hole.z > 0.955 * Math.hypot(hole.x, hole.z)) continue;
    const c = [cx + Math.sin(a) * d, world.floorY + rad * (r() < 0.75 ? 0.2 + r() * 0.5 : 2 + r() * 2.5), cz + Math.cos(a) * d];
    const side = Math.sin(a) * hole.z - Math.cos(a) * hole.x; // (each world's stand on its own side, mostly)
    const red = side + (r() - 0.5) * 1.6 > 0, F = red ? redForm(rad, r) : blueForm(rad, r);
    const R = turn(r() * TAU, (r() - 0.5) * 0.7, (r() - 0.5) * 0.7), look = (red ? redLook : blueLook)(r(), true);
    for (const b of shatter(F, 2 + Math.floor(r() * 2), 0.2, r)) put(L.g(red ? M.R : M.B, c[0], c[2]), soften(b.F, rad * 0.04), R, R(b.move).map((x, q) => x + c[q]), look, 0.45);
  }
  // ---- the river: thousands of tonnes of splinters streaming over the course and down toward the hole
  const right = [-hole.z, 0, hole.x];
  for (let k = 0; k < 420; k++) {
    const t = r(), w = (r() + r() + r() - 1.5) * (40 + 90 * (1 - t));
    const u = -500 + t * 1700, side = Math.sin(t * 3.0 + 0.4) * 230 - 40 + w;
    const c = [cx + hole.x * u + right[0] * side, world.floorY + 175 + Math.sin(t * Math.PI) * 70 + t * 160 + (r() - 0.5) * 34, cz + hole.z * u + right[2] * side];
    const red = r() < 0.5, rad = 0.8 + r() ** 3 * 6;
    const R = turn(r() * TAU, r() * TAU, r() * TAU), look = (red ? redLook : blueLook)(r(), false);
    let F = block(rad * (0.5 + r()), rad * (0.8 + r()), rad * (0.3 + r() * 0.5));
    F = clip(F, ball(r), rad * 0.2, 'cut') || F;
    put(L.g(red ? M.R : M.B, c[0], c[2]), F, R, c, look);
  }
}

// ------------------------------------------------------------------ the causeway
// The road floats, so there's a keel under it with engines in it, and its edge is a lip: a blade that sweeps up and out from
// the coping, with fins of light along it in place of lamps.
function build(world) {
  const L = world.layers, N3 = () => new THREE.Vector3();
  for (const path of world.paths) {
    const hw = path.halfW, last = path.closed ? path.N : path.N - 1;
    const pt = (i, lat, y) => arr(path.wpoint(i, lat, y, N3()));
    for (let i = 0; i < last; i++) {
      const mask = path.mask[i];
      if (!mask || path.hide?.[i] || path.warpK?.[i] > 0) continue;
      const m = path.point(i, 0, 0, N3()), G = L.g(mask, m.x, m.z);
      const wk = mask === M.R || mask === M.RO ? 'red' : mask === M.B || mask === M.BO ? 'blue' : mask === M.X ? 'both' : 'all';
      const K = LOOK[wk];
      for (const s of [-1, 1]) {
        if (!(s < 0 ? path.railL[i] : path.railR[i])) continue;
        const col = wk === 'all' ? (s < 0 ? RL.light : BL.light) : K.light;
        const strip = (a, ya, b, yb) => G.quad(pt(i, s * (hw + a), ya), pt(i + 1, s * (hw + a), ya), pt(i + 1, s * (hw + b), yb), pt(i, s * (hw + b), yb), null, [[i * path.ds, 0], [(i + 1) * path.ds, 0], [(i + 1) * path.ds, 1], [i * path.ds, 1]]);
        G.mat(wk === 'all' ? [0.13, 0.13, 0.16] : K.skin.map((x) => x * 2), 0.2, 0.92, 0, KIND.PANEL, 0.3);
        strip(0.5, 1.12, 1.05, 1.34);
        strip(1.05, 1.34, 1.5, 1.86);
        strip(1.56, 1.84, 0.68, 0.6);
        G.mat(col, 0.4, 0, 3.0);
        strip(1.48, 1.85, 1.58, 1.97);
      }
      // ribs and engines
      if (i % 9 === 0) {
        const yaw = Math.atan2(path.thx[i], path.thz[i]);
        G.mat([0.11, 0.11, 0.14], 0.3, 0.9, 0, KIND.PANEL, 0.6);
        for (const s of [-1, 1]) {
          G.beam(pt(i, s * (hw + 0.5), -0.5), pt(i, s * hw * 0.35, -3.0), 0.35, 0.28);
          G.beam(pt(i, s * hw * 0.35, -3.0), pt(i, 0, -3.6), 0.35, 0.3);
        }
        const b = pt(i, 0, -3.1);
        G.box(b[0], b[1], b[2], 3.2, 1.5, 7.5, yaw, 0.35);
        G.mat(LOOK.all.trim, 0.25, 0.95);
        G.box(b[0], b[1] - 0.95, b[2], 2.2, 0.5, 5.2, yaw, 0.15);
        for (const s of [-1, 1]) {
          G.mat(wk === 'all' ? (s < 0 ? RL.hot : BL.hot) : K.hot, 0.4, 0, 2.6);
          const q = pt(i, s * 0.55, -4.32);
          G.box(q[0], q[1], q[2], 0.7, 0.12, 4.6, yaw, 0.02);
        }
      }
      // fins
      if (path === world.main && mask === M.ALL && i % 14 === 7) {
        const s = Math.floor(i / 14) % 2 ? 1 : -1;
        if (!(s < 0 ? path.railL[i] : path.railR[i])) continue;
        if (world.paths.some((q) => q !== path && nearRoad(q, m, q.halfW + hw + 5))) continue;
        const col = s < 0 ? RL.light : BL.light, bk = (d) => i - d / path.ds;
        const at = (d, lat, y) => { const q = bk(d), a = Math.floor(q), A = pt(a, s * (hw + lat), y), B = pt(a + 1, s * (hw + lat), y); return A.map((x, e) => x + (B[e] - x) * (q - a)); };
        const P = [[0, 1.35, 0.9, 4.6], [1.4, 1.95, 3.4, 3.4], [3.4, 1.75, 6.2, 2.1], [6.2, 0.7, 9.0, 0.5]];
        for (let k = 0; k < 3; k++) {
          const [d0, l0, y0, c0] = P[k], [d1, l1, y1, c1] = P[k + 1];
          for (const e of [-0.16, 0.16]) {
            G.mat([0.16, 0.16, 0.20], 0.18, 0.95);
            G.quad(at(d0, l0 + e, y0), at(d0 + c0, l0 + e, y0), at(d1 + c1, l1 + e, y1), at(d1, l1 + e, y1));
          }
          G.mat(col, 0.4, 0, 3.4);
          G.beam(at(d0, l0, y0), at(d1, l1, y1), 0.17, 0.12);
        }
      }
    }
  }
}
function nearRoad(path, p, r) {
  for (let i = 0; i < path.N; i += 2) if ((path.px[i] - p.x) ** 2 + (path.pz[i] - p.z) ** 2 < r * r) return true;
  return false;
}

// The deck: polished black stone with the star field set in it, crawling with drifting banks of sparks (the cup's static).
const ROAD = `
  float body = 1.0 - smoothstep(hw - 1.7, hw - 1.6, ax);
  vec2 slab = vec2(s / 7.0, (x + hw) / 6.0);
  float r1 = h11(floor(slab.x) * 3.1 + floor(slab.y) * 17.7);
  float sj = max(every(s / 7.0, 0.008), stripe(fract(slab.y + 0.5) - 0.5, 0.004));
  vec3 stone = mix(vec3(0.020, 0.017, 0.032), vec3(0.036, 0.030, 0.055), n1.r) * (0.75 + 0.5 * r1);
  float vn = smoothstep(0.03, 0.0, abs(n2.r - 0.5 + (n1.r - 0.5) * 0.25));
  stone += vec3(0.05, 0.04, 0.09) * vn;
  float keep = 1.0 - paint * wear;
  diffuseColor.rgb = mix(diffuseColor.rgb, stone * (1.0 - 0.7 * sj), body * keep);
  nRough = mix(nRough, 0.32 + 0.14 * n1.r + 0.08 * r1, body * keep);
  wetness = mix(wetness, 0.75, body);
  nBump *= mix(1.0, 0.25, body);
  {
    float bank = smoothstep(0.40, 0.66, texture2D(uNoise, vec2(s / 190.0 + uTime * 0.012, x / 70.0 - uTime * 0.02)).r);
    vec2 g = vec2(s, x) / 0.55, id = floor(g), q = fract(g) - 0.5;
    float h = fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453);
    q += (vec2(fract(h * 71.0), fract(h * 37.0)) - 0.5) * 0.6;
    float tw = pow(0.5 + 0.5 * sin(uTime * (0.6 + h) + h * 60.0), 3.0);
    float px = max(fwidth(g.x), fwidth(g.y));
    float dot_ = mix(exp(-dot(q, q) * 160.0), 0.02, smoothstep(0.25, 0.8, px)) * step(0.80 - 0.25 * bank, h);
    vec3 pc = fract(h * 511.0) < 0.5 ? vec3(1.0, 0.14, 0.06) : vec3(0.06, 0.40, 1.0);
    nEmis += pc * dot_ * (0.25 + 1.6 * tw) * (0.4 + 0.9 * bank) * body * keep;
  }`;

export default { decor, build, env, skyline: false, columns: false, lamps: false, road: { all: ROAD } };
