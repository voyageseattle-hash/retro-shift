// SLIDE FIFTEEN in NEXT GEN (what each entry does: next/courses.js; the bedroom and the toy materials: kit.js, room.js).
// The puzzle is a boxed heirloom: a varnished frame you drive round, enamel tiles with gilt numbers in a felt-lined tray, a
// lit well where the sixteenth would be. The board is tiles-board.js, what it was left among on the bed is tiles-bed.js.

import { TOYBOX } from './room.js';
import { buildBoard } from './tiles-board.js';

export default {
  ...TOYBOX('bed'),
  // (world/slidefifteen.js's rig hands itself over here in place of drawing its lines)
  board: buildBoard,
  roadPars: `
  float gilt(float m){ float w = clamp(fwidth(m) * 0.75, 0.03, 0.5); return smoothstep(0.5 - w, 0.5 + w, m); }`,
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
    // a tile's red road: cherry enamel between brass wires, an ivory line down it
    red: `
      float fl = texture2D(uNoise, vec2(s, x) * 0.09).r;
      float mid = stripe(ax, 0.16) * every(s / 8.0, 0.55), wire = stripe(ax - (hw - 1.0), 0.09), side2 = stripe(ax - hw * 0.5, 0.05);
      diffuseColor.rgb = mix(vec3(0.42, 0.012, 0.014), vec3(0.60, 0.030, 0.020), fl);
      diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(hw - 1.0, hw - 0.7, ax);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.80, 0.42, 0.12), max(wire, side2));
      nMetal = max(wire, side2); nRough = 0.10 + 0.10 * fl; wetness = 0.45;
      nEmis = vec3(1.0, 0.09, 0.03) * stripe(ax - (hw - 0.4), 0.15) * 2.1 + vec3(1.0, 0.30, 0.12) * mid * (0.7 + 0.5 * sin(s * 0.12 - uTime * 4.0)) + vec3(0.5, 0.015, 0.008) * 0.10;`,
    // and its blue one: cobalt enamel, chrome wires
    blue: `
      float fl = texture2D(uNoise, vec2(s, x) * 0.09).r;
      float mid = stripe(ax, 0.16) * every(s / 8.0, 0.55), wire = stripe(ax - (hw - 1.0), 0.09), side2 = stripe(ax - hw * 0.5, 0.05);
      diffuseColor.rgb = mix(vec3(0.010, 0.060, 0.42), vec3(0.018, 0.13, 0.62), fl);
      diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(hw - 1.0, hw - 0.7, ax);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.68, 0.76), max(wire, side2));
      nMetal = max(wire, side2); nRough = 0.10 + 0.10 * fl; wetness = 0.45;
      nEmis = vec3(0.05, 0.40, 1.0) * stripe(ax - (hw - 0.4), 0.15) * 2.1 + vec3(0.25, 0.65, 1.0) * mid * (0.7 + 0.5 * sin(s * 0.12 - uTime * 4.0)) + vec3(0.006, 0.05, 0.4) * 0.10;`,
  },
};
