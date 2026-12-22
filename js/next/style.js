// The visual style: CLASSIC (the neon wireframe look) or NEXT GEN (js/next: solid geometry, lit materials, real skies).
// It is only a coat: the road, the walls, the timing and what each lens hides are the same data in both, so records,
// ghosts and rivals don't care which one you're looking at.

import { storage } from '../core/util.js';

// Courses that have been dressed for NEXT GEN. The rest race in CLASSIC whatever the setting says.
export const NEXT_COURSES = ['core', 'city', 'mobius', 'mirror', 'dream', 'relativity', 'dyson', 'tesseract', 'pinball', 'domino', 'popup', 'tiles', 'marblerun', 'twistcube'];

const forced = new URLSearchParams(location.search).get('style'); // ?style=next or ?style=classic, for side-by-sides

export const STYLE = {
  want: forced || storage.get('rs.style', 'classic'),
  on: false, // what's being built and drawn right now
};

// Called before a course is built. Split-screen stays in CLASSIC for now (one lens at a time in the shared materials).
export function pickStyle(def, { split = false } = {}) {
  STYLE.on = STYLE.want === 'next' && !split && NEXT_COURSES.includes(def.id);
  return STYLE.on;
}

export function setStyle(s) {
  STYLE.want = s;
  storage.set('rs.style', s);
}

export const nextgen = () => STYLE.on;
