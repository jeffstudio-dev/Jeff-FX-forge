// Writes the first draft of a layer table: finds the origin of every cell by looking for the standing figure in it, then guesses which
// pixels are sleeves, fists, skirt and legs. It gets most of it right; the rest is for a human eye (pose.mjs show).
import path from "node:path";
import { writeRuns } from "../trace.mjs";
import { at, AROUND, SIDES, groups, middle, kit, cells, colors } from "./table.mjs";

/** Where some parts of the standing figure fit best in a cell → { dx, dy, match }: figure coordinates + (dx, dy) = column, row */
function locate(K, sheet, letters, tags, [cx, cy, reach]) {
  const pts = [...K.seen.values()].filter((p) => tags.includes(p.t)).filter((_, i) => K.u === 1 || i % 3 === 0);
  let best = { n: -1 };
  const test = (dx, dy) => {
    let n = 0;
    for (const p of pts) {
      const x = p.x + dx, y = p.y + dy, k = x >= 0 && y >= 0 && x < sheet.w && y < sheet.h && letters[y * sheet.w + x];
      if (k === p.k) n += 1;
      else if (k && K.material(k) && K.material(k) === K.material(p.k)) n += 0.6;
    }
    if (n > best.n) best = { dx, dy, n, match: +(n / pts.length).toFixed(2) };
  };
  for (let dy = Math.round(cy - reach); dy <= cy + reach; dy += K.u) for (let dx = Math.round(cx - reach); dx <= cx + reach; dx += K.u) test(dx, dy);
  const b = best;
  if (K.u > 1) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) test(b.dx + i, b.dy + j);
  return best;
}

