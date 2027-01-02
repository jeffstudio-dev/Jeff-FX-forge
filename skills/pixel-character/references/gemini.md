# Pictures from Gemini

**English** | [中文](gemini_CN.md) · the wording of every request: [prompts.md](prompts.md)

## In the browser

1. Open `https://gemini.google.com/app`. The person signs in; never enter their password for them.
2. Choose **image** creation, aspect ratio **1:1**, and the highest resolution (2K).
3. Enter the request. Make sure the text really is in the box before sending it. A picture takes about half a minute to two minutes.
4. Open the picture and download the original from its menu, not a screenshot or the preview. With a transparent background it is a PNG, otherwise
   a JPEG: `ffmpeg -i in.jpeg out.png`.
5. Save it in the character's `gemini/` folder under a name that says what it is: `small_strike.png`, `big_arms1.png`.
6. Stay in **one conversation** for the whole character, or it forgets the design.

An agent that controls the browser follows the same steps and asks before it downloads. Requests contain only the description of the character:
no names, addresses or other personal details, and no uploads of other people's work.

## Format

| | small | big |
|---|---|---|
| Output | 2048 × 2048 PNG, background alpha 0 | the same |
| Standing figure | 64 × 64 grid, blocks of 32 × 32, figure about 60 tall | 128 × 128 grid, blocks of 16 × 16, figure about 110 tall |
| Pose sheet, 2 × 2 figures | 128 × 128 grid, blocks of 16 × 16, 64 × 64 per figure | 256 × 256 grid, blocks of 8 × 8, 128 × 128 per figure |
| Leg sheet, 4 × 4 legs | 32 × 32 per leg | 64 × 64 per leg |
| Block size for `pose.mjs draft` | 16 | 8 |

Figures on pose sheets have exactly the height of the approved figure. Lili came out 57 pixels tall in the small size, so all her sheets ask for 57.

## Rules that save a round

- **Give the block size.** "Every block is exactly 16 × 16 image pixels." Asking only for "a 128 × 128 pixel grid" returns a smooth illustration.
- **Say what must not be there:** anti-aliasing, gradients, blur, half-transparent pixels, glow, text, dividing lines.
- **Never say left or right hand.** It mixes them up, and they change between cells. Say where an arm is in the picture: "the arm on the right of the
  picture comes out from behind the right edge of the chest, one layer behind the body, one tone darker".
- **Don't let it draw the weapon on pose sheets.** It changes hands and length. The hand makes a fist around nothing; the code adds the weapon.
- **Four figures per sheet,** two by two. With eight they shrink and no longer match.
- **Arms only as part of a whole figure.** Separate arms tend to be refused. A single leg in a boot works.
- **Ask for the small size as a new drawing:** "like a pixel artist placing every pixel again on a 64 × 64 canvas". And don't mention the small size when
  asking for the big one, or its pixels turn coarse.
- **One change per request,** and say that everything else stays as it is. When a picture is right, say so before asking for the next.
- **Stay original.** Designs close to a famous character are refused, rightly. Change the hair, the outfit or the gear.
- **Describe adults plainly:** age, build, posture, and clothes that are complete and fit well. Suggestive wording leads to refusals and adds nothing.

## Pose sheets

The names are the last argument of `pose.mjs draft`; the actions refer to them.

| Sheet | Kind | Grid | Cells | Used for |
|---|---|---|---|---|
| arms 1 | `arms` | 2 2 | `down/bent,back/out,wide/high45,palm/high` | walking, casting, cheering |
| arms 2 | `arms` | 2 2 | `up/low45,chest/push,hip/out20,back2/down` | cheering, recovering |
| strike | `body` | 2 2 | `windup,lift,stride,hit` | attack, hurt |
| jump | `body` | 2 2 | `squat,rise,top,fall` | jump |
| fall | `body` | 2 2 | `reel,tip,land,lie` | hurt, knocked down |
| walk | `walk` | 2 2 | `0,1,2,3` | skirt and hem while walking |
| run | `run` | 2 2 | `0,1,2,3` | upper body and skirt while running |
| running arms | `run` | 2 2 | `4,5,6,7` | the frames with the arm in front |
| legs | `legs` | 4 4 | `w1,w2,w3,w4,w5,w6,w7,w8,r1,r2,r3,r4,r5,r6,r7,r8` | both legs, walking and running |

A cell of an arm sheet is named near arm / far arm. Facing right, the near arm is the one on the left of the picture. With the weapon in the near
hand, ask for the two arms the other way round. Without a skirt or long coat the walk sheet isn't needed.

The legs are a sheet of their own because Gemini doesn't alternate them reliably. The running arms are one too, because on the run sheet the arm only
swings back. A failed cell or two don't need a new sheet: use the closest neighbour in the action table.

## When it goes wrong

| What you get | What to ask for |
|---|---|
| a smooth illustration | the same picture again as true pixel art, with the block size spelled out |
| pixels twice as coarse on a big sheet | the block size again, "the same fineness as the last two pictures", and the details it lost |
| the weapon hand on the wrong side | both arms described again by their place in the picture, for the wrong cells only |
| smaller figures | fewer per sheet, and the height in pixels |
| a refusal | plainer words ("slips and falls backwards" instead of "is knocked down"). After a second refusal stop and tell the person |
