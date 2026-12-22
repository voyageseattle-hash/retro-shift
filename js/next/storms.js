// NEXT GEN storms: what a strike of game/storms.js looks like. The timing, the size of the danger and the dice are all
// its; this draws them as solid things: a warning burnt into the road (rings closing on the true edge of the danger, a disc
// filling with fire or charge, chevrons turning in, and a low curtain of light round the rim so it reads from the
// driver's seat), a molten rock with a tail of flame, a bolt with a white core, and the scar either one leaves.
// dressStrike puts the CLASSIC lines away (the rock's stay, unseen: they are what it breaks into) and keeps its own
// pieces in s.next; drawStrike moves them; freeStrike lets them go.

import * as THREE from '../../vendor/three.js';
import { NEXT, patchNext } from './shade.js';
import { BOTH } from '../world/shift.js';
import { ACCESS } from '../core/access.js';

const SPAN = 4.4; // the mark's sheet reaches this many danger radii, room for the shockwave
const HUE = { meteor: ['1.0, 0.15, 0.025', '1.0, 0.55, 0.14'], lightning: ['0.05, 0.36, 1.0', '0.55, 0.88, 1.0'] };
const _z = new THREE.Vector3(0, 0, 1), _y = new THREE.Vector3(0, 1, 0), _n = new THREE.Vector3(), _g = {};
const GLOW = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };
const kept = (g) => ((g.userData.kept = true), g);

// (vUp: is the eye above the mark? Nothing of it shows from under a bridge.)
const VERT = 'varying vec2 vQ; varying float vUp; void main(){ vQ = uv; vUp = smoothstep(0.0, 1.2, cameraPosition.y - modelMatrix[3].y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// uF: how near the strike is (0..1); uA: seconds since it landed, or -1; uOn: over a road (off one, only the rim shows)
const MARK = (kind) => `
  varying vec2 vQ; uniform sampler2D uNoise; uniform float uF, uA, uT, uOn, uSeed, uCalm;
  const vec3 HUE = vec3(${HUE[kind][0]}), HOT = vec3(${HUE[kind][1]});
  float band(float d, float w){ float f = fwidth(d); return smoothstep(w + f, w - f * 0.5, abs(d)); }
  void main(){
    vec2 p = (vQ - 0.5) * 2.0 * ${SPAN.toFixed(1)}; // in danger radii
    float r = length(p), a = atan(p.y, p.x);
    if (r > ${(SPAN - 0.02).toFixed(2)}) discard;
    vec2 nv = p * 0.16 + uSeed;
    float n = texture2D(uNoise, nv).r, n2 = texture2D(uNoise, nv * 2.7 + uT * ${kind === 'meteor' ? '0.03' : '0.22'}).r;
    vec3 c = vec3(0.0); float dark = 0.0;
    if (uA < 0.0) {
      float pulse = 0.72 + 0.28 * sin(uT * mix(14.0 + 26.0 * uF, 6.0, uCalm));
      // the true edge of the danger: always there, brighter as it comes
      float rim = band(r - 1.0, 0.055);
      c += HOT * rim * (0.9 + 1.6 * uF);
      c += HUE * exp(-abs(r - 1.0) * 9.0) * (0.25 + 0.5 * uF);
      // rings closing in on it
      for (int k = 0; k < 3; k++) { float q = 1.0 + (1.0 - uF) * (0.9 + float(k) * 0.5); c += HUE * band(r - q, 0.028) * (1.5 - 0.35 * float(k)) * pulse; }
      // the disc filling from the middle
      float fill = 0.15 + 0.85 * uF;
      float in1 = smoothstep(fill, fill - 0.08, r) * uOn;
      ${kind === 'meteor'
    ? 'float vein = smoothstep(0.09, 0.0, abs(n2 - 0.5)) + smoothstep(0.05, 0.0, abs(n - 0.5)); c += in1 * (HUE * (0.10 + 0.55 * uF * uF) + HOT * vein * (0.2 + 1.3 * uF));'
    : 'float arcs = smoothstep(0.045, 0.0, abs(n2 - 0.5)) + 0.6 * smoothstep(0.03, 0.0, abs(n - 0.5 + 0.1 * sin(a * 3.0 + uT * 5.0))); c += in1 * (HUE * (0.10 + 0.45 * uF * uF) + HOT * arcs * (0.3 + 1.4 * uF));'}
      c += HOT * band(r - fill, 0.02) * 0.8 * uOn;
      dark = in1 * (0.35 + 0.3 * uF);
      // four chevrons turning on the rim, pointing in
      float w = (a + uT * (1.5 + 2.0 * uF)) / 1.5708, s = (fract(w) - 0.5) * 1.5708 * r;
      float head = 1.25 - 0.25 * uF + 0.12;
      c += vec3(1.0, 0.95, 0.9) * band(r - head - abs(s) * 0.9, 0.07) * step(abs(s), 0.30) * (0.8 + 0.9 * uF);
    } else {
      // it has landed: a wave running out, and a scar that cools from white to nothing
      float out1 = 0.4 + uA * 7.0, k = max(0.0, 1.0 - uA / 0.55);
      c += (HOT * band(r - out1, 0.05 + uA * 0.12) * 2.0 + HUE * exp(-abs(r - out1) * 5.0) * 0.8 * step(r, out1 + 0.3)) * k * k;
      c += HOT * exp(-r * 1.6) * 3.0 * max(0.0, 1.0 - uA / 0.25) * (1.0 - 0.6 * uCalm);
      float cool = max(0.0, 1.0 - uA / 3.2);
      float edge = 0.62 + 0.34 * (n - 0.5) * 2.0 + 0.10 * sin(a * 7.0 + uSeed * 40.0);
      float pit = smoothstep(edge, edge - 0.22, r) * uOn;
      float ray = abs(fract(a * 1.75 + (n - 0.5) * 1.6 + uSeed) - 0.5) * r;
      float crack = max(smoothstep(0.055, 0.0, abs(n2 * 0.4 + n * 0.6 - 0.5)) , smoothstep(0.05, 0.0, ray) * step(0.12, r)) * smoothstep(1.05, 0.5, r) * uOn;
      c += mix(HUE, HOT, cool) * (crack * 2.6 + pit * 0.22) * cool * cool;
      dark = max(pit * 0.85, crack * 0.5) * smoothstep(0.0, 0.35, cool);
    }
    gl_FragColor = vec4(c, clamp(dark, 0.0, 0.9));
  }`;
