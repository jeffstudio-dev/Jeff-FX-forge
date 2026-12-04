# Notices · 版权与署名

## Jeff FX

Code, effect presets and documentation in this repository: [MIT License](LICENSE), Copyright (c) 2026 Jeff Studio.

The dragon-claw pixel map in `src/data/dragon_claw_map.js` was traced from an original drawing by the maintainer and is released under the same MIT license.

本仓库的代码、特效预设和文档采用 [MIT 许可](LICENSE)。`src/data/dragon_claw_map.js` 里的龙爪像素图由维护者自己的原画描出，同样按 MIT 发布。

## Demo hero and straw target · 演示人物和稻草人

- The demo hero (a wuxia youth, `src/stage/hero_atlas.js`) is an original character drawn by code: a 3D skeleton rendered into flat-shaded pixels. The skeleton approach follows pixelfx's `src/core/rig.js` (MIT, see below). The atlas is released under **CC0 1.0** (public domain dedication): use it freely, no attribution needed.
- The straw target (`src/stage/straw_target.js`) is drawn by code and is MIT like the rest of the library. Its spring sway, flash, tint and flying straw follow pixelfx's `src/core/act.js` (MIT), which follows [Hollow Crown](https://github.com/rehan-remade/hollow-crown) (MIT License, Copyright (c) 2026 rehan-remade). No files were copied.

演示人物（武侠少年）是原创角色，由程序把三维骨架画成像素图，按 CC0 1.0 发布；稻草人由代码画出，按 MIT 发布，被打中的反应参考了 pixelfx 和 Hollow Crown（都是 MIT）。

## pixelfx and Sprite Fusion

Several effects follow techniques and recipes from these open-source projects. No files were copied; the code was written independently for this library.

- [pixelfx](https://github.com/patch-gg/pixelfx) — MIT License, Copyright (c) 2026 Patch, Hugo Duprez.
  Particles and fireworks, hit sparks, zigzag / crackle lightning, muzzle flashes, tracers, grenade sprite turning, scorch marks, and the Angel Guard sanctuary concept (`angel_guard`).
- [Sprite Fusion pixel-art VFX](https://www.spritefusion.com/pixel-art-vfx) — MIT License, Copyright (c) 2026 Hugo Duprez.
  Recipes adapted for the explosion, muzzle flash, impact and energy effects.

## Earlier Godot plugin

Jeff FX 1.x was a Godot 4 plugin; it is kept on the [`godot`](https://github.com/jeffstudio-dev/Jeff-FX-forge/tree/godot) branch with its own notices (including third-party demo assets that are not part of this JavaScript library).

Jeff FX 1.x 的 Godot 插件保留在 `godot` 分支，那里的第三方演示素材和许可说明不属于这个 JS 库。
