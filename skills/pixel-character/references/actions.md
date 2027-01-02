# Layers, blinking, actions

**English** | [中文](actions_CN.md)

## Layer tables: `poses/<sheet>.txt`

`pose.mjs draft` writes them; compare with `pose.mjs show` and correct.

```
image ../gemini/small_strike.png 16 2 2    picture, block size, columns, rows
kind body                                  arms | body | legs | walk | run
without wood husk gem                      materials that aren't in this picture: those of the weapon
lining robe 1                              walk and run: what the inside of the skirt is filled with where the legs were
layer A sleeve linen gold                  letter, where it goes, the materials it may use
layer * body                               everything not listed below
cell 1 windup 30 61                        number, name, column and row of the origin
12: A33-38 F39-40
fix 30,20 hair 2                           this pixel becomes that material and tone
grip 40,33                                 where the fist holds the weapon, if its middle is wrong
swap skin 2>3 boot 2>3                     replace tones in the whole cell, for a limb drawn too dark
shorten 2                                  this leg is 2 pixels too long: take out the rows that are missed least
```

Layers go to `body`, `sleeve`, `fist`, `near-arm`, `far-arm`, `skirt`, `flap`, `lining`, `leg` or `drop`.

- **The origin matters most.** One pixel off and the figure jitters. `draft` finds it by matching the head and notes how well it fits; check
  everything below 0.6. On the ground go by the planted foot, in the air by the middle of the body.
- **Limit materials.** Hats, belts and boots often share their browns. Give such an area its own layer, `layer H body hat`, and mark it with rows, or it
  changes color with the wrong parameter.
- **Arm sheets** supply the arms, and also the body behind them: where an arm covers the standing figure, the other cells show what is there. That
  takes at least two sheets.

Expect to correct a few spots per sheet. Of the materials, the draft gets over 90% right on small sheets and over 80% on big ones.

## Blinking: `eyes.txt`

```
box -1 -44 6 -40          both eyes with some skin around them, in figure coordinates
half 0,-43 skin 2         what a pixel becomes with the eyes half closed
closed 0,-42 hair 1       and closed
```

Only for the standing face; the eyes of the other drawings are found by themselves. Turned and lying faces don't match and simply don't blink. Half
closed: the lid comes down one row. Closed: one dark line, a little below the middle of the open eye.

## A pose

```js
{ body: 1, hair: 1, near: "back", swing: 2 }                // standing: body 1 down, hair 1 behind, this near arm, its hand 2 forward
{ legs: { near: ["w1", 2, 0, 0], far: ["w5"] }, walk: 0 }   // walking: drawing, foot forward, foot up, whole leg forward; skirt 0
{ legs: { ... }, run: 3, y: -1 }                            // running: upper body 3, the figure 1 up
{ key: "hit", weapon: { a: 118, up: 29 } }                  // a whole-body drawing; weapon 118 degrees forward, 29 from hand to head
{ key: "lie", weapon: { a: 90, up: 19, x: 18, y: -7 } }     // the weapon has been dropped and lies there
{ eye: 1 }  { eye: 2 }  { glow: 3 }  { x: -3 }              // half closed, closed, fully lit, the figure 3 back
```

The full list is at the top of `src/figures/actor.js`. Lengths are those of the small size, doubled for the big one; footwork is measured per size.

## Walk and run

- **8 frames a round, two equal halves;** the far leg is 4 frames late. If the seam jumps, the halves differ.
- **The foot on the ground moves back the same number of pixels every frame.** That number is `step`. A game that moves the character by `step` per
  frame keeps the feet nailed to the ground. `check.mjs --steps` prints where heel and toes are: adjust "foot forward" until neighbours differ by `step`.
  While the foot rolls, heel or toes may be 1 off.
- **Running, both feet leave the ground** for one frame after each push, and the figure goes up by 1.
- **Arms against legs,** forward and back. In the order of Lili's run, `[0, 1, 4, 5, 6, 4, 3, 2]`, drawings 4 to 6 come from the sheet of running arms.
- **The body moves in whole pixels:** `[1, 1, 0, 0]`, down when a foot lands.
- **Loops hold 3 or 4 rounds** and blink in one or two of them. A blink in every round looks like a twitch.

## Timing

- Idle: 16 frames at 9 fps. Still for 4, down for 8, still for 4. Hair follows 2 frames later, its tips 4, the hem 1 and 3. A planted weapon and
  the hand on it don't move.
- Attack: 18 fps. Half the time winds up, the step is a single frame, the strike holds for 5. Few drawings make it fast, the hold gives it weight. `hit`
  is the frame that lands, for effects and damage.
- Hurt: 3 pixels back are enough. Knocked down: `stay: true` holds the last frame.

## Problems

| You see | Because | Do |
|---|---|---|
| the back leg has come off while running | it hangs too far from the middle, the skirt cuts off the thigh | `hipRun` to 0 and 1; raise `hem` |
| arms and legs out of step | the near arm never swings forward | add the sheet of running arms, reorder `run` |
| cloth passes between the legs | the hanging front panel is part of the skirt | set `body.flapX`: beyond that column it becomes the flap, behind the legs |
| the figure jitters | an origin is one pixel off | correct that `cell` line |
| a spot flickers | its tone differs between drawings | `fix` or `swap` it |
| the weapon slips out of the hand | the grip is off | add `grip` |
| the weapon is too far away | an outstretched arm plus a long grip | lower `weapon.up` |
| the hat changes color with the robe | wrong material | give it a layer limited to its material |
| it still holds the weapon on the ground | nothing says it was dropped | add `x` and `y` to `weapon` |
