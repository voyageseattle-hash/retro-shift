// NEXT GEN craft: the same two machines, the red Blade docked in the blue Skimmer, with real bodies. Each piece is still laid
// out by vehicles/forms.js; here its cross-sections are rounded and faired into smooth panels, painted in clearcoat lacquer,
// given dark glass, carbon undersides, a livery stripe and light bars that burn bright enough to bloom.

import * as THREE from '../../vendor/three.js';
import { patchNext as patch } from './shade.js';
import { Geo, sub, cross, dot, norm } from './geo.js';

// (a craft is small beside the cells it breaks into: burning as a tower does it would be one white flash)
const patchNext = (m, o) => patch(m, { edge: '3.0 * dEdge * dEdge', ...o });
const SOLID = () => ({ uFrom: { value: 1 }, uTo: { value: 1 }, uLv: { value: 1 } });

const BODY_PARS = 'varying vec3 vLP; varying vec3 vLN; uniform vec3 uPaint, uSkin; uniform float uRedPiece, uFlash2;\n' +
  'float ln(float x, float w){ float f = fwidth(x) + 1e-5; return 1.0 - smoothstep(w, w + f, abs(x)); }';
const BODY = `
  vec3 L = vLP, N0 = abs(normalize(vLN));
  // lacquer over metal flake
  vec3 fl = texture2D(uNoise, L.xz * 3.1 + L.y).rgb;
  vec3 paintC = uSkin * (0.92 + 0.16 * fl.g);
  // (each flake lies at its own angle, so the paint sparkles as the light moves over it)
  vec4 fk = texture2D(uNoise, L.xz * 1.9 + L.y * 1.3);
  float flake = smoothstep(0.80, 0.98, fk.g) * (1.0 - smoothstep(0.004, 0.02, fwidth(L.x) + fwidth(L.z)));
  paintC *= 1.0 + 1.1 * flake;
  // the livery: a pair of stripes over the deck, a spear down the flank of the Blade
  float stripe = uRedPiece > 0.5
    ? smoothstep(0.02, 0.0, abs(abs(L.x) - 0.20 - 0.03 * L.z) - 0.045) * step(0.3, N0.y)
    : (1.0 - smoothstep(0.0, 0.015, abs(abs(L.x) - 0.86) - 0.13)) * step(0.55, N0.y);
  float edge = uRedPiece > 0.5 ? 0.0 : ln(abs(abs(L.x) - 0.86) - 0.165, 0.008) * step(0.55, N0.y);
  paintC = mix(paintC, uPaint * uPaint * 0.62, stripe);
  paintC = mix(paintC, vec3(0.8), edge);
  // panel gaps
  float gap = max(ln(fract(L.z * 0.72 + 0.23) - 0.5, 0.006), ln(abs(L.x) - 0.66, 0.004) * step(0.5, N0.y) * (1.0 - uRedPiece));
  paintC *= 1.0 - 0.8 * gap;
  // carbon under the chine, and wherever a panel faces the ground
  float low = smoothstep(uRedPiece > 0.5 ? 0.62 : 0.30, uRedPiece > 0.5 ? 0.50 : 0.235, L.y);
  // the tail is open machinery: black, slatted, behind the light bars
  float rear = smoothstep(0.95, 0.985, N0.z) * step(L.z, -0.6);
  float carbon = max(low, rear);
  float weave = 0.5 + 0.5 * step(0.5, fract((floor(L.x * 26.0) + floor(L.z * 26.0) + floor(L.y * 26.0)) * 0.5));
  diffuseColor.rgb = mix(paintC, vec3(0.012 + 0.012 * weave), carbon);
  nBump += (viewMatrix * vec4(fk.b - 0.5, 0.0, fk.r - 0.5, 0.0)).xyz * 0.5 * flake * (1.0 - carbon);
  nRough = mix(0.30 - 0.12 * flake, 0.42, carbon);
  // worn to bright metal along the chines
  float chine = ln(L.y - (uRedPiece > 0.5 ? 0.62 : 0.30), 0.010) * (1.0 - rear);
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.62, 0.60, 0.64), chine);
  carbon *= 1.0 - chine;
  nMetal = mix(0.72 * (1.0 - stripe * 0.5), 0.2, carbon);
  float slat = 1.0 - smoothstep(0.55, 0.62, fract(L.y * 15.0));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.05) * slat, rear);
  nBump += (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz * (fract(L.y * 15.0) - 0.4) * 0.9 * rear;
  nMetal = mix(nMetal, 0.9, rear);
  nEmis += uPaint * uFlash2 * 0.6;`;

