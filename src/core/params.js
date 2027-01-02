// Parameter tables (schemas). Each parameter is a plain object:
//   id, kind, label (中文), label_en, default, group, tip, advanced, unit, scale (true = follows the overall scale)
//   number kinds also have min / max / step; choice kinds have options = [[id, 中文, English], ...]
//   show_if / hide_if / show_if_any describe when an editor should show it (see visibility.js); hidden = never
// Defaults, validation and the editor UI all come from these tables.

import { clamp, fposmod, isEqualApprox, roundi } from "./math.js?v=766402eb33";
import { isColorList, parseColor } from "./palette.js?v=766402eb33";

export const SLOT_OPTIONS = [["main", "主色板", "Main"], ["accent", "辅色板", "Accent"], ["smoke", "烟尘色板", "Smoke"]];

function make(id, kind, label, label_en, def, base, opts) {
  return {
    id, kind, label, label_en, default: def, group: "", tip: "", advanced: false, unit: "", scale: false,
    ...base, ...opts,
  };
}

export const num = (id, label, en, min, max, def, opts = {}) => make(id, "num", label, en, def, { min, max, step: 0.01 }, opts);
export const integer = (id, label, en, min, max, def, opts = {}) => make(id, "int", label, en, def, { min, max, step: 1 }, opts);
export const boolean = (id, label, en, def, opts = {}) => make(id, "bool", label, en, def, {}, opts);
export const choice = (id, label, en, options, def, opts = {}) => make(id, "enum", label, en, def, { options }, opts);
export const color = (id, label, en, def, opts = {}) => make(id, "color", label, en, def, {}, opts);
export const angle = (id, label, en, def, opts = {}) => make(id, "angle", label, en, def, { min: 0, max: 360, step: 1, unit: "°" }, opts);
export const text = (id, label, en, def, opts = {}) => make(id, "text", label, en, def, { max_length: 24 }, opts);
export const palette = (id, label, en, def, opts = {}) => make(id, "palette", label, en, def, {}, opts);
export const slot = (id, label, en, def, opts = {}) => make(id, "slot", label, en, def, { options: SLOT_OPTIONS }, opts);

export const find = (defs, id) => defs.find((d) => d.id === id) || null;

const copy = (v) => (Array.isArray(v) ? v.slice() : v && typeof v === "object" ? { ...v } : v);

export function defaults(defs) {
  const out = {};
  for (const d of defs) out[d.id] = copy(d.default);
  return out;
}

// Turn any value into a valid one; fall back to the default when it can't be used.
export function normalizeValue(d, v) {
  const isNumber = typeof v === "number" && Number.isFinite(v);
  switch (d.kind) {
    case "num": return isNumber ? clamp(v, d.min, d.max) : d.default;
    case "angle": return isNumber ? fposmod(v, 360) : d.default;
    case "int": return isNumber ? clamp(roundi(v), d.min, d.max) : d.default;
    case "bool":
      if (typeof v === "boolean") return v;
      return isNumber ? v !== 0 : d.default;
    case "enum":
    case "slot":
      if (typeof v === "string" && d.options.some((o) => o[0] === v)) return v;
      return d.default;
    case "color":
      if (typeof v === "string" && /^#?[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/.test(v)) return v;
      if (v && typeof v === "object" && "r" in v) return v;
      return d.default;
    case "text":
      return typeof v === "string" ? Array.from(v).slice(0, d.max_length).join("") : d.default;
    case "palette":
      if (isColorList(v)) return v.slice();
      if (typeof v === "string") return v;
      return d.default;
  }
  return v;
}

// Fill in defaults and fix invalid values; unknown keys are dropped.
export function normalize(defs, values = {}) {
  const out = {};
  for (const d of defs) out[d.id] = Object.prototype.hasOwnProperty.call(values, d.id) ? normalizeValue(d, values[d.id]) : copy(d.default);
  return out;
}

// Copy with the overall scale applied to the parameters marked scale: true.
export function applyScale(defs, values, s) {
  const out = { ...values };
  if (isEqualApprox(s, 1)) return out;
  for (const d of defs) {
    if (!d.scale) continue;
    if (d.kind === "int") out[d.id] = Math.max(1, roundi(out[d.id] * s));
    else out[d.id] = out[d.id] * s;
  }
  return out;
}

export const colorValue = (v) => parseColor(v);
