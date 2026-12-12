// 机器人 · Robots
// Four original full-color 3D pixel robots on the robot module (src/modules/robot.js, drawing in src/robots/).
// Preset format: plain data, see src/core/renderer.js. Palettes don't apply: the robots bring their own colors.
// card_scale only affects the showcase: the cards show these small canvases at half the size that would fill the box.

const robot = (id, canvas, origin, frames, fps, params, text) => ({
  id,
  category: "robots",
  card_scale: 0.5,
  ...text,
  globals: {
    canvas_w: canvas[0],
    canvas_h: canvas[1],
    frames,
    fps,
    loop: true,
    origin_x: origin[0] / canvas[0],
    origin_y: origin[1] / canvas[1],
    outline: "none",
    cleanup: false,
  },
  layers: [{ module: "robot", name: "机器人", params }],
});

export default [
  robot("robot_boxy", [64, 64], [32, 57], 6, 10, { robot: "boxy" }, {
    name: "方方",
    name_en: "Boxy",
    tagline: "象牙白方盒发条机器人，背后钥匙咔咔转，迈着小短腿往前走。",
    tagline_en: "An ivory wind-up box robot: the key on its back clicks round as it toddles along on stubby legs.",
    desc: "方盒身子、青绿腰带、正面一只圆镜头眼，背后一把黄铜发条钥匙、头顶一根冒火花的引信。走路一循环 6 帧：两只脚同一个节奏交替迈步，着地的脚匀速往后滑，手臂和同侧的腿反着摆，钥匙每帧转 30°，火花一小一大地闪。身子是立体体块渲成的像素，能真的转身。",
    desc_en: "A box body with a teal belt and one round lens eye, a brass wind-up key on its back and a sparking fuse on top. The walk is a 6-frame loop: both feet keep the same beat and take turns, the planted foot slides back at an even speed, the arms swing against the legs, the key turns 30° a frame and the spark flickers small, big. The body is a 3D model rendered into pixels, so it really turns.",
    highlights: [
      "立体体块渲成的硬像素：按法线打光、量化色阶、抖动过渡，再描外轮廓",
      "朝向增减 ±45°：真的绕竖轴转身，钥匙一直在背后",
      "步幅、摆臂角度可调，整体换色一组三个滑杆",
      "全彩自带颜色，不受色板影响",
    ],
    tags: ["机器人", "发条", "走路", "循环"],
    tags_en: ["robot", "wind-up", "walk", "loop"],
  }),
  robot("robot_bean", [64, 64], [32, 57], 6, 10, { robot: "bean" }, {
    name: "豆豆",
    name_en: "Bean",
    tagline: "铜皮圆顶发条机器人，一条发光护目镜，和方方同一套步子。",
    tagline_en: "A copper-domed wind-up robot with a glowing slit visor, walking the same beat as Boxy.",
    desc: "下面一段圆筒座、上面一只铜皮半球罩，罩上两道铆接缝和一圈铆钉，正面一条弯过去的暗玻璃护目镜、中间一道发光条，背后同样一把黄铜发条钥匙。走路和方方是同一套交替步，6 帧一循环。",
    desc_en: "A short drum with a copper dome on top, two riveted seams and a ring of rivets, a curved strip of dark visor glass with a glowing bar across the front, and the same brass wind-up key on its back. It walks Boxy's alternating step, 6 frames a loop.",
    highlights: [
      "圆顶罩按椭球切半，铆接缝和铆钉是表面细节，不是贴图",
      "护目镜沿罩子正面弯过去，转身时跟着透视变",
      "步幅、摆臂角度、朝向可调，整体换色",
      "全彩自带颜色，不受色板影响",
    ],
    tags: ["机器人", "发条", "走路", "循环"],
    tags_en: ["robot", "wind-up", "walk", "loop"],
  }),
  robot("robot_buzz", [72, 64], [36, 24], 54, 30, { robot: "buzz" }, {
    name: "嗡嗡",
    name_en: "Buzz",
    tagline: "旋翼小飞蛋：双叶旋翼糊成一片，机身慢慢上下浮。",
    tagline_en: "A rotor egg: its two-blade rotor blurs overhead while the body bobs slowly up and down.",
    desc: "珊瑚红上壳、奶白腰带上三颗淡紫灯、黄铜圈舷窗眼，底下一副直升机式起落架（两根两头上翘的滑橇），尾巴上一根红头摇杆，顶上桅杆挑着双叶旋翼。旋翼的糊影 4 帧一转，机身 1.8 秒上下浮一个来回。",
    desc_en: "A coral upper shell, a cream belt with three lilac lamps, a brass-ringed porthole eye, helicopter skids underneath (two runners curling up at both ends), a red-knobbed stick on its tail and a two-blade rotor on a mast. The rotor blur cycles every 4 frames while the body bobs over 1.8 seconds.",
    highlights: [
      "旋翼用几阶实心像素画糊影，只在桨梢用抖动收尾",
      "起落架不接收投影，在机身底下也不会发黑",
      "可开关起落架，朝向和整体颜色可调",
      "全彩自带颜色，不受色板影响",
    ],
    tags: ["机器人", "旋翼", "悬停", "循环"],
    tags_en: ["robot", "rotor", "hover", "loop"],
  }),
  robot("robot_beep", [64, 72], [32, 30], 36, 25, { robot: "beep" }, {
    name: "嘀嘀",
    name_en: "Beep",
    tagline: "屏幕脸喷气小球：两侧喷口吐着薄荷色等离子，屏幕上眨眼、傻笑。",
    tagline_en: "A screen-faced jet ball: mint plasma breathes from both nozzles while its screen blinks and grins.",
    desc: "奶白圆球机身，正面一块平的深色屏幕显示薄荷绿像素表情，两侧青绿圆盖，头顶一根球头天线，两边各挂一只镀铬喷口。悬停时机身不动，喷口火舌 6 帧一循环地抖，芯里两颗亮结往下走、几粒火星往下掉；屏幕放一套表情动画（7 套可选），也可以固定一张。",
    desc_en: "A cream ball body with a flat dark screen showing a mint pixel face, teal caps on both sides, a ball-tipped antenna and a chrome nozzle hanging at each side. While it hovers the body holds still, the jets wobble through a 6-frame loop with bright knots running down the core and sparks dropping, and the screen plays a face loop (7 to pick from) or holds one face.",
    highlights: [
      "21 张原创像素表情，7 套循环动画加 5 张固定表情",
      "火舌是硬色阶像素加光层：白芯、亮结、余焰、火星",
      "转身时转到后面的喷口被机身挡住，它的光也一起挡掉",
      "表情、喷火长度、朝向和整体颜色可调",
    ],
    tags: ["机器人", "喷气", "悬停", "表情", "循环"],
    tags_en: ["robot", "jet", "hover", "faces", "loop"],
  }),
];
