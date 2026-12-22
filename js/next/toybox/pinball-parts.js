// FLIPPER ALLEY's moving parts in NEXT GEN, and the playfield they stand on. game/pinball.js drives them, so each answers to
// the same calls as CLASSIC's (world/pinball-art.js buildPinballArt), hinged and placed the same.

import * as THREE from '../../../vendor/three.js';
import { M, BOTH, RED } from '../../world/shift.js';
import { TABLE, SC, V3, tableY } from '../../world/pinball.js';
import { patchNext } from '../shade.js';
import { norm, cross, sub } from '../geo.js';
import { bulk } from '../parts.js';
import { toys, ToyGeo, paintOf, T, PAINT } from './kit.js';
import { AMBER, plate, starOut } from './pinball-table.js';

const TAU = Math.PI * 2;
const UP = new THREE.Vector3(0, 1, 0);
const CHROME = [PAINT.chrome, 0.08, 1, 0, T.METAL];

const LENS = `
  vec4 lensAt(){ return mix(uLensA, uLensB, 1.0 - smoothstep(uWaveR - 3.0, uWaveR, distance(vWP, uWaveC))); }`;

// ------------------------------------------------------------------ the playfield: printed, lacquered, played on for years
function playfieldMaterial(per) {
  const pit = V3(20, 468), m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.2, metalness: 0 });
  return patchNext(m, {
    per, key: 'pinfield', neutral: true, specK: '0.22', uniforms: { uPit: { value: new THREE.Vector2(pit.x, pit.z) } },
    pars: `uniform vec2 uPit; ${LENS}
      float ln(float d, float w){ float f = fwidth(d); return 1.0 - smoothstep(w - f, w + f, abs(d)); }`,
    body: `
      vec2 p = vWP.xz; vec4 L = lensAt();
      vec4 n1 = texture2D(uNoise, p * 0.02);
      // a harlequin in two inks with a cream keyline, gold stars where the points meet
      vec2 q = vec2(p.x + p.y * 0.62, p.x - p.y * 0.62) / 15.0, id = floor(q), f = fract(q) - 0.5;
      float chk = mod(id.x + id.y, 2.0), e = 0.5 - max(abs(f.x), abs(f.y)), far = smoothstep(0.25, 0.8, max(fwidth(q.x), fwidth(q.y)));
      vec2 d = p - uPit; float r = length(d), an = atan(d.y, d.x);
      float burst = step(r, 88.0);
      float ray = step(0.5, fract(an * 14.0 / 6.2831853));
      float cell = mix(chk, ray, burst);
      // each patch shades from its middle by a halftone screen
      vec2 hq = mat2(0.7071, -0.7071, 0.7071, 0.7071) * p / 1.1;
      float shade = mix(smoothstep(0.02, 0.34, e), smoothstep(20.0, 80.0, r), burst);
      float dots = smoothstep(0.03, -0.03, length(fract(hq) - 0.5) - 0.62 * sqrt(1.0 - shade));
      dots = mix(dots, 1.0 - shade, smoothstep(0.2, 0.6, fwidth(hq.x) + fwidth(hq.y)));
      vec3 redI = vec3(0.50, 0.018, 0.030), bluI = vec3(0.014, 0.075, 0.42);
      vec3 inkA = mix(mix(redI, bluI, cell), L.rgb * mix(0.42, 0.13, cell), L.w);
      vec3 c = inkA * mix(1.0, 0.28, dots);
      c = mix(c, mix(redI, bluI, 0.5) * 0.7, far * 0.35 * (1.0 - L.w));
      vec3 cream = vec3(0.66, 0.55, 0.36);
      float key = mix(ln(e, 0.022), max(ln(fract(an * 28.0 / 6.2831853) - 0.5, 0.02) * step(16.0, r), 0.0), burst);
      c = mix(c, cream, key * (1.0 - far));
      // rings round the pit, and a crown of stars between them
      float ring = max(ln(r - 88.0, 1.1), max(ln(r - 62.0, 0.6), ln(r - 24.0, 0.8)));
      c = mix(c, vec3(0.012), max(ln(r - 88.0, 2.0), max(ln(r - 62.0, 1.2), ln(r - 24.0, 1.5))));
      c = mix(c, vec3(0.75, 0.44, 0.10), ring);
      vec2 sp = vec2((fract(an * 24.0 / 6.2831853) - 0.5) * 6.2831853 / 24.0 * r, r - 75.0);
      float sr = length(sp) * (1.0 + 0.40 * cos(atan(sp.x, sp.y) * 5.0));
      c = mix(c, vec3(0.75, 0.44, 0.10), smoothstep(0.2, -0.2, sr - 4.2));
      vec2 co = (abs(f) - 0.5) * 15.0; co = vec2(co.x + co.y, (co.x - co.y) / 0.62) * 0.5;
      float cs = length(co) * (1.0 + 0.40 * cos(atan(co.x, co.y) * 5.0));
      c = mix(c, vec3(0.75, 0.44, 0.10), smoothstep(0.15, -0.15, cs - 1.7) * (1.0 - burst) * (1.0 - far));
      // the clear coat: swirls and a little dirt where the ball runs
      float swirl = smoothstep(0.48, 0.70, texture2D(uNoise, p * 0.041).r);
      diffuseColor.rgb = c * (0.82 + 0.3 * n1.r);
      nRough = 0.20 + 0.14 * swirl; nMetal = 0.0;
      nBump += (viewMatrix * vec4((n1.b - 0.5) * 0.05, 0.0, (n1.a - 0.5) * 0.05, 0.0)).xyz;
      nEmis += diffuseColor.rgb * 0.10; // (lit from under, where the ink is thin)`,
  });
}

