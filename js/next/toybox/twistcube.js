// QUARTER TURN in NEXT GEN (what each entry does: next/courses.js; the bedroom and the toy materials: kit.js, room.js).
// A speed cube the size of a stadium: moulded black cubies with a lit seam between them, thick glass stickers with a
// reflector's honeycomb deep inside, and the road let into both. world/twistcube.js still owns the cube (which piece is
// where, what's open, what's shut); it asks here for what each piece looks like. The toys that ride it: twistcube-toys.js.

import * as THREE from '../../../vendor/three.js';
import { M, COLORS } from '../../world/shift.js';
import { NEXT, patchNext } from '../shade.js';
import { roomEnv, TOYBOX } from './room.js';
import { toys, ToyGeo, T, PAINT } from './kit.js';
import { faceToys, stampToys } from './twistcube-toys.js';

// ------------------------------------------------------------------ the cube's skin
// aU: where on the face (u, v in metres from its middle), flags (1 a fast line's spoke, 2 a gap in the ring road, 4 the hub).
// aM.w: 0 the bed under a sticker, 1 a sticker's glass, 2 the plastic between, 3 a wall inside a seam (aU: metres along it,
// metres down), 4 the walls the layers turn on (aU: metres from the turn's axis).
const SKIN = { BED: 0, GLASS: 1, SHELL: 2, SEAM: 3, WORKS: 4 };
const f1 = (x) => x.toFixed(4);
const pars = ({ R, D, RF, ZQ, TH, HALF_W, S }) => `
  flat varying vec4 vM; varying vec2 vUv2; flat varying vec2 vSd;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float band(float x, float w){ float f = fwidth(x); return 1.0 - smoothstep(w - f * 0.5, w + f * 0.5 + 1e-4, abs(x)); }
  float every(float x, float w){ float f = fwidth(x), q = fract(x); return mix(smoothstep(0.0, f + 1e-4, q) * (1.0 - smoothstep(w, w + f + 1e-4, q)), w, smoothstep(0.4, 0.9, f)); }
  // the road printed on every face: x how far across it (red's side positive), y how far along
  vec2 ringRoad(vec2 p){ return vec2(${f1(R)} - length(p), atan(p.y, p.x) * ${f1(R)}); }
  vec2 laneRoad(vec2 p){
    vec2 q = abs(p);
    if (q.x > q.y) q = q.yx;
    if (q.y > ${f1(ZQ)}) return vec2(${f1(D)} - q.x, q.y);
    if (q.y < ${f1(R * Math.sin(TH))}) return vec2(1e3, 0.0);
    vec2 a = q - vec2(${f1(D + RF)}, ${f1(ZQ)});
    return vec2(length(a) - ${f1(RF)}, ${f1(ZQ)} - atan(-a.y, -a.x) * ${f1(RF)});
  }
  // a comb of hexagons: xy the cell, z how near its wall
  vec3 hexes(vec2 p){
    vec2 r = vec2(1.0, 1.7320508), h = r * 0.5;
    vec2 a = mod(p, r) - h, b = mod(p - h, r) - h;
    vec2 g = dot(a, a) < dot(b, b) ? a : b;
    vec2 q = abs(g);
    return vec3(p - g, 0.5 - max(dot(q, h), q.x));
  }
  const float HW = ${f1(HALF_W)}, CELL = ${f1(S)};`;
