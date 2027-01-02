// Jeff FX — pixel-art battle effects in plain JavaScript (no dependencies, works in browsers and Node).
//
//   import { list, get, makeJob } from "./src/index.js?v=766402eb33";
//   const job = makeJob("grenade_frost", { globals: { seed: 7 } });
//   const { pixels } = job.frame(10);   // Uint8ClampedArray, RGBA, job.w × job.h
//
// Every effect is a preset: plain data (canvas, timing, palettes, layers of modules with parameters).
// Overrides change any of it: { globals: {...}, layers: { 0: { params: {...}, ...layer settings } } }.

import { makeJob as makeJobFromPreset, normalizePreset, makeLayer } from "./core/renderer.js?v=766402eb33";
import { GLOBAL_DEFS, LAYER_DEFS, GROUP_NAMES } from "./core/globals.js?v=766402eb33";
import { PALETTES, THEMES, themeSlots } from "./core/palette.js?v=766402eb33";
import { composeDemo, hasDemo, SHOWS } from "./stage/demo.js?v=766402eb33";

import angelGuard from "./modules/angel_guard.js?v=766402eb33";
import anqi from "./modules/anqi.js?v=766402eb33";
import bipolarVoid from "./modules/bipolar_void.js?v=766402eb33";
import burst from "./modules/burst.js?v=766402eb33";
import dragon from "./modules/dragon.js?v=766402eb33";
import dragonClaw from "./modules/dragon_claw.js?v=766402eb33";
import gatling from "./modules/gatling.js?v=766402eb33";
import glyph from "./modules/glyph.js?v=766402eb33";
import grenade from "./modules/grenade.js?v=766402eb33";
import light from "./modules/light.js?v=766402eb33";
import lightningThrust from "./modules/lightning_thrust.js?v=766402eb33";
import particles from "./modules/particles.js?v=766402eb33";
import ring from "./modules/ring.js?v=766402eb33";
import taiji from "./modules/taiji.js?v=766402eb33";
import windOrb from "./modules/wind_orb.js?v=766402eb33";
import robot from "./modules/robot.js?v=766402eb33";
import figure from "./modules/figure.js?v=766402eb33";

import wuxia from "./presets/wuxia.js?v=766402eb33";
import heavy from "./presets/heavy.js?v=766402eb33";
import fireworks from "./presets/fireworks.js?v=766402eb33";
import magic from "./presets/magic.js?v=766402eb33";
import robots from "./presets/robots.js?v=766402eb33";
import figures, { CHARACTERS } from "./presets/figures.js?v=766402eb33";

export const VERSION = "2.3.0";

export const MODULES = Object.fromEntries(
  [particles, burst, light, ring, glyph, anqi, lightningThrust, windOrb, taiji, dragon, dragonClaw, gatling, grenade, bipolarVoid, angelGuard, robot, figure].map((m) => [m.id, m]),
);

// Newest category first: the showcase lists categories and effects in this order.
export const CATEGORIES = [
  { id: "figures", name: "人物", name_en: "Figures" },
  { id: "robots", name: "机器人", name_en: "Robots" },
  { id: "magic", name: "魔法", name_en: "Magic" },
  { id: "wuxia", name: "武侠与忍术", name_en: "Wuxia & Ninja" },
  { id: "heavy", name: "重火力", name_en: "Heavy Firepower" },
  { id: "fireworks", name: "烟花", name_en: "Fireworks" },
];

export const EFFECTS = [...figures, ...robots, ...magic, ...wuxia, ...heavy, ...fireworks];
const BY_ID = new Map(EFFECTS.map((e) => [e.id, e]));

// Characters group the presets that are actions of the same figure: { id, name, name_en, ..., actions: [preset ids] }.
export { CHARACTERS };

// All effects, or the ones in one category.
export const list = (category) => (category ? EFFECTS.filter((e) => e.category === category) : EFFECTS.slice());

// One preset by id (a deep copy you can change freely).
export function get(id) {
  const e = BY_ID.get(id);
  if (!e) throw new Error(`Unknown effect: ${id}`);
  return structuredClone(e);
}

// Apply overrides to a preset (returns a new preset).
export function withOverrides(preset, overrides = {}) {
  const p = structuredClone(preset);
  Object.assign(p.globals ??= {}, overrides.globals || {});
  for (const [idx, ov] of Object.entries(overrides.layers || {})) {
    const layer = p.layers[Number(idx)];
    if (!layer) continue;
    const { params, ...settings } = ov;
    Object.assign(layer, settings);
    Object.assign(layer.params ??= {}, params || {});
  }
  return p;
}

// A render job for an effect id or a preset object.
// job.w, job.h, job.frameCount, job.fps, job.loop, job.origin ([x, y] in pixels), job.durations,
// job.frame(f) → { pixels: Uint8ClampedArray (RGBA), opaque, edge, bbox }
export function makeJob(effect, overrides, opts) {
  const preset = typeof effect === "string" ? get(effect) : effect;
  return makeJobFromPreset(overrides ? withOverrides(preset, overrides) : preset, MODULES, opts);
}

// Render every frame: { w, h, fps, loop, origin, durations, frames: [Uint8ClampedArray, ...] }
export function renderAll(effect, overrides, opts) {
  const job = makeJob(effect, overrides, opts);
  const frames = [];
  for (let f = 0; f < job.frameCount; f++) frames.push(job.frame(f).pixels);
  return { w: job.w, h: job.h, fps: job.fps, loop: job.loop, origin: job.origin, durations: Array.from(job.durations), frames };
}

// The effect played by the demo hero on a straw target (only effects listed in SHOWS: the thrown weapons,
// the lightning lunge and the wind blade orb). Same overrides as makeJob. The effect itself is unchanged; this is for showing it.
// → { w, h, fps, loop, frames: [Uint8ClampedArray], ms: [milliseconds per frame], feet: [x, y], target, effectFrames }
export function renderDemo(effect, overrides) {
  const preset = typeof effect === "string" ? get(effect) : effect;
  const p = overrides ? withOverrides(preset, overrides) : preset;
  if (!hasDemo(p.id)) throw new Error(`No demo staging for: ${p.id}`);
  return composeDemo(p.id, normalizePreset(p, MODULES), renderAll(p));
}

export { hasDemo, SHOWS };

// Full parameter values of an effect (defaults filled in), for editors.
export const normalized = (effect) => normalizePreset(typeof effect === "string" ? get(effect) : effect, MODULES);

export { GLOBAL_DEFS, LAYER_DEFS, GROUP_NAMES, PALETTES, THEMES, themeSlots, makeLayer };
