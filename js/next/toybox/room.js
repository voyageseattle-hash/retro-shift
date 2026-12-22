// The TOYBOX CUP's bedroom in NEXT GEN. The courses are toys in one kid's room at the end of the day, and you are small enough
// to race them. The room is a real place round the course: papered walls, tall windows with the sun going down in one and the
// moon up in the other, polished boards, furniture the size of tower blocks. Through a lens only that window's light is left.
// Where each course stands, and how big the room is round it, are CLASSIC's (world/toybox.js SPOTS), so both styles agree.

import * as THREE from '../../../vendor/three.js';
import { SPOTS } from '../../world/toybox.js';
import { M, BOTH, RED, BLUE } from '../../world/shift.js';
import { NEXT, SKY_GLSL, patchNext } from '../shade.js';
import { bakeSkies } from '../env.js';
import { ToyGeo, toyMaterial, T, PAINT } from './kit.js';

const HALF = 1300, HEIGHT = 2300, WALL_GAP = 140;
const DETAIL = 14; // the furniture is drawn in room units: its grain and weave are this many times a car's
const SOLID = () => ({ uFrom: { value: 1 }, uTo: { value: 1 }, uLv: { value: 1 } });

// The room round a course: k its scale, at the course's place in it (room units), fy the floor's height, hx/hz half the top.
export function roomPlan(world, spot, center) {
  const S = SPOTS[spot], m = world.main;
  let hx = 0, hz = 0;
  for (let i = 0; i < m.N; i++) {
    hx = Math.max(hx, Math.abs(m.px[i] - center.x));
    hz = Math.max(hz, Math.abs(m.pz[i] - center.z));
  }
  hx += 110;
  hz += 110;
  const k = Math.min(1.7, Math.max(1, Math.max(hx, hz) / 320));
  const slide = (a, h) => (a ? a * Math.min(1, Math.max(0, (HALF * k - h - 250) / (Math.abs(a) * k))) : 0);
  const at = [slide(S.at[0], hx), slide(S.at[1], hz)];
  if (S.wall) {
    const ax = S.wall[0] === 'x' ? 0 : 1;
    at[ax] = S.wall[1] * (HALF - ((ax ? hz : hx) + WALL_GAP) / k);
  }
  return { S, spot, k, at, hx, hz, y: world.floorY, fy: world.floorY - S.drop * k };
}

const SHELL_VERT = `
  #include <clipping_planes_pars_vertex>
  varying vec3 vP, vWP;
  void main(){ vP = position; vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
  #include <clipping_planes_vertex>
  }`;
