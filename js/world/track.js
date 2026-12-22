// Shift tracks: a closed main loop plus open branch paths (shortcuts, bridges, alternate routes). Every stretch of
// road, every obstacle and every pickup is tagged with the lenses it is solid in (see shift.js), so the track a racer
// drives on depends on the world they're looking through. The spline sampling, auto-banking and ground frame come
// from Absurd Combat Racing's TrackWorld; the multi-path, per-lens ground query is new.

import { buildShapeCues } from './shapes.js';
import { buildGrain } from './grain.js';
import * as THREE from '../../vendor/three.js';
import { clamp, lerp, wrapAngle, mulberry32, smoothstep } from '../core/util.js';
import { M, BOTH, RED, BLUE, solidIn, colorForMask, COLORS } from './shift.js';
import { Layers } from './layers.js';
import { comfort } from '../core/access.js';
import { buildDecor } from './decor.js';
import { buildSigns, addSign } from './signs.js';
import { Room } from './rooms.js';
import { buildCovers } from './covers.js';
import { layStorms } from './storms-def.js';
import { layFormRoutes, addSlit, routeMask, layRouteBoosts } from './formroutes.js';
import { layWarps, buildWarps, PIPE } from './warp.js';
import { layFold, runFold } from './fold.js';
import { layMirrors, buildMirrors } from './mirrors.js';
import { layCurved, spot, drawnAt } from './curved.js';
import { layDropTower } from './marblerun.js';
import { layPinball, buildPinball } from './pinball.js';
import { FORMS } from '../vehicles/forms.js';
import { Mobius } from './mobius.js';
import { buildPhosphor } from './phosphor.js';
import { nextgen } from '../next/style.js';
import { NextLayers } from '../next/layers.js';
import { buildNextRoads, nextWater } from '../next/road.js';
import { nextObstacle, nextShard, nextDoor } from '../next/props.js';
import { buildSkyline, skyDirs } from '../next/env.js';
import { DRESS } from '../next/courses.js';

const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();
const _d = new THREE.Vector3();

