# How the robots are made: workflow and lessons

**English** | [中文](robots_CN.md)

<img src="./readme/fx/robots.webp" width="100%" alt="The four robots: Boxy, Bean, Buzz and Beep">

Jeff FX 2.2 adds a Robots category with four original little robots: **Boxy** (a wind-up box, walking), **Bean** (a
copper-domed wind-up robot, walking), **Buzz** (a rotor egg, hovering) and **Beep** (a screen-faced jet ball, hovering).
They are drawn differently from every other effect: not as layers of palette intensities, but as a small 3D model rendered
into full-color hard pixels. This page records the workflow, the mistakes worth not repeating, and the steps to add another.

## 1. Workflow

1. **One sentence for the look and one for the motion.** "Ivory box body, teal belt, one round lens eye on the front, a
   brass wind-up key on its back, a sparking fuse on top; a 6-frame walk." Keep the two apart: the motion is a data table
   (each frame's duration, body position, key angle, spark size…), the look is the code that builds the model.
2. **Build the model from primitives** (`src/robots/sdf.js`): rounded boxes, cylinders, spheres, ellipsoids, tori,
   capsules, plus custom distance functions (the key's two blades). Primitives can be cut (Bean's dome is an ellipsoid with
   its lower half removed). Surface details (vents, seams, rivets, scanlines) are ramp shifts from a `det` callback, not
   extra primitives.
3. **Fix the camera and the light.** An orthographic camera, only yaw and pitch; light from one fixed side (upper right for
   Boxy and Bean, upper left for Buzz and Beep). Turning a robot turns the model, never the camera, so the light stays put.
4. **One color ramp per material.** 5 to 9 steps from darkest (the outline color) to brightest; shading comes from the
   normal and the light, quantized onto the ramp with 4×4 ordered dither between steps. Metals get highlights, plastics a
   little grain; emissive parts (lens, screen, lamps) ignore the light, set their own level and add a little light.
5. **Pixel-art finishing.** Outer outline in the darkest step (a light one on the side facing the light); a dark seam where
   one part passes behind another; a dividing line on the lower / right side where two parts touch; a lone pixel whose four
   neighbours agree takes their step. These steps decide whether it reads as hand-made pixel art.
6. **Additive effects are drawn on top.** The fuse spark, the jets and the rotor blur are not part of the model: they are
   drawn as pixels per frame and add to the light buffer, which goes over the colors last.
7. **Render, look, fix.** Every change gets a frame-by-frame sheet, zoomed in. Turning and recoloring changes are checked
   all the way round, every frame.
8. **Expose only what matters.** Each robot has dozens of design values; the tuning panel shows the turn, a whole-robot
   recolor (hue / saturation / lightness) and one or two favourites (stride and arm swing for Boxy and Bean, skids for
   Buzz, face and jet length for Beep). Everything else stays at its chosen default.
9. **Put it in Jeff FX and lock the pixels.** The robot module hands its colors straight to the compositor (see below),
   then `node tools/check.mjs --update` records the per-frame digests in `tools/golden.json`; from then on CI flags any
   change to the pixels.

## 2. Lessons

- **Flat color blocks don't read as pixel art.** The first drafts looked like vector art. 3D primitives, light quantized
  onto ramps, dither between steps and an outline gave them the volume of hand-drawn pixels.
- **Thin parts go black.** Buzz's skids are thin and sit under the body: cast shadow plus outline turned them into a black
  line. Thicker tubes, a material that takes no cast shadow (`noShadow`), thinner struts and wider runners fixed it.
- **Turn it all the way round before trusting a part's place.** The wind-up key first sat on the side; it looked fine from
  the front and wrong once turned. Its axle now points out of the back (-X), so the key stays on the tail at any turn.
- **Additive light shines through bodies.** When Beep turns, one nozzle goes behind the body: the body covers the jet's
  pixels, but its light is additive and still showed. The jet behind is drawn first, with its light masked wherever the
  body has pixels; the front jet is drawn last.
- **Parts can eat each other's edges.** Beep's screen frame sat on the waistline and base, and the outline left half a
  bottom edge. The frame moved up and shrank, and all 21 faces were checked to still fit the screen.
- **True perspective isn't always right.** With the camera 8° above, the near and far nozzle would land a pixel apart,
  which reads as misaligned; they are lined up on screen vertically and keep true perspective horizontally.
- **Even and odd widths.** The nozzle barrel is an even width (its center between two columns), the jet an odd width
  (centered on a column), so the jet sits half a pixel inward to stay symmetric.
- **A walk wants an even, alternating step.** Both feet keep the same beat half a cycle apart; the planted foot slides back
  at an even speed (a triangle wave, so it never skids) while the other lifts and swings forward; the body is lowest with
  both feet down; the arms swing against the legs. Uneven beats look jerky.
- **Loop lengths must divide.** Six of Beep's face loops last 720 ms and the idle one 1440 ms, the jets cycle every 720 ms,
  so the hover lasts 1440 ms and the short loops play twice. Buzz's bob lasts 1.8 s while the rotor turns every 280 ms, so
  the rotor drops half a frame at the seam, which is fine.
- **Leave a hair at frame boundaries.** `0.5 × 0.6` is `0.29999…` in floating point, so times 1000 it rounds back a frame;
  the module adds 0.001 ms.
- **Check every change against evidence.** Renders and pixel-by-pixel checks, not impressions. When the robots moved into
  Jeff FX, all four were checked frame by frame against the development version under several settings (default, turned
  ±40°, recolored, longer stride, other faces): Boxy, Bean and Buzz match exactly; Beep differs by at most 1 in a few
  translucent glow pixels (a different rounding).

## 3. Inside Jeff FX

A Jeff FX layer used to be a single-palette intensity map: brightness and visibility per pixel, colored by the layer's
palette when composited. Full-color robots with many materials don't fit, so the core gained one small, backward-compatible
path:

- `Buffer` has an optional `rgb` (r, g, b 0..1 per pixel); `a` is still the alpha.
- When a layer carries `rgb`, `Post.shade` goes to `shadeRGB`, which copies the colors as they are: no palette, dither or
  dissolve; translucent pixels blend over what's below as usual.
- No other module sets `rgb`, so the digests of the 33 existing effects and every demo are unchanged (checked with
  `node tools/check.mjs`).
- Global settings have a new visibility condition, `@paletted`: when every visible layer brings its own colors, the
  settings that don't affect robots (color theme, main palette, soft glow, outline, cleanup, overall scale, seed) are hidden
  in the showcase. `ctx.light` passes the global light strength to the robots, so jets and lenses follow it.

| Path | What it is |
|---|---|
| `src/robots/paint.js` | Two-buffer canvas (color + additive light), ordered dither, glows, composited to direct color for `Buffer` |
| `src/robots/sdf.js` | Primitive scenes, orthographic ray marching, ramp quantization, outline and seams |
| `src/robots/tint.js` | Settings, whole-ramp recoloring (hue / saturation / lightness), frame lookup by time |
| `src/robots/tinbot.js` | The skeleton and walk shared by Boxy and Bean |
| `src/robots/buzz.js`, `beep.js` | Buzz and Beep |
| `src/modules/robot.js`, `src/schema/robot.js` | The Jeff FX module and its parameter table |
| `src/presets/robots.js` | The four presets (canvas, frames, fps, origin) |

## 4. Adding a robot

1. Add a file in `src/robots/` exporting `{ defaults, frames, draw(canvas, frame, settings, ms) }`: `defaults` holds every
   design value, `frames` is the looping action (`[{ d: ms, ...pose }]`), plus `seconds` if the loop length differs.
2. Register it in `ROBOTS` (`src/robots/index.js`), add it to the robot choice in `src/schema/robot.js` (parameters of its
   own get `show_if: ["robot", "<id>"]`) and map those parameters to design values in `src/modules/robot.js`.
3. Add a preset in `src/presets/robots.js`: the canvas must hold the robot turned ±45° with the largest settings, and
   frames ÷ fps = one loop.
4. `node tools/render.mjs robot_<id>` and look; when it's right, `node tools/check.mjs --update` and make sure
   `tools/golden.json` only gained the new line.
