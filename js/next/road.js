// The NEXT GEN road: a real deck with thickness, wet composite tarmac, painted kerbs, light let into its edges, barriers
// with a coping, lamp standards and columns down to the ground. Same samples, same widths, same holes as the CLASSIC
// road (world/track.js buildRoads): only what's drawn on them differs.

import * as THREE from '../../vendor/three.js';
import { M, solidIn, RED, BLUE } from '../world/shift.js';
import { PIPE } from '../world/warp.js';
import { REFL } from '../world/fx.js';
import { patchNext, KIND } from './shade.js';
import { LOOK, arr, sub, norm, cross } from './geo.js';
import { worldOf } from './layers.js';

const STYLE_OF = { all: 0, red: 1, blue: 2, both: 3 };

const VPARS = 'attribute vec4 aR;\nvarying vec4 vR;\nuniform mat4 uReflM;\nvarying vec4 vRf;';
const PARS = `
  varying vec4 vR; varying vec4 vRf;
  uniform sampler2D uRefl; uniform float uReflK;
  float wetness;
  float h11(float x){ return fract(sin(x * 91.3458) * 47453.5453); }
  float stripe(float x, float w){ float f = fwidth(x); return smoothstep(w + f, w - f, abs(x)); }
  float every(float x, float w){
    float f = fwidth(x), q = fract(x);
    float a = smoothstep(0.0, f + 1e-4, q) * (1.0 - smoothstep(w, w + f + 1e-4, q));
    return mix(a, w, smoothstep(0.4, 0.9, f));
  }`;