// ------------------------------------------------------------------ one strip of road
export class Path {
  constructor(id, pts, closed, halfW, opts = {}) {
    this.id = id;
    this.closed = closed;
    this.halfW = halfW;
    const curve = new THREE.CatmullRomCurve3(pts, closed, 'centripetal', 0.5);
    this.curve = curve;
    const L = curve.getLength();
    const N = Math.max(closed ? 200 : 16, Math.round(L / 2));
    this.N = N;
    this.length = L;
    this.ds = L / (closed ? N : N - 1);
    const F = () => new Float32Array(N);
    Object.assign(this, { px: F(), py: F(), pz: F(), thx: F(), thz: F(), tx: F(), ty: F(), tz: F(), bank: F(), curv: F(), nx: F(), ny: F(), nz: F(), tb: F() });
    this.mask = new Uint8Array(N).fill(M.ALL);
    this.railL = new Uint8Array(N).fill(1);
    this.railR = new Uint8Array(N).fill(1);
    const heading = F();
    const p = new THREE.Vector3();
    const t = new THREE.Vector3();
    for (let i = 0; i < N; i++) {
      const u = closed ? i / N : i / (N - 1);
      curve.getPointAt(u, p);
      curve.getTangentAt(u, t);
      this.px[i] = p.x;
      this.py[i] = p.y;
      this.pz[i] = p.z;
      this.tx[i] = t.x;
      this.ty[i] = t.y;
      this.tz[i] = t.z;
      const hl = Math.hypot(t.x, t.z) || 1;
      this.thx[i] = t.x / hl;
      this.thz[i] = t.z / hl;
      heading[i] = Math.atan2(t.x, t.z);
    }
    const idx = (i) => (closed ? (i + N) % N : clamp(i, 0, N - 1));
    const raw = F();
    for (let i = 0; i < N; i++) raw[i] = wrapAngle(heading[idx(i + 2)] - heading[idx(i - 2)]) / (4 * this.ds);
    const smooth = (src, w) => {
      const out = F();
      for (let i = 0; i < N; i++) {
        let s = 0;
        for (let k = -w; k <= w; k++) s += src[idx(i + k)];
        out[i] = s / (2 * w + 1);
      }
      return out;
    };
    this.curv = smooth(raw, 3);
    const bankFactor = opts.bankFactor ?? 6;
    const b0 = F();
    for (let i = 0; i < N; i++) b0[i] = clamp(this.curv[i] * bankFactor, -0.22, 0.22);
    this.bank = smooth(b0, 8);
    for (let i = 0; i < N; i++) {
      const tb = Math.tan(this.bank[i]);
      this.tb[i] = tb;
      // Banked right = (rx, tb, rz) with horizontal right (rx, rz) = (-thz, thx)... (x right when facing +z is -x? see below)
      const rx = -this.thz[i];
      const rz = this.thx[i];
      // normal = right x tangent (so it points up)
      const ax = rx, ay = tb, az = rz;
      const bx = this.tx[i], by = this.ty[i], bz = this.tz[i];
      let nx = ay * bz - az * by;
      let ny = az * bx - ax * bz;
      let nz = ax * by - ay * bx;
      if (ny < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const nl = Math.hypot(nx, ny, nz) || 1;
      this.nx[i] = nx / nl;
      this.ny[i] = ny / nl;
      this.nz[i] = nz / nl;
    }
    if (opts.profile?.length) this.reshape(opts.profile);
    this.minY = Math.min(...this.py);
    this.maxY = Math.max(...this.py);
    // Main-loop fraction at each end, for branches (progress and AI).
    this.mainFrom = opts.mainFrom ?? 0;
    this.mainTo = opts.mainTo ?? 1;
  }

  // Drops and crests laid into the road after it's built: heights move, the tangents follow.
  //   drop: { at, kind: 'drop', depth, down, up }: a sharp lip, a steep fall, and a long climb back
  //   crest: { at, kind: 'crest', height, len }: a sharp rise and fall
  //   step: { at, kind: 'step', drop, len, back }: the road falls by `drop` over `len` (level at both ends) and
  //         climbs back over `back` metres before the path ends (open paths: a glide gap's far side sits lower)
  reshape(profile) {
    const N = this.N;
    for (const f of profile) {
      const i0 = this.index(f.at);
      if (f.kind === 'step') {
        const back = f.back ?? 60;
        const n1 = Math.round(f.len / this.ds);
        const iEnd = this.closed ? i0 + Math.round((f.len + 2 * back) / this.ds) : Math.round(N * (f.end ?? 0.85));
        const n2 = Math.round(back / this.ds);
        for (let i = i0; i <= iEnd; i++) {
          const k = i - i0;
          const down = smoothstep(0, 1, Math.min(1, k / n1));
          const up = i > iEnd - n2 ? smoothstep(0, 1, (i - (iEnd - n2)) / n2) : 0;
          this.py[this.wrap(i)] -= f.drop * down * (1 - up);
        }
        continue;
      }
      const span = f.kind === 'drop' ? f.down + f.up : f.len;
      const n = Math.round(span / this.ds);
      for (let k = 0; k <= n; k++) {
        const s = k * this.ds;
        let off = 0;
        if (f.kind === 'drop') {
          if (s < f.down) off = -f.depth * (1 - (1 - s / f.down) ** 2);
          else off = -f.depth * (1 - smoothstep(0, 1, (s - f.down) / f.up));
        } else off = f.height * Math.sin(Math.PI * Math.min(1, s / f.len)) ** 0.8;
        this.py[this.wrap(i0 + k)] += off;
      }
    }
    this.reframe();
  }

  // Tangents from the heights (the horizontal heading is unchanged) and normals from the bank: run again after
  // anything moves the heights or the bank.
  reframe() {
    const N = this.N;
    const ty = new Float32Array(N);
    for (let i = 0; i < N; i++) ty[i] = (this.py[this.wrap(i + 1)] - this.py[this.wrap(i - 1)]) / (2 * this.ds);
    for (let i = 0; i < N; i++) {
      const l = Math.hypot(1, ty[i]);
      this.tx[i] = this.thx[i] / l;
      this.tz[i] = this.thz[i] / l;
      this.ty[i] = ty[i] / l;
      this.tb[i] = Math.tan(this.bank[i]);
      // normal: right (with bank) crossed with the tangent
      const ax = -this.thz[i], ay = this.tb[i], az = this.thx[i];
      const bx = this.tx[i], by = this.ty[i], bz = this.tz[i];
      let nx = ay * bz - az * by;
      let ny = az * bx - ax * bz;
      let nz = ax * by - ay * bx;
      if (ny < 0) {
        nx = -nx;
        ny = -ny;
        nz = -nz;
      }
      const nl = Math.hypot(nx, ny, nz) || 1;
      this.nx[i] = nx / nl;
      this.ny[i] = ny / nl;
      this.nz[i] = nz / nl;
    }
  }

  wrap(i) {
    return this.closed ? ((i % this.N) + this.N) % this.N : clamp(i, 0, this.N - 1);
  }

  // Right-hand direction: with heading h = atan2(tx, tz), right is (-tz, tx)... we use the convention that
  // positive lat is to the driver's RIGHT when facing along the path.
  rightX(i) {
    return -this.thz[this.wrap(i)];
  }
  rightZ(i) {
    return this.thx[this.wrap(i)];
  }

  // Point on the road surface at sample i, lateral offset lat (+ = right), height h above it.
  point(i, lat, h = 0, out = new THREE.Vector3()) {
    i = this.wrap(i);
    const rx = this.rightX(i);
    const rz = this.rightZ(i);
    out.set(this.px[i] + rx * lat, this.py[i] + this.tb[i] * lat, this.pz[i] + rz * lat);
    if (h) out.addScaledVector(_d.set(this.nx[i], this.ny[i], this.nz[i]), h);
    return out;
  }
  pointF(f, lat, h = 0, out = new THREE.Vector3()) {
    const x = f * (this.closed ? this.N : this.N - 1);
    const i = Math.floor(x);
    const t = x - i;
    const a = this.point(i, lat, h, _a);
    const b = this.point(i + 1, lat, h, _b);
    return out.copy(a).lerp(b, t);
  }
  // The road as it's drawn: point(), bent where a pipe curls it up or a corkscrew rolls it (warp.js). Off those it
  // is point() exactly.
  wpoint(i, lat, h = 0, out = new THREE.Vector3()) {
    // a curved course (curved.js): the flat point, moved by this sample's frame into the drawn world
    if (this.frames) return drawnAt(this, Math.round(i), this.point(i, lat, h, out), out);
    const j = this.wrap(Math.round(i));
    if (!this.warpK?.[j] && !this.warpK?.[this.wrap(j + 1)]) return this.point(i, lat, h, out);
    return this.bend(i, lat, h, out);
  }
  // Bent point at (fractional) sample fi: out = the place, nOut = the surface's up there, rOut = the way across it.
  bend(fi, lat, h, out, nOut, rOut) {
    let i0 = Math.floor(fi);
    const t = this.closed ? fi - i0 : clamp(fi - i0, 0, 1);
    i0 = this.wrap(i0);
    const i1 = this.wrap(i0 + 1);
    const L = (a) => a[i0] + (a[i1] - a[i0]) * t;
    const cx = L(this.px);
    const cy = L(this.py);
    const cz = L(this.pz);
    let rx = L(this.thz) * -1;
    let rz = L(this.thx);
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl;
    rz /= rl;
    let nx = L(this.nx);
    let ny = L(this.ny);
    let nz = L(this.nz);
    const nl = Math.hypot(nx, ny, nz) || 1;
    nx /= nl;
    ny /= nl;
    nz /= nl;
    const k = this.warpK ? L(this.warpK) : 0;
    const kind = this.warpKind ? this.warpKind[i0] || this.warpKind[i1] : 0;
    let x = lat;
    let y = h;
    let sn = 0; // surface normal and across, as (right, up) parts
    let cs = 1;
    if (kind === 1 && k > 1e-4) {
      // pipe: the strip wrapped round a circle of radius R/k sitting on the road (k = 1: the tube itself)
      const Re = (this.warpR[i0] || this.warpR[i1]) / k;
      const th = lat / Re;
      sn = Math.sin(th);
      cs = Math.cos(th);
      x = Re * sn - sn * h;
      y = Re * (1 - cs) + cs * h;
    } else if (kind === 2) {
      // corkscrew: the strip rolled by `roll` about a line rc above the road
      const rc = this.warpR[i0] || this.warpR[i1];
      const a = L(this.roll);
      sn = Math.sin(a);
      cs = Math.cos(a);
      const y0 = h - rc;
      x = lat * cs - y0 * sn;
      y = lat * sn + y0 * cs + rc;
    }
    out.set(cx + rx * x + nx * y, cy + ny * y, cz + rz * x + nz * y);
    if (nOut) nOut.set(-rx * sn + nx * cs, ny * cs, -rz * sn + nz * cs).normalize();
    if (rOut) rOut.set(rx * cs + nx * sn, ny * sn, rz * cs + nz * sn).normalize();
    return out;
  }
  index(f) {
    return this.wrap(Math.round(f * (this.closed ? this.N : this.N - 1)));
  }
  frac(i) {
    return this.closed ? i / this.N : i / (this.N - 1);
  }
  // Main-loop fraction for a sample on this path.
  mainU(i) {
    if (this.closed) return i / this.N;
    let d = this.mainTo - this.mainFrom;
    if (d < 0) d += 1;
    return (this.mainFrom + d * (i / (this.N - 1))) % 1;
  }

  // (y, when given, keeps the search on the right level where roads stack: a spiral's turns, a branch crossing high
  // over the road. A hint carried onto a level far above or below is dropped, and the full search weighs height, so a
  // car on a branch over the road doesn't latch onto the road 50 m beneath it and then find no road at a junction.)
  nearest(x, z, hint, y) {
    const N = this.N;
    const d2 = (i) => {
      const dx = this.px[i] - x;
      const dz = this.pz[i] - z;
      return dx * dx + dz * dz;
    };
    const level = y === undefined ? d2 : (i) => d2(i) + 9 * (this.py[i] - y) ** 2;
    if (hint >= 0 && hint < N) {
      let i = hint;
      let best = d2(i);
      for (let step = 0; step < 64; step++) {
        const a = this.wrap(i + 1);
        const b = this.wrap(i - 1);
        const da = d2(a);
        const db = d2(b);
        if (da < best && da <= db) {
          best = da;
          i = a;
        } else if (db < best) {
          best = db;
          i = b;
        } else break;
      }
      if (best < (this.halfW * 3) ** 2 && (y === undefined || Math.abs(this.py[i] - y) < 20)) return i;
    }
    let bi = 0;
    let bd = Infinity;
    for (let i = 0; i < N; i += 2) {
      const d = level(i);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    }
    for (let k = -2; k <= 2; k++) {
      const i = this.wrap(bi + k);
      const d = level(i);
      if (d < bd) {
        bd = d;
        bi = i;
      }
    }
    return bi;
  }

  // Road frame under (x, z) near hint: fills out and returns true if (x, z) is over this strip.
  frame(x, z, hint, out, y) {
    const i = this.nearest(x, z, hint, y);
    const dx = x - this.px[i];
    const dz = z - this.pz[i];
    const along = dx * this.thx[i] + dz * this.thz[i];
    let i0 = i;
    let i1;
    let t;
    if (along >= 0) {
      i1 = i + 1;
      t = along / this.ds;
    } else {
      i0 = i - 1;
      i1 = i;
      t = 1 + along / this.ds;
    }
    if (!this.closed && (i0 < 0 || i1 > this.N - 1)) return false;
    i0 = this.wrap(i0);
    i1 = this.wrap(i1);
    t = clamp(t, 0, 1);
    const cx = lerp(this.px[i0], this.px[i1], t);
    const cy = lerp(this.py[i0], this.py[i1], t);
    const cz = lerp(this.pz[i0], this.pz[i1], t);
    const rx = lerp(this.rightX(i0), this.rightX(i1), t);
    const rz = lerp(this.rightZ(i0), this.rightZ(i1), t);
    const rl = Math.hypot(rx, rz) || 1;
    const lat = ((x - cx) * rx + (z - cz) * rz) / rl;
    const tb = lerp(this.tb[i0], this.tb[i1], t);
    out.path = this;
    out.i = t < 0.5 ? i0 : i1;
    out.f = (i0 + t) / (this.closed ? this.N : this.N - 1);
    out.lat = lat;
    out.y = cy + tb * lat;
    out.nx = lerp(this.nx[i0], this.nx[i1], t);
    out.ny = lerp(this.ny[i0], this.ny[i1], t);
    out.nz = lerp(this.nz[i0], this.nz[i1], t);
    out.rx = rx / rl;
    out.rz = rz / rl;
    out.mask = this.mask[out.i];
    return true;
  }
}

// From P heading along t (flat, unit), the points of a curve round toward T: an arc of the widest radius (up to 16 m,
// as tight as the peel off the road itself) that still leaves T ahead of you, run until you're heading at T. None when
// T is near enough dead ahead for the spline to round. Heights ramp from P's toward T's.
function bendToward(P, t, T) {
  const res = [];
  const dx = T.x - P.x;
  const dz = T.z - P.z;
  const L = Math.hypot(dx, dz);
  if (L < 1) return res;
  if ((t.x * dx + t.z * dz) / L > Math.cos(0.4)) return res;
  const sg = Math.sign(t.x * dz - t.z * dx) || 1;
  // the normal toward the turn
  const nx = -t.z * sg;
  const nz = t.x * sg;
  let R = 16;
  while (R > 8 && Math.hypot(T.x - (P.x + nx * R), T.z - (P.z + nz * R)) < R * 1.15) R *= 0.8;
  const cx = P.x + nx * R;
  const cz = P.z + nz * R;
  const at = (f) => [cx + (-nx * Math.cos(f) + t.x * Math.sin(f)) * R, cz + (-nz * Math.cos(f) + t.z * Math.sin(f)) * R];
  // turn until the heading points at T (the cross product of heading and the way to T changes sign)
  let f = 0;
  const step = 0.02;
  for (; f < Math.PI; f += step) {
    const [x, z] = at(f);
    const hx = t.x * Math.cos(f) + nx * Math.sin(f);
    const hz = t.z * Math.cos(f) + nz * Math.sin(f);
    if ((hx * (T.z - z) - hz * (T.x - x)) * sg <= 0) break;
  }
  const arc = f * R;
  const [ex, ez] = at(f);
  const total = arc + Math.hypot(T.x - ex, T.z - ez);
  const n = Math.max(1, Math.round(arc / 6));
  for (let k = 1; k <= n; k++) {
    const [x, z] = at((f * k) / n);
    res.push(new THREE.Vector3(x, lerp(P.y, T.y, ((arc * k) / n) / total), z));
  }
  return res;
}

// a craft's fall (racer.js G_AIR), for where it comes down off a ledge at a fork
const G_DROP = 27;

// ------------------------------------------------------------------ the whole course
export class TrackWorld {
  constructor(def, opts = {}) {
    this.def = def;
    this.type = 'track';
    this.theme = def.theme || {};
    this.halfWidth = def.halfWidth ?? 10;
    this.group = new THREE.Group();
    this.layers = nextgen() && !opts.preview ? new NextLayers(this) : new Layers(); // (js/next: the NEXT GEN style's solid geometry)
    this.dress = (this.layers.next && DRESS[def.id]) || {}; // (what this course adds to NEXT GEN)
    this.rng = mulberry32(def.seed || 7);
    this.paths = [];
    this.animated = [];
    this.obstacles = [];
    this.pads = [];
    this.launchers = [];
    this.shards = [];
    this.buildMain();
    this.buildBranches();
    this.paths.extra = def.mapLines; // lines the map draws under the roads (ui/minimap.js)
    layPinball(this); // FLIPPER ALLEY's own roads (pinball.js)
    this.applyGaps();
    layFormRoutes(this);
    layWarps(this);
    // the Möbius strip: a flat two-lobe loop to the engine, drawn turned over (mobius.js)
    if (def.mobius) {
      this.mob = new Mobius(this, def.mobius);
      this.layers.bend = (a) => this.mob.mapArray(a);
    }
    layFold(this, !!opts.preview);
    layMirrors(this);
    layCurved(this);
    layDropTower(this);
    this.minY = Math.min(...this.paths.map((p) => p.minY));
    this.maxY = Math.max(...this.paths.map((p) => p.maxY));
    this.floorY = this.minY - (def.floorDrop ?? 26);
    def.lay?.(this); // a course's own groundwork (TOPPLE RUN: dominoes.js)
    if (opts.preview) return;
    // the Escher room (rooms.js): each stair drawn on its own wall, portals between them
    if (def.room) this.room = new Room(this);
    // moving platforms (platforms.js): the course's rig, made before the roads are drawn so it can open their rails
    this.rig = def.rig ? def.rig(this) : null;
    this.buildRoads();
    buildWarps(this);
    this.buildFeatures();
    this.buildWater();
    this.buildStart();
    if (this.mob) this.buildStart(this.main.N >> 1);
    buildDecor(this);
    this.storms = layStorms(this);
    buildSigns(this);
    this.room?.build(addSign);
    this.rig?.build();
    buildCovers(this);
    // (a board's place, for the shift wave, is where it's drawn)
    if (this.mob) for (const S of this.layers.signs) if (S.at) S.at = this.mob.map(S.at, new THREE.Vector3());
    buildShapeCues(this); // accessibility: a shape per world (shapes.js), shown from settings
    buildMirrors(this); // glass that shows the course back (mirrors.js)
    if (this.layers.next) {
      if (this.dress.skyline !== false) (this.dress.skyline || buildSkyline)(this, skyDirs(this));
      this.dress.build?.(this);
    } else {
      buildGrain(this); // Static Cup road finish
      buildPhosphor(this); // Signal Cup road finish
    }
    buildPinball(this); // FLIPPER ALLEY's table (pinball.js)
    this.group.add(this.layers.build());
    this.fold?.uncull(this.group);
    this.rig?.finish();
    this.dominoes = def.dominoes?.(this); // TOPPLE RUN's dominoes, def.dominoes; def.live is QUARTER TURN's, race.js (dominoes.js); race.js and ai.js ask after them
    this._f = {};
    this._g = { y: -1e4, nx: 0, ny: 1, nz: 0, lat: 0, path: null, i: 0, f: 0, rx: 1, rz: 0, mask: 0, onRoad: false };
  }

