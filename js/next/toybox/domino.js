// TOPPLE RUN in NEXT GEN (what each entry does: next/courses.js; the bedroom and the toy materials: kit.js, room.js). A
// braided rug at dusk, a road laid in ebony dominoes, and one chain of heavy cast ones going over right round it. What stands
// still is domino-set.js; what moves is domino-live.js.

import { TOYBOX } from './room.js';
import { dominoSet } from './domino-set.js';

const roadPars = `
  // is pip c (-1..1 across and along) of a domino's half drilled when it shows n?
  float drilled(float n, vec2 c){
    if (c.x == 0.0 && c.y == 0.0) return mod(n, 2.0);
    if (c.x != 0.0 && c.y != 0.0) return c.x * c.y > 0.0 ? step(1.5, n) : step(3.5, n);
    return c.x == 0.0 ? 0.0 : step(5.5, n);
  }`;
// The road is dominoes laid end to end, 63 m each: ebony, a routed gold line round every one, a bar across the middle, ivory
// pips counting down from the double six. Kerbs and edge lights are the kit's.
const EBONY = (tone) => `
  float inner = 1.0 - smoothstep(hw - 1.50, hw - 1.44, ax);
  float tile = s / 63.0, id = floor(tile), f = fract(tile), along = (f - 0.5) * 63.0;
  float aw = fwidth(x) + 0.006, sw = fwidth(s) + 0.006;
  float gr = texture2D(uNoise, vec2(s * 0.010, x * 0.17) + id * 0.37).r, g2 = texture2D(uNoise, vec2(s * 0.06, x * 0.9) + id * 0.11).r;
  float ring = 0.5 + 0.5 * sin(gr * 40.0 + x * 0.8);
  vec3 col = ${tone} * (0.45 + 0.75 * ring + 0.5 * g2);
  float scuff = smoothstep(0.50, 0.66, n1.r) * (0.5 + 0.5 * exp(-pow((ax - hw * 0.26) / 1.1, 2.0)));
  float rough = 0.10 + 0.10 * g2 + 0.26 * scuff, metal = 0.0;
  vec3 glow = vec3(0.0), bump = vec3(0.0);
  // the gap between one domino and the next, its edges rolled over
  float e = 31.5 - abs(along);
  float gap = 1.0 - smoothstep(0.10, 0.10 + sw, e);
  bump += (viewMatrix * vec4(normalize(dFdx(vWP) * dFdx(s) + dFdy(vWP) * dFdy(s) + 1e-6), 0.0)).xyz * sign(along) * smoothstep(0.8, 0.1, e) * 0.5;
  // gold: a line round it, and the bar
  float edge = min(e - 1.5, hw - 2.15 - ax);
  float line = 1.0 - smoothstep(0.05, 0.05 + max(aw, sw * 0.5), abs(edge));
  float bar = (1.0 - smoothstep(0.22, 0.22 + sw, abs(along))) * step(ax, hw - 3.0);
  float pin = 1.0 - smoothstep(1.0, 1.0 + aw + sw * 0.5, length(vec2(x, along)));
  float gold = max(max(line, bar), pin);
  // pips
  float hf = along > 0.0 ? 1.0 : -1.0;
  float n = hf > 0.0 ? 6.0 - mod(floor(id / 6.0), 6.0) : 6.0 - mod(id, 6.0);
  vec2 q = vec2(x, along - hf * 14.5), cell = vec2(hw * 0.5, 7.2), c = clamp(floor(q / cell + 0.5), -1.0, 1.0);
  vec2 d = q - c * cell;
  float r = length(d), aa = aw + sw * 0.5;
  float on = drilled(n, c);
  float pip = on * (1.0 - smoothstep(1.35, 1.35 + aa, r)), lip = on * smoothstep(1.75, 1.45, r) * (1.0 - pip);
  col = mix(col, vec3(0.66, 0.60, 0.50) * (0.75 + 0.35 * g2), pip);
  col *= 1.0 - 0.7 * lip;
  // (a drilled dish: a dark lip, its far wall catching the light, a gold ring let in round it)
  float dish = pip * smoothstep(0.5, 1.35, r);
  vec3 ex = (viewMatrix * vec4(normalize(dFdx(vWP) * dFdx(x) + dFdy(vWP) * dFdy(x) + 1e-6), 0.0)).xyz, es = (viewMatrix * vec4(normalize(dFdx(vWP) * dFdx(s) + dFdy(vWP) * dFdy(s) + 1e-6), 0.0)).xyz;
  bump -= (ex * d.x + es * d.y) / max(r, 0.2) * dish * 0.7;
  col *= 1.0 - 0.45 * pip * smoothstep(0.9, 1.35, r);
  float inlay = on * (1.0 - smoothstep(0.07, 0.07 + aa, abs(r - 1.78)));
  gold = max(gold, inlay);
  glow += vec3(1.0, 0.88, 0.66) * pip * 0.09;
  rough = mix(rough, 0.24, pip);
  col = mix(col, vec3(0.72, 0.44, 0.15), gold); metal = gold; glow += vec3(1.0, 0.52, 0.16) * gold * 0.13; rough = mix(rough, 0.26 + 0.2 * scuff, gold);
  col *= 1.0 - 0.9 * gap;
  diffuseColor.rgb = mix(diffuseColor.rgb, col, inner);
  nRough = mix(nRough, rough, inner); nMetal = mix(nMetal, metal, inner); nBump = mix(nBump, bump, inner);
  // (the lights beside the kerb stay; the big arrows the kit runs down the middle don't)
  nEmis = mix(nEmis, nEmis * smoothstep(1.5, 1.9, ax) + glow, inner);
  wetness = mix(wetness, 0.42 * (1.0 - scuff) * (1.0 - gold), inner);`;

const base = TOYBOX('rug');
export default {
  ...base,
  decor: dominoSet,
  roadPars,
  road: { all: EBONY('vec3(0.034, 0.020, 0.016)'), blue: EBONY('vec3(0.006, 0.030, 0.10)') },
};
