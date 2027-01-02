// Build the showcase site into dist/ (what GitHub Pages and the mirror serve):
//   site/* + src/ (the library, loaded by the page for live tuning) + media/ (preview animations).
// Preview animations are lossless animated WebP with a transparent background, packed by tools/pack_webp.py (Pillow).
// Effects with a demo staging (src/stage/demo.js) are previewed played by the demo hero on a straw target.
//
//   node tools/build_site.mjs            (PYTHON=/path/to/python3 to pick the interpreter)

import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { execFileSync } from "node:child_process";
import { list, renderAll, renderDemo, hasDemo } from "../src/index.js";

const root = path.resolve(path.dirname(decodeURIComponent(new URL(import.meta.url).pathname)), "..");
const dist = path.join(root, "dist");
const python = process.env.PYTHON || "python3";
// effects on the stacked hero cards (their animation starts at the busiest frame, so a card never shows an empty frame)
const HERO = ["bipolar_void", "angel_guard", "flying_dragon", "lightning_lunge"];

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, "media"), { recursive: true });
fs.cpSync(path.join(root, "site"), dist, { recursive: true });
fs.cpSync(path.join(root, "src"), path.join(dist, "src"), { recursive: true });
fs.copyFileSync(path.join(root, "LICENSE"), path.join(dist, "LICENSE.txt"));
fs.writeFileSync(path.join(dist, ".nojekyll"), "");

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "jeff-fx-"));
const media = {};
function pack(id, frames, w, h, ms, suffix) {
  const raw = path.join(tmp, `${id}${suffix}.rgba`);
  fs.writeFileSync(raw, Buffer.concat(frames.map((f) => Buffer.from(f.buffer, f.byteOffset, f.byteLength))));
  const out = path.join(tmp, `${id}${suffix}.webp`);
  execFileSync(python, [path.join(root, "tools/pack_webp.py"), raw, String(w), String(h), JSON.stringify(ms), out]);
  const buf = fs.readFileSync(out);
  const name = `${id}${suffix}.${crypto.createHash("sha1").update(buf).digest("hex").slice(0, 10)}.webp`;
  fs.writeFileSync(path.join(dist, "media", name), buf);
  return { name, bytes: buf.length };
}

let total = 0;
for (const e of list()) {
  if (e.character && !HERO.includes(e.id)) continue; // characters are drawn live on their card
  const t0 = Date.now();
  const r = renderAll(e.id);
  // frame durations in ms, rounded cumulatively so the total stays exact; one-shots hold 0.5 s before looping
  const ms = [];
  let acc = 0, prev = 0;
  for (const d of r.durations) { acc += (1000 * d) / r.fps; const t = Math.round(acc); ms.push(Math.max(t - prev, 10)); prev = t; }
  if (!r.loop) ms[ms.length - 1] += 500;
  const opaque = r.frames.map((f) => { let n = 0; for (let i = 3; i < f.length; i += 4) if (f[i] >= 128) n++; return n; });
  const peak = opaque.indexOf(Math.max(...opaque));
  // with a demo: the hero and target frames (the first frames line up with the effect's, then the hero settles)
  let shown = { frames: r.frames, w: r.w, h: r.h, ms };
  if (hasDemo(e.id)) {
    const d = renderDemo(e.id);
    const dms = d.ms.slice();
    dms[dms.length - 1] += 500;
    shown = { frames: d.frames, w: d.w, h: d.h, ms: dms };
  }
  const card = pack(e.id, shown.frames, shown.w, shown.h, shown.ms, "");
  // seconds: the effect's own length (a demo plays on a little longer while the hero settles)
  const entry = { file: "media/" + card.name, w: shown.w, h: shown.h, frames: shown.frames.length, fps: r.fps, loop: r.loop, seconds: +(prev / 1000).toFixed(2), demo: hasDemo(e.id) };
  total += card.bytes;
  if (HERO.includes(e.id)) {
    const rot = (a) => a.slice(peak).concat(a.slice(0, peak));
    const hero = pack(e.id, rot(shown.frames), shown.w, shown.h, rot(shown.ms), ".hero");
    entry.hero = "media/" + hero.name;
    total += hero.bytes;
  }
  media[e.id] = entry;
  console.log(`${e.id.padEnd(20)} ${(card.bytes / 1024).toFixed(0).padStart(4)} KB  ${Date.now() - t0} ms`);
}
// WeChat group QR for the sidebar menu. It expires every 7 days; the newest docs/community/wechat-group-YYYYMMDD.png wins.
const COMMUNITY = {};
const cdir = path.join(root, "docs", "community");
const wechat = fs.existsSync(cdir) ? fs.readdirSync(cdir).filter((f) => /^wechat-group-\d{8}\.png$/.test(f)).sort().pop() : null;
if (wechat) {
  const buf = fs.readFileSync(path.join(cdir, wechat));
  const name = `wechat-group.${crypto.createHash("sha1").update(buf).digest("hex").slice(0, 10)}.png`;
  fs.writeFileSync(path.join(dist, "media", name), buf);
  COMMUNITY.wechat = "media/" + name;
  console.log(`community QR: ${wechat}`);
}
// Sponsorship QR (Alipay) for the support menus in the sidebar and the top bar.
const SUPPORT = {};
const alipay = path.join(root, "docs", "support", "alipay.png");
if (fs.existsSync(alipay)) {
  const buf = fs.readFileSync(alipay);
  const name = `alipay.${crypto.createHash("sha1").update(buf).digest("hex").slice(0, 10)}.png`;
  fs.writeFileSync(path.join(dist, "media", name), buf);
  SUPPORT.alipay = "media/" + name;
}
fs.writeFileSync(path.join(dist, "media", "media.js"), `// generated by tools/build_site.mjs\nexport default ${JSON.stringify(media, null, 1)};\nexport const HERO = ${JSON.stringify(HERO)};\nexport const COMMUNITY = ${JSON.stringify(COMMUNITY)};\nexport const SUPPORT = ${JSON.stringify(SUPPORT)};\n`);
fs.rmSync(tmp, { recursive: true, force: true });

// Cache busting: every stylesheet and script URL carries ?v=<hash of the build>, so a browser that fetches the new page
// never pairs it with stylesheets or modules it cached from the previous build (GitHub Pages lets browsers keep files 10 minutes).
// Relative module imports get the same query everywhere, so each module still loads once.
const walk = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((d) => (d.isDirectory() ? walk(path.join(dir, d.name)) : [path.join(dir, d.name)]));
const files = walk(dist).filter((f) => path.basename(f) !== "index.html").sort();
const vh = crypto.createHash("sha1");
for (const f of files) vh.update(path.relative(dist, f)).update(fs.readFileSync(f));
const version = vh.digest("hex").slice(0, 10);
for (const f of files.filter((f) => f.endsWith(".js"))) {
  const src = fs.readFileSync(f, "utf8");
  const out = src.replace(/((?:from|import)\s*)"(\.\.?\/[^"?]+\.js)"/g, `$1"$2?v=${version}"`);
  if (out !== src) fs.writeFileSync(f, out);
}
const indexPath = path.join(dist, "index.html");
let html = fs.readFileSync(indexPath, "utf8");
for (const asset of ["style.css", "app.js"]) {
  const before = html;
  html = html.replace(new RegExp(`(href|src)="${asset.replace(".", "\\.")}"`), `$1="${asset}?v=${version}"`);
  if (html === before) throw new Error(`index.html does not reference ${asset}`);
}
fs.writeFileSync(indexPath, html);
console.log(`dist/ ready (version ${version}), previews ${(total / 1024 / 1024).toFixed(1)} MB`);