  get main() {
    return this.paths[0];
  }
  get length() {
    return this.paths[0].length;
  }

  buildMain() {
    const pts = this.def.points.map(([x, z, y = 0]) => new THREE.Vector3(x, y, z));
    const p = new Path('main', pts, true, this.halfWidth, { bankFactor: this.def.bankFactor, profile: this.def.profile });
    // water: stretches the Skimmer rides over and wheels bog down in
    p.water = new Uint8Array(p.N);
    for (const w of this.def.water || []) {
      const i0 = p.index(w.at);
      for (let k = 0; k < Math.round(w.len / p.ds); k++) p.water[p.wrap(i0 + k)] = 1;
    }
    this.paths.push(p);
  }

  // Branches leave the main road from one side, run their own line (often climbing over it), and merge back.
  buildBranches() {
    const main = this.main;
    for (const [k, b] of (this.def.branches || []).entries()) {
      const side = b.side ?? 1;
      const hw = b.halfWidth ?? this.halfWidth * 0.6;
      const off = this.halfWidth - hw;
      const iA = main.index(b.from);
      const iB = main.index(b.to);
      const A = main.point(iA, off * side, 0, new THREE.Vector3());
      const B = main.point(iB, off * side, 0, new THREE.Vector3());
      const lead = b.lead ?? 30;
      // Peel off level with the road until clear of it, then do whatever the branch does, then merge back level.
      const out = this.halfWidth + hw + 3;
      const tA = new THREE.Vector3(main.thx[iA], main.ty[iA], main.thz[iA]).normalize();
      const tB = new THREE.Vector3(main.thx[iB], main.ty[iB], main.thz[iB]).normalize();
      const RA = new THREE.Vector3(main.rightX(iA), 0, main.rightZ(iA)).multiplyScalar(side);
      const RB = new THREE.Vector3(main.rightX(iB), 0, main.rightZ(iB)).multiplyScalar(side);
      const S = A.clone().addScaledVector(tA, lead).addScaledVector(RA, out - off);
      const E = B.clone().addScaledVector(tB, -lead).addScaledVector(RB, out - off);
      const midA = A.clone().addScaledVector(tA, lead * 0.5).addScaledVector(RA, (out - off) * 0.35);
      const midB = B.clone().addScaledVector(tB, -lead * 0.5).addScaledVector(RB, (out - off) * 0.35);
      // (grade: true keeps the peel on the road's own slope, for a fork off a climb or a fall)
      if (!b.grade) {
        S.y = A.y;
        E.y = B.y;
      }
      // (a catch road, drop: true, starts in mid-air at its first via point: nothing leads onto it, you land on it)
      const pts = b.drop ? [] : [A.clone().addScaledVector(tA, -4), A, midA, S];
      const lift = b.lift ?? 0;
      const inner = [];
      if (b.via) {
        for (const [x, z, y] of b.via) inner.push(new THREE.Vector3(x, y ?? lerp(A.y, B.y, 0.5) + lift, z));
      } else {
        const n = b.segments ?? 4;
        const dir = E.clone().sub(S).setY(0).normalize();
        for (let s2 = 1; s2 < n; s2++) {
          const u = s2 / n;
          const q = S.clone().lerp(E, u);
          q.y = lerp(S.y, E.y, u) + lift * Math.sin(Math.PI * u);
          if (b.bulge) {
            q.x += -dir.z * b.bulge * Math.sin(Math.PI * u) * side;
            q.z += dir.x * b.bulge * Math.sin(Math.PI * u) * side;
          }
          inner.push(q);
        }
      }
      // Out of the peel and into the branch on a curve you can drive, and the same back in: where the branch heads off
      // at a sharp angle to the road, or turns back across it to go over it, the spline alone turned it in a hairpin a
      // few metres across that threw cars into its rails or off it, and kept rivals off Grid City's RED SKYBRIDGE
      // (the way the peel is heading as it reaches S, and the way back out of E)
      const tS = S.clone().sub(midA).setY(0).normalize();
      const tE = E.clone().sub(midB).setY(0).normalize();
      const first = inner[0] || E;
      const last = inner[inner.length - 1] || S;
      pts.push(...(b.drop ? [] : bendToward(S, tS, first)), ...inner, ...bendToward(E, tE, last).reverse());
      pts.push(E, midB, B, B.clone().addScaledVector(tB, 4));
      // (or the course says exactly where it runs: a road laid flush along the main one and straight on where it bends)
      if (b.pts) pts.splice(0, pts.length, ...b.pts.map(([x, z]) => new THREE.Vector3(x, A.y, z)));
      const path = new Path(`b${k}`, pts, false, hw, { bankFactor: 3, mainFrom: b.from, mainTo: b.to, profile: b.profile });
      path.mask.fill(b.mask ?? M.ALL);
      path.def = b;
      path.side = side;
      if (b.drop) path.noFork = true;
      // No rails where it overlaps the main road (where it leaves and rejoins it); rails everywhere else.
      const fr = {};
      const fr2 = {};
      const open = [];
      let hint = iA;
      for (let i = 0; i < path.N; i++) {
        if (!main.frame(path.px[i], path.pz[i], hint, fr)) continue;
        hint = fr.i;
        const near = Math.abs(fr.lat) < this.halfWidth + hw * 0.6 && Math.abs(fr.y - path.py[i]) < 1.5;
        if (!near) continue;
        // drop only the rail whose edge lies over the main road; the outer edge keeps its rail, or a car running
        // wide at the junction slides off into nothing
        const ex = path.rightX(i) * hw;
        const ez = path.rightZ(i) * hw;
        const latOf = (x, z) => (main.frame(x, z, fr.i, fr2) ? Math.abs(fr2.lat) : 1e9);
        const l = latOf(path.px[i] - ex, path.pz[i] - ez);
        const r = latOf(path.px[i] + ex, path.pz[i] + ez);
        // the edge nearer the road's middle opens; the outer one stays unless it's well inside the road too (a
        // strip laid flush along the road's edge keeps its outer rail, which is the road's edge there)
        open.push([i, l < r ? 'L' : 'R', Math.max(l, r) < this.halfWidth - 0.5]);
      }
      // apply only in runs of 3+ neighbouring samples: a lone sample where the branch brushes the main road's frame
      // would leave a notch in the rail that a craft riding it catches on
      for (let k = 0; k < open.length; k++) {
        const [i, side, both] = open[k];
        const prev = k > 0 && open[k - 1][0] === i - 1;
        const next = k < open.length - 1 && open[k + 1][0] === i + 1;
        const prev2 = k > 1 && open[k - 2][0] === i - 2;
        const next2 = k < open.length - 2 && open[k + 2][0] === i + 2;
        if (!((prev && next) || (prev && prev2) || (next && next2))) continue;
        if (side === 'L') path.railL[i] = 0;
        else path.railR[i] = 0;
        if (both) path.railL[i] = path.railR[i] = 0;
      }
      // And no main rail on that side at the junctions.
      const w = Math.ceil((lead * 1.3) / main.ds);
      for (const i0 of b.drop ? [iB] : [iA, iB]) {
        for (let k2 = -4; k2 <= w; k2++) {
          const i = main.wrap(i0 === iA ? i0 + k2 : i0 - k2);
          // the gap in the rail is only open in the worlds the branch is in: anyone else still bounces off it
          // (a lens-only fork would otherwise leave a hole in the rail for BOTH to fall through)
          const J = side > 0 ? (main.jR ||= {}) : (main.jL ||= {});
          J[i] = (J[i] || 0) | (b.mask ?? M.ALL);
          if (side > 0) main.railR[i] = 0;
          else main.railL[i] = 0;
        }
      }
      this.paths.push(path);
    }
  }

