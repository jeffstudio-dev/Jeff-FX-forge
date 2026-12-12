// Tileable value-noise table (SIZE × SIZE, values 0..1) for per-pixel lookups:
//   table[((y & MASK) << SHIFT) | (x & MASK)]
// Cached by seed and settings.

import { Rng } from "./rng.js?v=b4d6b2eef7";
import { clamp } from "./math.js?v=b4d6b2eef7";

export const SIZE = 128;
export const MASK = 127;
export const SHIFT = 7;
const CACHE_LIMIT = 32;
const cache = new Map();

// cell: size of the coarsest grid cell in pixels (must divide SIZE); octaves: number of layers (each half the cell, half the strength)
export function table(seed, cell = 16, octaves = 3) {
  const key = `${seed}_${cell}_${octaves}`;
  if (cache.has(key)) return cache.get(key);
  const rng = new Rng(seed);
  const out = new Float32Array(SIZE * SIZE);
  let amp = 1;
  let c = clamp(cell, 2, SIZE);
  for (let o = 0; o < octaves; o++) {
    const n = Math.max(Math.trunc(SIZE / c), 1);
    const lat = new Float32Array(n * n);
    for (let i = 0; i < n * n; i++) lat[i] = rng.randf();
    const invC = 1 / c;
    for (let y = 0; y < SIZE; y++) {
      const gy = y * invC;
      const y0 = Math.trunc(gy) % n, y1 = (y0 + 1) % n;
      let fy = gy - Math.floor(gy);
      fy = fy * fy * (3 - 2 * fy);
      const row = y * SIZE;
      for (let x = 0; x < SIZE; x++) {
        const gx = x * invC;
        const x0 = Math.trunc(gx) % n, x1 = (x0 + 1) % n;
        let fx = gx - Math.floor(gx);
        fx = fx * fx * (3 - 2 * fx);
        const top = lat[y0 * n + x0] + (lat[y0 * n + x1] - lat[y0 * n + x0]) * fx;
        const bottom = lat[y1 * n + x0] + (lat[y1 * n + x1] - lat[y1 * n + x0]) * fx;
        out[row + x] += (top + (bottom - top) * fy) * amp;
      }
    }
    amp *= 0.5;
    c = Math.max(Math.trunc(c / 2), 2);
  }
  let lo = Infinity, hi = -Infinity;
  for (const v of out) {
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  const span = Math.max(hi - lo, 0.0001);
  for (let i = 0; i < out.length; i++) out[i] = (out[i] - lo) / span;
  if (cache.size >= CACHE_LIMIT) cache.clear();
  cache.set(key, out);
  return out;
}
