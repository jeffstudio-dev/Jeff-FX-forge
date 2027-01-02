// The common ground of draft and build: what a size consists of, cutting a pose sheet into cells, giving every pixel a material and
// tone of the character, and reading layer tables (poses/*.txt, described in references/actions.md).
import fs from "node:fs";
import path from "node:path";
import { decodePNG, lab, distance, fromHex } from "../pixels.mjs";
import { snap } from "../snap.mjs";
import { readRun } from "../trace.mjs";

export const KINDS = ["arms", "walk", "run", "body", "legs"]; // also the order in which they are built
export const LAYERS = ["body", "sleeve", "fist", "near-arm", "far-arm", "skirt", "flap", "lining", "leg", "drop"];
export const at = (x, y) => `${x},${y}`;
export const AROUND = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]], SIDES = AROUND.slice(0, 4);

/** Points that touch each other, largest group first. */
export function groups(points) {
  const map = new Map(points.map((p) => [at(p.x, p.y), p])), seen = new Set(), all = [];
  for (const p of points) {
    if (seen.has(p)) continue;
    const stack = [p], g = [];
    seen.add(p);
    while (stack.length) {
      const a = stack.pop();
      g.push(a);
      for (const [i, j] of AROUND) {
        const q = map.get(at(a.x + i, a.y + j));
        if (q && !seen.has(q)) { seen.add(q); stack.push(q); }
      }
    }
    all.push(g);
  }
  return all.sort((a, b) => b.length - a.length);
}
export const middle = (pts) => ["x", "y"].map((k) => Math.round(pts.reduce((s, p) => s + p[k], 0) / pts.length));

/** What the scripts need to know about one size of a character. */
export function kit(s) {
  const { art, cfg } = s, W = cfg.weapon, gear = W ? [W.shaft, ...W.head] : [], u = s.canvas[0] > 200 ? 2 : 1;
  const T = { nearArm: "L", farArm: "R", fist: "h", face: "f", nearLeg: "P", farLeg: "Q", skirt: ["I", "K", "T", "U"], lining: "I", ...cfg.tags };
  const palette = Object.entries(art.key).map(([k, [m, tone]]) => ({ k, m, tone, lab: lab(fromHex(art.mats[m][tone])) }));
  const material = (k) => art.key[k]?.[0], letter = (m, tone) => palette.find((p) => p.m === m && p.tone === tone)?.k;
  /** the materials of some parts, most used first */
  const used = (tags) => {
    const n = {};
    for (const t of tags) for (const r of art.parts[t]?.rows ?? []) for (const k of r) if (material(k)) n[material(k)] = (n[material(k)] ?? 0) + 1;
    return Object.entries(n).sort((a, b) => b[1] - a[1]).map(([m]) => m);
  };
  // the standing figure as it is seen: "x,y" → { x, y, k: letter, t: part }
  const seen = new Map();
  for (const [t, p] of Object.entries(art.parts).sort((a, b) => a[1].z - b[1].z)) p.rows.forEach((r, j) => [...r].forEach((k, i) => {
    const x = p.at[0] + i, y = p.at[1] + j;
    if (material(k)) seen.set(at(x, y), { x, y, k, t });
  }));
  const arms = [T.nearArm, T.farArm, T.fist], others = Object.keys(art.parts).filter((t) => !gear.includes(t));
  const fistMats = used([T.fist]), worn = used(others);
  return {
    s, art, cfg, T, W, gear, arms, u, palette, material, letter, used, seen,
    legs: [T.nearLeg, T.farLeg],
    holding: W?.hand ?? "far",
    bodyTags: others.filter((t) => !arms.includes(t)),
    hand: fistMats.length ? fistMats : used([T.nearArm]),
    skirt: used(T.skirt),
    gearOnly: used(gear).filter((m) => !worn.includes(m)), // materials only the weapon has
  };
}

/** Cuts a sheet into cells and snaps each on its own, so a cell that is off the grid does no harm → [{ w, h, rgb }] */
export function cells(file, cell, cols, rows) {
  const img = decodePNG(file), W = Math.floor(img.W / cols), H = Math.floor(img.H / rows);
  return Array.from({ length: cols * rows }, (_, n) => {
    const x = (n % cols) * W, y = ((n / cols) | 0) * H, px = new Uint8Array(W * H * 4);
    for (let j = 0; j < H; j++) px.set(img.px.subarray(((y + j) * img.W + x) * 4, ((y + j) * img.W + x + W) * 4), j * W * 4);
    return snap({ W, H, px }, { cell });
  });
}

/**
 * Gives every pixel of a cell a letter of the character. Where two materials have nearly the same color, the neighbours and the
 * standing figure decide. allow(i): the materials this pixel may have (undefined = any); origin: [column, row] of figure 0,0.
 */