// vP: room units, the middle of the floor at 0. uWin: two windows, each (wall: 0 +x, 1 -x, 2 +z, 3 -z; middle along it; half width).
const SHELL_FRAG = `
  #include <clipping_planes_pars_fragment>
  varying vec3 vP, vWP;
  uniform float uHaze, uH, uR; uniform vec3 uWin[2]; uniform vec2 uWinY; uniform vec4 uLensB;
  ${SKY_GLSL}
  float line(float x, float w){ float f = fwidth(x); return 1.0 - smoothstep(w, w + f + 1e-4, abs(x)); }
  void main(){
    #include <clipping_planes_fragment>
    vec3 v = vWP - cameraPosition; float dist = length(v); vec3 V = v / dist;
    vec3 a = abs(vec3(vP.x / uR, (vP.y - uH * 0.5) / (uH * 0.5), vP.z / uR));
    float k = skySide(normalize(vec3(vP.x, 0.0, vP.z) + 1e-3));
    vec3 warm = vec3(1.0, 0.30, 0.09) * uSunW, cold = vec3(0.10, 0.36, 1.0) * uMoonW;
    vec3 c, n;
    float gloss = 0.0;
    if (a.y > max(a.x, a.z) && vP.y < uH * 0.5) {
      // ---- polished boards, with the windows' light lying along them
      n = vec3(0.0, 1.0, 0.0);
      float b = vP.z / 74.0, id = floor(b), e = abs(fract(b) - 0.5) * 2.0;
      float len = vP.x / 610.0 + fract(id * 0.381) , end = fract(len);
      float tone = fract(sin(id * 12.9 + floor(len) * 78.2) * 43758.5);
      float g = texture2D(uNoise, vec2(vP.x * 0.0011, vP.z * 0.012) + tone).r, g2 = texture2D(uNoise, vec2(vP.x * 0.006, vP.z * 0.07) + tone).r;
      vec3 wood = mix(vec3(0.10, 0.036, 0.014), vec3(0.34, 0.15, 0.055), 0.25 * tone + 0.5 * g + 0.35 * g2);
      float gap = max(smoothstep(0.97, 1.0, e), line((end - 0.5) * 610.0 - 304.0, 1.2));
      c = wood * (1.0 - 0.8 * gap);
      gloss = 0.55 * (1.0 - gap) * (0.6 + 0.6 * g2);
    } else if (a.y > max(a.x, a.z)) {
      // ---- the ceiling, with glow stars stuck to it
      n = vec3(0.0, -1.0, 0.0);
      c = vec3(0.10, 0.09, 0.12);
      vec2 q = vP.xz / 150.0, i = floor(q), f = fract(q) - 0.5;
      float h = fract(sin(dot(i, vec2(12.9, 78.2))) * 43758.5);
      f += (vec2(fract(h * 91.0), fract(h * 37.0)) - 0.5) * 0.5;
      float an = atan(f.x, f.y) + h * 6.0, r = length(f) * (1.0 + 0.38 * cos(an * 5.0));
      vec3 glow = vec3(0.55, 0.95, 0.35);
      if (uLensB.w > 0.5) glow = uLensB.rgb;
      c += glow * step(0.45, h) * smoothstep(0.14, 0.12, r) * 0.9 / max(1e-3, 0.4 + dist * 0.0004);
    } else {
      // ---- a wall
      bool xw = a.x > a.z;
      float side = xw ? (vP.x > 0.0 ? 0.0 : 1.0) : (vP.z > 0.0 ? 2.0 : 3.0);
      float u = xw ? vP.z : vP.x, y = vP.y;
      n = xw ? vec3(-sign(vP.x), 0.0, 0.0) : vec3(0.0, 0.0, -sign(vP.z));
      // paper: broad satin stripes with rockets' worth of stars and moons in foil down them
      float s = u / 105.0, st = step(0.5, fract(s * 0.5));
      vec3 redP = mix(vec3(0.19, 0.035, 0.045), vec3(0.27, 0.07, 0.06), st), bluP = mix(vec3(0.03, 0.065, 0.17), vec3(0.05, 0.12, 0.26), st);
      c = mix(redP, bluP, smoothstep(0.35, 0.65, k)) * (0.85 + 0.3 * texture2D(uNoise, vec2(u, y) * 0.004).r);
      vec2 q = vec2(fract(s) - 0.5, fract(y / 150.0 + st * 0.5) - 0.5) * vec2(105.0, 150.0) / 26.0;
      float cell = mod(floor(y / 150.0 + st * 0.5) + floor(s), 2.0);
      float an = atan(q.x, q.y), star = smoothstep(0.03, 0.0, length(q) * (1.0 + 0.42 * cos(an * 5.0)) - 0.62);
      float moon = smoothstep(0.03, 0.0, length(q) - 0.75) * smoothstep(-0.03, 0.0, length(q - vec2(0.32, 0.16)) - 0.62);
      float foil = mix(star, moon, cell);
      gloss = 0.10 * st + 0.55 * foil;
      c = mix(c, vec3(0.62, 0.42, 0.20), foil * 0.75);
      // panelling below, a rail at its top and a cornice at the ceiling
      // the corners and the foot of the wall lie in shade
      float wain = 330.0;
      if (y < wain) {
        vec2 p = vec2(abs(fract(u / 190.0) - 0.5) * 190.0, abs(y - 185.0));
        float in1 = max(p.x - 72.0, p.y - 92.0);
        c = vec3(0.27, 0.235, 0.21) * (1.0 - 0.45 * line(in1, 3.0)) * (in1 < 0.0 ? 0.9 : 1.0);
        c *= 1.0 + 0.5 * line(in1 + 7.0, 2.0);
        c *= 1.0 - 0.6 * line(y - 52.0, 2.0);
        gloss = 0.16;
      }
      float rail = max(smoothstep(20.0, 16.0, abs(y - wain)), smoothstep(uH - 74.0, uH - 70.0, y));
      c = mix(c, vec3(0.52, 0.48, 0.44) * (0.65 + 0.5 * sin(clamp((y - wain) / 16.0, -1.0, 1.0) * 1.5)), rail);
      // the windows: the panes are holes, and the sky is outside
      for (int i = 0; i < 2; i++) {
        if (abs(uWin[i].x - side) > 0.5) continue;
        vec2 w = vec2(u - uWin[i].y, y - 0.5 * (uWinY.x + uWinY.y)), hw = vec2(uWin[i].z, 0.5 * (uWinY.y - uWinY.x));
        vec2 e = abs(w) - hw;
        float o = max(e.x, e.y);
        if (o < 0.0) {
          vec2 pane = hw * 2.0 / vec2(max(2.0, floor(hw.x / 115.0 + 0.5)), 4.0);
          vec2 pf = abs(fract((w + hw) / pane) - 0.5) * pane;
          float bar = min(pane.x * 0.5 - pf.x, pane.y * 0.5 - pf.y);
          if (bar > 5.5) discard;
          c = vec3(0.50, 0.47, 0.44) * (0.55 + 0.45 * bar / 5.5) * 0.7;
          gloss = 0.2;
        } else {
          // the frame, and curtains hanging either side
          c = mix(c, vec3(0.55, 0.52, 0.48) * (0.7 + 0.3 * smoothstep(0.0, 8.0, o)) , smoothstep(34.0, 32.0, o));
          float cu = e.x - 26.0;
          if (cu > 0.0 && cu < 150.0 && y > uWinY.x - 150.0 && y < uWinY.y + 60.0) {
            float fold = sin(cu * 0.24 + sin(y * 0.004) * 1.4);
            c = mix(vec3(0.42, 0.045, 0.05), vec3(0.03, 0.10, 0.42), smoothstep(0.4, 0.6, k)) * (0.35 + 0.65 * smoothstep(-1.0, 1.0, fold));
            gloss = 0.05;
          }
          // light spilling round the opening
          float sp = exp(-max(o, 0.0) * 0.0045);
          c += c * (i == 0 ? warm * 2.4 : cold * 2.4) * sp;
        }
      }
    }
    // ---- light: each window on its own side, a floor lamp's warmth low down, dusk everywhere
    vec3 sunL = normalize(vec3(uSunDir.x, 0.35, uSunDir.z)), moonL = normalize(vec3(uMoonDir.x, 0.45, uMoonDir.z));
    vec3 L = warm * (0.30 + 1.0 * max(dot(n, sunL), 0.0)) + cold * (0.34 + 1.0 * max(dot(n, moonL), 0.0)) + vec3(0.05, 0.03, 0.07);
    c *= L * mix(1.1, 0.42, smoothstep(0.0, uH * 0.9, vP.y));
    // shade gathers where walls meet
    vec3 q3 = vec3(uR - abs(vP.x), min(vP.y, uH - vP.y), uR - abs(vP.z));
    float near2 = q3.x + q3.y + q3.z - max(q3.x, max(q3.y, q3.z)) - min(q3.x, min(q3.y, q3.z));
    c *= 0.38 + 0.62 * smoothstep(0.0, 420.0, near2);
    if (gloss > 0.0) {
      vec3 r = reflect(V, n);
      float f = 0.06 + 0.94 * pow(1.0 - max(dot(-V, n), 0.0), 5.0);
      vec3 rr = normalize(vec3(r.x, abs(r.y) * 0.7 + 0.02, r.z));
      c += (skyBase(rr) * 0.7 + skyGlow(rr) * 1.6) * f * gloss;
    }
    float fo = 1.0 - exp(-dist * uHaze * 0.9);
    gl_FragColor = vec4(mix(c, haze(V) * 0.75, fo), 1.0);
  }`;

