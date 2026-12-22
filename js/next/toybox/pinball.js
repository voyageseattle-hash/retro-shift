// FLIPPER ALLEY in NEXT GEN (what each entry does: next/courses.js; the bedroom and the toy materials: kit.js, room.js).
// A real pinball machine you race on: the table is in pinball-table.js, what moves on it in pinball-parts.js. Here, the
// lanes: maple under clear lacquer, screen-printed, with lamp inserts let into them.

import { TOYBOX } from './room.js';
import { pinballTable } from './pinball-table.js';

const PARS = `
  // which lens a point is seen through, each side of the shift's ring its own: rgb the colour, w how far
  vec4 lensAt(){ return mix(uLensA, uLensB, 1.0 - smoothstep(uWaveR - 3.0, uWaveR, distance(vWP, uWaveC))); }
  // print in two inks: through a lens, two strengths of that lens's colour
  vec3 ink(vec3 both, float k){ vec4 L = lensAt(); return mix(both, mix(L.rgb, vec3(1.0), 0.10) * k, L.w); }`;

const ALL = `
    // boards along the lane, narrow, well matched
    float bw = (x + hw) / 1.15, bid = floor(bw), bay = floor(s / 23.0 + h11(bid) * 5.0);
    float tone = h11(bid * 3.7 + bay * 1.9);
    float g1 = texture2D(uNoise, vec2(s * 0.010, x * 0.33) + tone * 3.0).r, g2 = texture2D(uNoise, vec2(s * 0.05, x * 1.4) + tone).r;
    float ring = 0.5 + 0.5 * sin(g1 * 40.0);
    vec3 maple = mix(vec3(0.155, 0.066, 0.024), vec3(0.36, 0.185, 0.075), 0.35 * tone + 0.35 * ring + 0.4 * g2);
    maple *= 1.0 - 0.45 * stripe(fract(bw) - 0.5 + 0.5 * sign(0.5 - fract(bw)), 0.012);
    vec3 c = maple;
    // the print: a black keyline and a colour band down each side, rays of the band's ink running in from it
    vec3 sideInk = ink(side > 0.5 ? vec3(0.012, 0.10, 0.52) : vec3(0.52, 0.018, 0.028), 0.42);
    float inn = hw - 1.45 - ax; // metres in from the band
    float saw = abs(fract(s / 12.0) - 0.5) * 2.0;
    float flame = smoothstep(-0.05, 0.05, 1.05 + 1.9 * saw - inn);
    float key = smoothstep(-0.05, 0.05, 1.32 + 1.9 * saw - inn);
    c = mix(c, vec3(0.012), key);
    c = mix(c, sideInk * (0.75 + 0.5 * saw), flame);
    // a gold pinstripe inside the band, and a second, darker tongue in its middle
    float tongue = 0.35 + 1.2 * saw - inn;
    c = mix(c, sideInk * 0.28, smoothstep(-0.05, 0.05, tongue));
    c = mix(c, vec3(0.62, 0.36, 0.09), stripe(tongue, 0.05));
    float half1 = length(fract(mat2(0.7071, -0.7071, 0.7071, 0.7071) * vec2(s, x) / 0.42) - 0.5);
    c = mix(c, vec3(0.012), flame * (1.0 - smoothstep(0.06, 0.30, half1 + 0.22 * saw)) * 0.45 * (1.0 - smoothstep(0.1, 0.5, fwidth(s))));
    // lamp inserts down the middle: arrowheads of moulded plastic, lit in a run
    float q = fract(s / 14.0) * 14.0 - 7.0, n = floor(s / 14.0);
    float tri = max(ax * 0.90 + q * 0.42, -q) - 0.85; // (points up the lane)
    float fw = fwidth(x) + fwidth(s);
    float ins = smoothstep(fw, -fw, tri), rimm = smoothstep(fw, -fw, tri - 0.20) - ins;
    c = mix(c, vec3(0.012), rimm);
    float run = pow(0.5 + 0.5 * sin(6.2832 * (n / 6.0 - uTime * 0.9)), 4.0);
    float facet = 0.6 + 0.4 * abs(sin(atan(x, q + 0.2) * 9.0));
    vec3 lampc = vec3(1.0, 0.46, 0.09);
    c = mix(c, lampc * 0.35, ins);
    nEmis = lampc * ins * facet * (0.22 + 1.75 * run);
    nEmis += lampc * exp(-max(tri, 0.0) * 1.3) * (1.0 - ins) * run * 0.10;
    // the ball's swirls in the clear coat
    float swirl = smoothstep(0.52, 0.7, texture2D(uNoise, vWP.xz * 0.035).r);
    diffuseColor.rgb = c;
    nRough = 0.23 + 0.12 * swirl + 0.05 * g2; nMetal = 0.0;
    wetness = 0.62 - 0.25 * swirl;
    nBump = (viewMatrix * vec4((n2.b - 0.5) * 0.05, 0.0, (n2.a - 0.5) * 0.05, 0.0)).xyz;
    // steel edge strip, and the tube of light let into it
    float strip = smoothstep(hw - 1.34, hw - 1.30, ax);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.64, 0.70), strip);
    nMetal = strip; nRough = mix(nRough, 0.20 + 0.12 * n3.g, strip); wetness *= 1.0 - 0.6 * strip;
    vec3 lc = side > 0.5 ? vec3(0.02, 0.30, 1.0) : vec3(1.0, 0.045, 0.05);
    float led = stripe(ax - (hw - 1.44), 0.055);
    nEmis += lc * led * 2.2 + lc * exp(-max(hw - 1.44 - ax, 0.0) * 1.2) * 0.045 * (1.0 - strip);`;

// a coloured acrylic lane: lit from under, screened with stars
const ACRYLIC = (c, hot) => `
    float n = texture2D(uNoise, vec2(x * 0.09, s * 0.04)).r;
    vec2 q = vec2(fract(s / 9.0) * 9.0 - 4.5, x);
    float r = length(q) * (1.0 + 0.34 * cos(atan(q.y, q.x) * 5.0));
    float f = fwidth(x) + fwidth(s), star = smoothstep(f, -f, r - 2.0), line = smoothstep(f, -f, abs(r - 2.35) - 0.10);
    diffuseColor.rgb = vec3(${c}) * (0.35 + 0.3 * n);
    nEmis = vec3(${c}) * (0.10 + 0.22 * n) + vec3(${hot}) * (star * 0.40 + line * 0.9);
    nRough = 0.07; nMetal = 0.1; wetness = 0.6;
    float led = stripe(ax - (hw - 0.4), 0.14);
    nEmis += vec3(${hot}) * led * 2.0;`;

export default {
  ...TOYBOX('desk'),
  decor: pinballTable,
  roadPars: PARS,
  road: { all: ALL, red: ACRYLIC('0.85, 0.02, 0.03', '1.0, 0.16, 0.05'), blue: ACRYLIC('0.01, 0.12, 0.80', '0.06, 0.45, 1.0'), both: ACRYLIC('0.30, 0.03, 0.62', '0.62, 0.14, 1.0') },
};