const BODY = `
  nRough = vM.x; nMetal = vM.y;
  float kind = floor(vM.w + 0.5), flags = floor(vSd.x + 0.5);
  vec3 wn = normalize(vWN + 1e-6);
  vec3 V = normalize(cameraPosition - vWP);
  float ndv = max(abs(dot(wn, V)), 0.02);
  vec2 p = vUv2;
  vec4 grit = texture2D(uNoise, p * 0.045), grit2 = texture2D(uNoise, p * 0.31);
  float fine = max(fwidth(p.x), fwidth(p.y));
  // which way u and v run on this face, in the world
  vec3 dx = dFdx(vWP), dy = dFdy(vWP); vec2 ux = dFdx(p), uy = dFdy(p);
  float det = ux.x * uy.y - uy.x * ux.y;
  vec3 eu = (dx * uy.y - dy * ux.y) / (abs(det) < 1e-9 ? 1e-9 : det), ev = (dy * ux.x - dx * uy.x) / (abs(det) < 1e-9 ? 1e-9 : det);
  if (kind < 2.5) {
    vec3 paint = diffuseColor.rgb;
    bool glass = kind > 0.5 && kind < 1.5;
    bool gapped = flags > 1.5 && flags < 3.5, spoke = mod(flags, 2.0) > 0.5, hub = flags > 3.5;
    vec2 rr = ringRoad(p), ll = laneRoad(p), cl = rr;
    float ringOff = abs(rr.x);
    if (gapped) rr.x = 1e3;
    cl = abs(rr.x) < abs(ll.x) ? rr : ll;
    float d = abs(cl.x), aa = fine + 1e-4;
    float road = 1.0 - smoothstep(HW - aa, HW + aa, d);
    vec3 sideC = cl.x > 0.0 ? vec3(1.0, 0.05, 0.045) : vec3(0.02, 0.30, 1.0);
    // ---- away from the road
    if (glass) {
      // a pane of coloured glass: a reflector's comb a metre and a half down, sliding under the surface as you pass
      vec2 par = vec2(dot(V, eu), dot(V, ev)) / max(ndv, 0.16) * 1.5;
      vec3 hx = hexes((p - par) / 3.2);
      float near = 1.0 - smoothstep(0.35, 1.6, fine);
      float r = h21(hx.xy + 3.7), wall = smoothstep(0.05, 0.0, hx.z);
      vec2 lean = vec2(h21(hx.xy), h21(hx.yx + 9.1)) - 0.5;
      float fl = pow(max(0.0, 1.0 - length(lean * 1.4 - vec2(dot(V, normalize(eu)), dot(V, normalize(ev))) * 0.55)), 6.0);
      float fres = pow(1.0 - ndv, 4.0);
      float lit = mix(0.115, 0.055 + 0.07 * r + 0.42 * fl + 0.12 * wall, near);
      nEmis += paint * lit * (0.75 + 0.5 * grit.r) + paint * fres * 0.16;
      diffuseColor.rgb = paint * 0.42;
      nRough = 0.07 + 0.16 * smoothstep(0.5, 0.75, grit.r); nMetal = 0.0;
      // a moulded line set in from the rim
      vec2 c = abs(fract(p / CELL + 0.5) - 0.5) * CELL;
      float rim = max(c.x, c.y);
      float groove = band(rim - 38.0, 0.35);
      diffuseColor.rgb *= 1.0 - 0.6 * groove;
      nEmis += paint * band(rim - 38.6, 0.16) * 0.7;
    } else {
      // black plastic: a fine leather grain, handled smooth here and there
      diffuseColor.rgb = vec3(0.020, 0.019, 0.026) * (0.8 + 0.5 * grit.r);
      nRough = 0.34 + 0.22 * grit.r - 0.12 * smoothstep(0.55, 0.7, grit.r);
      nMetal = 0.0;
      nBump += (viewMatrix * vec4(eu * (grit2.b - 0.5) + ev * (grit2.a - 0.5), 0.0)).xyz * 0.35 * (1.0 - smoothstep(0.1, 0.8, fine));
    }
    // ---- the fast lines' lanes: yellow edges and dashes, whichever way this piece carries them
    if (spoke || hub) {
      vec2 q = abs(p), s = p;
      if (q.x > q.y) { q = q.yx; s = s.yx; }
      float l1 = abs(q.x - ${'${D}'}), l2 = hub ? abs(q.y - ${'${D}'}) : 1e3;
      float lane = (1.0 - smoothstep(8.0 - aa, 8.0 + aa, min(l1, l2))) * (1.0 - road) * (1.0 - smoothstep(130.6, 131.6, q.y));
      float edge = max(band(l1 - 7.6, 0.32) * step(7.9, l2), band(l2 - 7.6, 0.32) * step(7.9, l1));
      float dash = max(band(l1, 0.3) * every(q.y / 12.0, 0.5) * step(8.0, l2), band(l2, 0.3) * every(q.x / 12.0, 0.5) * step(8.0, l1));
      vec3 yel = vec3(1.0, 0.56, 0.05);
      diffuseColor.rgb = mix(diffuseColor.rgb, glass ? paint * 0.10 + 0.02 : vec3(0.035), lane);
      nRough = mix(nRough, 0.38, lane);
      nEmis *= 1.0 - 0.85 * lane;
      nEmis += yel * (edge * 1.5 + dash * 0.7) * lane;
    }
    // ---- the road
    vec2 rq = vec2(cl.x, cl.y);
    vec3 surf; float sr;
    if (kind > 0.5) {
      // fresh deck: dark glassy composite, inlaid with little square stickers in a check
      vec2 tz = vec2(2.2, 2.75), tq = vec2((rq.x + HW) / tz.x, rq.y / tz.y), ti = floor(tq);
      vec2 tp = (fract(tq) - 0.5) * tz, tb = abs(tp) - (tz * 0.5 - vec2(0.62));
      float in1 = length(max(tb, 0.0)) + min(max(tb.x, tb.y), 0.0) - 0.42; // a rounded square, metres from its rim
      float hs = h21(ti + 0.37), patchy = step(0.40, h21(floor(ti / vec2(3.0, 9.0)) + 5.1));
      float cover = 1.0 - smoothstep(-aa * 0.5, aa * 0.5 + 0.02, in1);
      float there = step(abs((ti.x + 0.5) * tz.x - HW), HW - 3.2) * mix(step(0.86, hs), step(0.5, fract((ti.x + ti.y) * 0.5)), patchy);
      float on = there * mix(cover, 0.62, smoothstep(0.8, 2.4, fine));
      float nearT = 1.0 - smoothstep(0.06, 0.4, fine);
      // the rims of the little stickers stand up and catch the light
      vec2 rn = abs(tb.x - tb.y) < 0.12 ? sign(tp) * 0.7 : tb.x > tb.y ? vec2(sign(tp.x), 0.0) : vec2(0.0, sign(tp.y));
      float rimT = there * smoothstep(-0.2, -0.05, in1) * cover * nearT;
      vec3 base = glass ? paint * 0.085 + 0.012 : vec3(0.040, 0.038, 0.048);
      vec3 tile = glass ? paint * (0.16 + 0.34 * hs) + 0.01 : vec3(0.12, 0.11, 0.14) * (0.5 + hs);
      surf = mix(base * (0.7 + 0.7 * grit2.r) * (1.0 - 0.6 * there * nearT * smoothstep(0.35, 0.0, in1)), tile, on);
      surf += (glass ? paint * 0.35 + 0.05 : vec3(0.22)) * rimT;
      sr = mix(0.36 + 0.3 * (grit2.r - 0.5), 0.10 + 0.12 * grit.r, on);
      nBump += (viewMatrix * vec4(eu * (grit2.b - 0.5) + ev * (grit2.a - 0.5), 0.0)).xyz * 0.30 * road * (1.0 - on) * (1.0 - smoothstep(0.1, 0.6, fine));
      // joints between the lengths of deck, with a stud at each end
      float jy = abs(fract(rq.y / 22.0) - 0.5) * 22.0 - 10.9;
      surf *= 1.0 - 0.85 * smoothstep(-aa, aa * 0.5, jy) * nearT;
      vec2 st = vec2(d - HW + 3.0, abs(fract(rq.y / 5.5) - 0.5) * 5.5);
      float stud = (1.0 - smoothstep(0.17, 0.17 + aa, length(st))) * nearT * road;
      surf = mix(surf, vec3(0.55, 0.56, 0.6), stud); nMetal = max(nMetal, stud); sr = mix(sr, 0.2, stud);
      if (glass) nEmis = mix(nEmis, paint * (0.018 + 0.05 * on * hs + 0.16 * rimT), road);
      // rubber laid down where the cars run
      surf *= 1.0 - 0.35 * exp(-pow((d - HW * 0.42) / 1.3, 2.0));
    } else {
      // nothing on it: the sticker is in the other world, and this is the ribbed bed it sits in
      float rib = every(rq.y / 1.6, 0.42);
      surf = mix(vec3(0.012), vec3(0.075, 0.070, 0.085), rib) * (0.7 + 0.6 * grit.r);
      sr = 0.72;
      nBump += (viewMatrix * vec4(ev, 0.0)).xyz * (rib - 0.42) * 0.12 * road;
    }
    diffuseColor.rgb = mix(diffuseColor.rgb, surf, road);
    nRough = mix(nRough, clamp(sr, 0.05, 1.0), road);
    // paint: a broken line down each half, kerbs in blocks, and a thread of light inside each kerb
    float fresh = kind > 0.5 ? 1.0 : 0.35;
    float mark = band(d - HW * 0.5, 0.16) * every(rq.y / 11.0, 0.42) * road;
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.6) , mark * fresh * (0.6 + 0.4 * grit2.r));
    float kerb = smoothstep(HW - 2.0 - aa, HW - 2.0 + aa, d) * road;
    float blk = every(rq.y / 6.0, 0.5);
    // (red's kerb is only red where the red world shows, blue's only blue in its own)
    vec3 kc = mix(vec3(0.10), sideC, cl.x > 0.0 ? uSunW : uMoonW);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.50), kc * 0.75, blk) * (0.75 + 0.3 * grit2.r), kerb * mix(0.45, 1.0, fresh));
    nRough = mix(nRough, 0.25, kerb);
    vec3 thread = kind > 0.5 && glass ? mix(sideC, paint / max(max(paint.r, paint.g), max(paint.b, 0.01)), 0.0) : sideC;
    nEmis += lensLight(thread) * (band(d - (HW - 2.25), 0.13) * 2.1 + exp(-max(HW - 2.25 - d, 0.0) * 1.1) * 0.055 * (1.0 - kerb)) * road * mix(0.55, 1.0, fresh);
    // ---- a gap: the ring road's bed left bare across this piece, coned off with hazard paint
    if (gapped) {
      vec2 g = ringRoad(p);
      float in1 = (1.0 - smoothstep(HW - aa, HW + aa, abs(g.x))) * (1.0 - road);
      vec2 c = abs(fract(p / CELL + 0.5) - 0.5) * CELL;
      vec2 cc = abs(p) - CELL;
      float endD = 48.0 - min(abs(abs(p.x) > abs(p.y) ? p.y : p.x), 48.0); // from the seam the road would come over
      float ends = (1.0 - smoothstep(6.0 - aa, 6.0 + aa, endD)) * in1;
      float str = every((g.x + g.y) / 5.0, 0.5);
      vec3 yel = lensLight(vec3(1.0, 0.56, 0.05));
      float rib = every(g.y / 2.4, 0.5);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.010) + 0.05 * rib, in1);
      nEmis *= 1.0 - in1;
      nRough = mix(nRough, 0.85, in1);
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.015), yel * 0.8, str), ends);
      nEmis += yel * str * ends * 0.75;
      nEmis += yel * band(abs(g.x) - HW, 0.3) * every(g.y / 4.0, 0.55) * (1.0 - road) * 1.2;
      vec2 x = vec2(g.x, (fract(g.y / 16.0) - 0.5) * 16.0);
      float cross_ = max(band((x.x + x.y) * 0.7071, 0.55), band((x.x - x.y) * 0.7071, 0.55)) * step(max(abs(x.x), abs(x.y)), 4.2);
      nEmis += yel * cross_ * in1 * (1.0 - ends) * 1.1;
    }
  } else if (kind < 3.5) {
    // ---- down in a seam: the light of the works comes up it
    float dn = clamp(p.y, 0.0, 4.0);
    diffuseColor.rgb = vec3(0.02);
    nRough = 0.3;
    float run = 0.65 + 0.35 * sin(p.x * 0.06 - uTime * 1.6);
    nEmis += lensLight(vec3(0.62, 0.16, 1.0)) * smoothstep(0.4, 2.2, dn) * 1.7 * run;
  } else {
    // ---- the works: the face a layer turns on, a ribbed moulding with a chrome race let into it and grease on that
    float r = length(p), a = atan(p.y, p.x);
    diffuseColor.rgb = vec3(0.030, 0.028, 0.038) * (0.7 + 0.6 * grit.r);
    nRough = 0.42; nMetal = 0.0;
    vec2 c = abs(fract(p / CELL + 0.5) - 0.5) * CELL;
    float frame = max(c.x, c.y);
    float pocket = 1.0 - smoothstep(37.0, 38.5, frame);
    diffuseColor.rgb *= mix(1.6, 0.8, pocket);
    float rib = every(p.x / 9.0, 0.16) + every(p.y / 9.0, 0.16);
    diffuseColor.rgb *= 1.0 + 0.8 * min(rib, 1.0) * pocket;
    for (int i = 0; i < 3; i++) {
      float R0 = i == 0 ? 30.0 : i == 1 ? 84.0 : 128.0, w = i == 0 ? 7.0 : 4.0;
      float m = band(r - R0, w), e = band(abs(r - R0) - w, 0.5);
      float n = i == 0 ? 24.0 : i == 1 ? 72.0 : 108.0;
      float tooth = every(a / 6.2831853 * n, 0.55);
      vec3 metal = i == 1 ? vec3(0.72, 0.40, 0.14) : vec3(0.62, 0.65, 0.72);
      diffuseColor.rgb = mix(diffuseColor.rgb, metal * mix(0.35, 1.0, tooth), m);
      nMetal = mix(nMetal, 1.0, m); nRough = mix(nRough, 0.16 + 0.2 * grit.r, m);
      nEmis += lensLight(i == 1 ? vec3(1.0, 0.42, 0.08) : vec3(0.62, 0.16, 1.0)) * e * 1.6;
    }
    nEmis += lensLight(vec3(0.62, 0.16, 1.0)) * exp(-(CELL * 0.5 - frame) * 0.5) * 0.35;
  }
  if (kind > 0.5 && kind < 1.5) nEmis += vColor.rgb * vM.z;`;