// vR: metres along, metres across (left is negative), half width, along as a share of the lap
const BODY = (style) => `
  float s = vR.x, x = vR.y, hw = vR.z, ax = abs(x);
  vec3 n1 = texture2D(uNoise, vWP.xz * 0.21).rgb;
  vec4 n2 = texture2D(uNoise, vWP.xz * 0.013);
  vec4 n3 = texture2D(uNoise, vWP.xz * 1.3);
  float side = step(0.0, x);
  #if ${style} == 0
    // composite tarmac: fine stone, darker where the tyres run, a joint every 14 m
    vec3 tar = vec3(0.066, 0.063, 0.074) * (0.35 + 0.95 * n1.r + 0.9 * (n3.g - 0.5));
    // laid in strips, some newer than others
    float lane = floor((x + hw) / 3.7), bay = floor(s / 14.0 + h11(lane) * 0.0);
    tar *= 0.72 + 0.5 * h11(lane * 7.3 + bay * 1.7);
    float butt = stripe(fract((x + hw) / 3.7) - 0.5 + 0.5 * sign(0.5 - fract((x + hw) / 3.7)), 0.006);
    tar *= 1.0 - 0.5 * butt;
    float tyre = exp(-pow((ax - hw * 0.26) / 0.9, 2.0));
    tar *= 1.0 - 0.45 * tyre;
    float joint = every(s / 14.0, 0.006);
    diffuseColor.rgb = tar * (1.0 - 0.7 * joint);
    // cracks sealed with tar: thin, black and smooth, wandering across the strips
    float near = 1.0 - smoothstep(0.02, 0.10, fwidth(s) + fwidth(x));
    float crk = texture2D(uNoise, vWP.xz * 0.031 + 0.3).r + 0.05 * (n1.r - 0.5);
    float seal = smoothstep(0.0045, 0.002, abs(crk - 0.5)) * step(0.52, n2.g * 0.2 + n2.r) * near;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.012), seal);
    // standing water lies in the low patches, thicker down the middle of each side
    wetness = smoothstep(0.40, 0.56, n2.r + 0.10 * n1.r - 0.02);
    nRough = mix(mix(0.58 + 0.25 * (n3.r - 0.5), 0.22, seal), 0.13, wetness);
    // stones that catch the light as you pass over them
    float glint = step(0.985, n3.g) * near * (1.0 - wetness);
    diffuseColor.rgb += 0.16 * glint;
    nRough = mix(nRough, 0.18, glint);
    diffuseColor.rgb *= 1.0 - 0.55 * wetness;
    nMetal = 0.0;
    nBump += (viewMatrix * vec4((n3.b - 0.5) * 0.35, 0.0, (n3.a - 0.5) * 0.35, 0.0)).xyz * (1.0 - wetness) * 0.8;
    nBump += (viewMatrix * vec4(sin(vWP.x * 1.7 + uTime * 1.3), 0.0, sin(vWP.z * 1.9 - uTime * 1.1), 0.0)).xyz * 0.006 * wetness;
    // paint, worn
    float wear = 0.55 + 0.45 * smoothstep(0.30, 0.55, n1.r);
    float paint = stripe(ax - hw * 0.5, 0.075) * every(s / 9.0, 0.45);
    paint = max(paint, stripe(ax - (hw - 1.62), 0.07));
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.62, 0.66), paint * wear);
    nRough = mix(nRough, 0.45, paint * wear);
    // cat's eyes in the gaps between the dashes
    vec2 eye = vec2((fract(s / 9.0) - 0.725) * 9.0, ax - hw * 0.5);
    float cat = smoothstep(0.07, 0.035, length(eye * vec2(0.8, 1.0)));
    nEmis += (side > 0.5 ? vec3(0.25, 0.62, 1.0) : vec3(1.0, 0.36, 0.22)) * cat * 2.4;
    // kerbs: red and white down the left, blue and white down the right
    float kerb = smoothstep(hw - 1.32, hw - 1.28, ax);
    float blk = every(s / 5.0, 0.5);
    vec3 kc = lensLight(side > 0.5 ? vec3(0.02, 0.16, 0.75) : vec3(0.75, 0.03, 0.035));
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.42), kc, blk) * (0.6 + 0.5 * n1.r), kerb);
    nRough = mix(nRough, 0.32, kerb);
    // the light let into the deck beside the kerb, and what it throws across the road
    vec3 lc = side > 0.5 ? vec3(0.02, 0.30, 1.0) : vec3(1.0, 0.045, 0.05);
    float led = stripe(ax - (hw - 1.44), 0.045);
    nEmis += lc * led * 3.0;
    nEmis += lc * exp(-max(hw - 1.44 - ax, 0.0) * 1.05) * (0.05 + 0.10 * n1.r) * (1.0 - kerb) * 0.55;
    nEmis += lc * kerb * 0.06;
    // arrows of light set in the middle of the road, running ahead of you
    float cs = s / 28.0 - ax * 0.035;
    float chev = every(cs, 0.022) * smoothstep(1.5, 1.3, ax);
    nEmis += vec3(0.75, 0.7, 1.0) * chev * (0.5 + 1.8 * pow(max(0.0, sin(6.2832 * (s / 140.0 - uTime * 0.6))), 6.0));
  #elif ${style} == 1
    // the red world's road: a lacquered foundry deck, hot in its joints
    float plate = max(every(s / 6.0, 0.025), stripe(fract(ax / 3.1) - 0.5, 0.014));
    diffuseColor.rgb = mix(vec3(0.15, 0.012, 0.012), vec3(0.24, 0.05, 0.02), n1.r) * (1.0 - 0.7 * plate);
    nRough = 0.22 + 0.25 * n1.r; nMetal = 0.7; wetness = 0.35;
    nEmis += vec3(1.0, 0.16, 0.03) * plate * (0.9 + 0.7 * sin(s * 0.09 - uTime * 3.0));
    float led = stripe(ax - (hw - 0.4), 0.16);
    nEmis += vec3(1.0, 0.07, 0.03) * led * 3.6;
    nEmis += vec3(1.0, 0.06, 0.02) * exp(-max(hw - 0.4 - ax, 0.0) * 0.9) * 0.16;
  #elif ${style} == 2
    // the blue world's road: thick lit glass
    float n = texture2D(uNoise, vec2(x * 0.07, s * 0.03)).r;
    float vein = smoothstep(0.045, 0.0, abs(n - 0.5));
    float frame = max(every(s / 8.0, 0.02), stripe(fract(ax / 3.6) - 0.5, 0.012));
    diffuseColor.rgb = vec3(0.012, 0.06, 0.13);
    nRough = 0.06 + 0.12 * n; nMetal = 0.4; wetness = 0.8;
    nEmis += vec3(0.006, 0.060, 0.20) * (0.15 + 0.6 * n) + vec3(0.08, 0.5, 1.0) * vein * 0.45;
    nEmis += vec3(0.10, 0.55, 1.0) * frame * (0.8 + 0.6 * sin(s * 0.09 - uTime * 3.0));
    float led = stripe(ax - (hw - 0.4), 0.16);
    nEmis += vec3(0.05, 0.42, 1.0) * led * 3.6;
  #else
    // the overlap's road: violet, there only while both worlds are
    float weave = 0.5 + 0.5 * sin(s * 1.4 + x * 2.0) * sin(s * 1.4 - x * 2.0);
    diffuseColor.rgb = vec3(0.07, 0.015, 0.12);
    nRough = 0.12; nMetal = 0.6; wetness = 0.5;
    nEmis += vec3(0.5, 0.06, 1.0) * pow(weave, 6.0) * 0.5 + vec3(0.6, 0.12, 1.0) * stripe(ax - (hw - 0.4), 0.16) * 7.0;
  #endif`;
