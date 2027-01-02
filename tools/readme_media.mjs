// Draws the README animations into docs/readme/ (lossless animated WebP, packed by tools/pack_webp.py, needs Pillow):
//   cover.webp    — five effects in a bento grid, all looping on one 30 fps timeline
//   layers.webp   — Soaring Dragon taken apart: three groups of layers, then the whole effect
//   fx/<id>.webp  — one effect per file for the effect-library table
//   fx/robots.webp — the four robots side by side
//   fx/figures.webp — Lili: four actions in the big size, four in the small one
// Everything is drawn on the dark stage at 2× (one effect pixel = 2, 3 or 4 image pixels), so it stays sharp on GitHub.
//
//   node tools/readme_media.mjs            (PYTHON=/path/to/python3 to pick the interpreter)
//   node tools/readme_media.mjs robots     only some of them: cover, layers, library, robots, figures

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { get, renderAll, renderDemo, hasDemo } from "../src/index.js";

const root = path.resolve(path.dirname(decodeURIComponent(new URL(import.meta.url).pathname)), "..");
const out = path.join(root, "docs", "readme");
const python = process.env.PYTHON || "python3";
const STAGE = [0x1b, 0x19, 0x22];
const LIME = [0xd9, 0xf4, 0x5f];
const HOLD = 500; // ms a one-shot rests on its last frame before looping (same as the showcase)
const ONLY = process.argv.slice(2);
const want = (part) => !ONLY.length || ONLY.includes(part);

// ------------------------------------------------------------------ sources
// An effect (or a preset object) as frames + milliseconds; effects with a demo staging are played by the hero.
function source(effect, { demo = true, hold = HOLD } = {}) {
  const id = typeof effect === "string" ? effect : effect.id;
  if (demo && typeof effect === "string" && hasDemo(id)) {
    const d = renderDemo(id);
    const ms = d.ms.slice();
    ms[ms.length - 1] += hold;
    return { frames: d.frames, w: d.w, h: d.h, ms };
  }
  const r = renderAll(effect);
  const ms = [];
  let acc = 0, prev = 0;
  for (const d of r.durations) { acc += (1000 * d) / r.fps; const t = Math.round(acc); ms.push(Math.max(t - prev, 10)); prev = t; }
  if (!r.loop) ms[ms.length - 1] += hold;
  return { frames: r.frames, w: r.w, h: r.h, ms };
}

// Smallest rectangle holding every visible pixel of every frame: [x, y, w, h].
function bbox({ frames, w, h }) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (const f of frames) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (f[(y * w + x) * 4 + 3] === 0) continue;
    if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
  }
  return [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}

// ------------------------------------------------------------------ drawing
class Canvas {
  constructor(w, h) { this.w = w; this.h = h; this.px = new Uint8ClampedArray(w * h * 4); }
  rect(x, y, w, h, rgb, a = 255) {
    for (let j = Math.max(0, y); j < Math.min(this.h, y + h); j++) for (let i = Math.max(0, x); i < Math.min(this.w, x + w); i++) this.px.set([...rgb, a], (j * this.w + i) * 4);
  }
  // A stage panel with stepped (pixel) corners; the rest stays transparent.
  panel(x, y, w, h) {
    const steps = [6, 4, 2, 2, 1, 1]; // inset per row at the corners, in image pixels ×2
    this.rect(x, y, w, h, STAGE);
    steps.forEach((inset, row) => {
      for (const yy of [y + row * 2, y + row * 2 + 1, y + h - 1 - row * 2, y + h - 2 - row * 2]) {
        this.rect(x, yy, inset * 2, 1, [0, 0, 0], 0);
        this.rect(x + w - inset * 2, yy, inset * 2, 1, [0, 0, 0], 0);
      }
    });
  }
  // Blend one effect frame (crop window cx, cy, cw, ch of the source) scaled by p into the clip rectangle, centred.
  blit(frame, sw, [cx, cy, cw, ch], p, clip) {
    const [X, Y, W, H] = clip;
    const dx = X + ((W - cw * p) >> 1), dy = Y + ((H - ch * p) >> 1);
    for (let sy = cy; sy < cy + ch; sy++) for (let sx = cx; sx < cx + cw; sx++) {
      const si = (sy * sw + sx) * 4, a = frame[si + 3] / 255;
      if (a === 0) continue;
      for (let j = 0; j < p; j++) for (let i = 0; i < p; i++) {
        const x = dx + (sx - cx) * p + i, y = dy + (sy - cy) * p + j;
        if (x < X || y < Y || x >= X + W || y >= Y + H) continue;
        const di = (y * this.w + x) * 4;
        for (let c = 0; c < 3; c++) this.px[di + c] = frame[si + c] * a + this.px[di + c] * (1 - a);
      }
    }
  }
  copy() { return this.px.slice(); }
}