function skinMaterial(world, geom, mask) {
  const L = world.layers;
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.4, metalness: 0 });
  patchNext(m, {
    per: L.per(mask), key: 'quarterturn', neutral: false,
    vertPars: 'attribute vec4 aM;\nattribute vec4 aU;\nflat varying vec4 vM;\nvarying vec2 vUv2;\nflat varying vec2 vSd;',
    vert: 'vM = aM; vUv2 = aU.xy; vSd = aU.zw;',
    pars: pars(geom), body: BODY.replaceAll('${D}', f1(geom.D)),
  });
  L.extra.push({ mask, mat: m });
  return m;
}

// The sticker's glass, linear. (The neutral three are pale: kept down so the coloured worlds stay the loud ones.)
const GLASS = (st) => (st.mask === M.R ? [0.95, 0.022, 0.03] : st.mask === M.B ? [0.012, 0.15, 0.98] : st.mask === M.X ? [0.42, 0.035, 0.95] : st.color === COLORS.white ? [0.60, 0.58, 0.62] : st.color === 0x3dffb0 ? [0.03, 0.52, 0.24] : [0.80, 0.42, 0.02]);

const SHUT = 2.6; // how wide a cubie's chamfer at a seam is
const DEEP = 0.35; // how far the bed lies under the road's own height

