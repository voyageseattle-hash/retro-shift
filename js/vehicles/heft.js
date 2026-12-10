// Weight, pace, crash and camera tuning (Dec 6 2026 playtest: "slow it down a little, make the car feel heavier, so
// speed you earn reads as earned"; the tester couldn't see through the camera on sharp turns and after wall hits, it
// hung too far back at speed, and crashes spun the car round so wildly you couldn't tell what you'd hit or which way
// you faced). Every number that pass touched lives here, so it can be turned back up or down in one place.
// The old value is in each comment.

export const HEFT = {
  // ---------------------------------------------------------------- pace
  // every craft's top speed, rivals included (1)
  pace: 0.94,
  // the BOTH car's share of it (0.95). RED (1.1) and BLUE (1.0) keep theirs, so the Blade and a boost now pull
  // further clear of the car you cruise in.
  bothTop: 0.9,
  // how hard the throttle pulls (1). Lower = a longer, heavier run up to top speed.
  accel: 0.9,
  // ---------------------------------------------------------------- weight (per lens: BOTH car, RED Blade, BLUE Skimmer)
  // how fast the nose answers the wheel, a rate per second (11 for all three). Lower = more inertia.
  yawResponse: { 1: 7, 2: 10, 4: 8.5 },
  // how much steering fades at top speed (0.4)
  highSpeedSteerLoss: { 1: 0.5, 2: 0.4, 4: 0.45 },
  // drag with your foot off the gas (0.35). Lower = it carries its momentum.
  coastDrag: { 1: 0.2, 2: 0.3, 4: 0.25 },
  // how far the body squats under throttle and dives under braking, radians per m/s² (none before)
  pitchPerAccel: 0.006,
  pitchMax: 0.09,
  // body roll in a turn (0.006, capped at 0.14)
  rollK: 0.008,
  rollMax: 0.17,
  // ---------------------------------------------------------------- crashes
  // A hard hit no longer spins you at a fixed rate in a random direction for up to a second with no grip. It turns
  // you a set amount (about one turn, give or take what it takes to finish pointing down the road), fast at first
  // and settling, so you always come out facing the way the race goes.
  spinTime: 0.62, // seconds a hard wall hit spins (0.9; other hits scale with it)
  spinTurns: 1, // whole turns before the settle (about 1.3 before, ending anywhere)
  spinGrip: 0.35, // grip while spinning (0.12): you still slide, just not across the whole road
  spinCarry: 0.85, // speed kept through the spin (all of it before; callers still take their own cut)
  // the car stops blinking while it spins, so you can see which way it points; it blinks only in the grace after
  // ---------------------------------------------------------------- camera
  cam: {
    // the speed view: FOV at rest, what top speed in BOTH adds, and what each 10% past that adds (61, +22, +1/10%)
    fovBase: 61,
    fovSpeed: 15,
    fovOver: 3.2,
    fovBoost: 12, // a boost (13)
    // dolly in as the view widens, so the car stays the same size on screen however fast you go (none before: at
    // full boost the car shrank to half size, which read as the camera hanging far behind)
    dolly: 0.6,
    // how fast the view swings round to your heading, at rest and at top speed (7 at any speed). Faster at speed
    // keeps it from swinging wide of a sharp bend into the buildings on the outside.
    turn: 6,
    turnFast: 10.5,
    // boost pull-back in metres (1.3)
    boostPull: 0.7,
    // wall-hit shake (0.9 for a wall, 0.5 for a block)
    wallShake: 0.55,
    blockShake: 0.35,
    // (the camera's boom, which keeps it out of buildings, is tuned in camera.js CAM_BOOM)
  },
};