// (light added over a darkened road: premultiplied, so one sheet can do both)
const SCORCH = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 };
const CURTAIN = (kind) => `
  varying vec2 vQ; varying float vUp; uniform sampler2D uNoise; uniform float uF, uT, uOn;
  void main(){
    float n = texture2D(uNoise, vec2(vQ.x * 2.0, vQ.y * 0.3 - uT * 0.35)).r;
    float k = pow(1.0 - clamp(vQ.y, 0.0, 1.0), 2.2) * (0.35 + 1.1 * smoothstep(0.35, 0.7, n));
    gl_FragColor = vec4(mix(vec3(${HUE[kind][0]}), vec3(${HUE[kind][1]}), 0.25 * k) * k * (0.22 + 0.75 * uF) * vUp * (0.35 + 0.65 * uOn), 1.0);
  }`;
// flame wrapped round the rock and drawn out behind it
const TAIL = `
  varying vec2 vQ; uniform sampler2D uNoise; uniform float uT;
  void main(){
    float n = texture2D(uNoise, vec2(vQ.x * 1.0, vQ.y * 0.55 - uT * 1.6)).r * 0.6 + texture2D(uNoise, vec2(vQ.x * 3.0, vQ.y * 1.3 - uT * 2.6)).r * 0.4;
    float k = smoothstep(0.0, 0.06, vQ.y) * smoothstep(0.12 + vQ.y * 0.75, 0.85, n + 0.42 - vQ.y * 0.15) * pow(1.0 - clamp(vQ.y, 0.0, 1.0), 1.3);
    vec3 c = mix(vec3(1.0, 0.10, 0.02), vec3(1.9, 0.85, 0.28), k);
    gl_FragColor = vec4(c * k * 1.5, 1.0);
  }`;
// a bolt's segments: each a card turned to face the eye, bright down its middle
const BOLT_VERT = `
  attribute vec3 aA, aB; attribute vec2 aE; uniform float uW; varying float vS;
  void main(){
    vec4 a = modelViewMatrix * vec4(aA, 1.0), b = modelViewMatrix * vec4(aB, 1.0);
    vec3 d = normalize(b.xyz - a.xyz), p = mix(a.xyz, b.xyz, aE.x) + d * (aE.x - 0.5) * uW * 0.5;
    vec3 s = normalize(cross(d, normalize(p)));
    vS = aE.y;
    gl_Position = projectionMatrix * vec4(p + s * aE.y * uW, 1.0);
  }`;