// Draws every cubie. cube: world/twistcube.js's; g: its measures and faceP.
export function nextCubies(cube, g) {
  const { S, H, A, DC, RHO, SIDES, faceP } = g;
  const world = cube.world, K = toys(world);
  const mats = new Map();
  const mat = (mask) => mats.get(mask) || (mats.set(mask, skinMaterial(world, g, mask)), mats.get(mask));
  const V = () => new THREE.Vector3();
  const canon = faceToys(g); // the toys standing on a face, by cell and world: { cell, mask, geo }
  const cell = (c) => (c < 0 ? [-H, -S / 2] : c > 0 ? [S / 2, H] : [-S / 2, S / 2]);
  for (const cubie of cube.cubies) {
    const slot = cubie.slot;
    const G = new Map(), Y = new Map();
    const skin = (m) => G.get(m) || (G.set(m, new ToyGeo()), G.get(m));
    const toy = (m) => Y.get(m) || (Y.set(m, new ToyGeo()), Y.get(m));
    const B = skin(M.ALL);
    for (const st of cubie.stickers) {
      const F = SIDES[st.face];
      const cu = Math.round(slot.dot(F.eu)), cv = Math.round(slot.dot(F.ev));
      const flags = st.hub ? 4 : (st.spoke ? 1 : 0) + (st.gap ? 2 : 0);
      const P = (u, v, h) => faceP(F, u, v, h, V()).toArray();
      const N = (u, v) => { const a = faceP(F, u, v, 0, V()), b = faceP(F, u, v, 1, V()); return b.sub(a).normalize().toArray(); };
      const quad = (Q, u0, v0, u1, v1, h0, h1 = h0) => {
        const C = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
        void h1;
        Q.quad(...C.map(([u, v]) => P(u, v, h0)), C.map(([u, v]) => N(u, v)), C);
      };
      // the moulding stops SHUT short of a seam; toward the cube's own edge it runs on, to its share of the rounding
      const [ru0, ru1] = cell(cu), [rv0, rv1] = cell(cv);
      const u0 = cu < 0 ? -A : ru0 + SHUT, u1 = cu > 0 ? A : ru1 - SHUT, v0 = cv < 0 ? -A : rv0 + SHUT, v1 = cv > 0 ? A : rv1 - SHUT;
      // the sticker sits in from all that
      const IN = 1.6;
      const s0 = cu < 0 ? -A + IN : u0 + IN, s1 = cu > 0 ? A - IN : u1 - IN, t0 = cv < 0 ? -A + IN : v0 + IN, t1 = cv > 0 ? A - IN : v1 - IN;
      B.mat([1, 1, 1], 0.4, 0, 0, SKIN.SHELL, flags);
      quad(B, u0, v0, u1, t0, -DEEP);
      quad(B, u0, t1, u1, v1, -DEEP);
      quad(B, u0, t0, s0, t1, -DEEP);
      quad(B, s1, t0, u1, t1, -DEEP);
      B.mat([1, 1, 1], 0.4, 0, 0, SKIN.BED, flags);
      quad(B, s0, t0, s1, t1, -DEEP);
      // over the cube's edge
      B.mat([1, 1, 1], 0.4, 0, 0, SKIN.SHELL, flags);
      const E = DC / 2;
      for (let k = 0; k < 5; k++) {
        const a = A + ((E - A) * k) / 5, b = A + ((E - A) * (k + 1)) / 5;
        if (cu) quad(B, cu * a, v0, cu * b, v1, -DEEP);
        if (cv) quad(B, u0, cv * a, u1, cv * b, -DEEP);
      }
      // the seams' lips: a chamfer, then down into the light
      B.mat([1, 1, 1], 0.3, 0, 0, SKIN.SEAM, 0);
      const lip = (a, b, inU, sg) => {
        const o = (p, h, out) => P(p[0] + (inU ? sg * out : 0), p[1] + (inU ? 0 : sg * out), h);
        const L1 = Math.hypot(b[0] - a[0], b[1] - a[1]), s = inU ? a[1] : a[0];
        const step = [[0, -DEEP, 0], [SHUT * 0.5, -DEEP - 0.5, 0.6], [SHUT * 0.82, -DEEP - 3.2, 3.4]];
        for (let k = 0; k < 2; k++) {
          const [o0, h0, d0] = step[k], [o1, h1, d1] = step[k + 1];
          B.quad(o(a, h0, o0), o(b, h0, o0), o(b, h1, o1), o(a, h1, o1), N(a[0], a[1]).map((x, q) => x * 0.8 + (inU ? F.eu : F.ev).getComponent(q) * sg * 0.6), [[s, d0], [s + L1, d0], [s + L1, d1], [s, d1]]);
        }
      };
      if (cu >= 0) lip([u0, v0], [u0, v1], true, -1);
      if (cu <= 0) lip([u1, v0], [u1, v1], true, 1);
      if (cv >= 0) lip([u0, v0], [u1, v0], false, -1);
      if (cv <= 0) lip([u0, v1], [u1, v1], false, 1);
      // ---- the sticker: a slab with a lit bevel round it, there in its own lenses
      const Q = skin(st.mask), col = GLASS(st);
      const TOP = 0.2, bv = 0.75;
      Q.mat(col, 0.08, 0, 0, SKIN.GLASS, flags);
      quad(Q, s0 + bv, t0 + bv, s1 - bv, t1 - bv, TOP);
      const X = toy(st.mask);
      X.mat(col, 0.06, 0, st.mask === M.ALL ? 0.22 : 1.15, T.PLASTIC);
      const edge = (a, b, a1, b1, n) => X.quad(P(...a, -DEEP), P(...b, -DEEP), P(...b1, TOP), P(...a1, TOP), N(...a).map((x, q) => x * 0.75 + n.getComponent(q) * 0.66));
      edge([s0, t0], [s1, t0], [s0 + bv, t0 + bv], [s1 - bv, t0 + bv], F.ev.clone().negate());
      edge([s0, t1], [s1, t1], [s0 + bv, t1 - bv], [s1 - bv, t1 - bv], F.ev);
      edge([s0, t0], [s0, t1], [s0 + bv, t0 + bv], [s0 + bv, t1 - bv], F.eu.clone().negate());
      edge([s1, t0], [s1, t1], [s1 - bv, t0 + bv], [s1 - bv, t1 - bv], F.eu);
      // ---- what stands on it
      for (const c of canon) if (c.cu === cu && c.cv === cv) stampToys(toy(c.mask), c.geo, F, H);
    }
    // the rounded corner where three faces meet
    if (slot.x && slot.y && slot.z) {
      B.mat([1, 1, 1], 0.4, 0, 0, SKIN.SHELL, 0);
      const n = 4, at = (i, j) => {
        const a = (i / n) * (Math.PI / 2), b = (j / n) * (Math.PI / 2);
        return [Math.cos(a) * Math.cos(b) * slot.x, Math.sin(a) * slot.y, Math.cos(a) * Math.sin(b) * slot.z];
      };
      const pt = (d) => [slot.x * A + d[0] * (RHO - DEEP), slot.y * A + d[1] * (RHO - DEEP), slot.z * A + d[2] * (RHO - DEEP)];
      for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
        const q = [at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j)];
        // (far from any road or sticker as far as the skin knows)
        B.quad(...q.map(pt), q, [[3e3, 3e3], [3e3, 3e3 + 1], [3e3 + 1, 3e3 + 1], [3e3 + 1, 3e3]]);
      }
    }
    // the walls it turns against: the outline of the cubie there, rounded where the cube is
    for (const [a, b, c] of [['x', 'y', 'z'], ['y', 'z', 'x'], ['z', 'x', 'y']]) for (const s of [-1, 1]) {
      if (slot[a] === s) continue;
      const at = slot[a] * S + s * (S / 2 - SHUT * 0.82);
      const [b0, b1] = cell(slot[b]), [c0, c1] = cell(slot[c]);
      const pts = [];
      for (const [sb, sc] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) {
        const y = sb > 0 ? b1 : b0, z = sc > 0 ? c1 : c0;
        const ob = slot[b] === sb, oc = slot[c] === sc;
        if (ob && oc) {
          const from = sb * sc > 0 ? 0 : 1;
          for (let k = 0; k <= 4; k++) {
            const w = ((from ? 4 - k : k) / 4) * (Math.PI / 2);
            pts.push([sb * (A + Math.cos(w) * (RHO - DEEP)), sc * (A + Math.sin(w) * (RHO - DEEP))]);
          }
        } else pts.push([y - sb * (ob ? DEEP : 2), z - sc * (oc ? DEEP : 2)]);
      }
      const n = [0, 0, 0], ia = { x: 0, y: 1, z: 2 };
      n[ia[a]] = s;
      const p3 = ([y, z]) => { const o = [0, 0, 0]; o[ia[a]] = at; o[ia[b]] = y; o[ia[c]] = z; return o; };
      B.mat([1, 1, 1], 0.4, 0, 0, SKIN.WORKS, 0);
      for (let k = 1; k < pts.length - 1; k++) B.tri(p3(pts[0]), p3(pts[k]), p3(pts[k + 1]), n, [pts[0], pts[k], pts[k + 1]]);
      // a chrome boss on the middle one, where the spindle goes in
      if (!slot[b] && !slot[c]) {
        const Z = toy(M.ALL);
        Z.mat(PAINT.chrome, 0.12, 1, 0, T.METAL);
        Z.lathe(p3([0, 0]), [[23, 0], [23, 1.6], [21, 2.4], [12, 2.4], [10, 1.2], [0, 1.2]], { axis: n, n: 28 });
      }
    }
    for (const [mask, Q] of G) {
      if (!Q.n) continue;
      const o = new THREE.Mesh(Q.buffer(), mat(mask));
      o.receiveShadow = true;
      if (mask === M.ALL) {
        o.castShadow = true;
        o.userData.mask = mask;
        (world.layers.meshes || K.loose).push(o);
      }
      cubie.group.add(o);
    }
    for (const [mask, Q] of Y) if (Q.n) cubie.group.add(K.fromGeo ? K.fromGeo(mask, Q) : asMesh(K, mask, Q));
    cube.root.add(cubie.group);
  }
}
const asMesh = (K, mask, Q) => {
  const o = K.mesh(mask, () => {});
  o.geometry.dispose();
  o.geometry = Q.buffer();
  return o;
};

