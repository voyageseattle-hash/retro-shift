// Neon on the towers: blade signs hung off the walls that face the road, and big screens. All of it is drawn in code, for
// businesses that don't exist (and a few of this studio's own). A sign belongs to its tower's world and goes when it goes.

import * as THREE from '../../vendor/three.js';
import { KIND, patchNext } from './shade.js';
import { Geo, LOOK } from './geo.js';
import { worldOf } from './layers.js';

// The atlas: eight blades (128 x 512) along the top half, four screens (256 x 256, shown 2:1 wide) under them, then bars.
const BLADES = {
  red: ['EMBER', 'FOUNDRY', 'LAST LINE', 'CINDER'],
  blue: ['MOONRISE', 'GLASSWORKS', 'NIGHT TIDE', 'COLD LIGHT'],
};
const SCREENS = {
  red: [['FORBIDDEN', 'FRUIT', 'take a bite'], ['GREAT', 'WEDGE', 'live tonight']],
  blue: [['SHIFT', 'CELLS', 'never run dry'], ['HOTEL', 'NOCTURNE', 'rooms by the hour hand']],
};
const INK = { red: ['#ff3b1f', '#ffb347', '#3a0503'], blue: ['#2f8cff', '#b9f1ff', '#02123a'] };

let TEX = null;
function atlas() {
  if (TEX) return TEX;
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1024;
  const g = cv.getContext('2d');
  TEX = new THREE.CanvasTexture(cv);
  TEX.colorSpace = THREE.SRGBColorSpace;
  TEX.anisotropy = 8;
  TEX.userData.shared = true; // (kept between races)
  const font = (px) => `${px}px 'Russo One', 'Chakra Petch', sans-serif`;
  const fit = (t, px, w) => {
    g.font = font(px);
    while (g.measureText(t).width > w && px > 12) g.font = font((px -= 2));
    return px;
  };
  const draw = () => {
    g.fillStyle = '#000';
    g.fillRect(0, 0, 1024, 1024);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    ['red', 'blue'].forEach((wk, W) => {
      const [hot, pale, deep] = INK[wk];
      BLADES[wk].forEach((t, k) => {
        const x = (W * 4 + k) * 128;
        const solid = k % 2 === 1;
        g.fillStyle = solid ? hot : deep;
        g.fillRect(x + 4, 4, 120, 504);
        g.strokeStyle = solid ? pale : hot;
        g.lineWidth = 7;
        g.strokeRect(x + 11, 11, 106, 490);
        // an emblem, then the name reading down the blade
        g.save();
        g.translate(x + 64, 66);
        g.fillStyle = g.strokeStyle = solid ? deep : pale;
        g.lineWidth = 9;
        g.beginPath();
        if (wk === 'red') { for (let q = 0; q < 3; q++) g[q ? 'lineTo' : 'moveTo'](Math.sin((q * Math.PI * 2) / 3) * 34, -Math.cos((q * Math.PI * 2) / 3) * 34 + 4); g.closePath(); } else g.arc(0, 0, 27, 0.5, 5.6);
        k % 2 ? g.fill() : g.stroke();
        g.restore();
        g.save();
        g.translate(x + 66, 302);
        g.rotate(Math.PI / 2);
        fit(t, 84, 350);
        g.fillStyle = solid ? deep : pale;
        g.fillText(t, 0, 0);
        g.restore();
      });
      SCREENS[wk].forEach(([a, b, sub], k) => {
        const x = (W * 2 + k) * 256, y = 512;
        const G = g.createLinearGradient(x, y, x + 256, y + 256);
        G.addColorStop(0, k ? deep : hot);
        G.addColorStop(1, k ? hot : deep);
        g.fillStyle = G;
        g.fillRect(x, y, 256, 256);
        g.save();
        g.beginPath();
        g.rect(x, y, 256, 256);
        g.clip();
        g.globalAlpha = 0.35;
        g.strokeStyle = pale;
        g.lineWidth = 10;
        for (let q = 0; q < 6; q++) { g.beginPath(); g.arc(x + 210, y + 210, 30 + q * 34, 0, 7); g.stroke(); }
        g.restore();
        g.fillStyle = '#fff';
        fit(a, 66, 224);
        g.fillText(a, x + 128, y + 80);
        fit(b, 66, 224);
        g.fillText(b, x + 128, y + 146);
        g.fillStyle = pale;
        fit(sub, 26, 220);
        g.fillText(sub, x + 128, y + 208);
      });
    });
    TEX.needsUpdate = true;
  };
  draw();
  document.fonts?.ready.then(draw);
  return TEX;
}

function adMaterial(per, seedKey) {
  const m = new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.18, metalness: 0.2, color: 0x030304 });
  return patchNext(m, {
    per, key: `ads${seedKey}`, uniforms: { uAds: { value: atlas() } },
    vertPars: 'attribute vec4 aU; varying vec4 vA;', vert: 'vA = aU;', pars: 'varying vec4 vA; uniform sampler2D uAds;',
    body: `
      vec3 ad = texture2D(uAds, vA.xy).rgb;
      // lit from behind in rows of lamps; now and then one of them has a bad connection
      float row = 0.80 + 0.20 * sin(vWP.y * 26.0) * (1.0 - smoothstep(0.1, 0.5, fwidth(vWP.y * 4.0)));
      float bad = step(0.86, vA.z), t = uTime * 9.0 + vA.z * 70.0;
      float flick = 1.0 - bad * 0.75 * step(0.80, fract(sin(floor(t) * 12.9898) * 43758.5453));
      float sweep = 1.0 + 0.8 * smoothstep(0.93, 1.0, sin(uTime * 1.1 + vA.z * 40.0 - vWP.y * 0.16));
      nEmis += ad * row * flick * sweep * 1.75;`,
  });
}

