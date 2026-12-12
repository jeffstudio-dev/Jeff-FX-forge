// The four robots: Boxy and Bean (wind-up walkers), Buzz (rotor egg) and Beep (screen-faced jet ball).
// Each one: defaults (every design value), frames (the action, [{ d: ms, ...pose }], looping), optional seconds,
// and draw(canvas, frame, settings, ms). The robot module (src/modules/robot.js) plays them inside Jeff FX.

import { BOXY, BEAN } from "./tinbot.js?v=b4d6b2eef7";
import { BUZZ } from "./buzz.js?v=b4d6b2eef7";
import { BEEP } from "./beep.js?v=b4d6b2eef7";
import { Canvas } from "./paint.js?v=b4d6b2eef7";
import { makeTune, frameAt } from "./tint.js?v=b4d6b2eef7";

export const ROBOTS = { boxy: BOXY, bean: BEAN, buzz: BUZZ, beep: BEEP };

/** Length of a robot's loop in milliseconds. */
export const loopMs = (R) => (R.seconds ? R.seconds * 1000 : R.frames.reduce((s, f) => s + f.d, 0));

/** Settings for a robot from its defaults plus overrides (design value names, see each robot's DEFAULTS). */
export const settingsFor = (id, over) => makeTune(ROBOTS[id].defaults, over);

/** Draw robot `id` at ms into its loop on a w × h canvas, its origin at (ox, oy). */
export function drawRobot(id, settings, ms, w, h, ox, oy) {
  const R = ROBOTS[id];
  const cv = new Canvas(w, h).place(ox, oy);
  const { i } = frameAt(R.frames, ms);
  R.draw(cv, R.frames[i], settings, ms);
  return cv;
}