// The surface the course stands on, lit and shadowed. kind: 0 boards, 1 a quilt, 2 a braided rug.
function topMaterial(kind, hx, hz) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.5, metalness: 0 });
  return patchNext(m, {
    per: SOLID(), key: `toptop${kind}`, uniforms: { uTopH: { value: new THREE.Vector2(hx, hz) } },
    vertPars: 'varying vec2 vQ;', vert: 'vQ = vec2(position.x, -position.y);', pars: 'varying vec2 vQ; uniform vec2 uTopH;\nfloat th1(float x){ return fract(sin(x * 91.3458) * 47453.5453); }',
    body: `
      vec2 p = vQ; vec4 g0 = texture2D(uNoise, p * 0.031); float fw = max(fwidth(p.x), fwidth(p.y));
      #if ${kind} == 0
        // a wooden top: wide boards, open grain, years of varnish with rings and scuffs in it
        float b = p.y / 24.0, id = floor(b), e = abs(fract(b) - 0.5) * 24.0;
        float len = p.x / 260.0 + th1(id) , bay = floor(len), tone = th1(id * 3.1 + bay * 7.7);
        float g = texture2D(uNoise, vec2(p.x * 0.0021, p.y * 0.030) + tone * 5.0).r, g2 = texture2D(uNoise, vec2(p.x * 0.012, p.y * 0.21) + tone).r;
        float ring = 0.5 + 0.5 * sin(g * 52.0 + p.y * 0.25);
        diffuseColor.rgb = mix(vec3(0.085, 0.030, 0.012), vec3(0.34, 0.145, 0.05), 0.30 * tone + 0.42 * ring + 0.32 * g2);
        float gap = max(smoothstep(11.55 - fw, 11.85, e), smoothstep(129.3 - fw, 129.8, abs(fract(len) - 0.5) * 260.0));
        diffuseColor.rgb *= 1.0 - 0.8 * gap;
        float scuff = smoothstep(0.5, 0.68, g0.r);
        nRough = 0.20 + 0.22 * g2 + 0.25 * scuff + 0.4 * gap;
        nBump += (viewMatrix * vec4(0.0, 0.0, (g2 - 0.5) * 0.10, 0.0)).xyz * (1.0 - smoothstep(0.3, 1.5, fw));
      #elif ${kind} == 1
        // a patchwork quilt: puffed squares, a stitched seam round each, prints that differ
        vec2 q = p / 42.0, id = floor(q), f = fract(q) - 0.5;
        float h = th1(id.x * 1.7 + id.y * 9.1), h2 = th1(id.x * 5.3 - id.y * 3.7);
        vec3 A = h < 0.36 ? vec3(0.42, 0.05, 0.06) : h < 0.72 ? vec3(0.04, 0.12, 0.42) : vec3(0.50, 0.42, 0.32);
        vec3 B = A * 0.45 + vec3(0.10, 0.09, 0.08);
        vec2 pr = f * 42.0;
        float pt = h2 < 0.33 ? step(0.0, sin(pr.x * 1.2)) : h2 < 0.66 ? step(length(fract(pr / 6.0) - 0.5), 0.26) : step(0.0, sin(pr.x * 0.9) * sin(pr.y * 0.9));
        diffuseColor.rgb = mix(A, B, pt * (1.0 - smoothstep(0.8, 3.0, fw)) + 0.4 * smoothstep(0.8, 3.0, fw));
        vec2 e = abs(f); float ed = max(e.x, e.y);
        diffuseColor.rgb *= 0.35 + 0.65 * smoothstep(0.5, 0.40, ed);
        float stitch = smoothstep(0.012, 0.004, abs(ed - 0.452)) * step(0.4, fract((e.x > e.y ? f.y : f.x) * 14.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.7, 0.64, 0.5), stitch * (1.0 - smoothstep(0.3, 1.2, fw)));
        nRough = 0.95;
        nBump += (viewMatrix * vec4(f.x * smoothstep(0.1, 0.5, e.x), 0.0, f.y * smoothstep(0.1, 0.5, e.y), 0.0)).xyz * 1.3;
        nBump += (viewMatrix * vec4(g0.b - 0.5, 0.0, g0.a - 0.5, 0.0)).xyz * 0.35;
      #else
        // a braided rug: cords laid round and round
        vec2 e = abs(p) / uTopH;
        float d = max(length(max(abs(p) - uTopH * 0.35, 0.0)), 0.0);
        float r = d / 9.0, id = floor(r), f = fract(r) - 0.5;
        float along = atan(p.y, p.x) * max(length(p), 1.0);
        float br = sin(along * 0.55 + (mod(id, 2.0) * 2.0 - 1.0) * f * 5.0);
        float band = th1(floor(id / 3.0) * 3.3);
        vec3 A = band < 0.34 ? vec3(0.36, 0.045, 0.05) : band < 0.68 ? vec3(0.035, 0.10, 0.36) : vec3(0.42, 0.34, 0.24);
        float far = smoothstep(0.8, 4.0, fw);
        diffuseColor.rgb = A * mix((0.45 + 0.55 * smoothstep(0.5, 0.25, abs(f))) * (0.7 + 0.45 * br), 0.72, far) * (0.8 + 0.4 * g0.r);
        nRough = 0.97;
        vec2 o = normalize(max(abs(p) - uTopH * 0.35, 1e-3)) * sign(p);
        nBump += (viewMatrix * vec4(o.x * f, 0.0, o.y * f, 0.0)).xyz * 1.6 * (1.0 - far);
      #endif`,
  });
}

