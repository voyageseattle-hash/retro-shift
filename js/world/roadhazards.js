// Road hazards that slow you or throw you about, but never stop you dead: a third of the solid blocks in the obstacle
// fields (and a few chicane gates) become one of these, so a field is a run of choices rather than a wall of cubes.
//
//   SLICK   a patch of glazed road. On it the grip goes and the steering goes soft: you slide on the line you came in
//           on. A gate turned SLICK glazes its half of the road.
//   GLITCH  a little knot of corrupted cubes hanging over the road. Clip it and the car is scrambled into a short spin.
//           It pops when hit and knits back a few seconds later.
//   KICKER  a short ramp across part of the road. Take it and you're thrown up and on along the road with a small
//           boost, a link in the SHIFT CHAIN. Skirt it and nothing happens: it's there for whoever wants it.
//
// Each keeps the world of the piece it replaced (a red-world block becomes a red-world hazard), so the lens still
// decides: a red SLICK is gone if you're looking through BLUE, the same as the block was.

import * as THREE from '../../vendor/three.js';
import { M, COLORS, colorForMask } from './shift.js';
import { spot } from './curved.js';

// Courses whose roads are flat enough, and laid out plainly enough, for a KICKER's flight. Elsewhere it's a GLITCH.
const KICK_OK = new Set(['core', 'layered', 'tunnels', 'orbital', 'city', 'void', 'helix', 'fractal', 'lattice', 'ruins']);
const KINDS = ['kicker', 'glitch', 'slick'];

// The swap, done once on each course's data: every third plain block (the 2nd, 5th, 8th, ...) and every third chicane
// gate (the 3rd, 6th, ...) is taken out of `obstacles` and laid as a hazard in `hazards`. Blocks that move, doors, a
// mirror house's gates and anything on a branch keep what they are.
export function swapBlocks(def) {
  const obs = def.obstacles;
  if (!obs?.length || def.hazards) return def;
  const keep = [];
  const hz = [];
  let nb = 0;
  let ng = 0;
  let kind = def.num ? parseInt(def.num, 10) % 3 : 0;
  for (const o of obs) {
    const type = o.type || 'block';
    const plain = !o.sweep && !o.door && !o.path && o.mirror === undefined && o.page === undefined;
    if (plain && type === 'block' && nb++ % 3 === 1) {
      let k = KINDS[kind++ % 3];
      if (k === 'kicker' && !KICK_OK.has(def.id)) k = 'glitch';
      hz.push({ kind: k, at: o.at, lat: o.lat ?? 0, mask: o.mask ?? M.R, size: o.size ?? 3 });
      continue;
    }
    if (plain && type === 'gate' && ng++ % 3 === 2) {
      // half the road, glazed, on the side the gate stood
      hz.push({ kind: 'slick', at: o.at, lat: Math.sign(o.lat || 1) * 0.5, mask: o.mask ?? M.R, size: 6, half: true });
      continue;
    }
    keep.push(o);
  }
  def.obstacles = keep;
  def.hazards = hz;
  return def;
}

const hot = (mask) => (mask === M.R || mask === M.RO ? COLORS.redHot : mask === M.B || mask === M.BO ? COLORS.blueHot : COLORS.white);
const _p = new THREE.Vector3();

