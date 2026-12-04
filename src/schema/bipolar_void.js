// Parameter table for the Bipolar Void (双极黑洞) module.

import * as P from "../core/params.js?v=4f7e1c7b79";

const PARTS = [
  ["scorch", "地面焦痕与重力环", "Floor Scorch & Gravity Rings"],
  ["blue_orb", "苍蓝引力球", "Azure Attraction Orb"],
  ["red_orb", "赤红斥力球", "Crimson Repulsion Orb"],
  ["void_back", "后景尾流与光环", "Back Wake & Orbital Ring"],
  ["void_core", "黑洞本体与雷电", "Void Core & Lightning"],
  ["impact_flash", "黑白冲击帧", "Anime Impact Flash"],
];

export default {
  id: "bipolar_void",
  name: "双极黑洞",
  name_en: "Bipolar Void",
  directional: false,
  ditherable: false,
  keepTiny: true,
  layerDefaults: { outline: false, follow_dir: false },
  params: [
    P.choice("part", "部件", "Part", PARTS, "void_core", { group: "shape", tip: "选择这一层绘制双极黑洞的哪一部分" }),
    P.num("orb_radius", "双球半径", "Polarity Orb Radius", 4.0, 20.0, 9.6, {
      group: "shape", scale: true, step: 0.2, unit: "px",
      show_if: ["part", ["blue_orb", "red_orb"]],
    }),
    P.num("void_radius", "黑洞半径", "Void Sphere Radius", 10.0, 36.0, 23.0, {
      group: "shape", scale: true, step: 0.5, unit: "px",
      show_if: ["part", ["void_back", "void_core", "scorch"]],
    }),
    P.num("travel", "推进距离", "Launch Distance", 40.0, 260.0, 178.0, {
      group: "motion", scale: true, step: 1.0, unit: "px",
      show_if: ["part", ["scorch", "void_back", "void_core"]],
    }),
    P.num("target_dist", "目标位置", "Target Offset X", 40.0, 240.0, 188.0, {
      group: "motion", scale: true, step: 1.0, unit: "px",
      show_if: ["part", ["scorch", "void_core"]],
    }),
    P.num("red_time", "红球出现", "Red Orb Start", 0.02, 0.25, 0.07, {
      group: "motion", tip: "红球在总时间轴上的出现时机（0~1）",
      show_if: ["part", ["blue_orb", "red_orb", "void_core"]],
    }),
    P.num("orbit_time", "开始绕转", "Spiral Start", 0.15, 0.45, 0.30, {
      group: "motion", tip: "蓝球与红球蓄力完毕、开始双星螺旋绕转的时间点",
      show_if: ["part", ["blue_orb", "red_orb", "void_core"]],
    }),
    P.num("merge_time", "融合冲击", "Merge Impact", 0.25, 0.55, 0.415, {
      group: "motion", tip: "蓝红双球对撞融合的时间点",
    }),
    P.num("launch_time", "发射时机", "Launch Time", 0.40, 0.75, 0.595, {
      group: "motion", tip: "黑洞悬停积蓄压迫感后向前射出的时间点",
      show_if: ["part", ["scorch", "void_back", "void_core"]],
    }),
    P.num("stop_time", "制动时机", "Stop Time", 0.55, 0.85, 0.72, {
      group: "motion", tip: "黑洞推进至终点制动的时间点",
      show_if: ["part", ["scorch", "void_back", "void_core"]],
    }),
    P.num("pop_time", "坍缩碎裂", "Collapse Pop", 0.60, 0.90, 0.765, {
      group: "motion", tip: "黑洞坍缩爆裂成碎晶的时间点",
      show_if: ["part", ["scorch", "void_back", "void_core"]],
    }),
    P.num("lightning", "雷电密度", "Lightning", 0.0, 1.5, 1.0, {
      group: "detail", step: 0.05,
      show_if: ["part", "void_core"],
    }),
    P.num("mach_cones", "音爆锥强度", "Mach Cones", 0.0, 1.5, 1.0, {
      group: "detail", step: 0.05,
      show_if: ["part", ["void_back", "void_core"]],
    }),
    P.num("glow", "发光强度", "Glow", 0.0, 1.5, 1.0, { group: "detail", step: 0.05 }),
    P.num("glow_tone", "光色明度", "Glow Tone", 0.0, 1.0, 0.65, { group: "detail", step: 0.05 }),
  ],
};
