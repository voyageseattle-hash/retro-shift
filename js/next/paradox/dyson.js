// DYSON SPHERE in NEXT GEN (what each entry does: next/courses.js): a machine the size of a world, built round a star.
//
//   outside  plated hull under open space: a red giant one way and a blue star the other, radiator banks hot at the
//            root, masts, and starlight standing out of the two openings
//   inside   a bowl of collector fields and cities, all of it lit by the star overhead, towers pointing at it from
//            every side; mirrors and two great rings in orbit round it
//   the road a solar film that turns colour with the angle you see it at
//
// The course is curved (world/curved.js): the drawn world is moved under the car every frame, so whatever is out in
// space is worked out here in the drawn world's own directions and turned with it, and the light comes from where the
// star is just now.

import * as THREE from '../../../vendor/three.js';
import { M, BOTH, RED, BLUE } from '../../world/shift.js';
import { R, DECK, STAR, RIM_REACH } from '../../world/dyson-shape.js';
import { geodesic, collarProfile } from '../../world/dyson-art.js';
import { drawnDir } from '../../world/curved.js';
import { NEXT, KIND, SKY_GLSL, patchNext } from '../shade.js';
import { LOOK, chamfered, redTower, blueTower, arr } from '../geo.js';

// Where the star is on screen's side of things (scene space), and how far inside the shell the eye is (0..1): every NEXT
// GEN material can ask for these.
NEXT.uStar = { value: new THREE.Vector3() };
NEXT.uInside = { value: 0 };

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const rnd = (k) => { const s = Math.sin(k * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const GOLD = [0.83, 0.47, 0.13];
const LAMP = [1, 0.62, 0.22]; // starlight gold, as a light
const SIDE = [[M.R, LOOK.red], [M.B, LOOK.blue]];

const NOISE = `
  float h13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  float vn(vec3 p){ vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(mix(h13(i), h13(i + vec3(1,0,0)), f.x), mix(h13(i + vec3(0,1,0)), h13(i + vec3(1,1,0)), f.x), f.y),
               mix(mix(h13(i + vec3(0,0,1)), h13(i + vec3(1,0,1)), f.x), mix(h13(i + vec3(0,1,1)), h13(i + vec3(1,1,1)), f.x), f.y), f.z); }
  float fb(vec3 p){ return vn(p) * 0.52 + vn(p * 2.03 + 7.1) * 0.27 + vn(p * 4.1 + 3.7) * 0.14 + vn(p * 8.3 + 1.3) * 0.07; }`;
// a colour for each lens, by how much of each world is showing
const PAL = `
  vec3 pal(vec3 both, vec3 red, vec3 blue){ return both * min(uSunW, uMoonW) + red * (1.0 - uMoonW) + blue * (1.0 - uSunW); }`;

// ------------------------------------------------------------------ space
// The clouds, painted once into a cube: r how thick, g the lit edges, b dark dust, a the band of far stars.
const NEBULA = `
  varying vec3 vD;
  ${NOISE}
  void main(){
    vec3 d = normalize(vD);
    vec3 w = vec3(fb(d * 2.1 + 1.0), fb(d * 2.1 + 5.0), fb(d * 2.1 + 9.0)) - 0.5;
    vec3 q = d * 1.7 + w * 1.5;
    float n = fb(q * 1.3), m = fb(q * 3.1 + 4.0);
    float band = exp(-pow(dot(d, normalize(vec3(0.25, 0.9, 0.36))) / 0.36, 2.0));
    float c = smoothstep(0.36, 0.80, n * 0.65 + m * 0.35 + band * 0.20);
    float ridge = pow(1.0 - abs(fb(q * 2.4 + w * 2.0 + 11.0) * 2.0 - 1.0), 5.0);
    float dust = smoothstep(0.52, 0.70, fb(d * 3.4 + w * 2.6 + 21.0)) * (0.35 + 0.65 * band);
    gl_FragColor = vec4(c, ridge * smoothstep(0.1, 0.6, c), dust, band);
  }`;
const VERT_DIR = 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position.z = gl_Position.w * 0.99999; }';
const SPACE = `
  varying vec3 vD;
  uniform samplerCube uNeb; uniform vec3 uA, uB;
  ${SKY_GLSL}
  ${PAL}
  float hs(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
  vec3 stars(vec3 d, float n, float few, float size){
    vec3 p = d * n, i = floor(p);
    float h = hs(i), k = step(few, h);
    vec3 o = vec3(hs(i + 3.1), hs(i + 7.7), hs(i + 1.9)) * 0.6 + 0.2;
    float r = length(p - i - o);
    float b = smoothstep(size, 0.0, r);
    float t = hs(i + 5.3);
    vec3 both = mix(vec3(1.3, 0.55, 0.35), vec3(0.55, 0.85, 1.5), t);
    return k * b * b * pal(both, vec3(1.3, 0.42, 0.25), vec3(0.4, 0.8, 1.5)) * (0.3 + 1.7 * hs(i + 2.2));
  }
  // a sun a long way off: a disc, a glow, four long spikes
  vec3 sun(vec3 d, vec3 s, float r, vec3 c, vec3 hot){
    float a = acos(clamp(dot(d, s), -1.0, 1.0));
    vec3 x = normalize(cross(vec3(0.3, 1.0, 0.2), s)), y = cross(s, x);
    vec2 q = vec2(dot(d, x), dot(d, y));
    float front = step(0.0, dot(d, s));
    float disc = smoothstep(r, r * 0.94, a);
    float limb = sqrt(max(0.0, 1.0 - pow(min(a / r, 1.0), 2.0)));
    float grain = texture2D(uNoise, q * 3.0 + uTime * 0.0012).r * 0.6 + texture2D(uNoise, q * 9.0 - uTime * 0.002).r * 0.4;
    vec3 face = mix(c, hot, limb * 0.55 + (grain - 0.45) * 1.5) * (0.65 + 0.7 * limb);
    float spike = (exp(-abs(q.x) * 260.0) * exp(-abs(q.y) * 5.0) + exp(-abs(q.y) * 260.0) * exp(-abs(q.x) * 5.0)) * front;
    float glow = exp(-max(a - r, 0.0) * 9.0) * 0.22 + exp(-max(a - r, 0.0) * 34.0) * 0.55;
    return mix(c * (glow + spike * 0.35), face, disc);
  }
  void main(){
    vec3 d = normalize(vD);
    vec4 n = textureCube(uNeb, d);
    float k = clamp(0.5 + 0.9 * (dot(d, uB) - dot(d, uA)) + (n.b - 0.3) * 0.25, 0.0, 1.0);
    k = clamp(mix(k, step(uSunW, uMoonW), abs(uSunW - uMoonW)), 0.0, 1.0);
    vec3 deep = mix(vec3(0.022, 0.0035, 0.008), vec3(0.003, 0.008, 0.028), k);
    vec3 cloud = mix(vec3(0.34, 0.030, 0.045), vec3(0.018, 0.085, 0.40), k);
    vec3 edge = mix(vec3(1.0, 0.26, 0.08), vec3(0.10, 0.55, 1.1), k);
    float seam = 1.0 - abs(k * 2.0 - 1.0);
    cloud = mix(cloud, vec3(0.20, 0.03, 0.34), seam * 0.6);
    float lit = 0.35 + 0.9 * max(pow(max(dot(d, uA), 0.0), 3.0) * uSunW, pow(max(dot(d, uB), 0.0), 3.0) * uMoonW);
    vec3 c = deep + cloud * n.r * (0.35 + lit) + edge * n.g * 0.30 * lit;
    vec3 st = stars(d, 210.0, 0.965 - 0.05 * n.a, 0.30) + stars(d, 90.0, 0.985, 0.17) * 2.2 + stars(d, 420.0, 0.95 - 0.1 * n.a, 0.42) * 0.35;
    c += st * (1.0 - 0.7 * n.r);
    c *= 1.0 - 0.75 * n.b;
    c += uSunW * sun(d, uA, 0.115, vec3(1.15, 0.13, 0.035), vec3(2.0, 0.80, 0.22));
    c += uMoonW * sun(d, uB, 0.052, vec3(0.10, 0.42, 1.25), vec3(1.2, 1.7, 2.2));
    gl_FragColor = vec4(c, 1.0);
  }`;
// What polished things reflect. In the flat world's directions, so up is off the road: the star over it inside, open
// space outside.
const REFLECTED = `
  varying vec3 vD; uniform float uIn;
  ${SKY_GLSL}
  ${PAL}
  void main(){
    vec3 d = normalize(vD);
    float n = texture2D(uNoise, d.xz * 0.6 + d.y * 0.35).r, m = texture2D(uNoise, d.zy * 1.9 + d.x).r;
    vec3 c;
    if (uIn > 0.5) {
      vec3 star = pal(vec3(5.0, 2.3, 0.75), vec3(5.0, 0.9, 0.22), vec3(0.6, 2.4, 5.0));
      float s = smoothstep(0.90, 0.97, d.y);
      float side = d.x * 1.4 + (n - 0.5) * 2.0;
      vec3 bowl = pal(mix(vec3(0.30, 0.05, 0.03), vec3(0.03, 0.10, 0.34), smoothstep(-0.6, 0.6, side)), vec3(0.32, 0.045, 0.02), vec3(0.025, 0.12, 0.36));
      c = bowl * (0.35 + 1.5 * smoothstep(0.45, 0.65, m)) + star * s + star * 0.12 * pow(max(d.y, 0.0), 4.0);
    } else {
      float k = clamp(mix(smoothstep(-0.7, 0.7, d.x), step(uSunW, uMoonW), abs(uSunW - uMoonW)), 0.0, 1.0);
      c = mix(vec3(0.20, 0.018, 0.02), vec3(0.010, 0.05, 0.22), k) * (0.25 + 2.0 * smoothstep(0.4, 0.7, n));
      vec3 a = normalize(vec3(-0.62, 0.30, 0.72)), b = normalize(vec3(0.62, 0.36, 0.70));
      c += uSunW * vec3(5.0, 1.4, 0.35) * smoothstep(0.965, 0.98, dot(d, a)) + uMoonW * vec3(0.8, 2.2, 5.0) * smoothstep(0.975, 0.988, dot(d, b));
      c += uSunW * vec3(0.9, 0.12, 0.04) * pow(max(dot(d, a), 0.0), 6.0) * 0.6 + uMoonW * vec3(0.04, 0.25, 0.9) * pow(max(dot(d, b), 0.0), 6.0) * 0.6;
      c *= smoothstep(-0.25, 0.1, d.y) * 0.9 + 0.1;
    }
    gl_FragColor = vec4(c, 1.0);
  }`;

// ------------------------------------------------------------------ the star
const STAR_VERT = `varying vec3 vP, vN, vW; void main(){ vP = normalize(position); vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const STAR_FRAG = `
  varying vec3 vP, vN, vW; uniform float uTime, uSunW, uMoonW;
  ${NOISE}
  ${PAL}
  void main(){
    vec3 p = vP; float t = uTime * 0.05;
    // two winds of plasma dragging each other round
    vec3 w = vec3(fb(p * 3.0 + t), fb(p * 3.0 + 9.0 - t), fb(p * 3.0 + 17.0)) - 0.5;
    float n = fb(p * 4.0 + w * 2.6 + vec3(0.0, t * 1.4, 0.0));
    float fil = pow(1.0 - abs(fb(p * 9.0 + w * 5.0 - t * 2.0) * 2.0 - 1.0), 4.0);
    float gran = vn(p * 70.0 + w * 9.0 + t * 6.0);
    float spot = smoothstep(0.66, 0.76, fb(p * 2.3 + w * 0.8 + 31.0));
    float heat = clamp(0.18 + 1.05 * (n - 0.22) + 0.55 * fil + 0.22 * (gran - 0.5) - 0.75 * spot, 0.0, 1.25);
    // one half burns in the red world's colours and the other in the blue's, and they tear at each other where they meet
    float half_ = smoothstep(-0.16, 0.16, p.x + p.y * 0.35 + (n - 0.5) * 1.1 + (fil - 0.3) * 0.25);
    vec3 r = mix(vec3(0.30, 0.012, 0.006), vec3(1.55, 0.20, 0.03), smoothstep(0.0, 0.5, heat));
    r = mix(r, vec3(2.3, 1.15, 0.36), smoothstep(0.45, 1.1, heat));
    vec3 b = mix(vec3(0.010, 0.03, 0.30), vec3(0.05, 0.42, 1.6), smoothstep(0.0, 0.5, heat));
    b = mix(b, vec3(0.75, 1.6, 2.3), smoothstep(0.45, 1.1, heat));
    vec3 both = mix(r, b, half_);
    both += vec3(1.3, 0.55, 1.2) * exp(-pow((half_ - 0.5) * 5.0, 2.0)) * (0.25 + 0.6 * fil);
    vec3 c = pal(both, r, b);
    float f = max(dot(normalize(vN), normalize(cameraPosition - vW)), 0.0);
    c *= 0.42 + 0.72 * pow(f, 0.55);
    // the thin bright skin at its edge
    vec3 rim = pal(mix(vec3(2.2, 0.55, 0.12), vec3(0.25, 0.9, 2.2), half_), vec3(2.2, 0.45, 0.10), vec3(0.2, 0.9, 2.2));
    c += rim * pow(1.0 - f, 5.0) * 0.9;
    gl_FragColor = vec4(c, 1.0);
  }`;
// its corona: a sheet that always faces you, streamers and glow, hidden behind the ball
const CORONA_VERT = `varying vec2 vQ; varying vec3 vC; uniform float uSize;
  void main(){ vQ = position.xy; vec4 c = modelMatrix * vec4(0.0, 0.0, 0.0, 1.0); vC = c.xyz;
    vec3 f = normalize(cameraPosition - c.xyz), r = normalize(cross(vec3(0.0, 1.0, 0.0001), f)), u = cross(f, r);
    gl_Position = projectionMatrix * viewMatrix * vec4(c.xyz + (r * position.x + u * position.y) * uSize, 1.0); }`;
const CORONA_FRAG = `varying vec2 vQ; varying vec3 vC; uniform float uSize, uTime, uSunW, uMoonW;
  ${NOISE}
  ${PAL}
  void main(){
    float r = length(vQ) * uSize / ${STAR.toFixed(1)};
    if (r < 0.9) discard;
    vec2 a = normalize(vQ);
    float s = fb(vec3(a * 3.0, r * 0.35 - uTime * 0.05)) , s2 = vn(vec3(a * 14.0, r * 0.5 - uTime * 0.11));
    float ray = pow(max(s * 1.35 - 0.12, 0.0), 3.0) * 2.2 + 0.35 * s2 * s;
    float e = max(r - 1.0, 0.0);
    float edge = smoothstep(uSize / ${STAR.toFixed(1)}, 1.4, r);
    float k = (exp(-e * 7.0) * 0.75 + exp(-e * 2.1) * (0.10 + 0.62 * ray)) * edge;
    float side = smoothstep(-0.5, 0.5, a.x + (s - 0.5) * 1.2);
    vec3 c = pal(mix(vec3(1.35, 0.30, 0.07), vec3(0.12, 0.45, 1.35), side), vec3(1.4, 0.26, 0.05), vec3(0.10, 0.50, 1.45));
    gl_FragColor = vec4(c * k, 1.0);
  }`;
// loops of fire off its face. aS: across the loop, along it, which world's, a seed
const LOOP_VERT = 'attribute vec4 aS; varying vec4 vS; varying vec3 vN, vW; void main(){ vS = aS; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const LOOP_FRAG = `varying vec4 vS; varying vec3 vN, vW; uniform float uTime, uSunW, uMoonW;
  ${NOISE}
  void main(){
    float f = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
    float n = vn(vec3(vS.x * 5.0, vS.y * 26.0 - uTime * 1.1, vS.w * 40.0)) * 0.6 + vn(vec3(vS.x * 12.0, vS.y * 70.0 - uTime * 2.4, vS.w * 90.0)) * 0.4;
    float k = pow(f, 1.4) * smoothstep(0.22, 0.8, n) * (0.4 + 0.6 * abs(vS.y * 2.0 - 1.0));
    vec3 c = vS.z < 0.5 ? mix(vec3(1.2, 0.10, 0.02), vec3(2.2, 0.9, 0.25), n) * uSunW : mix(vec3(0.03, 0.22, 1.2), vec3(0.5, 1.4, 2.3), n) * uMoonW;
    gl_FragColor = vec4(c * k * 1.3, 1.0);
  }`;
// starlight standing out of an opening
const SHAFT_VERT = 'varying vec2 vUv; varying vec3 vN, vW; void main(){ vUv = uv; vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }';
const SHAFT_FRAG = `varying vec2 vUv; varying vec3 vN, vW; uniform float uTime, uSunW, uMoonW;
  ${NOISE}
  ${PAL}
  void main(){
    float f = abs(dot(normalize(vN), normalize(cameraPosition - vW)));
    float a = 1.0 - vUv.y;
    vec2 q = vec2(cos(vUv.x * 6.2832), sin(vUv.x * 6.2832));
    float s = 0.35 + 0.9 * vn(vec3(q * 5.0, vUv.y * 5.0 - uTime * 0.10)) * (0.5 + vn(vec3(q * 16.0, vUv.y * 3.0 + uTime * 0.05)));
    float k = pow(f, 1.8) * pow(a, 2.4) * s * smoothstep(20.0, 90.0, distance(vW, cameraPosition));
    gl_FragColor = vec4(pal(vec3(1.2, 0.62, 0.22), vec3(1.3, 0.28, 0.08), vec3(0.18, 0.62, 1.4)) * k * 0.34, 1.0);
  }`;

// ------------------------------------------------------------------ the shell
// One skin seen from both sides. Each big triangle is cut into smaller ones by its own coordinates (vB), 12.8 m, 3.2 m and
// 0.8 m deep.
const SHELL_PARS = `
  varying vec3 vB; varying vec3 vDir; flat varying vec3 vRq;
  uniform vec3 uAx0, uAx1, uStar; uniform float uCut;
  ${NOISE}
  ${PAL}
  float tcell(float n, out vec3 id){
    vec3 g = vB * n, f = fract(g); id = floor(g);
    float flip = step(1.5, f.x + f.y + f.z); id.x += flip * 0.37;
    vec3 e = mix(f, 1.0 - f, flip);
    return min(e.x, min(e.y, e.z)) * 51.0 / n; }
  float seamAt(float d, float w, float px){ return (1.0 - smoothstep(w, w + px, d)) * clamp(w * 2.0 / px, 0.0, 1.0); }
  vec3 slopeOf(float h){
    vec3 p = (viewMatrix * vec4(vWP, 1.0)).xyz, dx = dFdx(p), dy = dFdy(p), n = normalize(cross(dx, dy));
    vec3 r1 = cross(dy, n), r2 = cross(n, dx); float det = dot(dx, r1);
    vec3 s = sign(det) * (dFdx(h) * r1 + dFdy(h) * r2) / max(abs(det), 1e-7);
    return s / max(1.0, length(s) / 1.3); }`;
const SHELL_BODY = `
  vec3 dir = normalize(vDir);
  float ao = min(acos(clamp(dot(dir, uAx0), -1.0, 1.0)), acos(clamp(dot(dir, uAx1), -1.0, 1.0)));
  if (ao < uCut) discard;
  float round_ = (ao - uCut) * ${R.toFixed(1)};
  vec3 eye = normalize(cameraPosition - vWP);
  vec3 wn = normalize(vWN);
  bool outer = dot(wn, eye) > 0.0;
  float px = max(length(fwidth(vB)) * 51.0, 1e-4);
  float gone = smoothstep(0.25, 1.6, px), gone4 = smoothstep(1.5, 8.0, px);
  vec3 i1, i4, i16, i64;
  float d1 = tcell(1.0, i1), d4 = tcell(4.0, i4), d16 = tcell(16.0, i16), d64 = tcell(64.0, i64);
  float a4 = h13(i4 * 7.0 + vRq * 190.0), b4 = h13(i4.zxy * 9.0 + vRq * 70.0 + 3.0);
  float a16 = h13(i16 * 7.0 + vRq * 230.0), b16 = h13(i16.yzx * 5.0 + vRq * 50.0 + 1.0);
  float a64 = h13(i64 * 7.0 + vRq * 130.0);
  // (what's finer than a pixel is averaged, or the far side of the bowl would sparkle)
  float fine = smoothstep(0.7, 2.2, px);
  a16 = mix(a16, 0.5, fine); b16 = mix(b16, 0.5, fine);
  float rough = texture2D(uNoise, dir.xz * 9.0 + dir.y * 5.0).r;
  float grime = texture2D(uNoise, vB.xy * 3.0 + vRq.xy).r;
  float far = 0.0; vec3 farLight = vec3(0.0);
  vec3 toStar = normalize(uStar - vWP);
  if (outer) {
    // ---- the hull: armour in three sizes, some plates raised, some stripped back to the pipes
    float lift = step(0.55, a16) * 0.10 + step(0.8, b16) * 0.10;
    float s1 = seamAt(d1, 0.9, px), s4 = seamAt(d4, 0.24, px), s16 = seamAt(d16, 0.045, px), s64 = seamAt(d64, 0.014, px) * step(0.72, b16);
    float h = smoothstep(0.0, 0.28, d4 - 0.12) * 0.30 + lift * smoothstep(0.02, 0.10, d16) + 0.03 * s64;
    nBump -= slopeOf(h) * (1.0 - gone) * 0.9;
    vec3 steel = mix(vec3(0.10, 0.10, 0.125), vec3(0.19, 0.18, 0.20), a4) * (0.65 + 0.55 * a16) * (0.55 + 0.8 * grime);
    steel = mix(steel, vec3(0.30, 0.145, 0.045), step(0.93, a4) * 0.8);
    diffuseColor.rgb = steel * (1.0 - 0.8 * max(s4, s1 * 0.6)) * (1.0 - 0.6 * s16) * (1.0 - 0.4 * s64);
    nMetal = 0.72; nRough = clamp(0.36 + 0.30 * (grime - 0.4) + 0.18 * (b16 - 0.5), 0.12, 0.9);
    // ports: whole blocks of the hull are lived in, the rest is dark
    float town = smoothstep(0.50, 0.68, vn(dir * 13.0 + 5.0) + 0.12 * a4);
    float port = step(0.80, a64) * step(0.25, b16) * smoothstep(0.10, 0.16, d64) * town;
    port = mix(port, 0.10 * town, smoothstep(0.2, 0.7, px));
    vec3 pc = b4 < 0.4 ? vec3(1.0, 0.16, 0.05) * uSunW : b4 < 0.8 ? vec3(0.08, 0.42, 1.0) * uMoonW : vec3(1.0, 0.62, 0.25);
    nEmis += pc * port * 2.1;
    // power in the big seams, starlight leaking round the openings
    float run = pow(0.5 + 0.5 * sin(ao * 60.0 - uTime * 1.7), 8.0);
    float leak = exp(-round_ / 85.0);
    nEmis += vec3(1.0, 0.55, 0.18) * seamAt(d1, 0.16, px) * (0.25 + 1.5 * run + 1.6 * leak);
    nEmis += vec3(1.0, 0.50, 0.15) * leak * (0.05 + 1.4 * seamAt(d4, 0.09, px) + 0.35 * s16);
    // a thin line of light on the horizon, so the hull's curve reads against space
    nEmis += mix(vec3(0.5, 0.06, 0.05) * uSunW, vec3(0.03, 0.16, 0.6) * uMoonW, 0.5) * pow(1.0 - max(dot(eye, wn), 0.0), 6.0) * 0.5;
  } else {
    // ---- the lit side: fields of collector glass in gold frames, whole countries of them each world's own
    float land = vn(dir * 2.6 + 2.0) * 0.6 + vn(dir * 5.5 + 8.0) * 0.4 + (vRq.x - 0.5) * 0.10;
    bool redLand = land < 0.5;
    float own = redLand ? uSunW : uMoonW;
    float f1 = seamAt(d1, 1.1, px), f4 = seamAt(d4, 0.34, px), g16 = seamAt(d16, 0.05, px), g64 = seamAt(d64, 0.012, px);
    float frame = max(f1, f4);
    float cityland = smoothstep(0.56, 0.68, vn(dir * 9.0 + 14.0));
    // each cell sits a little off true, so they take the star one after another as you pass
    vec3 off = (vec3(a4, b4, h13(i4.yzx * 3.0 + vRq * 90.0)) - 0.5);
    nBump += (viewMatrix * vec4(off, 0.0)).xyz * 0.16 * (1.0 - frame);
    nBump -= slopeOf(0.35 * smoothstep(0.30, 0.55, d4) * -1.0 + 0.04 * smoothstep(0.0, 0.08, d16)) * (1.0 - gone) * 0.8;
    vec3 glass = redLand ? vec3(0.20, 0.014, 0.012) : vec3(0.008, 0.045, 0.19);
    glass = mix(vec3(0.03), glass, own);
    vec3 stone = mix(vec3(0.09), redLand ? vec3(0.085, 0.030, 0.030) : vec3(0.025, 0.045, 0.085), own) * (0.6 + 0.8 * a16);
    vec3 cellc = mix(glass * (0.6 + 0.8 * a16), stone, cityland);
    diffuseColor.rgb = mix(cellc * (1.0 - 0.5 * g16) * (1.0 - 0.35 * g64), vec3(0.40, 0.21, 0.06) * (0.7 + 0.6 * grime), frame);
    nMetal = mix(mix(0.45, 0.5, cityland), 0.95, frame);
    nRough = mix(mix(0.13 + 0.12 * a16, 0.6, cityland), 0.34, frame);
    vec3 hue = redLand ? mix(vec3(1.0, 0.045, 0.03), vec3(1.0, 0.17, 0.04), b4) : mix(vec3(0.02, 0.25, 1.0), vec3(0.08, 0.60, 1.0), b4);
    float work = smoothstep(0.62, 0.95, a4 * 0.55 + 0.6 * vn(dir * 7.0 + 30.0)) * (0.7 + 0.3 * sin(uTime * (0.4 + 1.6 * b4) + a4 * 40.0));
    float charge = mix(0.25 + 0.75 * step(0.45, a16), 0.6, gone4) * smoothstep(0.3, 2.6, d4);
    nEmis += hue * own * (1.0 - frame) * (1.0 - cityland) * (0.025 + work * charge * 0.95);
    // streets and windows, seen from the other side of the world
    float win = mix(step(0.70, a64) * smoothstep(0.06, 0.14, d64), 0.24, smoothstep(0.25, 1.0, px));
    nEmis += mix(b16 < 0.6 ? hue * own : vec3(1.0, 0.62, 0.28), hue * own * 0.45 + vec3(0.22, 0.13, 0.05), fine) * cityland * (1.0 - frame) * win * (0.35 + 1.4 * mix(step(0.5, a16), 0.5, fine)) * (1.0 - 0.5 * fine);
    float run = pow(0.5 + 0.5 * sin(ao * 46.0 + uTime * 1.3), 10.0);
    nEmis += vec3(1.0, 0.58, 0.20) * (seamAt(d1, 0.20, px) * (0.35 + 1.7 * run) + seamAt(d4, 0.05, px) * (0.06 + 0.6 * run));
    nEmis += vec3(1.0, 0.55, 0.18) * exp(-round_ / 30.0) * 0.5;
    // the scene's lamp stands over the car; across the bowl the star is somewhere else, so the light there is worked out here
    far = smoothstep(90.0, 330.0, distance(cameraPosition, vWP));
    vec3 n = normalize(-wn + off * 0.45 * (1.0 - frame));
    vec3 sl = pal(vec3(1.0, 0.70, 0.42), vec3(1.0, 0.42, 0.20), vec3(0.42, 0.72, 1.0));
    float gl = pow(max(dot(reflect(-toStar, n), eye), 0.0), 60.0);
    farLight = sl * (diffuseColor.rgb * 0.85 * max(dot(n, toStar), 0.0) + mix(0.40, 0.25, frame) * gl);
  }`;
const SHELL_LIGHT = `
  // (the bowl is held well under the road and the star, so its lights read)
  if (!outer) outgoingLight = nEmis + max(outgoingLight - nEmis, 0.0) * 0.5;
  if (far > 0.0) {
    outgoingLight = mix(outgoingLight, lensLight(farLight) + nEmis, far);
    // air, or what passes for it: the far side of the bowl hangs in the star's own haze
    float deep = 1.0 - exp(-max(distance(cameraPosition, vWP) - 80.0, 0.0) * 0.00075);
    outgoingLight = mix(outgoingLight, pal(mix(vec3(0.15, 0.022, 0.030), vec3(0.018, 0.050, 0.16), smoothstep(-0.35, 0.35, normalize(vDir).x + normalize(vDir).y * 0.35)), vec3(0.17, 0.022, 0.014), vec3(0.012, 0.055, 0.19)), deep * 0.42);
  }`;

// ------------------------------------------------------------------ building
// Draws fill(G) in a frame of its own (o the place, u up, f forward; x is then to the right and z back) into the batch of
// the world and place it's in. The batches go by x and z, and this course is as tall as it is wide, so y counts too.
function put(L, mask, o, u, f, fill) {
  const G = L.g(mask, o.x + Math.floor(o.y / 220) * 220 * 64, o.z);
  const n0 = G.n;
  fill(G);
  const r = V().crossVectors(f, u).normalize();
  const b = V().crossVectors(r, u);
  const a = G.a;
  for (let q = n0 * 17; q < G.n * 17; q += 17) {
    const x = a[q], y = a[q + 1], z = a[q + 2], i = a[q + 3], j = a[q + 4], k = a[q + 5];
    a[q] = o.x + r.x * x + u.x * y + b.x * z; a[q + 1] = o.y + r.y * x + u.y * y + b.y * z; a[q + 2] = o.z + r.z * x + u.z * y + b.z * z;
    a[q + 3] = r.x * i + u.x * j + b.x * k; a[q + 4] = r.y * i + u.y * j + b.y * k; a[q + 5] = r.z * i + u.z * j + b.z * k;
  }
}
// The same standing on a road at sample i.
function onRoad(L, mask, path, i, fill) {
  const F = path.frames, k = path.wrap(i) * 3;
  put(L, mask, V(F.o[k], F.o[k + 1], F.o[k + 2]), V(F.n[k], F.n[k + 1], F.n[k + 2]), V(F.t[k], F.t[k + 1], F.t[k + 2]), fill);
}
const heading = (u, hint) => { const f = hint.clone().addScaledVector(u, -hint.dot(u)); return f.lengthSq() < 1e-4 ? V(u.y, u.z, u.x).cross(u).normalize() : f.normalize(); };

function build(world) {
  const L = world.layers, main = world.main, F = main.frames;
  const ops = main.globe.holes.map((h) => h.axis);
  const cut = Math.min(RIM_REACH.in, RIM_REACH.out) - 0.004;
  const add = (o, order = 0) => { o.frustumCulled = false; o.renderOrder = order; world.group.add(o); return o; };
  const fromOpening = (p) => Math.min(...ops.map((a) => Math.acos(Math.max(-1, Math.min(1, p.dot(a) / p.length()))))) * R;
  // every road, in the drawn world, for keeping things off it
  const road = [];
  for (const P of world.paths) for (let i = 0; i < P.N; i += 3) road.push([P.frames.o[i * 3], P.frames.o[i * 3 + 1], P.frames.o[i * 3 + 2], P.halfW]);
  // how near the roads come to a thing standing on the shell at p (a unit vector), from r0 to r1 out from the star
  const room = (p, r0, r1) => {
    let best = 1e9;
    for (const [x, y, z, hw] of road) {
      const t = Math.min(r1, Math.max(r0, x * p.x + y * p.y + z * p.z));
      best = Math.min(best, Math.hypot(x - p.x * t, y - p.y * t, z - p.z * t) - hw);
    }
    return best;
  };
  const radius = (i) => Math.hypot(F.o[i * 3], F.o[i * 3 + 1], F.o[i * 3 + 2]);
  const isOut = (i) => radius(i) > R + DECK - 1;
  const onShell = (i) => Math.abs(radius(i) - R) < DECK + 1.5;

  // ---- the shell
  const tris = geodesic(12);
  {
    const pos = [], nor = [], bary = [], rq = [];
    tris.forEach((T, k) => {
      const n = V().crossVectors(T[1].clone().sub(T[0]), T[2].clone().sub(T[0])).normalize();
      const order = n.dot(T[0]) > 0 ? [0, 1, 2] : [0, 2, 1];
      if (order[1] === 2) n.negate();
      for (const e of order) {
        pos.push(T[e].x * R, T[e].y * R, T[e].z * R);
        nor.push(n.x, n.y, n.z);
        bary.push(+(e === 0), +(e === 1), +(e === 2));
        rq.push(rnd(k), rnd(k + 0.31), rnd(k + 0.67));
      }
    });
    const g = new THREE.BufferGeometry();
    for (const [name, a] of [['position', pos], ['normal', nor], ['aB', bary], ['aRq', rq]]) g.setAttribute(name, new THREE.Float32BufferAttribute(a, 3));
    const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.4, metalness: 0.7 });
    patchNext(m, {
      per: L.per(M.ALL), key: 'dysonshell', neutral: true,
      uniforms: { uAx0: { value: ops[0] }, uAx1: { value: ops[1] ?? ops[0] }, uCut: { value: cut } },
      vertPars: 'attribute vec3 aB, aRq; varying vec3 vB; varying vec3 vDir; flat varying vec3 vRq;',
      vert: 'vB = aB; vRq = aRq; vDir = normalize(position);',
      pars: SHELL_PARS, body: SHELL_BODY, light: SHELL_LIGHT, envK: '(outer ? 1.0 : 0.45)',
    });
    const shell = add(new THREE.Mesh(g, m), -1);
    shell.receiveShadow = true;
    ribs(L, tris, (p) => fromOpening(p) < cut * R + 20);
  }
  collars(world, ops, add);
  star(add, L, world);

  // ---- the inside: cities, and raised collectors, everywhere the road isn't
  const N = 1500;
  for (let k = 0; k < N; k++) {
    const y = 1 - (2 * (k + 0.5)) / N, a = k * 2.39996 + rnd(k) * 0.05, q = Math.sqrt(1 - y * y);
    const p = V(Math.cos(a) * q, y, Math.sin(a) * q);
    if (fromOpening(p) < cut * R + 70) continue;
    const town = Math.sin(p.x * 7.3 + 1) + Math.sin(p.y * 8.1 + 2.3) + Math.sin(p.z * 6.7 + 4.1);
    if (town < 0.55 + rnd(k + 0.5) * 0.5) continue;
    const h = 26 + 34 * (town - 0.4) * rnd(k + 0.2) + (rnd(k + 0.8) > 0.9 ? 45 : 0);
    const w = 11 + rnd(k + 0.7) * 9;
    const clear = room(p, R - h - 14, R);
    if (clear < w + 9) continue;
    const red = Math.sin(p.x * 3.1 + p.z * 2.3) + Math.sin(p.y * 4.3 + 1.7) + (rnd(k + 0.4) - 0.5) * 1.2 > 0;
    const u = p.clone().negate();
    put(L, red ? M.R : M.B, p.clone().multiplyScalar(R), u, heading(u, V(rnd(k + 0.1) - 0.5, 0.3, rnd(k + 0.9) - 0.5)), (G) => {
      if (clear < 120) (red ? redTower : blueTower)(G, 0, -2, 0, w, h, w * (0.8 + 0.4 * rnd(k + 0.6)), 0, rnd(k + 0.3));
      else farTower(G, red, w, h, rnd(k + 0.3));
      // the block it stands on
      G.mat([0.11, 0.10, 0.10], 0.7, 0.2, 0, KIND.CONCRETE, rnd(k));
      G.box(0, 0.5, 0, w * 1.7, 4, w * 1.7, 0, 0.4);
    });
  }
  // raised collectors: a few of the shell's own triangles stood up off it on a frame, tilted a little
  tris.forEach((T, k) => {
    if (rnd(k + 0.13) > 0.20) return;
    const mid = T[0].clone().add(T[1]).add(T[2]).normalize();
    if (fromOpening(mid) < cut * R + 60 || room(mid, R - 9, R) < 34) return;
    const [mask, K] = SIDE[rnd(k + 0.77) < 0.5 ? 0 : 1];
    const P = T.map((p, e) => p.clone().lerp(mid, 0.22).multiplyScalar(R - 5 - 4 * rnd(k * 3 + e)));
    plate(L, mask, K, P, mid.clone().negate());
  });

  // ---- the outside: radiators and masts for a skyline, and the clutter of a working hull close by
  let fins = 0;
  for (let i = 0; i < main.N; i += 6) {
    if (!isOut(i) || !onShell(i)) continue;
    for (const s of [-1, 1]) {
      const c = i * 2 + (s > 0 ? 1 : 0);
      const lat = s * (main.halfW + 30 + rnd(c) * rnd(c + 0.5) * 330);
      const p = main.wpoint(i, lat, 0, V()).normalize();
      const far = Math.abs(lat) / 350;
      const w = 12 + rnd(c + 0.2) * 14 + far * 16;
      if (room(p, R, R + 60) < w * 0.5 + 9 || fromOpening(p) < cut * R + 60) continue;
      const f = heading(p, V(F.t[i * 3], F.t[i * 3 + 1], F.t[i * 3 + 2]));
      const o = p.clone().multiplyScalar(R);
      if (rnd(c + 0.9) < 0.74) {
        const [mask, K] = SIDE[fins++ % 2];
        put(L, mask, o, p, f, (G) => radiator(G, K, w, 15 + rnd(c + 0.3) * 26 + far * 60, 3 + Math.floor(rnd(c + 0.4) * 3), rnd(c)));
      } else put(L, M.ALL, o, p, f, (G) => mast(G, 40 + rnd(c + 0.3) * 50 + far * 50, rnd(c)));
    }
  }
  for (let i = 0; i < main.N; i += 3) {
    if (!onShell(i)) continue;
    const out = isOut(i);
    for (let q = 0; q < (out ? 4 : 2); q++) {
      const c = i * 7.13 + q * 3.7;
      const s = rnd(c) < 0.5 ? -1 : 1;
      const lat = s * (main.halfW + 5 + rnd(c + 0.1) ** 1.6 * (out ? 95 : 70));
      const p = main.wpoint(i, lat, 0, V()).normalize();
      const big = 1 + rnd(c + 0.2) * 5;
      if (fromOpening(p) < cut * R + 24 || room(p, out ? R : R - 12, out ? R + 12 : R) < big + 1.5) continue;
      const u = out ? p : p.clone().negate();
      put(L, M.ALL, p.clone().multiplyScalar(R), u, heading(u, V(F.t[i * 3], F.t[i * 3 + 1], F.t[i * 3 + 2])), (G) => clutter(G, big, rnd(c + 0.3), rnd(c + 0.4), rnd(c + 0.5)));
    }
  }

  // ---- over the road: arches whose feet run down into the deck
  let n = 0;
  for (let i = 30; i < main.N; i += 45) {
    if (!onShell(i) && n % 2) { n++; continue; }
    const k = i * 3;
    const c = V(F.o[k], F.o[k + 1], F.o[k + 2]), up = V(F.n[k], F.n[k + 1], F.n[k + 2]);
    const rt = V().crossVectors(V(F.t[k], F.t[k + 1], F.t[k + 2]), up);
    const out = isOut(i);
    // (off the shell there's nothing to stand in, so there it's a whole ring round the road)
    const whole = !onShell(i);
    L.hoop(n++ % 2 ? M.R : M.B, whole ? c.addScaledVector(up, 4) : c, rt, up, main.halfW + (out ? 5 : 8), out ? 2 : 2.6, 48, null, Math.PI * (whole ? 2 : 1.28), whole ? 0 : -Math.PI * 0.14);
  }
  // ---- where a dive leaves the shell, the trusses it hangs on
  for (let i = 0; i < main.N; i += 13) {
    if (onShell(i) || isOut(i) || radius(i) > R - DECK - 8) continue;
    const p = V(F.o[i * 3], F.o[i * 3 + 1], F.o[i * 3 + 2]);
    if (fromOpening(p) < cut * R + 40) continue;
    truss(L, main, i);
  }
  start(L, main);
}

// Raised ribs along every edge of the shell, inside in gold, outside in steel, with a hub where they meet.
function ribs(L, tris, skip) {
  const seen = new Set(), hubs = new Map();
  const key = (p) => `${Math.round(p.x * 500)},${Math.round(p.y * 500)},${Math.round(p.z * 500)}`;
  for (const T of tris) for (let e = 0; e < 3; e++) {
    const a = T[e], b = T[(e + 1) % 3], ka = key(a), kb = key(b), k = ka < kb ? ka + kb : kb + ka;
    if (seen.has(k)) continue;
    seen.add(k);
    const mid = a.clone().add(b).normalize();
    if (skip(mid)) continue;
    hubs.set(ka, a);
    hubs.set(kb, b);
    const len = a.distanceTo(b) * R, drop = R * a.clone().add(b).length() * 0.5;
    const f = b.clone().sub(a).normalize();
    for (const s of [1, -1]) {
      const u = mid.clone().multiplyScalar(s);
      put(L, M.ALL, mid.clone().multiplyScalar(drop), u, f, (G) => {
        // a girder: broad foot, narrow head
        const y = s > 0 ? 1.0 : 1.5, w0 = 1.1, w1 = 0.55, z = len / 2;
        G.mat(s > 0 ? [0.13, 0.13, 0.155] : GOLD.map((x) => x * 0.55), 0.36, 0.9, 0, KIND.PANEL, 0.3);
        for (const t of [-1, 1]) G.quad([t * w0, -0.4, -z], [t * w0, -0.4, z], [t * w1, y, z], [t * w1, y, -z], [t * 0.95, 0.3, 0]);
        G.quad([-w1, y, -z], [w1, y, -z], [w1, y, z], [-w1, y, z], [0, 1, 0]);
      });
    }
  }
  for (const p of hubs.values()) for (const s of [1, -1]) {
    const u = p.clone().multiplyScalar(s);
    put(L, M.ALL, p.clone().multiplyScalar(R), u, heading(u, V(0.3, 1, 0.2)), (G) => {
      const out = Array.from({ length: 6 }, (_, q) => [Math.cos((q * Math.PI) / 3) * 2.7, Math.sin((q * Math.PI) / 3) * 2.7]);
      G.mat(s > 0 ? [0.16, 0.16, 0.19] : GOLD.map((x) => x * 0.7), 0.32, 0.92, 0, KIND.PANEL, 0.6);
      G.prism(0, 0, out, -0.6, s > 0 ? 1.5 : 2.2, { s0: 1.2, s1: 0.75 });
      G.mat(LAMP, 0.4, 0, 2.2);
      G.prism(0, 0, out, s > 0 ? 1.5 : 2.2, s > 0 ? 1.62 : 2.35, { s0: 0.42, s1: 0.4 });
    });
  }
}

// Collector: a slab of dark glass with a lit rim, on three legs. P: its corners, u: up off the shell.
function plate(L, mask, K, P, u) {
  const c = P[0].clone().add(P[1]).add(P[2]).divideScalar(3);
  put(L, mask, c, u, heading(u, P[0].clone().sub(c)), (G) => {
    const r = V().crossVectors(heading(u, P[0].clone().sub(c)), u).normalize(), b = V().crossVectors(r, u);
    const at = (p, y) => { const d = p.clone().sub(c); return [d.dot(r), d.dot(u) + y, d.dot(b)]; };
    const T = P.map((p) => at(p, 0)), B = P.map((p) => at(p, -0.8)), I = P.map((p) => at(p.clone().lerp(c, 0.12), 0.05));
    G.mat(K === LOOK.red ? [0.10, 0.008, 0.006] : [0.006, 0.02, 0.09], 0.07, 0.6, 0, KIND.PANEL, rnd(c.x));
    G.tri(I[0], I[1], I[2], null, [[0, 0], [30, 0], [15, 26]]);
    G.mat(K.trim, 0.3, 0.95);
    for (let e = 0; e < 3; e++) {
      const j = (e + 1) % 3;
      G.quad(T[e], T[j], I[j], I[e]);
      G.quad(B[e], B[j], T[j], T[e]);
      G.beam([B[e][0], B[e][1] - 0.5, B[e][2]], [B[e][0] * 0.7, -12, B[e][2] * 0.7], 0.4);
    }
    G.tri(B[0], B[2], B[1]);
    G.mat(K.light, 0.4, 0, 2.6);
    for (let e = 0; e < 3; e++) G.beam(I[e], I[(e + 1) % 3], 0.14);
  });
}

// A tower on the far side of the bowl: the shape and the windows, none of the fittings.
function farTower(G, red, w, h, seed) {
  const K = red ? LOOK.red : LOOK.blue;
  const out = chamfered(w, w * (0.8 + 0.4 * rnd(seed)), w * 0.18);
  G.mat(K.skin, 0.35, 0.8, 0, red ? KIND.RED_FACADE : KIND.BLUE_FACADE, seed, h);
  if (red) {
    G.prism(0, 0, out, -2, h * 0.66, { s1: 0.94, cap: true, capMat: [K.trim, 0.45, 0.8] });
    G.mat(K.skin, 0.35, 0.8, 0, KIND.RED_FACADE, seed + 0.4, h);
    G.prism(0, 0, out, h * 0.66, h * 0.92, { s0: 0.74, s1: 0.68, v0: h * 0.66 });
    G.mat(K.trim, 0.3, 0.9);
    G.prism(0, 0, out, h * 0.92, h * 1.12, { s0: 0.6, s1: 0.06 });
  } else G.prism(0, 0, out, -2, h, { s1: 0.72, slope: w * 0.4 });
  G.mat(red ? K.light : K.hot, 0.4, 0, 4.5);
  G.prism(0, 0, out, h * 0.63, h * 0.655, { s0: red ? 0.97 : 0.84, s1: red ? 0.97 : 0.84, cap: false });
}

// A bank of radiator fins, edge-on to the road, hot at the root and cooling as they rise.
function radiator(G, K, w, h, n, seed) {
  const gap = 6.4;
  G.mat([0.12, 0.12, 0.14], 0.45, 0.85, 0, KIND.PANEL, seed);
  G.box(0, 1.1, 0, w * 1.12, 2.6, n * gap + 2, 0, 0.3);
  G.mat(K.trim, 0.35, 0.95);
  for (const s of [-1, 1]) G.box(s * w * 0.3, 2.9, 0, 1.0, 1.0, n * gap + 3, 0, 0.3); // the pipes that feed them
  for (let f = 0; f < n; f++) {
    const z = (f - (n - 1) / 2) * gap, hh = h * (1 - 0.13 * Math.abs(f - (n - 1) / 2) - 0.1 * rnd(seed + f));
    // the blade: a tapering slab with its top cut at a slant
    const x = w / 2, t = 0.34, y0 = 3, a = [-x, y0, 0], b = [x, y0, 0], c = [x * 0.9, y0 + hh, 0], d = [-x * 0.9, y0 + hh * 0.8, 0];
    const at = (p, q) => [p[0], p[1], z + q];
    G.mat(K.skin.map((v) => v * 2.4), 0.3, 0.85, 0, KIND.PANEL, seed + f * 0.3);
    for (const s of [-1, 1]) G.quad(at(a, s * t), at(b, s * t), at(c, s * t * 0.5), at(d, s * t * 0.5), [0, 0, s]);
    G.mat(K.trim, 0.28, 0.95);
    for (const [p, q] of [[a, d], [d, c], [c, b]]) G.beam(at(p, 0), at(q, 0), 0.32, 0.45);
    // heat pipes up both faces, dimmer the higher they go
    const cols = Math.max(3, Math.round(w / 4.5));
    for (let q = 1; q < cols; q++) {
      const u = q / cols, X = -x + 2 * x * u, top = y0 + hh * (0.8 + 0.2 * u);
      let y = y0;
      for (const [e, k] of [[0.3, 3.0], [0.6, 1.7], [0.88, 0.6]]) {
        const y2 = y0 + (top - y0) * e;
        G.mat(k > 2 ? K.hot : K.light, 0.4, 0, k);
        G.box(X * (1 - 0.1 * e), (y + y2) / 2, z, 0.26, y2 - y, t * 2 + 0.16, 0, 0);
        y = y2;
      }
    }
    G.mat(K.light, 0.4, 0, 3.2);
    G.beam(at([d[0], d[1] + 0.4, 0], 0), at([c[0], c[1] + 0.4, 0], 0), 0.1);
  }
}

// A mast: a lattice, dishes, a lamp.
function mast(G, h, seed) {
  G.mat([0.14, 0.14, 0.16], 0.45, 0.8, 0, KIND.PANEL, seed);
  G.box(0, 1.5, 0, 7, 3.4, 7, 0, 0.5);
  G.mat(GOLD.map((x) => x * 0.6), 0.34, 0.95);
  const leg = (s, t, y) => [s * 2.4 * (1 - (0.8 * y) / h), 3 + y, t * 2.4 * (1 - (0.8 * y) / h)];
  const n = Math.round(h / 8);
  for (const s of [-1, 1]) for (const t of [-1, 1]) G.beam(leg(s, t, 0), leg(s, t, h), 0.17);
  for (let k = 0; k < n; k++) {
    const a = (h * k) / n, b = (h * (k + 1)) / n, z = k % 2 ? 1 : -1;
    for (const t of [-1, 1]) {
      G.beam(leg(-z, t, a), leg(z, t, b), 0.08);
      G.beam(leg(t, -z, a), leg(t, z, b), 0.08);
    }
  }
  for (const [y, r, a] of [[0.52, 5, seed * 6], [0.76, 3.4, seed * 6 + 2.4]]) {
    const c = [Math.cos(a) * 3, 3 + h * y, Math.sin(a) * 3], q = [Math.cos(a), 0.35, Math.sin(a)];
    // a dish, opening outward
    const l = Math.hypot(...q), d = q.map((v) => v / l), e1 = [-Math.sin(a), 0, Math.cos(a)], e2 = [d[1] * e1[2] - d[2] * e1[1], d[2] * e1[0] - d[0] * e1[2], d[0] * e1[1] - d[1] * e1[0]];
    const at = (t, k) => { const f = (t / 14) * Math.PI * 2, R1 = r * k, z = r * 0.34 * k * k; return c.map((v, i) => v + e1[i] * Math.cos(f) * R1 + e2[i] * Math.sin(f) * R1 + d[i] * z); };
    G.mat([0.34, 0.33, 0.36], 0.32, 0.7, 0, KIND.PANEL, seed);
    for (let t = 0; t < 14; t++) for (const [k0, k1] of [[0, 0.5], [0.5, 1]]) G.quad(at(t, k0), at(t + 1, k0), at(t + 1, k1), at(t, k1));
    G.mat(LAMP, 0.4, 0, 3);
    G.box(c[0] + d[0] * r * 0.6, c[1] + d[1] * r * 0.6, c[2] + d[2] * r * 0.6, 0.5, 0.5, 0.5);
  }
  G.mat(LAMP, 0.4, 0, 6);
  G.box(0, 3.6 + h, 0, 0.9, 1.2, 0.9, 0, 0.2);
}

// What a hull collects: housings, ducts, tanks, vents.
function clutter(G, s, a, b, c) {
  const hue = a < 0.5 ? LOOK.red.light : LOOK.blue.light;
  const steel = [0.13 + 0.08 * b, 0.13 + 0.07 * b, 0.15 + 0.08 * b];
  G.mat(steel, 0.4, 0.8, 0, KIND.PANEL, a);
  if (c < 0.38) {
    const h = 0.7 + s * 0.5 * b;
    G.box(0, h / 2, 0, s, h, s * (0.8 + b * 1.6), 0, 0.14);
    G.mat(steel.map((x) => x * 0.6), 0.35, 0.9);
    G.box(s * 0.1, h + 0.2, s * 0.2, s * 0.5, 0.5, s * 0.6, 0, 0);
    G.mat(hue, 0.4, 0, 2.6);
    for (const q of [-1, 1]) G.box(q * (s / 2 + 0.02), h * 0.6, 0, 0.05, 0.14, s * 0.6, 0, 0);
  } else if (c < 0.62) {
    // a duct running with the road
    const l = 6 + s * 3;
    for (const q of [-0.5, 0.5]) G.beam([q * 1.3, 0.7, -l], [q * 1.3, 0.7, l], 0.42);
    G.mat(GOLD.map((x) => x * 0.6), 0.32, 0.95);
    for (let k = -1; k <= 1; k++) G.box(0, 0.7, k * l * 0.7, 2.9, 1.3, 0.5, 0, 0);
  } else if (c < 0.82) {
    const r = 0.8 + s * 0.32, out = Array.from({ length: 12 }, (_, k) => [Math.cos((k * Math.PI) / 6) * r, Math.sin((k * Math.PI) / 6) * r]);
    G.prism(0, 0, out, -0.3, 1 + s * 0.5, { smooth: true, cap: false });
    G.prism(0, 0, out, 1 + s * 0.5, 1.5 + s * 0.62, { s1: 0.45, smooth: true });
    G.mat(LAMP, 0.4, 0, 2.4);
    G.prism(0, 0, out, 0.7 + s * 0.3, 0.85 + s * 0.3, { s0: 1.03, s1: 1.03, smooth: true, cap: false });
  } else {
    // a vent, with the star's light in it
    G.box(0, 0.4, 0, s * 1.2, 1, s * 1.2, 0, 0.2);
    G.mat(LAMP, 0.4, 0, 1.7);
    G.quad([-s * 0.5, 0.93, -s * 0.5], [s * 0.5, 0.93, -s * 0.5], [s * 0.5, 0.93, s * 0.5], [-s * 0.5, 0.93, s * 0.5], [0, 1, 0]);
    G.mat(steel.map((x) => x * 0.4), 0.4, 0.9);
    const n = Math.round(s * 1.6) + 1;
    for (let k = 0; k <= n; k++) G.box(0, 1, -s * 0.5 + (s * k) / n, s, 0.28, 0.16, 0, 0);
  }
}

// The two openings: a flared throat in ribbed plate, ringed with light, the star's own light standing out of it.
function collars(world, ops, add) {
  const L = world.layers;
  const prof = collarProfile(), K = prof.length, SEG = 60, KS = 36;
  const run = [0];
  for (let k = 1; k < K; k++) run.push(run[k - 1] + Math.hypot(prof[k][0] - prof[k - 1][0], prof[k][1] - prof[k - 1][1]));
  const throat = Math.min(...prof.map((p) => p[0]));
  ops.forEach((a, n) => {
    const e1 = heading(a, V(1, 0, 0)), e2 = V().crossVectors(a, e1);
    // a point on the skin: k along the profile, f round it, `up` off it on the road's side
    const at = (k, f, up = 0) => {
      const p = prof[k], q0 = prof[Math.max(0, k - 2)], q1 = prof[Math.min(K - 1, k + 2)];
      const l = Math.hypot(q1[0] - q0[0], q1[1] - q0[1]) || 1;
      let nx = -(q1[1] - q0[1]) / l, ny = (q1[0] - q0[0]) / l;
      if (sign < 0) { nx = -nx; ny = -ny; }
      const x = p[0] + nx * up, y = p[1] + ny * up;
      return arr(V().addScaledVector(a, y).addScaledVector(e1, x * Math.cos(f)).addScaledVector(e2, x * Math.sin(f)));
    };
    // (the road's side is away from the star where the profile starts, on the outside)
    let sign = 1;
    { const p = at(0, 0, 1); if (Math.hypot(...p) < Math.hypot(...prof[0])) sign = -1; }
    const G = (mask, f) => { const p = at(K >> 1, f); return L.g(mask, p[0] + Math.floor(p[1] / 220) * 220 * 64, p[2]); };
    for (let q = 0; q < KS; q++) for (let s = 0; s < SEG; s++) {
      const k0 = Math.round((q / KS) * (K - 1)), k1 = Math.round(((q + 1) / KS) * (K - 1)), f0 = (s / SEG) * 6.28319, f1 = ((s + 1) / SEG) * 6.28319;
      const w = prof[k0][0] * f0, w1 = prof[k0][0] * f1;
      const g = G(M.ALL, f0);
      const hot = Math.exp(-(((q + 0.5) / KS - 0.5) ** 2) / 0.02);
      g.mat([0.12 + 0.35 * hot, 0.12 + 0.16 * hot, 0.15 - 0.05 * hot], 0.36, 0.88, 0, KIND.PANEL, (s >> 2) * 0.07);
      g.quad(at(k0, f0), at(k0, f1), at(k1, f1), at(k1, f0), null, [[w, run[k0]], [w1, run[k0]], [w1, run[k1]], [w, run[k1]]]);
    }
    // ribs over the lip, turn about the two worlds', with a gold spine between
    for (let s = 0; s < 30; s++) {
      const f = ((s + 0.5) / 30) * 6.28319, [mask, W] = SIDE[(s + n) % 2];
      const g = G(M.ALL, f), g2 = G(mask, f);
      for (let q = 0; q < 24; q++) {
        const k0 = Math.round((q / 24) * (K - 1)), k1 = Math.round(((q + 1) / 24) * (K - 1));
        g.mat([0.10, 0.10, 0.12], 0.34, 0.92);
        g.beam(at(k0, f, 0.3), at(k1, f, 0.3), 0.75, 0.75);
        g2.mat(W.light, 0.4, 0, 2.6);
        g2.beam(at(k0, f, 1.08), at(k1, f, 1.08), 0.12, 0.08);
      }
    }
    // rings of light, closest together in the throat
    for (const [t, light, mask] of [[0.08, 2.4, M.R], [0.2, 2.4, M.B], [0.32, 2.4, M.ALL], [0.43, 3, M.ALL], [0.5, 4.5, M.ALL], [0.57, 3, M.ALL], [0.68, 2.4, M.ALL], [0.8, 2.4, M.R], [0.92, 2.4, M.B]]) {
      const k = Math.round(t * (K - 1)), col = mask === M.R ? LOOK.red.light : mask === M.B ? LOOK.blue.light : LAMP;
      for (let s = 0; s < SEG; s++) {
        const f0 = (s / SEG) * 6.28319, f1 = ((s + 1) / SEG) * 6.28319, g = G(mask, f0);
        g.mat(GOLD.map((x) => x * 0.5), 0.3, 0.95);
        g.beam(at(k, f0, 0.35), at(k, f1, 0.35), 0.8, 0.6);
        g.mat(col, 0.4, 0, light);
        g.beam(at(k, f0, 1.0), at(k, f1, 1.0), 0.28, 0.12);
      }
    }
    const LEN = 1700;
    for (const [r, q] of [[0.92, 1], [0.6, 2]]) {
      const cone = new THREE.CylinderGeometry((throat * (R + LEN) * r) / R, throat * r, LEN, 48, 1, true);
      cone.translate(0, LEN / 2 + R - 30, 0);
      const m = add(new THREE.Mesh(cone, new THREE.ShaderMaterial({ uniforms: { ...NEXT }, vertexShader: SHAFT_VERT, fragmentShader: SHAFT_FRAG, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })), 4);
      m.quaternion.setFromUnitVectors(V(0, 1, 0), a);
      m.rotateY(q);
    }
    // gates standing up the shaft: from the dark side they mark where the road goes in
    for (const [h, m] of [[70, M.ALL], [150, n ? M.R : M.B], [250, M.ALL], [380, n ? M.B : M.R], [540, M.ALL]]) {
      const r = (throat * (R + h)) / R + 10 + h * 0.03, c = a.clone().multiplyScalar(R + h);
      const W = m === M.R ? LOOK.red : m === M.B ? LOOK.blue : null;
      L.arc(L.g(m, c.x + Math.floor(c.y / 220) * 220 * 64, c.z), c, e1, e2, r, 1.7, 2.6, 72, 6.28319, 0, [W ? W.skin.map((x) => x * 2.4) : [0.15, 0.14, 0.16], 0.3, 0.85, 0, KIND.PANEL, 0.4], [W ? W.light : LAMP, 0.4, 0, 3]);
    }
  });
}

// The star, its corona, loops of fire, and everything in orbit round it.
function star(add, L, world) {
  const u = { ...NEXT };
  const ball = add(new THREE.Mesh(new THREE.SphereGeometry(STAR, 96, 64), new THREE.ShaderMaterial({ uniforms: u, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG })));
  add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ uniforms: { ...NEXT, uSize: { value: STAR * 2.9 } }, vertexShader: CORONA_VERT, fragmentShader: CORONA_FRAG, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })), 3);
  {
    const pos = [], nor = [], aS = [], idx = [];
    for (let k = 0; k < 18; k++) {
      const d = V(rnd(k) - 0.5, rnd(k + 0.2) - 0.5, rnd(k + 0.4) - 0.5).normalize();
      const t = V(rnd(k + 0.6) - 0.5, rnd(k + 0.7) - 0.5, rnd(k + 0.8) - 0.5).cross(d).normalize(), w = V().crossVectors(d, t);
      const r = 24 + rnd(k + 0.1) * 58, lift = 0.6 + rnd(k + 0.3) * 0.9;
      for (const [s, fat] of [[1, 1], [0.8, 0.7]]) {
        const b0 = pos.length / 3, A = 40, B = 8;
        for (let q = 0; q <= A; q++) {
          const a = (q / A) * Math.PI, c = Math.cos(a), h = Math.sin(a);
          const o = d.clone().multiplyScalar(STAR * 0.985 + h * r * s * lift).addScaledVector(t, c * r * s).addScaledVector(w, Math.sin(a * 2 + k) * r * 0.14);
          const nn = d.clone().multiplyScalar(h).addScaledVector(t, c).normalize();
          const rad = (2.2 + 4.2 * (1 - h) + 2.5 * h) * fat * (0.6 + r / 90);
          for (let e = 0; e <= B; e++) {
            const f = (e / B) * Math.PI * 2, m = nn.clone().multiplyScalar(Math.cos(f)).addScaledVector(w, Math.sin(f));
            pos.push(o.x + m.x * rad, o.y + m.y * rad, o.z + m.z * rad);
            nor.push(m.x, m.y, m.z);
            aS.push(Math.sin(f), q / A, k % 2, rnd(k + s));
            if (q < A && e < B) { const i = b0 + q * (B + 1) + e; idx.push(i, i + 1, i + B + 1, i + 1, i + B + 2, i + B + 1); }
          }
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('aS', new THREE.Float32BufferAttribute(aS, 4));
    g.setIndex(idx);
    ball.add(add(new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: LOOP_VERT, fragmentShader: LOOP_FRAG, side: THREE.DoubleSide, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })), 3));
  }
  // mirrors in orbit, face-on to the star: what you see from the road is their backs, lit at the edges
  const turning = [];
  for (let k = 0; k < 4; k++) {
    const ring = new THREE.Group(), orbit = new THREE.Group();
    orbit.quaternion.setFromUnitVectors(V(0, 1, 0), V(rnd(k + 0.15) - 0.5, rnd(k + 0.45) - 0.5, rnd(k + 0.75) - 0.5).normalize());
    const rr = STAR * (1.3 + 0.17 * k), count = 34 + k * 8;
    SIDE.forEach(([mask, W], m) => {
      const o = L.piece(mask, (G) => {
        for (let q = m; q < count; q += 2) {
          const c = k * 100 + q, a = (q / count) * Math.PI * 2 + (rnd(c) - 0.5) * 0.05;
          const d = V(Math.cos(a), (rnd(c + 0.3) - 0.5) * 0.06, Math.sin(a)).normalize();
          const n0 = G.n, s = 7 + rnd(c + 0.6) * 7;
          mirror(G, W, s);
          stand(G, n0, d.clone().multiplyScalar(rr + (rnd(c + 0.9) - 0.5) * 14), d, V(-Math.sin(a), 0, Math.cos(a)));
        }
      });
      o.castShadow = false;
      ring.add(o);
    });
    orbit.add(ring);
    world.group.add(orbit);
    turning.push([ring, (k % 2 ? -1 : 1) * (0.05 - 0.008 * k)]);
  }
  // and two great rings, one each world's
  SIDE.forEach(([mask, W], m) => {
    const o = L.piece(mask, (G) => {
      const r = STAR * (1.62 + 0.13 * m);
      L.arc(G, V(), V(1, 0, 0), V(0, 0, 1), r, 3.4, 8, 160, Math.PI * 2, 0, [W.skin.map((x) => x * 2.2), 0.3, 0.85, 0, KIND.PANEL, 0.2 + m * 0.4], [W.hot, 0.4, 0, 2.6]);
      for (let q = 0; q < 24; q++) {
        const a = (q / 24) * Math.PI * 2, n0 = G.n;
        G.mat(W.trim, 0.3, 0.95, 0, KIND.PANEL, q * 0.1);
        G.box(0, 5.5, 0, 9, 7, 13, 0, 1);
        G.mat(W.light, 0.4, 0, 3);
        G.box(0, 9.1, 0, 5, 0.3, 9, 0, 0.05);
        for (const s of [-1, 1]) G.box(0, 5, s * 6.6, 6, 0.6, 0.3, 0, 0.05);
        stand(G, n0, V(Math.cos(a) * r, 0, Math.sin(a) * r), V(Math.cos(a), 0, Math.sin(a)), V(0, 1, 0));
      }
    });
    o.castShadow = false;
    const tilt = new THREE.Group();
    tilt.quaternion.setFromUnitVectors(V(0, 1, 0), (m ? V(0.75, 0.5, -0.35) : V(-0.4, 0.55, 0.8)).normalize());
    tilt.add(o);
    world.group.add(tilt);
    turning.push([o, m ? -0.02 : 0.025]);
  });
  world.animated.push((t) => {
    ball.rotation.y = t * 0.012;
    for (const [o, w] of turning) o.rotation.y = t * w;
  });
}
function mirror(G, W, s) {
  // (y is out from the star, so the back)
  const out = Array.from({ length: 6 }, (_, k) => [Math.cos((k * Math.PI) / 3) * s, Math.sin((k * Math.PI) / 3) * s * 1.2]);
  G.mat(W.skin.map((x) => x * 2.6), 0.25, 0.9, 0, KIND.PANEL, s % 1);
  G.prism(0, 0, out, -0.5, 0.3, {});
  G.mat(W.trim, 0.25, 1);
  G.prism(0, 0, out, -0.8, -0.5, { s0: 1.04, s1: 1.04 });
  G.box(0, 1, 0, s * 0.5, 1.6, s * 0.7, 0, 0.3);
  G.box(0, 0.6, 0, s * 1.9, 0.7, 0.5, 0, 0.1);
  G.mat(W.light, 0.4, 0, 2.6);
  for (let k = 0; k < 6; k++) { const a = out[k], b = out[(k + 1) % 6]; G.beam([a[0], 0.35, a[1]], [b[0], 0.35, b[1]], 0.16); }
}
// What was just drawn (from vertex n0 on), stood at o with its up along u.
function stand(G, n0, o, u, f0) {
  const f = heading(u, f0), r = V().crossVectors(f, u).normalize(), b = V().crossVectors(r, u), a = G.a;
  for (let q = n0 * 17; q < G.n * 17; q += 17) for (const e of [0, 3]) {
    const x = a[q + e], y = a[q + e + 1], z = a[q + e + 2], w = e ? 0 : 1;
    a[q + e] = o.x * w + r.x * x + u.x * y + b.x * z; a[q + e + 1] = o.y * w + r.y * x + u.y * y + b.y * z; a[q + e + 2] = o.z * w + r.z * x + u.z * y + b.z * z;
  }
}

// A pair of legs from the road's edges down to the shell, braced.
function truss(L, path, i) {
  const P = (s) => path.wpoint(i, s * (path.halfW + 0.3), -0.9, V());
  const a = P(-1), b = P(1), mid = a.clone().add(b).multiplyScalar(0.5);
  const G = L.g(M.ALL, mid.x + Math.floor(mid.y / 220) * 220 * 64, mid.z);
  const foot = (p) => p.clone().setLength(R - 1).lerp(mid.clone().setLength(R - 1), -0.35);
  const fa = foot(a), fb = foot(b), h = a.distanceTo(fa);
  G.mat([0.17, 0.165, 0.19], 0.36, 0.9);
  G.beam(arr(a), arr(fa), 0.55, 0.8);
  G.beam(arr(b), arr(fb), 0.55, 0.8);
  G.beam(arr(a), arr(b), 0.5, 0.8);
  const n = Math.min(7, Math.max(1, Math.round(h / 26)));
  for (let k = 0; k < n; k++) {
    const at = (p, q, t) => arr(p.clone().lerp(q, t));
    G.mat(GOLD.map((x) => x * 0.5), 0.34, 0.95);
    G.beam(at(a, fa, k / n), at(b, fb, (k + 1) / n), 0.22);
    G.beam(at(b, fb, k / n), at(a, fa, (k + 1) / n), 0.22);
    if (k) G.beam(at(a, fa, k / n), at(b, fb, k / n), 0.3);
    G.mat(LAMP, 0.4, 0, 3);
    for (const [p, q] of [[a, fa], [b, fb]]) { const c = at(p, q, (k + 0.5) / n); G.box(c[0], c[1], c[2], 1.5, 1.5, 1.5, 0, 0.2); }
  }
}

// The start line: two braced pylons and a deep box beam with the lights in it.
function start(L, m) {
  const hw = m.halfW;
  onRoad(L, M.ALL, m, 0, (G) => {
    for (const s of [-1, 1]) {
      const K = s < 0 ? LOOK.red : LOOK.blue;
      G.mat([0.15, 0.15, 0.175], 0.34, 0.88, 0, KIND.PANEL, 0.4);
      G.box(s * (hw + 1.9), 5.4, 0, 1.5, 11.6, 2.2, 0, 0.25);
      G.box(s * (hw + 2.4), 0.2, 0, 3.6, 2.6, 4.4, 0, 0.4);
      G.beam([s * (hw + 5.6), -3.5, 0], [s * (hw + 1.9), 8.4, 0], 0.5, 0.7);
      G.mat(K.light, 0.4, 0, 3.4);
      for (const z of [-1, 1]) G.box(s * (hw + 1.9), 5.2, z * 1.12, 0.3, 9, 0.06, 0, 0.01);
      G.box(s * (hw + 1.13), 5.2, 0, 0.06, 9, 0.5, 0, 0.01);
    }
    G.mat([0.12, 0.12, 0.14], 0.34, 0.88, 0, KIND.PANEL, 0.7);
    G.box(0, 11.2, 0, hw * 2 + 6.4, 2.4, 2.4, 0, 0.3);
    G.mat(GOLD.map((x) => x * 0.6), 0.3, 0.95);
    for (const y of [9.95, 12.45]) G.box(0, y, 0, hw * 2 + 6.8, 0.24, 2.7, 0, 0.05);
    G.mat(LAMP, 0.4, 0, 3);
    for (const z of [-1, 1]) for (let k = -5; k <= 5; k++) G.box(k * hw * 0.17, 11.2, z * 1.24, hw * 0.12, 0.7, 0.1, 0, 0.03);
  });
}

// An overhead board's frame, on the road's own up (next/props.js nextGantry does it for a flat course).
function gantry(world, path, i, _side, { W, H, lift, mask, color }) {
  const L = world.layers, hw = path.halfW, top = lift + H + 0.5;
  onRoad(L, M.ALL, path, i, (G) => {
    G.mat([0.12, 0.12, 0.14], 0.36, 0.85, 0, KIND.PANEL, 0.4);
    for (const s of [-1, 1]) {
      G.box(s * (hw + 1.5), 0.5, 0, 1.4, 2.4, 1.6, 0, 0.2);
      G.beam([s * (hw + 1.5), -0.4, 0], [s * (hw + 1.5), top + 0.4, 0], 0.32, 0.46);
      G.beam([s * (hw + 3.6), -3.5, 0], [s * (hw + 1.5), lift, 0], 0.22);
    }
    G.mat(GOLD.map((x) => x * 0.5), 0.34, 0.95);
    for (const u of [0, 0.95]) for (const z of [-0.45, 0.45]) G.beam([-hw - 1.5, top + u, z], [hw + 1.5, top + u, z], 0.1);
    const n = 14, w = hw * 2 + 3;
    for (let k = 0; k < n; k++) for (const z of [-0.45, 0.45]) G.beam([-w / 2 + (w * k) / n, top + (k % 2 ? 0.95 : 0), z], [-w / 2 + (w * (k + 1)) / n, top + (k % 2 ? 0 : 0.95), z], 0.05);
  });
  const c = new THREE.Color(color);
  onRoad(L, mask, path, i, (G) => {
    G.mat([0.05, 0.05, 0.06], 0.4, 0.8, 0, KIND.PANEL, 0.7);
    G.box(0, lift + H / 2, 0, W + 0.5, H + 0.5, 0.4, 0, 0.08);
    G.mat([c.r, c.g, c.b], 0.4, 0, 1.7);
    for (const s of [-1, 1]) G.box(0, lift + H / 2 + s * (H / 2 + 0.3), 0, W + 0.3, 0.08, 0.46, 0, 0.01);
  });
}

// ------------------------------------------------------------------ the road: solar film
// Thin glass over dark cells. Its colour goes with the angle you see it at and how the star strikes it, always inside the
// colours of the worlds that are showing.
const ROAD_PARS = `
  uniform vec3 uStar; uniform float uInside;
  vec3 film(vec3 a, vec3 b, vec3 c, float ph){ vec3 w = 0.5 + 0.5 * cos(6.2832 * (ph + vec3(0.0, 0.3333, 0.6667))); w *= w; return (a * w.x + b * w.y + c * w.z) / (w.x + w.y + w.z); }`;
const filmed = (a, b, c, k) => `
  vec3 ey = normalize(cameraPosition - vWP), fn = normalize(vWN); fn *= sign(dot(fn, ey));
  float fc = dot(fn, ey), str = uInside * smoothstep(-0.1, 0.4, dot(fn, normalize(uStar - vWP)));
  float mir = pow(max(dot(reflect(-normalize(uStar - vWP), fn), ey), 0.0), 6.0) * str;
  float thick = sin(s * 0.043 + sin(x * 0.21) * 0.8) + 0.6 * sin(s * 0.101 - x * 0.13 + uTime * 0.12) + n2.r * 1.4;
  vec3 fl = film(${a}, ${b}, ${c}, fc * 1.9 + thick * 0.30 + mir * 0.5);
  float fr = pow(1.0 - fc, 1.6);
  float keep = 1.0 - smoothstep(hw - 1.75, hw - 1.65, ax);
  nEmis += fl * keep * ${k} * (0.10 + 0.55 * fr) * (0.35 + 0.65 * str);
  nEmis += fl * keep * mir * 0.22;`;
const ROAD = {
  all: `
  // the cells under the film: long hexes, wired across
  vec2 hp = vec2(x / 2.6, s / 4.5); hp.x += 0.5 * mod(floor(hp.y), 2.0);
  vec2 hf = abs(fract(hp) - 0.5);
  float px = max(fwidth(hp.x), fwidth(hp.y));
  float wire = smoothstep(0.485 - px, 0.495, max(hf.x, hf.y)) * (1.0 - smoothstep(0.25, 0.7, px));
  float cellk = 0.6 + 0.8 * h11(floor(hp.x) * 3.1 + floor(hp.y) * 7.7);
  float mid_ = 1.0 - smoothstep(hw - 1.75, hw - 1.65, ax);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.020, 0.018, 0.034) * cellk + vec3(0.13, 0.08, 0.035) * wire, mid_ * (1.0 - paint * wear) * 0.85);
  nMetal = mix(nMetal, 0.35, mid_); nRough = mix(nRough, 0.10 + 0.10 * n1.r + 0.25 * wire, mid_ * (1.0 - paint * wear));
  wetness = mix(wetness, 0.8, mid_);
  ${filmed('vec3(1.0, 0.06, 0.10)', 'vec3(1.0, 0.50, 0.12)', 'vec3(0.05, 0.26, 1.0)', '0.36')}`,
  red: filmed('vec3(1.0, 0.05, 0.04)', 'vec3(1.0, 0.36, 0.06)', 'vec3(1.0, 0.07, 0.22)', '0.26'),
  blue: filmed('vec3(0.02, 0.22, 1.0)', 'vec3(0.10, 0.70, 1.0)', 'vec3(0.10, 0.10, 1.0)', '0.26'),
};

// ------------------------------------------------------------------ sky and light
const KEY = { [BOTH]: [1.0, 0.72, 0.46], [RED]: [1.0, 0.46, 0.22], [BLUE]: [0.50, 0.78, 1.0] };
const BOUNCE = { [BOTH]: [0.34, 0.14, 0.22], [RED]: [0.42, 0.07, 0.04], [BLUE]: [0.04, 0.16, 0.46] };

function env(E, world) {
  const main = world.main;
  E.haze = NEXT.uHaze.value = 0.00002; // (there's no air out here; the shell has its own haze)
  E.group.remove(E.floor, E.sky);
  E.sky.geometry.dispose();
  E.sky.material.dispose();
  // the two far suns either side of the start straight, as directions in the drawn world
  const yaw = Math.atan2(main.thx[0], main.thz[0]);
  const far = (a, el) => drawnDir(main, 0, V(Math.sin(yaw + a) * Math.cos(el), Math.sin(el), Math.cos(yaw + a) * Math.cos(el)));
  E.far = { red: far(0.40, 0.20), blue: far(-0.44, 0.27) };
  E.cube = new THREE.WebGLCubeRenderTarget(768, { type: THREE.HalfFloatType, generateMipmaps: false });
  E.sky = new THREE.Mesh(new THREE.SphereGeometry(2500, 32, 16), new THREE.ShaderMaterial({ uniforms: { ...NEXT, uNeb: { value: E.cube.texture }, uA: { value: E.far.red }, uB: { value: E.far.blue } }, vertexShader: VERT_DIR, fragmentShader: SPACE, side: THREE.BackSide, depthWrite: false }));
  E.sky.renderOrder = -10;
  E.sky.frustumCulled = false;
  E.group.add(E.sky);
  E.bake = (app) => { E.envs ||= bake(app, E.cube); };
  const dispose = E.dispose;
  E.dispose = function () { E.cube.dispose(); dispose.call(E); };
  E.key.shadow.camera.far = 420;
}

// The clouds' cube, and the reflections: one for each lens, outside (1, 2, 4) and in (11, 12, 14).
function bake(app, cube) {
  const scene = new THREE.Scene();
  const ball = new THREE.SphereGeometry(100, 48, 24);
  const shot = (frag, uniforms = {}) => new THREE.ShaderMaterial({ uniforms: { ...NEXT, ...uniforms }, vertexShader: VERT_DIR, fragmentShader: frag, side: THREE.BackSide, depthWrite: false });
  const dome = new THREE.Mesh(ball, shot(NEBULA));
  scene.add(dome);
  new THREE.CubeCamera(1, 500, cube).update(app.renderer, scene);
  dome.material.dispose();
  const uIn = { value: 0 };
  dome.material = shot(REFLECTED, { uIn });
  const keep = [NEXT.uSunW.value, NEXT.uMoonW.value], envs = {};
  for (const mode of [BOTH, RED, BLUE]) for (const inside of [0, 1]) {
    NEXT.uSunW.value = mode === BLUE ? 0 : 1;
    NEXT.uMoonW.value = mode === RED ? 0 : 1;
    uIn.value = inside;
    envs[mode + inside * 10] = app.pmrem.fromScene(scene, 0.01, 0.1, 500);
  }
  [NEXT.uSunW.value, NEXT.uMoonW.value] = keep;
  ball.dispose();
  dome.material.dispose();
  return envs;
}

const _s = V(), _a = V(), _c = [0, 0, 0];
function envUpdate(E, dt, t, camera) {
  const G = E.world.group;
  E.sky.quaternion.copy(G.quaternion);
  const S = NEXT.uStar.value.setFromMatrixPosition(G.matrixWorld);
  _s.copy(S).sub(camera.position);
  const d = _s.length();
  const k = THREE.MathUtils.smoothstep(R + 6 - d, 0, 40);
  NEXT.uInside.value = k;
  // the far suns, turned with the world: the kit's lights stand on their bearings next frame, and the haze takes their side
  E.sunDir.copy(E.far.red).applyQuaternion(G.quaternion);
  E.moonDir.copy(E.far.blue).applyQuaternion(G.quaternion);
  NEXT.uSunDir.value.copy(E.sunDir);
  NEXT.uMoonDir.value.copy(E.moonDir);
  const f = dt ? 1 - Math.exp(-9 * dt) : 1;
  E.starCol ||= [...KEY[E.mode]];
  E.bounce ||= [...BOUNCE[E.mode]];
  for (let q = 0; q < 3; q++) {
    E.starCol[q] += (KEY[E.mode][q] - E.starCol[q]) * f;
    E.bounce[q] += (BOUNCE[E.mode][q] - E.bounce[q]) * f;
  }
  // inside, the key light is the star itself, wherever it is over the road now (never quite level, or the shadows run away)
  const T = E.key.target.position;
  if (k > 0) {
    _s.divideScalar(d);
    _a.copy(E.key.position).sub(T).normalize().lerp(_s, k);
    _a.y = Math.max(_a.y, 0.3);
    E.key.position.copy(T).addScaledVector(_a.normalize(), 260);
    E.key.updateMatrixWorld();
  }
  const C = E.lightNow;
  for (let q = 0; q < 3; q++) _c[q] = C.key[q] + (E.starCol[q] - C.key[q]) * k;
  E.key.color.setRGB(..._c);
  E.key.intensity = C.ki * (0.85 + 0.25 * k);
  E.fill.intensity = C.fi * (1 - 0.45 * k);
  E.hemi.intensity = C.hi * (0.8 + 0.4 * k);
  E.hemi.groundColor.setRGB(...E.bounce).multiplyScalar(k);
  if (E.envs && E.group.parent?.isScene) {
    const inside = k > 0.5;
    E.group.parent.environment = E.envs[E.mode + (inside ? 10 : 0)].texture;
    // (dipped as you go through an opening, where one picture gives way to the other)
    E.group.parent.environmentIntensity = 0.25 + 0.75 * Math.abs(k * 2 - 1);
  }
}

export default { skyline: false, air: false, bloom: 0.5, lamps: false, columns: false, road: ROAD, roadPars: ROAD_PARS, build, env, envUpdate, gantry };
