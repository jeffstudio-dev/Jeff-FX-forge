// When an editor should show a parameter: parameters that have no effect under the current settings are hidden.
// Rules in a parameter table: show_if (all conditions must hold), hide_if (any condition hides), show_if_any.
// A condition is [id, value]; a condition can also be a list of conditions that must all hold.
// value: a list = any of them; {">": x}, {"<": x}, {"!=": x}.
// id: "global.xxx" (a global), "param.xxx" (this layer's module parameter), "any_layer.xxx" (any visible layer),
//     "@directional" (any layer follows the global direction), "@ditherable" (any layer is affected by dither),
//     "@paletted" (not every visible layer brings its own colors: palettes, dither and outline matter).

import { LAYER_DEFS } from "./globals.js?v=766402eb33";

const layerDef = (id) => LAYER_DEFS.find((d) => d.id === id);

// preset: full (normalized) preset; d: parameter definition; scope: "global" | "layer" | "param"; layer: index or -1
export function isShown(preset, modules, d, scope, layer) {
  if (d.hidden) return false;
  if (scope === "layer") {
    const m = modules[preset.layers[layer]?.module];
    const rule = m?.layerRules?.[d.id];
    if (rule) {
      if (rule.hide) return false;
      if (!rulesOk(preset, modules, rule, scope, layer)) return false;
    }
  }
  return rulesOk(preset, modules, d, scope, layer);
}

export function anyDirectional(preset, modules) {
  const follow = layerDef("follow_dir");
  return preset.layers.some((l, i) => l.enabled && isShown(preset, modules, follow, "layer", i) && l.follow_dir);
}

export function anyPaletted(preset, modules) {
  const on = preset.layers.filter((l) => l.enabled);
  return !(on.length && on.every((l) => modules[l.module]?.directColor));
}

export function anyDitherable(preset, modules) {
  return preset.layers.some((l) => l.enabled && modules[l.module]?.ditherApplies);
}

function rulesOk(preset, modules, d, scope, layer) {
  for (const rule of ["show_if", "hide_if"]) {
    if (!d[rule]) continue;
    const conds = Array.isArray(d[rule][0]) ? d[rule] : [d[rule]];
    for (const cond of conds) {
      const hit = hitCond(preset, modules, cond, scope, layer);
      if ((rule === "show_if" && !hit) || (rule === "hide_if" && hit)) return false;
    }
  }
  if (d.show_if_any && !d.show_if_any.some((cond) => hitCond(preset, modules, cond, scope, layer))) return false;
  return true;
}

function hitCond(preset, modules, cond, scope, layer) {
  if (Array.isArray(cond[0])) return cond.every((sub) => hitCond(preset, modules, sub, scope, layer));
  let id = String(cond[0]);
  const want = cond[1];
  if (id === "@directional") return anyDirectional(preset, modules) === !!want;
  if (id === "@ditherable") return anyDitherable(preset, modules) === !!want;
  if (id === "@paletted") return anyPaletted(preset, modules) === !!want;
  if (id.startsWith("any_layer.")) {
    id = id.slice(10);
    const lscope = layerDef(id) ? "layer" : "param";
    return preset.layers.some((l, i) => l.enabled && matches(value(preset, lscope, i, id), want));
  }
  if (id.startsWith("global.")) return matches(value(preset, "global", -1, id.slice(7)), want);
  if (id.startsWith("param.")) return matches(value(preset, "param", layer, id.slice(6)), want);
  return matches(value(preset, scope, layer, id), want);
}

function matches(current, want) {
  if (want && typeof want === "object" && !Array.isArray(want)) {
    if (">" in want) return Number(current) > Number(want[">"]);
    if ("<" in want) return Number(current) < Number(want["<"]);
    if ("!=" in want) return current !== want["!="];
  }
  return Array.isArray(want) ? want.includes(current) : current === want;
}

function value(preset, scope, layer, id) {
  if (scope === "global") return preset.globals[id];
  if (scope === "layer") return preset.layers[layer]?.[id];
  return preset.layers[layer]?.params?.[id];
}
