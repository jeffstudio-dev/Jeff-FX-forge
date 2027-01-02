// Shrinks a picture made of big square blocks to one pixel per block. Finds the block size and where the grid starts, takes the
// median color of the middle of every block, and makes alpha either 0 or 255.
//   node snap.mjs in.png out.png --raw              every block keeps its own color; trace.mjs sorts the colors out later
//   node snap.mjs in.png out.png [--colors 40]      merges them into a small palette instead
//   --cell 16     the block size, if it is found wrong
//   --key ff00ff  cut out a background of this color (for pictures without transparency)
//   --up 8        also writes out@8x.png for looking at; 0 = don't
import fs from "node:fs";
import { encodePNG } from "../../../tools/png.mjs";
import { decodePNG, lab, distance, main } from "./pixels.mjs";

/** Neighbouring columns (rows) that differ a lot are probably block edges: which period and phase fit those edges best? */
function findGrid({ W, H, px }, vertical, fixed) {
  const n = vertical ? H : W, m = vertical ? W : H, edge = new Float64Array(n), back = (vertical ? W : 1) * 4;
  let total = 0;
  for (let a = 1; a < n; a++) {
    for (let k = 3; k < m; k += 5) {
      const i = (vertical ? a * W + k : k * W + a) * 4, j = i - back, clear = (px[i + 3] < 128) + (px[j + 3] < 128);
      if (clear === 2) continue;
      const d = clear ? 200 : Math.abs(px[i] - px[j]) + Math.abs(px[i + 1] - px[j + 1]) + Math.abs(px[i + 2] - px[j + 2]);
      if (d > 50) edge[a] += d;
    }
    total += edge[a];
  }
  const test = (period) => {
    let re = 0, im = 0;
    for (let a = 1; a < n; a++) if (edge[a]) {
      const t = (2 * Math.PI * a) / period;
      re += edge[a] * Math.cos(t);
      im += edge[a] * Math.sin(t);
    }
    return { period, fit: Math.hypot(re, im) / total, start: (((Math.atan2(im, re) / (2 * Math.PI)) * period) % period + period) % period };
  };
  if (fixed) return test(fixed);
  const all = [];
  for (let period = 7; period < 48; period += 0.02) all.push(test(period));
  all.sort((a, b) => b.fit - a.fit);
  // half of the true size fits almost as well, so a larger multiple wins when it is nearly as good
  const best = all[0], times = (q) => q.period / best.period;
  return all.find((q) => q.fit > best.fit * 0.9 && times(q) > 1.5 && Math.abs(times(q) - Math.round(times(q))) < 0.02) ?? best;
}
const median = (a) => a.sort((x, y) => x - y)[a.length >> 1];

/** { W, H, px } → { w, h, rgb: [r, g, b] or null per block, info } */
export function snap(img, { cell, key } = {}) {
  const { W, H, px } = img;
  if (key) {
    const K = [0, 2, 4].map((i) => parseInt(key.slice(i, i + 2), 16));
    for (let i = 0; i < px.length; i += 4) {
      const pink = Math.min(px[i], px[i + 2]) - px[i + 1];
      if (Math.hypot(px[i] - K[0], px[i + 1] - K[1], px[i + 2] - K[2]) < 110 || (pink > 120 && px[i + 1] < 90)) px[i + 3] = 0;
    }
  }
  let gx = findGrid(img, false, cell), gy = findGrid(img, true, cell);
  if (!cell && Math.abs(gx.period - gy.period) > 0.5) { // blocks are square: try the larger size for both, else the smaller
    const both = (p) => [findGrid(img, false, p), findGrid(img, true, p)], large = both(Math.max(gx.period, gy.period));
    [gx, gy] = Math.min(large[0].fit, large[1].fit) > 0.6 ? large : both(Math.min(gx.period, gy.period));
  }
  const P = cell ?? Math.round((gx.period + gy.period) * 50) / 100;
  const lines = (g, end) => { const a = []; for (let v = g.start - (g.start > P / 2 ? P : 0); v + P / 2 < end; v += P) a.push(v); return a; };
  const X = lines(gx, W), Y = lines(gy, H), w = X.length, h = Y.length, rgb = new Array(w * h).fill(null), inset = P * 0.28;
  let count = 0, noise = 0;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const c = [[], [], []], alpha = [];
    for (let v = Math.ceil(Y[y] + inset); v < Y[y] + P - inset; v++) for (let u = Math.ceil(X[x] + inset); u < X[x] + P - inset; u++) {
      if (u < 0 || v < 0 || u >= W || v >= H) continue;
      const i = (v * W + u) * 4;
      alpha.push(px[i + 3]);
      if (px[i + 3] > 127) c.forEach((list, k) => list.push(px[i + k]));
    }
    if (!alpha.length || median(alpha) < 128 || !c[0].length) continue;
    const mid = c.map((list) => median([...list]));
    rgb[y * w + x] = mid;
    count++;
    noise += c[0].reduce((s, _, i) => s + Math.hypot(...mid.map((m, k) => c[k][i] - m)), 0) / c[0].length;
  }
  const fit = +Math.min(gx.fit, gy.fit).toFixed(3), start = [+gx.start.toFixed(1), +gy.start.toFixed(1)];
  return { w, h, rgb, info: { cell: P, fit, start, size: [w, h], pixels: count, noise: +(noise / count).toFixed(1) } };
}

