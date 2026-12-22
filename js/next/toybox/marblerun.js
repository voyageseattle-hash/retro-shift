// DROP TOWER in NEXT GEN (what each entry does: next/courses.js; the bedroom and the toy materials: kit.js, room.js).
// A designer marble run on the bookcase: turned wood posts, glossy snap-together track, clear acrylic tubes, a spun funnel, a
// coil of sprung steel, a varnished tray. The set beside the road is marblerun-set.js, the moving pieces marblerun-parts.js.

import { M } from '../../world/shift.js';
import { addSign } from '../../world/signs.js';
import { TOYBOX } from './room.js';
import { toys, T, PAINT } from './kit.js';
import { bulk } from '../parts.js';
import { V, TAU, TOY, toy, SEC, post, hoopRing, Marbles, trackShell, buildSet, abc } from './marblerun-set.js';
import { lift, seesaw, spring, tray, tubes } from './marblerun-parts.js';

const A = M.ALL;
const OX = -60, TOP = 110; // tower A (world/marblerun.js's layout)

function decor(world, L) {
  const main = world.main, S = world.tower, K = toys(world), floor = world.floorY;
  const B = new Marbles(world, K);
  const sign = (i, title, sub, back = 60) => addSign(world, main, i - Math.round(back / main.ds), 0, title, sub, A);
  const clear = (x, z, y, r) => {
    for (const p of world.paths) for (let i = 0; i < p.N; i += 2) {
      if (p.py[i] > y + 26) continue;
      const dx = p.px[i] - x, dz = p.pz[i] - z;
      if (dx * dx + dz * dz < (p.halfW + r) ** 2) return false;
    }
    return true;
  };
  trackShell(world, K, main, S, clear);

  // ---- tower A: a turned column, posts round the corkscrew, the funnel
  {
    const G = K.g(A, OX, 0);
    const y1 = TOP - 30;
    G.mat([0.42, 0.19, 0.065], 0.18, 0, 0, T.WOOD, 0.6);
    const prof = [[10, 0], [10, 3], [7.4, 5]];
    for (let y = 10; y < y1 - floor - 6; y += 13) prof.push([6.4, y], [7.2, y + 5.4], [8.1, y + 6], [8.1, y + 7.4], [7.2, y + 8]);
    prof.push([6.6, y1 - floor - 4], [9, y1 - floor - 2], [9, y1 - floor], [0, y1 - floor]);
    G.lathe([OX, floor, 0], prof, { n: 24 });
    for (let k = 0; k < 8; k++) {
      const a = (k / 8) * TAU + 0.2, x = OX + Math.cos(a) * 60, z = Math.sin(a) * 60;
      post(K.g(A, x, z), x, floor, TOP - 26, z, 1.7, k * 0.13, 14);
    }
    // the bowl: spun copper, open where the top deck comes in and at the throat
    const bowlY = (R) => TOP - 24 + ((R - 34) / 80) * 30 - 5;
    const open = (a) => Math.sin(a) < -0.05 && Math.sin(a) > -0.72 && Math.cos(a) > 0;
    const NA = 72, RS = [58, 66, 75, 85, 96, 108];
    const p = (R, a) => [OX + Math.cos(a) * R, bowlY(R), Math.sin(a) * R], n = (a) => [-Math.cos(a) * 0.351, 0.936, -Math.sin(a) * 0.351];
    for (let k = 0; k < NA; k++) {
      const a = (k / NA) * TAU, b = ((k + 1) / NA) * TAU;
      const H = K.g(A, OX + Math.cos(a) * 80, Math.sin(a) * 80);
      for (let q = 0; q < RS.length - 1; q++) {
        if (q > 2 && (open(a) || open(b))) continue;
        H.mat(q === 4 ? PAINT.brass : [0.62, 0.27, 0.13], 0.16, 1, 0, T.METAL, 0.2);
        H.quad(p(RS[q], a), p(RS[q], b), p(RS[q + 1], b), p(RS[q + 1], a), [n(a), n(b), n(b), n(a)], [[a * RS[q], RS[q]], [b * RS[q], RS[q]], [b * RS[q + 1], RS[q + 1]], [a * RS[q + 1], RS[q + 1]]]);
      }
      if (!open(a) && !open(b)) {
        H.mat(PAINT.yellow, 0.18, 0, 0, T.PLASTIC);
        const e0 = p(109, a), e1 = p(109, b);
        H.beam([e0[0], e0[1] + 0.6, e0[2]], [e1[0], e1[1] + 0.6, e1[2]], 1.1, 1.3);
      }
    }
    const t = p(57.6, 0);
    G.mat(PAINT.chrome, 0.1, 1, 0, T.METAL);
    hoopRing(G, [OX, t[1], 0], 57.6, 0.8, 72, 8);
    // marbles parked round the rim
    for (let q = 2; q < 22; q++) {
      const a = (q / 24) * TAU;
      if (!open(a) && !open(a + 0.05)) B.still(V(OX + Math.cos(a) * 109, bowlY(109) + 3.9, Math.sin(a) * 109), 2.2);
    }
    // the little track that spirals down the column inside the corkscrew
    const top = TOP - 34, turns = Math.max(2, Math.floor((top - floor - 8) / 13)), seg = 20, path = [];
    const at = (q, r, h = 0) => { const a = (q / seg) * TAU; return [OX + Math.cos(a) * r, top - (q / seg) * 13 + h, Math.sin(a) * r]; };
    for (let q = 0; q < turns * seg; q++) {
      G.mat(toy(q / 5), 0.17, 0, 0, T.PLASTIC);
      G.quad(at(q, 17), at(q + 1, 17), at(q + 1, 21.5), at(q, 21.5));
      G.beam(at(q, 21.6, 0.5), at(q + 1, 21.6, 0.5), 0.22, 0.8);
      G.beam(at(q, 16.9, 0.3), at(q + 1, 16.9, 0.3), 0.22, 0.6);
      if (q % 5 === 0) {
        G.mat(PAINT.brass, 0.2, 1, 0, T.METAL);
        G.beam(at(q, 7.4, -0.4), at(q, 21.4, -0.4), 0.26);
      }
      path.push(V(...at(q, 19.2, 1.55)));
    }
    B.roll(path, Math.round(turns * 2.5), 14, 1.5);
  }
  // ---- the hopper over the funnel's mouth, full of marbles
  {
    const p = main.point(S.run.i0, 0, 0, V()), G = K.g(A, p.x, p.z), y = p.y + 13;
    const ring = (w, d, h) => [[p.x - w, h, p.z - d], [p.x + w, h, p.z - d], [p.x + w, h, p.z + d], [p.x - w, h, p.z + d]];
    const lo = ring(4, 3.4, y - 5), mid = ring(10, 7, y), hi = ring(10.6, 7.6, y + 6.5);
    G.mat([0.66, 0.085, 0.30], 0.16, 0, 0, T.PLASTIC);
    for (const [a, b] of [[lo, mid], [mid, hi]]) for (let k = 0; k < 4; k++) G.quad(a[k], a[(k + 1) % 4], b[(k + 1) % 4], b[k]);
    G.mat(PAINT.white, 0.2, 0, 0, T.PLASTIC);
    for (const [r, t] of [[hi, 0.5], [mid, 0.4], [lo, 0.45]]) for (let k = 0; k < 4; k++) G.beam(r[k], r[(k + 1) % 4], t);
    for (const s of [-1, 1]) post(G, p.x + s * 13.4, floor, y + 5, p.z, 1.1, 0.6);
    G.mat(PAINT.steel, 0.2, 1, 0, T.METAL);
    G.beam([p.x - 13.4, y + 1, p.z], [p.x - 9, y + 1, p.z], 0.4);
    G.beam([p.x + 13.4, y + 1, p.z], [p.x + 9, y + 1, p.z], 0.4);
    for (let k = 0; k < 15; k++) B.still(V(p.x + ((k % 5) - 2) * 3.8 + (k % 2) * 0.6, y + 6.6 + ((k * 7) % 3) * 0.5, p.z + (Math.floor(k / 5) - 1) * 4), 1.95);
    sign(S.run.i0, 'FUNNEL', 'IN AND DOWN · IT ONLY GETS TIGHTER', 40);
  }
  lift(world, K, main, S, floor);
  sign(S.lift.i0, 'LIFT', 'IT CARRIES YOU · STEER FOR THE PADS', 50);
  seesaw(world, K, main, S, { x0: OX + 45, x1: OX + 135, z: -45, hw: 6, H: 3.6 });
  sign(S.plank.i0, 'SEESAW', 'LOW END DOWN: UP AND OVER · UP: GO UNDER', 70);
  spring(world, K, S, floor, { GAP: 38, ISLAND: 24, HOOPS: 18 });
  tray(world, K, main, S, floor);
  sign(S.tray.i0 - S.tray.nb, 'TILT TRAY', 'WATCH THE KNOB · BLUE FLOATS THE HOLES', 70);
  // ---- the posts the Blade's wall leans on
  const b = world.paths.find((q) => q.def?.label === 'POST CLIMB');
  if (b?.cling) {
    const side = b.side ?? -1, step = Math.max(1, Math.round(26 / b.ds));
    for (let j = b.cling.indexOf(1), k = 0; j >= 0 && j <= b.cling.lastIndexOf(1); j += step, k++) {
      const t = b.point(j, side * (b.halfW + 2.4), 0, V()), G = K.g(A, t.x, t.z);
      post(G, t.x, floor, t.y + 9, t.z, 2.1, k * 0.2, 16);
      G.mat(toy(k), 0.18, 0, 0, T.PLASTIC);
      for (const dy of [-1.6, 1.6]) G.lathe([t.x, t.y + dy, t.z], [[2, -0.5], [2.8, -0.35], [2.8, 0.35], [2, 0.5]], { n: 18 });
    }
  }
  tubes(world, K, L, main, bulk);
  buildSet(world, K, main, S, B, clear);
  B.build();
}