// The mirror picture (game/reflect.js), smeared down the road the way wet tarmac does and strongest at a low angle.
const LIGHT = `
  {
    // the sun and the moon on wet tarmac: not a disc but a long smear toward you, broken by the grain
    vec3 V = normalize(cameraPosition - vWP);
    vec3 R = reflect(-V, normalize(vWN) * (gl_FrontFacing ? 1.0 : -1.0));
    R.y += (n3.b - 0.5) * 0.10;
    float lit = clamp(dot(reflectedLight.directDiffuse, vec3(1.0)) / (dot(diffuseColor.rgb, vec3(1.0)) + 1e-3) * 0.9, 0.0, 1.0); // (none in the shade)
    vec2 as = normalize(uSunDir.xz), am = normalize(uMoonDir.xz), ar = normalize(R.xz);
    float xs = ar.x * as.y - ar.y * as.x + (n3.a - 0.5) * 0.05, xm = ar.x * am.y - ar.y * am.x + (n3.a - 0.5) * 0.05;
    float ss = step(0.0, dot(ar, as)) * exp(-xs * xs * 150.0) * exp(-pow(max(abs(R.y - uSunDir.y) - 0.10, 0.0) * 5.0, 2.0));
    float sm2 = step(0.0, dot(ar, am)) * exp(-xm * xm * 150.0) * exp(-pow(max(abs(R.y - uMoonDir.y) - 0.10, 0.0) * 5.0, 2.0));
    outgoingLight += (vec3(1.0, 0.36, 0.13) * ss * uSunW + vec3(0.22, 0.52, 1.0) * sm2 * uMoonW) * mix(0.07, 0.42, wetness) * (0.55 + 0.9 * n1.r) * lit;
  }
  if (uReflK > 0.0) {
    vec2 uv = vRf.xy / vRf.w;
    vec3 V = normalize(cameraPosition - vWP);
    float fres = 0.07 + 0.93 * pow(1.0 - max(dot(V, normalize(vWN) * (gl_FrontFacing ? 1.0 : -1.0)), 0.0), 4.6);
    uv += (n3.ba - 0.5) * (0.012 * (1.0 - wetness) + 0.003);
    float sm = mix(0.075, 0.012, wetness);
    vec3 rc = vec3(0.0); float w = 0.0;
    for (int i = 0; i < 7; i++) {
      float k = float(i) - 1.5, g = exp(-k * k * 0.16);
      vec3 tap = texture2D(uRefl, uv + vec2((h11(float(i) + n3.g) - 0.5) * sm * 0.35, k * sm * 0.33)).rgb;
      rc += tap * min(1.0, 1.1 / max(max(tap.r, max(tap.g, tap.b)), 1e-3)) * g; w += g;
    }
    float near = 1.0 - smoothstep(60.0, 190.0, distance(vWP, cameraPosition));
    outgoingLight += rc / w * fres * near * uReflK * mix(0.42, 1.7, wetness);
  }`;

