// Robot settings and recoloring. Every robot has a full set of design values (DEFAULTS in its file); a layer's
// parameters override a few of them. Colors are recolored a whole ramp at a time: hue turn, saturation scale and
// a lightness push, first per part (keys like "shellH") and then for the whole robot ("allH", "allS", "allL").

import { rgb, red, green, blue } from "./paint.js?v=b4d6b2eef7";

/** Settings object handed to a robot's draw: T.v = values, T.sig() = a key for caches. */
export function makeTune(defaults, over = {}) {
  const v = { ...defaults };
  for (const [k, x] of Object.entries(over)) if (k in defaults && x !== undefined) v[k] = x;
  const sig = JSON.stringify(v);
  return { v, sig: () => sig };
}

function toHsl(c) {
  const r = red(c) / 255, g = green(c) / 255, b = blue(c) / 255, mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
  if (d < 1e-6) return [0, 0, l];
  const s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn);
  const h = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s, l];
}
function fromHsl(h, s, l) {
  h = ((h % 360) + 360) % 360 / 360;
  if (s <= 0) return rgb(l * 255, l * 255, l * 255);
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 1 / 2 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return rgb(Math.round(f(h + 1 / 3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1 / 3) * 255));
}
/** A whole ramp: hue turned by h degrees, saturation times s, lightness pushed by l (-1..1, toward white / black). */
export function tintRamp(ramp, h = 0, s = 1, l = 0) {
  if (!h && s === 1 && !l) return ramp;
  return ramp.map((c) => {
    const [H, S, L] = toHsl(c);
    const L2 = l >= 0 ? L + (1 - L) * l : L * (1 + l);
    return fromHsl(H + h, Math.min(1, S * s), Math.max(0, Math.min(1, L2)));
  });
}
const tintOf = (v, key) => [v[key + "H"] ?? 0, (v[key + "S"] ?? 100) / 100, (v[key + "L"] ?? 0) / 100];
/** Per-part tint first, then the whole-robot tint. */
export const tint2 = (ramp, v, key) => tintRamp(key ? tintRamp(ramp, ...tintOf(v, key)) : ramp, ...tintOf(v, "all"));
/** A material table recolored and with its grain scaled (keys: { material: tint prefix }). */
export function tuneMats(mats, v, keys) {
  const out = {};
  for (const [m, M] of Object.entries(mats)) out[m] = { ...M, ramp: tint2(M.ramp, v, keys[m]), grain: (M.grain ?? 0) * (v.grain ?? 100) / 100 };
  return out;
}
/** Color settings for each tint prefix: hue, saturation %, lightness. */
export const tintDefaults = (...keys) => Object.fromEntries(keys.flatMap((k) => [[k + "H", 0], [k + "S", 100], [k + "L", 0]]));

/** An action table { frames: [{ d: ms, ... }] } (looping) at ms milliseconds → frame index and ms into it. */
export function frameAt(frames, ms) {
  const total = frames.reduce((s, f) => s + f.d, 0);
  ms = ((ms % total) + total) % total;
  for (let i = 0; i < frames.length; i++) {
    if (ms < frames[i].d) return { i, ms };
    ms -= frames[i].d;
  }
  return { i: frames.length - 1, ms: frames[frames.length - 1].d };
}
