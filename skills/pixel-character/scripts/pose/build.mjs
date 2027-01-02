// Layer tables + pose sheets + eyes.txt → the moving parts of a character (moves.mjs), in the format src/figures/actor.js reads.
import fs from "node:fs";
import path from "node:path";
import { at, AROUND, groups, middle, kit, cells, tables, solve } from "./table.mjs";

/** Points → { at: top left corner, rows: letters } */
function pack(pts) {
  if (!pts.length) return { at: [0, 0], rows: ["."] };
  const xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), x0 = Math.min(...xs), y0 = Math.min(...ys);
  const g = Array.from({ length: Math.max(...ys) - y0 + 1 }, () => Array(Math.max(...xs) - x0 + 1).fill("."));
  for (const p of pts) g[p.y - y0][p.x - x0] = p.k;
  return { at: [x0, y0], rows: g.map((r) => r.join("").replace(/\.+$/, "")) };
}
const index = (pts) => new Map(pts.map((p) => [at(p.x, p.y), p]));

/** → { out, log } */
export function build(s) {
  const K = kit(s), { T, W, art, seen, u, holding } = K, log = [], votes = new Map();
  const out = { base: {}, near: {}, far: {}, keys: {}, legs: {}, walk: [], run: [] };
  const standing = (t) => [...seen.values()].filter((p) => p.t === t), armOf = { near: T.nearArm, far: T.farArm };
  const held = (arm, fist, c) => ({
    arm: pack(arm), fist: pack(fist),
    grip: c?.grip ? [c.grip[0] - c.x, c.grip[1] - c.y] : fist.length ? middle(fist) : null,
  });
  for (const side of ["near", "far"]) {
    out[side].rest = W && side === holding ? held(standing(armOf[side]), standing(T.fist)) : pack(standing(armOf[side]));
    if (W?.grip && side === holding) out[side].rest.grip = W.grip;
  }

  const all = tables(s);
  for (const t of all) {
    const sheets = cells(t.img.file, t.img.cell, t.img.cols, t.img.rows);
    for (const c of t.cells) {
      const px = solve(K, t, c, sheets[c.n - 1]), of = (...to) => px.filter((p) => to.includes(p.to));
      const weaponArm = () => {
        if (!W) return {};
        if (!of("fist").length) log.push(`${t.name} cell ${c.n} ${c.name}: no pixels in the layer "fist"`);
        return held(of("sleeve"), of("fist"), c);
      };
      if (t.kind === "arms") {
        c.name.split("/").forEach((name, i) => {
          const side = ["near", "far"][i], own = of(`${side}-arm`);
          if (name === "-") return;
          out[side][name] = W && side === holding ? { ...weaponArm(), arm: pack([...of("sleeve"), ...own]) } : pack(own);
        });
        for (const p of of("body")) {
          const v = votes.get(at(p.x, p.y)) ?? votes.set(at(p.x, p.y), {}).get(at(p.x, p.y));
          v[p.k] = (v[p.k] ?? 0) + 1;
        }
      } else if (t.kind === "body") out.keys[c.name] = { body: pack(of("body")), ...weaponArm() };
      else if (t.kind === "legs") {
        let leg = of("leg");
        for (let n = 0; n < (c.shorten ?? 0); n++) leg = shorten(leg);
        out.legs[c.name] = pack(leg);
      } else {
        const skirt = of("skirt"), flap = of("flap"), cloth = {};
        if (skirt.length) {
          cloth.outer = pack(tidy(skirt));
          cloth.lining = pack(lining(K, t, [...skirt, ...flap], of("lining")));
          if (flap.length) cloth.flap = pack(flap);
        }
        if (t.kind === "walk") out.walk[+c.name] = cloth;
        else out.run[+c.name] = { body: pack(of("body")), ...cloth, ...weaponArm() };
      }
    }
  }

  // The body without arms: what the standing figure shows stays as it is. Where an arm or the weapon covers it, the cells of the
  // arm sheets that leave the spot free vote on what is there.
  const covers = [...K.arms, ...K.gear], sheets = all.filter((t) => t.kind === "arms").reduce((n, t) => n + t.cells.length, 0);
  const covered = (k) => covers.includes(seen.get(k)?.t);
  for (const t of K.bodyTags) {
    const p = art.parts[t], pts = [];
    p.rows.forEach((r, j) => [...r].forEach((k, i) => {
      const x = p.at[0] + i, y = p.at[1] + j;
      if (K.material(k) && !(votes.size && covered(at(x, y)))) pts.push({ x, y, k });
    }));
    if (pts.length) out.base[t] = { ...pack(pts), z: p.z };
  }
  const patch = [];
  for (const [k, v] of votes) {
    const [x, y] = k.split(",").map(Number), ranked = Object.entries(v).sort((a, b) => b[1] - a[1]), n = ranked.reduce((a, b) => a + b[1], 0);
    if (covered(k) && n >= Math.max(2, sheets * 0.4)) patch.push({ x, y, k: ranked[0][0] });
  }
  const whole = groups(patch).filter((g) => g.length >= 3 * u).flat();
  if (whole.length) out.base[T.patch ?? "X"] = { ...pack(whole), z: 5.5 };
  for (const a of ["keys", "legs", "walk", "run"]) if (!Object.keys(out[a]).length) delete out[a];

  const E = eyes(K, s);
  if (E) {
    out.eyes = E.lids;
    for (const [name, pose] of [...Object.entries(out.keys ?? {}), ...Object.entries(out.run ?? {}).map(([i, r]) => [`run ${i}`, r])]) {
      const { eye, match } = E.find(pose.body);
      if (match > 0.56) pose.eye = eye;
      else log.push(`${name}: the eyes match only ${match.toFixed(2)}, no blinking in this pose`);
    }
  }
  return { out, log };
}

