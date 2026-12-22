// MÖBIUS STRIP in NEXT GEN (what each entry does: next/courses.js). The course's one idea is a ribbon with a half twist,
// and here the ribbon is a real one: satin, with an edge of light. The road is woven from it, the gates and the stitching
// beside the road are cut from it, great loops of it hang over (and under) each lobe, a band of it goes round the horizon
// with seven half twists, and a ∞ of it stands ahead of the line. There's no ground. The sky is the same below as above,
// and every tower on the skyline has its twin hanging from its foot, so neither side of the strip is the underside.
//
// (How the strip is drawn turned over: world/mobius.js. What's built here on the wings and in the sky is placed where it's
// drawn; what's built round the twist is laid out on the flat course, in the layers' batches, and bent with it.)

import * as THREE from '../../../vendor/three.js';
import { M } from '../../world/shift.js';
import { mulberry32 } from '../../core/util.js';
import { NEXT, KIND, patchNext } from '../shade.js';
import { Geo, STRIDE, LOOK, redTower, blueTower, arr, sub, norm, cross } from '../geo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const UP = V(0, 1, 0);
const TAU = Math.PI * 2;

// ------------------------------------------------------------------ satin
// The sheen: bands that run the length of the ribbon and slide across it as it turns to you.
const SHEEN = `
  float sheen(float f, float along, float across, float facing){
    return 6.0 * f + 3.2 * facing + across * 1.9 + along * 0.06 + 0.9 * sin(along * 0.09 + across * 2.3 + uTime * 0.4) - uTime * 0.4;
  }
  // red, magenta, violet, blue
  vec3 silk(float k){
    vec3 c = mix(vec3(1.0, 0.055, 0.03), vec3(0.80, 0.03, 0.42), smoothstep(0.05, 0.42, k));
    c = mix(c, vec3(0.26, 0.06, 1.0), smoothstep(0.38, 0.68, k));
    return mix(c, vec3(0.02, 0.36, 1.0), smoothstep(0.62, 0.95, k));
  }`;
// (aU: metres along, -1..1 across, a phase; aM.z: light, for the ribbon's edges)
const SATIN = {
  red: 'vec3 c = mix(vec3(0.42, 0.004, 0.05), vec3(1.0, 0.03, 0.03), smoothstep(0.0, 0.5, w)); c = mix(c, vec3(1.0, 0.34, 0.05), smoothstep(0.55, 1.0, w));',
  blue: 'vec3 c = mix(vec3(0.05, 0.02, 0.60), vec3(0.01, 0.16, 1.0), smoothstep(0.0, 0.5, w)); c = mix(c, vec3(0.08, 0.75, 1.0), smoothstep(0.55, 1.0, w));',
  all: 'vec3 c = lensLight(silk(clamp(vS.z + (w - 0.5) * 0.45, 0.0, 1.0)));',
};
function satinMaterial(L, mask) {
  const wk = mask === M.R ? 'red' : mask === M.B ? 'blue' : 'all';
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.3, metalness: 0.8 });
  patchNext(m, {
    per: L.per(mask), key: `satin${wk}`, neutral: mask === M.ALL,
    vertPars: 'attribute vec4 aM;\nattribute vec4 aU;\nvarying vec4 vM;\nvarying vec3 vS;', vert: 'vM = aM; vS = aU.xyz;',
    pars: `varying vec4 vM; varying vec3 vS;\n${SHEEN}`,
    body: `
      if (vM.z > 0.0) { nEmis += vColor.rgb * vM.z; diffuseColor.rgb = vec3(0.02); }
      else {
        vec3 E = normalize(cameraPosition - vWP), wn = normalize(vWN);
        float nv = dot(wn, E), f = pow(clamp(1.0 - abs(nv), 0.0, 1.0), 1.5);
        float ph = sheen(f, vS.x, vS.y, nv);
        float w = 0.5 + 0.5 * sin(ph);
        ${SATIN[wk]}
        // threads down its length, a hem along each side
        float fw = fwidth(vS.y * 26.0);
        float thread = mix(0.5 + 0.5 * sin(vS.y * 163.0), 0.5, smoothstep(0.25, 0.6, fw));
        float hem = smoothstep(0.80, 0.82, abs(vS.y)) * (1.0 - smoothstep(0.95, 0.97, abs(vS.y)));
        diffuseColor.rgb = c * (0.55 + 0.5 * w) * (0.8 + 0.3 * thread) * (1.0 - 0.45 * hem);
        nRough = 0.24 + 0.16 * thread; nMetal = 0.82;
        // satin's bright fold, sliding across as the ribbon turns to you
        float c0 = clamp(1.9 * nv  - 0.7 + 0.4 * sin(vS.x * 0.06), -0.8, 0.8);
        float fold = exp(-(vS.y - c0) * (vS.y - c0) * 17.0);
        nEmis += c * (0.04 + 0.30 * f * w + 0.08 * w + 0.55 * fold * (0.3 + 0.7 * w));
      }`,
  });
  L.extra.push({ mask, mat: m });
  return m;
}

