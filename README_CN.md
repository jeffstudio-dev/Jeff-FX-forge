<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/brand/logo-reverse.svg">
  <source media="(prefers-color-scheme: light)" srcset="./docs/brand/logo.svg">
  <img alt="Jeff FX 标志" src="./docs/brand/logo.svg" width="96" height="96">
</picture>

# Jeff FX

**开源的像素战斗特效，纯 JavaScript。**<br>
武侠与忍术、重火力、烟花、魔法、机器人共 37 款特效，外加一位会动的像素法师（两个尺寸、18 套动作），在网页里实时调参数，导出精灵图放进你的游戏。

<a href="#support"><img src="https://img.shields.io/badge/%E2%98%95%20%E6%94%AF%E6%8C%81%E4%BD%9C%E8%80%85-d9f45f?style=for-the-badge" alt="☕ 支持作者" height="32"></a>

[English](README.md) | **中文**

[![展示页](https://img.shields.io/badge/%E5%B1%95%E7%A4%BA%E9%A1%B5-%E5%AE%9E%E6%97%B6%E8%B0%83%E5%8F%82-d9f45f)](https://jeffstudio-dev.github.io/Jeff-FX-forge/) [![国内镜像](https://img.shields.io/badge/%E5%9B%BD%E5%86%85%E9%95%9C%E5%83%8F-jeffstudio.work-24231f)](https://jeffstudio.work/) <a href="#community"><img src="https://img.shields.io/badge/%E5%BE%AE%E4%BF%A1%E7%BE%A4-07C160?logo=wechat&logoColor=white" alt="微信群" height="20"></a> <a href="#community"><img src="https://img.shields.io/badge/QQ%20%E4%BA%8C%E7%BE%A4-679543950-12B7F5?logo=tencentqq&logoColor=white" alt="QQ 二群 679543950" height="20"></a>

[![GitHub stars](https://img.shields.io/github/stars/jeffstudio-dev/Jeff-FX-forge)](https://github.com/jeffstudio-dev/Jeff-FX-forge/stargazers)
[![许可 MIT](https://img.shields.io/badge/%E8%AE%B8%E5%8F%AF-MIT-blue)](LICENSE)
[![版本 2.3.0](https://img.shields.io/badge/%E7%89%88%E6%9C%AC-2.3.0-d9f45f)](CHANGELOG.md)
[![自检](https://github.com/jeffstudio-dev/Jeff-FX-forge/actions/workflows/check.yml/badge.svg)](https://github.com/jeffstudio-dev/Jeff-FX-forge/actions/workflows/check.yml)
[![JavaScript 零依赖](https://img.shields.io/badge/JavaScript-%E9%9B%B6%E4%BE%9D%E8%B5%96-f7df1e?logo=javascript&logoColor=black)](src/index.js)
[![Godot 版在 godot 分支](https://img.shields.io/badge/Godot%204-godot%20%E5%88%86%E6%94%AF-478cbf?logo=godotengine&logoColor=white)](https://github.com/jeffstudio-dev/Jeff-FX-forge/tree/godot)

<img src="./docs/readme/cover.webp" width="100%" alt="五款特效同时播放：飞龙在天、烈焰手雷、烟花·心形绽放、演示人物对着稻草人放雷光突刺、弹雨加特林">

[**▶ 在展示页看全部 39 款**](https://jeffstudio-dev.github.io/Jeff-FX-forge/) · [**国内镜像**](https://jeffstudio.work/)

</div>

## 这是什么

飞龙、暗器、雷光、手雷、加特林、烟花、小机器人……每一款特效都由代码一帧一帧画出来，参数全部能改，**同一个种子永远画出同样的像素**。

它不是现成的图片或视频素材。每款特效是一份纯数据的「预设」：画布、时长、色板，再加上几层模块（粒子、光、冲击环、龙、暗器……）和它们的参数。渲染器按预设逐帧画出 RGBA 像素，所以你可以在网页里调好直接导出精灵图，也可以在自己的游戏里实时渲染。

**一款特效 = 几层模块叠起来**

<img src="./docs/readme/layers.webp" width="100%" alt="飞龙在天拆成三组图层，再合成完整特效">

<sub>飞龙在天的 12 层分成三组：<b>脚下法阵 · 护体金光 · 聚气 · 升腾气流</b>（4 层）＋ <b>金龙</b>（1 层）＋ <b>地面光 · 冲击波 · 余波 · 尘浪 · 碎石 · 火星 · 金色气雾</b>（7 层）＝ 完整的飞龙在天。每一层都能单独开关、换色板、改出场时间和参数。</sub>

## 最近更新

> [!IMPORTANT]
> ### 🧙 2027-01-01 · 2.3 第一位人物：法师莉莉
> 两个尺寸各画一套像素：「莉莉（像素）」57 像素高，和演示人物差不多，库里的特效直接能配；「莉莉（hd-2d）」112 像素高，适合特写。每个尺寸 9 套动作：待机、行走、奔跑、跳跃、杖击、施法、受击、倒地、胜利，共用一张画布和一个脚底原点，切换动作不跳位。展示页里每个尺寸是一张卡，轮播全部动作，点开逐个看，也能一次导出整套；默认站在 2.5D 训练场里，地面跟着步子走。袍子、帽子、头发、宝石能各自换色，身体起伏、头发衣摆飘动、法杖角度、眨眼也能调。从出图到动作的[制作规范](skills/pixel-character/SKILL_CN.md)做成了 skill，可以照着做自己的角色。

- **2026-12-11 · 2.2 机器人。** 四款原创小机器人：方方、豆豆迈着小短腿走路，嗡嗡顶着旋翼悬停，嘀嘀靠喷口悬停。先搭立体模型再渲成全彩硬像素，能真的转身。[制作流程和经验](docs/robots_CN.md)。

- **2026-11-30 · 2.1 演示人物和稻草人。** 手里剑、飞镖、雷光突刺、风刃旋丸由演示人物对着稻草人放出来，稻草人被打中会摇晃、闪白、飞出稻草。

- **2026-11-29 · 2.0 改成纯 JavaScript。** 没有任何依赖，浏览器和 Node 都能跑；31 款和移植前的渲染器逐像素一致，每次提交 CI 都逐帧核对。
- **Godot 插件（1.x）** 移到 [`godot` 分支](https://github.com/jeffstudio-dev/Jeff-FX-forge/tree/godot)，v1.1 发布还在。
- 完整记录见 [CHANGELOG.md](CHANGELOG.md)。

## 快速开始

不用安装。打开[展示页](https://jeffstudio-dev.github.io/Jeff-FX-forge/)（国内访问慢就用[镜像](https://jeffstudio.work/)），点开任意一款就能调。

| 想做什么 | 怎么做 |
|---|---|
| 先看看、调一调 | 在展示页点开一款：调参数、换色板、换种子、0.25×–1× 慢放、1–4× 放大 |
| 拿精灵图放进 Godot / Unity / GameMaker / Phaser | 展示页「导出」，或者 `node tools/render.mjs <id>`：透明底 PNG + Aseprite 格式 JSON |
| 在网页游戏里实时渲染 | `import { makeJob } from ".../src/index.js"`，一帧一帧拿 RGBA 像素（[见下文](#在-js-里用)） |
| 把调好的效果发给别人 | 「复制分享链接」，参数写在网址里，对方打开就是同样的画面 |
| 改出自己的版本 | `get(id)` 拿到预设，改图层和参数，再交给 `makeJob` |

想在本机用命令行导出：

```bash
git clone https://github.com/jeffstudio-dev/Jeff-FX-forge.git
cd Jeff-FX-forge
node tools/render.mjs --list
node tools/render.mjs grenade_frost --seed 7
```

## 特效库

六个大类共 39 款（37 款特效 + 2 个角色，每个角色 9 套动作），都能在[展示页](https://jeffstudio-dev.github.io/Jeff-FX-forge/)里搜索、筛选、调参数。下面每格的 id 可以直接交给 `makeJob` 或 `tools/render.mjs`。

<table>
<tr>
<td align="center" colspan="2"><b>人物</b> · 法师莉莉<br><img src="./docs/readme/fx/figures.webp" width="100%" alt="像素法师莉莉：上排是莉莉（hd-2d），在待机、行走、奔跑、施法；下排是莉莉（像素），在跳跃、杖击、胜利、倒地"><br><sub>莉莉（像素）<code>lili_*</code> 57 像素高 · 莉莉（hd-2d）<code>lili_big_*</code> 112 像素高：各 9 套动作，能换色、调动作细节；朝左用水平翻转<br><b><a href="skills/pixel-character/SKILL_CN.md">制作规范</a></b>（做成了 skill，可以照着做自己的角色）：<a href="skills/pixel-character/references/spec_CN.md">两个角色的规格</a> · <a href="skills/pixel-character/references/gemini_CN.md">出图</a> · <a href="skills/pixel-character/references/parts_CN.md">拆部件</a> · <a href="skills/pixel-character/references/actions_CN.md">做动作</a></sub></td>
</tr>
<tr>
<td align="center" colspan="2"><b>机器人</b> · 方方、豆豆、嗡嗡、嘀嘀<br><img src="./docs/readme/fx/robots.webp" width="100%" alt="四款小机器人：象牙白方盒发条机器人和铜皮圆顶发条机器人在走路，珊瑚红旋翼小飞蛋和屏幕脸喷气小球在悬停"><br><sub><code>robot_boxy</code> · <code>robot_bean</code> · <code>robot_buzz</code> · <code>robot_beep</code>：四款原创全彩立体像素小机器人，能真的转身；<a href="docs/robots_CN.md">制作流程和经验</a></sub></td>
</tr>
<tr>
<td align="center" width="50%"><b>武侠与忍术</b> · 双龙取水<br><img src="./docs/readme/fx/double_dragon.webp" width="100%" alt="双龙取水：金龙和银龙缠成双螺旋升天，再砸回脚下"><br><sub><code>double_dragon</code>：金龙银龙缠成双螺旋升天，再并肩砸回脚下</sub></td>
<td align="center" width="50%"><b>武侠与忍术</b> · 龙爪手<br><img src="./docs/readme/fx/dragon_claw.webp" width="100%" alt="龙爪手：胸前凝出金色龙爪，探出扣住目标"><br><sub><code>dragon_claw</code>：凝出一只金色龙爪，一把扣住目标再散成金芒</sub></td>
</tr>
<tr>
<td align="center" width="50%"><b>武侠与忍术</b> · 风刃旋丸<br><img src="./docs/readme/fx/wind_blade_orb.webp" width="100%" alt="风刃旋丸：演示人物蓄力推出风球，在稻草人身上炸成气旋"><br><sub><code>wind_blade_orb</code>：风往掌心灌，攒成高速旋转的风球推出去炸开</sub></td>
<td align="center" width="50%"><b>武侠与忍术</b> · 太极阵法<br><img src="./docs/readme/fx/taiji_formation.webp" width="100%" alt="太极阵法：脚下展开青玉太极阵，太极和八卦反向旋转"><br><sub><code>taiji_formation</code>：贴地展开青玉太极阵，太极和八卦反向旋转</sub></td>
</tr>
<tr>
<td align="center" width="50%"><b>重火力</b> · 霜冻手雷<br><img src="./docs/readme/fx/grenade_frost.webp" width="100%" alt="霜冻手雷：冰晶管炸开一朵白色冰花，冰雾由青转深蓝"><br><sub><code>grenade_frost</code>：炸开一朵白色冰花，冰雾由青转深蓝</sub></td>
<td align="center" width="50%"><b>重火力</b> · 雷暴手雷<br><img src="./docs/readme/fx/grenade_thunder.webp" width="100%" alt="雷暴手雷：白芯亮球，十六道分叉闪电从中心打出"><br><sub><code>grenade_thunder</code>：白芯亮球，十六道分叉闪电一笔打到底</sub></td>
</tr>
<tr>
<td align="center" width="50%"><b>烟花</b> · 垂柳绽放<br><img src="./docs/readme/fx/firework_willow.webp" width="100%" alt="垂柳绽放：金色长尾缓缓垂落"><br><sub><code>firework_willow</code>：金色长尾缓缓垂落，像柳条挂满夜空</sub></td>
<td align="center" width="50%"><b>烟花</b> · 土星绽放<br><img src="./docs/readme/fx/firework_saturn.webp" width="100%" alt="土星绽放：紫色小球外面一圈金色光环"><br><sub><code>firework_saturn</code>：紫色小球外面飞出一圈压扁的金色光环</sub></td>
</tr>
</table>

<details>
<summary><b>全部 id：37 款特效，2 个角色 × 9 套动作</b></summary>

| 大类 | 特效 |
|---|---|
| 人物（2） | 莉莉（像素），57 像素高：待机 `lili_idle` · 行走 `lili_walk` · 奔跑 `lili_run` · 跳跃 `lili_jump` · 杖击 `lili_attack` · 施法 `lili_cast` · 受击 `lili_hurt` · 倒地 `lili_down` · 胜利 `lili_cheer`；莉莉（hd-2d），112 像素高：把 `lili_` 换成 `lili_big_` |
| 机器人（4） | 方方 `robot_boxy` · 豆豆 `robot_bean` · 嗡嗡 `robot_buzz` · 嘀嘀 `robot_beep` |
| 魔法（2） | 双极黑洞 `bipolar_void` · 天使守护 `angel_guard` |
| 武侠与忍术（11） | 飞龙在天 `flying_dragon` · 双龙取水 `double_dragon` · 龙爪手 `dragon_claw` · 苦无 `kunai` · 手里剑·三连掷 `shuriken` · 雷光手里剑 `shuriken_lightning` · 飞镖 `feibiao` · 飞镖·三连发 `feibiao_volley` · 雷光突刺 `lightning_lunge` · 风刃旋丸 `wind_blade_orb` · 太极阵法 `taiji_formation` |
| 重火力（4） | 弹雨加特林 `gatling_storm` · 烈焰手雷 `grenade_blaze` · 霜冻手雷 `grenade_frost` · 雷暴手雷 `grenade_thunder` |
| 烟花（16） | 球形 `firework_sphere` · 垂柳 `firework_willow` · 棕榈 `firework_palm` · 圆环 `firework_ring` · 土星 `firework_saturn` · 十字分裂 `firework_crossette` · 千轮 `firework_multibreak` · 碎裂 `firework_crackle` · 频闪 `firework_strobe` · 心形 `firework_heart` · 星形 `firework_star` · 笑脸 `firework_smile` · 文字 `firework_text` · 地面喷泉 `firework_fountain` · 扇形齐射 `firework_fan` · 瀑布垂落 `firework_waterfall` |

`node tools/render.mjs --list` 也会列出全部。

</details>

## 展示页：实时调参

点开任意一款就是调参弹窗：左边是实时预览，右边是整体参数和每一层的参数，改完马上重画。

<img src="./docs/readme/tuning-zh.webp" width="100%" alt="展示页的调参弹窗：左边雷光突刺的实时预览，右边整体参数和图层列表">

- **预览**：暂停、重播，0.25×–1× 慢放，1–4× 放大，底色可选透明、暗、地面、天空、亮、黑；
- **演示**：手里剑、飞镖、雷光突刺、风刃旋丸由演示人物对着稻草人放出来，可以关掉只看特效；
- **导出**：按当前参数下载精灵图（透明底 PNG + Aseprite 格式 JSON）；导出的只有特效本身，不含人物和稻草人；
- **分享**：「复制分享链接」把当前参数写进网址。

## 你会得到

| 输出 | 说明 |
|---|---|
| 精灵图 PNG | 透明底，所有帧排成网格（`--cols` 定列数） |
| 精灵图 JSON | Aseprite「hash」格式：每帧的位置和毫秒时长；`meta.jeff_fx` 里有帧率、是否循环、单帧尺寸和原点（`pivot`） |
| 单帧 PNG | `tools/render.mjs <id> --frames`，一帧一张 |
| 实时像素 | `job.frame(f).pixels`：RGBA 的 `Uint8ClampedArray`，可以直接 `putImageData` |
| 演示动画 | `renderDemo(id)`：演示人物对着稻草人放这款特效，用来展示 |

精灵图能直接导进 Godot、Unity、GameMaker、Phaser：用最近邻采样、不压缩，原点按 JSON 里的 `meta.jeff_fx.pivot` 设置，帧率按 `meta.jeff_fx.fps`。

## 在 JS 里用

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

**演示人物和稻草人**：`renderDemo(id, 覆盖)` 让演示人物（武侠少年）对着稻草人放这款特效。现在有手里剑·三连掷、雷光手里剑、飞镖、飞镖·三连发、雷光突刺、风刃旋丸（`hasDemo(id)` 可以查）。

```js
import { renderDemo } from "./src/index.js";

const d = renderDemo("feibiao_volley");
// d.w × d.h，d.frames[i] 是 RGBA，d.ms[i] 是这一帧的毫秒数，d.feet 是人物脚底的位置
```

## 命令行

```bash
node tools/render.mjs --list                                     # 列出全部 id
node tools/render.mjs dragon_claw --seed 3 --out out/dragon_claw # 精灵图 PNG + JSON
node tools/render.mjs firework_heart --frames                    # 每帧一张 PNG
node tools/render.mjs kunai --flip --cols 10                     # 水平翻转，每行 10 帧
```

其他选项：`--scale k` 整体缩放（按比例画大，不是放大像素）。

## 环境要求

| 需要 | 用来 |
|---|---|
| 现代浏览器 | 展示页、在网页里实时渲染 |
| Node.js 18 以上 | 命令行导出和自检（CI 用 Node 22） |
| Python 3 + Pillow | 只在生成展示页和 README 动图时用（打包动图 WebP） |

<details>
<summary><b>目录结构</b></summary>

| 路径 | 是什么 |
|---|---|
| `src/core/` | 渲染核心：随机数、画布、粒子、后期合成（描边、柔光、叠加光）、参数表 |
| `src/modules/` | 特效模块（画什么、怎么动） |
| `src/schema/` | 各模块的参数说明（名字、范围、显示条件） |
| `src/presets/` | 37 款特效和角色的 18 套动作，每套一份预设 |
| `src/figures/` | 人物：逐像素的部件、动作表，和把它们拼起来动的代码 |
| `src/robots/` | 机器人：立体像素渲染器和四款机器人（[制作流程和经验](docs/robots_CN.md)） |
| `src/stage/` | 演示舞台：人物图集、稻草人、每款怎么演；`training_room.js` 是展示页的 2.5D 训练场（WebGL 2） |
| `tools/` | 导出工具、自检、展示页和 README 动图生成 |
| `skills/pixel-character/` | 角色制作规范，做成 Claude 能用的 skill，人也能照着做：步骤、脚本、[两个角色的规格](skills/pixel-character/references/spec_CN.md) |
| `site/` | 展示页源码 |
| `docs/` | README 用的标志和动图、交流群和赞助二维码 |

</details>

<details>
<summary><b>自检：画面不会悄悄变</b></summary>

`node tools/check.mjs` 会渲染全部特效和演示，和 `tools/golden.json` 里的逐帧摘要比对。改代码导致画面变了，CI 会直接报出来；画面是有意改的，就用 `node tools/check.mjs --update` 更新摘要。

推到 `main` 后，GitHub Actions 自检、生成展示页并发布到 `gh-pages`；国内镜像每 10 分钟同步一次。README 里的动图用 `node tools/readme_media.mjs` 重新生成。

</details>

## Godot 版

Jeff FX 1.x 是 Godot 4 插件（129 款特效），保留在 [`godot` 分支](https://github.com/jeffstudio-dev/Jeff-FX-forge/tree/godot)，v1.1 发布也还在。

## 许可和致谢

- 代码、特效预设和文档：[MIT](LICENSE)，Copyright (c) 2026 Jeff Studio。
- 演示人物（武侠少年）是原创角色，由程序把三维骨架画成像素图，按 **CC0 1.0** 发布，随便用。
- 四款机器人（方方、豆豆、嗡嗡、嘀嘀）是原创造型，由代码画出，和库的其他部分一样按 MIT 发布。
- 法师莉莉的形象和关键姿势由 Gemini 按我们写的要求生成，再逐像素还原、拆成部件、编排动作，按 MIT 发布，详见 [NOTICE.md](NOTICE.md)。
- 一些特效参考了这些开源项目的做法（没有复制文件，代码独立编写）：[pixelfx](https://github.com/patch-gg/pixelfx)（粒子、烟花、命中火花、闪电、枪口火光、曳光弹、手雷，机器人用的颜色 + 叠加光两层画布）、[Sprite Fusion pixel-art VFX](https://www.spritefusion.com/pixel-art-vfx)（爆炸、枪口火光、命中、能量）、[Hollow Crown](https://github.com/rehan-remade/hollow-crown)（稻草人被打中的反应）。都是 MIT 许可，详见 [NOTICE.md](NOTICE.md)。

<a id="support"></a>

## ☕ 支持作者

如果 Jeff FX 帮到了你，欢迎请作者喝杯咖啡，支持新特效的制作和后续维护。

<a href="https://buymeacoffee.com/jeff.studio"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="在 Buy Me a Coffee 请作者喝杯咖啡" height="40"></a>

在 [Buy Me a Coffee](https://buymeacoffee.com/jeff.studio) 上一次性赞助；在国内的话，用支付宝扫下面的码：

<img src="docs/support/alipay.png" alt="支付宝赞助二维码" width="280">

打开支付宝「扫一扫」，金额随意。手机上可以先保存图片，再在「扫一扫」里从相册选取。

赞助完全自愿。点个 Star、[反馈问题](https://github.com/jeffstudio-dev/Jeff-FX-forge/issues)、把展示页分享给做游戏的朋友，一样是很大的支持。赞助不改变本项目的许可。

## Star 历史

<a href="https://www.star-history.com/#jeffstudio-dev/Jeff-FX-forge&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=jeffstudio-dev/Jeff-FX-forge&type=Date&theme=dark">
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=jeffstudio-dev/Jeff-FX-forge&type=Date">
    <img alt="Star 历史曲线" src="https://api.star-history.com/svg?repos=jeffstudio-dev/Jeff-FX-forge&type=Date">
  </picture>
</a>

<a id="community"></a>

## 💬 交流群

| 微信群 · Jeff Studio 内测群 | QQ 二群 · Jeff Studio 插件 |
|---|---|
| 用微信扫描下方二维码入群。 | 一群已满，请扫描下方二维码，或在 QQ 里搜索二群群号 **679543950** 入群。 |
| <a href="docs/community/wechat-group-20261229.png"><img src="docs/community/wechat-group-20261229.png" alt="Jeff Studio 内测微信群二维码" width="280"></a> | <a href="docs/community/qq-group-2.jpg"><img src="docs/community/qq-group-2.jpg" alt="Jeff Studio 二群 QQ 二维码，群号 679543950" width="280"></a> |

微信二维码 **2027-01-05** 前有效（以微信提示为准）；过期的话，先进 QQ 群获取新的入群方式。
