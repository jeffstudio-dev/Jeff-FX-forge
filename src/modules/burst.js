// Ray burst: hit sparks, star flashes. A flash at the center, spiky rays shoot out,
// their roots detach from the center, then they thin out and dissolve. Below 360° it sprays along the direction.
// Techniques follow pixelfx and Sprite Fusion's open-source effects (both MIT); see NOTICE.md.

import schema from "../schema/burst.js?v=4f7e1c7b79";
import { TAU, PI, applyEase, smoothstep, maxf, degToRad } from "../core/math.js?v=4f7e1c7b79";
import { star } from "../core/particles.js?v=4f7e1c7b79";

export default {
  ...schema,
  prepare(p, ctx, rng) {
    const n = p.rays;
    const spread = degToRad(p.spread);
    const full = spread >= TAU - 0.01;
    const angles = new Float32Array(n), lens = new Float32Array(n);
    const step = (full ? TAU : spread) / n;
    for (let i = 0; i < n; i++) {
      const base = full ? TAU * i / n : -spread * 0.5 + step * (i + 0.5);
      angles[i] = base + (rng.randf() - 0.5) * p.angle_random * step;
      let l = 1 - p.length_random * rng.randf();
      if (i % 2 === 1) l *= 1 - p.alternate * 0.55;
      lens[i] = l;
    }
    return { angles, lens };
  },
  render(buf, p, st, u, ctx) {
    const { angles, lens } = st;
    const { length, width, inner, detach, ray_time: rayTime } = p;
    const ox = ctx.ox, oy = ctx.oy;
    const t = u / rayTime;
    if (t < 1) {
      const e = applyEase(p.easing, t);
      const cool = 1 - 0.35 * t;
      for (let i = 0; i < angles.length; i++) {
        const ang = ctx.angle + angles[i];
        const dx = Math.cos(ang), dy = Math.sin(ang);
        const lf = lens[i];
        const l = length * lf;
        const r0 = inner * l * 0.6;
        const head = r0 + (l - r0) * e;
        const tail = r0 + (head - r0) * detach * smoothstep(0, 1, t);
        const wr = maxf(width * Math.sqrt(lf) * (1 - 0.75 * t) * 0.5, 0.5);
        if (head - tail < 0.5) continue;
        buf.capsule(ox + dx * tail, oy + dy * tail, ox + dx * head, oy + dy * head, wr, 0.45, cool, 0.78 * cool, 1);
      }
    }
    const flash = p.flash, flashTime = p.flash_time;
    if (flash !== "none" && u < flashTime) {
      const ft = u / flashTime;
      const r = p.flash_size * (1 - ft * ft);
      if (r >= 0.5) {
        if (flash === "star") star(buf, ox, oy, r, ctx.angle + PI * 0.25, 1, 1);
        else if (flash === "disc") buf.disc(ox, oy, r, 1, 0.85, 1);
        else if (flash === "diamond") buf.diamond(ox, oy, r, 1, 0.85, 1);
      }
    }
    if (p.light > 0 && u < flashTime) {
      const lk = 1 - u / flashTime;
      buf.glow(ox, oy, p.light_size, p.light * lk * lk, 0.85);
    }
    return 1 - 0.85 * smoothstep(0.6, 1, u);
  },
};