// A craft is always seen from behind, often against the light, so it carries its own: a long soft panel over each shoulder, the
// red world's to the left and the blue world's to the right (both one colour through a lens), and a pale one overhead.
const STUDIO = `
  {
    vec3 V = normalize(vWP - cameraPosition), N = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
    vec3 fw = normalize(vec3(viewMatrix[0].z, 0.0, viewMatrix[2].z)), rt = normalize(cross(vec3(0.0, 1.0, 0.0), fw));
    vec3 R = reflect(V, N);
    float up = R.y, sd = dot(R, rt), bk = dot(R, fw);
    float fres = 0.10 + 0.90 * pow(1.0 - max(dot(-V, N), 0.0), 4.0);
    float over = smoothstep(0.50, 0.62, up) * (1.0 - smoothstep(0.80, 0.9, up)) * smoothstep(-0.8, 0.0, bk);
    float left = smoothstep(0.16, 0.24, up) * (1.0 - smoothstep(0.44, 0.52, up)) * smoothstep(-0.25, -0.55, sd);
    float right = smoothstep(0.16, 0.24, up) * (1.0 - smoothstep(0.44, 0.52, up)) * smoothstep(0.25, 0.55, sd);
    float cc = 1.0 - carbon * 0.75;
    vec3 rl = lensLight(vec3(1.0, 0.10, 0.07)), bl = lensLight(vec3(0.05, 0.36, 1.0));
    outgoingLight += (lensLight(vec3(0.75, 0.7, 1.0)) * over * 0.6 + rl * left * 1.9 + bl * right * 1.9) * (0.10 + fres) * cc;
    // and a wash on the panels that face you
    float face = max(dot(N, normalize(fw + vec3(0.0, 0.55, 0.0))), 0.0);
    outgoingLight += diffuseColor.rgb * face * 0.8 + diffuseColor.rgb * (max(dot(N, -rt), 0.0) * rl + max(dot(N, rt), 0.0) * bl) * 0.7;
  }`;

export function paintMaterial(skin, paint, redPiece, per) {
  const m = new THREE.MeshPhysicalMaterial({ side: THREE.DoubleSide, roughness: 0.3, metalness: 0.6, clearcoat: 1, clearcoatRoughness: 0.045 });
  const u = { uPaint: { value: new THREE.Color(paint) }, uSkin: { value: new THREE.Color().fromArray(skin) }, uRedPiece: { value: redPiece ? 1 : 0 }, uFlash2: { value: 0 } };
  patchNext(m, { per, key: 'car', uniforms: u, vertPars: 'varying vec3 vLP; varying vec3 vLN;', vert: 'vLP = position; vLN = normal;', pars: BODY_PARS, body: BODY, light: STUDIO, envK: '0.55', specK: '0.3', neutral: true });
  m.userData.u = u;
  return m;
}
const plain = (per, key, o, body = '') => patchNext(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, ...o }), { per, key, body });

// Normals for loose triangles, smooth across an edge unless it's sharper than `deg`.
export function creased(pos, deg = 42) {
  const n = pos.length / 9;
  const fn = [];
  const at = new Map();
  const key = (i) => `${Math.round(pos[i] * 500)},${Math.round(pos[i + 1] * 500)},${Math.round(pos[i + 2] * 500)}`;
  for (let t = 0; t < n; t++) {
    const o = t * 9;
    const a = [pos[o], pos[o + 1], pos[o + 2]], b = [pos[o + 3], pos[o + 4], pos[o + 5]], c = [pos[o + 6], pos[o + 7], pos[o + 8]];
    fn.push(cross(sub(b, a), sub(c, a)));
    for (let v = 0; v < 3; v++) {
      const k = key(o + v * 3);
      let l = at.get(k);
      if (!l) at.set(k, (l = []));
      l.push(t);
    }
  }
  const un = fn.map(norm);
  const lim = Math.cos((deg * Math.PI) / 180);
  const out = new Float32Array(pos.length);
  for (let t = 0; t < n; t++) for (let v = 0; v < 3; v++) {
    const o = t * 9 + v * 3;
    const s = [0, 0, 0];
    for (const q of at.get(key(o))) {
      const d = dot(un[t], un[q]);
      // (panels aren't all wound the same way: one facing the other way counts turned round)
      if (Math.abs(d) < lim) continue;
      const k = d < 0 ? -1 : 1;
      s[0] += fn[q][0] * k; s[1] += fn[q][1] * k; s[2] += fn[q][2] * k;
    }
    const r = norm(s);
    out[o] = r[0]; out[o + 1] = r[1]; out[o + 2] = r[2];
  }
  return out;
}

