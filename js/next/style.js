// The visual style: CLASSIC (the neon wireframe look) or NEXT GEN (js/next: solid geometry, lit materials, real skies).
// It is only a coat: the road, the walls, the timing and what each lens hides are the same data in both, so records,
// ghosts and rivals don't care which one you're looking at.

import { storage } from '../core/util.js';
import { DRESS } from './courses.js';

const forced = new URLSearchParams(location.search).get('style'); // ?style=next or ?style=classic, for side-by-sides

// Which courses race in NEXT GEN: the ones dressed for it (js/next/courses.js). The rest race in CLASSIC whatever the setting
// says, and so do the ones still being built, unless the address asks for them with ?style=next.
const BUILDING = ['mobius', 'mirror', 'dream', 'relativity', 'dyson', 'tesseract', 'pinball', 'domino', 'popup', 'tiles', 'marblerun', 'twistcube'];
export const dressed = (id) => id in DRESS && (forced === 'next' || !BUILDING.includes(id));

export const STYLE = {
  want: forced || storage.get('rs.style', 'classic'),
  on: false, // what's being built and drawn right now
};

// Called before a course is built. Split-screen stays in CLASSIC for now (one lens at a time in the shared materials).
export function pickStyle(def, { split = false } = {}) {
  STYLE.on = STYLE.want === 'next' && !split && dressed(def.id);
  return STYLE.on;
}

export function setStyle(s) {
  STYLE.want = s;
  storage.set('rs.style', s);
}

export const nextgen = () => STYLE.on;