// A ribbon through n + 1 stations: at(k) gives { c, d } in the world, c its middle and d half its width. Two faces a little
// apart, and a strip of light let into each edge. `phase`: a number, or (k) => one, for satin's colour from red to blue.
function ribbon(G, n, at, { thick = 0.09, light = [1, 1, 1], glow = 2, phase = 0, edges = true } = {}) {
  const S = [];
  let run = 0;
  for (let k = 0; k <= n; k++) {
    const s = at(k), a = at(k - 0.02), b = at(k + 0.02);
    const t = sub(b.c, a.c);
    if (k) run += Math.hypot(...sub(s.c, S[k - 1].c));
    S.push({ ...s, n: norm(cross(t, s.d)), run });
  }
  const P = (s, e, o) => [0, 1, 2].map((q) => s.c[q] + s.d[q] * e + s.n[q] * o * thick);
  for (let k = 0; k < n; k++) {
    const a = S[k], b = S[k + 1];
    const ph = typeof phase === 'function' ? phase(k) : phase;
    G.mat([1, 1, 1], 0.3, 0.8, 0, KIND.PLAIN, ph);
    for (const o of [1, -1]) {
      const na = a.n.map((x) => x * o), nb = b.n.map((x) => x * o);
      G.quad(P(a, -1, o), P(b, -1, o), P(b, 1, o), P(a, 1, o), [na, nb, nb, na], [[a.run, -1], [b.run, -1], [b.run, 1], [a.run, 1]]);
    }
    if (!edges) continue;
    G.mat(typeof light === 'function' ? light(k) : light, 0.4, 0, glow, KIND.PLAIN, ph);
    for (const e of [-1, 1]) G.quad(P(a, e, -1.6), P(b, e, -1.6), P(b, e, 1.6), P(a, e, 1.6), norm(a.d.map((x) => x * e)));
  }
}
// A Möbius band's stations: centre c, radius R, half width w, in the plane of e1 and e2.
const bandAt = (c, R, w, e1, e2, seg, turns = 0.5, a0 = 0) => {
  const e3 = V(0, 0, 0).crossVectors(e1, e2).normalize();
  return (k) => {
    const t = (k / seg) * TAU, h = t * turns + a0;
    const rad = V(0, 0, 0).addScaledVector(e1, Math.cos(t)).addScaledVector(e2, Math.sin(t));
    return { c: arr(rad.clone().multiplyScalar(R).add(c)), d: arr(rad.multiplyScalar(Math.cos(h)).addScaledVector(e3, Math.sin(h)).multiplyScalar(w)) };
  };
};