// Rounds a section's corners (r metres) and fairs the sections into more of them along the length.
function fair(rings, flags, r = 0.055, sub_ = 4) {
  const n = rings[0].length;
  // corner v becomes three points; the faces between are the original ones, a corner's belong to a neighbour that isn't open
  const face = [];
  for (let v = 0; v < n; v++) {
    const prev = (v + n - 1) % n;
    const own = !flags.open.includes(v) ? v : prev;
    face.push(own, own, v);
  }
  const R = rings.map((ring) => {
    const out = [];
    for (let v = 0; v < n; v++) {
      const p = ring[(v + n - 1) % n], c = ring[v], q = ring[(v + 1) % n];
      const lp = Math.hypot(p[0] - c[0], p[1] - c[1]) || 1e-6, lq = Math.hypot(q[0] - c[0], q[1] - c[1]) || 1e-6;
      const tp = Math.min(0.42, r / lp), tq = Math.min(0.42, r / lq);
      const a = [c[0] + (p[0] - c[0]) * tp, c[1] + (p[1] - c[1]) * tp, c[2]];
      const b = [c[0] + (q[0] - c[0]) * tq, c[1] + (q[1] - c[1]) * tq, c[2]];
      out.push(a, [0.25 * a[0] + 0.5 * c[0] + 0.25 * b[0], 0.25 * a[1] + 0.5 * c[1] + 0.25 * b[1], c[2]], b);
    }
    return out;
  });
  // along the length: a monotone cubic through the stations, so nothing bulges past what was drawn
  const K = R.length, N = n * 3;
  const z = R.map((q) => q[0][2]);
  const out = [];
  const slope = (f) => {
    const d = [];
    for (let k = 0; k < K - 1; k++) d.push((f[k + 1] - f[k]) / (z[k + 1] - z[k] || 1e-6));
    const m = [d[0]];
    for (let k = 1; k < K - 1; k++) m.push(d[k - 1] * d[k] <= 0 ? 0 : (2 * d[k - 1] * d[k]) / (d[k - 1] + d[k]));
    m.push(d[K - 2]);
    return m;
  };
  const curves = [];
  for (let v = 0; v < N; v++) {
    const fx = R.map((q) => q[v][0]), fy = R.map((q) => q[v][1]);
    curves.push([fx, slope(fx), fy, slope(fy)]);
  }
  const her = (f, m, k, t) => {
    const h = z[k + 1] - z[k], t2 = t * t, t3 = t2 * t;
    return f[k] * (2 * t3 - 3 * t2 + 1) + h * m[k] * (t3 - 2 * t2 + t) + f[k + 1] * (-2 * t3 + 3 * t2) + h * m[k + 1] * (t3 - t2);
  };
  for (let k = 0; k < K - 1; k++) for (let s = 0; s < sub_; s++) {
    const t = s / sub_;
    out.push(curves.map(([fx, mx, fy, my]) => [her(fx, mx, k, t), her(fy, my, k, t), z[k] + (z[k + 1] - z[k]) * t]));
  }
  out.push(R[K - 1]);
  return { rings: out, face };
}

const metalMaterial = (per) => patchNext(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), { per, key: 'wheel', vertPars: 'attribute vec4 aM; varying vec4 vM;', vert: 'vM = aM;', pars: 'varying vec4 vM;', body: 'nRough = vM.x; nMetal = vM.y; nEmis += vColor.rgb * vM.z;' });