/** → { text, notes } */
export function draft(s, kind, png, cell, cols, rows, names) {
  const K = kit(s), { T, u, hand, holding, bodyTags, material: M } = K, body = s.cfg.body, sheets = cells(png, cell, cols, rows), notes = [];
  const armOf = { near: T.nearArm, far: T.farArm }, sleeve = (side) => K.used([armOf[side]]).filter((m) => !hand.includes(m));
  const sleeves = [...new Set([...sleeve("near"), ...sleeve("far")])], main = sleeves[0], armMats = new Set([...sleeves, ...hand]);
  const points = (sheet, letters, keep) => letters.flatMap((k, i) => {
    const p = { x: i % sheet.w, y: (i / sheet.w) | 0, k, i };
    return k !== "." && keep(p) ? [p] : [];
  });
  const write = (sheet, pick) => writeRuns(Array.from({ length: sheet.h }, (_, y) => {
    const row = Array.from({ length: sheet.w }, (_, x) => [x, pick.get(y * sheet.w + x)]);
    return row.filter(([, tag]) => tag);
  }));

  // the head: parts that lie entirely in the upper half of the figure
  const body0 = [...K.seen.values()].filter((p) => bodyTags.includes(p.t)), half = Math.min(...body0.map((p) => p.y)) * 0.55;
  const headTags = bodyTags.filter((t) => t === T.face || t === T.hat || t === T.fringe || body0.filter((p) => p.t === t).every((p) => p.y < half));

  /** The arm that holds the weapon in a whole-body drawing: the sleeve that reaches furthest to its side, and the fist next to it. */
  function weaponArm(sheet, letters, pick) {
    if (!K.W) return;
    const pts = points(sheet, letters, (p) => armMats.has(M(p.k))), map = new Map(pts.map((p) => [at(p.x, p.y), p])), seen = new Set(), arms = [];
    for (const p of pts) {
      if (M(p.k) !== main || seen.has(p)) continue;
      const stack = [[p, 0]], g = [];
      seen.add(p);
      while (stack.length) { // trims may interrupt the sleeve for a pixel or two
        const [a, n] = stack.pop();
        g.push(a);
        for (const [i, j] of AROUND) {
          const q = map.get(at(a.x + i, a.y + j));
          if (!q || seen.has(q)) continue;
          const gap = M(q.k) === main || hand.includes(M(q.k)) ? 0 : n + 1;
          if (gap <= 2 * u) { seen.add(q); stack.push([q, gap]); }
        }
      }
      const cloth = g.filter((q) => M(q.k) === main);
      if (cloth.length > (u > 1 ? 30 : 8)) arms.push({ g, x: middle(cloth)[0] });
    }
    const arm = arms.sort((a, b) => (holding === "far" ? b.x - a.x : a.x - b.x))[0], few = u > 1 ? 15 : 5;
    if (!arm) return notes.push("no sleeve found for the hand with the weapon, write it by hand");
    let fist = arm.g.filter((p) => hand.includes(M(p.k)));
    if (fist.length < few) { // it isn't joined to the sleeve: take the nearest patch of skin of a fitting size
      const gap = (g) => Math.min(...g.flatMap((q) => arm.g.map((p) => Math.abs(p.x - q.x) + Math.abs(p.y - q.y))));
      const near = groups(pts.filter((p) => hand.includes(M(p.k)) && !arm.g.includes(p))).map((g) => ({ g, d: gap(g) }));
      const fits = near.filter(({ g, d }) => g.length > few && g.length < (u > 1 ? 90 : 45) && d <= 4 * u).sort((a, b) => a.d - b.d);
      if (fits.length) fist = fist.concat(fits[0].g);
    }
    for (const p of arm.g) pick.set(p.i, "A");
    for (const p of fist) pick.set(p.i, "F");
    for (let n = 0; n < 4; n++) for (let i = sheet.w; i < sheet.w * (sheet.h - 1); i++) { // pixels enclosed by them belong to them
      if (letters[i] === "." || pick.has(i)) continue;
      const next = [1, -1, sheet.w, -sheet.w].map((d) => pick.get(i + d)), a = next.filter((c) => c === "A").length, f = next.filter((c) => c === "F").length;
      if (a + f >= 3) pick.set(i, f >= 3 ? "F" : "A");
    }
    if (!fist.length) notes.push("no fist found, mark it as F by hand");
  }

  /** Below the waist: cloth is the skirt, its darkest tone between two folds the lining, everything else a leg, which is dropped. */
  function skirts(sheet, letters, pick, x0, y0) {
    const below = points(sheet, letters, (p) => p.y >= y0 + body.cut && !pick.has(p.i)), cloth = [], rowsOf = new Map(), dark = K.letter(K.skirt[0], 0);
    for (const p of below) K.skirt.includes(M(p.k)) ? cloth.push(p) : pick.set(p.i, "D");
    for (const p of cloth) (rowsOf.get(p.y) ?? rowsOf.set(p.y, []).get(p.y)).push(p);
    const inner = new Set();
    for (const r of rowsOf.values()) {
      const a = r.findIndex((p) => p.k !== dark), b = r.findLastIndex((p) => p.k !== dark);
      r.forEach((p, n) => { if (n > a + 1 && n < b - 1 && [r[n - 1], p, r[n + 1]].every((q) => q?.k === dark)) inner.add(p.i); });
    }
    const pieces = groups(cloth.filter((p) => !inner.has(p.i))), flap = (p) => p.x - x0 > body.flapX && p.y - y0 > body.hemWalk;
    pieces.forEach((g, n) => {
      const scrap = n > 0 && g.length < pieces[0].length * 0.15, own = g.filter((p) => M(p.k) === K.skirt[0]).length > g.length / 2;
      const inside = own && g.some((p) => AROUND.some(([a, b]) => inner.has(p.i + a + b * sheet.w)));
      for (const p of g) pick.set(p.i, scrap ? (inside ? "I" : "D") : flap(p) ? "V" : "O");
    });
    for (const i of inner) pick.set(i, "I");
  }

  /** Both arms on a sheet of arms: sleeves and hands that aren't where the standing figure has the same material. */
  function bothArms(sheet, letters, pick, { dx, dy }) {
    const figure = new Map([...K.seen].filter(([, p]) => bodyTags.includes(p.t))), behind = (x, y) => figure.get(at(x - dx, y - dy));
    const moved = points(sheet, letters, (p) => armMats.has(M(p.k)) && M(behind(p.x, p.y)?.k) !== M(p.k));
    for (const g of groups(moved)) {
      const cloth = g.filter((p) => M(p.k) === main), own = new Map(g.map((p) => [at(p.x, p.y), p]));
      if (cloth.length <= 5) continue;
      const side = middle(cloth)[0] - dx < 0 ? "near" : "far";
      for (let n = 0; n < 6; n++) for (const q of [...own.values()]) for (const [i, j] of SIDES) { // outlines and trims around them
        const x = q.x + i, y = q.y + j, o = y * sheet.w + x;
        if (x < 0 || x >= sheet.w || own.has(at(x, y)) || !M(letters[o])) continue;
        const enclosed = SIDES.filter(([a, b]) => own.has(at(x + a, y + b))).length >= 3;
        if (!behind(x, y) || enclosed) own.set(at(x, y), { x, y, k: letters[o], i: o });
      }
      for (const p of own.values()) pick.set(p.i, K.W && side === holding && hand.includes(M(p.k)) ? "F" : side === "near" ? "N" : "A");
    }
  }

  const without = K.gearOnly, out = [], legs = [], legMats = K.used(K.legs);
  sheets.forEach((sheet, n) => {
    const name = names[n], pick = new Map();
    if (!name || name === "-") return;
    if (kind === "legs") {
      const letters = colors(K, sheet, Object.keys(K.art.mats).filter((m) => !legMats.includes(m))), [leg, ...scraps] = groups(points(sheet, letters, () => true));
      if (!leg) return notes.push(`cell ${n + 1} is empty`);
      for (const p of scraps.flat()) pick.set(p.i, "D");
      const top = Math.min(...leg.map((p) => p.y)), low = Math.max(...leg.map((p) => p.y)) + 1;
      return legs.push({ n, name, top, low, x: middle(leg.filter((p) => p.y < top + 2 * u))[0], runs: write(sheet, pick) });
    }
    const letters = colors(K, sheet, without), lowest = Math.max(...points(sheet, letters, () => true).map((p) => p.y)) + 1;
    let o;
    if (kind === "arms" || kind === "walk") o = locate(K, sheet, letters, kind === "arms" ? bodyTags : headTags, [sheet.w / 2, sheet.h - 3 * u, 6 * u]);
    else o = locate(K, sheet, letters, headTags, [sheet.w / 2, sheet.h - 3 * u, Math.round(sheet.w / 3)]);
    if (kind === "body") o.dy = lowest;
    if (o.match < 0.6) notes.push(`cell ${n + 1} matches the standing figure only ${o.match}: check its origin`);
    if (kind === "arms") bothArms(sheet, letters, pick, o);
    if (kind === "body" || kind === "run") weaponArm(sheet, letters, pick);
    if ((kind === "walk" || kind === "run") && K.skirt.length) skirts(sheet, letters, pick, o.dx, o.dy);
    out.push(`cell ${n + 1} ${name} ${o.dx} ${o.dy}   # match ${o.match}\n${write(sheet, pick)}`);
  });
  // walking and running legs have one ground line each, the lowest row any of their feet touches
  const tall = -Math.min(...[...K.seen.values()].filter((p) => p.t === T.nearLeg).map((p) => p.y));
  for (const gait of ["w", "r"]) {
    const mine = legs.filter((l) => l.name[0] === gait), ground = Math.max(...mine.map((l) => l.low));
    for (const l of mine) out.push(`cell ${l.n + 1} ${l.name} ${l.x} ${ground}   # ${ground - l.top} tall; ${tall} show in the standing figure\n${l.runs}`);
  }

  const held = (side) => K.W && side === holding, layers = [];
  const heldArm = [["A", "sleeve", ...sleeve(holding)], ["F", "fist", ...hand]];
  if (kind === "arms") {
    layers.push(["N", "near-arm", ...(held("near") ? sleeve("near") : K.used([T.nearArm]))]);
    layers.push(["A", ...(held("far") ? ["sleeve", ...sleeve("far")] : ["far-arm", ...K.used([T.farArm])])], ...(K.W ? [heldArm[1]] : []));
  }
  if (K.W && (kind === "body" || kind === "run")) layers.push(...heldArm);
  if ((kind === "walk" || kind === "run") && K.skirt.length) layers.push(["O", "skirt", ...K.skirt], ["V", "flap", ...K.skirt], ["I", "lining", ...K.skirt]);
  if (kind !== "arms") layers.push(["D", "drop"]);
  layers.push(kind === "legs" ? ["*", "leg", ...legMats] : ["*", kind === "walk" ? "drop" : "body"]);
  return {
    notes: [...new Set(notes)],
    text: [
      `image ${path.relative(s.dir, path.resolve(png))} ${cell} ${cols} ${rows}`, `kind ${kind}`,
      ...(without.length && kind !== "legs" ? [`without ${without.join(" ")}`] : []),
      ...(layers.some((l) => l[1] === "lining") ? [`lining ${K.skirt[0]} 1`] : []),
      ...layers.map((l) => `layer ${l.join(" ")}`), "", ...out.map((c) => c.trimEnd()), "",
    ].join("\n"),
  };
}
