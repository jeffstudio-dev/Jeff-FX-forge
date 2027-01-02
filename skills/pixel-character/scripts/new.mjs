// Starts a character folder.
//   node new.mjs folder Name [--sizes small,big] [--weapon far|near|none] [--no-skirt]
// small is about 57 pixels tall with a hat, the height the library's effects are made for; big is about 112, for close-ups. Each
// size is drawn on its own, neither is a scaled copy. --weapon: the hand that holds it, far = the one away from the viewer.
import fs from "node:fs";
import path from "node:path";
import { main } from "./pixels.mjs";

const SIZES = { small: { canvas: [144, 96], origin: [72, 86], u: 1 }, big: { canvas: [284, 184], origin: [142, 166], u: 2 } };
const template = (f) => fs.readFileSync(new URL(`../assets/template/${f}`, import.meta.url), "utf8");

const sizeConfig = (size, { canvas, origin, u }, hand, skirt) => `    ${size}: {
      canvas: [${canvas.join(", ")}], origin: [${origin.join(", ")}], // one canvas and one origin for every action; check.mjs says when it is too small
      tags: {${skirt ? "" : ' skirt: [], lining: "" '}}, // letters that differ from the engine's, see TAGS in src/figures/actor.js
      sink: "CfFHB", // parts that go down with a breath or a step; the arms always do
      // parts that trail behind: rows from \`from\` down one beat late, rows from \`to\` down another beat later
      sway: { B: { from: ${-35 * u}, to: ${-29 * u}, by: ["hair", "tip"] }${skirt ? `, T: { from: ${-16 * u}, to: ${-10 * u}, by: ["hem", "hem2"] }` : ""} },
      farTone: {}, // the far leg one tone darker, for example { boot: [0, 0, 1, 2, 2] }: which tone replaces tones 1, 2, 3 ...
      // waist: the row where a lean bends · torso: from there to the top · cut: the row where walking legs are joined on ·
      // hem, hemWalk: lower edge of the skirt or coat when running, walking · line: letter of the outline, from art.mjs ·
      // hip, hipRun: how far off the middle the legs hang when walking, running
      body: {
        waist: ${-24 * u}, torso: ${33 * u}, cut: ${-19 * u}, hem: ${-17 * u}, hemWalk: ${-17 * u}, line: "",
        hip: { near: ${-u}, far: ${u} }, hipRun: { near: 0, far: 1 },
      },${hand === "none" ? "" : `
      // planted: it stands on the ground while idle · shaft: letter of the shaft · head: letters of the head · nut: where the head
      // sits on the shaft · up: from hand to head · length: of the shaft · color: letters across the shaft, t from 0 (head) to 1 (foot)
      weapon: { hand: "${hand}", planted: true, shaft: "S", head: ["N"], nut: [0, 0], up: ${13 * u}, length: ${38 * u}, color: (t) => ["?", "?"] },`}
      // glow: { part: "N", mat: "gem" }, // a part and its material that can light up
    },`;
const roleFile = (name, sizes, hand, skirt) => `// Setup of ${name}. Letters are the parts of parts.txt. Lengths are pixels: y is negative upwards with 0 on the ground, x is positive
// forward with 0 between the feet. Read the numbers off the ruler: node look.mjs ruler out.png folder:size
export default {
  name: ${JSON.stringify(name)},
  sizes: {
${sizes.map((s) => sizeConfig(s, SIZES[s], hand, skirt)).join("\n")}
  },
};
`;

await main(import.meta.url, ({ rest, flag, option }) => {
  const sizes = option("--sizes", "small").split(","), hand = option("--weapon", "far"), skirt = !flag("--no-skirt"), [dir, name] = rest;
  if (!dir || !name || !["far", "near", "none"].includes(hand) || sizes.some((s) => !SIZES[s])) return "usage";
  if (fs.existsSync(path.join(dir, "role.mjs"))) throw new Error(`there is a character in ${dir} already`);
  const write = (f, text) => {
    const file = path.join(dir, f);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text.replaceAll("__NAME__", name));
    console.log(file);
  };
  fs.mkdirSync(path.join(dir, "gemini"), { recursive: true });
  write("role.mjs", roleFile(name, sizes, hand, skirt));
  write("actions.mjs", template("actions.mjs").replace("__HAS_WEAPON__", hand !== "none").replace("__HAND__", hand === "none" ? "far" : hand));
  const drop = `${skirt ? "" : "IKTU"}${hand === "none" ? "SNh" : ""}`;
  const parts = template("parts.txt").split("\n").filter((l) => !(l.startsWith("part ") && drop.includes(l[5]))).join("\n");
  for (const s of sizes) { write(`${s}/parts.txt`, parts); write(`${s}/eyes.txt`, template("eyes.txt")); }
  console.log(`\nnext: node snap.mjs picture.png ${path.join(dir, sizes[0], "pixels.png")} --raw, then fill in parts.txt`);
});