/** Merges the colors of a snapped picture into at most `max`: seeds by order of appearance, then repeated averaging. */
export function palette({ w, h, rgb }, max = 40) {
  const at = [...rgb.keys()].filter((i) => rgb[i]), L = new Map(at.map((i) => [i, lab(rgb[i])]));
  const closest = (list, i, limit = 9) => {
    let best = -1;
    list.forEach((l, k) => { const d = distance(l, L.get(i)); if (d < limit) { limit = d; best = k; } });
    return best;
  };
  const add = (group, i) => { group.n++; for (let k = 0; k < 3; k++) group.sum[k] += rgb[i][k]; };
  const average = (g) => g.sum.map((v) => v / g.n);
  let groups = [];
  for (let near = 0.022; ; near *= 1.12) {
    groups = [];
    for (const i of at) {
      let k = closest(groups.map((g) => g.lab), i, near);
      if (k < 0) k = groups.push({ n: 0, sum: [0, 0, 0] }) - 1;
      add(groups[k], i);
      groups[k].lab = lab(average(groups[k]));
    }
    if (groups.length <= max) break;
  }
  for (let round = 0; round < 8; round++) {
    const next = groups.map(() => ({ n: 0, sum: [0, 0, 0] })), labs = groups.map((g) => g.lab);
    for (const i of at) add(next[closest(labs, i)], i);
    groups = next.filter((g) => g.n).map((g) => ({ ...g, lab: lab(average(g)) }));
  }
  const pal = groups.map((g) => average(g).map(Math.round)), labs = pal.map(lab), map = new Array(w * h).fill(null);
  for (const i of at) map[i] = pal[closest(labs, i)];
  return map;
}
function toRGBA(w, h, rgb, up = 1, background) {
  const o = new Uint8ClampedArray(w * up * h * up * 4);
  for (let y = 0; y < h * up; y++) for (let x = 0; x < w * up; x++) {
    const c = rgb[((y / up) | 0) * w + ((x / up) | 0)] ?? background;
    if (c) o.set([...c, 255], (y * w * up + x) * 4);
  }
  return o;
}

await main(import.meta.url, ({ rest, flag, option }) => {
  const cell = option("--cell"), key = option("--key"), max = +option("--colors", 40), up = +option("--up", 8), raw = flag("--raw");
  const [src, out] = rest;
  if (!src || !out) return "usage";
  const S = snap(decodePNG(src), { cell: cell && +cell, key }), rgb = raw ? S.rgb : palette(S, max), { w, h, info } = S;
  if (!info.pixels) throw new Error("nothing but background in this picture");
  fs.writeFileSync(out, encodePNG(w, h, toRGBA(w, h, rgb)));
  if (up) fs.writeFileSync(out.replace(/\.png$/, `@${up}x.png`), encodePNG(w * up, h * up, toRGBA(w, h, rgb, up, [106, 111, 120])));
  const on = [...rgb.keys()].filter((i) => rgb[i]), xs = on.map((i) => i % w), ys = on.map((i) => (i / w) | 0);
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  const colors = new Set(on.map((i) => String(rgb[i]))).size;
  console.log(JSON.stringify({ ...info, colors, box, width: box[2] - box[0] + 1, height: box[3] - box[1] + 1 }));
  const note = (bad, text) => bad && console.log(`note: ${text}`);
  note(info.fit < 0.5, "no regular grid. This is probably a smooth illustration, not pixel art: have it drawn again, or try --cell");
  note(info.noise > 12, "blocks hold mixed colors, the block size may be wrong: try --cell");
  note(Math.abs(info.cell - Math.round(info.cell)) > 0.06, `the block size ${info.cell} is not whole, compare it with the one in the prompt`);
});
