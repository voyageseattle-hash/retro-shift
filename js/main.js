// RETRO SHIFT: a dual-world neon racer for GitHub Game Off 2026.
// Racing engine from Absurd Combat Racing, the red/blue lens from LAST LINE's 3-D matinee.

import { refAt } from './world/curved.js';
import { showSplash } from './ui/splash.js';
import * as THREE from '../vendor/three.js';
import { Renderer, disposeTree } from './core/renderer.js';
import { Input } from './core/input.js';
import { Audio } from './core/audio.js';
import { storage } from './core/util.js';
import { UI } from './ui/ui.js';
import { Race } from './game/race.js';
import { TrackWorld } from './world/track.js';
import { Environment } from './game/env.js';
import { trackById, TRACKS } from './world/tracks.js';
import { BOTH, RED, BLUE } from './world/shift.js';
import { toyboxEnv, SPOTS } from './world/toybox.js';
import { CUPS, POINTS, loadStaff, recordCup, checkUnlocks, liveryFor } from './game/modes.js';
import { Showroom } from './game/showroom.js';
import { Online } from './net/online.js';
import { EventRun, eventCourse } from './game/events.js';
import { schoolMenu, eventHud, eventResults } from './ui/eventui.js';
import { tourMenu, legMenu, tourHud, tourResults } from './ui/tourui.js';
import { tourEvent, legEvents } from './game/tour.js';
import { SCHOOL } from './game/school.js';
import { applyAccess } from './core/access.js';
import { LensTag, ARENA } from './game/tag.js';
import { tagMenu, tagHud, tagResults } from './ui/tagui.js';
import { pickStyle } from './next/style.js';
import { NextEnvironment } from './next/env.js';

