// LEARN BY DOING: every button gets a beat where it's introduced and the player gets to use it.
//
//   FIRST RUN   a lesson per button, one at a time: the card names the button, then waits until you've done it.
//               Each one ticks off with a chime and a little SHIFT, then the next comes up.
//   any race    a one-off note the first time something happens to you that the game hasn't explained yet: your
//               first SEAM CHARGE, the first time SHIFT runs dry, the first wall you phase through, a rival's FLIP,
//               the first time you're in the Blade or the Skimmer, sky shards ahead. Each is shown once ever
//               (saved in rs.beats), and Settings can bring them back or turn them off.
//
// The card's text names buttons as {action} (gas, steer, drift, red, blue, both, form, fire, reset): the HUD swaps
// each for the key or pad button you're using (ui.js), so the lenses are taught on Q, E and F and the Shift keys
// stay a secret to find.
//
// Race.emit tells it what happened (shift, item, hurt), and Race calls did() for the things with no event of their
// own (form moves, turbos, phasing, a FLIP).

import { storage } from '../core/util.js';
import { BOTH, RED, BLUE } from '../world/shift.js';

const KEY = 'rs.beats';
const COL = { [RED]: '#ff4a6a', [BLUE]: '#4ab0ff', [BOTH]: '#d8c8ff', pink: '#ff4fd8', gold: '#ffd04a' };

export function beatsOn(settings) {
  return settings?.hints !== false;
}
export function resetBeats() {
  storage.set(KEY, []);
  storage.set('rs.onboarded', false);
}

// FIRST RUN, in order. `done(b, p)` is checked every frame once the card is up; b.got holds what's happened since.
// `wait` holds the card back until it's true (a corner for the drift, say).
export const LESSONS = [
  { id: 'gas', title: 'GO', text: 'HOLD {gas} TO DRIVE', done: (b, p) => p.speed > 14 },
  { id: 'steer', title: 'STEER', text: '{steer} TO STEER · STAY BETWEEN THE RAILS', done: (b) => b.steerT > 0.9 },
  { id: 'red', title: 'RED LENS', text: 'PRESS {red}: THE RED BLADE · THE FASTEST FORM · BLUE THINGS VANISH', color: COL[RED], done: (b, p) => p.mode === RED },
  { id: 'both', title: 'BACK TO BOTH', text: 'A LENS DRAINS YOUR SHIFT BAR · PRESS {both} FOR BOTH, WHICH REFILLS IT', color: COL[BOTH], done: (b, p) => p.mode === BOTH && b.got.has('shift') },
  { id: 'blue', title: 'BLUE LENS', text: 'PRESS {blue}: THE BLUE SKIMMER · IT GRIPS AND GLIDES · RED THINGS VANISH', color: COL[BLUE], done: (b, p) => p.mode === BLUE },
  { id: 'hover', title: 'LIFT · HOVER', text: 'IN BLUE ({blue}), TAP {form} TO HOVER OVER TRAFFIC AND LOW BLOCKS', color: COL[BLUE], done: (b) => b.got.has('hover') || b.got.has('jump') },
  { id: 'jump', title: 'LIFT · JUMP', text: 'IN BLUE, DOUBLE-TAP {form} TO JUMP HIGH · CLEARS A WALL, REACHES SKY SHARDS', color: COL[BLUE], done: (b) => b.got.has('jump') },
  { id: 'lance', title: 'LANCE', text: 'IN RED ({red}), TAP {form} TO LANCE: A BURST THAT RAMS THROUGH A RIVAL', color: COL[RED], done: (b) => b.got.has('lance') },
  { id: 'brace', title: 'BRACE', text: 'IN BOTH ({both}), TAP {form} TO BRACE: A SHIELD THAT THROWS A HIT BACK', color: COL[BOTH], done: (b) => b.got.has('brace') },
  { id: 'drift', title: 'DRIFT TURBO', text: 'HOLD {drift} THROUGH A TURN · LET GO FOR A TURBO', done: (b) => b.got.has('turbo'), giveUp: 25 },
  { id: 'charge', title: 'SEAM CHARGE', text: 'DRIVE THROUGH A PRISM GATE, THEN PRESS {fire} TO FIRE WHAT IT GIVES YOU', color: COL.gold, done: (b) => b.got.has('fire'), giveUp: 45 },
  { id: 'reset', title: 'RESET', text: 'STUCK OR LOST? {reset} PUTS YOU BACK ON THE ROAD', done: (b) => b.cardT > 3.5 },
];