// ------------------------------------------------------------------ lamps that chase: bulbs, and the inserts in the playfield
// aU: across, along (metres from the middle), a place in the run 0..1, the piece's radius. aM.w: 0 a bulb, 1 a round insert, 2 an arrow
function lampMaterial(per, neutral) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.1, metalness: 0 });
  return patchNext(m, {
    per, key: 'pinlamp', neutral, vertPars: 'attribute vec4 aM;\nattribute vec4 aU;\nflat varying vec4 vM;\nvarying vec4 vU;', vert: 'vM = aM; vU = aU;', pars: 'flat varying vec4 vM; varying vec4 vU;',
    body: `
      float k = floor(vM.w + 0.5);
      float ndv = abs(dot(normalize(vWN + 1e-6), normalize(cameraPosition - vWP)));
      if (k < 0.5) {
        float on = 1.0 - min(1.0, abs(mod(floor(uTime * 5.0), 3.0) - floor(vU.z * 3.0 + 0.01)));
        nEmis += vColor.rgb * (0.30 + 1.75 * on) * (0.35 + 0.65 * ndv);
        diffuseColor.rgb *= 0.2; nRough = 0.05;
      } else {
        // moulded plastic: prisms fanning from the middle, a bright spot over the bulb
        float r = length(vU.xy) / vU.w, a = atan(vU.y, vU.x), fw = fwidth(a) * 14.0;
        float fan = mix(abs(fract(a * 14.0 / 3.14159) - 0.5) * 2.0, 0.5, clamp(fw, 0.0, 1.0)), rings = 0.5 + 0.5 * cos(r * 21.0);
        float on = pow(0.5 + 0.5 * sin(6.2832 * (vU.z - uTime * (k < 1.5 ? 0.22 : 0.8))), k < 1.5 ? 2.0 : 5.0);
        float edge = smoothstep(0.80, 0.86, r);
        nEmis += vColor.rgb * (0.10 + 1.05 * on) * (0.35 + 0.45 * fan + 0.25 * rings) * (1.25 - 0.7 * r) * (1.0 - edge);
        diffuseColor.rgb = mix(diffuseColor.rgb * 0.5, vec3(0.62, 0.64, 0.7), edge);
        nMetal = edge; nRough = mix(0.06, 0.18, edge);
      }`,
  });
}