class App {
  constructor() {
    this.stage = document.getElementById('stage');
    this.renderer = new Renderer(this.stage);
    // AUTO graphics says when it lightens the load, so a player who still lags knows the setting is there
    this.renderer.onAutoStep = (q, d) => d < 0 && this.ui?.popup(`GRAPHICS ${q.toUpperCase()} FOR SPEED`, '#9fd8ff', true);
    this.input = new Input();
    this.audio = new Audio();
    this.ui = new UI(this);
    this.net = new Online(this);
    this.race = null;
    this.paused = false;
    this.attract = null;
    this.applySettings(this.ui.settings);
    applyAccess();
    this.renderer.onResize.push(() => this.onResize());
    this.last = performance.now();
    this.setupTouch();
    // The first press anywhere starts sound. The studio card wakes audio itself and starts the title when it leaves.
    this.titleAudio = (delay = 0.35) => {
      this.audio.playTitle();
      this.audio.titleShout(delay);
    };
    const wake = (fromSplash = false) => {
      const first = !this.audio.ctx;
      this.audio.init();
      if (first && !this.race && fromSplash !== true) this.titleAudio(0.35);
    };
    this.wake = wake;
    window.addEventListener('pointerdown', wake);
    window.addEventListener('keydown', wake);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.race && !this.race.online && !this.paused && this.race.state !== 'finished') this.pause();
    });
    const params = new URLSearchParams(location.search);
    if (params.get('track')) {
      this.ui.choice.track = params.get('track');
      this.ui.choice.mode = params.get('mode') || (params.get('trial') ? 'trial' : 'race');
      if (params.get('car')) this.ui.choice.car = params.get('car');
      this.autopilot = params.has('staff');
      // preview: ?track=core&toybox=desk puts any course in the TOYBOX CUP's bedroom (a key of SPOTS in world/toybox.js)
      if (SPOTS[params.get('toybox')]) Object.assign(trackById(params.get('track')), { dressEnv: toyboxEnv(params.get('toybox')), skyPiece: 'none' });
      this.startRace();
    } else {
      this.ui.title();
      // A first launch goes from the studio card straight into the guided first run.
      const firstRun = !storage.get('rs.onboarded', false) && !storage.get('rs.best.core', null);
      if (!params.has('nosplash')) showSplash(this, () => firstRun && this.startTutorial());
    }
    document.getElementById('loader')?.remove();
    requestAnimationFrame((t) => this.frame(t));
  }

  applySettings(S) {
    this.audio.setVolumes(S.music, S.sfx);
    if (S.quality === 'auto') this.renderer.autoQuality = true;
    else {
      this.renderer.autoQuality = false;
      if (this.renderer.quality !== S.quality) this.renderer.setQuality(S.quality);
    }
  }

  onResize() {
    // a phone turned upright mid-race: the race waits under the turn-sideways card (css #rotate)
    if (this.race && !this.race.online && !this.paused && this.race.state !== 'finished' && document.body.classList.contains('touch') && matchMedia('(orientation: portrait) and (max-width: 640px)').matches) this.pause();
    const a = this.renderer.width / this.renderer.height;
    if (this.race) this.race.setAspect(a);
    this.showroom?.setAspect(a);
    if (this.attract) {
      this.attract.camera.aspect = a;
      this.attract.camera.updateProjectionMatrix();
    }
  }

  // ------------------------------------------------------------------ title backdrop: a slow orbit over a course
  // car select and garage: the turntable replaces the course orbit
  showCar(car, livery) {
    if (!this.showroom) {
      this.showroom = new Showroom();
      this.showroom.setAspect(this.renderer.width / this.renderer.height);
    }
    this.showroom.setCar(car, livery);
  }
  hideCar() {
    this.showroom?.dispose();
    this.showroom = null;
  }
  // Unlocks earned since this race started (kept so a rebuilt results screen still shows them).
  checkUnlocks() {
    this.recentUnlocks = [...(this.recentUnlocks || []), ...checkUnlocks()];
    return this.recentUnlocks;
  }

  showAttract(on) {
    this.hideCar();
    if (!on) {
      // (a title visit builds a whole course for the backdrop: freed here, or every race left one behind)
      if (this.attract) {
        disposeTree(this.attract.scene);
        this.attract.env.dispose?.();
      }
      this.attract = null;
      return;
    }
    if (this.attract) return;
    const def = trackById(this.ui.choice.track) || TRACKS[0];
    pickStyle(def);
    const world = new TrackWorld(def);
    const env = world.layers.next ? new NextEnvironment(world) : new Environment(world);
    const scene = new THREE.Scene();
    if (env.next) {
      Object.assign(scene.userData, { next: true, bloom: world.dress.bloom });
      env.bake(this.renderer);
    }
    scene.add(env.group, world.group);
    scene.fog = env.fog;
    scene.background = env.bg;
    const camera = new THREE.PerspectiveCamera(55, this.renderer.width / this.renderer.height, 0.5, 6000);
    this.attract = { def, world, env, scene, camera, t: 0, mode: BOTH, next: 3 };
  }

  updateAttract(dt) {
    const A = this.attract;
    A.t += dt;
    A.next -= dt;
    if (A.next <= 0) {
      A.next = 2.6;
      A.mode = A.mode === BOTH ? RED : A.mode === RED ? BLUE : BOTH;
      A.env.setMode(A.mode);
    }
    const m = A.world.main;
    const f = (A.t * 0.012) % 1;
    const i = m.index(f);
    const p = m.point(i, 0, 0);
    const j = m.wrap(i + 30);
    const q = m.point(j, 0, 0);
    // (solid towers would fill the frame from out there, so NEXT GEN flies over the road instead)
    const [off, up] = A.env.next ? A.world.dress.flyover || [6, 15] : [30, 22];
    A.camera.position.set(p.x + m.rightX(i) * off, p.y + up, p.z + m.rightZ(i) * off);
    A.camera.up.set(0, 1, 0);
    if (A.world.fold) A.world.fold.aim(A.camera, q.setY(q.y + 2));
    else A.camera.lookAt(q.x, q.y + 2, q.z);
    if (A.world.curved) refAt(A.world, m, i);
    A.world.update(dt, A.t, A.mode);
    A.env.update(dt, A.t, A.camera);
    this.renderer.setGrade('neon', 0, 0);
    this.renderer.render(A.scene, [{ camera: A.camera, x: 0, y: 0, w: 1, h: 1 }], 0.85);
  }

  // ------------------------------------------------------------------ race flow
  async startRace() {
    this.audio.init();
    const c = this.ui.choice;
    // (RESTART from the pause menu lands here: an event restarts itself)
    if (c.mode === 'event' && this.eventDef) return this.startEvent(this.eventDef);
    if (c.mode === 'tag') return this.startTag();
    if (c.mode !== 'gp') this.gp = null;
    if (this.gp) c.track = this.gp.cup.tracks[this.gp.round];
    const def = trackById(c.track);
    const solo = c.mode === 'trial' || c.mode === 'mono' || c.mode === 'tutorial';
    const staff = solo && c.mode !== 'tutorial' && !this.autopilot ? await loadStaff(def.id, c.mode === 'mono') : null;
    if (this.race) this.race.dispose();
    this.audio.stopEngines();
    this.audio.duckMusic(false);
    this.showAttract(false);
    this.hideCar();
    this.recentUnlocks = [];
    this.ui.clear();
    const split = c.mode === 'split';
    this.input.twoPlayer = split;
    this.race = new Race(this, def, {
      kind: split ? 'race' : c.mode,
      split,
      car: c.car,
      livery: liveryFor(c.car),
      car2: c.car2,
      livery2: split ? liveryFor(c.car2) : null,
      rivals: solo ? 0 : 5,
      difficulty: this.ui.settings.difficulty,
      assist: this.ui.settings.assist !== false,
      staff,
      autopilot: this.autopilot,
      laps: c.mode === 'tutorial' ? 1 : undefined,
    });
    this.race.setAspect(this.renderer.width / this.renderer.height);
    applyAccess(this.race);
    this.ui.buildHud(this.race);
    this.paused = false;
    this.resultsShown = false;
    document.body.classList.add('racing');
  }
  // An event (events.js): a SHIFT SCHOOL drill or a SHIFT TOUR event, on a course or a strip of one.
  startEvent(def) {
    this.audio.init();
    this.gp = null;
    this.eventDef = def;
    this.ui.choice.mode = 'event';
    if (this.race) this.race.dispose();
    this.audio.stopEngines();
    this.audio.duckMusic(false);
    this.showAttract(false);
    this.hideCar();
    this.recentUnlocks = [];
    this.ui.clear();
    this.input.twoPlayer = false;
    const c = this.ui.choice;
    this.race = new Race(this, eventCourse(def), {
      kind: 'event',
      car: c.car,
      livery: liveryFor(c.car),
      rivals: def.rivals || 0,
      rivalCars: def.rivalCars,
      difficulty: this.ui.settings.difficulty,
      assist: this.ui.settings.assist !== false,
      autopilot: this.autopilot,
    });
    new EventRun(this.race, def);
    this.race.setAspect(this.renderer.width / this.renderer.height);
    applyAccess(this.race);
    this.ui.buildHud(this.race);
    this.paused = false;
    this.resultsShown = false;
    document.body.classList.add('racing');
  }
  // LENS TAG (game/tag.js): a battle in the PRISM BOWL, alone against five CPUs or two players split-screen
  // against four.
  startTag() {
    this.audio.init();
    this.gp = null;
    this.eventDef = null;
    if (this.race) this.race.dispose();
    this.audio.stopEngines();
    this.audio.duckMusic(false);
    this.showAttract(false);
    this.hideCar();
    this.recentUnlocks = [];
    this.ui.clear();
    const c = this.ui.choice;
    const split = !!c.tagSplit;
    this.input.twoPlayer = split;
    this.race = new Race(this, ARENA, {
      kind: 'tag',
      split,
      car: c.car,
      livery: liveryFor(c.car),
      car2: c.car2,
      livery2: split ? liveryFor(c.car2) : null,
      rivals: split ? 4 : 5,
      difficulty: this.ui.settings.difficulty,
      assist: this.ui.settings.assist !== false,
      autopilot: this.autopilot,
      laps: 99,
    });
    new LensTag(this.race);
    this.race.setAspect(this.renderer.width / this.renderer.height);
    applyAccess(this.race);
    this.ui.buildHud(this.race);
    this.paused = false;
    this.resultsShown = false;
    document.body.classList.add('racing');
  }
  openTag() {
    tagMenu(this.ui);
  }
  // Leaving an event goes back to its list (SHIFT SCHOOL, or the SHIFT TOUR leg), not the title.
  quitEvent() {
    const def = this.eventDef;
    this.quit();
    if (def?.id.startsWith('school.')) schoolMenu(this.ui, Math.max(0, SCHOOL.findIndex((d) => d.id === def.id)));
    else if (def?.tour) legMenu(this.ui, def.leg, Math.max(0, legEvents(def.leg).indexOf(tourEvent(def.id))));
  }
  openSchool() {
    schoolMenu(this.ui);
  }
  openTour() {
    tourMenu(this.ui);
  }
  // The guided first run: one lap of Core Circuit alone, with the lessons in Race.coachLessons.
  startTutorial() {
    this.ui.choice.track = 'core';
    this.ui.choice.mode = 'tutorial';
    this.startRace();
  }
  // ------------------------------------------------------------------ Grand Prix: five races, points carried over
  startGP(cupId) {
    const cup = CUPS.find((c) => c.id === cupId) || CUPS[0];
    this.gp = { cup, round: 0, points: {}, colors: {}, awarded: -1 };
    this.ui.choice.mode = 'gp';
    this.ui.gpIntro(cup.id, () => this.startRace());
  }
  gpAward(race) {
    const gp = this.gp;
    const added = new Map();
    race.standings().forEach((r, k) => {
      const pts = POINTS[k] || 0;
      added.set(r.name, pts);
      gp.colors[r.name] = r.color;
      if (gp.awarded !== gp.round) gp.points[r.name] = (gp.points[r.name] || 0) + pts;
    });
    gp.awarded = gp.round;
    return added;
  }
  nextGP() {
    this.gp.round++;
    this.startRace();
  }
  // Final place in the cup (ties go to the player), saved to the trophy case.
  finishGP() {
    const gp = this.gp;
    const me = gp.points.YOU || 0;
    const rank = 1 + Object.entries(gp.points).filter(([n, p]) => n !== 'YOU' && p > me).length;
    if (!gp.recorded) {
      gp.recorded = true;
      recordCup(gp.cup.id, rank);
    }
    return rank;
  }

  pause() {
    if (!this.race || this.paused) return;
    this.paused = true;
    // an online race keeps running under the menu
    if (!this.race.online) {
      this.audio.stopEngines();
      this.audio.duckMusic(true);
    }
    this.ui.pause();
  }

  // ------------------------------------------------------------------ online
  startOnline(cfg, mySlot, isHost) {
    this.audio.init();
    const tag = cfg.mode === 'tag';
    const def = tag ? ARENA : trackById(cfg.course);
    const me = cfg.slots.find((s) => s.slot === mySlot);
    if (this.race) this.race.dispose();
    this.audio.stopEngines();
    this.audio.duckMusic(false);
    this.showAttract(false);
    this.hideCar();
    this.recentUnlocks = [];
    this.ui.clear();
    if (!tag) this.ui.choice.track = def.id;
    this.input.twoPlayer = false;
    this.race = new Race(this, def, { kind: 'online', car: me?.car, livery: me?.livery, online: { slots: cfg.slots, mySlot, isHost }, laps: tag ? 99 : undefined });
    if (tag) new LensTag(this.race);
    this.race.setAspect(this.renderer.width / this.renderer.height);
    applyAccess(this.race);
    this.ui.buildHud(this.race);
    this.paused = false;
    this.resultsShown = false;
    document.body.classList.add('racing');
  }
  endRace() {
    if (this.race) this.race.dispose();
    this.race = null;
    this.paused = false;
    this.audio.stopEngines();
    this.audio.duckMusic(false);
    this.audio.setMode(BOTH, true);
    document.body.classList.remove('racing');
    delete document.body.dataset.mode;
  }
  onlineLobby() {
    const was = !!this.race;
    this.endRace();
    if (was) this.audio.playTitle();
    this.ui.lobby();
  }
  netLeft(why) {
    const was = !!this.race;
    this.endRace();
    if (was) this.audio.playTitle();
    this.ui.onlineMenu(why);
  }
  resume() {
    this.paused = false;
    this.audio.duckMusic(false);
    this.ui.clear();
  }
  quit() {
    if (this.race?.tutorial) storage.set('rs.onboarded', true);
    this.gp = null;
    this.input.twoPlayer = false;
    if (this.net.active) this.net.close();
    if (this.race) this.race.dispose();
    this.race = null;
    this.paused = false;
    this.audio.stopEngines();
    this.audio.duckMusic(false);
    this.audio.setMode(BOTH, true);
    this.audio.playTitle();
    document.body.classList.remove('racing');
    delete document.body.dataset.mode;
    this.ui.title();
  }

  frame(now) {
    // (the first frame's timestamp can be older than the constructor's clock reading: a step back in time left a
    // race's slow-motion timer running with no length, and the NaN step after it broke the traffic for good)
    const raw = Math.max(0, (now - this.last) / 1000);
    const dt = Math.min(0.05, raw);
    this.last = now;
    this.input.update();
    // (auto quality reads the real frame time: the clamped step never went over its 20 fps line, so it never acted)
    this.renderer.trackFrame(raw, !!this.race && !this.paused);
    if (this.race) {
      if (!this.paused && this.input.menu('pause') && this.race.state !== 'finished') this.pause();
      else if (this.paused) this.ui.update();
      // (the pause menu above can have quit the race this frame: a keyboard or pad press runs inside this loop, and
      // an exception here would end the animation frame chain and freeze the title under the menu)
      if (this.race && (!this.paused || this.race.online)) {
        this.race.update(dt);
        this.net.tick(dt, this.race);
        this.ui.updateHud(this.race, dt);
        if (this.race.event) (this.race.event.def.tour ? tourHud : eventHud)(this.ui, this.race);
        if (this.race.tag) tagHud(this.ui, this.race);
        if (this.race.state === 'finished') {
          this.race.finishT = (this.race.finishT || 0) + dt;
          if (this.race.finishT > 2.5 && !this.resultsShown) {
            this.resultsShown = true;
            if (this.race.tutorial) this.ui.tutorialDone();
            else if (this.race.event) (this.race.event.def.tour ? tourResults : eventResults)(this.ui, this.race);
            else if (this.race.tag) tagResults(this.ui, this.race);
            else this.ui.results(this.race);
          }
          if (this.resultsShown) this.ui.update();
        }
      }
      // (a menu press above can have quit the race this frame)
      if (this.race) {
        this.race.beforeRender(this.renderer);
        this.renderer.render(this.race.scene, this.race.views(), 0.85);
      }
    } else {
      this.ui.update();
      if (this.showroom) {
        this.showroom.update(dt, this.renderer);
        this.renderer.setGrade('neon', 0, 0);
        this.renderer.render(this.showroom.scene, [{ camera: this.showroom.camera, x: 0, y: 0, w: 1, h: 1 }], 0.85);
      } else if (this.attract) this.updateAttract(dt);
    }
    this.input.endFrame();
    requestAnimationFrame((t) => this.frame(t));
  }

  // Test hook: run the race faster than real time (headless playtests), then draw one frame.
  simulate(sec, dt = 1 / 60) {
    if (!this.race) return;
    for (let t = 0; t < sec; t += dt) {
      this.race.update(dt);
      this.ui.updateHud(this.race, dt);
    }
    this.race.beforeRender(this.renderer);
    this.renderer.render(this.race.scene, this.race.views(), 0.85);
  }

  // ------------------------------------------------------------------ touch: steer on the left, pedals and lenses on the right
  setupTouch() {
    const isTouch = matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 1;
    if (!isTouch) return;
    const T = document.getElementById('touch');
    T.hidden = false;
    // (the HUD lays itself out round the touch buttons, and the charge and form slots in it become buttons)
    document.body.classList.add('touch');
    // the first prompts on a phone name the touch buttons, not W A S D (a key press switches them back)
    this.input.lastDevice = 'touch';
    T.innerHTML = `
      <div class="t-steer"><button data-k="left">◀</button><button data-k="right">▶</button></div>
      <div class="t-right">
        <div class="t-lens"><button data-k="red" class="red">RED</button><button data-k="both" class="both">BOTH</button><button data-k="blue" class="blue">BLUE</button></div>
        <div class="t-pedals"><button data-k="drift">DRIFT</button><button data-k="brake">BRAKE</button><button data-k="gas" class="gas">GAS</button></div>
      </div>`;
    const t = this.input.touch;
    const held = new Map();
    const apply = () => {
      const ks = new Set(held.values());
      t.active = true;
      t.steer = (ks.has('right') ? 1 : 0) - (ks.has('left') ? 1 : 0);
      t.throttle = ks.has('gas') ? 1 : 0;
      t.brake = ks.has('brake') ? 1 : 0;
      t.drift = ks.has('drift');
    };
    T.addEventListener('pointerdown', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      e.preventDefault();
      this.audio.init();
      this.input.lastDevice = 'touch';
      const k = b.dataset.k;
      if (k === 'red') this.input.touchEdge('item');
      else if (k === 'blue') this.input.touchEdge('special');
      else if (k === 'both') this.input.touchEdge('jump');
      else held.set(e.pointerId, k);
      b.classList.add('down');
      apply();
    });
    const up = (e) => {
      held.delete(e.pointerId);
      T.querySelectorAll('.down').forEach((b) => b.classList.remove('down'));
      apply();
    };
    T.addEventListener('pointerup', up);
    T.addEventListener('pointercancel', up);
    // the menus are tap-driven already
    void storage;
  }
}

window.app = new App();
