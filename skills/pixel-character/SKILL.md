---
name: pixel-character
description: Make an animated pixel-art game character (sprite) the way Jeff FX's Lili was made - get true pixel art with a transparent background from Gemini, snap it to one pixel per pixel, cut it into parts that rebuild the picture exactly, animate idle, walk, run, jump, attack, cast, hurt, knocked down and cheer in code, check every frame, and add the character to Jeff FX. Use it whenever someone wants a new character, hero, NPC or monster sprite, a sprite sheet of a figure, more actions, another size or other colors for an existing character, or wants a sprite fixed that slides, flickers, clips, swaps hands or never blinks, even if they don't mention Gemini or this skill. 制作或修改会动的像素人物时使用：做新人物、新角色、小人、主角、NPC、怪物、精灵图，给角色加动作、加尺寸、换装，修穿模、手脚不合拍、走路打滑、不眨眼。Not for effects without a character.
---

# Pixel characters

**English** | [中文](SKILL_CN.md)

A character is one approved picture, a table that says which pixel belongs to which part, a few pose sheets, and a table of actions.
Gemini draws; the scripts here cut, rebuild, assemble and check. Made this way: **Lili (pixel)**, 57 pixels tall, and **Lili (hd-2d)**,
112 pixels tall, nine actions each. Their numbers are in [references/spec.md](references/spec.md), a good yardstick for the next character.

## The idea

- **The look comes from a picture, not from code.** Shapes built in code or placed pixel by pixel without a drawing end up stiff.
  Get a good drawing in the right format, then rebuild it without losing a pixel.
- **Gemini draws key poses, never whole animations.** It changes the character a little in every picture, so its animations shimmer and
  swap hands. Here one set of parts moves, in whole pixels, and only the poses come from drawings.
- **Look first, motion second.** Animation is most of the work. Don't start it before the standing figure is approved.

## Two approvals

1. **The standing figure**, rebuilt and breathing: show it enlarged, facing both ways. No other action before it is approved.
2. **The actions**, checked frame by frame: show the preview page. Only then does the character go into a project.

One character at a time, even when several are wanted.

## Tools

| Tool | For | Notes |
|---|---|---|
| Gemini (web app) | the picture and the pose sheets | The person signs in. Settings, format and pitfalls: [references/gemini.md](references/gemini.md); wording: [references/prompts.md](references/prompts.md) |
| Node.js 18+ | all scripts | No packages to install |
| ffmpeg | JPEG → PNG, GIF previews | Optional |
| A browser | the preview page | |

Any other source works too, a pixel artist included, if the picture is a PNG with a transparent background made of equal square blocks.

The scripts use the engine in `src/figures/`, so keep this folder inside a clone of Jeff FX. To use it as a Claude skill everywhere, link it:
`ln -s "$PWD/skills/pixel-character" ~/.claude/skills/pixel-character`

## Steps

`S` stands for this skill's `scripts` folder, `knight` for the character's folder. Every script explains itself when run without arguments.

### 0. Decide

- **Who, and with what:** job, mood, two or three main colors, and one thing that makes the character recognizable at a glance (Lili's staff
  ends in a split chestnut).
- **Size:** `small`, about 57 pixels tall with a hat, unless close-ups are needed: the library's effects fit that height. `big`, about 112, is
  a second drawing, never an enlargement.
- **Weapon hand:** the far one by default, where it doesn't cover the body.
- **Actions:** idle, walk, run, jump, attack, hurt, knocked down, cheer, and cast for those who cast. No effects are drawn into them.
- **Direction:** drawn facing right. Left is the mirror image, so the weapon changes hands; say so when showing it.

```bash
node S/new.mjs knight Knight --sizes small --weapon far    # near, none; --no-skirt without a skirt or long coat
```

### 1. Get the picture

Follow [references/gemini.md](references/gemini.md): first a picture to judge the design, then the same again as true pixel art on a fixed grid.
Hold it against the art direction below before anyone sees it, and change one thing per request. Keep the originals in `knight/gemini/`.

### 2. Snap it to single pixels

```bash
node S/snap.mjs knight/gemini/final.png knight/small/pixels.png --raw    # --key ff00ff if the background is a solid color
node S/look.mjs ruler out.png knight/small/pixels.png                    # enlarged, with rows and columns
```

`fit` should be 0.9 or more; much less means it isn't pixel art, so have it drawn again. Check `height` against the size you want.

### 3. Cut it into parts

Write `knight/small/parts.txt`: boxes for the large areas, rows for the edges. Format, letters and order: [references/parts.md](references/parts.md).