  // Stretches of the main road that exist in fewer worlds (a red-only bridge over a gap, a blue-only floor...).
  applyGaps() {
    const main = this.main;
    for (const g of this.def.gaps || []) {
      const path = g.path ? this.paths.find((p) => p.id === g.path) : main;
      const i0 = path.index(g.at);
      const n = Math.max(2, Math.round((g.len ?? 40) / path.ds));
      for (let k = 0; k < n; k++) path.mask[path.wrap(i0 + k)] = g.mask ?? 0;
      // a glide gap: no road in any world; the Skimmer floats it (ai.js reads the flag)
      if (g.glide) {
        path.glide ||= new Uint8Array(path.N);
        for (let k = 0; k < n; k++) path.glide[path.wrap(i0 + k)] = 1;
      }
      // A stretch that some lens still has keeps its rails (they're there in that lens, gone with the road in the
      // others): falling off is for the planned places, a gap in your lens and a glide gap, never off a side.
      if (g.noRails && (g.glide || !g.mask)) for (let k = 0; k < n; k++) path.railL[path.wrap(i0 + k)] = path.railR[path.wrap(i0 + k)] = 0;
    }
    for (const r of this.def.noRails || []) {
      const i0 = main.index(r.at);
      const n = Math.round((r.len ?? 40) / main.ds);
      for (let k = 0; k < n; k++) {
        if (r.side !== 1) main.railL[main.wrap(i0 + k)] = 0;
        if (r.side !== -1) main.railR[main.wrap(i0 + k)] = 0;
      }
    }
  }

  // ------------------------------------------------------------------ road visuals
  // Water on the road: rows of rippling lines across it, animated, so it reads as a surface the Skimmer rides.
  buildWater() {
    const main = this.main;
    for (const w of this.def.water || []) {
      if (this.layers.next) {
        nextWater(this, w);
        continue;
      }
      const i0 = main.index(w.at);
      const n = Math.round(w.len / main.ds);
      const pos = [];
      const rows = Math.max(4, Math.round(n / 1.5));
      const cols = 14;
      for (let r = 0; r < rows; r++) {
        const i = main.wrap(i0 + Math.round((r / rows) * n));
        for (let c = 0; c < cols; c++) {
          const a = main.point(i, -main.halfW + (c / cols) * main.halfW * 2, 0.08, new THREE.Vector3());
          const b = main.point(i, -main.halfW + ((c + 1) / cols) * main.halfW * 2, 0.08, new THREE.Vector3());
          pos.push(a.x, a.y, a.z, b.x, b.y, b.z);
        }
      }
      const g = new THREE.BufferGeometry();
      const P = new THREE.Float32BufferAttribute(pos, 3);
      g.setAttribute('position', P);
      const base = Float32Array.from(pos);
      const mat = new THREE.LineBasicMaterial({ color: 0x4ad8ff, transparent: true, opacity: 0.75, depthWrite: false, blending: THREE.AdditiveBlending });
      const lines = new THREE.LineSegments(g, mat);
      lines.frustumCulled = false;
      lines.renderOrder = 2;
      this.group.add(lines);
      // a dark, glassy sheet under the ripples
      const L = this.layers;
      for (let k = 0; k < n; k++) {
        const i = main.wrap(i0 + k);
        const j = main.wrap(i + 1);
        L.lineXYZ(M.ALL, ...main.point(i, -main.halfW, 0.06).toArray(), ...main.point(j, -main.halfW, 0.06).toArray(), 0x4ad8ff);
        L.lineXYZ(M.ALL, ...main.point(i, main.halfW, 0.06).toArray(), ...main.point(j, main.halfW, 0.06).toArray(), 0x4ad8ff);
      }
      this.animated.push((t) => {
        for (let q = 0; q < P.count; q++) {
          const x = base[q * 3];
          const z = base[q * 3 + 2];
          P.setY(q, base[q * 3 + 1] + Math.sin(x * 0.7 + t * 3) * 0.06 + Math.sin(z * 0.9 + t * 2.3) * 0.05);
        }
        P.needsUpdate = true;
        mat.opacity = 0.55 + 0.2 * Math.sin(t * 2);
      });
    }
  }