// The frame of a source shown at time t (ms) when it repeats k times in a loop of T ms, started `offset` ms early.
function frameAt(src, t, T, k, offset) {
  const period = T / k;
  const len = src.ms.reduce((a, b) => a + b, 0);
  let u = (((t + offset) % period) + period) % period;
  if (u >= len) return src.frames.length - 1; // resting on the last frame until the next repeat
  for (let i = 0; i < src.ms.length; i++) { if (u < src.ms[i]) return i; u -= src.ms[i]; }
  return src.frames.length - 1;
}

// Visible pixels (alpha ≥ 128) per frame, and which frames count as busy: at least 15 % of the effect's fullest frame.
const opaque = (src) => src.frames.map((f) => { let n = 0; for (let i = 3; i < f.length; i += 4) if (f[i] >= 128) n++; return n; });
function busy(src) {
  const n = opaque(src), max = Math.max(...n);
  return n.map((c) => (c >= 0.15 * max ? 1 : 0));
}

// Start offsets for the panels of a sheet, tried every 200 ms: every panel shows something on the first frame (that is
// what a still preview shows), and the quiet moments of different panels fall apart, so as many panels as possible are
// busy on every frame.
function staggered(cells, T, fps = 30, step = 200) {
  const n = Math.round((T * fps) / 1000);
  const choices = cells.map((c) => {
    const mask = busy(c.src), k = c.k ?? 1, list = [];
    for (let o = 0; o < T / k; o += step) {
      const row = Array.from({ length: n }, (_, f) => mask[frameAt(c.src, (f * 1000) / fps, T, k, o)]);
      if (row[0]) list.push({ o, row });
    }
    return list;
  });
  const count = new Array(n).fill(0);
  let best = null;
  (function pick(i, chosen) {
    if (i === cells.length) {
      const min = Math.min(...count), atMin = count.filter((c) => c === min).length;
      if (!best || min > best.min || (min === best.min && atMin < best.atMin)) best = { min, atMin, offsets: chosen.slice() };
      return;
    }
    for (const { o, row } of choices[i]) {
      row.forEach((b, f) => (count[f] += b));
      pick(i + 1, [...chosen, o]);
      row.forEach((b, f) => (count[f] -= b));
    }
  })(0, []);
  cells.forEach((c, i) => (c.offset = best.offsets[i]));
  console.log(`  offsets ${best.offsets.join(", ")} ms; at least ${best.min} of ${cells.length} panels busy on every frame`);
}

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "jeff-fx-readme-"));
function pack(name, frames, w, h, ms) {
  const raw = path.join(tmp, "frames.rgba");
  fs.writeFileSync(raw, Buffer.concat(frames.map((f) => Buffer.from(f.buffer, f.byteOffset, f.byteLength))));
  const file = path.join(out, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  execFileSync(python, [path.join(root, "tools/pack_webp.py"), raw, String(w), String(h), JSON.stringify(ms), file]);
  console.log(`docs/readme/${name}`.padEnd(36), `${w}×${h}`, `${frames.length} frames`, `${(fs.statSync(file).size / 1024).toFixed(0)} KB`);
}

// A sheet of panels on one timeline: 30 fps for T ms. Each cell: { rect, src, crop, p, k, offset }.
function sheet(name, W, H, cells, T, decorate) {
  const fps = 30, n = Math.round((T * fps) / 1000);
  const bg = new Canvas(W, H);
  for (const c of cells) bg.panel(...c.rect);
  decorate?.(bg);
  const frames = [], ms = [];
  let prev = 0;
  for (let f = 0; f < n; f++) {
    const t = (f * 1000) / fps;
    const cv = new Canvas(W, H);
    cv.px.set(bg.px);
    for (const c of cells) cv.blit(c.src.frames[frameAt(c.src, t, T, c.k ?? 1, c.offset ?? 0)], c.src.w, c.crop, c.p, c.rect);
    frames.push(cv.copy());
    const end = Math.round(((f + 1) * 1000) / fps);
    ms.push(end - prev);
    prev = end;
  }
  pack(name, frames, W, H, ms);
}

// ------------------------------------------------------------------ cover
// Logical layout 880 × 472 (two rows of 232, 8 px gaps), drawn at 2×. One 3.4 s loop: the shared loop is the pause after
// each one-shot, and the start offsets keep the quiet moments of different panels apart.
if (want("cover")) {
  const S = 2, G = 8 * S, RH = 232 * S;
  const row = (y, widths) => { let x = 0; return widths.map((w) => { const r = [x, y, w * S, RH]; x += w * S + G; return r; }); };
  const [r1a, r1b, r1c] = row(0, [280, 440, 144]);
  const [r2a, r2b] = row(RH + G, [436, 436]);
  const cell = (rect, effect, p, k = 1) => { const src = source(effect, { hold: 0 }); return { rect, src, crop: bbox(src), p, k }; };
  const cells = [
    cell(r1a, "flying_dragon", 2),
    cell(r1b, "grenade_blaze", 2, 2),
    cell(r1c, "firework_heart", 2),
    cell(r2a, "lightning_lunge", 3),
    cell(r2b, "gatling_storm", 2),
  ];
  staggered(cells, 3400);
  sheet("cover.webp", 880 * S, 2 * RH + G, cells, 3400);
}

// ------------------------------------------------------------------ layers
// Soaring Dragon's twelve layers in three groups (summoning circle, aura and rising air · the dragon · the impact), then all of them.
if (want("layers")) {
  const S = 2, PW = 200 * S, PH = 216 * S, SYM = 24 * S;
  const preset = get("flying_dragon");
  const only = (keep) => { const p = structuredClone(preset); p.layers.forEach((l, i) => (l.enabled = keep.includes(i))); return source(p, { demo: false }); };
  const groups = [only([0, 1, 2, 3]), only([4]), only([5, 6, 7, 8, 9, 10, 11]), source(preset, { demo: false })];
  const [bx, by, bw, bh] = bbox(groups[3]);
  const crop = [bx + ((bw - 200) >> 1), by, 200, bh]; // the wide shockwave may leave the panel at the sides
  const cells = groups.map((src, i) => ({ rect: [i * (PW + SYM), 0, PW, PH], src, crop, p: S }));
  const W = 4 * PW + 3 * SYM;
  const T = groups[3].ms.reduce((a, b) => a + b, 0);
  // start where the most panels show something (a still preview shows the first frame)
  const masks = groups.map(busy);
  let start = 0, most = -1;
  for (let o = 0; o < T; o += 1000 / 30) {
    const shown = groups.reduce((a, g, i) => a + masks[i][frameAt(g, 0, T, 1, o)], 0);
    if (shown > most) { most = shown; start = o; }
  }
  cells.forEach((c) => (c.offset = start));
  sheet("layers.webp", W, PH, cells, T, (cv) => {
    // "+" "+" "=" between the panels, in pixel blocks
    const cx = (i) => i * (PW + SYM) + PW + (SYM >> 1), cy = PH >> 1, u = 4;
    for (const i of [0, 1]) { cv.rect(cx(i) - 4 * u, cy - u, 8 * u, 2 * u, LIME); cv.rect(cx(i) - u, cy - 4 * u, 2 * u, 8 * u, LIME); }
    cv.rect(cx(2) - 4 * u, cy - 3 * u, 8 * u, 2 * u, LIME);
    cv.rect(cx(2) - 4 * u, cy + u, 8 * u, 2 * u, LIME);
  });
}

// ------------------------------------------------------------------ effect library
// One file per effect, native timing, 430 × 256 logical. Scale: the largest of 2, 3 or 4 image pixels per effect pixel that fits.
// Each animation starts at its fullest frame, so a still preview never shows an empty stage (like the showcase hero cards).
const LIBRARY = ["double_dragon", "dragon_claw", "wind_blade_orb", "taiji_formation", "grenade_frost", "grenade_thunder", "firework_willow", "firework_saturn"];
for (const id of want("library") ? LIBRARY : []) {
  const W = 430 * 2, H = 256 * 2, PAD = 12;
  const src = source(id);
  const crop = bbox(src);
  let p = 2;
  while (p < 4 && crop[2] * (p + 1) <= W - 2 * PAD && crop[3] * (p + 1) <= H - 2 * PAD) p++;
  const bg = new Canvas(W, H);
  bg.panel(0, 0, W, H);
  const n = opaque(src), peak = n.indexOf(Math.max(...n));
  const rot = (a) => a.slice(peak).concat(a.slice(0, peak));
  const frames = rot(src.frames).map((f) => { const cv = new Canvas(W, H); cv.px.set(bg.px); cv.blit(f, src.w, crop, p, [0, 0, W, H]); return cv.px; });
  pack(`fx/${id}.webp`, frames, W, H, rot(src.ms));
}

// ------------------------------------------------------------------ robots
// Boxy, Bean, Buzz and Beep side by side at 4×, 860 × 200 logical. Their loops last 600, 600, 1800 and 1440 ms, so one
// 7.2 s timeline holds a whole number of each.
if (want("robots")) {
  const S = 2, G = 8 * S, CW = 209 * S, CH = 200 * S, T = 7200;
  const cells = ["robot_boxy", "robot_bean", "robot_buzz", "robot_beep"].map((id, i) => {
    const src = source(id), len = src.ms.reduce((a, b) => a + b, 0);
    return { rect: [i * (CW + G), 0, CW, CH], src, crop: bbox(src), p: 4, k: Math.round(T / len) };
  });
  sheet("fx/robots.webp", 4 * CW + 3 * G, CH, cells, T);
}

// ------------------------------------------------------------------ figures
// Lili at 3×, 860 logical pixels wide: the big size in the top row, the small one below, on one 4.8 s timeline. A loop is
// stretched by a few percent where needed, so a whole number of rounds fits.
if (want("figures")) {
  const S = 2, G = 8 * S, CW = 209 * S, T = 4800, H1 = 200 * S, H2 = 116 * S;
  const cell = (id, i, y, h, k) => {
    const src = source(id, { hold: 0 }), len = src.ms.reduce((a, b) => a + b, 0);
    if (get(id).globals.loop) src.ms = src.ms.map((m) => (m * T) / k / len);
    return { rect: [i * (CW + G), y, CW, h], src, crop: bbox(src), p: 3, k };
  };
  const cells = [
    ...[["lili_big_idle", 1], ["lili_big_walk", 2], ["lili_big_run", 2], ["lili_big_cast", 2]].map(([id, k], i) => cell(id, i, 0, H1, k)),
    ...[["lili_jump", 3], ["lili_attack", 3], ["lili_cheer", 2], ["lili_down", 2]].map(([id, k], i) => cell(id, i, H1 + G, H2, k)),
  ];
  sheet("fx/figures.webp", 4 * CW + 3 * G, H1 + G + H2, cells, T);
}

fs.rmSync(tmp, { recursive: true, force: true });
