// Figure: a full-color pixel character playing one of its actions, one pose per frame (src/figures/).
// Like the robots it brings its own colors (buf.rgb), so palettes and dither leave it alone. It stands on the layer's origin,
// between the feet; every action of a size shares one canvas and origin, so a game can swap them without the sprite jumping.

import schema from "../schema/figure.js?v=766402eb33";
import { Canvas } from "../robots/paint.js?v=766402eb33";
import { tintRamp } from "../robots/tint.js?v=766402eb33";
import { FIGURES } from "../figures/index.js?v=766402eb33";

const GLOW = { action: undefined, off: 0, lit: 3 };

export default {
  ...schema,
  prepare(p) {
    const fig = FIGURES[p.figure](p.size), A = fig.ACTIONS[p.action];
    // `<material>_hue` turns one material, the rest applies to all of them
    const mats = fig.materials((c, m) => tintRamp(tintRamp(c, p[m + "_hue"] ?? 0), p.hue, p.saturation / 100, p.lightness / 100));
    const tweaks = { blink: p.blink, sway: p.sway / 100, bounce: p.bounce / 100, tilt: p.weapon_tilt, reach: p.weapon_reach / 100, glow: GLOW[p.glow] };
    return { fig, A, mats, tweaks };
  },
  render(buf, p, { fig, A, mats, tweaks }, u, ctx) {
    // frame by frame, not stretched: with fewer frames a loop plays fewer rounds, a one-shot stops earlier
    const f = Math.floor(u * ctx.frames + 1e-4), n = A.poses.length;
    const cv = new Canvas(ctx.w, ctx.h).place(Math.round(ctx.ox), Math.round(ctx.oy));
    fig.draw((x, y, c) => cv.px(x, y, c), p.action, A.loop ? f % n : Math.min(f, n - 1), tweaks, mats);
    cv.toBuffer(buf, ctx.light ?? 1);
    return 1;
  },
};