// ------------------------------------------------------------------ the frame that doesn't turn
const HOT = (c) => (c === COLORS.red ? [1, 0.07, 0.04] : c === COLORS.blue ? [0.03, 0.34, 1] : [1, 0.56, 0.06]);
// One length of guard rail: a moulded barrier with a coping and a slot of light, the shape the physics bumps you off.
export function nextRail(G, path, i, side, color) {
  const j = path.wrap(i + 1), hw = path.halfW, V = () => new THREE.Vector3();
  const P = (k, lat, y) => path.wpoint(k, side * (hw + lat), y, V()).toArray();
  const strip = (l0, y0, l1, y1) => { const w = Math.hypot(l1 - l0, y1 - y0), u = i * path.ds; G.quad(P(i, l0, y0), P(j, l0, y0), P(j, l1, y1), P(i, l1, y1), null, [[u, 0], [u + path.ds, 0], [u + path.ds, w], [u, w]]); };
  const col = HOT(color), gold = color !== COLORS.red && color !== COLORS.blue;
  const long = Math.floor(i / 5) % 2 === 0;
  // (the frame shows through both lenses, so its plates are nobody's colour: the slot of light says which side it is)
  G.mat(long ? (gold ? PAINT.yellow : [0.045, 0.045, 0.055]) : gold ? PAINT.black : PAINT.white, 0.22, 0, 0, T.PLASTIC);
  strip(-0.45, 0.02, -0.12, 0.42);
  G.mat([0.05, 0.05, 0.06], 0.28, 0, 0, T.PLASTIC);
  strip(-0.12, 0.42, 0.06, 0.62);
  strip(0.1, 0.86, 0.14, 1.12);
  strip(0.72, 0.0, 0.62, 1.12);
  G.mat(PAINT.chrome, 0.18, 1, 0, T.METAL);
  strip(0.14, 1.12, 0.24, 1.25);
  strip(0.24, 1.25, 0.52, 1.25);
  strip(0.52, 1.25, 0.62, 1.12);
  G.mat(col, 0.3, 0, 2.2, T.LAMP);
  strip(0.09, 0.62, 0.1, 0.86);
  if (i % 4 === 0) {
    G.mat(PAINT.steel, 0.3, 1, 0, T.METAL);
    G.beam(P(i, 0.72, 0), P(i, 0.66, 1.2), 0.16);
  }
}
// A fast line's own deck, laid over the cube while it's open: a yellow toy ramp with arrows of light running down it.
export function nextExpress(G, p) {
  const V = () => new THREE.Vector3(), hw = p.halfW;
  const P = (i, lat, y) => p.wpoint(i, lat, y, V()).toArray();
  const strip = (i, l0, y0, l1, y1, uv = null) => G.quad(P(i, l0, y0), P(i + 1, l0, y0), P(i + 1, l1, y1), P(i, l1, y1), null, uv);
  for (let i = 0; i < p.N - 1; i++) {
    const u = i * p.ds, uv = [[u, -hw], [u + p.ds, -hw], [u + p.ds, hw], [u, hw]];
    // boards of dark lacquer, two tones, a groove down each lane and a brass inlay
    G.mat(i % 2 ? [0.085, 0.060, 0.030] : [0.040, 0.031, 0.022], i % 2 ? 0.16 : 0.34, 0, 0, T.PLASTIC, 0.3);
    strip(i, -hw + 0.9, 0.34, hw - 0.9, 0.34, uv);
    G.mat(PAINT.brass, 0.2, 1, 0, T.METAL);
    for (const l of [-hw * 0.62, hw * 0.62]) strip(i, l - 0.09, 0.352, l + 0.09, 0.352, uv);
    for (const s of [-1, 1]) {
      G.mat(Math.floor(i / 2) % 2 ? PAINT.yellow : PAINT.black, 0.2, 0, 0, T.PLASTIC);
      strip(i, s * (hw - 0.9), 0.35, s * hw, 0.42);
      strip(i, s * hw, 0.42, s * (hw + 0.25), 0.0);
      G.mat([1, 0.56, 0.06], 0.3, 0, 2.0, T.LAMP);
      strip(i, s * (hw - 1.15), 0.36, s * (hw - 0.92), 0.36);
    }
    if (i % 6 === 0 && i < p.N - 3) {
      const Q = (q, lat) => p.wpoint(i + Math.floor(q), lat, 0.37, V()).lerp(p.wpoint(i + Math.floor(q) + 1, lat, 0.37, V()), q % 1).toArray();
      for (const [q0, q1, k] of [[0, 0.12, 0.9], [0.28, 0.42, 1.3], [0.6, 0.88, 1.8]]) {
        G.mat([1, 0.56, 0.06], 0.3, 0, k, T.LAMP);
        for (const s of [-1, 1]) G.quad(Q(q0, s * 3.2), Q(q0 + 1, 0), Q(q1 + 1, 0), Q(q1, s * 3.2));
      }
    }
  }
}
// The gantry that says the road ahead is shut: a lit cross over each lane, arrows to the fast line.
export function nextShutSign(G, main, i0) {
  const mh = main.halfW, TOP = 10, V = () => new THREE.Vector3();
  const P = (lat, y, f = 0) => { const a = main.wpoint(i0, lat, y, V()); if (f) a.addScaledVector(main.wpoint(main.wrap(i0 + 1), lat, y, V()).sub(a).normalize(), f); return a.toArray(); };
  for (const lat of [-mh - 1.2, mh + 1.2]) {
    G.mat(PAINT.black, 0.3, 0, 0, T.PLASTIC);
    G.beam(P(lat, 0), P(lat, TOP), 0.45);
    G.mat(PAINT.yellow, 0.2, 0, 0, T.PLASTIC);
    for (const y of [1.2, 3.8, 6.4]) G.beam(P(lat, y), P(lat, y + 1.3), 0.5);
  }
  G.mat(PAINT.yellow, 0.2, 0, 0, T.PLASTIC);
  G.beam(P(-mh - 2, TOP + 0.2), P(mh + 13, TOP + 0.2), 0.55, 0.5);
  for (const c of [-mh / 2, mh / 2]) {
    G.mat(PAINT.black, 0.3, 0, 0, T.PLASTIC);
    G.beam(P(c, TOP - 8.6, 0.35), P(c, TOP - 0.6, 0.35), 4.2, 0.18);
    G.mat([1, 0.07, 0.05], 0.3, 0, 2.2, T.LAMP);
    for (const s of [-1, 1]) G.beam(P(c - 2.9, TOP - 4.6 + s * 2.9), P(c + 2.9, TOP - 4.6 - s * 2.9), 0.42, 0.14);
  }
  G.mat(PAINT.black, 0.3, 0, 0, T.PLASTIC);
  G.beam(P(mh + 1.8, TOP - 2.2, 0.35), P(mh + 13, TOP - 2.2, 0.35), 2.3, 0.18);
  G.mat([1, 0.56, 0.06], 0.3, 0, 2.2, T.LAMP);
  for (let a = 0; a < 3; a++) for (const s of [-1, 1]) {
    const l = mh + 2.6 + a * 3.4;
    G.quad(P(l, TOP - 2.2 + s * 1.7), P(l + 1.3, TOP - 2.2 + s * 1.7), P(l + 3, TOP - 2.2), P(l + 1.7, TOP - 2.2));
  }
}
// One length of a plank bridge: two boards, with a lit cord down each side.
export function nextPlank(G, main, i, pw, n) {
  const j = main.wrap(i + 1), V = () => new THREE.Vector3();
  const mid = (k, lat, y) => main.wpoint(k, lat, y, V());
  for (const t of [0.26, 0.76]) {
    const a = mid(i, -pw, 0.26).lerp(mid(j, -pw, 0.26), t), b = mid(i, pw, 0.26).lerp(mid(j, pw, 0.26), t);
    G.mat([0.42, 0.2, 0.07], 0.34, 0, 0, T.WOOD, (n * 0.37 + t) % 1);
    G.beam(b.toArray(), a.toArray(), main.ds * 0.23, 0.15);
  }
  for (const s of [-1, 1]) {
    G.mat([1, 0.56, 0.06], 0.3, 0, 2.0, T.LAMP);
    G.quad(mid(i, s * pw, 0.45).toArray(), mid(j, s * pw, 0.45).toArray(), mid(j, s * (pw - 0.35), 0.45).toArray(), mid(i, s * (pw - 0.35), 0.45).toArray());
  }
}
// A lens boost: three solid arrows of light set in the road.
export const nextPad = (world, m, i, w, mask) => toys(world).mesh(mask, (G, L) => {
  const V = () => new THREE.Vector3();
  for (let k = 0; k < 3; k++) {
    const i0 = m.wrap(i + k * 2);
    // (between the road's own points too: q a fraction along from the arrow's foot)
    const P = (q, la, h) => { const n = Math.floor(q); return m.wpoint(m.wrap(i0 + n), la, h, V()).lerp(m.wpoint(m.wrap(i0 + n + 1), la, h, V()), q - n).toArray(); };
    const arrow = (q0, q1, g, h) => { for (const s of [-1, 1]) G.quad(P(q0, s * (w - g), h), P(q0 + 1, 0, h), P(q1 + 1, 0, h), P(q1, s * (w - g), h)); };
    G.mat(L.deep, 0.14, 0, 0, T.PLASTIC);
    arrow(-0.1, 1.02, -0.25, 0.25);
    G.mat(L.light, 0.3, 0, 2.2, T.LAMP);
    arrow(0.62, 0.84, 0, 0.28);
    G.mat(L.light, 0.3, 0, 1.0, T.LAMP);
    arrow(0.08, 0.2, 0, 0.28);
    arrow(0.36, 0.48, 0, 0.28);
  }
}, { shadow: false });
// A group of frame pieces: draw is a list of (G) => ...
export const nextFrame = (world, draw, parent) => {
  if (draw.length) parent.add(toys(world).mesh(M.ALL, (G) => draw.forEach((f) => f(G))));
  return parent;
};

