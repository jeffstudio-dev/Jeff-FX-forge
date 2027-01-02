// Rebuilds a figure from its approved picture: pixels.png + parts.txt → art.mjs, a set of parts that can move on their own.
//   node trace.mjs knight:small                        writes knight/small/art.mjs; put back together it must equal the picture
//   node trace.mjs ramps knight:small steel=6 red=5    sorts the pixels by material and prints `ramp` lines with that many tones
//   node trace.mjs text knight/small/pixels.png [24]   prints the picture as letters with rows and columns, and its colors
//   node trace.mjs scale a/small/parts.txt a/big/pixels.png a/big/parts.txt 2 dx dy
//                                                      the small size's division, doubled, as a first draft for the big one
// parts.txt is described in references/parts.md.
import fs from "node:fs";
import path from "node:path";
import { decodePNG, lab, distance, fromHex, toHex, main, place } from "./pixels.mjs";

const LETTERS = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!#$%&*+-/:;<=>?@^_|~";
const GROW = 3; // how far a part continues under the parts in front of it, so no gap opens when it moves

/** "H24-34" → ["H", 24, 34] */
export function readRun(s) {
  const m = /^(\D)(\d+)(?:-(\d+))?$/.exec(s);
  return m && [m[1], +m[2], +(m[3] ?? m[2])];
}
export function readParts(file) {
  const D = { origin: [0, 0], ramps: [], parts: [], at: new Map(), fixes: [], boxes: [] };
  fs.readFileSync(file, "utf8").split("\n").forEach((line, n) => {
    const s = line.trim(), [word, ...t] = s.split(/\s+/), xy = (v) => v.split(",").map(Number);
    if (!s || s[0] === "#") return;
    if (word === "origin") D.origin = t.map(Number);
    else if (word === "ramp") D.ramps.push({ id: t[0], colors: t.slice(1) });
    else if (word === "part") D.parts.push({ tag: t[0], name: t[1], z: +t[2], mats: t.slice(3) });
    else if (word === "box") D.boxes.push({ tag: t[0], a: xy(t[1]), b: xy(t[2]), mats: t.slice(3) });
    else if (word === "fix") D.fixes.push({ x: xy(t[0])[0], y: xy(t[0])[1], mat: t[1], tone: +t[2] - 1, tag: t[3] });
    else {
      const runs = t.map(readRun);
      if (!/^\d+:$/.test(word) || runs.includes(null)) throw new Error(`${file}:${n + 1}: can't read "${s}"`);
      for (const [tag, a, b] of runs) for (let x = a; x <= b; x++) D.at.set(`${x},${parseInt(word, 10)}`, tag);
    }
  });
  return D;
}
/** Turns the boxes into single pixels in D.at. Rows that name a pixel win over every box, later boxes win over earlier ones. */
export function fill(D, { W, H, px }) {
  const tones = D.ramps.flatMap((m) => m.colors.map((c) => [m.id, lab(fromHex(c))])), memo = new Map();
  const materials = (i) => { // the material(s) this pixel's color is closest to
    const c = [px[i], px[i + 1], px[i + 2]], k = String(c);
    if (!memo.has(k)) {
      const L = lab(c), d = tones.map(([m, t]) => [m, distance(L, t)]), least = Math.min(...d.map((q) => q[1]));
      memo.set(k, new Set(d.filter((q) => q[1] < least + 1e-6).map((q) => q[0])));
    }
    return memo.get(k);
  };
  if (D.boxes.length) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 4, k = `${x},${y}`;
    if (px[i + 3] < 128 || D.at.has(k)) continue;
    const inside = (q) => x >= q.a[0] && x <= q.b[0] && y >= q.a[1] && y <= q.b[1];
    const box = D.boxes.findLast((q) => inside(q) && (!q.mats.length || q.mats.some((m) => materials(i).has(m))));
    if (box) D.at.set(k, box.tag);
  }
  return D;
}
/** rows of [[column, letter], ...] → "row: H24-34 F35" lines */
export function writeRuns(rows) {
  return rows.map((row, y) => {
    const runs = [];
    for (const [x, tag] of row) {
      const last = runs.at(-1);
      if (last?.tag === tag && last.b === x - 1) last.b = x;
      else runs.push({ tag, a: x, b: x });
    }
    return runs.length ? `${y}: ${runs.map((r) => r.tag + r.a + (r.b > r.a ? `-${r.b}` : "")).join(" ")}` : "";
  }).filter(Boolean).join("\n");
}

