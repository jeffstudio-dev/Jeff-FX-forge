# Changelog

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