// The furniture, in room units with the floor at 0. Each is there whichever lens you look through.
const FURNITURE = {
  desk(G, x, z, h) {
    G.mat(PAINT.wood, 0.28, 0, 0, T.WOOD, 0.2);
    G.box(x, h - 17, z, 600, 34, 380, 0, 6);
    G.mat(PAINT.dark, 0.35, 0, 0, T.WOOD, 0.5);
    for (const s of [-1, 1]) for (const t of [-1, 1]) G.prism(x + s * 278, z + t * 168, [[14, -14], [14, 14], [-14, 14], [-14, -14]], 0, h - 34, { s0: 0.7, s1: 1.1 });
    G.box(x + 220, h - 150, z, 150, 230, 350, 0, 5);
    G.mat(PAINT.brass, 0.25, 1, 0, T.METAL);
    for (const y of [80, 150, 220]) G.sphere(x + 220, h - y, z + 182, 9, 14);
  },
  bed(G, x, z, h) {
    G.mat(PAINT.dark, 0.3, 0, 0, T.WOOD, 0.8);
    G.box(x, 105, z, 680, 90, 500, 0, 8);
    G.mat(PAINT.white, 0.9, 0, 0, T.FELT);
    G.box(x, h - 115, z, 650, 225, 470, 0, 40);
    // the blanket, turned back at the pillows and hanging over the sides
    G.mat(PAINT.cherry, 0.9, 0, 0, T.CHECK, 0.4, 3);
    G.box(x - 60, h - 86, z, 552, 186, 494, 0, 34);
    G.mat(PAINT.cream, 0.9, 0, 0, T.FELT);
    G.box(x + 196, h - 60, z, 60, 142, 500, 0, 26);
    G.mat(PAINT.wood, 0.28, 0, 0, T.WOOD, 0.8);
    G.box(x + 350, h / 2 + 130, z, 36, h + 260, 520, 0, 10);
    G.mat(PAINT.white, 0.9, 0, 0, T.FELT);
    for (const t of [-1, 1]) G.box(x + 250, h + 28, z + t * 115, 130, 60, 200, 0.05 * t, 26);
  },
  bookcase(G, x, z, h) {
    G.mat(PAINT.wood, 0.3, 0, 0, T.WOOD, 0.4);
    for (const s of [-1, 1]) G.box(x, h / 2, z + s * 290, 180, h, 20, 0, 3);
    G.box(x - 86, h / 2, z, 8, h, 580, 0, 1);
    const cols = ['cherry', 'cobalt', 'cream', 'yellow', 'mint', 'wine', 'sky'];
    for (let q = 0; q <= 5; q++) {
      const y = (h * q) / 5;
      G.mat(PAINT.wood, 0.3, 0, 0, T.WOOD, 0.1 * q);
      G.box(x, Math.max(10, y - 10), z, 180, 20, 580, 0, 3);
      if (q === 5) break;
      let w = -270;
      for (let n = 0; w < 250; n++) {
        const r = Math.abs(Math.sin(q * 31.7 + n * 12.9) * 437.5) % 1, r2 = (r * 71.3) % 1;
        const t = 16 + r * 22;
        if (r2 < 0.14) { w += 40; continue; }
        G.mat(PAINT[cols[Math.floor(r2 * 7)]], 0.55, 0, 0, T.PLASTIC, r);
        G.box(x + 6, y + (h / 5) * (0.30 + 0.09 * r), z + w + t / 2, 130, (h / 5) * (0.58 + 0.18 * r), t - 1, 0, 2);
        w += t;
      }
    }
  },
  shelf(G, x, z, h) {
    G.mat(PAINT.wood, 0.3, 0, 0, T.WOOD, 0.9);
    G.box(x, h - 12, z, 680, 24, 150, 0, 4);
    G.mat(PAINT.brass, 0.3, 1, 0, T.METAL);
    for (const s of [-1, 1]) G.beam([x + s * 250, h - 24, z + 60], [x + s * 250, h - 160, z - 70], 7);
  },
};
// The toys of the other courses, standing where those courses are.
const TOYS = {
  table(G, x, y, z) {
    G.mat(PAINT.cherry, 0.2, 0, 0, T.PLASTIC);
    G.box(x, y + 50, z, 150, 40, 260, 0, 6);
    G.mat(PAINT.navy, 0.2, 0, 0, T.PLASTIC);
    G.box(x, y + 130, z + 125, 160, 130, 26, 0, 6);
    G.mat([1, 0.55, 0.15], 0.3, 0, 1.6, T.LAMP);
    G.box(x, y + 135, z + 110, 130, 80, 4, 0, 1);
    G.mat(PAINT.chrome, 0.1, 1, 0, T.METAL);
    for (const s of [-1, 1]) for (const t of [-1, 1]) G.beam([x + s * 62, y, z + t * 110], [x + s * 62, y + 40, z + t * 110], 5);
  },
  dominoes(G, x, y, z) {
    for (let k = 0; k < 9; k++) {
      const lean = k > 5 ? (k - 5) * 0.42 : 0, px = x - 160 + k * 40;
      G.mat(k % 2 ? PAINT.cobalt : PAINT.cherry, 0.2, 0, 0, T.PLASTIC);
      G.beam([px, y, z], [px + Math.sin(lean) * 74, y + Math.cos(lean) * 74, z], 19, 5);
    }
  },
  book(G, x, y, z) {
    for (const s of [-1, 1]) {
      G.mat(PAINT.wine, 0.6, 0, 0, T.CARD, 0.1, 4);
      G.box(x + s * 80, y + 5, z, 156, 8, 190, 0, 1);
      G.mat(PAINT.cream, 0.8, 0, 0, T.CARD, 0.25, 5);
      G.box(x + s * 77, y + 14, z, 148, 12, 180, 0, 1);
    }
    G.mat(PAINT.sky, 0.8, 0, 0, T.CARD, 0.3, 4);
    G.cutout([x, y + 18, z], [[-60, 0], [-60, 100], [-30, 100], [-30, 70], [-12, 70], [0, 130], [12, 70], [30, 70], [30, 100], [60, 100], [60, 0]], 3, 0);
  },
  tiles(G, x, y, z) {
    G.mat(PAINT.wood, 0.3, 0, 0, T.WOOD, 0.3);
    G.box(x, y + 6, z, 170, 12, 170, 0, 3);
    for (let i = 0; i < 15; i++) {
      G.mat(i % 2 ? PAINT.sky : PAINT.coral, 0.2, 0, 0, T.PLASTIC);
      G.box(x + ((i % 4) - 1.5) * 38, y + 14, z + (Math.floor(i / 4) - 1.5) * 38, 35, 10, 35, 0, 3);
    }
  },
  tower(G, x, y, z) {
    for (const s of [-1, 1]) for (const a of [-20, 20]) for (const b of [-20, 20]) {
      G.mat(s > 0 ? PAINT.cobalt : PAINT.cherry, 0.25, 0, 0, T.PLASTIC);
      G.beam([x + s * 70 + a, y, z + b], [x + s * 70 + a, y + 290, z + b], 4);
    }
    G.mat(PAINT.yellow, 0.2, 0, 0, T.PLASTIC);
    for (let k = 0; k < 5; k++) G.beam([x + (k % 2 ? 80 : -80), y + 280 - k * 52, z], [x + (k % 2 ? -80 : 80), y + 250 - k * 52, z], 12, 3);
  },
  cube(G, x, y, z) {
    const C = ['cherry', 'cobalt', 'yellow', 'white', 'mint', 'coral'];
    for (let i = 0; i < 27; i++) {
      const a = i % 3, b = Math.floor(i / 3) % 3, c = Math.floor(i / 9);
      G.mat(PAINT[C[(i * 7 + b) % 6]], 0.2, 0, 0, T.PLASTIC);
      const t = b === 2 ? 0.5 : 0, X = (a - 1) * 42, Z = (c - 1) * 42;
      G.box(x + X * Math.cos(t) + Z * Math.sin(t), y + 21 + b * 42, z - X * Math.sin(t) + Z * Math.cos(t), 40, 40, 40, t, 4);
    }
  },
};

