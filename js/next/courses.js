// What each course adds to the NEXT GEN kit, by course id: its own sky, road and scenery. Everything is optional, and a
// course with no entry gets the kit as it comes. world/track.js reads it once and hangs it on the world (world.dress), so
// the kit's own files never import a course.
//   skyline   false for no far towers, or (world) => draws its own
//   lamps     false for no lamp standards; columns: false for no columns down to the ground
//   road      { all, red, blue, both }: GLSL run after the kit's own road surface for that world (road.js BODY: s metres
//             along, x across, hw half width, ax, side, n1..n3 noise; sets diffuseColor, nRough, nMetal, nEmis, nBump, wetness)
//   roadPars  GLSL declared before it
//   build     (world) => solid pieces of its own, drawn into world.layers.g(mask, x, z) before the batches are made
//   env       (env, world) => changes the sky, the ground or the lights once they're up (next/env.js)
//   envUpdate (env, dt, t, camera) => every frame, after the kit's
import mobius from './paradox/mobius.js';
import mirror from './paradox/mirror.js';
import dream from './paradox/dream.js';
import relativity from './paradox/relativity.js';
import dyson from './paradox/dyson.js';
import tesseract from './paradox/tesseract.js';
import pinball from './toybox/pinball.js';
import domino from './toybox/domino.js';
import popup from './toybox/popup.js';
import tiles from './toybox/tiles.js';
import marblerun from './toybox/marblerun.js';
import twistcube from './toybox/twistcube.js';

export const DRESS = { mobius, mirror, dream, relativity, dyson, tesseract, pinball, domino, popup, tiles, marblerun, twistcube };
