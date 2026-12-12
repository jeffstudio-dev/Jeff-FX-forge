// Rendering entry point: preset → job → frames.
//
// A preset is plain data: { id, globals: {...}, layers: [{ module, name, params: {...}, ...layer settings }] }.
// makeJob() resolves it once (random tables, palettes); job.frame(f) renders any frame on its own.

import * as P from "./params.js?v=b4d6b2eef7";
import { GLOBAL_DEFS, LAYER_DEFS, DISSOLVE_OPTIONS } from "./globals.js?v=b4d6b2eef7";
import { colorsOf, ditherTable, parseColor, BAYER4 } from "./palette.js?v=b4d6b2eef7";
import { Rng, mixSeed } from "./rng.js?v=b4d6b2eef7";
import { Buffer } from "./buffer.js?v=b4d6b2eef7";
import { Post } from "./post.js?v=b4d6b2eef7";
import { f32, clamp, roundi, fposmod, degToRad, v2rotated } from "./math.js?v=b4d6b2eef7";

const DISSOLVE_IDS = DISSOLVE_OPTIONS.map((o) => o[0]);
const OUTLINE_IDS = ["none", "outer", "inner", "selective"];
export const MAX_CANVAS = 1024;

// New layer: layer defaults, then the module's own defaults, then the given settings.
export function makeLayer(module, settings = {}) {
  const layer = P.defaults(LAYER_DEFS);
  const md = module.layerDefaults || {};
  for (const d of LAYER_DEFS) {
    if (Object.prototype.hasOwnProperty.call(settings, d.id)) layer[d.id] = settings[d.id];
    else if (Object.prototype.hasOwnProperty.call(md, d.id)) layer[d.id] = md[d.id];
  }
  layer.module = module.id;
  layer.name = settings.name ?? module.name;
  layer.params = { ...(settings.params || {}) };
  return layer;
}

// Fill in every missing value and fix invalid ones (layers of unknown modules are dropped).
export function normalizePreset(preset, modules) {
  const globals = P.normalize(GLOBAL_DEFS, preset.globals || {});
  const layers = [];
  for (const raw of preset.layers || []) {
    const m = modules[raw.module];
    if (!m) continue;
    const base = makeLayer(m, raw);
    const nl = P.normalize(LAYER_DEFS, base);
    nl.module = m.id;
    nl.name = base.name;
    nl.params = P.normalize(m.params, base.params);
    layers.push(nl);
  }
  return { globals, layers };
}

export function durationsFor(frameCount, holdFrame, holdMult) {
  const out = new Float32Array(frameCount).fill(1);
  if (holdFrame >= 1 && holdFrame <= frameCount) out[holdFrame - 1] = Math.max(holdMult, 1);
  return out;
}

export class Job {
  // One-shot effects sample each frame at its middle (no empty first/last frame); loops start at 0.
  frameTime(f) {
    return this.loop ? f / this.frameCount : (f + 0.5) / this.frameCount;
  }

  totalSeconds() {
    let sum = 0;
    for (const d of this.durations) sum += d;
    return sum / Math.max(this.fps, 1);
  }

  // Render frame f → { pixels: Uint8ClampedArray (RGBA, w × h), opaque, edge, bbox }
  frame(f) {
    const t = this.frameTime(f);
    const parts = [];
    for (const layer of this.layers) {
      const t0 = layer.t0, dur = layer.t1 - t0;
      if (dur <= 0.0001) continue;
      let u = (t - t0) / dur;
      if (this.loop) u = fposmod(u, 1);
      else if (u < 0 || u > 1) continue;
      const buf = new Buffer(this.w, this.h);
      const fade = clamp(layer.module.render(buf, layer.params, layer.state, u, layer.ctx), 0, 1);
      parts.push({ buf, fade, r: layer.r, g: layer.g, b: layer.b, outline: layer.outline, dissolve: layer.dissolve, keep: layer.keep });
    }
    return new Post(this.w, this.h).run(parts, this.post);
  }
}

// opts: direction (overrides the global direction), seed_offset
export function makeJob(preset, modules, opts = {}) {
  const norm = normalizePreset(preset, modules);
  const g = norm.globals;
  const sc = g.size_scale;
  const job = new Job();
  job.id = preset.id;
  job.w = clamp(roundi(g.canvas_w * sc), 1, MAX_CANVAS);
  job.h = clamp(roundi(g.canvas_h * sc), 1, MAX_CANVAS);
  job.frameCount = g.frames;
  job.fps = g.fps;
  job.loop = g.loop;
  job.durations = durationsFor(job.frameCount, g.hold_frame, g.hold_mult);
  job.origin = [f32(g.origin_x * job.w), f32(g.origin_y * job.h)];
  job.belowActors = g.below_actors;
  job.layers = [];
  const direction = opts.direction ?? g.direction;
  const seed = Math.trunc(g.seed) + Math.trunc(opts.seed_offset ?? 0);
  const palettes = { main: colorsOf(g.palette_main), accent: colorsOf(g.palette_accent), smoke: colorsOf(g.palette_smoke) };
  let index = 0;
  for (const l of norm.layers) {
    index += 1;
    if (!l.enabled) continue;
    const m = modules[l.module];
    const params = P.applyScale(m.params, l.params, sc);
    const follow = l.follow_dir;
    const ctx = { w: job.w, h: job.h, scale: sc, frames: job.frameCount, loop: job.loop, bayer: BAYER4, light: g.light };
    ctx.angle = degToRad((follow ? direction : 0) + l.angle_offset);
    ctx.cos_a = Math.cos(ctx.angle);
    ctx.sin_a = Math.sin(ctx.angle);
    let off = [f32(f32(l.offset_x) * f32(sc)), f32(f32(l.offset_y) * f32(sc))];
    if (follow) off = v2rotated(off, degToRad(direction));
    ctx.ox = job.origin[0] + off[0];
    ctx.oy = job.origin[1] + off[1];
    ctx.seed = mixSeed(seed, index);
    const rng = new Rng(ctx.seed);
    const state = m.prepare(params, ctx, rng);
    const cols = palettes[l.palette_slot];
    job.layers.push({
      module: m, params, state, ctx, t0: l.t_start, t1: l.t_end,
      r: Float32Array.from(cols, (c) => c.r), g: Float32Array.from(cols, (c) => c.g), b: Float32Array.from(cols, (c) => c.b),
      outline: l.outline, keep: !!m.keepTiny, dissolve: DISSOLVE_IDS.indexOf(l.dissolve),
    });
  }
  const main = palettes.main;
  job.post = {
    bayer: BAYER4,
    dither_tab: ditherTable(g.dither),
    dither_strength: g.dither !== "none" ? g.dither_strength : 0,
    dissolve: DISSOLVE_IDS.indexOf(g.dissolve),
    alpha_levels: g.alpha_levels,
    cleanup: g.cleanup,
    min_cluster: g.min_cluster,
    outline: OUTLINE_IDS.indexOf(g.outline),
    outline_width: g.outline_width,
    outline_square: g.outline_corner === "square",
    outline_rgb: g.outline_color_mode === "darkest" ? main[0] : parseColor(g.outline_color),
    soft: g.soft,
    glow_rgb: main[Math.max(main.length - 2, 0)],
    light: g.light,
    flip_h: g.flip_h,
    flip_v: g.flip_v,
  };
  return job;
}
