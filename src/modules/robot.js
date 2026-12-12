// Robot: a full-color 3D pixel robot playing its loop (Boxy and Bean walk, Buzz and Beep hover).
// Unlike the other modules it does not paint palette intensities: it renders its own colors and light
// (src/robots/) and hands them to the compositor as direct color (buf.rgb), so palettes and dither leave it alone.
// The robot stands on the layer's origin (Boxy and Bean: between the feet; Buzz: the rotor hub; Beep: below its center).

import schema from "../schema/robot.js?v=b4d6b2eef7";
import { ROBOTS, loopMs, settingsFor, drawRobot } from "../robots/index.js?v=b4d6b2eef7";

export default {
  ...schema,
  prepare(p) {
    const id = ROBOTS[p.robot] ? p.robot : "boxy";
    const settings = settingsFor(id, {
      turn: p.turn, stride: p.stride, armWalk: p.arm_swing, skids: p.skids, expr: p.face, jetLen: p.jet_length,
      allH: p.hue, allS: p.saturation, allL: p.lightness,
    });
    return { id, settings, ms: loopMs(ROBOTS[id]) };
  },
  render(buf, p, st, u, ctx) {
    // a hair past the frame's start time, so frames that land exactly on a step boundary don't round back a step
    const ms = u * st.ms + 1e-3;
    drawRobot(st.id, st.settings, ms, ctx.w, ctx.h, Math.round(ctx.ox), Math.round(ctx.oy)).toBuffer(buf, ctx.light ?? 1);
    return 1;
  },
};
