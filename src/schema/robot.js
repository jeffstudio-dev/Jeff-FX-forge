// Parameter table of the Robot module（机器人）. Format: see core/params.js.

export default {
  id: "robot",
  name: "机器人",
  name_en: "Robot",
  description: "全彩立体像素小机器人：方方、豆豆走路，嗡嗡、嘀嘀悬停",
  directional: false,
  keepTiny: true,
  ditherApplies: false,
  directColor: true,
  layerDefaults: {"outline": false, "follow_dir": false},
  layerRules: {"palette_slot": {"hide": true}, "follow_dir": {"hide": true}, "angle_offset": {"hide": true}, "outline": {"hide": true}, "dissolve": {"hide": true}},
  params: [
    {"id": "robot", "kind": "enum", "label": "机器人", "label_en": "Robot", "default": "boxy", "group": "shape", "tip": "四款原创小机器人，各带一个循环动作", "options": [["boxy", "方方（方盒发条，走路）", "Boxy (wind-up box, walk)"], ["bean", "豆豆（铜皮圆顶，走路）", "Bean (copper dome, walk)"], ["buzz", "嗡嗡（旋翼小飞蛋，悬停）", "Buzz (rotor egg, hover)"], ["beep", "嘀嘀（屏幕脸喷气球，悬停）", "Beep (screen-faced jet ball, hover)"]]},
    {"id": "turn", "kind": "num", "label": "朝向增减", "label_en": "Turn", "default": 0.0, "group": "shape", "tip": "整个机器人绕自己的竖轴多转几度，正负分别往两边转；是真的立体转身，不是压扁", "unit": "°", "min": -45.0, "max": 45.0, "step": 1.0},
    {"id": "skids", "kind": "bool", "label": "起落架", "label_en": "Skids", "default": true, "group": "shape", "tip": "机身底下两根两头上翘的滑橇", "show_if": ["robot", "buzz"]},
    {"id": "stride", "kind": "num", "label": "步幅", "label_en": "Stride", "default": 2.5, "group": "motion", "tip": "每只脚前后迈多远；0 = 原地踏步", "unit": "px", "min": 0.0, "max": 6.0, "step": 0.1, "show_if": ["robot", ["boxy", "bean"]]},
    {"id": "arm_swing", "kind": "num", "label": "摆臂角度", "label_en": "Arm Swing", "default": 20.0, "group": "motion", "tip": "走路时手臂前后摆的角度，和同侧的腿反着摆", "unit": "°", "min": 0.0, "max": 45.0, "step": 1.0, "show_if": ["robot", ["boxy", "bean"]]},
    {"id": "face", "kind": "enum", "label": "表情", "label_en": "Face", "default": "idle", "group": "detail", "tip": "屏幕上放哪一套表情动画，或者固定一张", "show_if": ["robot", "beep"], "options": [["idle", "动画：平常（眨眼、开心）", "Loop: idle (blink, smile)"], ["boot", "动画：开机波形", "Loop: boot-up trace"], ["sparkle", "动画：闪亮眼", "Loop: sparkle eyes"], ["alarm", "动画：警报（吃惊、花屏）", "Loop: alarm (shocked, glitch)"], ["lock_on", "动画：锁定", "Loop: lock-on"], ["standby", "动画：待机打盹", "Loop: standby"], ["strain", "动画：使劲", "Loop: strain"], ["calm", "固定：平常", "Still: calm"], ["happy", "固定：开心", "Still: happy"], ["shocked", "固定：吃惊", "Still: shocked"], ["angry", "固定：生气", "Still: angry"], ["doze", "固定：打盹", "Still: doze"]]},
    {"id": "jet_length", "kind": "num", "label": "喷火长度", "label_en": "Jet Length", "default": 100.0, "group": "detail", "tip": "两侧喷口火舌的长短", "unit": "%", "min": 40.0, "max": 170.0, "step": 1.0, "show_if": ["robot", "beep"]},
    {"id": "hue", "kind": "num", "label": "整体色相", "label_en": "Hue", "default": 0.0, "group": "look", "tip": "所有部件的颜色一起转色相（火花、火焰、表情也跟着变）；0 = 原色", "unit": "°", "min": -180.0, "max": 180.0, "step": 1.0},
    {"id": "saturation", "kind": "num", "label": "整体饱和度", "label_en": "Saturation", "default": 100.0, "group": "look", "tip": "100 = 原色，0 = 灰的，往上更鲜艳", "unit": "%", "min": 0.0, "max": 400.0, "step": 1.0},
    {"id": "lightness", "kind": "num", "label": "整体明暗", "label_en": "Lightness", "default": 0.0, "group": "look", "tip": "正数往白推、负数往黑推，明暗层次保持", "min": -60.0, "max": 60.0, "step": 1.0},
  ],
};