// ------------------------------------------------------------------ what's built
function decor(world) {
  const L = world.layers, m = world.main, mob = world.mob;
  const N = m.N, half = N >> 1, hw = m.halfW;
  const right = (i) => V(m.rightX(m.wrap(i)), 0, m.rightZ(m.wrap(i)));
  const along = (i) => V(m.thx[m.wrap(i)], 0, m.thz[m.wrap(i)]);
  const wing = (i) => mob.kind[i] === 0 && m.px[i] > 45;
  // satin's own batches, already where they're drawn
  const bins = new Map();
  const bin = (mask, x, z, roof = false) => {
    const key = `${roof}|${mask}|${Math.floor(x / 260)}|${Math.floor(z / 260)}`;
    if (!bins.has(key)) bins.set(key, Object.assign(new Geo(), { mask, roof }));
    return bins.get(key);
  };
  const RL = LOOK.red.light, BL = LOOK.blue.light;
  const both = (c, n, at, o = {}, share = 0.5) => {
    // half of it the red world's, half the blue's
    const cut = Math.round(n * share);
    ribbon(bin(M.R, c.x, c.z), cut, at, { light: RL, ...o });
    ribbon(bin(M.B, c.x, c.z), n - cut, (k) => at(k + cut), { light: BL, ...o });
  };

  // the side roads, to keep scenery off them (as they're drawn)
  const side = [];
  const t = V(0, 0, 0);
  for (const b of world.paths) if (b !== m) for (let j = 0; j < b.N; j += 2) side.push(...arr(mob.map(t.set(b.px[j], b.py[j], b.pz[j]))), b.halfW);
  const free = (p, r) => {
    for (let k = 0; k < side.length; k += 4) if ((side[k] - p[0]) ** 2 + (side[k + 2] - p[2]) ** 2 < (side[k + 3] + r) ** 2 && Math.abs(side[k + 1] - p[1]) < 16) return false;
    return true;
  };

  // ---- the gates: a ring of ribbon round the whole strip with a half twist in it, red over the top, blue underneath
  // (near the straight, a plain arch over each lap's road, which bend into one ring. Each is bent as its own road is: the
  // tall ones at the barrel's mouth reach up to the other pass, and would be taken for a part of it.)
  const arches = new Map([[M.R, new Geo()], [M.B, new Geo()]]);
  const arch = (i, mask, r, width) => {
    const G = arches.get(mask), n0 = G.n;
    L.g = () => G;
    L.hoop(mask, m.point(m.wrap(i), 0, 0), right(i), UP, r, width, 36, null, Math.PI, 0);
    delete L.g;
    mob.mapGeo(G.a.subarray(n0 * STRIDE), G.n - n0, STRIDE, mob.kind[m.wrap(i)]);
  };
  let g = 0;
  for (let i = 0; i < half; i++) {
    const twist = mob.kind[i] >= 2;
    if (i % (twist ? 22 : 58) !== (twist ? 0 : 20)) continue;
    const c = m.point(i, 0, 0);
    if (wing(i)) {
      g++;
      both(c, 72, bandAt(c, hw + 8 + (g % 3) * 2.5, 2.5, right(i), UP, 72, 0.5, g % 2 ? 0 : Math.PI / 2), { thick: 0.16 });
      if (g % 2) {
        const c2 = m.point(m.wrap(i + 6), 0, 0);
        both(c2, 56, bandAt(c2, hw + 4, 1.0, right(i + 6), UP, 56, 0.5, Math.PI / 2), { thick: 0.12 });
      }
      continue;
    }
    arch(i, M.R, hw + (twist ? 5 : 7), twist ? 1.0 : 2.2);
    arch(i + half, M.B, hw + (twist ? 5 : 7), twist ? 1.0 : 2.2);
  }

  // ---- the corkscrew: a rifled barrel round the twist. Slats and lit rails laid straight along the road, which bend into
  // helices as it turns over; the sky shows between them.
  for (const [base, mask, K] of [[0, M.R, LOOK.red], [half, M.B, LOOK.blue]]) {
    let i0 = -1, i1 = -1;
    for (let i = 0; i < half; i++) if (mob.kind[i + base] >= 2) (i0 = i0 < 0 ? i + base : i0), (i1 = i + base);
    if (i0 < 0) continue;
    const r = hw + 4.6;
    const at = (i, a, rr) => arr(m.point(m.wrap(i), Math.cos(a) * rr, Math.sin(a) * rr));
    const mid = m.point(i0, 0, 0), G = L.g(mask, mid.x, mid.z);
    for (let k = 0; k < 5; k++) {
      const a = ((k + 0.5) / 5) * Math.PI, wide = 0.17;
      for (let i = i0; i < i1; i++) {
        const nn = [0, 1].map((e) => norm(sub(at(i + e, a, r - 1), at(i + e, a, r))));
        G.mat(K.skin.map((x) => x * 3), 0.24, 0.8, 0, KIND.PANEL, k * 0.21);
        const u = (i - i0) * m.ds;
        const slat = (rr, s) => G.quad(at(i, a - wide, rr), at(i + 1, a - wide, rr), at(i + 1, a + wide, rr), at(i, a + wide, rr), nn[0].map((x) => x * s), [[u, 0], [u + m.ds, 0], [u + m.ds, 4.8], [u, 4.8]]);
        slat(r, 1);
        slat(r + 0.35, -1);
        G.mat(K.light, 0.4, 0, 2.3);
        for (const s of [-1, 1]) G.quad(at(i, a + s * wide, r - 0.08), at(i + 1, a + s * wide, r - 0.08), at(i + 1, a + s * wide, r + 0.42), at(i, a + s * wide, r + 0.42));
      }
    }
    // a bell mouth at each end
    for (const [i, d] of [[i0, -1], [i1, 1]]) for (let k = 1; k <= 3; k++) arch(i + d * k * 5, mask, r + k * k * 1.3, 0.8);
  }

  // ---- stitches: a ribbon each side of the road that weaves up through the strip's plane and down again, turning as it
  // goes, red where it's over this side and blue where it's under
  for (const s of [-1, 1]) {
    const st = (i) => {
      const ph = i * 0.085 + (s > 0 ? 0 : Math.PI);
      const i0 = Math.floor(i), q = i - i0;
      const p = m.point(m.wrap(i0), s * (hw + 13), 0).lerp(m.point(m.wrap(i0 + 1), s * (hw + 13), 0), q);
      p.y += Math.sin(ph) * 7.5;
      return { c: arr(p), d: arr(right(i0).multiplyScalar(Math.cos(ph / 2)).addScaledVector(UP, Math.sin(ph / 2)).multiplyScalar(1.5)) };
    };
    const every = Math.PI / 0.085; // samples to a stitch
    for (let j = 0; j < half / every; j++) {
      const a = (j + (s > 0 ? 0 : 1)) * every - (s > 0 ? 0 : every), b = a + every;
      if (a < 1 || b > half - 3 || !wing(Math.floor(a)) || !wing(Math.floor(b))) continue;
      if (Math.sin(a * 0.021 + (s > 0 ? 0 : 2.2)) < -0.35) continue;
      if ([0, 0.25, 0.5, 0.75, 1].some((q) => !free(st(a + (b - a) * q).c, 6))) continue;
      const over = st((a + b) / 2).c[1] > m.py[m.wrap(Math.round((a + b) / 2))];
      const c = st(a).c;
      ribbon(bin(over ? M.R : M.B, c[0], c[2]), 18, (k) => st(a + ((b - a) * k) / 18), { light: over ? RL : BL, thick: 0.08 });
    }
  }

  // ---- the strip itself, as sculpture: great loops hung over each side of the lobe, small ones along the road
  let cx = 0, cz = 0;
  for (let i = 0; i < half; i++) (cx += m.px[i] / half), (cz += m.pz[i] / half);
  for (const s of [1, -1]) {
    const c = V(cx, 66 * s, cz);
    both(c, 128, bandAt(c, 46, 14, V(1, 0, 0), V(0, 0.42 * s, 0.91).normalize(), 128), { thick: 0.5 });
    both(c, 128, bandAt(c, 80, 5, V(0, 0, 1), V(0.9, 0.44 * s, 0).normalize(), 128), { thick: 0.35 });
  }
  // (the same draws from the course's dice as CLASSIC's, so what's laid out after them is laid out the same)
  const rng = world.rng;
  for (let i = 40; i < N; i += 96) {
    if (mob.kind[m.wrap(i)] >= 2) continue;
    const sd = (Math.floor(i / 96) % 2 ? 1 : -1) * (i < half ? 1 : -1);
    const c = m.point(i, sd * (hw + 30 + rng() * 10), 14 + rng() * 10);
    if (Math.abs(c.x) < 30) continue;
    const a = rng() * Math.PI;
    mob.map(c);
    both(c, 56, bandAt(c, 9, 3, V(Math.cos(a), 0, Math.sin(a)), UP, 56), { thick: 0.18 });
  }

  // ---- streamers: long ribbons flying over the course, and the same again under it, turning over once on their way
  for (let k = 0; k < 10; k++) {
    const y = k % 2 ? -1 : 1, red = (k >> 1) % 2 === 0, a = k * 0.63 + 0.2, len = 1150 + (k % 3) * 260;
    const off = ((k >> 1) - 2) * 210, dx = Math.sin(a), dz = Math.cos(a), lift = 150 + (k % 5) * 34;
    const st = (q) => {
      const u = q / 90 - 0.5, sway = Math.sin(u * 5 + k) * 70, tw = u * Math.PI * 1.5 + k;
      const c = [cx + dx * u * len + dz * (off + sway), y * (lift + 60 * Math.sin(u * 4 + k * 2) - 220 * u * u), cz + dz * u * len - dx * (off + sway)];
      const w = 0.4 + 15 * Math.max(0, 1 - (2 * u) ** 6);
      return { c, d: [dz * Math.cos(tw) * w, Math.sin(tw) * w, -dx * Math.cos(tw) * w] };
    };
    ribbon(bin(red ? M.R : M.B, cx, cz, true), 90, st, { light: red ? RL : BL, thick: 0.4, glow: 1.8 });
  }

  // ---- the skyline: towers of both worlds, each with its twin hanging from its foot, so there's one for each side
  const rnd = mulberry32(4242);
  let R = 0;
  for (let i = 0; i < half; i += 4) R = Math.max(R, Math.hypot(m.px[i] - cx, m.pz[i] - cz));
  const { sun, moon } = skyDirs(world);
  const solid = new Map([[M.R, []], [M.B, []]]);
  for (let k = 0; k < 46; k++) {
    const a = (k / 46) * TAU + rnd() * 0.07, rr = R + 150 + rnd() * 520;
    const h = 46 + rnd() ** 2 * 170, w = 17 + rnd() * 17, dice = rnd(), yaw = rnd() * 3, seed = rnd();
    const d = V(Math.sin(a), 0, Math.cos(a)), qs = d.dot(sun), qm = d.dot(moon);
    if (qs > 0.955 || qm > 0.955) continue;
    const red = qs - qm + (dice - 0.5) * 0.9 > 0;
    const x = cx + d.x * rr, z = cz + d.z * rr;
    const G = new Geo();
    (red ? redTower : blueTower)(G, x, 1.5, z, w, h, w, yaw, seed);
    // the collar the two are joined at
    const K = red ? LOOK.red : LOOK.blue;
    G.mat(K.trim, 0.3, 0.95);
    G.box(x, 0.75, z, w * 1.4, 1.5, w * 1.4, yaw, 0.4);
    G.mat(K.light, 0.4, 0, 1.6);
    G.box(x, 0.75, z, w * 1.42, 0.35, w * 1.42, yaw, 0.02);
    const n = G.n, a0 = G.a.slice(0, n * STRIDE);
    for (let q = 0; q < n; q += 3) for (const e of [0, 2, 1]) {
      const o = (q + e) * STRIDE;
      G.mat([a0[o + 6], a0[o + 7], a0[o + 8]], a0[o + 9], a0[o + 10], a0[o + 11], a0[o + 12], a0[o + 15], a0[o + 16]);
      G.v([a0[o], -a0[o + 1], a0[o + 2]], [a0[o + 3], -a0[o + 4], a0[o + 5]], a0[o + 13], a0[o + 14]);
    }
    solid.get(red ? M.R : M.B).push(G);
  }
  const put = (G, mask, mat) => {
    const o = new THREE.Mesh(G.buffer(), mat);
    o.userData.mask = mask;
    o.castShadow = o.receiveShadow = true;
    o.matrixAutoUpdate = false;
    L.group.add(o);
    return o;
  };
  for (const [mask, list] of solid) for (const G of list) put(G, mask, L.mat(mask)).castShadow = false;
  for (const [mask, G] of arches) put(G, mask, L.mat(mask));
  const mats = new Map();
  for (const G of bins.values()) {
    if (!G.n) continue;
    if (!mats.has(G.mask)) mats.set(G.mask, satinMaterial(L, G.mask));
    put(G, G.mask, mats.get(G.mask)).userData.roof = G.roof; // (streamers stay off the mini map)
  }
  runners(world);
}