export function colors(K, { w, h, rgb }, without, allow = () => undefined, origin) {
  const memo = new Map(), reach = 2 * K.u;
  const close = rgb.map((c, i) => { // the tones that come into question, best first
    if (!c) return null;
    const mats = allow(i), key = `${c}|${mats ?? ""}`;
    if (!memo.has(key)) {
      const L = lab(c), may = K.palette.filter((p) => !without.includes(p.m) && (!mats || mats.includes(p.m)));
      const d = (may.length ? may : K.palette).map((p) => [distance(L, p.lab), p]).sort((a, b) => a[0] - b[0]);
      memo.set(key, d.filter((q) => q[0] < d[0][0] + 0.03).slice(0, 8));
    }
    return memo.get(key);
  });
  const only = (list) => (new Set(list.map((q) => q[1].m)).size === 1 ? list[0][1].m : null);
  const sure = close.map((n) => n && only(n.filter((q) => q[0] < n[0][0] + 0.018)));
  const around = (fn) => { for (let a = -reach; a <= reach; a++) for (let b = -reach; b <= reach; b++) fn(a, b); };
  const was = new Map();
  /** share of each material around this spot of the standing figure */
  const standing = (x, y) => {
    if (was.has(at(x, y))) return was.get(at(x, y));
    const share = {};
    let n = 0;
    around((a, b) => {
      const p = K.seen.get(at(x + a, y + b));
      if (!p || K.gear.includes(p.t)) return;
      share[K.material(p.k)] = (share[K.material(p.k)] ?? 0) + 1;
      n++;
    });
    for (const m in share) share[m] /= n;
    was.set(at(x, y), share);
    return share;
  };
  return close.map((n, i) => {
    if (!n) return ".";
    if (only(n)) return n[0][1].k;
    const x = i % w, y = (i / w) | 0, vote = {}, was = origin ? standing(x - origin[0], y - origin[1]) : {};
    let all = 0;
    around((a, b) => {
      const X = x + a, Y = y + b, m = X >= 0 && Y >= 0 && X < w && Y < h && sure[Y * w + X], weight = 1 / (1 + Math.abs(a) + Math.abs(b));
      if (!m) return;
      vote[m] = (vote[m] ?? 0) + weight;
      all += weight;
    });
    const score = ([d, { m }]) => d - (0.03 * (vote[m] ?? 0)) / (all || 1) - 0.02 * (was[m] ?? 0);
    return n.map((q) => [score(q), q[1]]).sort((a, b) => a[0] - b[0])[0][1].k;
  });
}

/** Reads a layer table → { name, img, kind, without, fill, layers, cells } */
export function readTable(file) {
  const t = { name: path.basename(file, ".txt"), without: [], layers: [], cells: [] };
  let c = null;
  fs.readFileSync(file, "utf8").split("\n").forEach((line, n) => {
    const s = line.replace(/\s#.*$/, "").trim(), [word, ...a] = s.split(/\s+/);
    const fail = (why) => { throw new Error(`${file}:${n + 1}: ${why}: ${s}`); };
    if (!s || s[0] === "#") return;
    if (word === "image") t.img = { file: path.join(path.dirname(path.dirname(file)), a[0]), cell: +a[1], cols: +a[2], rows: +a[3] };
    else if (word === "kind") KINDS.includes(a[0]) ? (t.kind = a[0]) : fail(`kind is one of ${KINDS.join(", ")}`);
    else if (word === "without") t.without = a;
    else if (word === "lining") t.fill = [a[0], a[1] - 1];
    else if (word === "layer") LAYERS.includes(a[1]) ? t.layers.push({ ch: a[0], to: a[1], mats: a[2] ? a.slice(2) : undefined }) : fail(`a layer goes to ${LAYERS.join(", ")}`);
    else if (word === "cell") t.cells.push((c = { n: +a[0], name: a[1], x: +a[2], y: +a[3], at: new Map(), fixes: [], swaps: [] }));
    else if (!c) fail("belongs after a cell line");
    else if (word === "fix") { const [x, y] = a[0].split(",").map(Number); c.fixes.push({ x, y, m: a[1], tone: a[2] - 1, ch: a[3] }); }
    else if (word === "grip") c.grip = a[0].split(",").map(Number);
    else if (word === "shorten") c.shorten = +a[0];
    else if (word === "swap") { // swap skin 2>3 boot 1>2 2>3
      let m;
      for (const q of a) /^\d+>\d+$/.test(q) ? c.swaps.push([m, ...q.split(">").map((v) => v - 1)]) : (m = q);
    } else if (/^\d+:$/.test(word)) {
      for (const q of a) {
        const run = readRun(q) ?? fail("can't read");
        if (!t.layers.some((l) => l.ch === run[0])) fail(`there is no "layer ${run[0]}"`);
        for (let x = run[1]; x <= run[2]; x++) c.at.set(at(x, parseInt(word, 10)), run[0]);
      }
    } else fail("can't read");
  });
  return t;
}
/** All layer tables of a size, in building order. */
export function tables(s) {
  const dir = path.join(s.dir, "poses"), files = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => /^[^.].*\.txt$/.test(f)) : [];
  const order = (a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || a.name.localeCompare(b.name, "en", { numeric: true });
  return files.map((f) => readTable(path.join(dir, f))).sort(order);
}
/** One cell with its layers → [{ x, y (figure coordinates), k: letter, to: layer, col, row }] */
export function solve(K, t, c, sheet) {
  const layer = Object.fromEntries(t.layers.map((l) => [l.ch, l])), rest = layer["*"] ?? { to: "body" }, { w } = sheet;
  const of = (i) => layer[c.at.get(at(i % w, (i / w) | 0))] ?? rest;
  const letters = colors(K, sheet, t.without, (i) => of(i).mats, t.kind === "legs" ? undefined : [c.x, c.y]), out = [];
  letters.forEach((k, i) => {
    const col = i % w, row = (i / w) | 0, fix = c.fixes.find((q) => q.x === col && q.y === row);
    if (fix) k = fix.tone < 0 ? "." : K.letter(fix.m, fix.tone);
    if (!k) throw new Error(`${t.name} cell ${c.n}, fix ${col},${row}: ${fix.m} has no tone ${fix.tone + 1}`);
    if (k === ".") return;
    const [m, tone] = K.art.key[k], swap = c.swaps.find((q) => q[0] === m && q[1] === tone);
    out.push({ x: col - c.x, y: row - c.y, k: swap ? K.letter(m, swap[2]) : k, to: layer[fix?.ch]?.to ?? of(i).to, col, row });
  });
  return out;
}
