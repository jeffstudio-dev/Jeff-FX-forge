// Straw target for the demo stage: a code-drawn scarecrow that reacts when hit.
// - leans back as if on a spring and swings a few times (upper rows shift more);
// - flashes white (two frames solid, one half);
// - takes the element's tint and fades it (fire chars, ice frosts and shivers, shadow purples, lightning flickers blue-white);
// - throws out a few straws that drift and vanish.
// Every reaction is computed from the time since each hit, so any moment can be drawn directly.
// The spring target follows pixelfx's src/core/act.js (MIT), which follows Hollow Crown (MIT); see NOTICE.md.

import { Rng } from "../core/rng.js?v=4f7e1c7b79";
import { roundi, smoothstep, clamp } from "../core/math.js?v=4f7e1c7b79";
import { Img, setPixel, hexColor, lerpColor } from "./image.js?v=4f7e1c7b79";

// the scarecrow (W × H, feet at the middle of the bottom row) and the canvas around it
export const W = 40;
export const H = 56;
export const MARGIN = 18;
export const CW = W + MARGIN * 2;
export const CH = H + MARGIN;
// spring: angular acceleration = -K·angle - D·angular velocity
const K = 60.0;
const D = 3.4;
// white flash: solid, then half (seconds)
const FLASH = 0.07;
const FLASH_TAIL = 0.05;
// element tints: color, strongest amount, fade time (seconds)
const SKINS = {
  fire: [hexColor("1a0c0e"), 0.7, 1.6],
  ice: [hexColor("a8e8ff"), 0.65, 1.4],
  shadow: [hexColor("3a1a70"), 0.5, 1.2],
  lightning: [hexColor("9ed8ff"), 0.6, 1.1],
};
const SHIVER = 0.45;
const STRAW_COLORS = ["f0d98a", "d2aa55", "d2aa55", "9a7a36", "9a7a36"].map(hexColor);
const WHITE = [1, 1, 1, 1];

let BASE = null; // float colors of the painted scarecrow, null where empty

// Draw the target at time `clock` (seconds) after the given hits [{ t, element, push, dir }] → Img (CW × CH)
export function drawTarget(clock, hits) {
  if (!BASE) BASE = paint();
  const img = new Img(CW, CH);
  const frame = Math.trunc(clock * 30.0);
  let lean = 0.0, flash = 0.0, skin = null, skinAmount = 0.0, shiver = 0;
  const wd = Math.sqrt(K - D * D * 0.25);
  for (const h of hits) {
    const age = clock - h.t;
    if (age < 0.0) continue;
    // damped swing after the push: lean the way the blow came, then settle
    lean += (h.push / wd) * Math.exp(-D * 0.5 * age) * Math.sin(wd * age) * h.dir;
    if (age < FLASH) flash = 1.0;
    else if (age < FLASH + FLASH_TAIL) flash = Math.max(flash, 0.5);
    const s = SKINS[h.element];
    if (s) {
      let k = s[1] * (1.0 - smoothstep(0.1, s[2], age));
      if (h.element === "lightning" && frame % 2 === 1) k *= 0.45; // electrocuted: flickers every other frame
      if (k > skinAmount) { skin = s[0]; skinAmount = k; }
    }
    if ((h.element === "ice" && age < SHIVER) || (h.element === "lightning" && age < SKINS.lightning[2])) {
      shiver = Math.trunc(age * 30.0) % 2 === 0 ? 1 : -1;
    }
  }
  lean = clamp(lean, -0.4, 0.42);
  const tanLean = Math.tan(lean);
  for (let r = 0; r < H; r++) {
    const shift = roundi((H - 1 - r) * tanLean * 0.8) + shiver;
    for (let x = 0; x < W; x++) {
      let c = BASE[r * W + x];
      if (!c) continue;
      if (skinAmount > 0.0) c = lerpColor(c, skin, skinAmount);
      if (flash > 0.0) c = lerpColor(c, WHITE, flash);
      const px = MARGIN + x + shift;
      if (px >= 0 && px < CW) setPixel(img, px, MARGIN + r, c);
    }
  }
  drawStraw(img, clock, hits);
  return img;
}

