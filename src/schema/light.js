// Parameter table of the Light module（光源）. Format: see core/params.js.

export default {
  id: "light",
  name: "光源",
  name_en: "Light",
  description: "闪亮再熄灭的叠加光、地面光斑",
  directional: false,
  keepTiny: false,
  ditherApplies: true,
  layerDefaults: {"outline": false, "follow_dir": false},
  layerRules: {"follow_dir": {"hide": true}, "angle_offset": {"hide": true}, "dissolve": {"hide": true}, "outline": {"hide": true}},
  params: [
    {"id": "radius", "kind": "num", "label": "半径", "label_en": "Radius", "default": 32.0, "group": "shape", "tip": "光晕从中心衰减到 0 的距离", "unit": "px", "scale": true, "min": 2.0, "max": 320.0, "step": 0.5},
    {"id": "start", "kind": "num", "label": "起始大小", "label_en": "Start Size", "default": 1.0, "group": "shape", "tip": "开始时的半径是最大半径的几成，随后在「亮起用时」内长到最大", "min": 0.0, "max": 1.0, "step": 0.01, "hide_if": ["attack", 0.0]},
    {"id": "squash", "kind": "num", "label": "地面透视", "label_en": "Squash", "default": 1.0, "group": "shape", "tip": "压扁成椭圆：映在地面上的一摊光（等距视角常用 0.3~0.5）", "min": 0.1, "max": 1.0, "step": 0.01},
    {"id": "strength", "kind": "num", "label": "亮度", "label_en": "Strength", "default": 0.6, "group": "detail", "tip": "中心的叠加亮度。0.2~0.5 是柔和的光，接近 1 时中心会被照成接近白色", "min": 0.0, "max": 2.0, "step": 0.05},
    {"id": "tone", "kind": "num", "label": "光色", "label_en": "Tone", "default": 0.6, "group": "detail", "tip": "取色板上哪个位置的颜色：0 = 最暗，1 = 最亮。白闪用 1；有色相的光用 0.5~0.7", "min": 0.0, "max": 1.0, "step": 0.01},
    {"id": "attack", "kind": "num", "label": "亮起用时", "label_en": "Attack", "default": 0.0, "group": "motion", "tip": "从暗到最亮所用的时间比例；0 = 一出现就是最亮（爆炸闪光）", "min": 0.0, "max": 0.5, "step": 0.01},
    {"id": "flicker", "kind": "num", "label": "闪烁", "label_en": "Flicker", "default": 0.0, "group": "motion", "tip": "亮度随时间不规则抖动（火光）", "min": 0.0, "max": 1.0, "step": 0.01},
  ],
};
