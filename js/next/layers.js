// The NEXT GEN stand-in for world/layers.js. It takes the same calls the courses already make (a box here, a tower there, a
// line, a glowing quad), and answers with solid, lit geometry in place of lines. So a course's layout, its worlds and what
// each lens hides are untouched: only what a piece is made of changes. Everything is batched by world and by map square,
// and a lens change dissolves a world (shade.js) instead of fading it.

import * as THREE from '../../vendor/three.js';
import { Layers } from '../world/layers.js';
import { colorForMask, solidIn, RED, BLUE, BOTH, M } from '../world/shift.js';
import { damp } from '../core/util.js';
import { WAVE } from '../world/fx.js';
import { Geo, STRIDE, LOOK, redTower, blueTower, chamfered, arr } from './geo.js';
import { NEXT, KIND, LENS_TINT, uberMaterial, noiseTexture } from './shade.js';
import { buildAds } from './ads.js';
import { glowMesh } from './glow.js';

const _c = new THREE.Color(), _u = new THREE.Vector3(), _v = new THREE.Vector3();
const CELL = 220; // metres: pieces are drawn in map squares, so what's behind you costs nothing
const EDGE = { [BOTH]: new THREE.Color(0.9, 0.25, 1), [RED]: new THREE.Color(1, 0.16, 0.05), [BLUE]: new THREE.Color(0.08, 0.5, 1) };

export const worldOf = (mask) => (mask === M.R || mask === M.RO ? 'red' : mask === M.B || mask === M.BO ? 'blue' : mask === M.X ? 'both' : 'all');

export class NextLayers extends Layers {
  constructor(world) {
    super();
    this.next = true;
    this.world = world;
    this.geos = new Map();
    this.uber = new Map();
    this.pers = new Map();
    this.extra = []; // { mask, per }: other materials that follow a world (the road)
    this.count = 0;
    NEXT.uNoise.value = noiseTexture();
    // (a fresh course starts with everything where it is)
    NEXT.uLensA.value.copy(LENS_TINT[BOTH]);
    NEXT.uLensB.value.copy(LENS_TINT[BOTH]);
  }

  // The dissolve levels of a world, shared by all its materials.
  per(mask) {
    let p = this.pers.get(mask);
    if (!p) {
      this.pers.set(mask, (p = { uFrom: { value: 1 }, uTo: { value: 1 }, uLv: { value: 1 } }));
      if (!this.level.has(mask)) this.level.set(mask, 1);
      this.materials(mask);
    }
    return p;
  }
  mat(mask) {
    let m = this.uber.get(mask);
    if (!m) this.uber.set(mask, (m = uberMaterial(this.per(mask), mask === M.ALL)));
    return m;
  }
  // The builder for a world at a place.
  g(mask, x = 0, z = 0, roof = false) {
    // (the Escher room, rooms.js: a piece belongs to its stair's cell; one near a cell's edge goes in a map square, and
    // build() works out which cells that reaches)
    const region = this.region < 0 && this.auto ? this.auto({ x, z }) : this.region;
    const S = !this.auto ? CELL : region < 0 ? 90 : 1e4;
    const key = `${mask}|${Math.floor(x / S)}|${Math.floor(z / S)}|${region}|${roof ? 1 : 0}`;
    let g = this.geos.get(key);
    if (!g) {
      this.geos.set(key, (g = new Geo()));
      g.mask = mask;
      g.region = region;
      g.roof = roof;
    }
    return g;
  }
  roofs(on) {
    this.world.group.traverse((o) => { if (o.userData.roof) o.visible = on; });
  }
  // The same, for what covers a road (a tunnel): left off the mini map's picture, or it would hide the road there.
  roof(mask, x, z) {
    return this.g(mask, x, z, true);
  }
  // A mesh outside the batch (a moving block): fill(Geo) draws it.
  piece(mask, fill) {
    const G = new Geo();
    fill(G, LOOK[worldOf(mask)]);
    const m = new THREE.Mesh(G.buffer(), this.mat(mask));
    m.castShadow = m.receiveShadow = true;
    return m;
  }

