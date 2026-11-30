# Jeff FX

**开源的像素战斗特效，纯 JavaScript。** 武侠与忍术、重火力、烟花共 31 款，在网页里实时调参数，导出精灵图放进你的游戏。

**Open-source pixel-art battle effects in plain JavaScript.** 31 effects — wuxia & ninja moves, heavy firepower, fireworks. Tune them live in the browser and export sprite sheets for any engine.

**展示页 / Showcase:** https://jeffstudio-dev.github.io/Jeff-FX-forge/ · 国内镜像 / China mirror: https://jeffstudio.work/

![Jeff FX preview](docs/preview.png)

[中文](#中文) · [English](#english)

---

## 中文

### 有什么

| 大类 | 特效 |
|---|---|
| 武侠与忍术（11） | 飞龙在天、双龙取水、龙爪手、苦无、手里剑·三连掷、雷光手里剑、飞镖、飞镖·三连发、雷光突刺、风刃旋丸、太极阵法 |
| 重火力（4） | 弹雨加特林、烈焰手雷、霜冻手雷、雷暴手雷 |
| 烟花（16） | 球形、垂柳、棕榈、圆环、土星、十字分裂、千轮、碎裂、频闪、心形、星形、笑脸、文字、地面喷泉、扇形齐射、瀑布垂落 |

每款都是一份「预设」：画布、时长、色板，加上几层模块（粒子、光、射线、龙、暗器……）和它们的参数。参数全部能改，同一个种子永远画出同样的像素。

### 在网页里用

打开[展示页](https://jeffstudio-dev.github.io/Jeff-FX-forge/)，点开任意一款：

- 调参数、换色板、换随机种子、镜像，0.25×~1× 慢放，1~4× 放大；
- 手里剑、飞镖、雷光突刺、风刃旋丸由演示人物对着稻草人放出来，可以关掉只看特效；
- 「导出」里下载精灵图（透明底 PNG + Aseprite 格式的 JSON，带每帧时长、帧率和原点）；
- 「复制分享链接」把当前参数写进网址，发给别人能原样打开。

### 在 JS 里用

没有任何依赖，浏览器和 Node 都能跑。把 `src/` 复制进项目，或者直接从展示页引用：

```js
import { list, makeJob } from "https://jeffstudio-dev.github.io/Jeff-FX-forge/src/index.js";

const job = makeJob("grenade_frost", { globals: { seed: 7 } });
for (let f = 0; f < job.frameCount; f++) {
  const { pixels } = job.frame(f); // Uint8ClampedArray，RGBA，job.w × job.h
}
// job.fps、job.loop、job.origin（原点，像素）、job.durations（每帧时长倍数）
```

改参数用覆盖：`{ globals: {...}, layers: { 0: { params: {...} } } }`。也可以 `get(id)` 拿到预设对象自己改，再交给 `makeJob`。

### 演示：人物和稻草人

`renderDemo(id, 覆盖)` 让演示人物（武侠少年）对着稻草人放这款特效：人物蓄力、出招或冲刺，稻草人被打中会摇晃、闪白、按元素染色、飞出稻草。现在有手里剑·三连掷、雷光手里剑、飞镖、飞镖·三连发、雷光突刺、风刃旋丸（`SHOWS` 里的 id，`hasDemo(id)` 可以查）。只用来展示，特效本身和导出的精灵图都不含人物。

```js
import { renderDemo } from "./src/index.js";

const d = renderDemo("feibiao_volley");
// d.w × d.h，d.frames[i] 是 RGBA，d.ms[i] 是这一帧的毫秒数，d.feet 是人物脚底的位置
```

### 用命令行导出

```bash
node tools/render.mjs --list
node tools/render.mjs dragon_claw --seed 3 --out out/dragon_claw
node tools/render.mjs firework_heart --frames
```

精灵图能直接导进 Godot、Unity、GameMaker、Phaser：用最近邻采样、不压缩，原点按 JSON 里 `meta.jeff_fx.pivot` 设置，帧率按 `meta.jeff_fx.fps`。

### 目录

| 路径 | 是什么 |
|---|---|
| `src/core/` | 渲染核心：随机数、画布、粒子、后期合成（描边、柔光、叠加光）、参数表 |
| `src/modules/` | 特效模块（画什么、怎么动） |
| `src/schema/` | 各模块的参数说明（名字、范围、显示条件） |
| `src/presets/` | 31 款预设 |
| `src/stage/` | 演示舞台：人物图集、稻草人、每款怎么演 |
| `tools/` | 导出工具、自检（`node tools/check.mjs`）、展示页生成 |
| `site/` | 展示页源码 |

`tools/check.mjs` 会渲染全部特效并和 `tools/golden.json` 里的逐帧摘要比对，改了代码导致画面变了 CI 就会报出来。

### Godot 版

Jeff FX 1.x 是 Godot 4 插件（129 款特效），保留在 [`godot` 分支](https://github.com/jeffstudio-dev/Jeff-FX-forge/tree/godot)，v1.1 发布也还在。

### 社区

| 微信群 · Jeff Studio 内测群 | QQ 群 · Jeff Studio 插件 |
|---|---|
| 使用微信扫描下方二维码入群。 | 在 QQ 中搜索群号 **482858198**，或扫描下方二维码入群。 |
| <a href="docs/community/wechat-group-20261129.png"><img src="docs/community/wechat-group-20261129.png" alt="Jeff Studio 内测微信群二维码" width="280"></a> | <a href="docs/community/qq-group.png"><img src="docs/community/qq-group.png" alt="Jeff Studio 插件 QQ 群二维码，群号 482858198" width="280"></a> |

微信二维码过期的话，先通过 QQ 群联系获取新的入群方式。

### 许可

[MIT](LICENSE)。参考过的开源项目见 [NOTICE.md](NOTICE.md)。

---

## English

### What's inside

| Category | Effects |
|---|---|
| Wuxia & Ninja (11) | Soaring Dragon, Twin Dragons, Dragon Claw, Kunai, Triple Shuriken, Lightning Shuriken, Dart, Dart Volley, Lightning Lunge, Wind Blade Orb, Taiji Formation |
| Heavy Firepower (4) | Bullet Storm Gatling, Blaze Grenade, Frost Grenade, Thunder Grenade |
| Fireworks (16) | Sphere, Willow, Palm, Ring, Saturn, Crossette, Multi-break, Crackle, Strobe, Heart, Star, Smiley, Text, Ground Fountain, Fan Volley, Waterfall |

Every effect is a preset: canvas, timing, palettes and a few layers of modules (particles, light, rays, dragon, thrown weapons…) with their parameters. Everything can be changed, and the same seed always draws the same pixels.

### In the browser

Open the [showcase](https://jeffstudio-dev.github.io/Jeff-FX-forge/) and click any effect to tune parameters, palettes and the seed, slow it down, zoom in, and download a sprite sheet (transparent PNG + Aseprite-style JSON with frame durations, fps and the pivot). "Copy share link" puts your settings in the URL. The shuriken, darts, lightning lunge and wind blade orb are played by a demo hero on a straw target; switch it off to see the effect alone.

### In JavaScript

No dependencies; works in browsers and Node. Copy `src/` into your project or import it from the showcase:

```js
import { list, makeJob } from "https://jeffstudio-dev.github.io/Jeff-FX-forge/src/index.js";

const job = makeJob("grenade_frost", { globals: { seed: 7 } });
const { pixels } = job.frame(10); // Uint8ClampedArray, RGBA, job.w × job.h
```

Overrides: `{ globals: {...}, layers: { 0: { params: {...} } } }`, or take a preset with `get(id)`, change it and pass it to `makeJob`.

### Demo: hero and straw target

`renderDemo(id, overrides)` has the demo hero (a wuxia youth) use the effect on a straw target: he charges, strikes or dashes, and the target rocks, flashes, takes the element's tint and sheds straw. Available for Triple Shuriken, Lightning Shuriken, Dart, Dart Volley, Lightning Lunge and Wind Blade Orb (`SHOWS`, or check with `hasDemo(id)`). It is for showing the effect; the effect itself and exported sheets never include the hero.

```js
import { renderDemo } from "./src/index.js";

const d = renderDemo("feibiao_volley");
// d.w × d.h, d.frames[i] is RGBA, d.ms[i] its milliseconds, d.feet where the hero stands
```

### From the command line

```bash
node tools/render.mjs --list
node tools/render.mjs dragon_claw --seed 3 --out out/dragon_claw
node tools/render.mjs firework_heart --frames
```

Sheets import into Godot, Unity, GameMaker and Phaser: nearest-neighbor filtering, no compression, pivot from `meta.jeff_fx.pivot`, fps from `meta.jeff_fx.fps`.

### Godot version

Jeff FX 1.x, the Godot 4 plugin with 129 effects, lives on the [`godot` branch](https://github.com/jeffstudio-dev/Jeff-FX-forge/tree/godot); the v1.1 release is unchanged.

### License

[MIT](LICENSE). Credits for the open-source projects that inspired some techniques are in [NOTICE.md](NOTICE.md).
