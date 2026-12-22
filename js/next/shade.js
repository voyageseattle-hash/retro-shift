// NEXT GEN shading: one lit "uber" material per world, plus the pieces every shader here shares (the sky, the haze, the
// shift dissolve). The two worlds are two real places: RED is a foundry coast at sundown (lacquer, bronze, embers), BLUE
// a glass city under a big moon (cobalt, chrome, ice). BOTH is the dusk where they overlap.

import * as THREE from '../../vendor/three.js';
import { WAVE } from '../world/fx.js';
import { FOLD, foldNext } from '../world/fold.js';

// ------------------------------------------------------------------ a tiling noise texture
// r: soft fbm, g: fine grain, b/a: the slope of r (for bumps). 256 px, made once.
let NOISE = null;
export function noiseTexture() {
  if (NOISE) return NOISE;
  const N = 256;
  const hash = (x, y, s) => {
    let h = (x * 374761393 + y * 668265263 + s * 1442695040) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  };
  const value = (x, y, p, s) => {
    const X = Math.floor(x), Y = Math.floor(y);
    let fx = x - X, fy = y - Y;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    const a = hash(X % p, Y % p, s), b = hash((X + 1) % p, Y % p, s), c = hash(X % p, (Y + 1) % p, s), d = hash((X + 1) % p, (Y + 1) % p, s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  const H = new Float32Array(N * N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let v = 0, a = 0.5;
    for (let o = 0, p = 4; o < 5; o++, p *= 2, a *= 0.5) v += a * value((x / N) * p, (y / N) * p, p, o);
    H[y * N + x] = v / 0.97;
  }
  const px = new Uint8Array(N * N * 4);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const k = y * N + x;
    const dx = H[y * N + ((x + 1) % N)] - H[y * N + ((x + N - 1) % N)];
    const dy = H[((y + 1) % N) * N + x] - H[((y + N - 1) % N) * N + x];
    px[k * 4] = H[k] * 255;
    px[k * 4 + 1] = hash(x, y, 9) * 255;
    px[k * 4 + 2] = Math.max(0, Math.min(255, 128 + dx * 900));
    px[k * 4 + 3] = Math.max(0, Math.min(255, 128 + dy * 900));
  }
  NOISE = new THREE.DataTexture(px, N, N);
  NOISE.wrapS = NOISE.wrapT = THREE.RepeatWrapping;
  NOISE.magFilter = THREE.LinearFilter;
  NOISE.minFilter = THREE.LinearMipmapLinearFilter;
  NOISE.generateMipmaps = true;
  NOISE.anisotropy = 8;
  NOISE.needsUpdate = true;
  NOISE.userData.shared = true; // (disposeTree keeps it: the next race uses the same one)
  return NOISE;
}

// ------------------------------------------------------------------ shared uniforms
// uSunW / uMoonW: how much of each world the sky shows (both 1 with both worlds open). The lens tint is what neutral
// lights (road edges, lamps) turn to: xyz the colour, w how far.
export const NEXT = {
  uNoise: { value: null },
  uTime: { value: 0 },
  uSunDir: { value: new THREE.Vector3(0, 0.2, 1) },
  uMoonDir: { value: new THREE.Vector3(0, 0.3, -1) },
  uSunW: { value: 1 },
  uMoonW: { value: 1 },
  uLensA: { value: new THREE.Vector4(1, 1, 1, 0) },
  uLensB: { value: new THREE.Vector4(1, 1, 1, 0) },
  uHaze: { value: 0.0014 },
  uFloorY: { value: 0 },
  uFlash: { value: 0 },
  uSpace: { value: 0 }, // 1: over the weather, the air a thin line and the stars out
};
export const LENS_TINT = {
  1: new THREE.Vector4(1, 1, 1, 0),
  2: new THREE.Vector4(1, 0.1, 0.05, 1),
  4: new THREE.Vector4(0.04, 0.42, 1, 1),
};

// ------------------------------------------------------------------ the sky, as a function of direction
// Used by the dome, by the haze (so far things melt into the sky behind them), by the water, and baked for reflections.
export const SKY_GLSL = `
  uniform sampler2D uNoise;
  uniform float uTime, uSunW, uMoonW, uSpace;
  uniform vec3 uSunDir, uMoonDir;
  // the two halves of the sky: 0 on the sun's side, 1 on the moon's
  float skySide(vec3 d){
    vec2 a = normalize(uSunDir.xz + 1e-4), b = normalize(uMoonDir.xz + 1e-4), h = normalize(d.xz + 1e-4);
    float s = dot(h, a), m = dot(h, b);
    float k = smoothstep(-0.55, 0.55, m - s);
    // one world alone fills its whole sky
    return clamp(mix(k, step(uSunW, uMoonW), abs(uSunW - uMoonW)), 0.0, 1.0);
  }
  vec3 skyBase(vec3 d){
    float y = min(max(d.y, 0.0) * (1.0 + 2.4 * uSpace), 1.0);
    float k = skySide(d);
    // ember dusk: gold at the horizon, crimson, wine, near black
    vec3 r = mix(vec3(0.86, 0.17, 0.035), vec3(0.50, 0.022, 0.045), smoothstep(0.0, 0.13, y));
    r = mix(r, vec3(0.13, 0.012, 0.055), smoothstep(0.08, 0.42, y));
    r = mix(r, vec3(0.022, 0.004, 0.02), smoothstep(0.35, 0.95, y));
    // moonlit night: ice at the horizon, cobalt, ink
    vec3 b = mix(vec3(0.035, 0.33, 0.78), vec3(0.008, 0.10, 0.50), smoothstep(0.0, 0.14, y));
    b = mix(b, vec3(0.008, 0.035, 0.20), smoothstep(0.1, 0.45, y));
    b = mix(b, vec3(0.003, 0.008, 0.04), smoothstep(0.4, 0.95, y));
    // where they meet the overlap glows violet
    vec3 v = vec3(0.25, 0.030, 0.40) * exp(-y * 6.0) + vec3(0.040, 0.006, 0.085) * (1.0 - y);
    vec3 c = mix(r, b, k);
    float seam = 1.0 - abs(k * 2.0 - 1.0);
    return mix(c, v + c * 0.35, seam * 0.72);
  }
  // the glow round the sun and the moon
  vec3 skyGlow(vec3 d){
    float s = max(dot(d, uSunDir), 0.0), m = max(dot(d, uMoonDir), 0.0);
    return uSunW * (vec3(1.0, 0.20, 0.05) * pow(s, 14.0) * 0.38 + vec3(1.0, 0.36, 0.08) * pow(s, 160.0) * 0.45)
         + uMoonW * (vec3(0.03, 0.26, 0.95) * pow(m, 12.0) * 0.34 + vec3(0.25, 0.60, 1.0) * pow(m, 220.0) * 0.4);
  }
  vec3 haze(vec3 d){
    // what distance fades to: the sky just over the horizon in that direction
    vec3 h = normalize(vec3(d.x, max(d.y, 0.0) * 0.6 + 0.035, d.z));
    return skyBase(h) * 0.62 + skyGlow(h) * 0.45;
  }`;

// ------------------------------------------------------------------ the shift dissolve
// Things of a world don't fade through a lens change: a ring sweeps out from the car and they break up into cells along
// it, burning at the edge, while the other world's assemble out of the same air. No blending, so solid things stay solid.
const DISSOLVE_PARS = `
  uniform vec3 uWaveC, uWaveEdge;
  uniform float uWaveR, uFrom, uTo, uLv;
  float cell(vec3 p, float s){
    vec3 q = floor(p / s);
    return fract(sin(dot(q, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
  }`;
const DISSOLVE = `
  float dEdge = 0.0;
  {
    float wd = distance(vWP, uWaveC);
    float ww = 5.0 + uWaveR * 0.12;
    float inside = 1.0 - smoothstep(uWaveR - ww, uWaveR, wd);
    float lv = mix(uFrom, uTo, inside) * uLv;
    if (lv < 0.999) {
      float h = 0.62 * cell(vWP, 1.6) + 0.38 * cell(vWP + 3.1, 0.4);
      h = 0.03 + 0.94 * h;
      if (lv < h) discard;
      dEdge = 1.0 - smoothstep(0.0, 0.3, lv - h);
    }
  }`;

export const COMMON_UNIFORMS = () => ({ ...NEXT, ...WAVE });

// Patches a MeshStandard/Physical material into a NEXT GEN one. `per`: the world's dissolve levels. `body`: GLSL run once
// the base colour is known; it can change diffuseColor, nRough, nMetal, nEmis (added light) and nBump (view-space normal
// push). `pars`: extra declarations. `light`: GLSL run on outgoingLight at the end (reflections).
export function patchNext(mat, { per, key, vertPars = '', vert = '', pars = '', body = '', light = '', envK = '', specK = '', uniforms = {}, neutral = false }) {
  mat.fog = false;
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, NEXT, WAVE, per, uniforms);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP;\nvarying vec3 vWN;\n${vertPars}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{
        vec4 wq = vec4(transformed, 1.0);
        vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq; wn = mat3(instanceMatrix) * wn;
        #endif
        vWP = (modelMatrix * wq).xyz; vWN = normalize(mat3(modelMatrix) * wn);
      }\n${vert}`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWP;\nvarying vec3 vWN;\n${DISSOLVE_PARS}\n${SKY_GLSL}
        uniform vec4 uLensA, uLensB;
        uniform float uHaze, uFloorY;
        // a neutral light seen through a lens turns that lens's colour, on each side of the ring its own
        vec3 lensLight(vec3 c){
          float inside = 1.0 - smoothstep(uWaveR - 3.0, uWaveR, distance(vWP, uWaveC));
          vec4 L = mix(uLensA, uLensB, inside);
          float m = max(c.r, max(c.g, c.b));
          float whiteness = min(c.r, min(c.g, c.b)) / max(m, 1e-4);
          return mix(c, m * mix(L.rgb, vec3(1.0), whiteness * 0.35), L.w);
        }
        ${pars}`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>\n${DISSOLVE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float nRough = roughness, nMetal = metalness;
        vec3 nEmis = vec3(0.0), nBump = vec3(0.0);
        ${body}
        ${neutral ? 'nEmis = lensLight(nEmis);' : ''}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = nRough;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = nMetal;')
      .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = normalize(normal + nBump);')
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += nEmis + uWaveEdge * dEdge * 9.0;')
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${envK ? `reflectedLight.indirectSpecular *= ${envK};` : ''}${specK ? `reflectedLight.directSpecular *= ${specK};` : ''}`)
      .replace('#include <opaque_fragment>', `
        ${light}
        {
          vec3 vd = vWP - cameraPosition;
          float dist = length(vd);
          // haze: thicker near the floor, and it takes the colour of the sky behind
          float low = exp(-max(vWP.y - uFloorY, 0.0) * 0.012);
          float f = 1.0 - exp(-dist * uHaze * (0.35 + 1.1 * low));
          outgoingLight = mix(outgoingLight, haze(vd / dist), clamp(f, 0.0, 0.97));
        }
        if (any(isnan(outgoingLight)) || any(isinf(outgoingLight))) outgoingLight = vec3(0.0); // (one bad pixel would black out the frame through the bloom)
        outgoingLight *= min(1.0, 5.0 / max(max(outgoingLight.r, max(outgoingLight.g, outgoingLight.b)), 1e-3)); // (a glint off polished metal can be hundreds of times white, and the bloom would spread it over the whole frame)
        #include <opaque_fragment>`);
    if (FOLD.uFoldOn.value > 0.5) foldNext(sh, mat); // (DREAM FOLD: the city bends)
  };
  mat.customProgramCacheKey = () => `next|${key}|${neutral ? 'n' : ''}${FOLD.uFoldOn.value > 0.5 ? '|fold' : ''}`;
  return mat;
}

