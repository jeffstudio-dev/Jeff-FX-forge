// Reads a character folder, draws single frames, and writes the pictures the other scripts show.
//   knight/  role.mjs (setup)  actions.mjs (one pose per frame)  gemini/ (original pictures)
//            small/, big/: pixels.png + parts.txt → art.mjs,  poses/*.txt + eyes.txt → moves.mjs
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { encodePNG } from "../../../tools/png.mjs";
import { actor } from "../../../src/figures/actor.js";
import { decodePNG } from "./pixels.mjs";

const load = async (f) => (fs.existsSync(f) ? import(`${pathToFileURL(path.resolve(f)).href}?t=${fs.statSync(f).mtimeMs}`) : null);

/** The drawings this pose needs that the pose sheets don't have yet. */
function lacks(P, M) {
  const still = !P.key && !P.legs && P.run === undefined && !P.near && !P.far && !P.lean && !P.weapon;
  if (still) return [];
  if (!M) return ["every pose sheet"];
  const no = [], need = (have, what) => { if (!have) no.push(what); };
  if (P.key) need(M.keys?.[P.key], `body ${P.key}`);
  if (P.run !== undefined) need(M.run?.[P.run], `run ${P.run}`);
  if (P.walk !== undefined && M.walk) need(M.walk[P.walk], `walk ${P.walk}`);
  if (!P.key && P.run === undefined) for (const side of ["near", "far"]) need(M[side]?.[P[side] ?? "rest"], `${side} arm ${P[side] ?? "rest"}`);
  for (const [phase] of Object.values(P.legs ?? {})) need(M.legs?.[phase], `leg ${phase}`);
  return no;
}
/**
 * → { dir, name, sizes: { small: { dir, size, cfg, art, moves, fig, canvas, origin, skipped, error } } }
 * A size that hasn't been traced yet only has dir and cfg. Actions whose drawings are missing are left out and named in `skipped`.
 */
export async function role(dir) {
  const R = await load(path.join(dir, "role.mjs")), A = await load(path.join(dir, "actions.mjs"));
  if (!R) throw new Error(`${dir} has no role.mjs: start with node new.mjs ${dir} Name`);
  const out = { dir, name: R.default.name, sizes: {} };
  for (const [size, cfg] of Object.entries(R.default.sizes)) {
    const folder = path.join(dir, size), s = (out.sizes[size] = { dir: folder, size, cfg, canvas: cfg.canvas, origin: cfg.origin });
    s.art = (await load(path.join(folder, "art.mjs")))?.default;
    s.moves = (await load(path.join(folder, "moves.mjs")))?.default;
    if (!s.art) continue;
    const ready = {};
    for (const [name, a] of Object.entries(A?.actions(size) ?? {})) {
      const no = [...new Set(a.poses.flatMap((P) => lacks(P, s.moves)))];
      if (no.length) (s.skipped ??= []).push(`${name} (needs ${no.slice(0, 6).join(", ")}${no.length > 6 ? ", ..." : ""})`);
      else ready[name] = a;
    }
    try { s.fig = actor({ ...cfg, art: s.art, moves: s.moves ?? {}, actions: ready }); } catch (e) { s.error = e; }
  }
  return out;
}
/** One frame as a Uint32Array (0xAABBGGRR, 0 = clear); `lost` counts the pixels that fell off the canvas. */
export function frame(s, action, i, { left = false } = {}) {
  const [w, h] = s.canvas, [ox, oy] = s.origin, C = new Uint32Array(w * h);
  C.lost = 0;
  s.fig.draw((x, y, c) => {
    const X = ox + x, Y = oy + y;
    if (X < 0 || Y < 0 || X >= w || Y >= h) C.lost++;
    else C[Y * w + (left ? w - 1 - X : X)] = c;
  }, action, i);
  return C;
}
export const rgb = (v) => [v & 255, (v >> 8) & 255, (v >> 16) & 255];
export const pack = ([r, g, b]) => ((255 << 24) | (b << 16) | (g << 8) | r) >>> 0;
export function photo(file) {
  const { W: w, H: h, px } = decodePNG(file), C = new Uint32Array(w * h);
  for (let i = 0; i < w * h; i++) if (px[i * 4 + 3] > 127) C[i] = pack(px.subarray(i * 4, i * 4 + 3));
  return { w, h, C };
}

