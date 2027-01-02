// Checks every frame of a character.
//   node check.mjs knight [knight:small ...] [--steps]      ✗ has to be fixed, ? needs a look; --steps prints where the feet touch down
// It checks: the standing figure against the approved picture · the order of arms, fist, weapon and legs in every frame · the fist
// on the weapon · empty frames, pixels at or beyond the edge of the canvas, pixels below the ground · single-frame flicker · the
// seam of loops · jumps of the head while idle, walking or running · feet that slide · blinking · missing drawings.
import fs from "node:fs";
import path from "node:path";
import { role, frame } from "./lib.mjs";
import { decodePNG, main } from "./pixels.mjs";
import { readParts } from "./trace.mjs";

const TAGS = { nearArm: "L", farArm: "R", fist: "h", nearLeg: "P", farLeg: "Q" };
let wrong = 0, doubts = 0;
const say = (text) => { wrong++; console.log(`  ✗ ${text}`); }, ask = (text) => { doubts++; console.log(`  ? ${text}`); };
const some = (list, n = 8) => list.slice(0, n).join(", ") + (list.length > n ? `, ... (${list.length} in all)` : "");
const percent = (v) => `${(v * 100).toFixed(v < 0.1 ? 1 : 0)}%`;

/** The parts of a pose, pixel by pixel: "x,y" → tags from back to front */
function stack(parts) {
  const cells = new Map(), order = parts.map((p, i) => [p, i]).sort((a, b) => a[0].z - b[0].z || a[1] - b[1]);
  for (const [p] of order) p.rows.forEach((r, j) => [...r].forEach((k, c) => {
    if (k === "." || k === " ") return;
    const id = `${p.at[0] + c + (p.shift?.(j) ?? 0)},${p.at[1] + j}`;
    (cells.get(id) ?? cells.set(id, []).get(id)).push(p.tag);
  }));
  return cells;
}
/** Share of the figure that changes between two frames. */
function change(a, b) {
  let d = 0, n = 0;
  for (let i = 0; i < a.length; i++) { if (a[i] || b[i]) n++; if (a[i] !== b[i]) d++; }
  return n ? d / n : 0;
}

function standing(s) {
  const png = path.join(s.dir, "pixels.png"), table = path.join(s.dir, "parts.txt");
  if (!fs.existsSync(png) || !fs.existsSync(table)) return;
  const { W, H, px } = decodePNG(png), { origin, fixes } = readParts(table), fixed = new Set(fixes.map((f) => `${f.x},${f.y}`)), drawn = stack(s.fig.parts({}));
  let off = 0;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    if (!fixed.has(`${x},${y}`) && px[(y * W + x) * 4 + 3] > 127 !== drawn.has(`${x - origin[0]},${y - origin[1]}`)) off++;
  }
  if (off) say(`the standing figure's outline differs from the picture in ${off} pixels`);
  else console.log("  the standing figure's outline equals the picture");
}

/** Who is in front of whom in one pose → problems */
function order(s, P, T) {
  const W = s.cfg.weapon, gear = W ? [W.shaft, ...W.head] : [], near = W?.hand === "near", u = s.canvas[0] > 200 ? 2 : 1, no = [];
  const still = !P.key && P.run === undefined && !P.legs && !P.near && !P.far && !P.lean && !P.weapon, parts = s.fig.parts(P), all = [...stack(parts).values()];
  const isGear = (t) => gear.includes(t), isBody = (t) => ![T.nearArm, T.farArm, T.fist, "lining", ...gear].includes(t), is = (...tags) => (t) => tags.includes(t);
  /** is a in front of b anywhere? */
  const over = (a, b) => all.some((tags) => { const i = tags.findLastIndex(a), j = tags.findLastIndex(b); return j >= 0 && i > j; });
  if (!still) { // the plain standing pose is the picture itself
    if (!P.key && P.run === undefined && over(isBody, is(T.nearArm))) no.push("the body covers the near arm");
    if (W && !near && over(isGear, isBody)) no.push("the weapon is in front of the body, in the far hand it belongs behind");
    if (W && near && over(isBody, isGear)) no.push("the body covers the weapon, in the near hand it belongs in front");
    if (W && over(isGear, is(T.fist))) no.push("the weapon covers the fist, the fingers belong around it");
    if (W && !near && over(is(T.fist, T.farArm), is(T.nearArm))) no.push("the far arm is in front of the near arm");
    const z = (tag) => parts.filter((p) => p.tag === tag).map((p) => p.z);
    if (P.legs && Math.min(...z(T.nearLeg)) <= Math.max(...z(T.farLeg))) no.push("the near leg isn't in front of the far leg");
  }
  if (W && P.weapon?.x === undefined) {
    if (all.filter((tags) => tags.includes(T.fist) && tags.some(isGear)).length < 3 * u) no.push("the fist isn't on the weapon");
    if (all.filter((tags) => tags.at(-1) === T.fist).length < 4 * u * u) no.push("the hand on the weapon can hardly be seen");
  }
  return no;
}
/** What is wrong with the picture of one frame → problems */
function picture(C, [w, h], ground) {
  const no = [], on = [...C.keys()].filter((i) => C[i]), edge = (i) => i % w === 0 || i % w === w - 1 || i < w || i >= w * (h - 1);
  if (!on.length) no.push("empty");
  if (C.lost) no.push("drawn beyond the canvas, enlarge it");
  else if (on.some(edge)) no.push("touches the edge of the canvas, enlarge it");
  if (on.some((i) => i >= ground * w)) no.push("pixels below the ground");
  return no;
}
/** Share of pixels that take another color for a single frame and go back. Blinking is meant to. */
function flicker(F, poses) {
  const N = F.length;
  let n = 0, all = 0;
  F.forEach((b, i) => {
    const a = F[(i + N - 1) % N], c = F[(i + 1) % N], blinks = [-1, 0, 1].some((k) => poses[(i + k + N) % N].eye);
    b.forEach((v, k) => { if (v) { all++; if (!blinks && a[k] && a[k] === c[k] && v !== a[k]) n++; } });
  });
  return n / all;
}
/** While a foot is on the ground it has to move back exactly one step per frame, or the character slides. */
function feet(s, name, A, T, print) {
  const n = A.cycle ?? A.poses.length, u = s.canvas[0] > 200 ? 2 : 1;
  for (const [tag, leg] of [[T.nearLeg, "near leg"], [T.farLeg, "far leg"]]) {
    const foot = A.poses.slice(0, n).map((P) => {
      const px = [...stack(s.fig.parts(P).filter((p) => p.tag === tag)).keys()].map((k) => k.split(",").map(Number));
      if (!px.length) return null;
      const low = Math.max(...px.map((p) => p[1])), xs = px.filter((p) => p[1] === low).map((p) => p[0]);
      return { a: Math.min(...xs), b: Math.max(...xs), up: -1 - low };
    });
    if (print) console.log(`    ${leg}, step ${A.step}:  ${foot.map((f) => (!f ? "none" : f.up > 0 ? `up ${f.up}` : `${f.a}..${f.b}`)).join("  ")}`);
    const slips = foot.flatMap((f, i) => {
      const g = foot[(i + 1) % n];
      if (!f || !g || f.up > 0 || g.up > 0) return [];
      const off = [g.a - f.a, g.b - f.b].map((d) => d + A.step).sort((a, b) => Math.abs(a) - Math.abs(b))[0]; // heel or toe, whichever holds
      return Math.abs(off) > 1.5 * u ? [`${i}→${(i + 1) % n} by ${off}`] : [];
    });
    if (slips.length) ask(`${name}: the ${leg} slides on the ground: ${some(slips)}`);
    if (foot.every((f) => !f || f.up > 0)) say(`${name}: the ${leg} never touches the ground`);
  }
}

