# Changelog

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
