// Tiny 3D scene → pixel sprite. A robot's body is built from signed-distance primitives (rounded boxes,
// cylinders, spheres, ellipsoids, tori, capsules). Every screen pixel casts one orthographic ray; the hit is
// shaded from its normal and the light, then quantized to its material's own color ramp with ordered dither.
// Pixel-art finishing follows: a dark outer outline (a light one on the lit side), a dark seam where one part
// passes behind another, and lone pixels pulled toward their neighbours. Turning, squashing and a key spinning
// on its axle are therefore real 3D, yet the result is still clean, hard pixels.
//
// World: X right, Y up, Z toward the camera side. Screen: x right, y down, 1 unit = 1 pixel.

const D2R = Math.PI / 180;
export const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
export const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const len = (a) => Math.hypot(a[0], a[1], a[2]);
export const norm = (a) => mul(a, 1 / (len(a) || 1));
const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);

// ---------------------------------------------------------------- 3×3 rotations and transforms
export const I3 = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export function rotM(axis, deg) {
  const [x, y, z] = norm(axis), a = deg * D2R, c = Math.cos(a), s = Math.sin(a), t = 1 - c;
  return [t * x * x + c, t * x * y - s * z, t * x * z + s * y, t * x * y + s * z, t * y * y + c, t * y * z - s * x, t * x * z - s * y, t * y * z + s * x, t * z * z + c];
}
export const RX = (d) => rotM([1, 0, 0], d), RY = (d) => rotM([0, 1, 0], d), RZ = (d) => rotM([0, 0, 1], d);
export function mm(A, B) {
  const C = new Array(9);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j];
  return C;
}
export const mv = (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]];
const mtv = (A, v) => [A[0] * v[0] + A[3] * v[1] + A[6] * v[2], A[1] * v[0] + A[4] * v[1] + A[7] * v[2], A[2] * v[0] + A[5] * v[1] + A[8] * v[2]];
/** Transform { R, t }: world = R·local + t. */
export const F = (t = [0, 0, 0], R = I3) => ({ R, t });
/** B first, then A. */
export const cat = (A, B) => ({ R: mm(A.R, B.R), t: add(mv(A.R, B.t), A.t) });
export const pt = (A, l) => add(mv(A.R, l), A.t);

// ---------------------------------------------------------------- camera
/** Orthographic camera: yaw about the vertical axis (degrees, + shows more of the +X face), pitch looks down; light = where light comes from (world). */
export function camera(yaw, pitch, light = [0.6, 1, 0.3]) {
  const y = yaw * D2R, p = pitch * D2R;
  const c = [Math.sin(y) * Math.cos(p), Math.sin(p), Math.cos(y) * Math.cos(p)];
  const r = norm(cross([0, 1, 0], c)), u = cross(c, r);
  return { c, r, u, L: norm(light), H: norm(add(norm(light), c)) };
}
/** Screen point (sx, sy) at depth z (toward the camera is +) → world point. */
export const at = (cam, sx, sy, z = 0) => add(add(mul(cam.r, sx), mul(cam.u, -sy)), mul(cam.c, z));
/** World point → screen [sx, sy, depth]. */
export const toScreen = (cam, p) => [dot(p, cam.r), -dot(p, cam.u), dot(p, cam.c)];
/** Rotation about the view direction (clockwise on screen by deg). */
export const spin = (cam, deg) => rotM(cam.c, -deg);

