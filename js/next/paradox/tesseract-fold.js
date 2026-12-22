// HYPERCUBE's folds (game/fold.js) for solid geometry. CLASSIC moves its few lines on the CPU; here there are the best part
// of a million vertices, so each one carries how far it rides in each pose and the graphics card does the moving. A road's
// new slope tips the normals on it too, so the light follows the fold.
//   aFold: height added in pose 1 and in pose 2, then the slope added in each
//   aFt:   which way along the ground that slope runs

import * as THREE from '../../../vendor/three.js';

export const POSE = { uFoldW: { value: new THREE.Vector2() } };
export const FOLD_PARS = 'attribute vec4 aFold;\nattribute vec2 aFt;\nuniform vec2 uFoldW;';

export function setPose(w) {
  POSE.uFoldW.value.set(w[1] || 0, w[2] || 0);
}

// Teaches a material to ride. Before its first draw.
export function rides(mat) {
  if (mat.userData.rides) return mat;
  mat.userData.rides = true;
  const prev = mat.onBeforeCompile;
  const key = mat.customProgramCacheKey();
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    Object.assign(sh.uniforms, POSE);
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>\n${FOLD_PARS}`)
      .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nobjectNormal.xz -= aFt * dot(aFold.zw, uFoldW) * objectNormal.y;\nobjectNormal = normalize(objectNormal);')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.y += dot(aFold.xy, uFoldW);');
  };
  mat.customProgramCacheKey = () => `${key}|rides`;
  return mat;
}

export const shadowMaterial = () => rides(new THREE.MeshDepthMaterial());

// Every batch and road sheet gets its ride. Which road sample a point belongs to, and whether it's under it, is worked out
// as game/fold.js does it, only with the samples near each map square gathered once: there are a lot of points here.
export function bindRide(world, { base, Y, off, floor, OVER, UNDER, REACH, CELL }) {
  const n = base.length;
  const X = new Float32Array(n), Z = new Float32Array(n), W = new Float32Array(n);
  const cells = new Map(), key = (a, b) => (a + 2048) * 4096 + b + 2048;
  world.paths.forEach((p, q) => {
    for (let i = 0; i < p.N; i++) {
      const s = off[q] + i;
      X[s] = p.px[i];
      Z[s] = p.pz[i];
      W[s] = p.halfW + REACH;
      const cx = Math.floor(X[s] / CELL), cz = Math.floor(Z[s] / CELL);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        const k = key(cx + a, cz + b);
        (cells.get(k) || (cells.set(k, []), cells.get(k))).push(s);
      }
    }
  });
  let isUnder = false;
  const find = (x, y, z) => {
    const c = cells.get(key(Math.floor(x / CELL), Math.floor(z / CELL)));
    if (!c) return -1;
    let best = -1, bs = Infinity, under = -1, us = Infinity;
    for (let q = 0; q < c.length; q++) {
      const s = c[q], dx = X[s] - x, dz = Z[s] - z, d2 = dx * dx + dz * dz;
      if (d2 > W[s] * W[s]) continue;
      const dy = y - base[s];
      if (dy >= -UNDER && dy <= OVER) {
        const lift = Math.abs(dy) * 2;
        if (lift >= bs) continue;
        const sc = Math.sqrt(d2) + lift;
        if (sc < bs) (bs = sc), (best = s);
      } else if (dy < -UNDER && d2 < us) (us = d2), (under = s);
    }
    isUnder = best < 0;
    return best >= 0 ? best : under;
  };
  const D = [1, 2].map((k) => Y[k].map((y, s) => y - base[s]));
  const G = [new Float32Array(n), new Float32Array(n)], T = new Float32Array(n * 2);
  world.paths.forEach((p, q) => {
    for (let i = 0; i < p.N; i++) {
      const s = off[q] + i;
      const a = p.closed ? (i + p.N - 1) % p.N : Math.max(0, i - 1), b = p.closed ? (i + 1) % p.N : Math.min(p.N - 1, i + 1);
      const run = Math.hypot(p.px[b] - p.px[a], p.pz[b] - p.pz[a]) || 1;
      T[s * 2] = (p.px[b] - p.px[a]) / run;
      T[s * 2 + 1] = (p.pz[b] - p.pz[a]) / run;
      for (const k of [0, 1]) G[k][s] = (D[k][off[q] + b] - D[k][off[q] + a]) / run;
    }
  });
  const depth = shadowMaterial();
  const meshes = [...world.layers.meshes, ...world.group.children.filter((o) => o.userData.road)];
  for (const o of meshes) {
    const P = o.geometry.getAttribute('position');
    const arr = P.isInterleavedBufferAttribute ? P.data.array : P.array;
    const st = P.isInterleavedBufferAttribute ? P.data.stride : 3, o0 = P.offset || 0;
    const F = new Float32Array(P.count * 4), Q = new Float32Array(P.count * 2);
    let any = false, most = 0;
    // (a quad's six vertices are four points: remember the last few)
    const seen = [];
    let at = 0;
    for (let v = 0; v < P.count; v++) {
      const x = arr[v * st + o0], y = arr[v * st + o0 + 1], z = arr[v * st + o0 + 2];
      let e = null;
      for (const c of seen) if (c[0] === x && c[1] === y && c[2] === z) { e = c; break; }
      if (!e) {
        const s = find(x, y, z);
        e = [x, y, z, s, s >= 0 && isUnder ? Math.max(0, (y - floor) / Math.max(1, base[s] - floor)) : 1];
        seen[at++ % 6] = e;
      }
      const s = e[3], k = e[4];
      if (s < 0) continue;
      any = true;
      F[v * 4] = D[0][s] * k;
      F[v * 4 + 1] = D[1][s] * k;
      F[v * 4 + 2] = G[0][s] * k;
      F[v * 4 + 3] = G[1][s] * k;
      Q[v * 2] = T[s * 2];
      Q[v * 2 + 1] = T[s * 2 + 1];
      most = Math.max(most, Math.abs(F[v * 4]), Math.abs(F[v * 4 + 1]));
    }
    if (!any) continue;
    o.geometry.setAttribute('aFold', new THREE.BufferAttribute(F, 4));
    o.geometry.setAttribute('aFt', new THREE.BufferAttribute(Q, 2));
    // still skipped when it's behind you, wherever the fold has put it
    o.geometry.boundingSphere || o.geometry.computeBoundingSphere();
    o.geometry.boundingSphere.radius += most;
    o.customDepthMaterial = depth;
  }
}