// Lay one hazard on `track` (a TrackWorld). Called from buildFeatures, once the roads and their masks exist.
export function addHazard(track, h) {
  const path = track.pathOf(h);
  const hw = path.halfW;
  let kind = h.kind;
  const mask = h.mask ?? M.R;
  // a KICKER's flight lands about 40 m on: if the road there isn't there in every lens, it's a GLITCH instead
  if (kind === 'kicker') {
    const i0 = path.index(h.at);
    const n = Math.round(60 / path.ds);
    for (let q = 0; q < n; q++) if (path.mask[path.wrap(i0 + q)] !== M.ALL || path.warpK?.[path.wrap(i0 + q)] > 0) kind = 'glitch';
  }
  const i = path.index(h.at);
  const lat = h.half ? h.lat * hw : Math.max(-hw + 3, Math.min(hw - 3, (h.lat ?? 0) * hw));
  const L = track.layers;
  const col = colorForMask(mask);
  // (drawn pieces go where the road is drawn; meshes hung on spot() take the flat point, and the spot bends them)
  const pt = (i2, la, y) => path.wpoint(path.wrap(Math.round(i2)), la, y, new THREE.Vector3());
  const rec = { kind, path, i, f: path.frac(i), lat, mask, root: null, taken: 0 };

  if (kind === 'slick') {
    // a long lozenge of glaze: a pale sheen, a crisp outline and diagonal streaks, all lying on the road
    const w = h.half ? hw * 0.5 - 0.2 : Math.max(2.8, (h.size ?? 3) * 1.1);
    const len = h.half ? 12 : 14;
    const n = Math.max(3, Math.round(len / path.ds));
    const i0 = i - Math.round(n / 2);
    const shape = (k) => {
      const u = k / n;
      // (narrower at the ends, so it reads as a spill rather than a painted box)
      return w * (h.half ? 1 : 0.55 + 0.45 * Math.sin(Math.PI * u));
    };
    const glaze = hot(mask);
    for (let k = 0; k < n; k++) {
      const a = shape(k);
      const b = shape(k + 1);
      L.quad(mask, pt(i0 + k, lat - a, 0.05), pt(i0 + k, lat + a, 0.05), pt(i0 + k + 1, lat + b, 0.05), pt(i0 + k + 1, lat - b, 0.05), glaze, 0.5);
      L.line(mask, pt(i0 + k, lat - a, 0.07), pt(i0 + k + 1, lat - b, 0.07), 0xffffff);
      L.line(mask, pt(i0 + k, lat + a, 0.07), pt(i0 + k + 1, lat + b, 0.07), 0xffffff);
      L.line(mask, pt(i0 + k, lat - a - 0.25, 0.07), pt(i0 + k + 1, lat - b - 0.25, 0.07), col);
      L.line(mask, pt(i0 + k, lat + a + 0.25, 0.07), pt(i0 + k + 1, lat + b + 0.25, 0.07), col);
      // streaks: short slashes across, like light on ice
      if (k % 2 === 0 && k > 0) {
        const s = a * 0.7;
        L.line(mask, pt(i0 + k, lat - s, 0.08), pt(i0 + k + 1, lat - s * 0.2, 0.08), 0xffffff);
        L.line(mask, pt(i0 + k, lat + s * 0.2, 0.08), pt(i0 + k + 1, lat + s, 0.08), col);
      }
    }
    L.line(mask, pt(i0, lat - shape(0), 0.07), pt(i0, lat + shape(0), 0.07), glaze);
    L.line(mask, pt(i0 + n, lat - shape(n), 0.07), pt(i0 + n, lat + shape(n), 0.07), glaze);
    // a glint that runs over it
    const mats = L.materials(mask);
    const glint = new THREE.LineSegments(new THREE.BufferGeometry(), mats.wire);
    glint.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1.6, 0, 0, 1.6, 0, 0, 0, 0, -0.6, 0, 0, 0.6], 3));
    const root = new THREE.Group();
    root.add(glint);
    spot(track, path, i).add(root);
    rec.root = root;
    track.animated.push((t) => {
      const u = ((t * 0.35 + i * 0.013) % 1);
      const k = i0 + u * n;
      path.point(path.wrap(Math.floor(k)), lat + Math.sin(t * 2 + i) * w * 0.4, 0.12, root.position);
      root.rotation.y = Math.atan2(path.thx[path.wrap(i)], path.thz[path.wrap(i)]);
      glint.scale.setScalar(0.6 + 0.5 * Math.abs(Math.sin(t * 5 + i)));
    });
    Object.assign(rec, { w, len: (len / 2) });
  } else if (kind === 'glitch') {
    // a knot of small cubes that won't hold still, hung at bumper height over a ring on the road
    const mats = L.materials(mask);
    const root = new THREE.Group();
    const cubes = [];
    const box = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.85, 0.85, 0.85));
    const white = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending });
    for (let k = 0; k < 7; k++) {
      const c = new THREE.LineSegments(box, k % 3 === 0 ? white : mats.wire);
      c.userData.home = new THREE.Vector3(Math.sin(k * 2.4) * 0.7, Math.cos(k * 1.7) * 0.5, Math.sin(k * 4.1) * 0.7);
      cubes.push(c);
      root.add(c);
    }
    // the core: a hollow cube a size up, half turned
    const core = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.7, 1.7, 1.7)), mats.wire);
    root.add(core);
    // the warning on the road: a broken ring, and a dashed ring outside it
    const c0 = pt(i, lat, 0.06);
    const fw = new THREE.Vector3(path.thx[i], 0, path.thz[i]).normalize();
    const rt = pt(i, lat + 1, 0.06).sub(c0).normalize();
    const at = (a, r) => c0.clone().addScaledVector(fw, Math.cos(a) * r).addScaledVector(rt, Math.sin(a) * r);
    for (let k = 0; k < 12; k++) {
      const a0 = (k / 12) * Math.PI * 2;
      const a1 = ((k + 0.7) / 12) * Math.PI * 2;
      if (k % 4 !== 3) L.line(mask, at(a0, 1.9), at(a1, 1.9), hot(mask));
      if (k % 2 === 0) L.line(mask, at(a0, 2.8), at(a0 + 0.25, 2.8), col);
    }
    // a thin beacon over it, so it's picked out from a long way back
    L.line(mask, pt(i, lat, 2.4), pt(i, lat, 7), hot(mask));
    L.line(mask, pt(i, lat - 0.6, 6.2), pt(i, lat, 7), 0xffffff);
    L.line(mask, pt(i, lat + 0.6, 6.2), pt(i, lat, 7), 0xffffff);
    path.point(i, lat, 1.25, root.position);
    root.rotation.y = Math.atan2(path.thx[i], path.thz[i]);
    spot(track, path, i).add(root);
    rec.root = root;
    let step = -1;
    track.animated.push((t) => {
      root.visible = rec.taken <= 0;
      if (!root.visible) return;
      core.rotation.set(t * 0.9, t * 1.3, 0);
      // it judders: every cube jumps to a new spot a dozen times a second, now and then the whole knot slips sideways
      const s = Math.floor(t * 12);
      if (s === step) return;
      step = s;
      const r = (q) => (((Math.sin((s + q) * 12.9898 + i * 78.233) * 43758.5453) % 1) + 1) % 1;
      cubes.forEach((c, k) => {
        c.position.copy(c.userData.home).multiplyScalar(0.8 + r(k) * 0.6);
        c.position.x += (r(k + 9) - 0.5) * 0.5;
        c.scale.setScalar(0.6 + r(k + 3) * 0.7);
      });
      root.position.y = path.py[i] + 1.25 + (r(40) - 0.5) * 0.3;
      core.scale.set(1 + (r(50) > 0.85 ? 0.6 : 0), 1, 1);
    });
    Object.assign(rec, { w: 1.4, len: 1.4 });
  } else {
    // KICKER: a short, steep chevron ramp, part of the road wide, with rails up its sides and a lip
    const w = 2.6;
    const n = Math.max(3, Math.round(7 / path.ds));
    const H = 1.7;
    const glow = hot(mask);
    for (let k = 0; k < n; k++) {
      const y0 = 0.06 + (k / n) * H;
      const y1 = 0.06 + ((k + 1) / n) * H;
      L.quad(mask, pt(i + k, lat - w, y0), pt(i + k, lat + w, y0), pt(i + k + 1, lat + w, y1), pt(i + k + 1, lat - w, y1), col, 0.6 + (k / n) * 0.8);
      // chevrons pointing up the ramp
      L.line(mask, pt(i + k, lat - w * 0.7, y0 + 0.02), pt(i + k + 1, lat, y1 + 0.02), glow);
      L.line(mask, pt(i + k, lat + w * 0.7, y0 + 0.02), pt(i + k + 1, lat, y1 + 0.02), glow);
      for (const s of [-1, 1]) {
        L.line(mask, pt(i + k, lat + s * w, y0), pt(i + k + 1, lat + s * w, y1), glow);
        // the ramp's sides drop to the road
        L.line(mask, pt(i + k + 1, lat + s * w, y1), pt(i + k + 1, lat + s * w, 0.05), col);
      }
    }
    L.line(mask, pt(i + n, lat - w, H + 0.06), pt(i + n, lat + w, H + 0.06), 0xffffff);
    L.line(mask, pt(i, lat - w, 0.06), pt(i, lat + w, 0.06), glow);
    // a little pennant post at each corner of the lip, so it's seen from a way off
    for (const s of [-1, 1]) {
      const base = pt(i + n, lat + s * (w + 0.3), 0);
      const top = _p.copy(base).setY(base.y + 3.2);
      L.line(mask, base, top.clone(), glow);
      L.line(mask, top.clone(), top.clone().setY(top.y - 0.8).add(new THREE.Vector3(path.thx[path.wrap(i + n)] * -1.2, 0, path.thz[path.wrap(i + n)] * -1.2)), 0xffffff);
    }
    Object.assign(rec, { w, len: n * path.ds, n });
  }
  track.hazards.push(rec);
  return rec;
}
