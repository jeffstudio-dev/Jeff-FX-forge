# The two characters in numbers

**English** | [中文](spec_CN.md)

Lili is a mage with a folded, pointed hat, long blonde hair, a green robe trimmed with gold, wide ivory sleeves, and a wooden staff that ends in
a split chestnut with a glowing kernel. She comes in two separately drawn sizes. Code: `src/figures/lili*.js`; presets: `src/presets/figures.js`.

| | Lili (pixel) | Lili (hd-2d) |
|---|---|---|
| Preset ids | `lili_*` | `lili_big_*` |
| `size` in code | `small` | `big` |
| Height with hat | 57 px | 112 px |
| Canvas, same for every action | 144 × 96 | 284 × 184 |
| Origin, on the ground between the feet | 72, 86 | 142, 166 |
| Step per frame, walk / run | 4 / 7 px | 9 / 14 px |
| Materials / tones | 12 / 49 | 12 / 71 |
| Staff, length / hand to head when idle | 38 / 13 px | 76 / 26 px |
| Zoom in the showcase dialog | 2× | whatever fits |
| Best for | the library's effects as they are | close-ups, large sprites |

## Actions

Both sizes share the timing.

| Action | id | Frames | One round | fps | |
|---|---|---|---|---|---|
| Idle | `idle` | 48 | 16 | 9 | two blinks in three breaths |
| Walk | `walk` | 24 | 8 | 10 | |
| Run | `run` | 32 | 8 | 13 | both feet off the ground twice a round |
| Jump | `jump` | 20 | | 16 | |
| Staff Strike | `attack` | 19 | | 18 | lands on frame 9 |
| Cast | `cast` | 31 | | 15 | the spell leaves on frame 18 |
| Hurt | `hurt` | 10 | | 14 | |
| Knocked Down | `down` | 30 | | 14 | holds the last frame |
| Cheer | `cheer` | 24 | 12 | 12 | |

Loops hold several rounds so she doesn't blink in every one. Frame numbers count from 1.

## Colors

Dark to light; the first tone is also the outline of that material.

| Material | Lili (pixel) | Lili (hd-2d) |
|---|---|---|
| hat (`hat`) | `412120` `4c2b28` `603326` `88462e` `ad5f39` | `381b1e` `4b2a2d` `60322a` `864932` `ad6843` |
| hair (`hair`) | `ab7750` `c1905e` `f2d193` `ffe8c2` | `926040` `b58458` `bf8f60` `d1a670` `dcb47c` `f1d39a` `ffebc4` |
| skin (`skin`) | `904340` `de8b6f` `ffd4ab` | `7b3530` `cd785e` `e09271` `ffd6af` |
| eyes (`eye`) | `412120` `254e36` `5c9b4b` `c3b29d` `f7ecd7` | `391a1d` `2b2f23` `25472e` `3a703c` `7b8a79` `69a953` `a59e9f` `bacdac` `fefdfe` |
| robe (`robe`) | `172b29` `234035` `315c41` | `182a29` `264336` `2d503d` `355f44` |
| gold trim (`gold`) | `815739` `a76b27` `e1a841` | `50311e` `69442d` `b37630` `e0a946` `fbd169` `ffcfa2` |
| leather (`leather`) | `412120` `603326` `723f26` | `331b1c` `472720` `5d3225` `7e482d` `905332` |
| linen sleeves (`linen`) | `64565d` `928479` `c3b29d` `f7ecd7` | `514145` `978274` `c1af99` `f6edd8` |
| staff (`wood`) | `412120` `4c2b28` `603326` `723f26` `88462e` `9a592e` | `45221a` `683b26` `77452a` `9a5f33` `aa6c39` |
| chestnut shell (`husk`) | `603326` `723f26` `9a592e` `cca45d` `f1c570` | `4a2618` `5a301a` `6f3d21` `804725` `9f5d30` `8e6e41` `ab7641` `c38e4c` `cfa35e` `ecc677` |
| kernel, glows (`gem`) | `833216` `d78629` `fed984` | `5d2515` `7e3217` `973e16` `c26d25` `ce7e2d` `dc9246` `ecb159` |
| boots (`boot`) | `301d1d` `412120` `4c2b28` `603326` `723f26` | `2b191b` `432b24` `672e2b` `593b2a` `724b34` |

## Order of the layers

From back to front, the same in every frame: skirt lining · far arm · staff · far fist, fingers over the staff · hanging front panel of the skirt (walk and
run) · far leg · near leg · skirt · hair · body · face · hat · near arm. The staff always stays in the far hand, the near hand is always empty, and
the far leg is one tone darker. Facing left is the mirror image.