export function roadMaterial(layers, mask) {
  const wk = worldOf(mask), style = STYLE_OF[wk];
  const { road = {}, roadPars = '', roadUniforms = {}, roadSpec = '' } = layers.world.dress;
  const own = road[wk] ? `{\n${road[wk]}\n}` : ''; // (a course's own surface: next/courses.js)
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.5, metalness: 0 });
  // (the deck's underside is the slab: the sheet itself is only ever seen from above)
  patchNext(m, { per: layers.per(mask), key: `road${style}${own && layers.world.def.id}`, neutral: mask === M.ALL, uniforms: { ...REFL, ...roadUniforms }, vertPars: VPARS, vert: 'vR = aR; vRf = uReflM * vec4(vWP, 1.0);', pars: PARS + roadPars, body: BODY(style) + '\n' + own, light: LIGHT, envK: '(uReflK > 0.0 ? 0.20 : 0.45)', specK: roadSpec || '0.06' });
  layers.extra.push({ mask, mat: m });
  return m;
}

export function buildNextRoads(world) {
  if (world.def.noRoads) return;
  const L = world.layers;
  const dress = world.dress;
  const lamps = (i) => (typeof dress.lamps === 'function' ? dress.lamps(world, i) : dress.lamps !== false);
  const piers = world.def.noPylons ? false : dress.columns ?? true;
  const sheets = new Map(); // `${mask}|${chunk}` -> arrays
  const V = () => new THREE.Vector3();
  for (const path of world.paths) {
    if (path.skipDraw) continue;
    const hw = path.halfW;
    const last = path.closed ? path.N : path.N - 1;
    const main = path === world.main;
    // on the Möbius strip the other lap's road is this one's underside: no slab, and each face shows only its own side
    const mob = world.mob;
    const thinAt = (i) => mob && (main || path.py[i] - world.main.py[mob.near(path.px[i], path.py[i], path.pz[i])] < 2.6);
    // whole joints and dashes round a closed loop
    const lapLen = path.closed ? Math.round((path.N * path.ds) / 252) * 252 : path.N * path.ds;
    const at = (i) => (i / (path.closed ? path.N : path.N - 1)) * lapLen;
    const nrm = (i, lat) => {
      const a = path.wpoint(i, lat - 0.5, 0, V()), b = path.wpoint(i, lat + 0.5, 0, V());
      const i1 = path.closed ? i + 1 : Math.min(path.N - 1, i + 1), i0 = path.closed ? i - 1 : Math.max(0, i - 1);
      const n = V().crossVectors(b.sub(a), path.wpoint(i1, lat, 0, V()).sub(path.wpoint(i0, lat, 0, V())));
      // (up is the world's, or on a curved course the road's own)
      const F = path.frames, q = path.wrap(i) * 3;
      if (F ? n.x * F.n[q] + n.y * F.n[q + 1] + n.z * F.n[q + 2] < 0 : n.y < 0) n.negate();
      return n.normalize();
    };
    for (let i = 0; i < last; i++) {
      const j = i + 1;
      const mask = path.mask[i];
      if (!mask || path.hide?.[i]) continue;
      const wk = worldOf(mask);
      const K = LOOK[wk];
      // ---- the surface
      const mid = path.point(i, 0, 0, V());
      const key = `${mask}|${Math.floor(mid.x / 220)}|${Math.floor(mid.z / 220)}`;
      let S = sheets.get(key);
      if (!S) sheets.set(key, (S = { mask, p: [], n: [], r: [] }));
      const cols = path.warpK?.[i] || path.warpK?.[path.wrap(j)] ? 12 : 4;
      for (let q = 0; q < cols; q++) {
        const x0 = -hw + (2 * hw * q) / cols, x1 = -hw + (2 * hw * (q + 1)) / cols;
        const P = [[i, x0], [j, x0], [j, x1], [i, x1]].map(([k, x]) => ({ p: path.wpoint(k, x, mob ? 0.02 : -0.02, V()), n: nrm(k, x), r: [at(k), x, hw, k / path.N] }));
        const e1 = P[1].p.clone().sub(P[0].p), e2 = P[3].p.clone().sub(P[0].p);
        const up = e1.cross(e2).dot(P[0].n) > 0;
        for (const k of up ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) {
          S.p.push(P[k].p.x, P[k].p.y, P[k].p.z);
          S.n.push(P[k].n.x, P[k].n.y, P[k].n.z);
          S.r.push(...P[k].r);
        }
      }
      // ---- the slab under it and the barriers beside it: one closed section each side, plus a belly
      const G = L.g(mask, mid.x, mid.z);
      const f = (k) => {
        const o = path.wpoint(k, 0, 0, V()), a = path.wpoint(k, -hw, 0, V()), b = path.wpoint(k, hw, 0, V());
        return { o, a, b, k };
      };
      const A = f(i), B = f(j);
      const pt = (F, lat, y) => arr(path.wpoint(F.k, lat, y, V()));
      const u0 = at(i), u1 = at(j);
      const strip = (la, ya, lb, yb, n = null) => G.quad(pt(A, la, ya), pt(B, la, ya), pt(B, lb, yb), pt(A, lb, yb), n, [[u0, 0], [u1, 0], [u1, Math.hypot(lb - la, yb - ya)], [u0, Math.hypot(lb - la, yb - ya)]]);
      const deep = wk === 'all' ? 1.5 : 0.8;
      const thin = thinAt(i);
      const pipe = path.warpKind?.[i] === PIPE && path.warpK[i] > 0.05;
      const skin = wk === 'all' ? [0.09, 0.09, 0.105] : K.skin.map((x) => x * 1.6);
      if (!pipe && !thin) {
        G.mat(skin, 0.5, wk === 'all' ? 0.25 : 0.7, 0, KIND.PANEL, 0.2);
        strip(-hw * 0.55, -deep, hw * 0.55, -deep);
        for (const s of [-1, 1]) strip(s * hw * 0.55, -deep, s * (hw + 0.62), -0.42);
      }
      for (const s of [-1, 1]) {
        const rail = (s < 0 ? path.railL[i] : path.railR[i]) && !pipe;
        const neutralCol = world.dress.edge?.(path, i, s) || (s < 0 ? LOOK.red.light : LOOK.blue.light);
        const col = wk === 'all' ? neutralCol : K.light;
        if (!rail) {
          if (pipe || thin) continue;
          G.mat(skin, 0.4, 0.5);
          strip(s * (hw + 0.62), -0.42, s * hw, 0.0);
          G.mat(col, 0.4, 0, 3.2);
          strip(s * (hw + 0.64), -0.34, s * (hw + 0.66 - 0.3), -0.18);
          continue;
        }
        // outside face, coping, inside face with a lit slot: a barrier about waist high
        const body = wk === 'all' ? [0.16, 0.16, 0.18] : K.skin.map((x) => x * 2.4);
        G.mat(body, 0.38, wk === 'all' ? 0.35 : 0.75, 0, KIND.PANEL, s * 0.3 + 0.5);
        strip(s * (hw + 0.62), thin ? -0.02 : -0.42, s * (hw + 0.72), 1.02);
        strip(s * (hw + 0.72), 1.02, s * (hw + 0.6), 1.16);
        strip(s * (hw + 0.6), 1.16, s * (hw + 0.24), 1.16);
        strip(s * (hw + 0.24), 1.16, s * (hw + 0.13), 1.04);
        strip(s * (hw + 0.13), 1.04, s * (hw + 0.17), 0.84);
        strip(s * (hw + 0.17), 0.66, s * (hw + 0.2), 0.42);
        // (its foot is painted in the side's colour, in long blocks)
        const long = Math.floor((at(i) + 0.01) / 21) % 2 === 0;
        if (wk === 'all') G.mat(long ? col.map((x) => x * 0.55 + 0.02) : [0.5, 0.5, 0.54], 0.3, 0.1, long ? 0.12 : 0, KIND.PLAIN);
        strip(s * (hw + 0.2), 0.42, s * (hw - 0.02), 0.0);
        G.mat(col, 0.4, 0, 3.4);
        strip(s * (hw + 0.17), 0.84, s * (hw + 0.17), 0.66);
        G.mat(col, 0.4, 0, 2.4);
        strip(s * (hw + 0.68), 0.16, s * (hw + 0.69), 0.3);
      }
      const bent = path.warpK?.[i] > 0;
      // ---- columns down to the ground
      if (i % 18 === 0 && mid.y - world.floorY > 6 && piers && !bent) {
        // (the ground is there in every world, so the columns are neutral)
        const under = world.paths.some((p2) => p2 !== path && near(p2, mid, p2.halfW + 2, mid.y - 2));
        if (piers === 'keel') keel(L.g(M.ALL, mid.x, mid.z), path, i, mid, hw);
        else if (!under) column(L.g(M.ALL, mid.x, mid.z), path, i, mid, world.floorY, hw);
      }
      // ---- lamp standards, turn about, leaning over the main road
      const every = Math.max(8, Math.round(42 / path.ds));
      if (main && mask === M.ALL && i % every === every >> 1 && !bent && lamps(i)) {
        const s = Math.floor(i / every) % 2 ? 1 : -1;
        const clear = !world.paths.some((p2) => p2 !== path && near(p2, path.point(i, s * (hw + 1), 0, V()), p2.halfW + 3, -1e9)) && (s < 0 ? path.railL[i] : path.railR[i]);
        if (clear) lamp(L.g(M.ALL, mid.x, mid.z), path, i, s, hw);
      }
    }
  }
  const mats = new Map();
  for (const S of sheets.values()) {
    if (!mats.has(S.mask)) mats.set(S.mask, roadMaterial(L, S.mask));
    if (world.mob) {
      const a = new Float32Array(S.p.length * 2);
      for (let q = 0; q < S.p.length; q += 3) for (let e = 0; e < 3; e++) (a[q * 2 + e] = S.p[q + e]), (a[q * 2 + 3 + e] = S.n[q + e]);
      world.mob.mapGeo(a, S.p.length / 3, 6);
      for (let q = 0; q < S.p.length; q += 3) for (let e = 0; e < 3; e++) (S.p[q + e] = a[q * 2 + e]), (S.n[q + e] = a[q * 2 + 3 + e]);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(S.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(S.n, 3));
    g.setAttribute('aR', new THREE.Float32BufferAttribute(S.r, 4));
    g.computeBoundingSphere();
    const o = new THREE.Mesh(g, mats.get(S.mask));
    if (world.mob) o.material.side = THREE.FrontSide;
    o.receiveShadow = true;
    o.userData.road = true;
    (world.mob ? L.group : world.group).add(o); // (already bent: mobius.js leaves the layers' group alone)
  }
}

// Does a road pass within r of p (above y)?
function near(path, p, r, y) {
  for (let i = 0; i < path.N; i += 2) if ((path.px[i] - p.x) ** 2 + (path.pz[i] - p.z) ** 2 < r * r && path.py[i] < p.y + 14 && path.py[i] > y - 40) return true;
  return false;
}

function column(G, path, i, p, floorY, hw) {
  const yaw = Math.atan2(path.thx[i], path.thz[i]);
  const top = p.y - 1.5;
  const h = top - floorY;
  const L = LOOK.all;
  const out = [[2.1, -0.7], [2.1, 0.7], [1.5, 1.3], [-1.5, 1.3], [-2.1, 0.7], [-2.1, -0.7], [-1.5, -1.3], [1.5, -1.3]];
  G.mat([0.2, 0.2, 0.22], 0.8, 0.05, 0, KIND.CONCRETE, (i * 0.137) % 1);
  G.prism(p.x, p.z, out, floorY, top - 3.2, { s0: 1.12, s1: 0.9, a0: yaw });
  // the head flares out to carry the deck
  const wide = (hw * 0.62) / 2.1;
  G.prism(p.x, p.z, out.map(([x, z]) => [x, z]), top - 3.2, top, { s0: 0.9, s1: 1, a0: yaw });
  for (const s of [-1, 1]) {
    const rx = path.rightX(i) * s, rz = path.rightZ(i) * s;
    G.beam([p.x + rx * 1.2, top - 3, p.z + rz * 1.2], [p.x + rx * hw * 0.6, top + 0.1, p.z + rz * hw * 0.6], 0.55, 0.9);
  }
  void wide;
  G.mat(LOOK.red.light, 0.4, 0, 3.5);
  const rx = path.rightX(i), rz = path.rightZ(i);
  G.box(p.x - rx * 2.0, top - 3.4, p.z - rz * 2.0, 0.16, 0.18, 1.4, yaw, 0.01);
  G.mat(LOOK.blue.light, 0.4, 0, 3.5);
  G.box(p.x + rx * 2.0, top - 3.4, p.z + rz * 2.0, 0.16, 0.18, 1.4, yaw, 0.01);
  if (h > 12) {
    G.mat(L.trim, 0.5, 0.6);
    G.box(p.x, floorY + 0.8, p.z, 7, 1.6, 5, yaw, 0.3);
  }
}

// A road with nothing under it rides on these: a finned pod with its drive burning downward.
function keel(G, path, i, p, hw) {
  const yaw = Math.atan2(path.thx[i], path.thz[i]);
  const y = p.y - 1.5;
  const out = [[hw * 0.5, -1.2], [hw * 0.5, 1.2], [hw * 0.36, 2.6], [-hw * 0.36, 2.6], [-hw * 0.5, 1.2], [-hw * 0.5, -1.2], [-hw * 0.36, -2.6], [hw * 0.36, -2.6]];
  G.mat([0.13, 0.13, 0.15], 0.3, 0.85, 0, KIND.PANEL, (i * 0.137) % 1);
  G.prism(p.x, p.z, out, y - 4.2, y + 0.1, { s0: 0.34, s1: 1, a0: yaw });
  G.mat(LOOK.all.trim, 0.25, 1);
  G.prism(p.x, p.z, out, y - 4.9, y - 4.1, { s0: 0.30, s1: 0.38, a0: yaw });
  for (const s of [-1, 1]) {
    const rx = path.rightX(i) * s, rz = path.rightZ(i) * s;
    G.beam([p.x + rx * 1.4, y - 3.6, p.z + rz * 1.4], [p.x + rx * hw * 0.95, y + 0.4, p.z + rz * hw * 0.95], 0.3, 0.7);
    G.mat(s < 0 ? LOOK.red.light : LOOK.blue.light, 0.4, 0, 3.2);
    G.beam([p.x + rx * 1.5, y - 3.2, p.z + rz * 1.5], [p.x + rx * hw * 0.9, y + 0.1, p.z + rz * hw * 0.9], 0.34, 0.08);
    G.mat(LOOK.all.trim, 0.25, 1);
  }
  G.mat([0.8, 0.72, 1], 0.4, 0, 3.4);
  G.prism(p.x, p.z, out, y - 5.2, y - 4.9, { s0: 0.26, s1: 0.28, a0: yaw });
  G.halo([p.x, y - 5.4, p.z], 5, [0.42, 0.34, 0.62]);
  G.shaft([p.x, y - 5.2, p.z], [p.x, y - 20, p.z], 3.4, [0.13, 0.10, 0.2]);
}

function lamp(G, path, i, s, hw) {
  const P = (lat, y) => arr(path.wpoint(i, s * lat, y, new THREE.Vector3()));
  G.mat([0.05, 0.05, 0.06], 0.35, 0.9);
  const pts = [[hw + 0.85, -0.4], [hw + 1.0, 4.2], [hw + 0.7, 6.4], [hw - 0.4, 7.7], [hw - 2.6, 8.3]];
  for (let k = 0; k < pts.length - 1; k++) G.beam(P(...pts[k]), P(...pts[k + 1]), 0.13 - k * 0.018, 0.17 - k * 0.02);
  G.mat(s < 0 ? LOOK.red.light : LOOK.blue.light, 0.4, 0, 5);
  G.beam(P(hw + 0.72, 1.4), P(hw + 0.86, 4.0), 0.04, 0.06);
  G.mat([1, 0.86, 0.7], 0.4, 0, 3.5);
  G.beam(P(hw - 0.75, 7.72), P(hw - 2.6, 8.17), 0.05, 0.16);
  // what it does to the air and the road under it
  G.halo(P(hw - 1.7, 7.9), 2.7, [0.46, 0.34, 0.25]);
  G.shaft(P(hw - 1.7, 7.9), P(hw - 3.4, 0.05), 4.6, [0.115, 0.088, 0.07]);
  const c = path.wpoint(i, s * (hw - 3.6), 0.05, new THREE.Vector3());
  const u = path.wpoint(i, s * (hw - 2.6), 0.05, new THREE.Vector3()).sub(c), v = path.wpoint(i + 1, s * (hw - 3.6), 0.05, new THREE.Vector3()).sub(c).normalize();
  G.pool(arr(c), arr(u), arr(v), 3.5, [0.20, 0.15, 0.115], 2.0);
}
// A flooded stretch: a sheet of moving water over the tarmac, throwing the city back.
const WATER = `
  vec2 wv = (texture2D(uNoise, vWP.xz * 0.05 + uTime * vec2(0.05, 0.03)).ba - 0.5) + (texture2D(uNoise, vWP.xz * 0.17 - uTime * vec2(0.07, -0.06)).ba - 0.5) * 0.7;
  vec4 n3 = vec4(0.5, 0.5, 0.5 + wv * 0.55);
  vec3 n1 = texture2D(uNoise, vWP.xz * 0.21).rgb;
  wetness = 1.0;
  if (min(vR.x, vR.z - vR.x) < 5.0 * n1.r) discard;
  float side = step(0.0, vR.y);
  diffuseColor.rgb = vec3(0.010, 0.030, 0.050);
  nRough = 0.05; nMetal = 0.0;
  nBump += (viewMatrix * vec4(wv.x, 0.0, wv.y, 0.0)).xyz * 0.55;
  float crest = smoothstep(0.16, 0.34, length(wv));
  nEmis += (side > 0.5 ? vec3(0.02, 0.20, 0.55) : vec3(0.55, 0.06, 0.05)) * crest * 0.9 + (side > 0.5 ? vec3(0.004, 0.035, 0.085) : vec3(0.070, 0.010, 0.014));`;
export function nextWater(world, w) {
  const L = world.layers, main = world.main;
  const i0 = main.index(w.at), n = Math.round(w.len / main.ds);
  const P = [], N = [], A = [], up = new THREE.Vector3(), q = new THREE.Vector3();
  const COLS = 6, len = n * main.ds;
  for (let k = 0; k < n; k++) for (let c = 0; c < COLS; c++) for (const [a, b] of [[0, 0], [1, 1], [1, 0], [0, 0], [0, 1], [1, 1]]) {
    const i = main.wrap(i0 + k + a), x = (-1 + (2 * (c + b)) / COLS) * (main.halfW - 0.1);
    main.wpoint(i, x, 0.05, q);
    up.set(main.nx[i], main.ny[i], main.nz[i]);
    P.push(q.x, q.y, q.z);
    N.push(up.x, up.y, up.z);
    A.push((k + a) * main.ds, x, len, main.halfW);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aR', new THREE.Float32BufferAttribute(A, 4));
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.1, metalness: 0 });
  patchNext(m, { per: L.per(M.ALL), key: 'water', neutral: true, uniforms: REFL, vertPars: VPARS, vert: 'vR = aR; vRf = uReflM * vec4(vWP, 1.0);', pars: PARS, body: WATER, light: LIGHT.replace('mix(0.42, 1.7, wetness)', '3.2').replace('0.07 + 0.93', '0.16 + 0.84'), envK: '(uReflK > 0.0 ? 0.55 : 1.0)', specK: '0.3' });
  L.extra.push({ mask: M.ALL, mat: m });
  const o = new THREE.Mesh(g, m);
  o.receiveShadow = true;
  world.group.add(o);
}
void solidIn; void RED; void BLUE; void sub; void norm; void cross;