// A lamp the race turns up and down by its opacity (the count-in chevrons, the kickback's).
function dimmer(world, tris, col) {
  const u = { uOn: { value: 0 } }, m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.08, metalness: 0 });
  patchNext(m, {
    per: world.layers.per(M.ALL), key: 'pindim', neutral: true, uniforms: u, vertPars: 'attribute vec2 aE; varying vec2 vE;', vert: 'vE = aE;', pars: 'uniform float uOn; varying vec2 vE;',
    body: `vec3 lc = vec3(${col.join(',')});
      float e = min(vE.y, 1.0 - vE.y), fr = 1.0 - smoothstep(0.08, 0.14, e);
      float rib = 0.7 + 0.3 * sin(vE.x * 90.0);
      diffuseColor.rgb = mix(lc * 0.12, vec3(0.6), fr); nMetal = fr; nRough = 0.12;
      nEmis += lc * rib * (1.0 - fr) * (0.06 + 2.1 * uOn * uOn);`,
  });
  m.opacity = 0;
  const P = [], E = [], N = [];
  for (const [p, e] of tris) { P.push(p.x, p.y, p.z); E.push(...e); N.push(0, 1, 0); }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('aE', new THREE.Float32BufferAttribute(E, 2));
  const o = new THREE.Mesh(g, m);
  o.frustumCulled = false;
  o.onBeforeRender = () => { u.uOn.value = Math.min(1, m.opacity); };
  return o;
}
// a chevron across a lane at sample i: arms `lat` wide, `ahead` samples to its point, `th` thick
function chevron(path, i, lat, ahead, th, y) {
  const P = (k, l) => path.point(k, l, y, new THREE.Vector3()), out = [];
  for (const s of [-1, 1]) {
    const e0 = [P(i, s * lat), [0, 1]], tip = [P(i + ahead, 0), [1, 1]], t1 = [P(i + ahead - th, 0), [1, 0]], e1 = [P(i - th, s * lat), [0, 0]];
    out.push(e0, tip, t1, e0, t1, e1);
  }
  return out;
}