/** → { ramps, key, parts, report } */
export function trace(png, table) {
  const img = decodePNG(png), { W, H, px } = img, D = fill(readParts(table), img);
  const part = Object.fromEntries(D.parts.map((p) => [p.tag, p])), ramp = Object.fromEntries(D.ramps.map((m) => [m.id, m.colors]));
  const key = {}, letter = new Map(), labs = Object.fromEntries(D.ramps.map((m) => [m.id, m.colors.map((c) => lab(fromHex(c)))]));
  for (const p of D.parts) for (const m of p.mats) if (!ramp[m]) throw new Error(`part ${p.tag} uses "${m}", but there is no "ramp ${m}"`);
  for (const m of D.ramps) m.colors.forEach((_, tone) => {
    const k = LETTERS[letter.size];
    if (!k) throw new Error(`more than ${LETTERS.length} tones in all, use fewer per material`);
    letter.set(`${m.id},${tone}`, k);
    key[k] = [m.id, tone];
  });

  // every pixel gets its part and the closest tone of that part's materials
  const tag = new Array(W * H).fill(null), tone = new Array(W * H).fill(null), missing = [], far = [];
  let sum = 0, count = 0;
  for (let i = 0; i < W * H; i++) {
    const x = i % W, y = (i / W) | 0, t = D.at.get(`${x},${y}`);
    if (px[i * 4 + 3] < 128) continue;
    if (!part[t]) { missing.push(`${x},${y}`); continue; }
    const c = [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]], L = lab(c);
    let best = null, least = 9;
    for (const m of part[t].mats) labs[m].forEach((l, k) => { const d = distance(L, l); if (d < least) { least = d; best = [m, k]; } });
    tag[i] = t;
    tone[i] = best;
    sum += least;
    count++;
    if (least > 0.05) far.push(`${x},${y} ${t} ${toHex(c)} → ${ramp[best[0]][best[1]]}`);
  }
  if (missing.length) throw new Error(`${missing.length} pixels belong to no part: ${missing.slice(0, 30).join("  ")}`);
  for (const f of D.fixes) {
    const i = f.y * W + f.x;
    tag[i] = f.tone < 0 ? null : f.tag ?? tag[i];
    tone[i] = f.tone < 0 ? null : [f.mat, f.tone];
  }

  const parts = D.parts.map((p) => {
    const own = new Map();
    for (let i = 0; i < W * H; i++) if (tag[i] === p.tag) own.set(i, tone[i]);
    if (!own.size) throw new Error(`part ${p.tag} (${p.name}) has no pixels: fill it or delete its line`);
    for (let g = 0; g < GROW; g++) { // continue under the parts in front, avoiding the outline tone
      const add = [];
      for (let i = 0; i < W * H; i++) {
        if (own.has(i) || !tag[i] || part[tag[i]].z <= p.z) continue;
        const near = [-1, 1, -W, W].filter((d) => own.has(i + d)).map((d) => own.get(i + d)).sort((a, b) => (a[1] === 0) - (b[1] === 0));
        if (near.length) add.push([i, near[0][1] === 0 && ramp[near[0][0]].length > 1 ? [near[0][0], 1] : near[0]]);
      }
      for (const [i, t] of add) own.set(i, t);
    }
    const xs = [...own.keys()].map((i) => i % W), ys = [...own.keys()].map((i) => (i / W) | 0), x0 = Math.min(...xs), y0 = Math.min(...ys), rows = [];
    for (let y = y0; y <= Math.max(...ys); y++) {
      let s = "";
      for (let x = x0; x <= Math.max(...xs); x++) s += own.has(y * W + x) ? letter.get(String(own.get(y * W + x))) : ".";
      rows.push(s.replace(/\.+$/, ""));
    }
    return { ...p, at: [x0 - D.origin[0], y0 - D.origin[1]], rows };
  });

  // put it back together and compare
  const back = new Array(W * H).fill(null), wrong = [];
  for (const p of [...parts].sort((a, b) => a.z - b.z)) p.rows.forEach((r, j) => [...r].forEach((k, c) => {
    if (k !== ".") back[(p.at[1] + D.origin[1] + j) * W + p.at[0] + D.origin[0] + c] = String(key[k]);
  }));
  for (let i = 0; i < W * H; i++) if (back[i] !== (tone[i] && String(tone[i]))) wrong.push(`${i % W},${(i / W) | 0}`);
  return { ramps: D.ramps, key, parts, report: { pixels: count, offset: +(sum / count).toFixed(4), fixes: D.fixes.length, far, wrong } };
}
/** Merges the colors of one material into n tones, dark to light. Rare colors (a highlight, the white of an eye) hold out longer. */
function reduce(list, n) {
  const same = new Map();
  for (const c of list) same.set(String(c), { c, n: (same.get(String(c))?.n ?? 0) + 1 });
  const groups = [...same.values()].map(({ c, n }) => ({ n, sum: c.map((v) => v * n), lab: lab(c) }));
  while (groups.length > n) {
    let pair, least = Infinity;
    groups.forEach((a, i) => groups.slice(i + 1).forEach((b, j) => {
      const d = distance(a.lab, b.lab) * ((a.n * b.n) / (a.n + b.n)) ** 0.22;
      if (d < least) { least = d; pair = [i, i + 1 + j]; }
    }));
    const [a] = [groups[pair[0]]], [b] = groups.splice(pair[1], 1);
    a.n += b.n;
    a.sum = a.sum.map((v, k) => v + b.sum[k]);
    a.lab = lab(a.sum.map((v) => v / a.n));
  }
  return groups.sort((a, b) => a.lab[0] - b.lab[0]).map((g) => ({ hex: toHex(g.sum.map((v) => Math.round(v / g.n))), n: g.n }));
}