const BOLT_FRAG = `
  varying float vS; uniform float uK;
  void main(){ float s = min(abs(vS), 1.0); gl_FragColor = vec4((vec3(0.10, 0.42, 1.0) * pow(1.0 - s, 2.4) * 0.8 + vec3(1.7, 2.2, 2.6) * smoothstep(0.13, 0.05, s)) * uK, 1.0); }`;

// ---------------------------------------------------------------- shared parts, made once
let KIT = null;
function kit() {
  if (KIT) return KIT;
  const disc = kept(new THREE.PlaneGeometry(2 * SPAN, 2 * SPAN).rotateX(-Math.PI / 2));
  const curtain = kept(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true).translate(0, 0.5, 0));
  // a lump of rock: a sphere pushed about, its faces left hard
  const rock = new THREE.IcosahedronGeometry(1.9, 3), P = rock.getAttribute('position'), v = new THREE.Vector3();
  for (let i = 0; i < P.count; i++) {
    v.fromBufferAttribute(P, i);
    const k = 0.92 + 0.16 * Math.sin(v.x * 2.1 + 1.3) * Math.sin(v.y * 1.9 + 0.4) + 0.12 * Math.sin(v.z * 3.7 + v.x * 2.9) + 0.05 * Math.sin(v.y * 8.3 + v.z * 6.1);
    v.multiplyScalar(k);
    P.setXYZ(i, v.x, v.y, v.z);
  }
  rock.computeVertexNormals();
  kept(rock);
  // the tail: an open cone from the rock back along +y
  const tail = kept(new THREE.CylinderGeometry(0.25, 2.15, 34, 20, 8, true).translate(0, 16, 0));
  return (KIT = { disc, curtain, rock, tail });
}
function rockMat() {
  const m = new THREE.MeshStandardMaterial({ color: 0x1a1210, roughness: 0.85, metalness: 0.1 });
  const one = { uFrom: { value: 1 }, uTo: { value: 1 }, uLv: { value: 1 } };
  return patchNext(m, { per: one, key: 'meteor', vertPars: 'varying vec3 vOP;', vert: 'vOP = position;', pars: 'varying vec3 vOP;', body: `
    vec3 q = vOP * 0.17;
    float a = texture2D(uNoise, q.xy + q.z * 0.6).r, b = texture2D(uNoise, q.zy * 1.7 + q.x).r;
    float vein = smoothstep(0.075, 0.0, abs(a - 0.5)) + 0.7 * smoothstep(0.05, 0.0, abs(b - 0.5));
    diffuseColor.rgb *= 0.6 + 0.9 * b;
    nEmis += vec3(1.0, 0.20, 0.03) * (vein * 3.4 + 0.18) + vec3(1.0, 0.6, 0.2) * vein * vein * 0.9;` });
}

function boltGeometry(core) {
  // (each of its segments is broken into four, jogged off the straight)
  const n = core.count * 2, A = [], B = [], E = [], ix = [];
  const jog = (k) => { const h = Math.sin(k * 91.7 + core.getX(0) * 3.1) * 43758.5; return h - Math.floor(h) - 0.5; };
  for (let i = 0; i < n; i++) {
    const j = i >> 2;
    const at = (q) => { const t = q / 4, w = q % 4 ? 1 : 0; return [0, 1, 2].map((e) => core.getComponent(j * 2, e) * (1 - t) + core.getComponent(j * 2 + 1, e) * t + w * jog(j * 12 + q * 3 + e) * (e === 1 ? 0.8 : 1.9)); };
    const a = at(i % 4), b = at((i % 4) + 1);
    for (const [t, s] of [[0, -1], [0, 1], [1, 1], [1, -1]]) { A.push(...a); B.push(...b); E.push(t, s); }
    ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(A, 3));
  g.setAttribute('aA', new THREE.Float32BufferAttribute(A, 3));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 3));
  g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 2));
  g.setIndex(ix);
  return g;
}