  buildRoads() {
    if (this.layers.next) return buildNextRoads(this);
    if (this.def.noRoads) return; // (a course that draws its own road: QUARTER TURN's is printed on its cube)
    const L = this.layers;
    const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
    // COMFORT view thins the road grid: half the cross ribs, and no dashed outer lane lines (fewer lines streaming
    // past at speed is most of what makes a wireframe road tiring to watch)
    const comfy = comfort();
    const ribEvery = comfy ? 4 : 2;
    for (const path of this.paths) {
      // (a piece that moves is drawn by whoever moves it: marblerun.js)
      if (path.skipDraw) continue;
      const hw = path.halfW;
      const last = path.closed ? path.N : path.N - 1;
      for (let i = 0; i < last; i++) {
        const j = path.wrap(i + 1);
        const mask = path.mask[i];
        if (this.room) L.region = this.room.regionOf(path, i);
        if (!mask || path.hide?.[i]) continue; // a glide gap: nothing there in any world
        const neutral = mask === M.ALL;
        // (the Möbius strip's road is one colour a side: red along the top, blue along the underside)
        const face = neutral && this.mob && path.closed ? (i < path.N / 2 ? COLORS.red : COLORS.blue) : null;
        const lc = face ?? (neutral ? COLORS.red : colorForMask(mask));
        const rc = face ?? (neutral ? COLORS.blue : colorForMask(mask));
        // neutral road: red lines on the left half, blue on the right, the two worlds printed over each other
        const mid = face ?? (neutral ? null : colorForMask(mask));
        const ml = mid ?? COLORS.red;
        const mr = mid ?? COLORS.blue;
        // fill
        L.roadQuad(mask, path.wpoint(i, -hw, -0.02, v[0]), path.wpoint(j, -hw, -0.02, v[1]), path.wpoint(j, hw, -0.02, v[2]), path.wpoint(i, hw, -0.02, v[3]));
        // glowing edges (ribbons a little in from the edge, lying on the road)
        for (const [side, col] of [[-1, lc], [1, rc]]) {
          const a = path.wpoint(i, side * hw, 0.04, new THREE.Vector3());
          const b = path.wpoint(j, side * hw, 0.04, new THREE.Vector3());
          const c = path.wpoint(j, side * (hw - 0.45), 0.04, new THREE.Vector3());
          const d = path.wpoint(i, side * (hw - 0.45), 0.04, new THREE.Vector3());
          L.quad(mask, a, b, c, d, col);
          // the edge light spilling across the wet-black road, like the key art's reflections
          const e = path.wpoint(j, side * (hw - 3.2), 0.035, new THREE.Vector3());
          const f = path.wpoint(i, side * (hw - 3.2), 0.035, new THREE.Vector3());
          L.quadFade(mask, d, c, e, f, col, 0.07, 0);
          // rails: a curved lip rising out of the road's edge into a bumper (a course with an open look, edge 'lip', has
          // only the lip: a bowl's rim, no fence)
          // (a pipe has no rails: its walls are the tube)
          const rail = (side < 0 ? path.railL[i] : path.railR[i]) && !(path.warpKind?.[i] === PIPE && path.warpK[i] > 0.05);
          if (rail) {
            const lipH = this.def.edge === 'lip' ? 1.15 : 0.75;
            let p0 = path.wpoint(i, side * (hw - 0.5), 0.045, new THREE.Vector3());
            let p1 = path.wpoint(j, side * (hw - 0.5), 0.045, new THREE.Vector3());
            for (let s = 1; s <= 3; s++) {
              const a = (s / 3) * Math.PI * 0.5;
              const lat = hw - 0.5 + (1 - Math.cos(a)) * 0.7;
              const y = 0.045 + Math.sin(a) * lipH;
              const q0 = path.wpoint(i, side * lat, y, new THREE.Vector3());
              const q1 = path.wpoint(j, side * lat, y, new THREE.Vector3());
              L.quad(mask, p0, p1, q1, q0, col, 0.16 + s * 0.1);
              p0 = q0;
              p1 = q1;
            }
            if (this.def.edge === 'lip') {
              if (i % 3 === 0) L.line(mask, path.wpoint(i, side * (hw - 0.5), 0.05, _a), path.wpoint(i, side * (hw + 0.2), lipH, _b), col);
              continue;
            }
            const ra = path.wpoint(i, side * (hw + 0.2), 1.1, new THREE.Vector3());
            const rb = path.wpoint(j, side * (hw + 0.2), 1.1, new THREE.Vector3());
            const rd = path.wpoint(i, side * (hw + 0.2), 0.75, new THREE.Vector3());
            const rcp = path.wpoint(j, side * (hw + 0.2), 0.75, new THREE.Vector3());
            L.quad(mask, ra, rb, rcp, rd, col, 0.8);
            if (i % 4 === 0) L.line(mask, path.wpoint(i, side * (hw + 0.2), 0, _a), path.wpoint(i, side * (hw + 0.2), 1.1, _b), col);
          }
        }
        // grid: cross ribs and lane lines
        if (i % ribEvery === 0) L.line(mask, path.wpoint(i, -hw, 0.03, _a), path.wpoint(i, hw, 0.03, _b), (i >> 1) % 2 ? ml : mr);
        for (const f of [-1 / 3, 1 / 3]) L.line(mask, path.wpoint(i, f * hw * 2 * 0.75, 0.03, _a), path.wpoint(j, f * hw * 2 * 0.75, 0.03, _b), f < 0 ? ml : mr);
        if (!comfy) for (const f of [-2 / 3, 0, 2 / 3]) if (i % 3 !== 2 && f !== 0) L.line(mask, path.wpoint(i, f * hw, 0.03, _a), path.wpoint(j, f * hw, 0.03, _b), f < 0 ? ml : mr);
        // underside and supports for raised road
        const bent = path.warpK?.[i] > 0;
        if (i % 2 === 0 && !bent && !this.mob) {
          L.line(mask, path.wpoint(i, -hw, -0.6, _a), path.wpoint(j, -hw, -0.6, _b), lc);
          L.line(mask, path.wpoint(i, hw, -0.6, _a), path.wpoint(j, hw, -0.6, _b), rc);
        }
        const p = path.wpoint(i, 0, 0, _c);
        // (a stair flying across the Escher room has nothing under it to stand on)
        if (i % 18 === 0 && p.y - this.floorY > 6 && !this.def.noPylons && !bent && (!this.room || this.room.cellAt(p.x, p.z).def.up)) {
          const pc = (i / 18) % 2 ? 0x6a1020 : 0x0c3a6a;
          L.lineXYZ(M.ALL, p.x, p.y - 0.6, p.z, p.x, this.floorY, p.z, pc);
          L.lineXYZ(M.ALL, p.x - 1.5, this.floorY, p.z, p.x + 1.5, this.floorY, p.z, pc);
        }
      }
    }
    L.region = -1;
  }

  // A tunnel mouth that is shut in one world: a hexagonal iris filling the whole bore. It collides like a wall
  // (shift to the other world and it's open), and its blades turn slowly so it reads as a mechanism, not a box.
  addDoor(o, path, i, w, len, mask, mats, root) {
    const r = o.r ?? path.halfW + 4.5;
    const cy = o.cy ?? path.halfW * 0.35;
    const iris = this.layers.next ? nextDoor(this.layers, r, mask, root) : this.wireDoor(r, mask, mats, root);
    const p = path.point(i, 0, cy);
    root.position.copy(p);
    root.rotation.y = Math.atan2(path.thx[i], path.thz[i]);
    spot(this, path, i).add(root);
    const h = 4.2;
    const ob = { path, i, f: path.frac(i), lat: 0, w, len, h, mask, type: 'wall', door: true, root, sweep: 0, phase: 0, baseLat: 0 };
    this.obstacles.push(ob);
    this.animated.push((t) => (iris.rotation.z = t * 0.35));
    return ob;
  }

  // CLASSIC's hatch, in lines and light. Returns the part that turns.
  wireDoor(r, mask, mats, root) {
    const disc = new THREE.Mesh(new THREE.CircleGeometry(r, 6), mats.fill);
    disc.rotation.z = Math.PI / 2;
    root.add(disc);
    const rim = [];
    const blades = [];
    for (let k = 0; k < 6; k++) {
      const a0 = (k / 6) * Math.PI * 2;
      const a1 = ((k + 1) / 6) * Math.PI * 2;
      rim.push(Math.sin(a0) * r, Math.cos(a0) * r, 0, Math.sin(a1) * r, Math.cos(a1) * r, 0);
      // iris blades: from each corner, a curved cut toward a small hexagonal hole in the middle
      for (let s = 0; s < 4; s++) {
        const f0 = s / 4;
        const f1 = (s + 1) / 4;
        const b0 = a0 + f0 * 0.9;
        const b1 = a0 + f1 * 0.9;
        const r0 = r * (1 - f0 * 0.82);
        const r1 = r * (1 - f1 * 0.82);
        blades.push(Math.sin(b0) * r0, Math.cos(b0) * r0, 0.05, Math.sin(b1) * r1, Math.cos(b1) * r1, 0.05);
      }
    }
    const seg = (pos) => {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      return new THREE.LineSegments(g, mats.wire);
    };
    // the blades in three layers a little apart, so the iris has depth and glows like neon tubing
    const iris = new THREE.Group();
    for (const z of [-0.25, 0, 0.25]) {
      const b = seg(blades);
      b.position.z = z;
      iris.add(b);
    }
    root.add(seg(rim), iris);
    // ribbon meshes take vertex colours: paint the lens colour in, scaled by k
    const tint = (geo, k) => {
      const c = new THREE.Color(colorForMask(mask)).multiplyScalar(k);
      const n = geo.attributes.position.count;
      const col = new Float32Array(n * 3);
      for (let q = 0; q < n; q++) col.set([c.r, c.g, c.b], q * 3);
      geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
      return geo;
    };
    const glass = new THREE.Mesh(tint(new THREE.CircleGeometry(r * 0.98, 6), 0.1), mats.ribbon);
    glass.rotation.z = Math.PI / 2;
    glass.position.z = 0.1;
    root.add(glass);
    // the frame: a thick glowing hexagon band
    const ring = new THREE.Mesh(tint(new THREE.RingGeometry(r * 0.86, r, 6, 1), 0.9), mats.ribbon);
    ring.rotation.z = Math.PI / 2;
    root.add(ring);
    return iris;
  }

