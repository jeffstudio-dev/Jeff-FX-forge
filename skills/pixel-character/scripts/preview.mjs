// Makes what you show to people.
//   node preview.mjs knight idle [small] [--up 10]     idle_small.png: the standing figure facing right and left, to approve the look
//   node preview.mjs knight page                       preview.html: one file with every action, size, direction and frame
//   node preview.mjs knight gif [small] [--up 4]       actions_small.gif: all actions at once (needs ffmpeg)
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { encodePNG } from "../../../tools/png.mjs";
import { role, frame, pack, box, crop, tile } from "./lib.mjs";
import { main } from "./pixels.mjs";

const PAPER = [188, 193, 202], FLOOR = [126, 133, 147];
const frames = (s, name, left) => s.fig.ACTIONS[name].poses.map((_, i) => frame(s, name, i, { left }));
const bytes = (px) => new Uint8ClampedArray(px.buffer);

function idle(dir, size, s, up = s.canvas[0] > 200 ? 5 : 10) {
  const [w, h] = s.canvas, F = [false, true].map((left) => frame(s, Object.keys(s.fig.ACTIONS)[0], 0, { left })), b = box(F, w, h, 6);
  b[3] = Math.min(h - 1, s.origin[1] + 4);
  console.log(tile(path.join(dir, `idle_${size}.png`), F.map((C) => ({ ...crop(C, w, b), ground: s.origin[1] - b[1] })), up, 2, PAPER));
}
/** 128 frames at 25 a second. Loops are fitted to whole rounds so the GIF closes; one-shots play twice. */
function gif(dir, size, s, up = s.canvas[0] > 200 ? 2 : 4) {
  const names = Object.keys(s.fig.ACTIONS), [w, h] = s.canvas, all = names.map((n) => frames(s, n)), b = box(all.flat(), w, h, 3);
  const bw = (b[2] - b[0] + 1) * up, bh = (b[3] - b[1] + 1) * up, gap = 8, cols = Math.min(3, names.length), N = 128, rate = 25, secs = N / rate;
  const even = (v) => (v + 1) & ~1, W = even(cols * (bw + gap) + gap), H = even(Math.ceil(names.length / cols) * (bh + gap) + gap);
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "gif-")), out = path.join(dir, `actions_${size}.gif`);
  for (let t = 0; t < N; t++) {
    const px = new Uint32Array(W * H).fill(pack([240, 241, 244]));
    names.forEach((name, k) => {
      const A = s.fig.ACTIONS[name], n = A.poses.length, rounds = Math.max(1, Math.round((secs * A.fps) / n));
      const i = A.loop ? Math.floor((t / N) * rounds * n + 1e-6) % n : Math.min(n - 1, Math.floor(((t / rate) % (secs / 2)) * A.fps));
      const X = gap + (k % cols) * (bw + gap), Y = gap + ((k / cols) | 0) * (bh + gap);
      for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
        const row = ((y / up) | 0) + b[1], v = all[k][i][row * w + ((x / up) | 0) + b[0]];
        px[(Y + y) * W + X + x] = v || pack(row >= s.origin[1] ? FLOOR : PAPER);
      }
    });
    fs.writeFileSync(path.join(tmp, `${String(t).padStart(3, "0")}.png`), encodePNG(W, H, bytes(px)));
  }
  const colors = "split[a][b];[a]palettegen=max_colors=256:reserve_transparent=0[p];[b][p]paletteuse=dither=none";
  execFileSync("ffmpeg", ["-v", "error", "-y", "-framerate", String(rate), "-i", path.join(tmp, "%03d.png"), "-vf", colors, "-loop", "0", out]);
  fs.rmSync(tmp, { recursive: true });
  console.log(out, `${W}×${H}`);
}
function page(dir, name, sizes) {
  const data = {};
  for (const [size, s] of sizes) {
    const [w, h] = s.canvas, first = frame(s, Object.keys(s.fig.ACTIONS)[0], 0);
    const d = (data[size] = { w, h, origin: s.origin, tall: s.origin[1] - box([first], w, h, 0)[1], actions: {} });
    for (const [id, A] of Object.entries(s.fig.ACTIONS)) { // a strip of frames, facing right on top and left below
      const n = A.poses.length, px = new Uint32Array(w * n * h * 2);
      [false, true].forEach((left, r) => frames(s, id, left).forEach((C, i) => {
        for (let y = 0; y < h; y++) px.set(C.subarray(y * w, y * w + w), (r * h + y) * w * n + i * w);
      }));
      const png = `data:image/png;base64,${Buffer.from(encodePNG(w * n, h * 2, bytes(px))).toString("base64")}`;
      d.actions[id] = { n, cycle: A.cycle ?? n, fps: A.fps, loop: !!A.loop, stay: !!A.stay, step: A.step ?? 0, zh: A.name ?? id, en: A.name_en ?? id, png };
    }
  }
  const read = (f) => fs.readFileSync(new URL(f, import.meta.url), "utf8"), out = path.join(dir, "preview.html");
  const room = read("../../../src/stage/training_room.js").replace(/^export /gm, "");
  const html = read("../assets/preview.html").replaceAll("__NAME__", () => name);
  fs.writeFileSync(out, html.replace("/*ROOM*/", () => room).replace("/*DATA*/ null", () => JSON.stringify(data)));
  console.log(out, `${(fs.statSync(out).size / 1e6).toFixed(1)} MB`);
}

await main(import.meta.url, async ({ rest, option }) => {
  const up = option("--up"), [dir, what, only] = rest;
  if (!["idle", "page", "gif"].includes(what)) return "usage";
  const R = await role(dir), sizes = Object.entries(R.sizes).filter(([n, s]) => s.fig && (!only || n === only));
  const errors = Object.values(R.sizes).flatMap((s) => (s.error ? [s.error.message] : []));
  if (!sizes.length) throw new Error(`nothing to draw yet${errors.length ? `: ${errors.join("; ")}` : ", run trace.mjs first"}`);
  if (what === "page") return page(dir, R.name, sizes);
  for (const [size, s] of sizes) (what === "idle" ? idle : gif)(dir, size, s, up && +up);
});