  // ---------------------------------------------------------------- the courses' calls, answered in solids
  // A line is a slim metal strut with a little light in it.
  line(mask, a, b, color = null) {
    this.lineXYZ(mask, a.x, a.y, a.z, b.x, b.y, b.z, color);
  }
  lineXYZ(mask, ax, ay, az, bx, by, bz, color = null) {
    const G = this.g(mask, ax, az);
    _c.set(color ?? colorForMask(mask));
    G.mat([_c.r * 0.5 + 0.02, _c.g * 0.5 + 0.02, _c.b * 0.5 + 0.02], 0.35, 0.8, 0.8);
    G.beam([ax, ay, az], [bx, by, bz], 0.07);
  }
  quad(mask, a, b, c, d, color = null, k = 1) {
    const G = this.g(mask, a.x, a.z);
    _c.set(color ?? colorForMask(mask));
    // (a big panel burns lower than a strip, or it would light the whole frame)
    const size = Math.sqrt(_u.copy(b).sub(a).cross(_v.copy(d).sub(a)).length());
    G.mat([_c.r, _c.g, _c.b], 0.4, 0, (0.35 + 1.0 * k) * Math.min(1, Math.max(0.3, 1.3 / size)), KIND.LED);
    G.quad(arr(a), arr(b), arr(c), arr(d));
  }
  quadFade() {} // (spilled light: the real lights do it)
  fillQuad(mask, a, b, c, d) {
    const G = this.g(mask, a.x, a.z);
    G.mat(LOOK[worldOf(mask)].skin, 0.4, 0.6, 0, KIND.PANEL);
    G.quad(arr(a), arr(b), arr(c), arr(d));
  }
  roadQuad(mask, a, b, c, d) {
    this.fillQuad(mask, a, b, c, d);
  }
  box(mask, cx, cy, cz, w, h, d, yaw = 0, color = null, fill = false) {
    if (fill && this.region < 0) this.solids.push({ mask, cx, cy, cz, hw: w / 2, hh: h / 2, hd: d / 2, cs: Math.cos(yaw), sn: Math.sin(yaw) });
    const G = this.g(mask, cx, cz);
    const L = LOOK[worldOf(mask)];
    if (color) _c.set(color);
    const tint = color ? [_c.r, _c.g, _c.b] : L.light;
    if (!fill) {
      // an open frame
      const cs = Math.cos(yaw), sn = Math.sin(yaw);
      const P = (x, y, z) => [cx + (x * w * cs) / 2 + (z * d * sn) / 2, cy + (y * h) / 2, cz - (x * w * sn) / 2 + (z * d * cs) / 2];
      G.mat(L.trim, 0.35, 0.9);
      const r = Math.min(0.14, Math.max(w, h, d) * 0.02 + 0.03);
      for (const s of [-1, 1]) for (const t of [-1, 1]) {
        G.beam(P(-1, s, t), P(1, s, t), r);
        G.beam(P(s, -1, t), P(s, 1, t), r);
        G.beam(P(s, t, -1), P(s, t, 1), r);
      }
      return;
    }
    // a girder or a plinth: panelled body, a strip of light let into its long side
    const seed = Math.abs(cx * 0.013 + cz * 0.017) % 1;
    G.mat(L.skin.map((x) => x * 1.5), 0.36, 0.8, 0, KIND.PANEL, seed);
    G.box(cx, cy, cz, w, h, d, yaw);
    G.mat(tint, 0.4, 0, 3.4);
    const cs = Math.cos(yaw), sn = Math.sin(yaw);
    const put = (x, y, z, bw, bh, bd) => G.box(cx + x * cs + z * sn, cy + y, cz - x * sn + z * cs, bw, bh, bd, yaw, 0.01);
    if (w > h * 2) for (const s of [-1, 1]) put(0, -h * 0.28, s * (d / 2 + 0.02), w * 0.94, Math.min(0.22, h * 0.12), 0.06);
    else if (h > w * 2) for (const s of [-1, 1]) put(0, 0, s * (d / 2 + 0.02), Math.min(0.24, w * 0.16), h * 0.92, 0.06);
  }
  tower(mask, cx, y0, cz, w, h, d, yaw = 0, color = null) {
    const world = worldOf(mask);
    const thin = Math.min(w, d) < 2;
    if (thin) {
      // (a post for a sign or a gantry)
      this.box(mask, cx, y0 + h / 2, cz, w, h, d, yaw, color, true);
      return;
    }
    (this.towers ||= []).push({ mask, x: cx, y0, z: cz, w, h, d, yaw });
    this.solids.push({ mask, cx, cy: y0 + h / 2, cz, hw: w / 2, hh: h / 2, hd: d / 2, cs: Math.cos(yaw), sn: Math.sin(yaw) });
    const G = this.g(mask, cx, cz);
    const seed = Math.abs(Math.sin(cx * 12.9 + cz * 78.2) * 43.7) % 1;
    if (world === 'blue') blueTower(G, cx, y0, cz, w, h, d, yaw, seed);
    else redTower(G, cx, y0, cz, w, h, d, yaw, seed);
  }
  ring(mask, c, u, v, r, seg = 32, color = null) {
    const G = this.g(mask, c.x, c.z);
    const L = LOOK[worldOf(mask)];
    _c.set(color ?? colorForMask(mask));
    this.arc(G, c, u, v, r, Math.max(0.2, r * 0.012), Math.max(0.2, r * 0.012), seg, Math.PI * 2, 0, [L.trim, 0.3, 0.9, 0.0], [[_c.r, _c.g, _c.b], 0.3, 0, 2.5]);
  }
  // A great arch: a panelled lacquer tube, ribbed, with light let into its inner face, standing on legs.
  hoop(mask, c, u, v, r, width, seg = 40, color = null, arc = Math.PI * 2, a0 = 0) {
    const G = this.g(mask, c.x, c.z);
    const L = LOOK[worldOf(mask)];
    const t = 0.55 + width * 0.32;
    const skin = { red: [0.50, 0.018, 0.022], blue: [0.012, 0.085, 0.50], both: [0.24, 0.03, 0.5], all: [0.3, 0.3, 0.34] }[worldOf(mask)];
    this.arc(G, c, u, v, r + t, t, width * 0.62, Math.max(seg, 48), arc, a0, [skin, 0.22, 0.45, 0, KIND.PANEL, r % 1], [L.light, 0.4, 0, 3.4]);
    // legs down to the ground
    if (Math.abs(arc - Math.PI) < 0.01 && a0 === 0 && this.world && !this.world.mob) {
      const y1 = this.world.floorY;
      const w = new THREE.Vector3().crossVectors(u, v).normalize();
      const yaw = Math.atan2(w.x, w.z);
      for (const s of [-1, 1]) {
        const x = c.x + u.x * s * (r + t), z = c.z + u.z * s * (r + t);
        G.mat(skin, 0.24, 0.75, 0, KIND.PANEL, 0.3);
        G.box(x, (c.y + y1) / 2, z, t * 2, c.y - y1, width * 1.24, yaw, 0.12);
        G.mat(L.trim, 0.35, 0.9);
        G.box(x, c.y - 0.5, z, t * 2.5, 1.4, width * 1.7, yaw, 0.15);
        G.box(x, y1 + 1.2, z, t * 3.6, 2.4, width * 2.6, yaw, 0.3);
        G.mat(L.light, 0.4, 0, 4);
        G.box(x, c.y + 0.32, z, t * 2.56, 0.14, width * 1.74, yaw, 0.02);
        G.box(x, y1 + 2.45, z, t * 3.5, 0.12, width * 2.5, yaw, 0.02);
      }
    }
  }
  // A closed section swept round a circle: half thickness `t` outward, half depth `b` along the axis. The inner face
  // carries a strip of light.
  arc(G, c, u, v, r, t, b, seg, arc, a0, base, light) {
    const w = new THREE.Vector3().crossVectors(u, v).normalize();
    const fr = [];
    for (let i = 0; i <= seg; i++) {
      const a = a0 + (i / seg) * arc, cs = Math.cos(a), sn = Math.sin(a);
      const d = [u.x * cs + v.x * sn, u.y * cs + v.y * sn, u.z * cs + v.z * sn];
      fr.push({ p: [c.x + d[0] * r, c.y + d[1] * r, c.z + d[2] * r], s: d, t: arr(w) });
    }
    const k = Math.min(t, b) * 0.45, g = b * 0.2;
    const sec = [[-t, -b + k], [-t, -g], [-t + 0.08, -g], [-t + 0.08, g], [-t, g], [-t, b - k], [-t + k, b], [t - k, b], [t, b - k], [t, -b + k], [t - k, -b], [-t + k, -b]];
    G.sweep(fr, sec, { base, looks: { 2: light } });
    // ribs, and a bright line round each outer edge
    if (t > 0.6) {
      const ribs = Math.round((arc * r) / 5.5);
      for (let i = 1; i < ribs; i++) {
        const f = fr[Math.round((i / ribs) * seg)];
        const f2 = { ...f, p: f.p.map((x, q) => x + (fr[1].p[q] - fr[0].p[q]) * 0) };
        const dir = [f.s[1] * f.t[2] - f.s[2] * f.t[1], f.s[2] * f.t[0] - f.s[0] * f.t[2], f.s[0] * f.t[1] - f.s[1] * f.t[0]];
        const shift = (e) => ({ ...f2, p: f.p.map((x, q) => x + dir[q] * e) });
        const T = t * 1.07, B = b * 1.09;
        G.sweep([shift(-0.17), shift(0.17)], [[-t * 0.9, -B], [-t * 0.9, B], [T, B], [T, -B]], { base: [base[0].map((x) => x * 0.35), 0.4, 0.9] });
      }
    }
  }
  cylinder(mask, cx, y0, cz, r, h, seg = 8, rings = 4) {
    const G = this.g(mask, cx, cz);
    const L = LOOK[worldOf(mask)];
    G.mat(L.skin, 0.3, 0.8, 0, KIND.PANEL);
    const out = Array.from({ length: Math.max(16, seg) }, (_, k, n = Math.max(16, seg)) => [Math.cos((k / n) * Math.PI * 2) * r, Math.sin((k / n) * Math.PI * 2) * r]);
    G.prism(cx, cz, out, y0, y0 + h, { smooth: true });
    G.mat(L.light, 0.4, 0, 3);
    for (let k = 1; k <= rings; k++) G.prism(cx, cz, out, y0 + (h * k) / rings - 0.2, y0 + (h * k) / rings + 0.1, { s0: 1.02, s1: 1.02, smooth: true, cap: false });
  }