function printRamps(dir, wants) {
  const img = decodePNG(path.join(dir, "pixels.png")), { W, px } = img, D = fill(readParts(path.join(dir, "parts.txt")), img), got = {};
  const mats = Object.fromEntries(D.parts.map((p) => [p.tag, p.mats]));
  const labs = Object.fromEntries(D.ramps.map((m) => [m.id, m.colors.map((c) => lab(fromHex(c)))]));
  for (const [k, t] of D.at) {
    const [x, y] = k.split(",").map(Number), i = (y * W + x) * 4, c = [px[i], px[i + 1], px[i + 2]], L = lab(c);
    if (px[i + 3] < 128 || !mats[t]) continue;
    let best, least = 9;
    for (const m of mats[t]) for (const l of labs[m] ?? []) { const d = distance(L, l); if (d < least) { least = d; best = m; } }
    (got[best] ??= []).push(c);
  }
  for (const w of wants) {
    const [m, n] = w.split("=");
    if (!got[m]) throw new Error(`no pixels of "${m}"`);
    const r = reduce(got[m], +n);
    console.log(`ramp ${m} ${r.map((v) => v.hex).join(" ")}   # pixels: ${r.map((v) => v.n).join(" ")}`);
  }
}
function printText(file, n) {
  const { W, H, px } = decodePNG(file), on = [...Array(W * H).keys()].filter((i) => px[i * 4 + 3] > 127);
  const rgb = (i) => [px[i * 4], px[i * 4 + 1], px[i * 4 + 2]];
  const pal = reduce(on.map(rgb), n), labs = pal.map((p) => lab(fromHex(p.hex))), xs = on.map((i) => i % W), ys = on.map((i) => (i / W) | 0);
  pal.forEach((p, i) => console.log(LETTERS[i], p.hex, p.n));
  const cols = Array.from({ length: Math.max(...xs) - Math.min(...xs) + 1 }, (_, i) => i + Math.min(...xs));
  const letter = (i) => { const d = labs.map((l) => distance(lab(rgb(i)), l)); return LETTERS[d.indexOf(Math.min(...d))]; };
  console.log(`    ${cols.map((x) => (x % 10 ? " " : ((x / 10) | 0) % 10)).join("")}\n    ${cols.map((x) => x % 10).join("")}`);
  for (let y = Math.min(...ys); y <= Math.max(...ys); y++) {
    console.log(`${String(y).padStart(3)} ${cols.map((x) => (px[(y * W + x) * 4 + 3] > 127 ? letter(y * W + x) : ".")).join("")}`);
  }
}
function scaleTable(src, png, dst, S, dx, dy) {
  const D = fill(readParts(src), decodePNG(path.join(path.dirname(src), "pixels.png"))), { W, H, px } = decodePNG(png), rows = [];
  const cells = [...D.at].map(([k, t]) => [...k.split(",").map((v) => +v * S + S / 2), t]);
  for (let y = 0; y < H; y++) {
    rows.push([]);
    for (let x = 0; x < W; x++) if (px[(y * W + x) * 4 + 3] > 127) {
      const u = x - dx, v = y - dy;
      let t = D.at.get(`${Math.floor(u / S)},${Math.floor(v / S)}`), least = Infinity;
      if (!t) for (const [a, b, c] of cells) { const d = (a - u) ** 2 + (b - v) ** 2; if (d < least) { least = d; t = c; } }
      rows[y].push([x, t]);
    }
  }
  fs.writeFileSync(dst, [
    `# Draft: the division of ${path.basename(path.dirname(src))}, ${S} times larger. Correct it against pixels.png.`,
    `origin ${Math.round(D.origin[0] * S + dx)} ${Math.round(D.origin[1] * S + dy)}`,
    ...D.ramps.map((m) => `ramp ${m.id} ${m.colors.join(" ")}`),
    ...D.parts.map((p) => `part ${p.tag} ${p.name} ${p.z} ${p.mats.join(" ")}`),
    writeRuns(rows), "",
  ].join("\n"));
  console.log(dst);
}
function writeArt(file, { ramps, key, parts }) {
  const name = (k) => (/[a-z]/i.test(k) ? k : JSON.stringify(k)), of = (id) => Object.entries(key).filter(([, v]) => v[0] === id);
  fs.writeFileSync(file, `// Generated by trace.mjs from pixels.png and parts.txt, not edited by hand.
// A letter stands for [material, tone], 0 the darkest. at: the top left corner; x grows forward from between the feet,
// y grows down from the ground.
export default {
  mats: {
${ramps.map((m) => `    ${m.id}: [${m.colors.map((c) => `"#${c}"`).join(", ")}],`).join("\n")}
  },
  key: {
${ramps.map((m) => `    ${of(m.id).map(([k, v]) => `${name(k)}: ["${v[0]}", ${v[1]}]`).join(", ")},`).join("\n")}
  },
  parts: {
${parts.map((p) => `    // ${p.name}\n    ${p.tag}: { z: ${p.z}, at: [${p.at}], rows: [\n${p.rows.map((r) => `      "${r}",`).join("\n")}\n    ] },`).join("\n")}
  },
};
`);
}

await main(import.meta.url, ({ rest }) => {
  const [cmd, a, b, c, ...more] = rest;
  const folder = (who) => { const { dir, size } = place(who); return path.join(dir, size); };
  if (!cmd) return "usage";
  if (cmd === "ramps") return printRamps(folder(a), rest.slice(2));
  if (cmd === "text") return printText(a, +(b ?? 24));
  if (cmd === "scale") return scaleTable(a, b, c, ...more.map(Number));
  const dir = folder(cmd), T = trace(path.join(dir, "pixels.png"), path.join(dir, "parts.txt")), { far, wrong, ...report } = T.report;
  console.log(JSON.stringify(report));
  if (far.length) console.log(`${far.length} pixels changed color visibly, add a tone to their material: ${far.slice(0, 12).join(" | ")}`);
  if (wrong.length) {
    console.log(`✗ put back together, ${wrong.length} pixels differ from the picture: ${wrong.slice(0, 20).join("  ")}`);
    console.log("  the order (z) of two parts is probably swapped");
    process.exitCode = 1;
  } else console.log("put back together, it equals the picture pixel for pixel");
  writeArt(path.join(dir, "art.mjs"), T);
});