/** The range that holds something in any of the frames: [x0, y0, x1, y1] */
export function box(frames, w, h, pad = 2) {
  let [x0, y0, x1, y1] = [w, h, -1, -1];
  for (const C of frames) C.forEach((v, i) => {
    if (!v) return;
    const x = i % w, y = (i / w) | 0;
    [x0, y0, x1, y1] = [Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)];
  });
  return [Math.max(0, x0 - pad), Math.max(0, y0 - pad), Math.min(w - 1, x1 + pad), Math.min(h - 1, y1 + pad)];
}
export function crop(C, w, [x0, y0, x1, y1]) {
  const W = x1 - x0 + 1, H = y1 - y0 + 1, o = new Uint32Array(W * H);
  for (let y = 0; y < H; y++) o.set(C.subarray((y0 + y) * w + x0, (y0 + y) * w + x0 + W), y * W);
  return { w: W, h: H, C: o };
}

const DIGITS = {
  0: "111101101101111", 1: "010110010010111", 2: "111001111100111", 3: "111001111001111", 4: "101101111001001", 5: "111100111001111",
  6: "111100111101111", 7: "111001001010010", 8: "111101111101111", 9: "111101111001111", "-": "000000111000000",
};
/** Enlarged pictures with a ruler: a faint line and a number every 5 pixels. list: [{ w, h, C, x0, y0 }], x0 and y0 of the top left. */
export function ruler(file, list, up = 10, cols = list.length) {
  const M = 26, cw = Math.max(...list.map((f) => f.w)) * up + M, ch = Math.max(...list.map((f) => f.h)) * up + M;
  const W = cols * cw + 4, H = Math.ceil(list.length / cols) * ch + 4, d = new Uint8ClampedArray(W * H * 4).fill(255);
  const dot = (x, y, c) => { if (x >= 0 && y >= 0 && x < W && y < H) d.set(c, (y * W + x) * 4); };
  const number = (n, x, y) => [...String(n)].forEach((c, i) => [...DIGITS[c]].forEach((bit, k) => {
    if (bit === "1") dot(x + i * 4 + (k % 3), y + ((k / 3) | 0), [20, 20, 30]);
  }));
  list.forEach((f, n) => {
    const X = (n % cols) * cw + M, Y = ((n / cols) | 0) * ch + M, x0 = f.x0 ?? 0, y0 = f.y0 ?? 0;
    for (let y = 0; y < f.h * up; y++) for (let x = 0; x < f.w * up; x++) {
      const px = (x / up) | 0, py = (y / up) | 0, v = f.C[py * f.w + px], c = v ? rgb(v) : [150, 156, 168];
      const line = (y % up === 0 && (py + y0) % 5 === 0) || (x % up === 0 && (px + x0) % 5 === 0);
      dot(X + x, Y + y, line ? c.map((q) => q * 0.78) : c);
    }
    for (let x = Math.ceil(x0 / 5) * 5; x < x0 + f.w; x += 5) number(x, X + (x - x0) * up + 1, Y - 9);
    for (let y = Math.ceil(y0 / 5) * 5; y < y0 + f.h; y += 5) number(y, X - 22, Y + (y - y0) * up + 2);
  });
  fs.writeFileSync(file, encodePNG(W, H, d));
  return `${file} ${W}×${H}`;
}
/** Enlarged pictures side by side. list: [{ w, h, C, ground }], ground: the row of the floor line. */
export function tile(file, list, up, cols, background = [92, 98, 110]) {
  const cw = Math.max(...list.map((f) => f.w)) * up + 6, ch = Math.max(...list.map((f) => f.h)) * up + 6;
  const W = cols * cw, H = Math.ceil(list.length / cols) * ch, px = new Uint32Array(W * H).fill(pack(background)), floor = pack([66, 72, 84]);
  list.forEach((f, n) => {
    const X = (n % cols) * cw, Y = ((n / cols) | 0) * ch;
    for (let y = 0; y < f.h * up; y++) for (let x = 0; x < f.w * up; x++) {
      const row = (y / up) | 0, v = f.C[row * f.w + ((x / up) | 0)];
      if (v || row === f.ground) px[(Y + y) * W + X + x] = v || floor;
    }
  });
  fs.writeFileSync(file, encodePNG(W, H, new Uint8ClampedArray(px.buffer)));
  return `${file} ${W}×${H}`;
}