// The one-off notes in any race. `when` is checked each frame (or on an event); `done` lets the player clear it by
// doing the thing, else it goes after `hold` seconds.
const NOTES = {
  lenses: { title: 'THE LENSES', text: '{red} RED · {blue} BLUE · {both} BOTH · A WALL OF ONE COLOUR VANISHES IN THE OTHER LENS', hold: 7, done: (b) => b.got.has('shift') },
  drift: { title: 'DRIFT TURBO', text: 'HOLD {drift} THROUGH TURNS · LET GO FOR A TURBO', hold: 6, done: (b) => b.got.has('turbo') },
  blade: { title: 'RED BLADE', text: 'TAP {form} TO LANCE: A BURST THAT RAMS THROUGH A RIVAL', color: COL[RED], hold: 6, done: (b) => b.got.has('lance') },
  skimmer: { title: 'BLUE SKIMMER', text: 'TAP {form} TO HOVER · DOUBLE-TAP TO JUMP', color: COL[BLUE], hold: 6, done: (b) => b.got.has('hover') || b.got.has('jump') },
  empty: { title: 'SHIFT EMPTY', text: 'A LENS DRAINS YOUR SHIFT BAR · WHEN IT RUNS OUT YOU DROP BACK TO BOTH, WHICH REFILLS IT', hold: 5.5 },
  phased: { title: 'PHASED', text: 'THAT WALL ISN’T IN YOUR LENS, SO YOU WENT STRAIGHT THROUGH IT · +SHIFT', hold: 4.5 },
  charge: { title: 'SEAM CHARGE', text: 'YOU ROLLED A CHARGE · PRESS {fire} TO FIRE IT', color: COL.gold, hold: 7, done: (b) => b.got.has('fire') },
  flipped: { title: 'FLIPPED', text: 'A RIVAL FIRED A FLIP: YOUR LENS IS LOCKED FOR A FEW SECONDS', color: COL.pink, hold: 5 },
  hull: { title: 'HULL', text: 'HITS COST HULL, THE CELLS UNDER SHIFT · IT PATCHES ITSELF, FASTEST IN BOTH · {form} IN BOTH BRACES', hold: 5.5 },
  sky: { title: 'SKY SHARDS', text: 'IN BLUE, DOUBLE-TAP {form} TO JUMP FOR THEM', color: COL[BLUE], hold: 6, done: (b) => b.got.has('jump') },
  route: { title: 'ROUTE FOUND', text: 'EVERY COURSE HIDES ROUTES ONLY ONE LENS OR FORM CAN TAKE · FIND THEM ALL FOR THE COUNT', color: COL.gold, hold: 5 },
};

const URGENT = new Set(['empty', 'flipped', 'phased']);

export class Beats {
  constructor(race) {
    this.race = race;
    const R = race;
    const S = race.app.ui?.settings;
    // the player alone, driving: not the autopilot, split-screen, online or LENS TAG
    this.on = !R.opts.autopilot && !R.split && !R.online && !(R.isEvent && R.solo) && (R.tutorial || beatsOn(S));
    this.learned = new Set(storage.get(KEY, []));
    this.lessons = R.tutorial ? LESSONS.slice() : [];
    this.step = 0;
    this.card = null; // { id, def, t, lesson }
    this.queue = [];
    this.got = new Set();
    this.steerT = 0;
    this.cardT = 0;
    this.gap = 0;
    this.lensT = 0;
  }

  // Something happened to someone. Only the player's things count.
  did(r, what) {
    if (!this.on || !r?.isPlayer) return;
    this.got.add(what);
    if (what === 'phase') this.note('phased');
    else if (what === 'flipped') this.note('flipped');
    else if (what === 'route') this.note('route');
  }
  // From Race.emit: the events the HUD gets anyway.
  saw(type, e) {
    if (!this.on || (e.pi ?? 0) !== 0) return;
    if (type === 'shift') {
      this.got.add('shift');
      if (e.forced === 'empty') this.note('empty');
    } else if (type === 'item' && e.id) this.note('charge');
    else if (type === 'item' && e.used) this.got.add('fire');
    else if (type === 'hurt' && e.dmg >= 8) this.note('hull');
  }

