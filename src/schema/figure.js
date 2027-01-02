// Parameter table of the Figure module（人物）. Format: see core/params.js.
// figure, size and action belong to the preset (they decide canvas, frame count and fps), so editors don't show them.

const MOVING_HAIR = ["idle", "walk", "cast", "cheer"];
const hue = (id, label, label_en, tip) => ({"id": id, "kind": "num", "label": label, "label_en": label_en, "default": 0.0, "group": "look", "tip": tip, "unit": "°", "min": -180.0, "max": 180.0, "step": 1.0});

export default {
  id: "figure",
  name: "人物",
  name_en: "Figure",
  description: "全彩像素人物：大小两个尺寸，各 9 套动作，可以换色、调动作细节",
  directional: false,
  keepTiny: true,
  ditherApplies: false,
  directColor: true,
  layerDefaults: {"outline": false, "follow_dir": false},
  layerRules: {"palette_slot": {"hide": true}, "follow_dir": {"hide": true}, "angle_offset": {"hide": true}, "outline": {"hide": true}, "dissolve": {"hide": true}},
  params: [
    {"id": "figure", "kind": "enum", "label": "人物", "label_en": "Figure", "default": "lili", "group": "shape", "hidden": true, "options": [["lili", "莉莉（法师）", "Lili (mage)"]]},
    {"id": "size", "kind": "enum", "label": "尺寸", "label_en": "Size", "default": "small", "group": "shape", "hidden": true, "options": [["small", "像素（57 像素高）", "Pixel (57 px tall)"], ["big", "hd-2d（112 像素高）", "hd-2d (112 px tall)"]]},
    {"id": "action", "kind": "enum", "label": "动作", "label_en": "Action", "default": "idle", "group": "shape", "hidden": true, "options": [["idle", "待机", "Idle"], ["walk", "行走", "Walk"], ["run", "奔跑", "Run"], ["jump", "跳跃", "Jump"], ["attack", "杖击", "Staff Strike"], ["cast", "施法", "Cast"], ["hurt", "受击", "Hurt"], ["down", "倒地", "Knocked Down"], ["cheer", "胜利", "Cheer"]]},
    {"id": "bounce", "kind": "num", "label": "身体起伏", "label_en": "Body Bounce", "default": 100.0, "group": "motion", "tip": "呼吸、迈步、屈膝时上身沉下去多少；0 = 上身不起伏", "unit": "%", "min": 0.0, "max": 200.0, "step": 50.0, "hide_if": ["action", "down"]},
    {"id": "sway", "kind": "num", "label": "头发衣摆飘动", "label_en": "Hair & Hem Sway", "default": 100.0, "group": "motion", "tip": "头发和衣摆往身后飘多远；0 = 不飘", "unit": "%", "min": 0.0, "max": 200.0, "step": 50.0, "show_if": ["action", MOVING_HAIR]},
    {"id": "weapon_tilt", "kind": "num", "label": "法杖角度增减", "label_en": "Staff Tilt", "default": 0.0, "group": "motion", "tip": "在动作原来的角度上，正数往前倒、负数往后倒；脱手以后不受影响", "unit": "°", "min": -30.0, "max": 30.0, "step": 1.0},
    {"id": "weapon_reach", "kind": "num", "label": "杖头离手远近", "label_en": "Staff Reach", "default": 100.0, "group": "motion", "tip": "手握在法杖的哪一段：数字越大，杖头伸得越远；法杖总长不变", "unit": "%", "min": 60.0, "max": 140.0, "step": 5.0},
    {"id": "blink", "kind": "bool", "label": "眨眼", "label_en": "Blink", "default": true, "group": "detail", "tip": "待机、行走、奔跑每几圈眨一次，出招和落地时也会眨", "hide_if": ["action", "down"]},
    {"id": "glow", "kind": "enum", "label": "杖头宝石", "label_en": "Staff Gem", "default": "action", "group": "detail", "tip": "宝石的亮度：跟着动作变，或者固定", "options": [["action", "跟着动作", "Follows the action"], ["off", "不亮", "Dark"], ["lit", "一直最亮", "Always lit"]]},
    hue("robe_hue", "袍子色相", "Robe Hue", "只换绿袍子的颜色；0 = 原色"),
    hue("hat_hue", "帽子色相", "Hat Hue", "只换帽子的颜色；0 = 原色"),
    hue("hair_hue", "头发色相", "Hair Hue", "只换头发的颜色；0 = 原色"),
    hue("gem_hue", "宝石色相", "Gem Hue", "只换杖头宝石的颜色；0 = 原色"),
    hue("hue", "整体色相", "Overall Hue", "所有颜色一起转，包括皮肤；0 = 原色"),
    {"id": "saturation", "kind": "num", "label": "整体饱和度", "label_en": "Saturation", "default": 100.0, "group": "look", "tip": "100 = 原色，0 = 灰的，往上更鲜艳", "unit": "%", "min": 0.0, "max": 400.0, "step": 1.0},
    {"id": "lightness", "kind": "num", "label": "整体明暗", "label_en": "Lightness", "default": 0.0, "group": "look", "tip": "正数往白推、负数往黑推，明暗层次保持", "min": -60.0, "max": 60.0, "step": 1.0},
  ],
};
