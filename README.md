<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="./docs/brand/logo-reverse.svg">
  <source media="(prefers-color-scheme: light)" srcset="./docs/brand/logo.svg">
  <img alt="Jeff FX logo" src="./docs/brand/logo.svg" width="96" height="96">
</picture>

# Jeff FX

**Open-source pixel-art battle effects in plain JavaScript.**<br>
37 effects (wuxia & ninja moves, heavy firepower, fireworks, magic, robots) and a pixel mage in two sizes with 18 animations. Tune them live in the browser and export sprite sheets for any engine.

<a href="#support"><img src="https://img.shields.io/badge/%E2%98%95%20Support%20the%20author-d9f45f?style=for-the-badge" alt="☕ Support the author" height="32"></a>

**English** | [中文](README_CN.md)

[![Showcase](https://img.shields.io/badge/Showcase-live%20tuning-d9f45f)](https://jeffstudio-dev.github.io/Jeff-FX-forge/) [![China mirror](https://img.shields.io/badge/China%20mirror-jeffstudio.work-24231f)](https://jeffstudio.work/) <a href="#community"><img src="https://img.shields.io/badge/WeChat%20group-07C160?logo=wechat&logoColor=white" alt="WeChat group" height="20"></a> <a href="#community"><img src="https://img.shields.io/badge/QQ%20group%202-679543950-12B7F5?logo=tencentqq&logoColor=white" alt="QQ group 2 679543950" height="20"></a>

[![GitHub stars](https://img.shields.io/github/stars/jeffstudio-dev/Jeff-FX-forge)](https://github.com/jeffstudio-dev/Jeff-FX-forge/stargazers)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Version 2.3.0](https://img.shields.io/badge/version-2.3.0-d9f45f)](CHANGELOG.md)
[![Check](https://github.com/jeffstudio-dev/Jeff-FX-forge/actions/workflows/check.yml/badge.svg)](https://github.com/jeffstudio-dev/Jeff-FX-forge/actions/workflows/check.yml)
[![JavaScript, no dependencies](https://img.shields.io/badge/JavaScript-no%20dependencies-f7df1e?logo=javascript&logoColor=black)](src/index.js)
[![Godot version on the godot branch](https://img.shields.io/badge/Godot%204-godot%20branch-478cbf?logo=godotengine&logoColor=white)](https://github.com/jeffstudio-dev/Jeff-FX-forge/tree/godot)

<img src="./docs/readme/cover.webp" width="100%" alt="Five effects playing at once: Soaring Dragon, Blaze Grenade, Heart firework, the demo hero using Lightning Lunge on a straw target, Bullet Storm Gatling">

[**▶ See all 39 in the showcase**](https://jeffstudio-dev.github.io/Jeff-FX-forge/) · [**China mirror**](https://jeffstudio.work/)

</div>

## What it is

Dragons, thrown blades, lightning, grenades, a gatling gun, fireworks, little robots: every effect is drawn frame by frame by code.
Every parameter can be changed, and **the same seed always draws the same pixels**.

These are not stock images or video clips. Each effect is a preset made of plain data: canvas, timing, palettes, and a
few layers of modules (particles, light, shock rings, dragon, thrown weapons…) with their parameters. The renderer draws
RGBA pixels from the preset, so you can tune an effect in the browser and export a sprite sheet, or render it live in your
own game.

**An effect is a stack of layers**

<img src="./docs/readme/layers.webp" width="100%" alt="Soaring Dragon taken apart into three groups of layers, then the whole effect">

<sub>Soaring Dragon's 12 layers in three groups: <b>summoning circle · aura · gathering qi · rising air</b> (4 layers) + <b>the dragon</b> (1 layer) + <b>ground light · shockwave · aftershock · dust wave · rubble · sparks · golden mist</b> (7 layers) = the whole Soaring Dragon. Every layer can be switched off, recoloured, retimed and tuned on its own.</sub>

## What's new

> [!IMPORTANT]
> ### 🧙 2027-01-01 · 2.3 The first character: Lili the mage
> Drawn separately at two sizes: Lili (pixel), 57 pixels tall, about the demo hero's height, so the library's effects fit
> her as they are, and Lili (hd-2d), 112 pixels tall for close-ups. Nine actions each: idle, walk, run, jump, staff strike, cast, hurt, knocked down
> and cheer, all on one canvas with one origin between the feet, so switching actions never makes her jump.
> In the showcase each size is one card that plays every action in turn; open it to pick actions and export them together.
> She stands in the training room, a 2.5D backdrop that scrolls with her steps. Recolor robe, hat, hair and gem one by one;
> tune the body bounce, hair and hem sway, staff angle and blinking.
> [How she's made](skills/pixel-character/SKILL.md), from picture to finished actions, is a skill you can use for your own characters.

- **2026-12-11 · 2.2 Robots.** Four original little robots: Boxy and Bean walk on stubby legs, Buzz hovers under a rotor,
  Beep hovers on two jets. Small 3D models rendered into full-color hard pixels, so they really turn.
  [How they're made](docs/robots.md).

- **2026-11-30 · 2.1 Demo hero and straw target.** The shuriken, darts, Lightning Lunge and Wind Blade Orb are played by
  a demo hero on a straw target that rocks, flashes and sheds straw.

- **2026-11-29 · 2.0 Plain JavaScript.** No dependencies, runs in browsers and Node. All 31 effects match the renderer
  they were ported from pixel for pixel, and CI checks every frame on every commit.
- **The Godot plugin (1.x)** lives on the [`godot` branch](https://github.com/jeffstudio-dev/Jeff-FX-forge/tree/godot);
  the v1.1 release is unchanged.
- Full history in [CHANGELOG.md](CHANGELOG.md).

## Quick start

Nothing to install. Open the [showcase](https://jeffstudio-dev.github.io/Jeff-FX-forge/) (or the
[China mirror](https://jeffstudio.work/)) and click any effect.

| You want to | Do this |
|---|---|
| Look around and tweak | Open an effect in the showcase: parameters, palettes, seed, 0.25×–1× speed, 1–4× zoom |
| Use it in Godot / Unity / GameMaker / Phaser | "Export" in the showcase, or `node tools/render.mjs <id>`: transparent PNG + Aseprite-style JSON |
| Render it live in a web game | `import { makeJob } from ".../src/index.js"` and read RGBA pixels frame by frame ([below](#in-javascript)) |
| Send your settings to someone | "Copy share link" puts the parameters in the URL |
| Make your own variant | `get(id)` gives you the preset; change layers and parameters, then pass it to `makeJob` |

To export from the command line:

```bash
git clone https://github.com/jeffstudio-dev/Jeff-FX-forge.git
cd Jeff-FX-forge
node tools/render.mjs --list
node tools/render.mjs grenade_frost --seed 7
```

## Effect library

39 entries in six categories (37 effects and 2 characters with nine actions each); search, filter and tune all of them in the
[showcase](https://jeffstudio-dev.github.io/Jeff-FX-forge/). The id under each one goes straight into `makeJob` or
`tools/render.mjs`.

<table>
<tr>
<td align="center" colspan="2"><b>Figures</b> · Lili the mage<br><img src="./docs/readme/fx/figures.webp" width="100%" alt="Lili, a pixel mage: Lili (hd-2d) idles, walks, runs and casts in the top row, Lili (pixel) jumps, strikes, cheers and falls below"><br><sub>Lili (pixel) <code>lili_*</code> 57 px tall · Lili (hd-2d) <code>lili_big_*</code> 112 px tall: nine actions each, recolorable, with tunable motion; flip horizontally to face left<br><b><a href="skills/pixel-character/SKILL.md">How they're made</a></b>, as a skill to make your own: <a href="skills/pixel-character/references/spec.md">both characters in numbers</a> · <a href="skills/pixel-character/references/gemini.md">pictures</a> · <a href="skills/pixel-character/references/parts.md">parts</a> · <a href="skills/pixel-character/references/actions.md">actions</a></sub></td>
</tr>
<tr>
<td align="center" colspan="2"><b>Robots</b> · Boxy, Bean, Buzz, Beep<br><img src="./docs/readme/fx/robots.webp" width="100%" alt="Four little robots: an ivory wind-up box and a copper-domed wind-up robot walking, a coral rotor egg and a screen-faced jet ball hovering"><br><sub><code>robot_boxy</code> · <code>robot_bean</code> · <code>robot_buzz</code> · <code>robot_beep</code>: four original full-color 3D pixel robots that really turn; <a href="docs/robots.md">how they're made</a></sub></td>
</tr>
<tr>
<td align="center" width="50%"><b>Wuxia & Ninja</b> · Twin Dragons<br><img src="./docs/readme/fx/double_dragon.webp" width="100%" alt="Twin Dragons: a gold and a silver dragon rise in a double helix and strike down"><br><sub><code>double_dragon</code>: a gold and a silver dragon spiral up together and crash down side by side</sub></td>
<td align="center" width="50%"><b>Wuxia & Ninja</b> · Dragon Claw<br><img src="./docs/readme/fx/dragon_claw.webp" width="100%" alt="Dragon Claw: a golden claw forms and grips the target"><br><sub><code>dragon_claw</code>: a golden claw shoots out, grips the target and bursts into light</sub></td>
</tr>
<tr>
<td align="center" width="50%"><b>Wuxia & Ninja</b> · Wind Blade Orb<br><img src="./docs/readme/fx/wind_blade_orb.webp" width="100%" alt="Wind Blade Orb: the demo hero charges a wind orb and fires it at the straw target"><br><sub><code>wind_blade_orb</code>: wind pours into the palm, spins into an orb and bursts on impact</sub></td>
<td align="center" width="50%"><b>Wuxia & Ninja</b> · Taiji Formation<br><img src="./docs/readme/fx/taiji_formation.webp" width="100%" alt="Taiji Formation: a jade taiji circle unfolds on the ground"><br><sub><code>taiji_formation</code>: a jade taiji circle unfolds, taiji and trigrams turning in opposite directions</sub></td>
</tr>
<tr>
<td align="center" width="50%"><b>Heavy Firepower</b> · Frost Grenade<br><img src="./docs/readme/fx/grenade_frost.webp" width="100%" alt="Frost Grenade: a white ice flower bursts, frost fog turns from cyan to deep blue"><br><sub><code>grenade_frost</code>: a white ice flower, then frost fog from cyan to deep blue</sub></td>
<td align="center" width="50%"><b>Heavy Firepower</b> · Thunder Grenade<br><img src="./docs/readme/fx/grenade_thunder.webp" width="100%" alt="Thunder Grenade: a white-hot ball with sixteen forked bolts"><br><sub><code>grenade_thunder</code>: a white-hot ball and sixteen forked bolts</sub></td>
</tr>
<tr>
<td align="center" width="50%"><b>Fireworks</b> · Willow<br><img src="./docs/readme/fx/firework_willow.webp" width="100%" alt="Willow firework: long golden trails drooping slowly"><br><sub><code>firework_willow</code>: long golden trails drooping like willow branches</sub></td>
<td align="center" width="50%"><b>Fireworks</b> · Saturn<br><img src="./docs/readme/fx/firework_saturn.webp" width="100%" alt="Saturn firework: a purple ball inside a flat golden ring"><br><sub><code>firework_saturn</code>: a purple ball inside a flattened golden ring</sub></td>
</tr>
</table>

<details>
<summary><b>All ids: 37 effects, 2 characters × 9 actions</b></summary>

| Category | Effects |
|---|---|
| Figures (2) | Lili (pixel), 57 px tall: Idle `lili_idle` · Walk `lili_walk` · Run `lili_run` · Jump `lili_jump` · Staff Strike `lili_attack` · Cast `lili_cast` · Hurt `lili_hurt` · Knocked Down `lili_down` · Cheer `lili_cheer`; Lili (hd-2d), 112 px tall: `lili_big_` instead of `lili_` |
| Robots (4) | Boxy `robot_boxy` · Bean `robot_bean` · Buzz `robot_buzz` · Beep `robot_beep` |
| Magic (2) | Bipolar Void `bipolar_void` · Angel Guard `angel_guard` |
| Wuxia & Ninja (11) | Soaring Dragon `flying_dragon` · Twin Dragons `double_dragon` · Dragon Claw `dragon_claw` · Kunai `kunai` · Triple Shuriken `shuriken` · Lightning Shuriken `shuriken_lightning` · Dart `feibiao` · Dart Volley `feibiao_volley` · Lightning Lunge `lightning_lunge` · Wind Blade Orb `wind_blade_orb` · Taiji Formation `taiji_formation` |
| Heavy Firepower (4) | Bullet Storm Gatling `gatling_storm` · Blaze Grenade `grenade_blaze` · Frost Grenade `grenade_frost` · Thunder Grenade `grenade_thunder` |
| Fireworks (16) | Sphere `firework_sphere` · Willow `firework_willow` · Palm `firework_palm` · Ring `firework_ring` · Saturn `firework_saturn` · Crossette `firework_crossette` · Multi-break `firework_multibreak` · Crackle `firework_crackle` · Strobe `firework_strobe` · Heart `firework_heart` · Star `firework_star` · Smiley `firework_smile` · Text `firework_text` · Ground Fountain `firework_fountain` · Fan Volley `firework_fan` · Waterfall `firework_waterfall` |

`node tools/render.mjs --list` prints them too.

</details>

## Showcase: live tuning

Click any effect to open the tuning dialog: a live preview on the left, the global and per-layer parameters on the
right, redrawn as you change them.

<img src="./docs/readme/tuning-en.webp" width="100%" alt="The showcase tuning dialog: a live Lightning Lunge preview on the left, global parameters and layers on the right">

- **Preview**: pause, replay, 0.25×–1× speed, 1–4× zoom, transparent / dark / ground / sky / light / black backdrops.
- **Demo**: the shuriken, darts, Lightning Lunge and Wind Blade Orb are played by the demo hero on a straw target;
  switch it off to see the effect alone.
- **Export**: download a sprite sheet with the current settings (transparent PNG + Aseprite-style JSON). Sheets contain
  the effect only, never the hero or the target.
- **Share**: "Copy share link" puts your settings in the URL.

## What you get

| Output | Details |
|---|---|
| Sprite sheet PNG | Transparent, every frame on a grid (`--cols` sets the columns) |
| Sprite sheet JSON | Aseprite "hash" format: frame rectangles and durations in ms; `meta.jeff_fx` adds fps, loop, frame size and the pivot |
| Single frames | `tools/render.mjs <id> --frames`, one PNG per frame |
| Live pixels | `job.frame(f).pixels`: an RGBA `Uint8ClampedArray`, ready for `putImageData` |
| Demo animation | `renderDemo(id)`: the demo hero uses the effect on a straw target, for showing it |

Sheets import into Godot, Unity, GameMaker and Phaser: nearest-neighbour filtering, no compression, pivot from
`meta.jeff_fx.pivot`, fps from `meta.jeff_fx.fps`.

## In JavaScript

No dependencies; works in browsers and Node. Copy `src/` into your project or import it from the showcase:

```js
import { list, makeJob } from "https://jeffstudio-dev.github.io/Jeff-FX-forge/src/index.js";

const job = makeJob("grenade_frost", { globals: { seed: 7 } });
for (let f = 0; f < job.frameCount; f++) {
  const { pixels } = job.frame(f); // Uint8ClampedArray, RGBA, job.w × job.h
}
// job.fps, job.loop, job.origin (pivot in pixels), job.durations (per-frame duration multipliers)
```

Overrides: `{ globals: {...}, layers: { 0: { params: {...} } } }`, or take a preset with `get(id)`, change it and pass it
to `makeJob`.

**Demo hero and straw target**: `renderDemo(id, overrides)` has the demo hero (a wuxia youth) use the effect on a straw
target. Available for Triple Shuriken, Lightning Shuriken, Dart, Dart Volley, Lightning Lunge and Wind Blade Orb (check
with `hasDemo(id)`).

```js
import { renderDemo } from "./src/index.js";

const d = renderDemo("feibiao_volley");
// d.w × d.h, d.frames[i] is RGBA, d.ms[i] its milliseconds, d.feet where the hero stands
```

## Command line

```bash
node tools/render.mjs --list                                     # every id
node tools/render.mjs dragon_claw --seed 3 --out out/dragon_claw # sprite sheet PNG + JSON
node tools/render.mjs firework_heart --frames                    # one PNG per frame
node tools/render.mjs kunai --flip --cols 10                     # mirrored, 10 frames per row
```

Also: `--scale k` scales the whole effect (drawn bigger, not upscaled pixels).

## Requirements

| Needs | For |
|---|---|
| A modern browser | The showcase and live rendering on the web |
| Node.js 18 or newer | Command-line export and the self-check (CI uses Node 22) |
| Python 3 + Pillow | Only to build the showcase and the README animations (animated WebP packing) |

<details>
<summary><b>Repository structure</b></summary>

| Path | What it is |
|---|---|
| `src/core/` | Renderer core: random numbers, canvas, particles, post-processing (outline, soft glow, additive light), parameter tables |
| `src/modules/` | Effect modules (what to draw and how it moves) |
| `src/schema/` | Parameter descriptions per module (names, ranges, when they show) |
| `src/presets/` | The 37 effects and the characters' 18 actions, one preset each |
| `src/figures/` | Figures: hand-sized pixel parts, action tables and the code that puts them together |
| `src/robots/` | The robots: 3D pixel renderer, the four robots ([how they're made](docs/robots.md)) |
| `src/stage/` | Demo stage: hero atlas, straw target, how each effect is staged; `training_room.js`, the showcase's 2.5D training room (WebGL 2) |
| `tools/` | Export, self-check, showcase and README animation builders |
| `skills/pixel-character/` | How the characters are made, as a skill for Claude and a guide for everyone else: steps, scripts, and [both characters in numbers](skills/pixel-character/references/spec.md) |
| `site/` | Showcase source |
| `docs/` | README logo and animations, community and sponsorship QR codes |

</details>

<details>
<summary><b>Self-check: the pixels never change by accident</b></summary>

`node tools/check.mjs` renders every effect and demo and compares them with the per-frame digests in
`tools/golden.json`. If a code change alters the pixels, CI fails; when the change is intended, update the digests with
`node tools/check.mjs --update`.

Pushing to `main` runs the check, builds the showcase and publishes it to `gh-pages`; the China mirror syncs every
10 minutes. Rebuild the README animations with `node tools/readme_media.mjs`.

</details>

## Godot version

Jeff FX 1.x, the Godot 4 plugin with 129 effects, lives on the
[`godot` branch](https://github.com/jeffstudio-dev/Jeff-FX-forge/tree/godot); the v1.1 release is unchanged.

## License and credits

- Code, effect presets and docs: [MIT](LICENSE), Copyright (c) 2026 Jeff Studio.
- The demo hero (a wuxia youth) is an original character drawn by code from a 3D skeleton, released under
  **CC0 1.0**: use it freely.
- The four robots (Boxy, Bean, Buzz, Beep) are original designs drawn by code, MIT like the rest of the library.
- Lili's look and key poses were generated with Gemini from our own briefs, then rebuilt pixel by pixel, cut into parts and
  animated in code; MIT, see [NOTICE.md](NOTICE.md).
- Some effects follow techniques from these open-source projects (no files copied, code written independently):
  [pixelfx](https://github.com/patch-gg/pixelfx) (particles, fireworks, hit sparks, lightning, muzzle flashes, tracers,
  grenades, the robots' color + light two-buffer canvas), [Sprite Fusion pixel-art VFX](https://www.spritefusion.com/pixel-art-vfx) (explosion, muzzle flash, impact
  and energy recipes) and [Hollow Crown](https://github.com/rehan-remade/hollow-crown) (the straw target's hit reactions).
  All MIT; see [NOTICE.md](NOTICE.md).

<a id="support"></a>

## ☕ Support the author

If Jeff FX helped you, you're welcome to buy the author a coffee and support new effects and maintenance.

<a href="https://buymeacoffee.com/jeff.studio"><img src="https://cdn.buymeacoffee.com/buttons/v2/default-yellow.png" alt="Buy the author a coffee on Buy Me a Coffee" height="40"></a>

One-time tip on [Buy Me a Coffee](https://buymeacoffee.com/jeff.studio). In mainland China? Use Alipay below:

<img src="docs/support/alipay.png" alt="Alipay sponsorship QR code" width="280">

Scan with Alipay; any amount is appreciated. On a phone, save the image and pick it from your album in Alipay's Scan.

Sponsorship is entirely optional. A star, [an issue report](https://github.com/jeffstudio-dev/Jeff-FX-forge/issues) or
sharing the showcase with game-dev friends helps just as much. Sponsorship does not change this project's license.

## Star history

<a href="https://www.star-history.com/#jeffstudio-dev/Jeff-FX-forge&Date">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="https://api.star-history.com/svg?repos=jeffstudio-dev/Jeff-FX-forge&type=Date&theme=dark">
    <source media="(prefers-color-scheme: light)" srcset="https://api.star-history.com/svg?repos=jeffstudio-dev/Jeff-FX-forge&type=Date">
    <img alt="Star history chart" src="https://api.star-history.com/svg?repos=jeffstudio-dev/Jeff-FX-forge&type=Date">
  </picture>
</a>

<a id="community"></a>

## 💬 Community

| WeChat · Jeff Studio beta group | QQ group 2 · Jeff Studio plugins |
|---|---|
| Scan the QR code below with WeChat. | Group 1 is full. Scan the QR code below, or search for group 2, **679543950**, in QQ. |
| <a href="docs/community/wechat-group-20261229.png"><img src="docs/community/wechat-group-20261229.png" alt="Jeff Studio beta WeChat group QR code" width="280"></a> | <a href="docs/community/qq-group-2.jpg"><img src="docs/community/qq-group-2.jpg" alt="Jeff Studio group 2 QQ QR code, group 679543950" width="280"></a> |

The WeChat QR code is valid before **2027-01-05** (subject to WeChat's notice). If it has expired, join the QQ group
for the latest way in.