// ------------------------------------------------------------------ the uber material
// Everything built (towers, arches, barriers, gantries, blocks) shares it. Per vertex: colour, aM (roughness, metalness,
// light, kind) and aU (metres along, metres up, a seed, the piece's height).
export const KIND = { PLAIN: 0, RED_FACADE: 1, BLUE_FACADE: 2, PANEL: 3, HAZARD: 4, CONCRETE: 5, ICE: 6, LED: 7 };

const UBER_VPARS = 'attribute vec4 aM;\nattribute vec4 aU;\nflat varying vec4 vM;\nvarying vec2 vUv2;\nflat varying vec2 vSd;';
const UBER_PARS = `
  flat varying vec4 vM; varying vec2 vUv2; flat varying vec2 vSd;
  float h21(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  // a soft-edged box pulse of width w (0..1) once a cell, averaged out when it gets finer than a pixel
  float pulse(float x, float w){
    float fw = fwidth(x);
    float f = fract(x);
    float a = smoothstep(0.0, fw * 1.2 + 1e-4, f) * (1.0 - smoothstep(w, w + fw * 1.2 + 1e-4, f));
    return mix(a, w, smoothstep(0.35, 0.9, fw));
  }
  // a room behind a window: the ray from the eye carried on into a box, so windows have depth as you pass
  vec3 room(vec2 uv, vec2 size, vec3 ray, float id, vec3 lit){
    vec2 f = fract(uv);
    vec3 p = vec3(f * size, 0.0), d = ray;
    d = sign(d) * max(abs(d), vec3(1e-3));
    vec3 q = (vec3(step(0.0, d.xy) * size, 4.2) - p) / d;
    float t = min(q.x, min(q.y, max(q.z, 0.0)));
    vec3 h = p + d * t;
    float back = step(q.z, min(q.x, q.y));
    float ceil_ = step(q.y, min(q.x, q.z)) * step(0.0, d.y);
    float depth = clamp(h.z / 4.2, 0.0, 1.0);
    // brightest under the ceiling lamp, falling away down the walls and to the floor
    vec3 c = lit * (0.16 + 0.75 * smoothstep(0.0, 1.0, h.y / size.y) * (1.0 - 0.55 * depth));
    // furniture and people, roughly: dark shapes against the back wall
    float sil = 1.0 - smoothstep(-0.02, 0.02, h.y / size.y - 0.16 - 0.26 * h21(vec2(floor(h.x * 1.3 + 0.5), floor(id * 97.0))));
    c *= mix(1.0, 0.35, back * sil);
    float strip = ceil_ * step(abs(fract(h.z * 0.9) - 0.5), 0.13);
    return c * (1.0 - 0.6 * ceil_) + strip * (lit + 0.25) * 1.5;
  }`;

