# Changelog

## 2.3.0 · 2027-01-01

- Figures category with the first character, Lili the mage, in two separately drawn sizes: Lili (pixel), 57 pixels tall
  (`lili_*`), and Lili (hd-2d), 112 pixels tall (`lili_big_*`). Nine actions each: idle, walk, run, jump, attack, cast,
  hurt, down, cheer. All actions of a size share one canvas and one origin between the feet; she faces right, `flip_h`
  turns her left. Parameters: hue of robe, hat, hair and gem, hue / saturation / lightness for everything, body bounce,
  hair and hem sway, staff tilt and reach, blinking, gem glow.
  人物大类，第一位是法师莉莉，两个尺寸分别画：莉莉（像素）57 像素高（`lili_*`）、莉莉（hd-2d）112 像素高（`lili_big_*`），各 9 套动作：待机、行走、奔跑、
  跳跃、杖击、施法、受击、倒地、胜利。同一尺寸的动作共用画布和脚底原点；默认朝右，朝左用 `flip_h`。可调：袍子 / 帽子 / 头发 / 宝石色相，
  整体色相 / 饱和度 / 明暗，身体起伏、头发衣摆飘动、法杖角度、杖头离手远近、眨眼、宝石亮度。
- The showcase lists a character as one card that plays all its actions in turn; its dialog has a button per action, keeps
  colors and other changes while you switch, and exports all actions as one sheet with a frame tag each. `CHARACTERS` from
  `src/index.js` gives the same grouping in code.
  展示页里一个角色一张卡，轮播全部动作；点开后逐个动作看，换的颜色和参数切换时保留，也能把整套动作导出成一张图，每个动作一个标签。
  代码里用 `CHARACTERS` 取同样的分组。
- Characters stand in the training room by default, in their card and in their dialog: a 2.5D backdrop (`src/stage/training_room.js`,
  WebGL 2, no dependencies). Its wall and floor are real 3D seen through a slowly swinging camera; the sprites in front stay
  flat and on whole pixels. Floor and wall move with a character's steps, at any playback speed. Robots and demos staged with the hero can use it too (the
  "Training room" button); without WebGL 2 the checkerboard stays. Exports keep their transparent background.
  角色默认站在「训练场」里，卡片和弹窗都是。训练场是 2.5D 背景（`src/stage/training_room.js`，WebGL 2，无依赖）：墙和地是真 3D，镜头慢慢摆动；
  前面的像素图是平的，始终整数倍。走、跑时墙和地按步幅移动，慢放、暂停都跟着。机器人和带演示人物的特效也能点「训练场」换上；
  浏览器不支持 WebGL 2 时仍是透明格子。导出的图还是透明底。
- Presets of figures carry `step`: how many pixels the character moves forward in one frame (walk, run; 0 for the others).
  人物预设带 `step`：每帧往前走几个像素（行走、奔跑；其他动作是 0）。
- On phones the showcase dialog no longer draws the About / Tune / Export panel over the playback buttons.
  手机上打开弹窗，说明 / 调参 / 导出面板不再压住播放按钮。
- `skills/pixel-character/`: how the two characters were made, as a skill: getting true pixel art and pose sheets from Gemini,
  cutting them into parts that rebuild the picture exactly, writing and checking the actions, a preview page, and both characters
  in numbers (`references/spec.md`). Its scripts need nothing but Node.
  `skills/pixel-character/`：两个角色的制作规范，做成了 skill：用 Gemini 出真像素图和动作图、拆成部件一个像素不差地还原、写动作、逐帧检查、出预览页，
  以及两个角色的全部规格（`references/spec_CN.md`）。脚本只需要 Node。
