// Export an effect as a sprite sheet (PNG + Aseprite-style JSON) or as separate frames.
//
//   node tools/render.mjs <id> [--out dir] [--seed n] [--scale k] [--cols n] [--frames] [--flip]
//   node tools/render.mjs --list
//
// The JSON follows Aseprite's "hash" export (frames with duration in ms) and adds meta.jeff_fx with fps, loop,
// frame size and the pivot (the effect's origin), so Phaser's atlas loader and Godot / Unity importers can read it.

import fs from "node:fs";
import path from "node:path";
import { list, get, renderAll } from "../src/index.js";
import { encodePNG } from "./png.mjs";

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name, def) => {
  const i = args.indexOf(name);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : def;
};

if (flag("--list") || !args.length || args[0].startsWith("--")) {
  for (const e of list()) console.log(`${e.id.padEnd(20)} ${e.category.padEnd(10)} ${e.name_en} · ${e.name}`);
  if (!flag("--list")) console.log("\nusage: node tools/render.mjs <id> [--out dir] [--seed n] [--scale k] [--cols n] [--frames] [--flip]");
  process.exit(0);
}

const id = args[0];
const preset = get(id);
const globals = {};
if (opt("--seed")) globals.seed = Number(opt("--seed"));
if (opt("--scale")) globals.size_scale = Number(opt("--scale"));
if (flag("--flip")) globals.flip_h = true;
const out = opt("--out", path.join("out", id));
fs.mkdirSync(out, { recursive: true });
const r = renderAll(preset, { globals });
const n = r.frames.length;

if (flag("--frames")) {
  r.frames.forEach((px, i) => fs.writeFileSync(path.join(out, `${id}_${String(i).padStart(3, "0")}.png`), encodePNG(r.w, r.h, px)));
  console.log(`${n} frames → ${out}/`);
  process.exit(0);
}

const cols = Math.max(1, Math.min(n, Number(opt("--cols", Math.ceil(Math.sqrt(n))))));
const rows = Math.ceil(n / cols);
const W = cols * r.w, H = rows * r.h;
const sheet = new Uint8ClampedArray(W * H * 4);
const frames = {};
for (let i = 0; i < n; i++) {
  const fx = (i % cols) * r.w, fy = Math.floor(i / cols) * r.h;
  for (let y = 0; y < r.h; y++) sheet.set(r.frames[i].subarray(y * r.w * 4, (y + 1) * r.w * 4), ((fy + y) * W + fx) * 4);
  frames[`${id} ${i}`] = {
    frame: { x: fx, y: fy, w: r.w, h: r.h },
    rotated: false, trimmed: false,
    spriteSourceSize: { x: 0, y: 0, w: r.w, h: r.h },
    sourceSize: { w: r.w, h: r.h },
    duration: Math.round((1000 * r.durations[i]) / r.fps),
  };
}
const json = {
  frames,
  meta: {
    app: "https://github.com/jeffstudio-dev/Jeff-FX-forge",
    image: `${id}.png`, format: "RGBA8888", size: { w: W, h: H }, scale: "1",
    frameTags: [{ name: id, from: 0, to: n - 1, direction: "forward" }],
    jeff_fx: {
      id, name: preset.name, name_en: preset.name_en, fps: r.fps, loop: r.loop, frames: n,
      frame_size: { w: r.w, h: r.h }, columns: cols,
      pivot: { x: r.origin[0], y: r.origin[1] }, pivot_normalized: { x: r.origin[0] / r.w, y: r.origin[1] / r.h },
    },
  },
};
fs.writeFileSync(path.join(out, `${id}.png`), encodePNG(W, H, sheet));
fs.writeFileSync(path.join(out, `${id}.json`), JSON.stringify(json, null, 2));
console.log(`${id}: ${n} frames ${r.w}×${r.h} → ${out}/${id}.png (${cols}×${rows}) + ${id}.json`);
