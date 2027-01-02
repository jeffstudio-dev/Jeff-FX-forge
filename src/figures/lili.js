// Lili (莉莉), a young mage with a chestnut-headed staff, in two sizes. Each was drawn at its own size, neither is a scaled copy:
//   small: 57 pixels tall with the hat, about as tall as the demo hero, so the library's effects fit her as they are
//   big:   112 pixels tall, for close-ups and large sprites
// Letters of her parts: C upper body · f face · F fringe · H hat · B hair at the back · T, U back and front panel of the skirt
//   K skirt · I lining · L near arm · R far sleeve · h far hand · P, Q legs · S staff · N chestnut husk · G gem

import { actor } from "./actor.js?v=766402eb33";
import { actions } from "./lili_actions.js?v=766402eb33";
import { SMALL, BIG } from "./lili_art.js?v=766402eb33";
import smallMoves from "./lili_small_moves.js?v=766402eb33";
import bigMoves from "./lili_big_moves.js?v=766402eb33";

const SIZES = {
  small: () => ({
    canvas: [144, 96], origin: [72, 86],
    ...actor({
      art: SMALL, moves: smallMoves, actions: actions("small"),
      sink: "CfFHB", glow: { part: "N", mat: "gem" },
      sway: { B: { from: -35, to: -29, by: ["hair", "tip"] }, T: { from: -16, to: -10, by: ["hem", "hem2"] }, U: { from: -12, to: -12, by: ["hem", "hem2"] } },
      farTone: { skin: [0, 1, 1], boot: [0, 0, 1, 2, 2] },
      body: { waist: -24, torso: 33, cut: -19, hem: -17, hemWalk: -17, line: "j", hip: { near: -1, far: 1 }, hipRun: { near: 0, far: 1 } },
      weapon: { hand: "far", planted: true, shaft: "S", head: ["N"], nut: [14, -41], up: 13, length: 38, color: (t) => (t < 0.45 ? ["J", "E"] : ["G", "E"]) },
    }),
  }),
  big: () => ({
    canvas: [284, 184], origin: [142, 166],
    ...actor({
      art: BIG, moves: bigMoves, actions: actions("big"),
      sink: "CfFHB", glow: { part: "G", mat: "gem" },
      sway: { B: { from: -73, to: -62, by: ["hair", "tip"], add: true }, T: { from: -34, to: -21, by: ["hem", "hem2"], add: true }, U: { from: -30, to: -18, by: ["hem", "hem2"] } },
      farTone: { skin: [0, 1, 2, 2], boot: [0, 1, 1, 1, 2] },
      body: { waist: -48, torso: 64, cut: -40, hem: -34, hemWalk: -34, line: "m", hip: { near: -2, far: 2 }, hipRun: { near: 0, far: 1 } },
      weapon: { hand: "far", planted: true, shaft: "S", head: ["N", "G"], nut: [29, -78], up: 26, length: 76, color: (t, i) => (t < 0.4 ? ["S", "W", "T"] : ["S", i % 7 === 3 ? "T" : "V", "S"]) },
    }),
  }),
};

const made = {};
/** Lili in one size ("small" or "big"): { canvas, origin, ACTIONS, parts, materials, draw }. */
export const lili = (size) => (made[size] ??= SIZES[size]());