// a few straws per hit: most fly back and up the way the blow went, drift, flicker and vanish
function drawStraw(img, clock, hits) {
  for (let n = 0; n < hits.length; n++) {
    const h = hits[n];
    const age = clock - h.t - FLASH; // only after the flash (no yellow dots in the white silhouette)
    if (age < 0.0 || age > 1.3) continue;
    const rng = new Rng(9173 + n * 101);
    for (let k = 0; k < 9; k++) {
      const back = rng.randf() < 0.3;
      const vx = (back ? rng.randf_range(-50.0, -5.0) : rng.randf_range(10.0, 110.0)) * h.dir;
      const vy = rng.randf_range(-110.0, -20.0);
      const life = rng.randf_range(0.7, 1.3);
      const big = rng.randf() < 0.5;
      const x0 = W * 0.5 + rng.randf_range(-4.0, 4.0);
      const y0 = 27.0 + rng.randf_range(-4.0, 4.0);
      if (age > life) continue;
      // linear drag and a little gravity: straw is light, slows fast and drifts down
      const drag = 3.0;
      const fq = (1.0 - Math.exp(-drag * age)) / drag;
      const x = x0 + vx * fq + Math.sin(age * 9.0 + k) * 1.5;
      const y = y0 + vy * fq + (60.0 / drag) * (age - fq);
      const tone = STRAW_COLORS[Math.min(4, Math.trunc((age / life) * 5.0))];
      if (age > life * 0.7 && Math.trunc(age * 30.0 + k) % 2 === 0) continue;
      for (let i = 0; i < (big ? 2 : 1); i++) {
        const px = MARGIN + roundi(x) + i;
        const py = MARGIN + roundi(y);
        if (px >= 0 && px < CW && py >= 0 && py < CH) setPixel(img, px, py, tone);
      }
    }
  }
}

// ---------- the scarecrow: wooden post and arm bar, sack shirt with a red target ring, rope belt,
// sack head with stitched X eyes and a grin, straw hat