// Wood seen from across a room: its grain drawn k times as big, from vertex n on.
const broad = (G, n, k) => { for (let i = n; i < G.n; i++) { G.a[i * 17 + 13] *= k; G.a[i * 17 + 14] *= k; } };

// ------------------------------------------------------------------ the stand, and the song written round its foot
const NOTE = { U: PAINT.white, F: PAINT.cherry, D: PAINT.violet, B: PAINT.cobalt, L: PAINT.yellow, R: PAINT.mint };
export function nextStand(world, { H, STAND, SONG }) {
  const K = toys(world), G = K.g(M.ALL, 0, 0);
  const y0 = -H - STAND;
  // turned wood: a cup under the cube, a neck, a bead, a wide foot with brass let into it
  const n0 = G.n;
  G.mat([0.34, 0.14, 0.05], 0.16, 0, 0, T.WOOD, 0.3);
  G.lathe([0, y0, 0], [[121, 0], [122, 3], [119, 6], [112, 7.5], [70, 11], [44, 17], [30, 26], [24, 36], [23, 42], [29, 46], [31, 49], [29, 52], [23, 55], [26, 61], [40, 66.5], [60, STAND - 1.2]], { n: 64 });
  broad(G, n0, 0.09);
  G.mat(PAINT.brass, 0.16, 1, 0, T.METAL);
  G.lathe([0, y0, 0], [[123.4, 2.2], [124.2, 3.6], [123, 5]], { n: 64 });
  G.lathe([0, y0, 0], [[32, 47.6], [33, 49], [32, 50.4]], { n: 40 });
  // the ring: a tray of enamel keys, one for each turn of the song, long for a turn the other way
  G.mat([0.05, 0.018, 0.008], 0.3, 0, 0, T.WOOD, 0.7);
  G.lathe([0, y0, 0], [[124, 0], [124, 2.2], [156, 2.2], [158, 1.2], [158, 0]], { n: 72, smooth: false });
  G.mat(PAINT.brass, 0.2, 1, 0, T.METAL);
  G.lathe([0, y0, 0], [[156.5, 2.2], [156.8, 2.9], [158.2, 2.7], [158.4, 0]], { n: 72 });
  SONG.forEach((name, k) => {
    const a = (k / SONG.length) * Math.PI * 2, back = name.endsWith("'"), r = back ? 146 : 141, len = back ? 16 : 9;
    G.mat(NOTE[name[0]], 0.12, 0, 0.12, T.PLASTIC);
    G.box(Math.cos(a) * r, y0 + 3.2, Math.sin(a) * r, len, 2.4, 11, -a, 0.7);
  });
  // the lamp that stands at the turn that's next
  const lamp = K.mesh(M.ALL, (Q) => {
    Q.mat(PAINT.brass, 0.15, 1, 0, T.METAL);
    Q.lathe([0, -4.6, 0], [[4.6, 0], [4.6, 1], [1.2, 2.2], [1, 4.5], [2.4, 5.4]], { n: 20 });
    Q.mat([1, 0.6, 0.12], 0.1, 0, 2.2, T.LAMP);
    Q.sphere(0, 4, 0, 4, 20);
  });
  const put = (k) => { const a = (k / SONG.length) * Math.PI * 2; lamp.position.set(Math.cos(a) * 132, y0 + 7, Math.sin(a) * 132); };
  put(0);
  world.group.add(lamp);
  world.songLamp = put;
}

