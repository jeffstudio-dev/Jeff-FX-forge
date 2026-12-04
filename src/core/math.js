// Small math helpers with the exact semantics of the original engine code, so every effect
// renders the same pixels on every platform. Plain JS numbers are doubles; values that the
// original kept in single precision go through f32().

export const f32 = Math.fround;
export const PI = Math.PI;
export const TAU = Math.PI * 2;
export const DEG = Math.PI / 180;

export const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
export const minf = (a, b) => (a < b ? a : b);
export const maxf = (a, b) => (a > b ? a : b);
export const lerp = (a, b, w) => a + (b - a) * w;
export const floori = Math.floor;
export const ceili = Math.ceil;
export const trunc = Math.trunc;
export const degToRad = (d) => d * DEG;

// Round half away from zero (like C round()).
export function roundi(x) {
  const a = Math.abs(x);
  let r = Math.floor(a);
  if (a - r >= 0.5) r += 1;
  return x < 0 ? -r : r;
}

export function isEqualApprox(a, b) {
  if (a === b) return true;
  let tol = 0.00001 * Math.abs(a);
  if (tol < 0.00001) tol = 0.00001;
  return Math.abs(a - b) < tol;
}

export function smoothstep(from, to, s) {
  if (isEqualApprox(from, to)) {
    if (from <= to) return s <= from ? 0 : 1;
    return s <= to ? 1 : 0;
  }
  const t = clamp((s - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
}

export function fposmod(x, y) {
  let v = x % y;
  if ((v < 0 && y > 0) || (v > 0 && y < 0)) v += y;
  return v + 0;
}

export function posmod(a, b) {
  let c = a % b;
  if ((c < 0 && b > 0) || (c > 0 && b < 0)) c += b;
  return c;
}

export const snapped = (v, step) => (step !== 0 ? Math.floor(v / step + 0.5) * step : v);

// Integer division that truncates toward zero.
export const idiv = (a, b) => Math.trunc(a / b);

export const EASE_OPTIONS = [
  ["linear", "匀速", "Linear"], ["out_quad", "缓出", "Ease Out"], ["out_cubic", "强缓出", "Strong Ease Out"],
  ["out_expo", "爆发", "Burst"], ["in_quad", "缓入", "Ease In"], ["in_out", "缓入缓出", "Ease In Out"],
  ["out_back", "回弹", "Back"],
];

export function applyEase(id, x) {
  x = clamp(x, 0, 1);
  switch (id) {
    case "linear": return x;
    case "out_quad": return 1 - (1 - x) * (1 - x);
    case "out_cubic": { const k = 1 - x; return 1 - k * k * k; }
    case "out_expo": return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x);
    case "in_quad": return x * x;
    case "in_out": return x * x * (3 - 2 * x);
    case "out_back": { const c1 = 1.70158, k2 = x - 1; return 1 + (c1 + 1) * k2 * k2 * k2 + c1 * k2 * k2; }
  }
  return x;
}

const NOISE_FREQS = [2, 3, 5, 8, 13, 21];

// Periodic smooth noise of length n (wraps around), values 0..1.
export function periodicNoise(n, octaves, rng) {
  const out = new Float32Array(n);
  octaves = clamp(octaves, 1, NOISE_FREQS.length);
  const phases = new Float32Array(octaves);
  const amps = new Float32Array(octaves);
  for (let o = 0; o < octaves; o++) {
    phases[o] = rng.randf() * TAU;
    amps[o] = Math.pow(0.6, o);
  }
  let lo = Infinity, hi = -Infinity;
  for (let i = 0; i < n; i++) {
    const x = TAU * i / n;
    let s = 0;
    for (let o = 0; o < octaves; o++) s += amps[o] * Math.sin(NOISE_FREQS[o] * x + phases[o]);
    out[i] = s;
    lo = minf(lo, s);
    hi = maxf(hi, s);
  }
  const span = maxf(hi - lo, 0.0001);
  for (let i = 0; i < n; i++) out[i] = (out[i] - lo) / span;
  return out;
}

// ---- 2D vectors in single precision: [x, y] arrays, every component rounded to f32.
export const v2 = (x, y) => [f32(x), f32(y)];
export const v2add = (a, b) => [f32(a[0] + b[0]), f32(a[1] + b[1])];
export const v2sub = (a, b) => [f32(a[0] - b[0]), f32(a[1] - b[1])];
export const v2mul = (a, k) => { k = f32(k); return [f32(a[0] * k), f32(a[1] * k)]; };
export const v2div = (a, k) => { k = f32(k); return [f32(a[0] / k), f32(a[1] / k)]; };
export const v2mulv = (a, b) => [f32(a[0] * b[0]), f32(a[1] * b[1])];
export const v2neg = (a) => [-a[0], -a[1]];
export const v2dot = (a, b) => f32(f32(a[0] * b[0]) + f32(a[1] * b[1]));
export const v2cross = (a, b) => f32(f32(a[0] * b[1]) - f32(a[1] * b[0]));
export const v2lenSq = (a) => f32(f32(a[0] * a[0]) + f32(a[1] * a[1]));
export const v2len = (a) => f32(Math.sqrt(v2lenSq(a)));
export const v2dist = (a, b) => v2len(v2sub(a, b));
export const v2angle = (a) => f32(Math.atan2(a[1], a[0]));
export const v2angleToPoint = (a, b) => v2angle(v2sub(b, a));
export function v2fromAngle(ang) {
  ang = f32(ang);
  return [f32(Math.cos(ang)), f32(Math.sin(ang))];
}
export function v2rotated(a, by) {
  by = f32(by);
  const s = f32(Math.sin(by)), c = f32(Math.cos(by));
  return [f32(f32(a[0] * c) - f32(a[1] * s)), f32(f32(a[0] * s) + f32(a[1] * c))];
}
export function v2normalized(a) {
  const l = v2lenSq(a);
  if (l === 0) return [0, 0];
  const len = f32(Math.sqrt(l));
  return [f32(a[0] / len), f32(a[1] / len)];
}
export function v2lerp(a, b, w) {
  w = f32(w);
  return [f32(a[0] + f32(f32(b[0] - a[0]) * w)), f32(a[1] + f32(f32(b[1] - a[1]) * w))];
}
export const v2orthogonal = (a) => [a[1], -a[0]];
export const v2min = (a, b) => [minf(a[0], b[0]), minf(a[1], b[1])];
export const v2max = (a, b) => [maxf(a[0], b[0]), maxf(a[1], b[1])];