const UBER_BODY = `
  nRough = vM.x; nMetal = vM.y;
  float kind = floor(vM.w + 0.5);
  vec3 wn = normalize(vWN);
  vec3 grit = texture2D(uNoise, vWP.xz * 0.05 + vWP.y * 0.037).rgb;
  if (kind == 1.0 || kind == 2.0) {
    // ---- a tower's skin. The wall is a relief: the glass stands back in it, and the eye's ray is carried on into the
    // opening, so sills and jambs slide across the panes as you pass, and the rooms behind them slide further still.
    bool red = kind == 1.0;
    vec3 T = normalize(cross(vec3(0.0, 1.0, 0.0), wn) + 1e-5);
    T *= sign(dot(T, dFdx(vWP)) * dFdx(vUv2.x) + dot(T, dFdy(vWP)) * dFdy(vUv2.x) + 1e-9); // (the way u runs)
    vec3 V = normalize(vWP - cameraPosition);
    vec3 ray = vec3(dot(V, T), V.y, max(-dot(V, wn), 0.06));
    vec2 size = red ? vec2(1.55, 3.3) : vec2(1.35, 3.0);
    vec2 uv = vUv2 / size;
    vec2 id = floor(uv), lc = uv - id;
    vec2 fw = fwidth(uv);
    float far = smoothstep(0.35, 1.1, max(fw.x, fw.y));
    vec2 w0 = red ? vec2(0.19, 0.20) : vec2(0.035, 0.26), w1 = red ? vec2(0.81, 0.82) : vec2(0.965, 0.96);
    float mouth = pulse(uv.x - w0.x, w1.x - w0.x) * pulse(uv.y - w0.y, w1.y - w0.y);
    float deep = (red ? 0.62 : 0.30) * (1.0 - far);
    vec2 gl = lc + ray.xy / ray.z * deep / size; // where the ray meets the glass
    vec2 e0 = smoothstep(w0 - fw, w0 + fw, gl), e1 = 1.0 - smoothstep(w1 - fw, w1 + fw, gl);
    float pane = mix(mouth, mouth * e0.x * e0.y * e1.x * e1.y, 1.0 - far);
    float reveal = mouth - pane; // the ray stopped on a jamb, the sill or the lintel
    vec2 out2 = max(w0 - gl, gl - w1); // which of them
    vec3 jambN = out2.x * size.x > out2.y * size.y ? T * (gl.x < w0.x ? 1.0 : -1.0) : vec3(0.0, gl.y < w0.y ? 1.0 : -1.0, 0.0);
    float bars = red ? 1.0 - (1.0 - far) * max(pulse(gl.y - 0.60, 0.035), pulse(gl.x - 0.485, 0.03)) : 1.0;
    float win = pane * bars;
    float r1 = h21(id + vSd.x * 17.0), r2 = h21(id.yx + vSd.x * 31.0 + 7.0);
    // whole floors tend to be lit together
    float floorOn = h21(vec2(id.y, vSd.x * 13.0));
    float on = step(red ? 0.60 : 0.56, r1 * 0.55 + floorOn * 0.45);
    vec3 lamp = red ? mix(vec3(1.0, 0.40, 0.10), vec3(1.0, 0.07, 0.05), step(0.72, r2)) : mix(vec3(0.22, 0.62, 1.0), vec3(0.03, 0.26, 1.0), step(0.5, r2));
    vec3 inside = room(gl, size, ray, r1, lamp);
    // blinds, drawn to a different height in each window
    float drawn = step(0.62, h21(id * 1.7 + 3.0)) * step(1.0 - h21(id + 11.0) * 0.8, (gl.y - w0.y) / (w1.y - w0.y));
    inside = mix(inside, lamp * (0.10 + 0.34 * pulse(gl.y * size.y * 7.0, 0.62)), drawn);
    inside *= on * (0.45 + r2 * 1.1);
    vec3 avg = lamp * on * 0.42;
    vec3 glow = mix(inside, avg, far) * win;
    vec3 glass = red ? vec3(0.045, 0.010, 0.012) : vec3(0.010, 0.030, 0.060);
    // the skin itself: brushed up and down, a sheet at a time, dulled in streaks by the weather
    float brush = texture2D(uNoise, vec2(vUv2.x * 1.9, vUv2.y * 0.05 + vSd.x)).g;
    float rain = texture2D(uNoise, vec2(vUv2.x * 0.11, vUv2.y * 0.008 + vSd.x)).r;
    vec3 skin = diffuseColor.rgb * (0.62 + 0.5 * grit.r + 0.35 * (brush - 0.5)) * (0.55 + 0.9 * rain);
    nRough = clamp(nRough + (brush - 0.5) * 0.22 + (0.5 - rain) * 0.35, 0.12, 0.9);
    // a polished metal surround round each opening
    vec2 rim = min(lc - w0, w1 - lc) * size; // metres in from the opening's edge
    float trimW = (1.0 - mouth) * (1.0 - smoothstep(0.07, 0.10, max(-rim.x, -rim.y))) * (1.0 - far);
    vec3 metal = red ? vec3(0.62, 0.23, 0.08) : vec3(0.50, 0.62, 0.74);
    skin = mix(skin, metal * (0.75 + 0.5 * brush), trimW);
    nRough = mix(nRough, 0.20 + 0.16 * brush, trimW);
    nMetal = mix(nMetal, 1.0, trimW);
    if (red) {
      // cast panels under the sills, each with a raised diamond
      vec2 sp = vec2(lc.x - 0.5, (lc.y - 0.09) * 2.1) * size.x;
      float dia = abs(sp.x) * 0.8 + abs(sp.y);
      float ridge = smoothstep(0.06, 0.0, abs(dia - 0.26)) * (1.0 - far) * step(lc.y, 0.18);
      skin = mix(skin, metal * 0.9, ridge * 0.8);
      nMetal = mix(nMetal, 1.0, ridge);
      nRough = mix(nRough, 0.24, ridge);
    } else if (vSd.x > 0.42) {
      // some of the glass towers wear a diagonal steel net, standing clear of the glass
      vec2 dq = vec2(vUv2.x / 5.4, vUv2.y / 9.0);
      float dw = 0.035 + 0.02 * far;
      float net = max(pulse(dq.x + dq.y + dw * 0.5, dw), pulse(dq.x - dq.y + dw * 0.5, dw));
      win *= 1.0 - net;
      pane *= 1.0 - net;
      reveal *= 1.0 - net;
      glow *= 1.0 - net;
      skin = mix(skin, metal * (0.7 + 0.6 * brush), net);
      nRough = mix(nRough, 0.22, net);
      nMetal = mix(nMetal, 1.0, net);
    }
    // the reveals take light from the room and lie in shade otherwise
    vec3 jamb = skin * 0.45;
    diffuseColor.rgb = mix(skin, jamb, reveal);
    nEmis += lamp * on * reveal * (0.10 + 0.22 * r2);
    nBump += (viewMatrix * vec4(jambN - wn * 0.6, 0.0)).xyz * reveal * (1.0 - far);
    diffuseColor.rgb = mix(diffuseColor.rgb, glass, win);
    nRough = mix(nRough, (red ? 0.10 : 0.05) + 0.10 * drawn, win);
    nMetal = mix(nMetal, red ? 0.35 : 0.65, win);
    nEmis += glow * (red ? 1.2 : 1.05);
    // the fins (red) and slab edges (blue) stand proud of the glass
    float fx = lc.x - 0.5;
    if (red) nBump += (viewMatrix * vec4(T, 0.0)).xyz * (1.0 - mouth) * sign(fx) * 0.45 * (1.0 - far);
    else nBump += vec3(viewMatrix[1].xyz) * (1.0 - mouth) * 0.35 * (1.0 - far);
    // panes catch the sky a little differently from each other
    nBump += (r1 - 0.5) * 0.045 * win * (1.0 - far) * (viewMatrix * vec4(T, 0.0)).xyz;
    // grime and shade toward the street
    float foot = smoothstep(0.0, 26.0, vUv2.y);
    diffuseColor.rgb *= 0.45 + 0.55 * foot;
    // light spilled on the wall: down from the lit cornice (vSd.y: how high it is), up from the street
    float below = max(vSd.y - vUv2.y, 0.0);
    vec3 wash = red ? vec3(1.0, 0.13, 0.035) : vec3(0.05, 0.40, 1.0);
    nEmis += wash * (exp(-below * 0.42) * (red ? 0.36 : 0.52) + exp(-vUv2.y * 0.10) * 0.10) * (0.25 + 0.75 * (1.0 - win)) * (0.6 + 0.8 * brush);
  } else if (kind == 3.0) {
    // ---- metal panels: seams, bolts, brushed grain, the paint worn to bright metal along the edges
    vec2 uv = vUv2 / vec2(2.4, 1.6);
    vec2 id = floor(uv);
    float far = smoothstep(0.3, 1.0, max(fwidth(uv.x), fwidth(uv.y)));
    float near2 = 1.0 - smoothstep(0.02, 0.09, max(fwidth(vUv2.x), fwidth(vUv2.y))); // close enough for the small things
    float seam = 1.0 - pulse(uv.x - 0.015, 0.97) * pulse(uv.y - 0.02, 0.96);
    float r = h21(id + vSd.x);
    vec2 q = (0.5 - abs(fract(uv) - 0.5)) * vec2(2.4, 1.6); // metres in from the panel's edges
    float edge = min(q.x, q.y);
    float brush = texture2D(uNoise, vec2(vUv2.x * 0.06 + r, vUv2.y * 2.3)).g;
    vec4 blot = texture2D(uNoise, vUv2 * 0.19 + vSd.x);
    float worn = smoothstep(0.56, 0.66, blot.r + 0.16 * exp(-edge * 7.0) + 0.05 * (brush - 0.5)) * (1.0 - far);
    diffuseColor.rgb *= mix(1.0, 0.22, seam * (1.0 - far)) * (0.82 + 0.36 * r) * (0.90 + 0.2 * brush);
    vec3 bare = mix(vec3(0.45, 0.44, 0.46), diffuseColor.rgb * 3.0, 0.45);
    diffuseColor.rgb = mix(diffuseColor.rgb, bare, worn * 0.75);
    nMetal = mix(nMetal, 1.0, worn);
    nRough = clamp(nRough + (r - 0.5) * 0.12 + (brush - 0.5) * 0.18 - worn * 0.10 + seam * 0.4 * (1.0 - far) + (grit.r - 0.5) * 0.12, 0.06, 1.0);
    // bolts in the corners and along the long sides
    vec2 bq = vec2(mod(vUv2.x, 0.6) - 0.3, q.y - 0.12);
    float bd = length(bq);
    float bolt = smoothstep(0.045, 0.03, bd) * near2;
    diffuseColor.rgb = mix(diffuseColor.rgb * (1.0 - 0.5 * smoothstep(0.075, 0.045, bd) * near2), bare, bolt);
    nBump += (viewMatrix * vec4(0.0, (bq.y / 0.045) * bolt * 0.5, 0.0, 0.0)).xyz;
    nBump += (viewMatrix * vec4(blot.b - 0.5, 0.0, blot.a - 0.5, 0.0)).xyz * 0.10 * (1.0 - far);
  } else if (kind == 4.0) {
    // ---- hazard chevrons, lit
    float s = pulse((vUv2.x + abs(vUv2.y - vSd.y * 0.5)) / 2.0, 0.5);
    diffuseColor.rgb = mix(vec3(0.02), diffuseColor.rgb, s);
    nEmis += diffuseColor.rgb * s * 1.6;
  } else if (kind == 5.0) {
    // ---- concrete
    float n = texture2D(uNoise, vUv2 * 0.11).r;
    float streak = texture2D(uNoise, vec2(vUv2.x * 0.23, vUv2.y * 0.012 + vSd.x)).r;
    diffuseColor.rgb *= 0.55 + 0.6 * n * (0.5 + streak);
    nRough = 0.72 + 0.2 * n;
    vec2 uv = vUv2 / vec2(4.0, 3.0);
    diffuseColor.rgb *= 1.0 - 0.5 * (1.0 - pulse(uv.x - 0.01, 0.98) * pulse(uv.y - 0.01, 0.98));
    // the board marks it was poured against, tie holes, pores
    float board = texture2D(uNoise, vec2(vUv2.x * 0.03, floor(vUv2.y / 0.3) * 0.37)).r;
    vec2 th = (abs(fract(uv * 2.0) - 0.5) - 0.25) * vec2(2.0, 1.5);
    float hole = smoothstep(0.07, 0.05, length(th)) * (1.0 - smoothstep(0.02, 0.09, fwidth(vUv2.x)));
    vec4 pore = texture2D(uNoise, vUv2 * 0.7);
    diffuseColor.rgb *= (0.8 + 0.4 * board) * (1.0 - 0.7 * hole) * (0.85 + 0.3 * pore.g);
    nBump += (viewMatrix * vec4(pore.b - 0.5, 0.0, pore.a - 0.5, 0.0)).xyz * 0.35;
  } else if (kind == 6.0) {
    // ---- frosted glass with light inside it
    vec3 V = normalize(cameraPosition - vWP);
    float ndv = abs(dot(wn, V));
    float n = texture2D(uNoise, vUv2 * 0.13 + vSd.x).r;
    float vein = smoothstep(0.05, 0.0, abs(n - 0.5)) ;
    nEmis += diffuseColor.rgb * (0.35 + 1.1 * pow(1.0 - ndv, 2.0) + 1.5 * vein);
    nRough = 0.08 + 0.25 * n;
  } else if (kind == 7.0) {
    // ---- light let into the road: fine slats under glass
    float sl = pulse(vWP.x * 1.7 + vWP.z * 1.7, 0.55) * pulse(vWP.x * 1.7 - vWP.z * 1.7, 0.80);
    nEmis += vColor.rgb * vM.z * (0.22 + 0.95 * sl);
    diffuseColor.rgb = vec3(0.02); nRough = 0.12;
  } else {
    // ---- bare metal and paint: a brushed grain along the piece
    float brush = texture2D(uNoise, vec2(vUv2.x * 1.7, vUv2.y * 0.05)).g;
    diffuseColor.rgb *= 0.86 + 0.28 * brush;
    nRough = clamp(nRough + (grit.r - 0.5) * 0.15 + (brush - 0.5) * 0.22 * nMetal, 0.05, 1.0);
  }
  if (kind != 7.0) nEmis += vColor.rgb * vM.z;`;

// The low sun square on a glossy face would burn a hole in the frame, so its shine is held to a level. (patchNext's specK)
export const SHINE = '1.0; reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(1.4))';
export function uberMaterial(per, neutral) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.5, metalness: 0.5 });
  return patchNext(m, { per, key: 'uber', specK: SHINE, vertPars: UBER_VPARS, vert: 'vM = aM; vUv2 = aU.xy; vSd = aU.zw;', pars: UBER_PARS, body: UBER_BODY, neutral });
}