  // ------------------------------------------------------------------ obstacles, pads, shards
  buildFeatures() {
    const def = this.def;
    for (const o of def.obstacles || []) {
      if (o.type === 'slit') addSlit(this, o);
      else this.addObstacle(o);
    }
    // a pad on a lens road or a form route takes the route's colour (formroutes.js), and a chain is laid along it
    for (const b of def.boosts || []) {
      const rp = b.path && b.mask == null && this.paths.find((p) => p.id === b.path);
      const rm = rp && routeMask(rp);
      this.addPad(rm != null && def.routeBoosts !== false ? { ...b, mask: rm } : b);
    }
    layRouteBoosts(this, (b) => this.addPad(b));
    // LAUNCHERS: a hole in your world is a ramp in the other one. Before each stretch of main road that's missing in
    // a lens, that lens gets a launcher, there only for it, that throws you up and over the hole. (More can be laid by
    // hand with def.launchers.)
    for (const g of def.gaps || []) {
      if (g.path || !g.mask) continue;
      for (const lens of [RED, BLUE]) {
        if (solidIn(g.mask, lens)) continue;
        const m = this.main;
        this.addLauncher({ at: g.at - 16 / m.length, mask: lens === RED ? M.RO : M.BO, over: (g.len ?? 40) + 22 });
      }
    }
    for (const l of def.launchers || []) this.addLauncher(l);
    for (const l of this.warpLaunchers || []) this.addLauncher(l);
    for (const s of def.shards || []) {
      const n = s.n ?? 3;
      for (let k = 0; k < n; k++) this.addShard({ ...s, at: s.at + k * (s.gap ?? 0.006) });
    }
    // and a line of shards wherever the main road goes a long way without any, weaving across it, so there's always
    // some SHIFT ahead (not in an obstacle field or a lens gap, where you have other things to do)
    const m = this.main;
    const taken = this.shards.filter((s) => s.path === m).map((s) => s.i / m.N);
    const busy = (u) =>
      this.obstacles.some((o) => o.path === m && Math.abs(((o.i / m.N - u + 1.5) % 1) - 0.5) < 0.025) ||
      [-0.01, 0, 0.01, 0.02].some((d) => m.mask[m.index((u + d + 1) % 1)] !== M.ALL);
    for (let k = 0; k < 6; k++) {
      const u = 0.08 + k / 6;
      if (taken.some((t) => Math.abs(((t - u + 1.5) % 1) - 0.5) < 0.07) || busy(u)) continue;
      const lat = [0.45, -0.45, 0][k % 3];
      for (let q = 0; q < 3; q++) this.addShard({ at: u + q * 0.006, lat: lat * (1 - q * 0.5) });
    }
    // shards laid along a branch (a long lens-only road refills you on the way)
    for (const p of this.paths) {
      // a lens-only road with no shards of its own gets a few, as a bonus for finding it
      if (p !== this.main && p.def && !p.def.shards && (p.def.mask === M.RO || p.def.mask === M.BO)) {
        const n = Math.max(1, Math.round(p.length / 160));
        p.def.shards = Array.from({ length: n }, (_, k) => ({ at: 0.12 + (0.8 * (k + 0.5)) / n }));
      }
      for (const s of (p !== this.main && p.def?.shards) || []) {
        const n = s.n ?? 1;
        for (let k = 0; k < n; k++) this.addShard({ mask: p.def.mask, ...s, path: p.id, at: s.at + k * (s.gap ?? 0.03) });
      }
    }
  }

  pathOf(o) {
    return o.path ? this.paths.find((p) => p.id === o.path) || this.main : this.main;
  }

  addObstacle(o) {
    const path = this.pathOf(o);
    const i = path.index(o.at);
    const hw = path.halfW;
    const type = o.type || 'block';
    let w; // lateral half-size
    let len; // along half-size
    let h;
    let lat = (o.lat ?? 0) * hw;
    if (type === 'wall') {
      // (a slit's two wall pieces give their own width and offset, in metres)
      w = o.w ?? hw + 0.5;
      len = 1.2;
      h = o.h ?? 4.2;
      lat = o.latM ?? 0;
    } else if (type === 'gate') {
      // half the road blocked, side by sign of lat
      w = hw * 0.5;
      len = 1.2;
      h = 4.2;
      lat = Math.sign(o.lat || 1) * hw * 0.5;
    } else if (type === 'pillar') {
      w = len = o.size ?? 1.6;
      h = 9;
    } else {
      w = len = (o.size ?? 3) / 2;
      h = (o.size ?? 3) * 0.9;
    }
    const mask = o.mask ?? M.R;
    const mats = this.layers.materials(mask);
    const root = new THREE.Group();
    if (o.door) return this.addDoor(o, path, i, w, len, mask, mats, root);
    if (this.layers.next) nextObstacle(this.layers, { type, w, h, len, mask }, root);
    else this.wireObstacle(type, w, h, len, mats, root);
    const p = path.point(i, lat, h / 2);
    root.position.copy(p);
    root.rotation.y = Math.atan2(path.thx[i], path.thz[i]);
    spot(this, path, i).add(root);
    const ob = { path, i, f: path.frac(i), lat, w, len, h, mask, type, root, sweep: o.sweep || 0, phase: o.phase || 0, baseLat: lat };
    this.obstacles.push(ob);
    if (ob.sweep || root.userData.spin) this.animated.push((t) => {
      if (root.userData.spin) root.userData.spin.rotation.y = t * 1.5 + ob.i;
      if (ob.sweep) {
        ob.lat = ob.baseLat + Math.sin(t * 1.3 + ob.phase) * ob.sweep * hw;
        path.point(ob.i, ob.lat, ob.h / 2, root.position);
      }
    });
    return ob;
  }