// ------------------------------------------------------------------ lights on the edge
// The strip has one edge, and a string of lights runs it: along one side of the top, over in the twist, along the
// underside and back, red on the red side and blue on the blue.
function runners(world) {
  const m = world.main, mob = world.mob, L = world.layers, N = m.N, half = N >> 1, hw = m.halfW, n = 26;
  const pod = (mask, K) => L.piece(mask, (G) => {
    G.mat(K.trim, 0.2, 1);
    G.box(0, 0, 0, 0.42, 0.3, 1.8, 0, 0.12);
    G.mat(K.hot, 0.4, 0, 4);
    G.prism(0, 0, [[0.2, 0], [0, 0.9], [-0.2, 0], [0, -6.5]], 0.0, 0.2, {});
  });
  const src = [pod(M.R, LOOK.red), pod(M.B, LOOK.blue)];
  const list = [];
  for (let k = 0; k < n * 2; k++) {
    const o = new THREE.Mesh(src[0].geometry, src[0].material);
    list.push(o);
    L.group.add(o);
  }
  const p = V(0, 0, 0), q = V(0, 0, 0), yq = new THREE.Quaternion();
  world.animated.push((t) => {
    for (let k = 0; k < list.length; k++) {
      const s = k < n ? 1 : -1, o = list[k];
      const f = ((k % n) / n) * N + (t * 150) / m.ds + (s > 0 ? 0 : N / (2 * n)), i = Math.floor(f) % N;
      if (!(o.visible = !!m.mask[i])) continue;
      m.point(i, s * (hw + 0.42), 1.42, p);
      m.point(m.wrap(i + 1), s * (hw + 0.42), 1.42, q);
      p.lerp(q, f - Math.floor(f));
      const S = src[i >= half ? 1 : 0];
      o.geometry = S.geometry;
      o.material = S.material;
      mob.map(p, o.position);
      yq.setFromAxisAngle(UP, Math.atan2(m.thx[i], m.thz[i]));
      o.quaternion.copy(mob.turn()).multiply(yq);
    }
  });
}

