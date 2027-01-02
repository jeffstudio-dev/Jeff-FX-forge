// Shared helpers: reading PNGs, comparing colors the way the eye does, and running a script from the command line.
import fs from "node:fs";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

/** An 8-bit RGB or RGBA PNG → { W, H, px: RGBA bytes }. */
export function decodePNG(file) {
  const bytes = fs.readFileSync(file), data = [];
  if (bytes.toString("latin1", 1, 4) !== "PNG") throw new Error(`${file} is not a PNG; convert it first: ffmpeg -i in.jpeg out.png`);
  let W, H, type;
  for (let i = 8; i < bytes.length; ) {
    const size = bytes.readUInt32BE(i), name = bytes.toString("latin1", i + 4, i + 8), chunk = bytes.subarray(i + 8, i + 8 + size);
    i += 12 + size;
    if (name === "IDAT") data.push(chunk);
    if (name !== "IHDR") continue;
    [W, H, type] = [chunk.readUInt32BE(0), chunk.readUInt32BE(4), chunk[9]];
    if (chunk[8] !== 8 || chunk[12]) throw new Error(`${file}: only 8-bit, non-interlaced PNGs can be read`);
  }
  const ch = { 2: 3, 6: 4 }[type];
  if (!ch) throw new Error(`${file}: color type ${type} can't be read, save it as RGB or RGBA`);
  const raw = zlib.inflateSync(Buffer.concat(data)), stride = W * ch, px = new Uint8Array(W * H * 4);
  let prev = new Uint8Array(stride);
  for (let y = 0; y < H; y++) {
    const at = y * (stride + 1), filter = raw[at], row = Uint8Array.from(raw.subarray(at + 1, at + 1 + stride));
    if (filter) for (let x = 0; x < stride; x++) {
      const a = x >= ch ? row[x - ch] : 0, b = prev[x], c = x >= ch ? prev[x - ch] : 0;
      row[x] += filter === 1 ? a : filter === 2 ? b : filter === 3 ? (a + b) >> 1 : paeth(a, b, c);
    }
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4;
      for (let k = 0; k < 3; k++) px[o + k] = row[x * ch + k];
      px[o + 3] = ch === 4 ? row[x * ch + 3] : 255;
    }
    prev = row;
  }
  return { W, H, px };
}
function paeth(a, b, c) {
  const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
  return pa <= pb && pa <= pc ? a : pb <= pc ? b : c;
}

const linear = (c) => ((c /= 255) <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
/** [r, g, b] → OKLab, where distances match what the eye sees. */
export function lab(rgb) {
  const [r, g, b] = rgb.map(linear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
/** How different two OKLab colors look; hue counts a little more than lightness. */
export const distance = (a, b) => Math.hypot(a[0] - b[0], (a[1] - b[1]) * 1.4, (a[2] - b[2]) * 1.4);
export const fromHex = (h) => [0, 2, 4].map((i) => parseInt(h.replace("#", "").slice(i, i + 2), 16));
export const toHex = (c) => c.map((v) => v.toString(16).padStart(2, "0")).join("");

/**
 * Runs `fn` when the script behind `url` was started from the command line. fn gets { rest, flag, option }; returning "usage"
 * prints the comment at the top of the script.
 */
export async function main(url, fn) {
  const file = fileURLToPath(url);
  if (!process.argv[1] || fs.realpathSync(process.argv[1]) !== file) return;
  const rest = process.argv.slice(2);
  const take = (name, n) => { const i = rest.indexOf(name); return i < 0 ? [] : rest.splice(i, n); };
  const flag = (name) => take(name, 1).length > 0, option = (name, fallback) => take(name, 2)[1] ?? fallback;
  try {
    if ((await fn({ rest, flag, option })) !== "usage") return;
    const top = fs.readFileSync(file, "utf8").split("\n");
    console.log(top.slice(0, top.findIndex((l) => !l.startsWith("//"))).map((l) => l.slice(3)).join("\n"));
  } catch (e) {
    console.error(`error: ${process.env.DEBUG ? e.stack : e.message}`);
  }
  process.exitCode = 1;
}
/** "folder:size" → { dir, size } */
export function place(who = "") {
  const m = /^(.+):(small|big)$/.exec(who);
  if (!m) throw new Error(`"${who}": write it as folder:size, for example knight:small`);
  return { dir: m[1], size: m[2] };
}
