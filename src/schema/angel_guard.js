// Parameter table for the Angel Guard (天使守护) module.

import * as P from "../core/params.js?v=4f7e1c7b79";

const PARTS = [
  ["domain_back", "后景圣域与光幕", "Back Sanctuary & Pillars"],
  ["angel", "祈祷天使与羽翼", "Praying Angel & Wings"],
  ["domain_front", "前景圣域与羽落", "Front Sanctuary & Feathers"],
];

export default {
  id: "angel_guard",
  name: "天使守护",
  name_en: "Angel Guard",
  directional: false,
  ditherable: false,
  keepTiny: true,
  layerDefaults: { outline: false, follow_dir: false },
  params: [
    P.choice("part", "部件", "Part", PARTS, "angel", { group: "shape", tip: "选择这一层绘制天使守护的哪一部分" }),
    P.num("domain_radius", "圣域半径", "Sanctuary Radius", 40.0, 120.0, 80.0, {
      group: "shape", scale: true, step: 1.0, unit: "px",
      show_if: ["part", ["domain_back", "domain_front"]],
    }),
    P.num("squash", "透视压扁", "Perspective Squash", 0.25, 0.75, 0.44, {
      group: "shape", step: 0.02,
      show_if: ["part", ["domain_back", "domain_front"]],
    }),
    P.num("angel_height", "悬空高度", "Angel Elevation", 40.0, 120.0, 86.0, {
      group: "shape", scale: true, step: 1.0, unit: "px",
      show_if: ["part", ["domain_back", "angel", "domain_front"]],
    }),
    P.num("summon_time", "降临时机", "Summon Time", 0.01, 0.15, 0.037, { group: "motion" }),
    P.num("unfold_time", "展翼时机", "Wing Unfold", 0.08, 0.30, 0.163, { group: "motion" }),
    P.num("peak_time", "圣域绽放", "Peak Bloom", 0.12, 0.36, 0.204, { group: "motion" }),
    P.num("ascend_time", "化羽升腾", "Ascend Time", 0.25, 0.60, 0.374, { group: "motion" }),
    P.num("gone_time", "天使消散", "Angel Gone", 0.35, 0.72, 0.467, { group: "motion" }),
    P.num("fade_time", "圣域冷却", "Domain Fade", 0.55, 0.90, 0.748, {
      group: "motion",
      show_if: ["part", ["domain_back", "domain_front"]],
    }),
    P.integer("pillars", "光柱数量", "Light Pillars", 0, 60, 40, {
      group: "detail",
      show_if: ["part", ["domain_back", "domain_front"]],
    }),
    P.num("feathers", "落羽强度", "Feathers", 0.0, 1.5, 1.0, {
      group: "detail", step: 0.05,
      show_if: ["part", ["domain_back", "domain_front"]],
    }),
    P.num("glow", "发光强度", "Glow", 0.0, 1.5, 1.0, { group: "detail", step: 0.05 }),
    P.num("glow_tone", "光色明度", "Glow Tone", 0.0, 1.0, 0.62, { group: "detail", step: 0.05 }),
  ],
};