```bash
node S/trace.mjs text knight/small/pixels.png             # the colors, for a first version of the ramps
node S/trace.mjs ramps knight:small steel=6 red=5         # exact ramps with that many tones, to paste back
node S/trace.mjs knight:small                             # writes art.mjs; must equal the picture pixel for pixel
```

Fill in `role.mjs` (waist, hem, what trails behind, where the weapon is held) and look at it:

```bash
node S/check.mjs knight                                   # actions without drawings are left out and listed
node S/look.mjs shadow out.png knight:small 6 idle:0      # the silhouette
node S/preview.mjs knight idle && node S/preview.mjs knight page
```

**First approval:** show `idle_small.png` and `preview.html`, and wait.

### 4. Get the pose sheets

Nine sheets per size cover all nine actions: two of arms, strike, jump, fall, walk, run, running arms, and one of single legs. What goes on each
is in [references/gemini.md](references/gemini.md). Look at every sheet before using it: is the figure still as tall, is every hand on its
side, do the legs really alternate?

### 5. Cut the sheets into layers

```bash
node S/pose.mjs draft knight:small body gemini/small_strike.png 16 2 2 windup,lift,stride,hit
node S/pose.mjs show  knight:small small_strike out.png
node S/pose.mjs build knight:small
```

`draft` aligns each cell with the standing figure and guesses what is sleeve, fist, skirt and leg. `show` colors the layers; correct the table
where the guess is wrong, then `build`. Blinking is written once in `eyes.txt`. Formats: [references/actions.md](references/actions.md).

### 6. Write the actions

`actions.mjs` starts with the timing of eight actions. Adjust weapon angles, the grip and how deep the body sinks; measure the footwork of walk and
run frame by frame. For casting and finished footwork see `src/figures/lili_actions.js`.

### 7. Check, then look

```bash
node S/check.mjs knight --steps                           # fix every ✗, look at every ?
node S/look.mjs frames out.png knight:small 4 walk run
node S/preview.mjs knight page && node S/preview.mjs knight gif
```

The script finds wrong layer order, empty fists, clipped or sunken frames, jumping loops, sliding feet and flicker. These need eyes, enlarged
and frame by frame:

- **Legs hang on the body.** If the skirt hides the thigh and only a boot shows, the leg seems to fly off.
- **Arms swing both ways,** forward and back, against the leg on their side.
- **Nothing passes between the legs.** A front panel that hangs down needs its own layer behind them.
- **The weapon stays close.** With an outstretched arm keep the grip of the idle pose; only a downward blow is held further back.
- **The eyes blink** while idle, and once in most actions.

**Second approval:** show `preview.html`. Name the actions, and mention the mirror image and that no effects are included.

### 8. Put it to use

Into Jeff FX: [references/library.md](references/library.md). Ask before committing, pushing or publishing. For another project, export frames from
the library's showcase or with `frame()` in `scripts/lib.mjs`.

## Art direction

- **About three heads tall**, with clean proportions: large head, slim body, long limbs.
- **Upright.** Head over the spine, neck visible, no bent back.
- **Edges instead of blobs.** Hair, hats, armor and hems end in points and folds.
- **A silhouette you recognize.** Filled with black, the figure still shows who it is.
- **Calm colors:** 3 to 5 tones per material, dark outlines in the color of the material, light from the upper right.
- **Adults look like adults,** with natural proportions that remain readable under complete, well-fitting clothes. An arm held forward shouldn't
  cover the line of chest and waist.
- **Simple faces.** At this size two eyes are enough; where there are eyes, they blink.
- **No shimmer.** Whole pixels only: nothing rotates or scales, and no dithering on anything that moves.

From a reference take only what was asked for, such as the proportions. Don't copy the design, colors or poses of someone else's character, and
don't upload other people's work to an image generator.

## A character's folder

```
knight/
  role.mjs        setup: canvas, origin, what trails behind, waist and hem, weapon
  actions.mjs     one pose per frame
  gemini/         the original pictures
  small/
    pixels.png    the approved picture, one pixel per pixel
    parts.txt     which pixel is which part            → art.mjs    (trace.mjs)
    poses/*.txt   which pixel is which layer, per sheet → moves.mjs  (pose.mjs build)
    eyes.txt      blinking
```

`art.mjs` and `moves.mjs` are generated: change the tables, not them. This folder is working material. Keep it out of the library, which only takes
the finished data.

## What has been tried

Every step, in both sizes, with Lili. Up to the standing figure with an armored knight (helmet, cape, hammer, no skirt). A weapon in the near hand
and no weapon at all with altered versions of Lili. Not tried: anything that isn't a figure with two arms and two legs; the engine would
have to learn that first.
