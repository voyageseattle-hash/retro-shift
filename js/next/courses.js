// What each course adds to the NEXT GEN kit, by course id: its own sky, road and scenery. A course listed here races in NEXT
// GEN, one that isn't races in CLASSIC whatever the setting says (style.js). Every entry is optional, and {} gets the kit as
// it comes. world/track.js reads it once and hangs it on the world (world.dress), so the kit's own files never import a course.
//   decor     (world, L) => the scenery, in place of the course's CLASSIC one (world/decor.js). The same obstacles in the same
//             order as CLASSIC, and whatever CLASSIC's scenery sets on `world` for the race to read, or the racing changes.
//             No Math.random and no world.rng: hash() in parts.js, or a mulberry32 of its own
//   build     (world) => more solid pieces, drawn into world.layers.g(mask, x, z) before the batches are made
//             (L.roof(mask, x, z) for what covers a road: it's left off the mini map)
//   skyline   false for no far towers, or (world, { sunDir, moonDir }) => draws its own; dense: true for towers close in
//   lamps     false for no lamp standards, or (world, i) => is there one at sample i of the main road
//   columns   false for nothing under the road, 'keel' for a floating one
//   floor     'sea' (as it comes), 'city', 'clouds', a fragment shader of its own (env.js FLOORS), or false for none
//   air       false for none of the kit's light in the air (glow.js), which is placed where the flat course has it: a course
//             that bends, folds or turns its scenery brings its own
//   pipe      (world, L, path, warp) => draws a FULL PIPE its own way; gantry: the same for a sign's gantry (props.js nextGantry)
//   edge      (path, i, side) => the colour of the light along the main road's barriers
//   bloom     how much of the kit's glow round bright things it keeps (1 as it comes)
//   haze      how thick the air is (0.0010 as it comes)
//   space     1 for a course over the weather: thin air, stars, a ringed giant ahead (env.js)
//   sky       GLSL run at the end of the dome's main(), and in the reflections: `d` the direction, `c` the colour to change,
//             `k` 0 on the sun's side and 1 on the moon's
//   road      { all, red, blue, both }: GLSL run after the kit's own road surface for that world (road.js BODY: s metres
//             along, x across, hw half width, ax, side, n1..n3 noise; sets diffuseColor, nRough, nMetal, nEmis, nBump, wetness)
//   roadPars  GLSL declared before it (roadUniforms: its uniforms; roadSpec: how much of the lights' glare the road keeps)
//   env       (env, world) => changes the sky, the ground or the lights once they're up (next/env.js)
//   envUpdate (env, dt, t, camera) => every frame, after the kit's
//   update    (world, t, dt, mode) => every frame, for scenery that moves
//   flyover   [across, up]: where the title's camera flies over the road, metres
import layered from './signal/layered.js';
import tunnels from './signal/tunnels.js';
import orbital from './signal/orbital.js';
import mobius from './paradox/mobius.js';
import mirror from './paradox/mirror.js';
import dream from './paradox/dream.js';
import relativity from './paradox/relativity.js';
import dyson from './paradox/dyson.js';
import tesseract from './paradox/tesseract.js';

export const DRESS = {
  // SIGNAL CUP
  core: {}, layered, tunnels, orbital, city: { floor: 'city', haze: 0.0017, dense: true },
  // PARADOX CUP and HYPERCUBE
  mobius, mirror, dream, relativity, dyson, tesseract,
};