// ------------------------------------------------------------------ all of it
export function nextPinballParts(world) {
  const K = world.pinball, L = world.layers, G = world.group, Q = toys(world), art = (K.art = {});
  const basis = (dir) => {
    const right = new THREE.Vector3().crossVectors(UP, dir).normalize(), up = new THREE.Vector3().crossVectors(dir, right).normalize();
    return { right, q: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(right, up, dir)) };
  };

  // ---- the playfield, with the drain and the trough's mouth cut out of it
  {
    const { x0, x1, z0, z1 } = TABLE, D = K.drain, tr = K.trough;
    const shape = new THREE.Shape([[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => new THREE.Vector2(-x * SC, z * SC)));
    const strip = (path, i0, i1, w) => {
      const pts = [];
      for (let i = i0; i <= i1; i += 2) pts.push(path.point(i, -w, 0, new THREE.Vector3()));
      for (let i = i1; i >= i0; i -= 2) pts.push(path.point(i, w, 0, new THREE.Vector3()));
      return new THREE.Path(pts.map((p) => new THREE.Vector2(p.x, p.z)));
    };
    shape.holes.push(strip(K.lane, D.i0 + 1, D.i1 - 1, 12));
    let t0 = 0;
    while (t0 < tr.N && tableY(tr.pz[t0]) - tr.py[t0] > 9) t0++;
    let t1 = tr.N - 1;
    while (t1 > t0 && tableY(tr.pz[t1]) - tr.py[t1] < 0.75) t1--;
    if (t1 - t0 > 4) shape.holes.push(strip(tr, t0, t1, tr.halfW + 1));
    const geo = new THREE.ShapeGeometry(shape), pos = geo.getAttribute('position'), nor = geo.getAttribute('normal');
    const n = norm([0, 1, -(tableY(1) - tableY(0))]);
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getY(i);
      pos.setXYZ(i, x, tableY(z) - 0.7, z);
      nor.setXYZ(i, ...n);
    }
    // (turned face up, or its two-sided shading lights the underside)
    const ix = geo.getIndex(), v = (k) => [pos.getX(ix.getX(k)), pos.getY(ix.getX(k)), pos.getZ(ix.getX(k))];
    if (cross(sub(v(1), v(0)), sub(v(2), v(0)))[1] < 0) for (let k = 0; k < ix.count; k += 3) { const a = ix.getX(k + 1); ix.setX(k + 1, ix.getX(k + 2)); ix.setX(k + 2, a); }
    geo.computeBoundingSphere();
    const sheet = new THREE.Mesh(geo, playfieldMaterial(L.per(M.ALL)));
    sheet.receiveShadow = true;
    G.add(sheet);
    K.drainAt = K.lane.point(Math.round((D.i0 + D.i1) / 2), 0, 0, new THREE.Vector3());
    K.drainAt.y = tableY(K.drainAt.z);
  }

  // ---- the lamps the table asked for
  {
    const { bulbs, inserts } = world.pinballLights, by = new Map();
    const geoOf = (mask) => { if (!by.has(mask)) by.set(mask, new ToyGeo()); return by.get(mask); };
    bulbs.forEach(({ p, r, col, mask }, i) => {
      const H = geoOf(mask);
      H.mat(col, 0.1, 0, 0, 0, ((i % 3) + 0.2) / 3, r);
      H.sphere(p[0], p[1], p[2], r, 12);
      L.g(mask, p[0], p[2]).halo(p, r * 3.4, col.map((c) => c * 0.26));
      if (mask === M.ALL) {
        const S = Q.g(M.ALL, p[0], p[2]);
        S.mat(...CHROME);
        S.lathe([p[0], p[1] - r * 1.35, p[2]], [[r * 0.6, 0], [r * 0.72, r * 0.6]], { n: 8 });
      }
    });
    const t = norm([0, SC * 0.07, 1]);
    for (const { p, r, mask, ph, yaw } of inserts) {
      const H = geoOf(mask), W = paintOf(mask);
      H.mat(W.light, 0.1, 0, 0, yaw === undefined ? 1 : 2, ph, r);
      const c = [p[0], p[1] + 0.06, p[2]], n = yaw === undefined ? 22 : 3;
      for (let k = 0; k < n; k++) {
        const e = (q) => { const a = (q / n) * TAU, s = yaw === undefined ? 1 : 1.25; const u = Math.sin(a) * r * s, v = Math.cos(a) * r * s * (yaw === undefined ? 1 : 1.3); const w = yaw === undefined ? [u, v] : [u * Math.cos(yaw) + v * Math.sin(yaw), -u * Math.sin(yaw) + v * Math.cos(yaw)]; return { p: [c[0] + w[0], c[1] + t[1] * w[1], c[2] + w[1]], uv: [u, v] }; };
        const a = e(k), b = e(k + 1);
        H.tri(c, a.p, b.p, [0, 1, 0], [[0, 0], a.uv, b.uv]);
      }
      if (r > 3.4) L.g(mask, p[0], p[2]).pool([p[0], p[1] + 0.12, p[2]], [1, 0, 0], t, r * 1.9, W.light.map((x) => x * 0.13));
    }
    for (const [mask, H] of by) {
      const m = lampMaterial(L.per(mask), mask === M.ALL), o = new THREE.Mesh(H.buffer(), m);
      L.extra.push({ mask, mat: m });
      G.add(o);
    }
  }

  // ---- the flippers: a moulded bat with a coloured rubber round it, on a chrome hinge
  art.bats = K.bats.map((b) => {
    const lane = K.lane, iPiv = b.side < 0 ? b.i0 : b.i1, iTip = b.side < 0 ? b.i1 : b.i0;
    const piv = lane.point(iPiv, 0, 0.1, new THREE.Vector3()), tip = lane.point(iTip, 0, 0.1, new THREE.Vector3());
    const len = piv.distanceTo(tip), { right, q } = basis(tip.clone().sub(piv).normalize());
    const outer = new THREE.Group(), inner = new THREE.Group();
    outer.position.copy(piv);
    outer.quaternion.copy(q);
    outer.add(inner);
    const outline = (d, n = 14) => {
      const out = [];
      for (let k = 0; k <= n; k++) { const a = Math.PI + (k / n) * Math.PI; out.push([Math.cos(a) * (5.2 + d), Math.sin(a) * (5.2 + d)]); }
      for (let k = 0; k <= n; k++) { const a = (k / n) * Math.PI; out.push([Math.cos(a) * (2.4 + d), len + Math.sin(a) * (2.4 + d)]); }
      return out;
    };
    const mask = b.side < 0 ? M.R : M.B, W = paintOf(mask);
    inner.add(Q.mesh(M.ALL, (H) => {
      plate(H, outline(-0.7), 0.42, 0.42, [[0.68, 0.62, 0.5], 0.10, 0, 0, T.PLASTIC]);
      plate(H, outline(-1.5), 0.62, 0.22, [[0.72, 0.68, 0.58], 0.08, 0, 0.04, T.PLASTIC]);
      H.mat(...CHROME);
      H.lathe([0, 0.5, 0], [[2.3, 0], [2.3, 0.12], [1.9, 0.2], [0, 0.22]], { n: 28 });
      H.mat(PAINT.black, 0.3, 0, 0, T.PLASTIC);
      for (const a of [0, Math.PI / 2]) H.box(0, 0.74, 0, 2.2, 0.05, 0.4, a, 0.01);
    }));
    // the rubber, and a stripe down the bat, in its world's colour
    inner.add(Q.mesh(mask, (H) => {
      const o = outline(0.18), bands = [[0, 0], [0, 0.42], [0.35, 0.72], [0.9, 0.72], [1.25, 0.42]] // (how far in, how high);
      H.mat(W.paint, 0.5, 0, 0.25, T.RUBBER);
      const i0 = outline(-0.82);
      o.forEach((p, k) => {
        const n = (k + 1) % o.length, nn = norm([o[n][1] - p[1], 0, p[0] - o[n][0]]);
        const P = (c, e, [d, y]) => [c[0] + (e[0] - c[0]) * d, y, c[1] + (e[1] - c[1]) * d];
        for (let s = 0; s < 4; s++) H.quad(P(p, i0[k], bands[s]), P(o[n], i0[n], bands[s]), P(o[n], i0[n], bands[s + 1]), P(p, i0[k], bands[s + 1]), s === 0 ? nn : [nn[0] * [0, 0.7, 0, -0.7][s], [0, 0.7, 1, 0.7][s], nn[2] * [0, 0.7, 0, -0.7][s]]);
      });
    }));
    const lit = Q.mesh(mask, (H) => {
      H.mat(W.light, 0.2, 0, 1.4, T.LAMP);
      H.quad([-1.5, 0.68, 4], [1.5, 0.68, 4], [0.45, 0.68, len + 0.2], [-0.45, 0.68, len + 0.2], [0, 1, 0]);
    }, { shadow: false });
    inner.add(lit);
    G.add(outer);
    b.at = piv;
    const sgn = right.z > 0 ? 1 : -1, lamps = [];
    for (let k = 0; k < 3; k++) {
      const o = dimmer(world, chevron(lane, b.side < 0 ? b.i0 - 14 + k * 4 : b.i0 - 12 + k * 3, 4.6, 2, 1, 0.12), AMBER);
      if (b.side < 0) G.add(o);
      lamps.push(o.material);
    }
    return { lamps, swing: (u) => (inner.rotation.y = sgn * u * 0.85), dark: (off) => (lit.visible = !off) };
  });

  // ---- the pop bumpers in the pit
  {
    const pit = K.pit;
    K.bumpers = [[0.3, -4.6, M.R], [0.41, 4.6, M.B], [0.52, -4.6, M.R], [0.63, 4.6, M.B], [0.74, -4.4, M.ALL]].map(([f, lat, mask]) => {
      const i = Math.round(f * (pit.N - 1)), pos = pit.point(i, lat, 0, new THREE.Vector3()), r = 4.2;
      const W = mask === M.ALL ? { paint: PAINT.yellow, hot: AMBER, light: AMBER } : paintOf(mask);
      const mesh = new THREE.Group(), cap = new THREE.Group();
      mesh.position.copy(pos);
      bulk(L, M.ALL, pos.x, pos.y + 1.6, pos.z, r * 2, 6, r * 2, 0); // (the camera keeps out of it)
      mesh.add(Q.mesh(M.ALL, (H) => {
        H.mat(...CHROME);
        H.lathe([0, 0, 0], [[r * 1.25, 0.05], [r * 1.22, 0.3], [r * 0.95, 0.42]], { n: 32 });
        H.mat([0.66, 0.6, 0.5], 0.14, 0, 0, T.PLASTIC);
        H.lathe([0, 0, 0], [[r * 1.02, 0.36], [r * 0.9, 0.8], [r * 0.7, 1.3], [r * 0.64, 2.2], [r * 0.72, 3.1]], { n: 32 });
      }));
      mesh.add(Q.mesh(mask, (H) => {
        H.mat(W.light, 0.2, 0, 1.6, T.LAMP);
        H.lathe([0, 0, 0], [[r * 1.14, 0.42], [r * 1.10, 0.56], [r * 1.0, 0.5]], { n: 32 });
      }, { shadow: false }));
      cap.add(Q.mesh(mask, (H) => {
        H.mat(W.paint, 0.05, 0, 0.35, T.CANDY, 0.3);
        H.lathe([0, 0, 0], [[r * 0.6, -0.5], [r * 0.96, -0.42], [r * 1.05, -0.1], [r * 1.0, 0.3], [r * 0.8, 0.62], [r * 0.3, 0.8], [0, 0.82]], { n: 36 });
        H.mat(W.hot, 0.2, 0, 1.8, T.LAMP);
        H.lathe([0, -0.46, 0], Array.from({ length: 7 }, (_, k) => [r * 0.94 + Math.cos((k / 6) * TAU) * 0.2, Math.sin((k / 6) * TAU) * 0.2]), { n: 36 });
        plate(H, starOut(r * 0.62), 0.9, 0.4, [[0.82, 0.76, 0.62], 0.1, 0, 0.45, T.PLASTIC]);
      }));
      cap.position.y = 3.5;
      mesh.add(cap);
      // (a chase camera passing through a bumper would see nothing else: CLASSIC's is a wireframe, this one steps aside)
      mesh.traverse((o) => { if (o.isMesh) o.onBeforeRender = (_r, _s, c) => o.geometry.setDrawRange(0, Math.hypot(c.matrixWorld.elements[12] - pos.x, c.matrixWorld.elements[14] - pos.z) < r + 3.2 ? 0 : Infinity); });
      G.add(mesh);
      const base = mask === M.ALL ? new THREE.Color(...AMBER) : new THREE.Color(L.materials(mask).base);
      return { i, pos, r, mask, mesh, cap, capY: 3.5, color: mask === M.ALL ? L.materials(mask).base : base.getHex() };
    });
  }

  // ---- the steel balls: mirror polished, a groove turned round them so you see them roll
  {
    const one = () => Q.mesh(M.ALL, (H) => {
      H.mat([0.78, 0.80, 0.84], 0.05, 1, 0, T.METAL);
      H.sphere(0, 0, 0, 3, 40);
      H.mat(PAINT.black, 0.3, 1, 0, T.METAL);
      H.lathe([0, 0, 0], [[2.96, -0.16], [3.02, -0.1], [3.02, 0.1], [2.96, 0.16]], { axis: [1, 0, 0], n: 40 });
    });
    art.balls = [0, 1, 2].map(() => {
      const g = new THREE.Group();
      g.add(one());
      g.visible = false;
      G.add(g);
      return g;
    });
    const m = world.main, i = m.index(world.def.pin.ballsFrom);
    art.ballYaw = Math.atan2(-m.thx[i], -m.thz[i]);
  }

  // ---- the plunger
  {
    const m = world.main, i = m.wrap(-Math.round(34 / m.ds)), g = new THREE.Group(), mov = new THREE.Group();
    g.position.copy(m.point(i, 0, 1.3, new THREE.Vector3()));
    g.quaternion.copy(basis(new THREE.Vector3(m.tx[i], m.ty[i], m.tz[i]).normalize()).q);
    g.add(mov);
    const ax = { axis: [0, 0, 1], n: 28 };
    mov.add(Q.mesh(M.ALL, (H) => {
      H.mat(...CHROME);
      H.lathe([0, 0, 0], [[0.7, -61], [0.7, -1.6], [2.3, -1.1], [2.6, -0.7], [2.6, 0.7], [2.2, 1]], ax);
    }));
    mov.add(Q.mesh(M.R, (H, W) => {
      H.mat(W.paint, 0.5, 0, 0.12, T.RUBBER);
      H.lathe([0, 0, 0], [[2.3, 0.7], [2.85, 0.9], [2.85, 1.4], [2.3, 1.8], [0, 1.95]], ax);
    }));
    const spring = Q.mesh(M.B, (H, W) => {
      H.mat(W.trim, 0.12, 1, 0, T.METAL);
      H.tube(Array.from({ length: 12 * 14 + 1 }, (_, k) => { const a = (k / 14) * TAU; return [Math.cos(a) * 1.7, Math.sin(a) * 1.7, -(k / (12 * 14)) * 25]; }), 0.24, { n: 7 });
    });
    spring.geometry.scale(1, 1, 1 / 25);
    g.add(spring);
    G.add(g);
    art.plunger = {
      pull: 14, stroke: 7, away: 36,
      set: (z) => {
        mov.position.z = z;
        spring.position.z = z - 1;
        spring.scale.z = Math.max(4, 30 + z);
        g.visible = z > -34;
      },
    };
    art.plunger.set(0);
  }

  // ---- the kickback's chevrons
  {
    const m = world.main, i0 = m.index(world.def.pin.kickback), tris = [];
    for (let k = 0; k < 3; k++) tris.push(...chevron(m, i0 + k * 3, 7.5, 3, 2, 0.1));
    art.kick = dimmer(world, tris, AMBER);
    art.kick.visible = false;
    G.add(art.kick);
  }

  art.box = translite(world);
}