let CLASS = null;
// (built from forms.js's own Piece, handed in: the two files would otherwise need each other to load)
export function nextPiece(Piece) {
  return (CLASS ||= class NextPiece extends Piece {
    constructor(color, glass, canopy) {
      super(color, glass, canopy);
      this.isRed = new THREE.Color(color).r > new THREE.Color(color).b;
      this.skin = this.isRed ? [0.62, 0.012, 0.018] : [0.008, 0.095, 0.62];
      this.per = SOLID();
      this.strips = [];
    }
    setPaint(paint, hot = 0.45) {
      super.setPaint(paint, hot);
      this.paint = new THREE.Color(paint);
      // light bars: the paint, pushed past white-out so it blooms in its own colour
      this.barMat && this.barMat.color.copy(this.paint);
    }
    // a panel drawn on its own (a wing, a fin, an endplate) is a thin slab, not a sheet
    quad(a, b, c, d, k = null) {
      if (k !== null) return super.quad(a, b, c, d, k);
      const n = norm(cross(sub(c, a), sub(d, b))), t = 0.016;
      const up = (p, s) => [p[0] + n[0] * t * s, p[1] + n[1] * t * s, p[2] + n[2] * t * s];
      const A = [a, b, c, d];
      super.quad(...A.map((p) => up(p, 1)), 1);
      super.quad(...A.map((p) => up(p, -1)), 1);
      for (let q = 0; q < 4; q++) super.quad(up(A[q], 1), up(A[(q + 1) % 4], 1), up(A[(q + 1) % 4], -1), up(A[q], -1), 1);
    }
    loft(rings, o = {}) {
      const { open = [], canopy = [] } = o;
      const F = fair(rings, { open });
      const n = F.face.length;
      for (let k = 0; k < F.rings.length - 1; k++) for (let v = 0; v < n; v++) {
        const f = F.face[v];
        if (open.includes(f)) continue;
        const P = F.rings[k], Q = F.rings[k + 1], w = (v + 1) % n;
        if (canopy.includes(f)) this.cquad(P[v], P[w], Q[w], Q[v]);
        else this.quad(P[v], P[w], Q[w], Q[v], 1);
      }
      // the livery's light strips still follow the original edges
      const { lineOf = () => this.L, ringMat = () => this.L } = o;
      const m = rings[0].length;
      for (let k = 0; k < rings.length - 1; k++) for (let v = 0; v < m; v++) if (lineOf(v) === this.A) this.seg(this.A, rings[k][v], rings[k + 1][v]);
      void ringMat;
    }
    build() {
      const g = new THREE.Group();
      const per = this.per;
      const paint = this.paint || new THREE.Color(0xffffff);
      const mesh = (p, mat, deg = 42) => {
        const q = new THREE.BufferGeometry();
        const P = new Float32Array(p);
        q.setAttribute('position', new THREE.BufferAttribute(P, 3));
        q.setAttribute('normal', new THREE.BufferAttribute(creased(P, deg), 3));
        const m = new THREE.Mesh(q, mat);
        g.add(m);
        return m;
      };
      this.paintMat = paintMaterial(this.skin, paint, this.isRed, per);
      this.glassMat = plain(per, 'cglass', { color: 0x05060a, roughness: 0.03, metalness: 0.9 });
      const glow = (key) => patchNext(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: 0x000000, roughness: 0.6, metalness: 0 }), { per, key: `lamp${key}`, uniforms: { uCol: { value: new THREE.Color() } }, pars: 'uniform vec3 uCol;', body: 'nEmis += uCol;' });
      // (a tail bar is a row of lamps behind a lens, not a painted strip)
      const bar = patchNext(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, color: 0x000000, roughness: 0.15, metalness: 0 }), { per, key: 'lampbar', uniforms: { uCol: { value: new THREE.Color() } }, vertPars: 'varying vec3 vLP;', vert: 'vLP = position;', pars: 'uniform vec3 uCol; varying vec3 vLP;', body: 'float cell = fract((vLP.x + vLP.z) * 11.0) - 0.5; float fw = fwidth((vLP.x + vLP.z) * 11.0); nEmis += uCol * mix(0.18 + 1.5 * exp(-cell * cell * 22.0), 0.85, smoothstep(0.25, 0.7, fw));' });
      const colour = (mat, c, k) => {
        const o = mat.onBeforeCompile, v = new THREE.Color(c.r * k, c.g * k, c.b * k);
        mat.userData.col = v;
        mat.onBeforeCompile = (sh, r) => {
          o(sh, r);
          sh.uniforms.uCol = { value: mat.userData.col };
        };
        return mat;
      };
      // (saturated: a pale paint still reads as its own colour once it blooms)
      const sat = paint.clone();
      const hsl = {};
      sat.getHSL(hsl);
      if (hsl.s > 0.15) sat.setHSL(hsl.h, Math.max(hsl.s, 0.9), Math.min(0.55, hsl.l));
      if (this.F.length) {
        const m = mesh(this.F, this.paintMat);
        m.castShadow = true;
        m.userData.hull = true; // (what a wreck throws about: game/wreck.js)
        m.userData.scrap = this.skin;
      }
      if (this.C.length) mesh(this.C, this.glassMat, 60);
      if (this.E.length) mesh(this.E, colour(bar, sat, 1.7));
      this.fanMat = colour(glow(''), this.isRed ? new THREE.Color(1, 0.3, 0.08) : new THREE.Color(0.12, 0.55, 1), 3);
      if (this.G.length) mesh(this.G, this.fanMat);
      // the paint's light strips, as thin rods
      const S = new Geo();
      for (let k = 0; k < this.A.length; k += 6) S.beam(this.A.slice(k, k + 3), this.A.slice(k + 3, k + 6), 0.012);
      if (S.n) {
        const m = new THREE.Mesh(S.buffer(), colour(glow(''), sat, 1.2));
        g.add(m);
      }
      // struts and trim: what CLASSIC draws as lines of its own is turned metal here
      const T = new Geo();
      T.mat([0.10, 0.10, 0.12], 0.3, 0.95);
      for (const a of [this.L, this.R]) for (let k = 0; k < a.length; k += 6) T.beam(a.slice(k, k + 3), a.slice(k + 3, k + 6), 0.015);
      if (T.n) g.add(new THREE.Mesh(T.buffer(), metalMaterial(per)));
      g.traverse((o) => { if (o.isMesh) o.receiveShadow = false; });
      return g;
    }
    setOpacity(k) {
      super.setOpacity(k);
      this.per.uLv.value = k * this.alpha;
      if (this.fanMat?.userData.col) {
        const c = this.fanMat.userData.col, b = this.isRed ? [1, 0.22, 0.05] : [0.04, 0.42, 1];
        const e = 0.35 + 1.0 * this.glowK;
        c.setRGB(b[0] * e, b[1] * e, b[2] * e);
      }
    }
  });
}

