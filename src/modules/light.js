// Light: additive light only, no pixels. Flashes on hits and explosions, pools of light on the ground.
// Rises to full strength within `attack`, then fades with the square of the remaining life.

import schema from "../schema/light.js?v=4f7e1c7b79";
import { clamp, lerp, maxf, periodicNoise } from "../core/math.js?v=4f7e1c7b79";

export default {
  ...schema,
  prepare(p, ctx, rng) {
    return { noise: periodicNoise(64, 2, rng) };
  },
  render(buf, p, st, u, ctx) {
    const attack = p.attack;
    let k = p.strength;
    let grow = 1;
    if (attack > 0 && u < attack) {
      const a = u / attack;
      k *= a;
      grow = a;
    } else {
      const rest = 1 - clamp((u - attack) / maxf(1 - attack, 0.001), 0, 1);
      k *= rest * rest;
    }
    if (p.flicker > 0) {
      const noise = st.noise;
      k *= 1 - p.flicker * noise[Math.trunc(u * 4 * noise.length) % noise.length];
    }
    const r = p.radius * lerp(p.start, 1, grow);
    buf.glow(ctx.ox, ctx.oy, r, k, p.tone, p.squash);
    return 1;
  },
};