  // ---------------------------------------------------------------- finish
  build() {
    this.meshes = [];
    this.neutral = [];
    buildAds(this);
    const air = new Map();
    for (const G of this.geos.values()) {
      if (G.air.length && this.world.dress.air !== false) air.set(G.mask, (air.get(G.mask) || []).concat(G.air));
      if (!G.n) continue;
      this.world.mob?.mapGeo(G.a, G.n, STRIDE); // (the Möbius strip is drawn turned over)
      const o = new THREE.Mesh(G.buffer(), this.mat(G.mask));
      o.userData.mask = G.mask;
      o.userData.roof = G.roof;
      o.castShadow = o.receiveShadow = true;
      o.matrixAutoUpdate = false;
      this.world.room?.tagMesh(o, G.region);
      this.count += G.n / 3;
      this.meshes.push(o);
      this.group.add(o);
    }
    this.geos.clear();
    for (const [mask, list] of air) {
      const o = glowMesh(list, mask, this.per(mask));
      this.extra.push({ mask, mat: o.material });
      this.group.add(o);
    }
    // (what was asked of the old batches, by code that hasn't been dressed yet, still draws)
    const g = super.build();
    this.neutral = [];
    return g;
  }

  update(dt, mode, time = 0, instant = false) {
    NEXT.uTime.value = time;
    const fresh = this.lastMode === undefined || instant;
    const changed = this.lastMode !== undefined && mode !== this.lastMode;
    this.mode = mode;
    if (changed && !instant && this.waveAt) {
      if (this.wave) this.endWave();
      this.wave = { R: 0, mode };
      WAVE.uWaveR.value = 0;
      WAVE.uWaveC.value.copy(this.waveAt);
      WAVE.uWaveEdge.value.copy(EDGE[mode]);
      for (const [mask, p] of this.pers) {
        p.uFrom.value = solidIn(mask, this.lastMode) ? 1 : 0;
        p.uTo.value = solidIn(mask, mode) ? 1 : 0;
      }
      NEXT.uLensA.value.copy(LENS_TINT[this.lastMode]);
      NEXT.uLensB.value.copy(LENS_TINT[mode]);
    } else if (changed || fresh) {
      NEXT.uLensA.value.copy(LENS_TINT[mode]);
      NEXT.uLensB.value.copy(LENS_TINT[mode]);
      if (this.wave) this.endWave();
      WAVE.uWaveR.value = 1e7;
    }
    this.lastMode = mode;
    if (this.wave) {
      this.wave.R += dt * (120 + this.wave.R * 2.2);
      WAVE.uWaveR.value = this.wave.R;
      WAVE.uWaveEdge.value.multiplyScalar(Math.exp(-0.9 * dt));
      if (this.wave.R > 2500) this.endWave();
    }
    for (const [mask, p] of this.pers) {
      const want = solidIn(mask, mode) ? 1 : 0;
      let lv = this.level.get(mask) ?? want;
      if (this.wave) lv = 1;
      else {
        p.uFrom.value = p.uTo.value = 1;
        lv = instant || fresh || !this.waveAt ? want : damp(lv, want, 14, dt);
        if (lv < 0.01) lv = 0;
        if (lv > 0.99) lv = 1;
      }
      p.uLv.value = lv;
      this.level.set(mask, lv);
      const on = this.wave ? p.uFrom.value + p.uTo.value > 0 : lv > 0;
      const shadow = this.wave ? p.uTo.value > 0 : want > 0;
      const u = this.uber.get(mask);
      if (u) u.visible = on;
      for (const x of this.extra) if (x.mask === mask) x.mat.visible = on;
      for (const o of this.meshes || []) if (o.userData.mask === mask) o.castShadow = shadow;
      // the plain materials, for things that still use them (shards, pads and cues)
      const m = this.mats.get(mask);
      if (m) {
        const k = this.wave ? want : lv;
        for (const q of ['line', 'ribbon', 'wire', 'fill', 'solid', 'road']) {
          m[q].opacity = k;
          m[q].visible = k > 0.01;
        }
        if (mask === M.ALL) {
          const L = LENS_TINT[mode];
          const t = L.w ? _c.setRGB(L.x, L.y, L.z) : _c.setRGB(1, 1, 1);
          m.line.color.copy(t);
          m.wire.color.copy(t);
          m.ribbon.color.copy(t);
          m.solid.color.set(m.base).multiply(t);
        }
      }
    }
    for (const S of this.signs) {
      const want = mode === S.hideIn ? 0 : 1;
      if (this.wave && S.at && S.at.distanceTo(WAVE.uWaveC.value) > this.wave.R) continue;
      S.mat.opacity = want;
      S.mat.visible = want > 0;
    }
  }

  // The ring has passed the horizon.
  endWave() {
    for (const [mask, p] of this.pers) {
      this.level.set(mask, p.uTo.value);
      p.uLv.value = p.uTo.value;
      p.uFrom.value = p.uTo.value = 1;
    }
    NEXT.uLensA.value.copy(NEXT.uLensB.value);
    WAVE.uWaveR.value = 1e7;
    this.wave = null;
  }
}
void chamfered;