// ---------------------------------------------------------------- primitives
const SD = {
  box(q, a) {
    const r = a.r ?? 0, x = Math.abs(q[0]) - a.b[0] + r, y = Math.abs(q[1]) - a.b[1] + r, z = Math.abs(q[2]) - a.b[2] + r;
    return Math.hypot(Math.max(x, 0), Math.max(y, 0), Math.max(z, 0)) + Math.min(Math.max(x, y, z), 0) - r;
  },
  cyl(q, a) { // axis = local y
    const rr = a.rr ?? 0, x = Math.hypot(q[0], q[2]) - a.r + rr, y = Math.abs(q[1]) - a.h + rr;
    return Math.min(Math.max(x, y), 0) + Math.hypot(Math.max(x, 0), Math.max(y, 0)) - rr;
  },
  sph: (q, a) => len(q) - a.r,
  ell(q, a) {
    const k0 = Math.hypot(q[0] / a.a[0], q[1] / a.a[1], q[2] / a.a[2]), k1 = Math.hypot(q[0] / a.a[0] ** 2, q[1] / a.a[1] ** 2, q[2] / a.a[2] ** 2);
    return k1 > 0 ? (k0 * (k0 - 1)) / k1 : -Math.min(...a.a);
  },
  cap(q, a) {
    const ba = sub(a.b, a.a), pa = sub(q, a.a), h = clamp(dot(pa, ba) / dot(ba, ba));
    return len(sub(pa, mul(ba, h))) - a.r;
  },
  tor: (q, a) => Math.hypot(Math.hypot(q[0], q[2]) - a.R, q[1]) - a.r, // axis = local y
  half: (q, a) => q[1] - (a.y ?? 0), // half space (for cuts only)
  fn: (q, a) => a.f(q),
};
function bound(k, a) {
  switch (k) {
    case "box": return len(a.b);
    case "cyl": return Math.hypot(a.r, a.h);
    case "sph": return a.r;
    case "ell": return Math.max(...a.a);
    case "cap": return Math.max(len(a.a), len(a.b)) + a.r;
    case "tor": return a.R + a.r;
    default: return a.bnd ?? 1e3;
  }
}
const sd = (P, q) => {
  let d = SD[P.k](q, P.a);
  if (P.cut) for (const C of P.cut) { const qc = mtv(C.R, sub(q, C.t)); d = Math.max(d, C.keep ? SD[C.k](qc, C.a) : -SD[C.k](qc, C.a)); }
  return d;
};

/**
 * Scene: s.group(F) … s.end() nests transforms; s.add(kind, args, material, local transform, extra).
 * extra: cut: [{ k, a, t, R, keep }] carves in the primitive's local space (keep = intersect); det(q, n, P) surface detail (see render).
 */
export class Scene {
  constructor(cam) { this.cam = cam; this.prims = []; this.T = F(); this.stack = []; }
  group(T) { this.stack.push(this.T); this.T = cat(this.T, T); return this; }
  end() { this.T = this.stack.pop(); return this; }
  add(k, a, m, L = F(), extra = {}) {
    const W = cat(this.T, L);
    const cut = extra.cut?.map((C) => ({ ...C, R: C.R ?? I3, t: C.t ?? [0, 0, 0] }));
    const P = { k, a, m, R: W.R, t: W.t, bnd: extra.bnd ?? bound(k, a), ...extra, cut, id: this.prims.length };
    this.prims.push(P);
    return P;
  }
}

const hash3 = (x, y, z) => { let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);

/**
 * Render to a sprite { x0, y0, w, h, col: Int32Array (0 = empty), glow: Float32Array, id }.
 * mats[name] = { ramp: [colors...] (index 0 is the darkest, the outline), dither amount (in ramp steps, default 0.55),
 *   amb ambient, wrap light wrap, noShadow (receives no cast shadow), spec / shin highlight strength and sharpness,
 *   grain surface noise, emit self-lit (no shading, brightness from det), glow light from emissive pixels,
 *   lineIn how many steps darker the occlusion seam is, litEdge ramp step of the lit outline, edge outline emissive too }
 * det(q, n, P) returns { dt: ramp offset, m: other material, e: emissive level 0..1 } or null.
 * opts: { anchor: [ax, ay] dither alignment point (moves with the body), shadow: cast shadows, outline: outer outline }
 */