// What the deck halves carry beyond their panels: a turned rim round each fan with its blades, a diffuser under the tail, a
// running light round the back edge, and a shadow under the lot.
export function deckExtras(v, s, fan, per, y0, yt, zb, slot) {
  const G = new Geo();
  const w = v.tail, x = (slot + w * 0.5) * s;
  if (fan) {
    const N = 36, R = fan.r;
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2;
      const P = (r, t, z) => [fan.x + Math.cos(t) * r, fan.y + Math.sin(t) * r, z];
      const n = (t, k) => [Math.cos(t) * k, Math.sin(t) * k, -0.6];
      const z0 = fan.z - 0.07;
      G.mat([0.45, 0.45, 0.48], 0.16, 1);
      G.quad(P(R * 1.16, a, fan.z), P(R * 1.16, b, fan.z), P(R * 1.08, b, z0), P(R * 1.08, a, z0), [n(a, 1), n(b, 1), n(b, 0.4), n(a, 0.4)]);
      G.quad(P(R * 1.08, a, z0), P(R * 1.08, b, z0), P(R * 0.96, b, fan.z + 0.02), P(R * 0.96, a, fan.z + 0.02), [n(a, -0.4), n(b, -0.4), n(b, -1), n(a, -1)]);
      G.mat([0.05, 0.45, 1], 0.4, 0, 1.6);
      G.quad(P(R * 0.97, a, fan.z + 0.03), P(R * 0.97, b, fan.z + 0.03), P(R * 0.88, b, fan.z + 0.05), P(R * 0.88, a, fan.z + 0.05), [0, 0, -1]);
    }
    // stator vanes across the mouth
    G.mat([0.06, 0.06, 0.07], 0.35, 0.9);
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      G.beam([fan.x, fan.y, fan.z + 0.05], [fan.x + Math.cos(a) * R * 0.95, fan.y + Math.sin(a) * R * 0.95, fan.z + 0.06], 0.012, 0.045);
    }
    G.mat([0.3, 0.3, 0.33], 0.2, 1);
    G.beam([fan.x, fan.y, fan.z - 0.05], [fan.x, fan.y, fan.z + 0.12], R * 0.2);
  }
  // diffuser
  G.mat([0.015, 0.015, 0.018], 0.4, 0.3);
  for (let k = 0; k < 5; k++) G.box((slot + w * (0.12 + 0.19 * k)) * s, y0 + 0.02, zb + 0.12, 0.022, 0.17, 0.5, 0, 0.004);
  G.box(x, y0 - 0.045, zb + 0.1, w * 0.92, 0.022, 0.46, 0, 0.004);
  // the running light: a thin red line low across the tail, turning the corner
  G.mat([1, 0.03, 0.02], 0.4, 0, 2.6);
  G.box(x, y0 + 0.115, zb - 0.012, w * 0.94, 0.026, 0.02, 0, 0.004);
  G.box((slot + w + 0.02) * s, y0 + 0.115, zb + 0.2, 0.02, 0.026, 0.42, 0, 0.004);
  const m = metalMaterial(per);
  void yt;
  return new THREE.Mesh(G.buffer(), m);
}