  // CLASSIC's block or wall: a dark box, its edges and a pattern in lines.
  wireObstacle(type, w, h, len, mats, root) {
    const geo = new THREE.BoxGeometry(w * 2, h, len * 2);
    const fill = new THREE.Mesh(geo, mats.fill);
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(geo), mats.wire);
    root.add(fill, edges);
    if (type === 'wall' || type === 'gate') {
      // hazard stripes
      const g2 = new THREE.BufferGeometry();
      const pos = [];
      const n = Math.round(w * 1.2);
      for (let k = 0; k < n; k++) {
        const x = -w + (k + 0.5) * ((2 * w) / n);
        pos.push(x - 0.8, -h / 2, len + 0.02, x + 0.8, h / 2, len + 0.02, x - 0.8, -h / 2, -len - 0.02, x + 0.8, h / 2, -len - 0.02);
      }
      g2.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      root.add(new THREE.LineSegments(g2, mats.wire));
    } else {
      const inner = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.OctahedronGeometry(Math.min(w, h / 2) * 0.7)), mats.wire);
      root.add(inner);
      root.userData.spin = inner;
    }
  }

  addPad(b) {
    const path = this.pathOf(b);
    const i = path.index(b.at);
    const lat = (b.lat ?? 0) * path.halfW;
    const mask = b.mask ?? M.ALL;
    const col = mask === M.ALL ? COLORS.pink : colorForMask(mask);
    const L = this.layers;
    const w = 2.4;
    for (let k = 0; k < 3; k++) {
      const i0 = path.wrap(i + k * 2);
      const tip = path.wpoint(i0 + 2, lat, 0.06, new THREE.Vector3());
      const l0 = path.wpoint(i0, lat - w, 0.06, new THREE.Vector3());
      const l1 = path.wpoint(i0 + 1, lat - w, 0.06, new THREE.Vector3());
      const r0 = path.wpoint(i0, lat + w, 0.06, new THREE.Vector3());
      const r1 = path.wpoint(i0 + 1, lat + w, 0.06, new THREE.Vector3());
      const tip2 = path.wpoint(i0 + 1, lat, 0.06, new THREE.Vector3());
      L.quad(mask, l0, tip2, tip, l1, col, 1.2);
      L.quad(mask, r0, tip2, tip, r1, col, 1.2);
    }
    this.pads.push({ path, i, f: path.frac(i), lat, w, len: path.ds * 3.5, mask });
  }

  // A launcher: a raised chevron ramp with an arch over it, in one lens's colour. `over`: metres it has to clear.
  addLauncher(l) {
    const path = this.pathOf(l);
    const i = path.index(l.at);
    const lat = (l.lat ?? 0) * path.halfW;
    const mask = l.mask ?? M.RO;
    const col = colorForMask(mask);
    const L = this.layers;
    const w = path.halfW - 1.5;
    const pt = (i2, la, h, out) => (path.frames ? path.wpoint(i2, la, h, out) : path.point(i2, la, h, out));
    // the ramp: chevrons climbing toward the lip
    const n = 6;
    for (let k = 0; k < n; k++) {
      const i0 = path.wrap(i + k);
      const y0 = 0.06 + (k / n) * 0.9;
      const y1 = 0.06 + ((k + 1) / n) * 0.9;
      const tip = pt(i0 + 1, lat, y1, new THREE.Vector3());
      const l0 = pt(i0, lat - w, y0, new THREE.Vector3());
      const r0 = pt(i0, lat + w, y0, new THREE.Vector3());
      const c0 = pt(i0, lat, y0 + 0.02, new THREE.Vector3());
      L.quad(mask, l0, c0, tip, pt(i0 + 1, lat - w, y1, new THREE.Vector3()), col, 0.5 + k * 0.12);
      L.quad(mask, r0, c0, tip, pt(i0 + 1, lat + w, y1, new THREE.Vector3()), col, 0.5 + k * 0.12);
      L.line(mask, l0, tip, col);
      L.line(mask, r0, tip, col);
    }
    // the arch over the lip, and an up arrow in it
    const iT = path.wrap(i + n);
    if (path.frames) {
      // (a curved course: the arch stands on the road's own up)
      let prev = null;
      for (let k = 0; k <= 12; k++) {
        const a = (k / 12) * Math.PI;
        const p = path.wpoint(iT, lat - Math.cos(a) * (w + 0.6), Math.sin(a) * 5.5, new THREE.Vector3());
        if (prev) L.line(mask, prev, p, col);
        prev = p;
      }
      const up = (dx, dy, ex, ey) => L.line(mask, path.wpoint(iT, lat + dx, dy, new THREE.Vector3()), path.wpoint(iT, lat + ex, ey, new THREE.Vector3()), col);
      up(0, 1.4, 0, 4.2);
      up(-1, 3.2, 0, 4.2);
      up(1, 3.2, 0, 4.2);
    } else {
      const top = pt(path.wrap(i + n), lat, 0, new THREE.Vector3());
      const right = new THREE.Vector3(path.rightX(path.wrap(i + n)), 0, path.rightZ(path.wrap(i + n)));
      let prev = null;
      for (let k = 0; k <= 12; k++) {
        const a = (k / 12) * Math.PI;
        const p = top.clone().addScaledVector(right, -Math.cos(a) * (w + 0.6)).setY(top.y + Math.sin(a) * 5.5);
        if (prev) L.line(mask, prev, p, col);
        prev = p;
      }
      const up = (dx, dy, ex, ey) => L.line(mask, top.clone().addScaledVector(right, dx).setY(top.y + dy), top.clone().addScaledVector(right, ex).setY(top.y + ey), col);
      up(0, 1.4, 0, 4.2);
      up(-1, 3.2, 0, 4.2);
      up(1, 3.2, 0, 4.2);
    }
    this.launchers.push({ path, i, f: path.frac(i), lat, w, len: path.ds * n, mask, over: l.over ?? 50 });
  }

  addShard(s) {
    const path = this.pathOf(s);
    const i = path.index(s.at);
    const lat = (s.lat ?? 0) * path.halfW;
    const mask = s.mask ?? M.ALL;
    const mats = this.layers.materials(mask);
    const g = new THREE.OctahedronGeometry(0.9);
    const root = new THREE.Group();
    if (this.layers.next) nextShard(this.layers, mask, root);
    else {
      root.add(new THREE.LineSegments(new THREE.EdgesGeometry(g), mats.wire));
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), mats.solid);
      root.add(core);
    }
    if (path.frames) {
      // (a curved course: it bobs and spins in the flat world, carried into the drawn one by its holder)
      path.point(i, lat, 1.4, root.position);
      spot(this, path, i).add(root);
    } else {
      path.wpoint(i, lat, 1.4, root.position);
      this.group.add(root);
    }
    // `at`: where it's picked up, on the flat strip the physics drives (the same place unless the road is bent there)
    const sh = { path, i, f: path.frac(i), lat, mask, root, taken: 0, y0: root.position.y, at: path.point(i, lat, 1.4, new THREE.Vector3()) };
    this.shards.push(sh);
    this.animated.push((t, dt) => {
      root.rotation.y = t * 2.2 + i;
      root.position.y = sh.y0 + Math.sin(t * 3 + i) * 0.25;
      if (sh.taken > 0) {
        sh.taken -= dt;
        root.visible = sh.taken <= 0;
      }
    });
  }

  // (at: the sample the line is on. The Möbius strip has two, one a side.)
  buildStart(at = 0) {
    const m = this.main;
    const L = this.layers;
    const hw = this.halfWidth;
    // checkered strip
    for (let r = 0; r < 2; r++) {
      for (let k = 0; k < 10; k++) {
        if ((k + r) % 2) continue;
        const l0 = -hw + (k * 2 * hw) / 10;
        const l1 = -hw + ((k + 1) * 2 * hw) / 10;
        const a = m.wpoint(at + r, l0, 0.05, new THREE.Vector3());
        const b = m.wpoint(at + r + 1, l0, 0.05, new THREE.Vector3());
        const c = m.wpoint(at + r + 1, l1, 0.05, new THREE.Vector3());
        const d = m.wpoint(at + r, l1, 0.05, new THREE.Vector3());
        L.quad(M.ALL, a, b, c, d, 0xffffff, 0.3);
      }
    }
    // gantry
    if (m.frames) {
      // (a curved course: posts and a beam on the road's own up)
      for (const s of [-1, 1]) {
        for (const o of [-0.5, 0.5]) L.line(M.ALL, m.wpoint(at, s * (hw + 1.5 + o), 0, new THREE.Vector3()), m.wpoint(at, s * (hw + 1.5 + o), 10, new THREE.Vector3()), s < 0 ? COLORS.red : COLORS.blue);
      }
      for (const y of [9.7, 11.3]) L.line(M.ALL, m.wpoint(at, -hw - 2, y, new THREE.Vector3()), m.wpoint(at, hw + 2, y, new THREE.Vector3()), COLORS.white);
      L.quad(M.ALL, m.wpoint(at, -hw - 2, 9.7, new THREE.Vector3()), m.wpoint(at, hw + 2, 9.7, new THREE.Vector3()), m.wpoint(at, hw + 2, 11.3, new THREE.Vector3()), m.wpoint(at, -hw - 2, 11.3, new THREE.Vector3()), COLORS.white, 0.25);
      return;
    }
    const p = m.point(at, 0, 0, new THREE.Vector3());
    const yaw = Math.atan2(m.thx[at], m.thz[at]);
    const right = new THREE.Vector3(m.rightX(at), 0, m.rightZ(at));
    for (const s of [-1, 1]) {
      const q = p.clone().addScaledVector(right, s * (hw + 1.5));
      L.box(M.ALL, q.x, q.y + 5, q.z, 1, 10, 1, yaw, s < 0 ? COLORS.red : COLORS.blue, true);
    }
    const top = p.clone();
    L.box(M.ALL, top.x, top.y + 10.5, top.z, (hw + 2) * 2, 1.6, 1.2, yaw, COLORS.white, true);
  }

  // ------------------------------------------------------------------ queries
  // Ground under (x, y, z) for a racer looking through `mode`. hints is a per-racer object { pathId: index }.
  // (exclude: a strip to leave out, so a probe can ask what other road is there)
  ground(x, y, z, hints, mode = BOTH, exclude = null) {
    const g = this._g;
    g.y = -1e4;
    g.onRoad = false;
    g.path = null;
    const f = this._f;
    let bestY = -Infinity;
    // Stick to the strip you're already on while it's still under you; only change strips when you drive off its
    // edge (onto a fork), it ends, or a ramp rises out of it under you. Otherwise a fork that starts level with the
    // road would grab you.
    const cur = hints._cur;
    // (a rig's roads count too: platforms.js)
    for (const path of this.rig ? this.rig.surfaces : this.paths) {
      if (path === exclude) continue;
      if (path.box && (x < path.box[0] || x > path.box[1] || z < path.box[2] || z > path.box[3])) continue;
      // cheap bounds reject
      if (y < path.minY - 8 || y > path.maxY + 60) {
        if (!(path.id in hints)) continue;
      }
      if (!path.frame(x, z, hints[path.id] ?? -1, f, y)) continue;
      hints[path.id] = f.i;
      // a little grace past the edge of the strip you're on: at speed a hard corner can carry you past its rail for
      // a step before the rail pushes you back, and that step shouldn't drop you through the world
      // (a wide craft is still on the road with its middle a little past the edge)
      // (a pipe's strip reaches up its walls and round its ceiling for a craft that clings)
      // (+4: the mouth closes in quickly at speed, and the rails squeeze you back down it (collideWalls) only while
      // you're still on it)
      const wide = hints._cling && path.ext?.[f.i] > path.halfW ? path.ext[f.i] + 4 : path.halfW;
      if (Math.abs(f.lat) > wide + (path.id === cur ? 1.4 : 0.35) + (hints._w || 0)) continue;
      if (!solidIn(f.mask, mode)) continue;
      // a wall-run holds only a craft that clings (the Blade); the others find nothing under them
      if (path.cling?.[f.i] && !hints._cling) continue;
      if (f.y > y + 1.6 || f.y < y - 7) continue;
      // a strip climbing out of the road beneath you (a ramp laid over it) takes you up
      const j = Math.min(path.N - 1, f.i + 3);
      const ramp = !path.closed && !path.extra && path.id !== cur && path.py[j] - path.py[f.i] > 0.25 && f.y > y - 0.6 && Math.abs(f.lat) < path.halfW - 0.5;
      const score = f.y + (path.id === cur ? 2.5 : 0) + (ramp ? 3 : 0);
      if (score > bestY) {
        bestY = score;
        g.y = f.y;
        g.nx = f.nx;
        g.ny = f.ny;
        g.nz = f.nz;
        g.lat = f.lat;
        g.path = path;
        g.i = f.i;
        g.f = f.f;
        g.rx = f.rx;
        g.rz = f.rz;
        g.mask = f.mask;
        g.onRoad = true;
      }
    }
    if (g.onRoad) hints._cur = g.path.id;
    if (!g.onRoad) {
      g.nx = 0;
      g.ny = 1;
      g.nz = 0;
    }
    return g;
  }

  heightAt(x, z, y) {
    const g = this.ground(x, y, z, (this._camHints ||= {}), 7);
    return g.onRoad ? g.y : this.floorY;
  }

  // Keep a racer inside the rails of the strip it's on. Returns the impact speed.
  collideWalls(r, g) {
    if (!g.onRoad) return 0;
    const path = g.path;
    const wide = r.hints._cling && path.ext?.[g.i] > path.halfW ? path.ext[g.i] : path.halfW;
    // all the way round a pipe there's no wall to hit: racer.js carries you over the top
    if (wide > path.halfW && path.warpK[g.i] > 0.97) return 0;
    const hw = wide - r.halfW;
    const lat = g.lat;
    if (Math.abs(lat) <= hw) return 0;
    const side = Math.sign(lat);
    const rail = side < 0 ? path.railL[g.i] : path.railR[g.i];
    const gx = g.rx;
    const gz = g.rz;
    if (!rail) {
      const open = (side < 0 ? path.jL : path.jR)?.[g.i];
      // an open side of the loop with no fork there is a planned drop: nothing holds you
      if (!open && path.closed) return 0;
      // a fork opens the rail, but only where the fork's road is really there beside you: past its end (or where
      // it has climbed away) the rail holds, so a junction is never a hole to fall through. A branch drops its rail
      // where its edge lies over the road it leaves and rejoins, and the same goes for it: Echo Ruins' RED ECHO
      // crosses the main road at an angle, with its edge at the road's edge, where cars ran off it into nothing.
      if (!open || solidIn(open, r.mode)) {
        // (any other strip counts: asking for the best strip let the one you're on win the probe at its own edge,
        // and a fork that peels off gently was a wall you slid along. But every step across has to be road, this
        // one or the other: where a fork has peeled away there's a gap between them, and that's a rail. Each step
        // is also asked a moment ahead, since at the far end of a fork's mouth the fork pulls away from the road
        // faster than you cross to it: that let rivals off Shift Lattice's main road at the RED-ONLY WIRE.)
        const h = (r._probe ||= {});
        const saved = (this._gSave ||= {});
        Object.assign(saved, g);
        let ok = true;
        const ax = r.vel.x / 30;
        const az = r.vel.z / 30;
        // (the first step is just past where the strip you're on stops holding you, ground()'s grace for it: the
        // fork has to be there before you leave this one)
        const edge = Math.max(0.3, wide + 1.5 + (r.hints._w || 0) - Math.abs(lat));
        // (and a fork that lies below this road carried on out to there is a ledge, as a fork off the raised edge of
        // a banked bend is. The Blade clings down it like any drop, but the others are in the air off it, and it has
        // to be under them where they come down: at a slant at speed past a fork that's peeling away, you'd fly clean
        // over it (a GLIDE GAP route on Echo Ruins).)
        const F = FORMS[r.mode] || FORMS[BOTH];
        const follows = r.grounded ? 0.45 + Math.max(0, r.speed - 45) * 0.008 + F.cling : 0;
        const lands = (x, z) => {
          Object.assign(h, r.hints);
          const q = this.ground(x, r.pos.y, z, h, r.mode, path);
          if (!q.onRoad) return false;
          const top = Math.max(r.pos.y, saved.y) - (saved.nx * (x - r.pos.x) + saved.nz * (z - r.pos.z)) / saved.ny;
          const fall = top - q.y;
          if (fall < 0.7 || (F.cling > 0 && fall < follows - 0.2)) return true;
          const vy = Math.max(0, r.vel.y);
          const t = (vy + Math.sqrt(vy * vy + 2 * G_DROP * fall)) / G_DROP;
          const qy = q.y;
          Object.assign(h, r.hints);
          return this.ground(x + r.vel.x * t, qy + 0.5, z + r.vel.z * t, h, r.mode, path).onRoad;
        };
        for (const d of [edge, 1.4, 2.6, 3.8]) {
          if (Math.abs(lat + side * d) <= path.halfW + 0.2) continue;
          const px = r.pos.x + gx * side * d;
          const pz = r.pos.z + gz * side * d;
          if (!lands(px, pz) || !lands(px + ax, pz + az)) {
            ok = false;
            break;
          }
        }
        Object.assign(g, saved);
        if (ok) return 0;
      }
    }
    const push = Math.abs(lat) - hw;
    r.pos.x -= gx * side * push;
    r.pos.z -= gz * side * push;
    const vn = r.vel.x * gx * side + r.vel.z * gz * side;
    if (vn > 0) {
      // a bumper, not a wall: it takes the speed going into it, gives a little back, and keeps most of the speed
      // along it
      // (it soaks up the hit and you slide along it: a bounce back across the road just sends you into the other
      // rail, wall to wall)
      r.vel.x -= gx * side * vn * 1.06;
      r.vel.z -= gz * side * vn * 1.06;
      r.vel.multiplyScalar(1 - clamp(vn * 0.005, 0, 0.1));
      // and the curved lip turns the nose along the road, so a hard hit becomes a slide down the rail instead of a
      // bounce back across the road into the other one
      const hx = Math.sin(r.yaw);
      const hz = Math.cos(r.yaw);
      const hn = hx * gx * side + hz * gz * side;
      if (hn > 0.05) {
        const tx = hx - gx * side * hn;
        const tz = hz - gz * side * hn;
        let d = Math.atan2(tx, tz) - r.yaw;
        d = Math.atan2(Math.sin(d), Math.cos(d));
        const k = clamp(vn / 18, 0.3, 0.8);
        r.yaw += d * k;
        r.yawRate *= 1 - k;
      }
    }
    return Math.max(0, vn);
  }

  // Where to put a racer back after a fall or a wreck: on the main road a little behind where they went, on a line
  // with a fair run-up in front of it. Fair means RUNUP metres where the road is there in `mode` (no lens-only stretch,
  // wall-run or pipe) and nothing solid in `mode` sits across that line. Inside an obstacle field that's the nearest
  // open lane, not the field's start (dying near the end of Void Field's blocks used to cost 200 m and drop you 20 m
  // from the first one); before a lens wall or a lens-only gap it's far enough back to see it coming and shift.
  // `lensAhead` says a lens is needed soon after, so the race can make sure there's SHIFT for it.
  respawnPoint(mainU, mode = BOTH) {
    const m = this.main;
    const N = m.N;
    const hw = m.halfW;
    const RUNUP = 55;
    const run = Math.round(RUNUP / m.ds);
    const i0 = m.index(mainU);
    const roadOk = (j) => {
      for (let q = -3; q <= run; q++) {
        const k = m.wrap(j + q);
        if (!solidIn(m.mask[k], mode) || m.cling?.[k] || m.warpK?.[k] > 0) return false;
      }
      return true;
    };
    // obstacles ahead of sample j, in this lens: [along metres, lateral reach, lateral centre]
    const ahead = (j) => {
      const out = [];
      for (const o of this.obstacles) {
        if (o.path !== m || !solidIn(o.mask, mode)) continue;
        let d = o.i - j;
        if (d < -N / 2) d += N;
        else if (d > N / 2) d -= N;
        const s = d * m.ds;
        if (s < -6 || s > RUNUP + o.len) continue;
        // a car is about 2.4 m wide; a sweeping block is anywhere along its sweep
        out.push([s, o.w + 1.6 + Math.abs(o.sweep || 0) * hw, o.baseLat ?? o.lat]);
      }
      return out;
    };
    const LANES = [0, -0.35, 0.35, -0.6, 0.6];
    let best = null;
    for (let k = Math.round(8 / m.ds); k < Math.round(170 / m.ds) && !best; k++) {
      const j = m.wrap(i0 - k);
      if (!roadOk(j)) continue;
      const obs = ahead(j);
      for (const f of LANES) {
        const lat = f * hw;
        if (obs.every(([, reach, c]) => Math.abs(c - lat) >= reach)) {
          best = { i: j, lat };
          break;
        }
      }
    }
    // nowhere near qualifies (a long lens-only stretch): back along the road until the whole width is clear
    if (!best) {
      for (let k = Math.round(18 / m.ds); k < N; k++) {
        const j = m.wrap(i0 - k);
        if (roadOk(j) && !ahead(j).length) {
          best = { i: j, lat: 0 };
          break;
        }
      }
    }
    best ||= { i: m.wrap(i0 - Math.round(18 / m.ds)), lat: 0 };
    const i = best.i;
    // a lens-only stretch or a wall that's solid in this lens, within a few seconds of the respawn
    let lensAhead = false;
    for (let q = run; q < run + Math.round(120 / m.ds) && !lensAhead; q++) {
      const k = m.wrap(i + q);
      if (!solidIn(m.mask[k], mode) && !m.glide?.[k]) lensAhead = true;
    }
    for (const o of this.obstacles) {
      if (o.path !== m || o.type !== 'wall' || !solidIn(o.mask, mode)) continue;
      let d = o.i - i;
      if (d < 0) d += N;
      if (d * m.ds < RUNUP + 120) lensAhead = true;
    }
    const pos = m.point(i, best.lat, 0.3, new THREE.Vector3());
    return { pos, yaw: Math.atan2(m.thx[i], m.thz[i]), i, lat: best.lat, lensAhead };
  }

  gridSlot(k) {
    const m = this.main;
    const back = Math.round((10 + Math.floor(k / 2) * 9) / m.ds);
    const i = m.wrap(-back);
    const lat = (k % 2 ? 1 : -1) * this.halfWidth * 0.42;
    return { pos: m.point(i, lat, 0.3, new THREE.Vector3()), yaw: Math.atan2(m.thx[i], m.thz[i]), i };
  }

  update(dt, t, mode) {
    for (const fn of this.animated) fn(t, dt);
    runFold(this, dt, t, mode);
    this.layers.update(dt, mode, t);
    this.dress.update?.(this, t, dt, mode);
  }
}

export { smoothstep };
