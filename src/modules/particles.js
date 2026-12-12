// Particles: sparks, debris, dust, ice chips, motes. Each particle follows a closed-form path
// (spawn point + initial velocity + drag + gravity), so any frame can be computed on its own.
// Techniques follow pixelfx and Sprite Fusion's open-source effects (both MIT); see NOTICE.md.

import schema from "../schema/particles.js?v=b4d6b2eef7";
import * as FxParticles from "../core/particles.js?v=b4d6b2eef7";

export default {
  ...schema,
  prepare(p, ctx, rng) {
    const cfg = {
      count: p.count, emit_shape: p.emit_shape, emit_radius: p.emit_radius, emit_height: p.emit_height,
      angle: ctx.angle, spread: p.spread, speed: p.speed, speed_random: p.speed_random,
      life: p.life, life_random: p.life_random, emit_mode: p.emit_mode, emit_time: p.emit_time,
      size: p.size, size_random: p.size_random, spin: p.spin, mirror: p.mirror, squash: p.squash,
      sphere: p.sphere, emit_rise: p.emit_rise, text: p.text,
    };
    const table = FxParticles.spawn(cfg, rng);
    if (p.use_floor && p.bounce > 0 && p.flow !== "gather") FxParticles.bouncePaths(table, p.gravity, p.drag, p.floor_y, p.bounce);
    return { table };
  },
  render(buf, p, st, u, ctx) {
    const cfg = {
      shape: FxParticles.shapeIndex(p.shape), size_end: p.size_end, gravity: p.gravity,
      drag: p.drag, cool: p.cool, bright: p.bright, flicker: p.flicker,
      streak_len: p.streak_len, loop: ctx.loop, ox: ctx.ox, oy: ctx.oy,
      gather: p.flow === "gather", sway: p.sway,
      opacity: p.opacity, thin: p.thin, soft: p.soft_edge,
      glow: p.glow, glow_size: p.glow_size, glow_tone: p.glow_tone,
      flicker_from: p.flicker_from, flicker_rate: p.flicker_rate, fade_from: p.fade_from, trail: p.trail,
      split: p.split, split_at: p.split_at, split_speed: p.split_speed, split_life: p.split_life,
      emit_head: p.emit_head, emit_rise: p.emit_rise, emit_time: p.emit_time,
    };
    if (p.use_floor) cfg.floor_y = p.floor_y;
    FxParticles.draw(buf, st.table, cfg, u);
    return 1;
  },
};