function furnish(G, P) {
  const clear = (x, z, pad = 320) => Math.abs((x - P.at[0]) * P.k) > P.hx + pad * P.k || Math.abs((z - P.at[1]) * P.k) > P.hz + pad * P.k;
  for (const [name, o] of Object.entries(SPOTS)) {
    if (name === P.spot || !clear(o.at[0], o.at[1])) continue;
    FURNITURE[name]?.(G, o.at[0], o.at[1], o.drop);
    TOYS[o.toy](G, o.at[0], o.drop + (name === 'rug' ? 4 : 0), o.at[1]);
  }
  // the rug in the middle of the floor
  if (P.spot !== 'rug' && clear(0, 0, 500)) for (let q = 9; q > 2; q--) {
    G.mat(q % 3 ? (q % 3 === 1 ? PAINT.wine : PAINT.navy) : PAINT.cream, 0.95, 0, 0, T.FELT);
    G.lathe([0, 10 - q, 0], [[70 * q, 0], [70 * q - 4, 4], [0, 4]], { n: 40 });
  }
  // the lava lamp in the corner
  const l = [-1100, 0, -1100];
  G.mat(PAINT.chrome, 0.15, 1, 0, T.METAL);
  G.lathe(l, [[100, 0], [70, 150], [48, 190], [78, 240]]);
  G.lathe(l, [[72, 760], [46, 850], [26, 950], [0, 952]]);
  G.mat([1, 0.16, 0.06], 0.1, 0, 0.12, T.CANDY);
  G.lathe(l, [[78, 240], [100, 420], [96, 520], [72, 760]]);
  // a beach ball and a stack of alphabet blocks, left on the floor
  if (clear(-250, 900)) for (let q = 0; q < 6; q++) {
    G.mat([PAINT.cherry, PAINT.white, PAINT.cobalt][q % 3], 0.25, 0, 0, T.PLASTIC);
    const m = 10;
    G.lathe([-250, 130, 900], Array.from({ length: m + 1 }, (_, i) => [Math.sin((i / m) * Math.PI) * 130, -Math.cos((i / m) * Math.PI) * 130]), { from: (q / 6) * Math.PI * 2, arc: Math.PI / 3, n: 5, axis: [0.4, 0.8, 0.45] });
  }
  if (clear(420, -620)) [[420, 0, -620, 0.3], [545, 0, -600, 0.9], [478, 110, -612, 0.6]].forEach(([x, y, z, a], q) => {
    G.mat([PAINT.yellow, PAINT.coral, PAINT.sky][q], 0.3, 0, 0, T.PLASTIC);
    G.box(x, y + 55, z, 110, 108, 110, a, 9);
  });
}

