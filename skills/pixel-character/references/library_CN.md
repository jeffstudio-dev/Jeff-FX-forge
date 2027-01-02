# 把角色放进 Jeff FX

[English](library.md) | **中文**

仓库里只放最后的数据。图片、表格和预览都留在仓库外面。

1. **`src/figures/`**：`art.mjs`、`moves.mjs`、`actions.mjs` 分别变成 `<id>_art.js`、`<id>_<size>_moves.js`、`<id>_actions.js`；照 `lili.js` 写一个
   `<id>.js`，设置从 `role.mjs` 搬过来；然后在 `index.js` 里登记。
2. **`src/schema/figure.js`**：把角色加进 `figure`，新动作加进 `action`，每种可以换色的料子加一个 `<料子>_hue`。现在的文字是按法师写的（法杖、宝石、袍子），
   要改成通用说法，并用 `show_if: ["figure", [...]]` 让色相滑块只对有这种料子的角色显示。
3. **`src/presets/figures.js`**：目前只生成莉莉的预设，要把 `SIZES`、`ACTIONS` 和文字改成每个角色一份。每个预设要有 `character`、`action`、`action_name`、
   `round`、`step`；`CHARACTERS` 里每个角色要有 `card_box`（所有动作占的范围，可以用 `scripts/lib.mjs` 的 `box()` 算）、`room_scale`，需要时加 `open_zoom`。
4. **`tools/golden.json`**：先运行 `node tools/check.mjs`，再加 `--update`。改动里只能有新增的行。
5. **文档**，中英文都要改：README（数量、表格、id、最近更新）、CHANGELOG、NOTICE（造型来源）、版本号，以及 `node tools/readme_media.mjs figures`。

展示页不用改：它按 `CHARACTERS` 一个角色出一张卡，在训练场里轮播全部动作，地面按 `step` 移动。

提交合并请求之前：

```bash
node tools/check.mjs
node tools/build_site.mjs
```

把仓库渲染出来的每一帧和角色文件夹里的对比，必须完全一样。每个参数都拉到两头，看有没有出画。最后在宽屏和窄屏、中文和英文下各打开一次展示页，
同时开着控制台看报错。
