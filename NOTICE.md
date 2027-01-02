# Notices · 版权与署名

## Jeff FX

Code, effect presets and documentation in this repository: [MIT License](LICENSE), Copyright (c) 2026 Jeff Studio.

The dragon-claw pixel map in `src/data/dragon_claw_map.js` was traced from an original drawing by the maintainer and is released under the same MIT license.

本仓库的代码、特效预设和文档采用 [MIT 许可](LICENSE)。`src/data/dragon_claw_map.js` 里的龙爪像素图由维护者自己的原画描出，同样按 MIT 发布。

## Demo hero and straw target · 演示人物和稻草人

- The demo hero (a wuxia youth, `src/stage/hero_atlas.js`) is an original character drawn by code: a 3D skeleton rendered into flat-shaded pixels. The skeleton approach follows pixelfx's `src/core/rig.js` (MIT, see below). The atlas is released under **CC0 1.0** (public domain dedication): use it freely, no attribution needed.
- The straw target (`src/stage/straw_target.js`) is drawn by code and is MIT like the rest of the library. Its spring sway, flash, tint and flying straw follow pixelfx's `src/core/act.js` (MIT), which follows [Hollow Crown](https://github.com/rehan-remade/hollow-crown) (MIT License, Copyright (c) 2026 rehan-remade). No files were copied.

演示人物（武侠少年）是原创角色，由程序把三维骨架画成像素图，按 CC0 1.0 发布；稻草人由代码画出，按 MIT 发布，被打中的反应参考了 pixelfx 和 Hollow Crown（都是 MIT）。

## Robots · 机器人

The four robots (Boxy, Bean, Buzz and Beep, `src/robots/`) are original designs: small 3D models built from code and rendered
into pixels by the library's own renderer. They are released under the MIT license like the rest of the library. Their
two-buffer canvas (opaque color plus additive light, faded with a 4×4 ordered dither) follows the idea of pixelfx's painter
(MIT, see below); the code was written for this library.

四款机器人（方方、豆豆、嗡嗡、嘀嘀）是原创造型：由代码搭的立体小模型，用本库自己的渲染器画成像素，按 MIT 发布。
颜色 + 叠加光的两层画布参考了 pixelfx 画笔的做法（MIT），代码为本库独立编写。

## Figures · 人物

Lili the mage (`src/figures/`) is our own character. Her look and key poses were generated with Google Gemini from briefs we
wrote; no existing character or artwork was used as a reference. The pixels were then rebuilt one by one, reduced to a fixed
palette, cut into parts, corrected, and animated in code. Released under the MIT license like the rest of the library.

法师莉莉（`src/figures/`）是我们自己的角色。形象和关键姿势由 Google Gemini 按我们写的要求生成，没有参考任何现成的角色或画作；
之后逐像素还原、收成固定的颜色、拆成部件、修正，再由代码编排动作。按 MIT 发布。

## Training room · 训练场

The showcase's 2.5D training room (`src/stage/training_room.js`) is our own code. The idea of a tiled test room with a slowly
swinging camera, and the camera angles, follow a video posted by [@null_assets on X](https://x.com/null_assets/status/2137923474157089224);
no files or code were taken from it.

展示页的 2.5D 训练场（`src/stage/training_room.js`）是自己写的代码。「贴瓷砖的测试房间 + 慢慢摆动的镜头」这个想法和镜头角度，参考了
[X 上 @null_assets 发的一段视频](https://x.com/null_assets/status/2137923474157089224)；没有拿它的任何文件或代码。

## pixelfx and Sprite Fusion

Several effects follow techniques and recipes from these open-source projects. No files were copied; the code was written independently for this library.

- [pixelfx](https://github.com/patch-gg/pixelfx) — MIT License, Copyright (c) 2026 Patch, Hugo Duprez.
  Particles and fireworks, hit sparks, zigzag / crackle lightning, muzzle flashes, tracers, grenade sprite turning, scorch marks, the Angel Guard sanctuary concept (`angel_guard`), and the robots' two-buffer canvas.
- [Sprite Fusion pixel-art VFX](https://www.spritefusion.com/pixel-art-vfx) — MIT License, Copyright (c) 2026 Hugo Duprez.
  Recipes adapted for the explosion, muzzle flash, impact and energy effects.

## Earlier Godot plugin

Jeff FX 1.x was a Godot 4 plugin; it is kept on the [`godot`](https://github.com/jeffstudio-dev/Jeff-FX-forge/tree/godot) branch with its own notices (including third-party demo assets that are not part of this JavaScript library).

Jeff FX 1.x 的 Godot 插件保留在 `godot` 分支，那里的第三方演示素材和许可说明不属于这个 JS 库。