// The road: pieces of moulded plastic channel, 25 m each in its own deep colour, ribbed like the inside of a toy track, with a
// puzzle-tab joint. The kerb and the lights are the kit's.
const glsl = (c) => `vec3(${c.map((x) => x.toFixed(3)).join(',')})`;
const roadPars = `
  vec3 trackCol(float k){
    k = mod(k, 6.0);
    return ${TOY.map((c, i) => (i < 5 ? `k < ${i}.5 ? ${glsl(c)} : ` : glsl(c))).join('')};
  }`;
const road = {
  all: `
    float inn = 1.0 - kerb, u = s / ${SEC.toFixed(1)};
    // the joint is a jigsaw: a round tab in the middle of each side
    float tab = 0.0;
    for (int q = -1; q <= 1; q++) { vec2 c = vec2(fract(u + 0.5) * ${SEC.toFixed(1)} - ${(SEC / 2).toFixed(1)} - 0.75, x - float(q) * hw * 0.55); tab = max(tab, 1.0 - smoothstep(0.92, 0.92 + fwidth(s) + 0.02, length(c))); }
    float jd = (fract(u + 0.5) - 0.5) * ${SEC.toFixed(1)};
    float sec = floor(u) - step(0.0, jd) * step(jd, 3.0) * tab;
    vec3 col = trackCol(sec);
    float g1 = n1.r, wear = smoothstep(0.42, 0.62, n2.r + 0.15 * n1.r);
    // deep in the channel the plastic is dark; the ribs catch the light along their edges
    float ribs = every(s / 1.05, 0.16) * smoothstep(hw - 1.7, hw - 3.4, ax) * smoothstep(1.7, 2.2, ax);
    ribs *= 1.0 - smoothstep(25.0, 90.0, distance(vWP, cameraPosition));
    float seam = 1.0 - smoothstep(0.05, 0.05 + fwidth(s), abs(jd) + 9.0 * step(0.5, tab) * step(0.0, jd));
    float edge = abs(length(vec2(jd - 0.75, abs(ax - hw * 0.275 * 2.0 * step(hw * 0.27, ax)))) - 0.92);
    seam = max(seam * (1.0 - tab), (1.0 - smoothstep(0.05, 0.05 + fwidth(s), edge)) * step(0.0, jd) * step(jd, 1.8));
    vec3 pl = col * (0.150 + 0.05 * g1) * (1.0 - 0.30 * ribs) * (1.0 - 0.28 * tyre) * (1.0 - 0.85 * seam);
    pl = mix(pl, col * 0.62, stripe(ax - 1.55, 0.09) + stripe(ax - (hw - 2.0), 0.14));
    diffuseColor.rgb = mix(diffuseColor.rgb, pl, inn);
    wetness = mix(0.55, 0.22, wear);
    nRough = mix(nRough, mix(0.13, 0.36, wear) + 0.2 * seam, inn);
    nMetal *= 1.0 - inn;
    nBump = (viewMatrix * vec4(main_t(), 0.0)).xyz * (ribs - 0.16) * 0.20 * inn;
    nEmis += col * (stripe(ax - 1.55, 0.09)) * 0.30 * inn;`,
  red: `
    // clear cherry acrylic over a brass web
    float web = max(every(s / 4.2, 0.03), stripe(fract(ax / 3.1) - 0.5, 0.014));
    diffuseColor.rgb = mix(vec3(0.24, 0.008, 0.010), vec3(0.42, 0.20, 0.05), web);
    nRough = mix(0.07, 0.25, web); nMetal = web; wetness = 0.6;
    float led = stripe(ax - (hw - 0.4), 0.14), run = exp(-pow((fract(s / 44.0 - uTime * 0.9) - 0.5) * 8.0, 2.0));
    nEmis = vec3(1.0, 0.07, 0.03) * (0.055 + 0.32 * run + led * 2.2 + 0.14 * exp(-max(hw - 0.4 - ax, 0.0)));`,
  blue: `
    float web = max(every(s / 4.2, 0.03), stripe(fract(ax / 3.1) - 0.5, 0.014));
    diffuseColor.rgb = mix(vec3(0.006, 0.035, 0.24), vec3(0.45, 0.52, 0.62), web);
    nRough = mix(0.06, 0.2, web); nMetal = web; wetness = 0.7;
    float led = stripe(ax - (hw - 0.4), 0.14), run = exp(-pow((fract(s / 44.0 - uTime * 0.9) - 0.5) * 8.0, 2.0));
    nEmis = vec3(0.04, 0.36, 1.0) * (0.055 + 0.32 * run + led * 2.2 + 0.14 * exp(-max(hw - 0.4 - ax, 0.0)));`,
};
// (which way the road runs, for the ribs: from how s changes over the picture)
road.all = road.all.replace('main_t()', 'normalize(dFdx(vWP) * dFdx(s) + dFdy(vWP) * dFdy(s) + 1e-6)');

export default { ...TOYBOX('bookcase'), decor, road, roadPars };
void abc;