// ------------------------------------------------------------------ the space round it
// The sun and the moon stand on the horizon, where both sides of the strip can see them.
function skyDirs(world) {
  const m = world.main, yaw0 = Math.atan2(m.thx[0], m.thz[0]);
  const dir = (yaw, el) => V(Math.sin(yaw) * Math.cos(el), Math.sin(el), Math.cos(yaw) * Math.cos(el));
  return { sun: dir(yaw0 + 0.42, 0.05), moon: dir(yaw0 - 0.44, 0.09) };
}

function env(E, world) {
  const L = world.layers, m = world.main;
  const { sun, moon } = skyDirs(world);
  E.sunDir.copy(sun);
  E.moonDir.copy(moon);
  NEXT.uSunDir.value.copy(sun);
  NEXT.uMoonDir.value.copy(moon);
  // no ground, and air as clear below as above
  E.group.remove(E.floor);
  NEXT.uFloorY.value = -1e4;
  NEXT.uHaze.value = E.haze = 0.0019;
  // the sky, the same under the horizon as over it (the sun and the moon stay whole)
  const S = E.sky.material;
  S.fragmentShader = S.fragmentShader
    .replace('vec3 d = normalize(vD);', 'vec3 d0 = normalize(vD); vec3 d = vec3(d0.x, abs(d0.y), d0.z);')
    .replace('float s = dot(d, uSunDir);', 'float s = dot(d0, uSunDir);')
    .replace('float sy = (d.y - uSunDir.y)', 'float sy = (d0.y - uSunDir.y)')
    .replace('d.y * 6.5', 'd0.y * 6.5')
    .replace('float m = dot(d, uMoonDir);', 'float m = dot(d0, uMoonDir);')
    .replace('vec2(dot(d, mx), dot(d, my))', 'vec2(dot(d0, mx), dot(d0, my))');
  // (and the reflections are of that sky)
  E.bake = (app) => {
    if (E.envs) return;
    const scene = new THREE.Scene(), dome = new THREE.Mesh(new THREE.SphereGeometry(100, 32, 16), S);
    scene.add(dome);
    const keep = [NEXT.uSunW.value, NEXT.uMoonW.value];
    E.envs = {};
    for (const [mode, a, b] of [[1, 1, 1], [2, 1, 0], [4, 0, 1]]) {
      [NEXT.uSunW.value, NEXT.uMoonW.value] = [a, b];
      E.envs[mode] = app.pmrem.fromScene(scene, 0.015, 0.1, 500);
    }
    [NEXT.uSunW.value, NEXT.uMoonW.value] = keep;
    dome.geometry.dispose();
  };

  // ---- the horizon: a band with seven half twists, one side and one edge, like the road
  const mat = satinMaterial(L, M.ALL);
  const mesh = (G) => {
    const o = new THREE.Mesh(G.buffer(), mat);
    o.frustumCulled = false;
    E.group.add(o);
    return o;
  };
  const w = [1, 0.8, 1];
  const G = new Geo();
  const ring = bandAt(V(0, 0, 0), 1350, 58, V(1, 0, 0), V(0, 0, 1), 260, 3.5);
  ribbon(G, 260, ring, { thick: 3, light: w, glow: 1.6, phase: (k) => 0.5 + 0.5 * Math.sin((k / 260) * TAU) });
  E.band = mesh(G);
  // ---- the ∞, dead ahead as you come up the twist straight: one loop red, one blue
  const G2 = new Geo();
  const big = 560, at = (k) => {
    const t = (k / 240) * TAU, d = 1 + Math.sin(t) ** 2;
    return V((big * Math.cos(t)) / d, (big * Math.sin(t) * Math.cos(t)) / d, 70 * Math.sin(t));
  };
  ribbon(G2, 240, (k) => {
    const c = at(k), tg = at(k + 0.02).sub(c).normalize(), t = (k / 240) * TAU;
    return { c: arr(c), d: arr(V(-tg.y, tg.x, 0).normalize().multiplyScalar(Math.cos(t / 2)).addScaledVector(V(0, 0, 1), Math.sin(t / 2)).multiplyScalar(50)) };
  }, { thick: 3, light: w, glow: 1.8, phase: (k) => 0.5 - 0.5 * Math.cos(((k + 0.5) / 240) * TAU) });
  E.sign = mesh(G2);
  E.ahead = V(m.thx[0], 0, m.thz[0]).normalize();
}