function checkSize(s, print) {
  const T = { ...TAGS, ...s.cfg.tags }, W = s.cfg.weapon, [w, h] = s.canvas, u = w > 200 ? 2 : 1, eyes = s.moves?.eyes;
  standing(s);
  if (W) {
    const letters = new Set([...Array(21).keys()].flatMap((i) => W.color(i / 20, i))), lost = [...letters].filter((k) => !s.art.key[k]);
    if (lost.length) (s.moves ? say : ask)(`weapon.color uses ${lost.join(" ")}, which is not a letter of art.mjs: the shaft can't be drawn at an angle`);
  }
  if (s.skipped) ask(`drawings are missing, left out for now: ${s.skipped.join("; ")}`);
  if (!eyes) ask("no blinking: eyes.txt is missing or empty (fine if no eyes show)");
  for (const [name, A] of Object.entries(s.fig.ACTIONS)) {
    const F = A.poses.map((_, i) => frame(s, name, i)), N = F.length, problems = new Map();
    F.forEach((C, i) => {
      for (const p of [...order(s, A.poses[i], T), ...picture(C, s.canvas, s.origin[1])]) problems.set(p, [...(problems.get(p) ?? []), i]);
    });
    const most = Math.max(0, ...F.slice(1).map((C, i) => change(F[i], C))), seam = A.loop ? change(F.at(-1), F[0]) : 0, odd = flicker(F, A.poses);
    const blinks = A.poses.filter((P) => P.eye).length, round = A.cycle && A.cycle < N ? `, ${A.cycle} a round` : "";
    console.log(`  ${name}: ${N} frames${round}${A.loop ? `, seam ${percent(seam)} (largest change ${percent(most)})` : ""}, flicker ${percent(odd)}${eyes ? `, ${blinks} blinking` : ""}`);
    for (const [p, frames] of problems) say(`${name}, frame ${some(frames)}: ${p}`);
    if (A.loop && seam > most * 1.15 + 0.01) say(`${name} jumps from the last frame to the first`);
    if (name === "idle" || A.step) {
      const tops = F.map((C) => Math.floor(C.findIndex((v) => v) / w)), jumps = tops.map((y, i) => [i, tops[(i + 1) % N] - y]).filter(([, d]) => Math.abs(d) > 3 * u);
      if (jumps.length) ask(`${name}: the top of the head moves several pixels at once: ${some(jumps.map(([i, d]) => `${i}→${(i + 1) % N} by ${d}`))}`);
    }
    if (name === "idle" && odd > 0.006) ask("idle: does it flicker? Some pixels change for a single frame");
    if (name === "idle" && eyes && !blinks) ask("idle never blinks");
    if (A.step) feet(s, name, A, T, print);
  }
}

await main(import.meta.url, async ({ rest, flag }) => {
  const print = flag("--steps");
  if (!rest.length) return "usage";
  for (const who of rest) {
    const [, dir, only] = /^(.*?)(?::(small|big))?$/.exec(who), R = await role(dir);
    for (const [size, s] of Object.entries(R.sizes)) {
      if (only && only !== size) continue;
      console.log(`${R.name}, ${size}: canvas ${s.canvas.join("×")}, origin ${s.origin}`);
      if (!s.art) ask("not traced yet, run trace.mjs");
      else if (s.error) say(`the setup doesn't work: ${s.error.message}`);
      else checkSize(s, print);
    }
  }
  console.log(wrong ? `${wrong} to fix${doubts ? `, ${doubts} to look at` : ""}` : doubts ? `nothing wrong, ${doubts} to look at` : "all good");
  process.exitCode = wrong ? 1 : 0;
});