// The dark a craft sits on: contact shade under it, whatever the sun is doing.
export function contactShade(w, l) {
  const m = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
    vertexShader: 'varying vec2 vQ; void main(){ vQ = uv * 2.0 - 1.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'varying vec2 vQ; void main(){ vec2 q = max(abs(vQ) - vec2(0.42, 0.5), 0.0) / vec2(0.58, 0.5); float a = 1.0 - smoothstep(0.0, 1.0, length(q)); gl_FragColor = vec4(0.0, 0.0, 0.0, a * a * 0.82); }',
  });
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, l), m);
  o.rotation.x = -Math.PI / 2;
  o.position.y = 0.05;
  return o;
}

// The Blade's wheel: a fat tyre, a dished rim with spokes, and a ring of light that spins with it.
export function nextWheel(r, spokes, per) {
  const g = new THREE.Group();
  const G = new Geo();
  const N = 40;
  const lathe = (prof, mat, smooth = true) => {
    G.mat(...mat);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2, b = ((i + 1) / N) * Math.PI * 2;
      for (let k = 0; k < prof.length - 1; k++) {
        const P = (q, t) => [prof[q][0], Math.sin(t) * prof[q][1], Math.cos(t) * prof[q][1]];
        const e = [prof[k + 1][0] - prof[k][0], prof[k + 1][1] - prof[k][1]], l = Math.hypot(...e) || 1;
        const n = (t) => [e[1] / l * -1, (e[0] / l) * Math.sin(t), (e[0] / l) * Math.cos(t)];
        G.quad(P(k, a), P(k, b), P(k + 1, b), P(k + 1, a), smooth ? [n(a), n(b), n(b), n(a)] : null);
      }
    }
  };
  lathe([[-0.13, r - 0.1], [-0.17, r - 0.02], [-0.15, r + 0.06], [-0.07, r + 0.1], [0.07, r + 0.1], [0.15, r + 0.06], [0.17, r - 0.02], [0.13, r - 0.1]], [[0.012, 0.012, 0.014], 0.72, 0.0]);
  lathe([[-0.14, r - 0.09], [-0.06, r - 0.14], [0.06, r - 0.14], [0.14, r - 0.09]], [[0.3, 0.3, 0.32], 0.2, 1]);
  for (const s of [-1, 1]) lathe([[s * 0.145, r - 0.13], [s * 0.15, r - 0.09]], [[1, 0.12, 0.04], 0.4, 0, 7]);
  G.mat([0.32, 0.3, 0.32], 0.25, 1);
  for (let i = 0; i < spokes; i++) {
    const a = (i / spokes) * Math.PI * 2;
    for (const s of [-1, 1]) G.beam([s * 0.05, 0, 0], [s * 0.1, Math.sin(a) * (r - 0.1), Math.cos(a) * (r - 0.1)], 0.018, 0.035);
  }
  G.mat([0.5, 0.5, 0.52], 0.2, 1);
  G.box(0, 0, 0, 0.3, 0.16, 0.16, 0, 0.04);
  const m = metalMaterial(per);
  const mesh = new THREE.Mesh(G.buffer(), m);
  mesh.castShadow = true;
  g.add(mesh);
  return g;
}

// The traffic's bodywork (game/hazards.js Fleet): one lit batch, flat panels, a band of dark glass. aL: where on the vehicle
// (local x, y, z) and its height.
export function fleetMaterial() {
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, side: THREE.DoubleSide, flatShading: true, roughness: 0.35, metalness: 0.5, clearcoat: 1, clearcoatRoughness: 0.08 });
  return patchNext(m, {
    per: SOLID(), key: 'fleet', vertPars: 'attribute vec4 aL; varying vec4 vL;', vert: 'vL = aL;', pars: 'varying vec4 vL;',
    body: `
      vec3 gn = normalize(cross(dFdx(vWP), dFdy(vWP)));
      float h = vL.y / vL.w;
      float glassy = step(0.64, h) * step(h, 0.93) * step(abs(gn.y), 0.8) * step(vL.w, 3.0);
      diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.01, 0.012, 0.018), max(glassy, smoothstep(0.26, 0.2, h)));
      nRough = mix(0.34, 0.05, glassy); nMetal = mix(0.5, 0.8, glassy);`,
  });
}