function paint() {
  const c = Object.fromEntries(Object.entries({
    wood: "724c2e", woodL: "a0703a", woodD: "4e331f",
    straw: "d2aa55", strawL: "f0d98a", strawD: "9a7a36",
    burlap: "b38b57", burlapL: "c9a26c", burlapD: "86643a", burlapDD: "6a4c2c",
    red: "9a2f3c", redL: "c4434f", patch: "6f7f52", patchD: "53603c",
    band: "8a2f2a", ink: "1e1420",
  }).map(([k, v]) => [k, hexColor(v)]));
  const img = new Img(W, H);
  const put = (x, y, col) => { if (x >= 0 && y >= 0 && x < W && y < H) setPixel(img, x, y, col); };
  const rect = (x, y, w, h, col) => { for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) put(x + i, y + j, col); };
  // post: from the feet up to the shoulders
  rect(18, 20, 4, 36, c.wood);
  rect(18, 20, 1, 36, c.woodL);
  rect(21, 20, 1, 36, c.woodD);
  for (const y of [30, 39, 47]) { put(19, y, c.woodD); put(20, y + 1, c.woodD); }
  // arm bar, straw sticking out of both ends
  rect(3, 22, 34, 3, c.wood);
  rect(3, 22, 34, 1, c.woodL);
  rect(3, 24, 34, 1, c.woodD);
  for (const side of [-1, 1]) {
    const bx = side < 0 ? 2 : 37;
    for (const d of [[0, -2, "strawL"], [0, -1, "straw"], [0, 0, "straw"], [0, 1, "straw"], [0, 2, "strawD"], [0, 3, "straw"],
      [side, -1, "strawL"], [side, 1, "straw"], [side, 3, "strawD"], [side * 2, 0, "straw"], [side * 2, 2, "strawL"], [side * 2, -2, "strawD"]]) {
      put(bx + d[0], 23 + d[1], c[d[2]]);
    }
  }
  // sack shirt: lit from the top left, darker right side and hem; weave
  rect(9, 19, 22, 23, c.burlap);
  rect(9, 19, 22, 1, c.burlapL);
  rect(9, 19, 1, 22, c.burlapL);
  rect(27, 20, 4, 22, c.burlapD);
  rect(9, 39, 22, 3, c.burlapD);
  for (let y = 21; y < 38; y += 3) for (let x = 11 + (y % 2); x < 27; x += 4) put(x, y, c.burlapD);
  // sleeves around the arm bar
  for (const side of [-1, 1]) {
    const sx = side < 0 ? 4 : 31;
    rect(sx, 21, 5, 5, c.burlap);
    rect(sx, 21, 5, 1, c.burlapL);
    rect(sx, 25, 5, 1, c.burlapD);
    put(sx + (side < 0 ? 4 : 0), 23, c.burlapDD);
  }
  // patch at the bottom right, dark stitches
  rect(23, 30, 6, 6, c.patch);
  rect(23, 35, 6, 1, c.patchD);
  for (let i = 23; i < 29; i += 2) { put(i, 29, c.ink); put(i + 1, 36, c.ink); }
  // red target ring on the chest
  for (let y = 20; y < 36; y++) {
    for (let x = 10; x < 28; x++) {
      const dx = x - 17.5, dy = y - 27.5;
      const d = Math.fround(Math.sqrt(dx * dx + dy * dy));
      if ((d > 4.2 && d < 5.6) || d < 1.9) put(x, y, x + y < 45 ? c.redL : c.red);
    }
  }
  // rope belt with a knot, straw under the hem
  for (let x = 9; x < 31; x++) {
    put(x, 37, x % 2 === 1 ? c.strawL : c.straw);
    put(x, 38, x % 2 === 1 ? c.strawD : c.burlapD);
  }
  rect(14, 37, 2, 3, c.straw);
  put(13, 40, c.strawD);
  put(16, 41, c.strawD);
  for (const d of [[10, 42, "straw"], [11, 43, "strawL"], [13, 42, "straw"], [14, 44, "strawD"], [16, 42, "strawL"], [24, 42, "straw"],
    [25, 43, "strawL"], [27, 42, "straw"], [28, 44, "strawD"], [29, 42, "strawL"], [12, 45, "strawD"], [26, 45, "straw"]]) {
    put(d[0], d[1], c[d[2]]);
  }
  // sack head: a rounded block lit from the top left
  rect(12, 7, 16, 12, c.burlap);
  rect(13, 6, 14, 1, c.burlap);
  rect(12, 7, 1, 11, c.burlapL);
  rect(13, 6, 13, 1, c.burlapL);
  rect(25, 7, 3, 12, c.burlapD);
  rect(13, 18, 14, 1, c.burlapD);
  // stitched X eyes and a grin
  for (const ex of [16, 23]) for (let d = -1; d < 2; d++) { put(ex + d, 11 + d, c.ink); put(ex - d, 11 + d, c.ink); }
  for (let x = 15; x < 25; x++) put(x, 15 + (x > 16 && x < 23 ? 1 : 0), x % 2 === 0 ? c.ink : c.burlapDD);
  for (const x of [16, 19, 22]) put(x, 14 + (x === 19 ? 1 : 0), c.ink);
  // rope around the neck
  for (let x = 13; x < 27; x++) put(x, 19, x % 2 === 0 ? c.strawL : c.straw);
  put(25, 20, c.straw);
  put(26, 21, c.strawD);
  // straw hair under the brim
  for (const d of [[10, 8, "straw"], [11, 9, "strawL"], [10, 10, "strawD"], [29, 8, "straw"], [28, 9, "strawL"], [29, 10, "strawD"]]) {
    put(d[0], d[1], c[d[2]]);
  }
  // straw hat: wide brim, crown, red band
  rect(5, 6, 30, 2, c.straw);
  rect(6, 6, 28, 1, c.strawL);
  rect(7, 8, 26, 1, c.strawD);
  rect(13, 1, 14, 5, c.straw);
  rect(14, 0, 12, 1, c.straw);
  rect(13, 1, 2, 4, c.strawL);
  rect(24, 1, 3, 4, c.strawD);
  rect(13, 4, 14, 2, c.band);
  for (let x = 6; x < 34; x += 3) put(x, 7, c.strawD);
  for (let x = 15; x < 25; x += 3) put(x, 2, c.strawD);
  // outline: empty pixels touching the body turn dark
  const d = img.data;
  const at = (x, y) => (y * W + x) * 4;
  const out = new Array(W * H).fill(null);
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const o = at(x, y);
      if (d[o + 3] > 0) { out[y * W + x] = [d[o], d[o + 1], d[o + 2], d[o + 3]].map((b) => Math.fround(b / 255)); continue; }
      for (const [ddx, ddy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + ddx, ny = y + ddy;
        if (nx >= 0 && ny >= 0 && nx < W && ny < H && d[at(nx, ny) + 3] > 0) { out[y * W + x] = c.ink; break; }
      }
    }
  }
  return out;
}