const _up = V(0, 1, 0);
function envUpdate(E, dt, t, camera) {
  if (!E.sign) return;
  const cp = camera.position;
  E.band.position.set(cp.x, 0, cp.z);
  E.band.rotation.y = t * 0.006;
  E.sign.position.set(cp.x + E.ahead.x * 1800, 0, cp.z + E.ahead.z * 1800);
  E.sign.rotation.set(0, Math.atan2(E.ahead.x, E.ahead.z) + Math.PI + Math.sin(t * 0.11) * 0.3, Math.sin(t * 0.07) * 0.06);
  // the light comes from above whoever is looking: over the strip, or, on the way round underneath, from under it
  _up.set(0, 1, 0).applyQuaternion(camera.quaternion);
  const k = Math.max(-1, Math.min(1, _up.y * 2.2));
  for (const l of [E.key, E.fill]) {
    const y = l.position.y - l.target.position.y;
    l.position.y = l.target.position.y + Math.abs(y) * k;
    l.updateMatrixWorld();
  }
  E.hemi.position.copy(_up);
}

// ------------------------------------------------------------------ the road
// Woven satin between the kerbs, its sheen sliding across as you go: leaning red along the top, blue along the underside,
// the two meeting in violet down the twists. The kerbs and the edge lights take their side's colour.
const ROAD = `
  float under = smoothstep(0.43, 0.5, vR.w) - smoothstep(0.93, 1.0, vR.w);
  vec3 sideC = mix(vec3(1.0, 0.05, 0.03), vec3(0.02, 0.32, 1.0), under);
  // take back the kit's red and blue sides
  float kerb2 = smoothstep(hw - 1.32, hw - 1.28, ax);
  float led2 = stripe(ax - (hw - 1.44), 0.05);
  vec3 kc2 = lensLight(sideC * 0.7);
  diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.42), kc2, every(s / 5.0, 0.5)), kerb2);
  nEmis = sideC * (led2 * 2.8 + kerb2 * 0.05);
  // the weave
  vec3 E = cameraPosition - vWP; float dist = length(E); E /= dist;
  vec3 wn = normalize(vWN);
  float f = pow(clamp(1.0 - abs(dot(wn, E)), 0.0, 1.0), 1.5);
  vec3 T = dFdx(vWP) * dFdy(x) - dFdy(vWP) * dFdx(x); // (along the road)
  float across = dot(cross(wn, T / max(length(T), 1e-7)), E);
  across *= gl_FrontFacing ? 1.0 : -1.0;
  float xx = x / hw;
  float ph = sheen(f, s, xx, across);
  float w = 0.5 + 0.5 * sin(ph);
  vec3 silkC = lensLight(silk(clamp(w * 0.66 + 0.34 * under, 0.0, 1.0)));
  float inn = 1.0 - smoothstep(hw - 1.9, hw - 1.7, ax);
  float th = fwidth(x * 5.0);
  float warp = mix(0.5 + 0.5 * sin(x * 31.4), 0.5, smoothstep(0.1, 0.3, th));
  float weft = mix(0.5 + 0.5 * sin(s * 31.4 + step(0.5, fract(x * 2.5)) * 3.14), 0.5, smoothstep(0.1, 0.3, max(th, fwidth(s * 5.0))));
  float paint2 = max(stripe(ax - hw * 0.5, 0.075) * every(s / 9.0, 0.45), stripe(ax - (hw - 1.62), 0.07));
  // panels sewn together across the ribbon every 21 m
  float seam = every(s / 21.0, 0.008) + 0.6 * stripe(fract(s / 21.0) * 21.0 - 0.7, 0.03) * every(x * 1.4, 0.55);
  vec3 cloth = silkC * (0.16 + 0.42 * w) * (0.62 + 0.38 * warp) * (0.75 + 0.35 * weft) + 0.012;
  cloth *= 1.0 - 0.6 * min(seam, 1.0);
  float inw = inn * (1.0 - paint2 * 0.85);
  diffuseColor.rgb = mix(diffuseColor.rgb, cloth, inw);
  nRough = mix(nRough, 0.30 + 0.12 * warp, inw);
  nMetal = mix(nMetal, 0.65, inw);
  // satin's one bright stripe, which slides across as the ribbon turns
  float c0 = clamp(2.4 * across + 0.45 * sin(s * 0.03), -0.85, 0.85);
  float hot = exp(-(xx - c0) * (xx - c0) * 15.0);
  nEmis += silkC * inn * (0.02 + 0.22 * f * (0.5 + 0.5 * cos(2.0 * ph + 1.0)) + 0.16 * hot * (0.25 + f));
  float cs2 = s / 28.0 - ax * 0.035;
  nEmis += mix(sideC, vec3(1.0), 0.5) * every(cs2, 0.022) * smoothstep(1.5, 1.3, ax) * (0.4 + 1.5 * pow(max(0.0, sin(6.2832 * (s / 140.0 - uTime * 0.6))), 6.0));`;

export default {
  skyline: false,
  air: false,
  lamps: false,
  road: { all: ROAD },
  roadPars: SHEEN,
  // the light along the barriers: the colour of the side you're on
  edge: (path, i) => (path.closed ? (i < path.N / 2 ? LOOK.red.light : LOOK.blue.light) : null),
  decor,
  env,
  envUpdate,
};
