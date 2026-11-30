// Draws docs/preview.png for the README: the busiest frame of a few effects on the dark stage, scaled 2×.
import fs from "node:fs";
import { renderAll } from "../src/index.js";
import { encodePNG } from "./png.mjs";

const IDS = ["flying_dragon", "dragon_claw", "lightning_lunge", "wind_blade_orb", "grenade_blaze", "grenade_frost", "firework_heart", "firework_willow"];
const CW = 300, CH = 200, COLS = 4, S = 2, GAP = 8;
const W = COLS * (CW * S + GAP) + GAP, H = Math.ceil(IDS.length / COLS) * (CH * S + GAP) + GAP;
const out = new Uint8ClampedArray(W * H * 4);
const bg = [0x14, 0x13, 0x10], stage = [0x1b, 0x19, 0x22];
for (let i = 0; i < W * H; i++) out.set([...bg, 255], i * 4);
IDS.forEach((id, k) => {
  const r = renderAll(id);
  let best = 0, bi = 0;
  r.frames.forEach((f, i) => { let n = 0; for (let j = 3; j < f.length; j += 4) if (f[j] >= 128) n++; if (n > best) { best = n; bi = i; } });
  const f = r.frames[bi];
  const ox = GAP + (k % COLS) * (CW * S + GAP), oy = GAP + Math.floor(k / COLS) * (CH * S + GAP);
  const sc = Math.min(S, Math.floor(Math.min((CW * S) / r.w, (CH * S) / r.h))) || 1;
  const dx = ox + ((CW * S - r.w * sc) >> 1), dy = oy + ((CH * S - r.h * sc) >> 1);
  for (let y = 0; y < CH * S; y++) for (let x = 0; x < CW * S; x++) out.set([...stage, 255], ((oy + y) * W + ox + x) * 4);
  for (let y = 0; y < r.h * sc; y++) for (let x = 0; x < r.w * sc; x++) {
    const sx = Math.floor(x / sc), sy = Math.floor(y / sc), si = (sy * r.w + sx) * 4, a = f[si + 3] / 255;
    const X = dx + x, Y = dy + y;
    if (X < ox || Y < oy || X >= ox + CW * S || Y >= oy + CH * S || a === 0) continue;
    const di = (Y * W + X) * 4;
    for (let c = 0; c < 3; c++) out[di + c] = f[si + c] * a + out[di + c] * (1 - a);
  }
});
fs.writeFileSync(new URL("../docs/preview.png", import.meta.url), encodePNG(W, H, out));
console.log(`docs/preview.png ${W}×${H}`);