/** A leg one row shorter: takes out the row that is most like the one above it, and lets everything above come down. */
function shorten(pts) {
  const rows = new Map();
  for (const p of pts) (rows.get(p.y) ?? rows.set(p.y, []).get(p.y)).push(p);
  const top = Math.min(...rows.keys()), h = Math.max(...rows.keys()) - top;
  let best;
  for (const y of rows.keys()) {
    if (y < top + h * 0.4 || y > top + h * 0.78 || !rows.has(y - 1)) continue;
    for (const d of [-1, 0, 1]) {
      const a = new Map(rows.get(y).map((p) => [p.x, p.k])), b = new Map(rows.get(y - 1).map((p) => [p.x + d, p.k]));
      const odd = Math.abs(d) / 2 + [...new Set([...a.keys(), ...b.keys()])].filter((x) => a.get(x) !== b.get(x)).length;
      if (!best || odd < best.odd || (odd === best.odd && y < best.y)) best = { odd, y, d };
    }
  }
  if (!best) return pts;
  return pts.filter((p) => p.y !== best.y - 1).map((p) => (p.y < best.y ? { ...p, x: p.x + best.d, y: p.y + 1 } : p));
}
/** Closes pinholes in the skirt and drops scraps that hang on nothing. */
function tidy(pts) {
  const map = index(pts);
  for (let n = 0; n < 2; n++) for (const p of [...map.values()]) for (const d of [1, -1]) {
    const x = p.x + d;
    if (!map.has(at(x, p.y)) && AROUND.filter(([i, j]) => map.has(at(x + i, p.y + j))).length >= 6) map.set(at(x, p.y), { ...p, x });
  }
  return groups([...map.values()]).filter((g, i) => !i || g.length >= 8).flat();
}
/** The inside of the skirt: filled with one dark tone between the two lowest tips of the cloth, behind where the legs will be. */
function lining(K, t, cloth, inner) {
  const map = index(inner), k = t.fill && K.letter(...t.fill), xs = cloth.map((p) => p.x), mid = (Math.min(...xs) + Math.max(...xs)) / 2;
  const left = cloth.filter((p) => p.x < mid), right = cloth.filter((p) => p.x >= mid), top = new Map();
  if (!k || !left.length || !right.length) return [...map.values()];
  for (const p of cloth) top.set(p.x, Math.min(top.get(p.x) ?? Infinity, p.y));
  const tip = (list) => list.reduce((a, p) => (p.y > a.y || (p.y === a.y && Math.abs(p.x - mid) < Math.abs(a.x - mid)) ? p : a));
  const a = tip(left), b = tip(right);
  for (let x = a.x; x <= b.x; x++) if (top.has(x)) {
    const low = Math.round(a.y - 1 + ((b.y - a.y) * (x - a.x)) / (b.x - a.x || 1));
    for (let y = top.get(x); y <= low; y++) if (!map.has(at(x, y))) map.set(at(x, y), { x, y, k });
  }
  return [...map.values()];
}
/** eyes.txt → { lids: what half closed and closed eyes change, find: where the eyes are in another drawing } */
function eyes(K, s) {
  const file = path.join(s.dir, "eyes.txt"), lids = { 1: [], 2: [] };
  if (!fs.existsSync(file)) return null;
  let box;
  for (const line of fs.readFileSync(file, "utf8").split("\n")) {
    const [word, ...t] = line.trim().split(/\s+/);
    if (word === "box") box = t.slice(0, 4).map(Number);
    if (word !== "half" && word !== "closed") continue;
    const k = K.letter(t[1], t[2] - 1);
    if (!k) throw new Error(`${file}: ${t[1]} has no tone ${t[2]}`);
    lids[word === "half" ? 1 : 2].push([...t[0].split(",").map(Number), k]);
  }
  if (!box) return null;
  const pts = [...K.seen.values()].filter((p) => p.x >= box[0] && p.x <= box[2] && p.y >= box[1] && p.y <= box[3]), u = K.u;
  const iris = new Set(lids[2].map(([x, y]) => K.material(K.seen.get(at(x, y))?.k))); // materials of the open eyes
  const find = (drawing) => {
    let best = { n: -1 };
    for (let dy = -6 * u; dy <= 30 * u; dy++) for (let dx = -22 * u; dx <= 22 * u; dx++) {
      let n = 0;
      for (const p of pts) {
        const k = drawing.rows[p.y + dy - drawing.at[1]]?.[p.x + dx - drawing.at[0]];
        if (k === p.k) n++;
        else if (k && K.material(k) && K.material(k) === K.material(p.k)) n += iris.has(K.material(k)) ? 0.7 : 0.5;
      }
      if (n > best.n) best = { n, dx, dy };
    }
    return { eye: [best.dx, best.dy], match: best.n / pts.length };
  };
  return { lids, find };
}

/** An object as JavaScript source, letter grids on one line each. */
export function source(o, depth = 1) {
  const pad = "  ".repeat(depth), end = "  ".repeat(depth - 1), simple = (v) => !v || typeof v !== "object";
  if (simple(o)) return JSON.stringify(o) ?? "null";
  if (o.rows) return `{ ${o.z === undefined ? "" : `z: ${o.z}, `}at: [${o.at}], rows: ${JSON.stringify(o.rows)} }`;
  if (Array.isArray(o)) return o.every(simple) ? JSON.stringify(o) : `[\n${[...o].map((v) => pad + source(v, depth + 1)).join(",\n")}\n${end}]`;
  return `{\n${Object.entries(o).map(([k, v]) => `${pad}${/^[\w$]+$/.test(k) ? k : JSON.stringify(k)}: ${source(v, depth + 1)}`).join(",\n")}\n${end}}`;
}