// ------------------------------------------------------------------ the backbox's painted glass, with the scores on it
function translite(world) {
  const mk = () => { const c = document.createElement('canvas'); c.width = 1024; c.height = 512; return c; };
  const canvas = mk(), ctx = canvas.getContext('2d');
  ctx.fillStyle = '#05020c';
  ctx.fillRect(0, 0, 1024, 512);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  const w = 330 * SC, base = V3(0, TABLE.z1 + 26, 10);
  const m = patchNext(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.06, metalness: 0 }), { per: world.layers.per(M.ALL), key: 'translite', body: 'nEmis += diffuseColor.rgb * 1.15; diffuseColor.rgb *= 0.03; nRough = 0.06;' });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, w / 2 - 14), m);
  mesh.position.set(base.x, base.y + 62, base.z - 7.5);
  mesh.rotation.y = Math.PI;
  world.group.add(mesh);
  const backs = {};
  const back = (mode) => {
    if (backs[mode]) return backs[mode];
    const c = (backs[mode] = mk()), g = c.getContext('2d');
    const [a, b, hot] = mode === BOTH ? ['#5a0a18', '#0a1c5a', '#ffb43c'] : mode === RED ? ['#5a0a14', '#22040a', '#ff6a4a'] : ['#0a2466', '#040c26', '#5ab8ff'];
    // rays, a horizon glow, and the bats and ball painted at the foot
    for (let k = 0; k < 40; k++) {
      g.fillStyle = k % 2 ? a : b;
      g.beginPath();
      g.moveTo(512, 560);
      g.arc(512, 560, 1000, Math.PI + (k / 40) * Math.PI, Math.PI + ((k + 1) / 40) * Math.PI);
      g.fill();
    }
    const gr = g.createRadialGradient(512, 560, 40, 512, 560, 620);
    gr.addColorStop(0, hot);
    gr.addColorStop(0.35, `${hot}55`);
    gr.addColorStop(1, '#00000000');
    g.fillStyle = gr;
    g.fillRect(0, 0, 1024, 512);
    g.fillStyle = 'rgba(4,2,12,0.80)';
    g.beginPath();
    g.roundRect(56, 176, 912, 326, 26);
    g.fill();
    g.strokeStyle = hot;
    g.lineWidth = 4;
    g.stroke();
    g.fillStyle = 'rgba(4,2,12,0.55)';
    g.fillRect(0, 14, 1024, 108);
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) {
      g.fillStyle = hot;
      g.beginPath();
      starOut(15 - k * 3).forEach(([x, y], q) => g[q ? 'lineTo' : 'moveTo'](512 + s * (330 + k * 44) + x, 146 - y));
      g.fill();
    }
    return c;
  };
  return { canvas, ctx, tex, back };
}