export function render(scene, mats, opts = {}) {
  const { cam } = scene, P = scene.prims, n0 = P.length;
  if (!n0) return null;
  const scr = P.map((p) => toScreen(cam, p.t));
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9, zf = -1e9, zb = 1e9;
  P.forEach((p, i) => {
    const [sx, sy, z] = scr[i], b = p.bnd;
    x0 = Math.min(x0, Math.floor(sx - b)); x1 = Math.max(x1, Math.ceil(sx + b));
    y0 = Math.min(y0, Math.floor(sy - b)); y1 = Math.max(y1, Math.ceil(sy + b));
    zf = Math.max(zf, z + b); zb = Math.min(zb, z - b);
  });
  const w = x1 - x0 + 1, h = y1 - y0 + 1, N = w * h;
  const id = new Int16Array(N).fill(-1), dep = new Float32Array(N), tone = new Float32Array(N);
  const nrm = new Float32Array(N * 3), mat = new Array(N), emitA = new Float32Array(N);
  const dir = mul(cam.c, -1), L = cam.L, Hv = cam.H, tmax = zf - zb + 2;
  const [ax, ay] = opts.anchor ?? [0, 0];
  const mapAll = (p) => { let d = 1e9; for (let i = 0; i < n0; i++) { const Q = P[i]; if (len(sub(p, Q.t)) - Q.bnd > d) continue; const v = sd(Q, mtv(Q.R, sub(p, Q.t))); if (v < d) d = v; } return d; };
  const cand = [];
  for (let py = 0; py < h; py++)
    for (let px = 0; px < w; px++) {
      const sx = x0 + px + 0.5, sy = y0 + py + 0.5;
      cand.length = 0;
      for (let i = 0; i < n0; i++) { const dx = sx - scr[i][0], dy = sy - scr[i][1]; if (dx * dx + dy * dy <= (P[i].bnd + 0.5) ** 2) cand.push(i); }
      if (!cand.length) continue;
      const o = at(cam, sx, sy, zf + 1);
      let t = 0, hit = -1, p;
      for (let s = 0; s < 96 && t < tmax + 1; s++) {
        p = add(o, mul(dir, t));
        let d = 1e9, bi = -1;
        for (const i of cand) { const Q = P[i]; const v = sd(Q, mtv(Q.R, sub(p, Q.t))); if (v < d) { d = v; bi = i; } }
        if (d < 0.004) { hit = bi; break; }
        t += Math.max(d * 0.9, 0.002);
      }
      if (hit < 0) continue;
      const Q = P[hit], q = mtv(Q.R, sub(p, Q.t)), e = 0.01;
      // normal from the hit primitive only: crisp borders between parts
      const k = [[1, -1, -1], [-1, -1, 1], [-1, 1, -1], [1, 1, 1]];
      let nl = [0, 0, 0];
      for (const kk of k) nl = add(nl, mul(kk, sd(Q, add(q, mul(kk, e)))));
      nl = norm(nl);
      const nw = mv(Q.R, nl);
      const det = Q.det ? Q.det(q, nl, Q) : null;
      const M = mats[det?.m ?? Q.m] ?? mats.default;
      const K = M.ramp.length, I = py * w + px;
      id[I] = hit; dep[I] = t; mat[I] = M; nrm[I * 3] = nw[0]; nrm[I * 3 + 1] = nw[1]; nrm[I * 3 + 2] = nw[2];
      const bay = BAYER[(((py + y0 - ay) & 3) << 2) | ((px + x0 - ax) & 3)];
      if (M.emit) {
        const ev = det?.e ?? 0.6;
        tone[I] = 1 + ev * (K - 2) + bay * (M.dither ?? 0.3) + (det?.dt ?? 0);
        emitA[I] = (M.glow ?? 0.25) * ev;
        continue;
      }
      let dif = Math.max(0, dot(nw, L) * (1 - (M.wrap ?? 0.15)) + (M.wrap ?? 0.15));
      if (opts.shadow && !M.noShadow && dif > 0) {
        let ts = 0.6, sh = 1;
        for (let s = 0; s < 28 && ts < 40; s++) { const d = mapAll(add(add(p, mul(nw, 0.25)), mul(L, ts))); if (d < 0.05) { sh = 0; break; } ts += Math.max(d, 0.3); }
        dif *= 0.3 + 0.7 * sh;
      }
      const occ = clamp(mapAll(add(p, mul(nw, 1.6))) / 1.6, 0, 1);
      const amb = M.amb ?? 0.22;
      let lum = (amb + (1 - amb) * dif) * (0.62 + 0.38 * occ);
      const sp = (M.spec ?? 0) * Math.pow(Math.max(0, dot(nw, Hv)), M.shin ?? 24);
      // grain: small light/dark speckle fixed to the surface (local coordinates, so it turns with the part)
      const gr = M.grain ? (hash3(Math.floor(q[0] * 1.1), Math.floor(q[1] * 1.1), Math.floor(q[2] * 1.1) + hit * 17) - 0.5) * M.grain : 0;
      tone[I] = 1 + lum * (K - 2) + sp * 2.2 + bay * (M.dither ?? 0.55) + gr + (det?.dt ?? 0);
      if (det?.e) emitA[I] = (M.glow ?? 0.2) * det.e;
    }

  // ---- pixel-art finishing
  const T = new Int8Array(N).fill(-1);
  for (let I = 0; I < N; I++) if (id[I] >= 0) T[I] = Math.max(1, Math.min(mat[I].ramp.length - 1, Math.round(tone[I])));
  const filled = (x, y) => x >= 0 && y >= 0 && x < w && y < h && id[y * w + x] >= 0;
  // light direction on screen (edges facing it get a light outline)
  const lsx = dot(L, cam.r), lsy = -dot(L, cam.u), ll = Math.hypot(lsx, lsy) || 1;
  const out = new Int8Array(T);
  const NB = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const I = y * w + x; if (id[I] < 0) continue;
      const M = mat[I];
      if (M.emit && !M.edge) continue;
      let ex = 0, ey = 0, behind = 0, seam = 0;
      for (const [dx, dy] of NB) {
        const X = x + dx, Y = y + dy;
        if (!filled(X, Y)) { ex += dx; ey += dy; continue; }
        const J = Y * w + X;
        if (id[J] !== id[I]) {
          if (dep[I] - dep[J] > (M.gap ?? 1.2)) behind = 1; // this pixel is behind: dark seam
          else if (mat[J] !== M && dep[I] - dep[J] > -0.4 && (dx > 0 || dy > 0)) seam = 1; // two touching parts: a line on the lower / right side
        }
      }
      if (ex || ey) {
        if (opts.outline === false) continue;
        const lit = (ex * lsx + ey * lsy) / (Math.hypot(ex, ey) * ll);
        out[I] = lit > 0.35 && !M.darkEdge ? Math.max(1, Math.min(T[I], M.litEdge ?? T[I])) : 0;
      } else if (behind) out[I] = Math.max(0, T[I] - (M.lineIn ?? 2));
      else if (seam) out[I] = Math.max(1, T[I] - 1);
    }
  // a lone pixel (all four neighbours of the same part share another step) takes their step
  const fin = new Int8Array(out);
  for (let y = 1; y < h - 1; y++)
    for (let x = 1; x < w - 1; x++) {
      const I = y * w + x; if (id[I] < 0 || out[I] <= 0) continue;
      const v = out[I], ns = NB.map(([dx, dy]) => (id[I + dy * w + dx] === id[I] ? out[I + dy * w + dx] : -9)).filter((u) => u > 0);
      if (ns.length === 4 && ns.every((u) => u !== v) && ns.every((u) => u === ns[0])) fin[I] = ns[0];
    }
  const col = new Int32Array(N), glow = new Float32Array(N);
  for (let I = 0; I < N; I++) if (id[I] >= 0) { col[I] = mat[I].ramp[Math.max(0, fin[I])]; glow[I] = emitA[I]; }
  return { x0, y0, w, h, col, glow, id, dep, prims: P };
}

/** Draw a sprite onto the canvas, moved by whole pixels (dx, dy); emissive pixels also add light. */
export function blit(p, S, dx = 0, dy = 0) {
  if (!S) return;
  for (let y = 0; y < S.h; y++)
    for (let x = 0; x < S.w; x++) {
      const I = y * S.w + x, c = S.col[I]; if (!c) continue;
      const X = S.x0 + x + dx, Y = S.y0 + y + dy;
      p.px(X, Y, c);
      if (S.glow[I] > 0) p.light(X, Y, c, S.glow[I]);
    }
}

/** Sprite cache: each pose is rendered once. */
export function cached(cache, key, make) {
  let s = cache.get(key);
  if (s === undefined) { s = make(); cache.set(key, s); if (cache.size > 400) cache.delete(cache.keys().next().value); }
  return s;
}