// Where the sun's and the moon's windows go: the wall each is seen through from the course, wide enough to keep it in view.
function windowsFor(P, dirs) {
  return dirs.map((d) => {
    const t = Math.min((d.x > 0 ? HALF - P.at[0] : -HALF - P.at[0]) / (d.x || 1e-6), (d.z > 0 ? HALF - P.at[1] : -HALF - P.at[1]) / (d.z || 1e-6));
    const x = P.at[0] + d.x * t, z = P.at[1] + d.z * t;
    const xw = Math.abs(Math.abs(x) - HALF) < 1;
    const half = 430;
    const u = Math.max(-HALF + half + 190, Math.min(HALF - half - 190, xw ? z : x));
    return new THREE.Vector3(xw ? (x > 0 ? 0 : 1) : z > 0 ? 2 : 3, u, half);
  });
}

// Light falling in through the windows: sheets of lit dust, one behind each column of panes, there with their own world.
function beams(P, win, dirs, sill) {
  const pos = [], at = [];
  win.forEach((w, i) => {
    const xw = w.x < 1.5, s = w.x === 0 || w.x === 2 ? 1 : -1;
    // (steeper than the sun really stands, or they'd run straight through the course)
    const d = new THREE.Vector3(-dirs[i].x, -0.42 - 0.1 * i, -dirs[i].z).normalize();
    const n = 5;
    for (let q = 0; q < n; q++) for (const slab of [0, 1]) {
      const u = w.y + ((q + 0.5) / n - 0.5) * 2 * w.z * 0.94, hw = (w.z / n) * 0.72;
      const top = Math.min(HEIGHT - 150, sill + 1000), L = 1500;
      const p = (e, y) => (xw ? new THREE.Vector3(s * (HALF - 8), y, u + e) : new THREE.Vector3(u + e, y, s * (HALF - 8)));
      // two sheets a column, crossed, so there's always one to see
      const [a, b] = slab ? [p(-hw, sill), p(hw, top)] : [p(-hw, top), p(hw, sill)];
      const a2 = a.clone().addScaledVector(d, L), b2 = b.clone().addScaledVector(d, L);
      for (const [v, x, y] of [[a, 0, 0], [b, 1, 0], [b2, 1, 1], [a, 0, 0], [b2, 1, 1], [a2, 0, 1]]) {
        pos.push(v.x, v.y, v.z);
        at.push(x, y, i);
      }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('aB', new THREE.Float32BufferAttribute(at, 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...NEXT }, side: THREE.DoubleSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, clipping: true,
    vertexShader: `
      #include <clipping_planes_pars_vertex>
      attribute vec3 aB; varying vec3 vB, vWP;
      void main(){ vB = aB; vec4 w = modelMatrix * vec4(position, 1.0); vWP = w.xyz; vec4 mvPosition = viewMatrix * w; gl_Position = projectionMatrix * mvPosition;
      #include <clipping_planes_vertex>
      }`,
    fragmentShader: `
      #include <clipping_planes_pars_fragment>
      varying vec3 vB, vWP; uniform sampler2D uNoise; uniform float uTime, uSunW, uMoonW;
      void main(){
        #include <clipping_planes_fragment>
        float x = 1.0 - abs(vB.x * 2.0 - 1.0);
        float a = smoothstep(0.0, 0.7, x) * pow(1.0 - vB.y, 1.6) * smoothstep(0.0, 0.03, vB.y);
        float dust = texture2D(uNoise, vWP.xy * 0.0016 + uTime * vec2(0.0016, 0.0011)).r;
        a *= 0.35 + 1.1 * dust;
        a *= smoothstep(30.0, 420.0, distance(vWP, cameraPosition)); // (nothing hangs right in front of the eye)
        vec3 c = mix(vec3(1.0, 0.30, 0.08) * uSunW, vec3(0.10, 0.38, 1.0) * uMoonW, step(0.5, vB.z));
        gl_FragColor = vec4(c * a * 0.075, 1.0);
      }`,
  }));
  m.renderOrder = 3;
  m.frustumCulled = false;
  return m;
}

// next/courses.js `env` for a TOYBOX course. o.top: false if the course lays its own ground; o.haze.
export function roomEnv(env, world, spot, o = {}) {
  const P = (world.roomPlan = roomPlan(world, spot, env.center));
  env.floor.visible = false;
  env.floor.material.visible = false; // (endMap turns the mesh back on)
  NEXT.uHaze.value = env.haze = o.haze ?? 0.00026;
  const R = new THREE.Group();
  R.position.set(env.center.x - P.at[0] * P.k, P.fy, env.center.z - P.at[1] * P.k);
  R.scale.setScalar(P.k);
  env.group.add(R);
  const win = windowsFor(P, [env.sunDir, env.moonDir]);
  if (win[0].x === win[1].x && Math.abs(win[0].y - win[1].y) < 980) {
    // (both on one wall: side by side, whichever is further along staying so)
    const mid = Math.max(-HALF + 1100, Math.min(HALF - 1100, (win[0].y + win[1].y) / 2)), s = Math.sign(win[0].y - win[1].y) || 1;
    win[0].y = mid + s * 490;
    win[1].y = mid - s * 490;
  }
  const sill = Math.max(390, P.S.drop + 20);
  const shell = new THREE.Mesh(new THREE.BoxGeometry(HALF * 2, HEIGHT, HALF * 2).translate(0, HEIGHT / 2, 0), new THREE.ShaderMaterial({
    uniforms: { ...NEXT, uH: { value: HEIGHT }, uR: { value: HALF }, uWin: { value: win }, uWinY: { value: new THREE.Vector2(sill, Math.min(HEIGHT - 130, sill + 1050)) } },
    vertexShader: SHELL_VERT, fragmentShader: SHELL_FRAG, side: THREE.BackSide, fog: false, clipping: true,
  }));
  shell.renderOrder = -8;
  R.add(shell);
  R.add(beams(P, win, [env.sunDir, env.moonDir], sill));
  const per = SOLID();
  const G = new ToyGeo();
  furnish(G, P);
  for (let i = 0; i < G.n; i++) for (const q of [13, 14]) G.a[i * 17 + q] /= DETAIL;
  R.add(new THREE.Mesh(G.buffer(), toyMaterial(per, true)));
  // ---- the top the course stands on, and the piece of furniture under it
  if (o.top !== false) {
    const top = new THREE.Mesh(new THREE.PlaneGeometry(P.hx * 2, P.hz * 2), topMaterial(P.S.top === 'quilt' ? 1 : P.S.top === 'rug' ? 2 : 0, P.hx, P.hz));
    top.rotation.x = -Math.PI / 2;
    top.position.set(env.center.x, P.y, env.center.z);
    top.receiveShadow = true;
    env.group.add(top);
    if (P.S.drop) {
      const E = new ToyGeo();
      E.mat(P.S.top === 'quilt' ? PAINT.white : PAINT.wood, 0.35, 0, 0, P.S.top === 'quilt' ? T.FELT : T.WOOD, 0.3);
      E.box(env.center.x, P.y - 18, env.center.z, P.hx * 2 + 8, 34, P.hz * 2 + 8, 0, 5);
      const edge = new THREE.Mesh(E.buffer(), toyMaterial(per, true));
      env.group.add(edge);
    }
  }
  // ---- reflections come from the room, not the open sky
  env.bake = (app) => { env.envs ||= bakeSkies(app); };
}

// A course's entry: the bedroom, and nothing of the city's (no skyline, lamp standards or columns).
export const TOYBOX = (spot, o = {}) => ({ skyline: false, lamps: false, columns: false, floor: false, haze: o.haze ?? 0.00026, env: (env, world) => roomEnv(env, world, spot, o) });
void M; void BOTH; void RED; void BLUE;