// One pass over the towers, once they're all up: the ones by the road get something to say.
export function buildAds(L) {
  const world = L.world;
  const path = world.main;
  if (!L.towers || !path) return;
  const by = new Map();
  let k = 0;
  for (const T of L.towers) {
    const wk = worldOf(T.mask);
    if ((wk !== 'red' && wk !== 'blue') || T.h < 22) continue;
    // the nearest bit of road
    let best = 1e9, bi = 0;
    for (let i = 0; i < path.N; i += 2) {
      const q = (path.px[i] - T.x) ** 2 + (path.pz[i] - T.z) ** 2;
      if (q < best) { best = q; bi = i; }
    }
    const dist = Math.sqrt(best);
    if (dist > 120) continue;
    const ry = path.py[bi], top = T.y0 + T.h * 0.62;
    if (top < ry + 12) continue;
    k++;
    const rnd = (n) => { const s = Math.sin(T.x * 3.17 + T.z * 7.31 + n * 41.7) * 43758.5; return s - Math.floor(s); };
    const cs = Math.cos(T.yaw), sn = Math.sin(T.yaw);
    // the wall that faces it best
    const dx = path.px[bi] - T.x, dz = path.pz[bi] - T.z;
    const lx = dx * cs - dz * sn, lz = dx * sn + dz * cs;
    const onX = Math.abs(lx) / T.w > Math.abs(lz) / T.d;
    const side = Math.sign(onX ? lx : lz) || 1;
    const n = onX ? [cs * side, 0, -sn * side] : [sn * side, 0, cs * side];
    const u = [n[2], 0, -n[0]]; // along the wall
    const wall = (onX ? T.w : T.d) / 2, wide = onX ? T.d : T.w;
    let A = by.get(T.mask);
    if (!A) by.set(T.mask, (A = new Geo()));
    const G = L.g(T.mask, T.x, T.z), K = LOOK[wk];
    const at = (o, a, y) => [T.x + n[0] * o + u[0] * a, y, T.z + n[2] * o + u[2] * a];
    const yawN = Math.atan2(n[0], n[2]);
    const seed = rnd(1);
    const w0 = wk === 'red' ? 0 : 1;
    if (rnd(2) < 0.7) {
      // ---- a blade: hung edge-on to the wall, so it's read by whoever is coming down the road
      const H = Math.min(26, Math.max(12, (top - ry) * 0.6)), W = H / 4;
      const y0 = ry + 5 + rnd(3) * Math.max(0, Math.min(16, top - ry - H - 5));
      const a = (rnd(4) - 0.5) * wide * 0.5, o0 = wall * 0.96 + 0.9;
      const cell = (w0 * 4 + Math.floor(rnd(5) * 4)) / 8;
      const mid = at(o0 + W / 2, a, y0 + H / 2);
      G.mat(K.trim.map((x) => x * 0.3), 0.35, 0.9);
      G.box(mid[0], mid[1], mid[2], 0.44, H + 0.5, W + 0.4, yawN, 0.1);
      for (const t of [0.14, 0.86]) G.beam(at(wall * 0.7, a, y0 + H * t), at(o0 + 0.2, a, y0 + H * t), 0.16);
      A.mat([1, 1, 1], 0.2, 0, 1, KIND.PLAIN, seed);
      for (const s of [-1, 1]) {
        const e = a + s * 0.25;
        // (each face reads the right way round)
        const [f0, f1] = s > 0 ? [0, 1] : [1, 0];
        A.quad(at(o0, e, y0), at(o0 + W, e, y0), at(o0 + W, e, y0 + H), at(o0, e, y0 + H), [u[0] * s, 0, u[2] * s],
          [[cell + (f1 * 0.97 + 0.015) / 8, 0.502], [cell + (f0 * 0.97 + 0.015) / 8, 0.502], [cell + (f0 * 0.97 + 0.015) / 8, 0.998], [cell + (f1 * 0.97 + 0.015) / 8, 0.998]]);
      }
    } else {
      // ---- a screen, flat on the wall
      const W = Math.min(wide * 0.86, 30), H = W * 0.56;
      if (top - ry < H + 8) continue;
      const y0 = ry + 7 + rnd(3) * Math.max(0, Math.min(18, top - ry - H - 8)), o = wall + 0.7;
      const c = at(wall + 0.2, 0, y0 + H / 2);
      G.mat(K.trim.map((x) => x * 0.3), 0.35, 0.9);
      G.box(c[0], c[1], c[2], W + 0.8, H + 0.8, 0.8, yawN, 0.12);
      const x0 = (w0 * 2 + Math.floor(rnd(5) * 2)) / 4;
      A.mat([1, 1, 1], 0.2, 0, 1, KIND.PLAIN, seed);
      A.quad(at(o, -W / 2, y0), at(o, W / 2, y0), at(o, W / 2, y0 + H), at(o, -W / 2, y0 + H), n, [[x0 + 0.002, 0.252], [x0 + 0.248, 0.252], [x0 + 0.248, 0.498], [x0 + 0.002, 0.498]]);
    }
  }
  for (const [mask, A] of by) {
    if (!A.n) continue;
    const mat = adMaterial(L.per(mask), worldOf(mask));
    L.extra.push({ mask, mat });
    const o = new THREE.Mesh(A.buffer(), mat);
    o.userData.mask = mask;
    L.group.add(o);
  }
}