- A module parameter marked `hidden: true` stays out of editors (used for a figure's size and action, which go with the
  preset's canvas and frame count).
  参数可以标 `hidden: true`，调参面板不显示（人物的尺寸和动作跟着预设的画布、帧数走）。
- `tools/readme_media.mjs figures` draws `docs/readme/fx/figures.webp`. Every existing effect and demo renders the same
  pixels as before.
  已有特效和演示的画面逐帧不变。

## 2.2.0 · 2026-12-11

- Robots category: Boxy (`robot_boxy`) and Bean (`robot_bean`) walk, Buzz (`robot_buzz`) and Beep (`robot_beep`) hover.
  Original designs, built as small 3D models and rendered into full-color hard pixels, so they really turn. Parameters:
  turn, hue / saturation / lightness for the whole robot, plus stride and arm swing (Boxy, Bean), skids (Buzz), face and
  jet length (Beep). How they're made: [docs/robots.md](docs/robots.md).
  机器人大类：方方、豆豆走路，嗡嗡、嘀嘀悬停。原创造型，先搭立体模型再渲成全彩硬像素，能真的转身。可调朝向、整体色相 / 饱和度 / 明暗，
  另有步幅和摆臂（方方、豆豆）、起落架（嗡嗡）、表情和喷火长度（嘀嘀）。制作流程和经验：[docs/robots_CN.md](docs/robots_CN.md)。
- Core: a layer may bring its own colors (`Buffer.rgb`, copied by `Post.shadeRGB` without a palette). Nothing else uses
  it, so every existing effect and demo renders the same pixels as before (`tools/check.mjs`).
  核心：图层可以自带颜色（`Buffer.rgb`，合成时不查色板直接拷贝）。其他模块不用它，已有特效和演示的画面逐帧不变。
- Global settings: new visibility condition `@paletted`; palettes, outline, cleanup, soft glow, scale and seed are hidden
  when every visible layer brings its own colors. The module context carries the global light strength (`ctx.light`).
  全局参数：所有可见图层都自带颜色时，色板、描边、清理、柔光、缩放、种子这些不起作用的参数不再显示。
- `tools/readme_media.mjs` can draw only some of its animations (`node tools/readme_media.mjs robots`) and adds
  `docs/readme/fx/robots.webp`.

## 2.1.0 · 2026-11-30

- Demo stage: `renderDemo(id)` plays an effect by the demo hero on a straw target (Triple Shuriken, Lightning Shuriken, Dart, Dart Volley, Lightning Lunge, Wind Blade Orb). Byte-identical to the 1.x demo renderer; `tools/check.mjs` covers it.
  演示舞台：`renderDemo(id)` 让演示人物对着稻草人放特效（手里剑·三连掷、雷光手里剑、飞镖、飞镖·三连发、雷光突刺、风刃旋丸），和 1.x 的演示渲染逐字节一致。
- Showcase: wider layout (up to 1560 px), the sidebar keeps its links at the bottom left (community groups, GitHub, issues), transparent checkerboard behind every preview, hero and target in the previews and the tuning dialog (can be switched off), simpler stats, no how-to section.
  展示页：加宽到 1560 像素，左栏底部固定交流群、GitHub、问题反馈；预览一律透明棋盘格底；上面 6 款的预览和调参弹窗里有人物和稻草人（可以关掉）。
- CI uses actions/checkout, setup-node and setup-python v7 (Node 24).
- The showcase build adds a version query (`?v=…`) to every stylesheet and script, so after an update browsers never mix in files cached from the previous build.
  展示页的样式和脚本地址都带上版本号，更新后浏览器不会再混用上一版的缓存文件。

## 2.0.0 · 2026-11-29

Jeff FX is now a JavaScript library (no dependencies, browsers and Node). The Godot plugin (1.x) moves to the `godot` branch.

Jeff FX 改成 JavaScript 库（无依赖，浏览器和 Node 都能用）。Godot 插件（1.x）移到 `godot` 分支。

- 31 effects in three categories: Wuxia & Ninja (11), Heavy Firepower (4), Fireworks (16).
  三个大类 31 款：武侠与忍术 11、重火力 4、烟花 16。
- Every effect renders the same pixels as the original renderer it was ported from (all frames checked byte for byte,
  plus random parameter variations); `tools/check.mjs` keeps it that way in CI.
  每款都和移植前的渲染器逐像素一致（全部帧逐字节核对，另加随机参数）；CI 用 `tools/check.mjs` 守住。
- `tools/render.mjs` exports sprite sheets (PNG + Aseprite-style JSON with fps, durations and pivot) or single frames.
- Showcase site with live tuning, palettes, seeds and in-browser sprite-sheet export: https://jeffstudio-dev.github.io/Jeff-FX-forge/
- The general pixel effects and the 3D effect library of 1.x are not part of 2.0 (still on the `godot` branch).
  1.x 的通用像素特效和三维效果库不在 2.0 里（仍在 `godot` 分支）。