// The room goes round the cube, not the flat road the physics drives: it's hung in the drawn world (which is what turns
// under the car as it goes over an edge, curved.js), its shelf under the stand.
function env(e, world) {
  const before = new Set(e.group.children);
  roomEnv(e, world, 'shelf', { top: false });
  const P = world.roomPlan, y = -world.def.qt.H - 70;
  const holder = new THREE.Group();
  for (const o of e.group.children.filter((c) => !before.has(c))) holder.add(o);
  for (const R of holder.children) R.position.set(-P.at[0] * P.k, y - P.S.drop * P.k, -P.at[1] * P.k);
  // the shelf itself
  const wall = (1300 + P.at[1]) * P.k; // how far behind the cube the wall is
  const shelf = toys(world).mesh(M.ALL, (G) => {
    G.mat([0.30, 0.125, 0.045], 0.24, 0, 0, T.WOOD, 0.15);
    G.box(0, y - 16, (300 - wall) / 2, 1500, 32, wall + 300, 0, 4);
    broad(G, 0, 0.07);
    G.mat(PAINT.brass, 0.2, 1, 0, T.METAL);
    G.box(0, y - 16, 300.5, 1496, 5, 2, 0, 0.6);
  }, { shadow: false });
  holder.add(shelf);
  world.group.add(holder);
  e.roomHolder = holder;
}
const _q = new THREE.Quaternion();
function envUpdate(e) {
  // the sky outside turns with the room
  const g = e.world.group;
  g.updateMatrixWorld();
  g.getWorldQuaternion(_q);
  NEXT.uSunDir.value.copy(e.sunDir).applyQuaternion(_q);
  NEXT.uMoonDir.value.copy(e.moonDir).applyQuaternion(_q);
}

export default { ...TOYBOX('shelf'), env, envUpdate };
