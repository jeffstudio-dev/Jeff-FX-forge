# The part table

**English** | [中文](parts_CN.md)

Breathing and walking move every part of a body at its own time, so the picture is cut into parts. Put back together they must equal the approved
picture **pixel for pixel**: that picture is what was approved.

## Format of `parts.txt`

```
origin 30 61                     column between the feet, row just below the soles
ramp hair ab7750 c1905e f2d193   a material, its colors from dark to light
part H hat 10 hat gold           letter, name, order (larger = in front), the materials it may use
box H 17,4 43,23 hat             top left, bottom right; only pixels colored like `hat`; without a material: all of them
14: H24-34 F35-36                row 14: which columns belong to which part
fix 26,49 robe 2 K               a pixel that differs on purpose: material, tone (1 = darkest, 0 = remove), part (optional)
```

Later boxes win over earlier ones, rows win over boxes. Start with boxes and run `trace.mjs`: it lists the pixels without a part and the colors that are
far off. Correct those with rows, reading the numbers off the ruler. An armored knight took 15 boxes and one row.

`fix` is for flaws in the drawing, such as a gap in an outline. Every fix is a deviation from the approved picture, so use few and mention them.

## Letters

The engine and the checks know these. Leave out what the character doesn't have; if a letter means something else, say so under `tags` in `role.mjs`.

| Letter | Part | Letter | Part |
|---|---|---|---|
| H | hat, helmet | I | inside of the skirt, the darkest layer |
| F | fringe | K | skirt |
| f | face | T, U | back and front panel |
| B | hair at the back, trails behind | P, Q | near leg, far leg |
| C | upper body | S | shaft of the weapon |
| L | near arm, sleeve and hand | N, G | head of the weapon |
| R | far arm | h | the hand on the weapon |

Plumes, capes, tails and quivers get any free letter. Add it to `sink` in `role.mjs` if it goes down with the body, to `sway` if it trails behind.

## Order

Whoever covers the other in the picture gets the larger number. A usual set: lining 0, far leg 1, near leg 2, skirt 3, panels 4, hair at the back 5,
body 6, far arm 7, face 8, fringe 9, hat 10, near arm 11, weapon 12, hand on the weapon 13; a cape behind everything 0.

These numbers only describe the standing figure. In motion the engine uses one fixed order for arms, weapon, legs and skirt, listed at the top of
`src/figures/actor.js`. Each part continues 3 pixels under the parts in front of it, so no gaps open when it moves.

## Materials

- 3 to 5 tones, up to 7 for metal. Whatever should be recolored on its own is a material of its own, even if the colors are close: robe, hat, hair, gem.
- Copy rough colors from `trace.mjs text`, run `trace.mjs ramps`, paste the exact ones back.
- The reported average `offset` is invisible up to about 0.02. If many pixels are reported as changed, give that material one more tone.
- The first tone of a material is its outline. Don't make the outline a material.

## `role.mjs`

`new.mjs` writes it with a comment on every line. Read the numbers off `look.mjs ruler out.png knight:small`, where 0,0 is the ground between the feet
and up is negative.

- `sway`: rows from `from` down trail one beat behind, rows from `to` down two. `add: true` adds both up, for long hair in the big size.
- `weapon.color` names letters from the `key` in `art.mjs`. The shaft is redrawn with them at every angle.
- A weapon that rests head down, like a hammer, is used as drawn while idle; in actions its angle is around 180.

## The second size

It is a separate drawing, but the division can be borrowed:

```bash
node S/trace.mjs scale knight/small/parts.txt knight/big/pixels.png knight/big/parts.txt 2 dx dy
```

`dx dy` moves the doubled small figure onto the big one. The result is a draft: correct the edges and compute the ramps again.

## Messages

| Message | Cause |
|---|---|
| pixels belong to no part | no box covers them, or its material rules them out. A last box for the body without a material catches the rest |
| put back together, n pixels differ | two parts are in the wrong order; look at the listed pixels |
| part has no pixels | delete its line, or fill it |