// A strike has just been made: s as game/storms.js builds it.
export function dressStrike(s, group, world) {
  const K = kit(), kind = s.z.kind === 'meteor' ? 'meteor' : 'lightning';
  for (const o of [...s.fx.children]) {
    o.removeFromParent();
    o.traverse((q) => q.geometry?.dispose());
  }
  const seed = Math.abs(Math.sin(s.x * 12.9898 + s.z0 * 78.233) * 43758.5453) % 1;
  // the lie of the road under it (the world's own answer is put back: others may still be reading it)
  const was = Object.assign(_g, world._g);
  const g = world.ground(s.x, s.y + 2, s.z0, {}, BOTH);
  const road = g.onRoad && Math.abs(g.y - s.y) < 3;
  if (road) _n.set(g.nx, g.ny, g.nz).normalize();
  else _n.copy(_y);
  Object.assign(world._g, was);
  const U = { uNoise: NEXT.uNoise, uF: { value: 0 }, uA: { value: -1 }, uT: { value: 0 }, uOn: { value: road ? 1 : 0 }, uSeed: { value: seed }, uCalm: { value: ACCESS.calm ? 1 : 0 } };
  const own = [];
  const mat = (o) => (own.push(o), o);
  const root = new THREE.Group();
  root.quaternion.setFromUnitVectors(_y, _n);
  const R = s.z.radius;
  // (seen from above only: from under a bridge it was a great flat ellipse in the sky)
  const mark = new THREE.Mesh(K.disc, mat(new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: MARK(kind), ...SCORCH })));
  mark.scale.setScalar(R);
  mark.renderOrder = 5;
  const curtain = new THREE.Mesh(K.curtain, mat(new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: CURTAIN(kind), side: THREE.DoubleSide, ...GLOW })));
  curtain.renderOrder = 6;
  root.add(mark, curtain);
  s.fx.add(root);
  const N = (s.next = { U, own, mark, curtain, seed });
  if (kind === 'meteor') {
    group.remove(s.rock, s.tail);
    const fall = (N.fall = new THREE.Group());
    N.rock = new THREE.Mesh(K.rock, mat(rockMat()));
    N.rock.castShadow = true;
    N.tail = new THREE.Mesh(K.tail, mat(new THREE.ShaderMaterial({ uniforms: U, vertexShader: VERT, fragmentShader: TAIL, side: THREE.DoubleSide, ...GLOW })));
    N.tail.quaternion.setFromUnitVectors(_y, _n.set(-s.dir.x * 80, 110, -s.dir.z * 80).normalize());
    N.wide = new THREE.Mesh(K.tail, N.tail.material);
    N.wide.quaternion.copy(N.tail.quaternion);
    N.wide.scale.set(1.7, 0.62, 1.7);
    fall.add(N.rock, N.tail, N.wide);
    fall.visible = false;
    group.add(fall);
    s.extra.push(fall);
  } else {
    N.K = { value: 0 };
    const geo = (N.geo = boltGeometry(s.boltCore.geometry.getAttribute('position')));
    N.bolt = new THREE.Mesh(geo, mat(new THREE.ShaderMaterial({ uniforms: { uK: N.K, uW: { value: 1.7 } }, vertexShader: BOLT_VERT, fragmentShader: BOLT_FRAG, side: THREE.DoubleSide, ...GLOW })));
    N.bolt.frustumCulled = false;
    N.bolt.renderOrder = 7;
    s.fx.add(N.bolt);
  }
}

// Every frame, once game/storms.js has moved the strike on.
export function drawStrike(s) {
  const N = s.next, W = s.z.warn, f = Math.min(1, s.t / W);
  N.U.uT.value = s.t;
  N.U.uF.value = f;
  N.U.uA.value = s.hit ? s.t - W : -1;
  N.curtain.visible = !s.hit;
  N.curtain.scale.set(s.z.radius, 1.6 + 2.6 * f, s.z.radius);
  if (N.fall) {
    N.fall.visible = s.rock.visible;
    if (N.fall.visible) {
      N.fall.position.copy(s.rock.position);
      N.rock.rotation.copy(s.rock.rotation);
    }
  } else {
    // (a faint leader feels its way down, then it cracks)
    N.bolt.visible = s.boltFx.visible;
    N.K.value = s.boltCore.material.opacity;
  }
}

export function freeStrike(s) {
  for (const m of s.next.own) m.dispose();
  s.next.geo?.dispose();
}