  // A one-off note, once ever (the FIRST RUN's own lessons cover these, so not there).
  note(id) {
    if (!this.on || this.race.tutorial || this.learned.has(id) || this.queue.some((q) => q.id === id) || this.card?.id === id) return;
    // the ones about something that just happened to you, and makes no sense without a word, cut in on a note
    // that's only advice (which waits its turn again)
    const c = this.card;
    if (URGENT.has(id) && c && !c.lesson && !URGENT.has(c.id)) {
      this.card = null;
      this.race.emitP(this.race.player, 'beat', { off: true });
      this.queue.unshift({ id: c.id, at: this.race.t + 6 });
      this.gap = 0;
      this.queue.unshift({ id, at: this.race.t });
      return;
    }
    this.queue.push({ id, at: this.race.t });
  }

  update(dt) {
    const R = this.race;
    if (!this.on || R.tag) return;
    const p = R.player;
    if (R.state !== 'race' || p.finished) {
      if (this.card && p.finished) this.close(false);
      return;
    }
    if (Math.abs(p.ctl.steer) > 0.3 && p.speed > 5) this.steerT += dt;
    // the notes that come from where you are rather than from an event
    if (!R.tutorial) {
      // (after the rival on the radio at the start has had their say)
      if (R.raceTime > 4) this.note('lenses');
      if (R.raceTime > 14) this.note('drift');
      this.lensT = p.mode === this.lensMode ? this.lensT + dt : 0;
      this.lensMode = p.mode;
      if (this.lensT > 1.2 && p.mode === RED) this.note('blade');
      if (this.lensT > 1.2 && p.mode === BLUE) this.note('skimmer');
      if ((this.learned.has('lenses') || R.raceTime > 20) && this.skyAhead(p)) this.note('sky');
    }
    if (this.card) {
      const c = this.card;
      c.t += dt;
      this.cardT = c.t;
      const def = c.def;
      if (def.done?.(this, p) && c.t > 0.5) this.close(true);
      else if (!c.lesson && c.t > def.hold) this.close(false);
      else if (c.lesson && def.giveUp && c.t > def.giveUp) this.close(false);
      return;
    }
    if ((this.gap -= dt) > 0) return;
    if (this.step < this.lessons.length) return this.show(this.lessons[this.step].id, this.lessons[this.step], true);
    // a note that's waited too long is stale (it was about a moment that's gone)
    this.queue = this.queue.filter((q) => R.t - q.at <= 4);
    // THE LENSES comes first: until it's been seen only the notes about something that just happened cut in
    const k = this.learned.has('lenses') ? 0 : this.queue.findIndex((q) => q.id === 'lenses' || URGENT.has(q.id));
    const q = k >= 0 ? this.queue.splice(k, 1)[0] : null;
    if (q) this.show(q.id, NOTES[q.id], false);
  }

  show(id, def, lesson) {
    // what's happened before the card went up doesn't count for it (bar what it asks you to be in)
    this.got.clear();
    this.steerT = 0;
    this.card = { id, def, t: 0, lesson };
    this.cardT = 0;
    const R = this.race;
    R.emitP(R.player, 'beat', {
      title: def.title,
      text: def.text,
      color: def.color || '#e8dcff',
      step: lesson ? this.step + 1 : 0,
      of: lesson ? this.lessons.length : 0,
    });
    R.app.audio.play('ui', 1);
  }

  close(done) {
    const R = this.race;
    const p = R.player;
    const c = this.card;
    this.card = null;
    if (c.lesson) this.step++;
    else {
      this.learned.add(c.id);
      storage.set(KEY, [...this.learned]);
    }
    if (done) {
      // a tick, a chime and a little SHIFT for doing it
      R.app.audio.play('driftStage', Math.min(3, 1 + (this.step % 3)));
      if (c.lesson) p.energy = Math.min(1, p.energy + 0.25);
      R.emitP(p, 'beat', { done: true });
    } else R.emitP(p, 'beat', { off: true });
    this.gap = c.lesson ? 1.1 : 1.8;
    if (c.lesson && this.step === this.lessons.length) {
      R.emitP(p, 'popup', { text: 'EVERY BUTTON ✓ · NOW FINISH THE LAP', color: '#ffd04a' });
      R.app.audio.play('finish', 1);
    }
  }

  // A line of sky shards in the next stretch of road.
  skyAhead(p) {
    const sky = this.race.world.skyLines;
    if (!sky?.length || !p.track) return false;
    const P = p.track.path;
    for (const s of sky) {
      if (s.path !== P) continue;
      let d = s.i - p.track.i;
      if (P.closed && d < 0) d += P.N;
      const m = d * P.ds;
      if (m > 60 && m < 220) return true;
    }
    return false;
  }
}
