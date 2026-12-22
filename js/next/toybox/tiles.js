// SLIDE FIFTEEN in NEXT GEN (what each entry does: next/courses.js; the bedroom and the toy materials: kit.js, room.js).
// The puzzle is a boxed heirloom: a varnished frame you drive round, enamel tiles with gilt numbers in a felt-lined tray, a
// lit well where the sixteenth would be. The board is tiles-board.js, what it was left among on the bed is tiles-bed.js.

import { TOYBOX } from './room.js';
import { buildBoard } from './tiles-board.js';

export default {
  ...TOYBOX('bed'),
  // (world/slidefifteen.js's rig hands itself over here in place of drawing its lines)
  board: buildBoard,
  road: {
    // the frame's top: long walnut boards under varnish, ivory and brass let into them
    all: `
      float in1 = 1.0 - smoothstep(hw - 1.75, hw - 1.62, ax);
      float bw = (hw - 1.7) / 3.0, bq = (x + hw) / bw, bid = floor(bq), be = abs(fract(bq) - 0.5) * bw;
      float bl = s / 31.5 + h11(bid) , tone = h11(bid * 3.7 + floor(bl) * 1.9);
      float gr = texture2D(uNoise, vec2(s * 0.011, x * 0.13) + tone * 3.0).r, gr2 = texture2D(uNoise, vec2(s * 0.06, x * 0.9) + tone).r;
      vec3 wood = mix(vec3(0.050, 0.017, 0.007), vec3(0.23, 0.092, 0.030), 0.30 * tone + 0.44 * (0.5 + 0.5 * sin(gr * 44.0 + x * 0.5)) + 0.30 * gr2);
      float seam = max(stripe(bw * 0.5 - be, 0.025), stripe((abs(fract(bl) - 0.5) - 0.5) * 31.5, 0.04));
      wood *= 1.0 - 0.75 * seam;
      float dash = stripe(ax - hw * 0.5, 0.11) * every(s / 9.0, 0.45);
      float line = stripe(ax - (hw - 1.78), 0.06);
      vec3 top = mix(mix(wood, vec3(0.60, 0.53, 0.40), dash), vec3(0.80, 0.46, 0.14), line);
      diffuseColor.rgb = mix(diffuseColor.rgb, top, in1);
      wetness = mix(wetness, 0.42 - 0.25 * smoothstep(0.5, 0.68, n2.r), in1);
      nRough = mix(nRough, 0.16 + 0.20 * gr2 + 0.3 * seam, in1);
      nMetal = line * in1;
      nBump *= 1.0 - in1;`,
    // a tile's red road: cherry enamel in two tones between brass wires, a run of ivory dashes down it
    red: `
      float fl = texture2D(uNoise, vec2(s, x) * 0.09).r, ch = texture2D(uNoise, vec2(s, x) * 0.35).r;
      float inn = 1.0 - smoothstep(hw - 1.06, hw - 1.02, ax);
      // arrowheads laid along it, tone on tone, a hair of wire round each; a chequered lip outside the rails' wires
      float cv = (s - ax * 0.55) / 12.0, cw = fwidth(cv) + 1e-4, cf = abs(fract(cv) - 0.5);
      float tone = smoothstep(0.25 - cw, 0.25 + cw, cf), cell = 1.0 - smoothstep(0.012, 0.012 + cw * 1.3, abs(cf - 0.25));
      float ck = step(0.5, fract(s / 3.0)), dash = stripe(ax, 0.17) * every(s / 12.0, 0.55);
      float wire = max(stripe(ax - (hw - 1.04), 0.09), cell * 0.22 * inn);
      vec3 en = mix(vec3(0.20, 0.004, 0.008), vec3(0.52, 0.016, 0.014), tone) * (0.72 + 0.55 * fl);
      en = mix(en, vec3(0.80, 0.50, 0.36), (1.0 - inn) * ck * 0.8);
      en *= 1.0 - 0.2 * smoothstep(0.62, 0.8, ch);
      diffuseColor.rgb = mix(mix(en, vec3(0.95, 0.55, 0.18), wire), vec3(0.80, 0.50, 0.36), dash);
      nMetal = wire * 0.45; nRough = 0.07 + 0.12 * fl + 0.12 * wire; wetness = 0.62; nBump *= 0.15;
      nEmis = vec3(1.0, 0.09, 0.03) * stripe(ax - (hw - 0.35), 0.15) * 2.0 + vec3(1.0, 0.34, 0.14) * dash * (0.55 + 0.45 * sin(s * 0.12 - uTime * 4.0)) + en * 0.12;`,
    // and its blue one: cobalt, with chrome
    blue: `
      float fl = texture2D(uNoise, vec2(s, x) * 0.09).r, ch = texture2D(uNoise, vec2(s, x) * 0.35).r;
      float inn = 1.0 - smoothstep(hw - 1.06, hw - 1.02, ax);
      // arrowheads laid along it, tone on tone, a hair of wire round each; a chequered lip outside the rails' wires
      float cv = (s - ax * 0.55) / 12.0, cw = fwidth(cv) + 1e-4, cf = abs(fract(cv) - 0.5);
      float tone = smoothstep(0.25 - cw, 0.25 + cw, cf), cell = 1.0 - smoothstep(0.012, 0.012 + cw * 1.3, abs(cf - 0.25));
      float ck = step(0.5, fract(s / 3.0)), dash = stripe(ax, 0.17) * every(s / 12.0, 0.55);
      float wire = max(stripe(ax - (hw - 1.04), 0.09), cell * 0.22 * inn);
      vec3 en = mix(vec3(0.005, 0.022, 0.17), vec3(0.012, 0.095, 0.50), tone) * (0.72 + 0.55 * fl);
      en = mix(en, vec3(0.46, 0.62, 0.82), (1.0 - inn) * ck * 0.8);
      en *= 1.0 - 0.2 * smoothstep(0.62, 0.8, ch);
      diffuseColor.rgb = mix(mix(en, vec3(0.62, 0.78, 0.95), wire), vec3(0.46, 0.62, 0.82), dash);
      nMetal = wire * 0.45; nRough = 0.07 + 0.12 * fl + 0.12 * wire; wetness = 0.62; nBump *= 0.15;
      nEmis = vec3(0.05, 0.40, 1.0) * stripe(ax - (hw - 0.35), 0.15) * 2.0 + vec3(0.25, 0.65, 1.0) * dash * (0.55 + 0.45 * sin(s * 0.12 - uTime * 4.0)) + en * 0.10;`,
  },
};
