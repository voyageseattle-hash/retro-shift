// What the road hazards (world/roadhazards.js) do to a racer: SLICK takes the grip, GLITCH scrambles you into a short
// spin, KICKER throws you up and on with a little boost. Each is only there in the worlds of the block it replaced, so
// looking through the other lens takes you straight through it, a PHASE like any other.

import { solidIn, RED, BLUE } from '../world/shift.js';
import { chainEnd } from './chain.js';
import { clamp } from '../core/util.js';

const GLITCH_BACK = 4; // seconds a popped GLITCH takes to knit back together
const G_AIR = 26; // (close to the race's own air gravity: a KICKER's arc is worked out from it)

// The hazards on path P within n samples ahead of sample pi (for the AI's look-ahead): GLITCHes only, shaped like the
// obstacles it already steers round. A SLICK just costs grip and a KICKER is a choice, so it doesn't swerve for those.
export function hazardsNear(world, P, pi, n) {
  const out = [];
  for (const h of world.hazards || []) {
    if (h.kind !== 'glitch' || h.path !== P || h.taken > 0) continue;
    let d = h.i - pi;
    if (P.closed && d < -P.N / 2) d += P.N;
    if (d < -2 || d > n) continue;
    out.push(h);
  }
  return out;
}

export function tickHazards(race, dt) {
  for (const h of race.world.hazards || []) if (h.taken > 0) h.taken -= dt;
}

export function hazards(race, r) {
  const w = race.world;
  const tr = r.track;
  if (!tr || !w.hazards?.length) return;
  const P = tr.path;
  for (const h of w.hazards) {
    if (h.path !== P) continue;
    let di = tr.i - h.i;
    if (P.closed) {
      if (di > P.N / 2) di -= P.N;
      if (di < -P.N / 2) di += P.N;
    }
    const along = di * P.ds;
    const near = h.kind === 'kicker' ? along >= -1 && along <= h.len + 1 : Math.abs(along) <= h.len + r.halfL;
    if (!near || Math.abs(tr.lat - h.lat) > h.w + r.halfW * 0.6) {
      if (r.inHaz === h) r.inHaz = null;
      continue;
    }
    if (!solidIn(h.mask, r.mode)) {
      // looked straight through it: phased, like a block (once a pass, and not for a popped GLITCH)
      if (r.inHaz !== h && !(h.kind === 'glitch' && h.taken > 0)) {
        r.inHaz = h;
        r.energy = Math.min(1, r.energy + 0.04);
        if (r.isPlayer) {
          race.app.audio.play('phase');
          race.emitP(r, 'popup', { text: 'PHASED', color: r.mode === RED ? '#ff4a6a' : r.mode === BLUE ? '#4ab0ff' : '#d8c8ff', small: true });
          race.stats.phased++;
        }
        race.onMove(r, 'phase', { type: h.kind });
      }
      continue;
    }
    if (h.kind === 'slick') {
      if (!r.grounded) continue;
      // the grip goes for as long as you're on it, and a moment after
      r.slickT = 0.35;
      if (r.inHaz !== h) {
        r.inHaz = h;
        if (r.isPlayer) {
          race.emitP(r, 'popup', { text: 'SLICK', color: '#cfe8ff', small: true });
          race.app.audio.play('scrape');
          race.app.input.rumble(0, 0.25, 0.15, 300);
        }
      }
    } else if (h.kind === 'glitch') {
      if (h.taken > 0 || r.inHaz === h) continue;
      // (a LIFTed Skimmer, or anything airborne, passes over the knot)
      if (r.pos.y - P.py[h.i] > 2.6) continue;
      r.inHaz = h;
      h.taken = GLITCH_BACK;
      if (race.near(r)) race.debris.sparks(r.pos, r.vel, 26, r.mode === BLUE ? 0x6ac8ff : r.mode === RED ? 0xff6a7a : 0xe8dcff, 10, r.gnd.y);
      // a short, readable spin (about two-thirds of a turn) and some speed, not a wreck: a BRACE shrugs it off
      if (r.braceT > 0) {
        if (r.isPlayer) race.emitP(r, 'popup', { text: 'BRACED', color: '#d8c8ff', small: true });
        continue;
      }
      if (r.spinOut(0.45, Math.sign(tr.lat - h.lat) || 1)) {
        r.vel.multiplyScalar(0.82);
        chainEnd(race, r);
        if (r.isPlayer) {
          race.emitP(r, 'popup', { text: 'GLITCHED', color: '#ffffff' });
          race.app.audio.play('hit');
          race.camOf(r).addShake(0.35);
          race.app.input.rumble(0, 0.6, 0.4, 260);
          race.aberr = 0.8;
        }
      }
    } else {
      // KICKER: on the ground and on the ramp, going forward at a fair lick
      if (!r.grounded || r.speed < 16 || (r.launchCd || 0) > race.t || along < 0) continue;
      r.launchCd = race.t + 1.2;
      r.inHaz = h;
      const fwd = Math.max(r.speed, 40);
      const air = clamp(42 / fwd, 0.7, 1.1);
      const vy = clamp((G_AIR * air) / 2, 10, 15);
      r.vel.y = vy;
      r.grounded = false;
      r.airTime = 0.01;
      r.launch = { path: P, i: tr.i, t: air + 0.5, fwd };
      r.giveBoost(0.7, 1.22);
      race.onMove(r, 'launch', { kicker: true });
      if (race.near(r)) race.debris.sparks(r.pos, r.vel, 18, 0xffffff, 10, r.gnd.y);
      if (r.isPlayer) {
        race.emitP(r, 'popup', { text: 'AIR', color: '#ffffff' });
        race.app.audio.play('turbo', 2);
        race.camOf(r).fovPunch(7);
      }
    }
  }
}
