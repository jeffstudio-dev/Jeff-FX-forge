// Demo stage: the hero (wuxia youth) uses an effect on a straw target, drawn as plain frames.
// Where the effect sits, what the hero does and when the target is hit, per effect.
//
// Coordinates: pixels (same pixel size as the effects), origin at the hero's feet, x towards the target, y up.
// The hero atlas has cells of 70 × 58 with the feet at (22.5, 57); the target is ./straw_target.js.
//
// Modes:
// - cast: the hero strikes; the strike frame (charge_attack frame 1) meets effect frame `from`, and before it
//   the effect charges while the hero holds a stance;
// - dash: the hero runs along with the effect, strikes and hops back, leaving afterimages;
// - throw: frame 0 of the effect is the release; the target stands where the thrown weapon sticks.

import { Img, setPixel, blendRect, usedRect } from "./image.js?v=b4d6b2eef7";
import { drawTarget, CW as TCW, CH as TCH } from "./straw_target.js?v=b4d6b2eef7";
import * as ATLAS from "./hero_atlas.js?v=b4d6b2eef7";
import { roundi, clamp } from "../core/math.js?v=b4d6b2eef7";

const f = Math.fround;

// hero atlas: cell size, feet, and per animation [row (pixels), frames, fps]
const CELL = [70, 58];
const PIVOT = [22.5, 57];
const ANIMS = {
  idle: [0, 6, 7.0], run: [58, 8, 14.0], charge: [116, 3, 10.0], charge_hold: [174, 5, 10.0],
  charge_attack: [232, 8, 12.0], attack: [290, 8, 12.0],
};
// points on the hero (from the feet, x forward, y up): the palm at the strike, the wind ball while charging, the chest
const PALM = [34, 32];
const ORB = [12, 23];
const CHEST = 26.0;
// stance 3 frames at 10 fps; strike 8 frames at 12 fps, the strike frame is frame 1
const CHARGE_LEN = 0.3;
const STRIKE_FPS = 12.0;
const STRIKE_LEN = 8.0 / STRIKE_FPS;
const RELEASE = 1.0 / STRIKE_FPS;
// the part of the target that counts as a hit (from its feet, y down)
const BODY = [-9, -52, 18, 46];
// kunai and darts stick 6 pixels in front of the target's center line; shuriken tips fly to the line
const THROW_SURFACE = 6.0;
// dash: hop back between these times (seconds), this high (pixels)
const HOP = [1.95, 2.25];
const HOP_HEIGHT = 14.0;
const TARGET = 120.0;
// after a one-shot effect ends, keep playing this long so the target settles and the hero returns to idle
const TAIL = 0.8;
const TAIL_FPS = 30.0;
// dash afterimages
const GHOST_LAG = 0.035;
const GHOST_ALPHA = [0.34, 0.2, 0.1];
const GHOST_TINT = [f(0.77), f(0.91), f(1.0)];
// margin around the picture, ground line color
const MARGIN = 4;
const GROUND = [f(0.36), f(0.33), f(0.42), f(0.7)];

// how each effect is staged. target: target distance from the hero's feet; push: how far a hit rocks it;
// element: the target's tint; at: where the effect origin sits on the hero (palm / chest / feet);
// charge_at: where it sits before `from` (the wind ball gathers in front of the palm)
export const SHOWS = {
  lightning_lunge: { mode: "dash", at: "feet", from: 30, push: 3.4, element: "lightning" },
  wind_blade_orb: { mode: "cast", at: "palm", charge_at: "orb", from: 69, target: 200, push: 3.2 },
  bipolar_void: { mode: "cast", at: "feet", from: 71, target: 188, push: 4.0, element: "shadow" },
  shuriken: { mode: "throw", at: "palm", push: 1.6 },
  shuriken_lightning: { mode: "throw", at: "palm", push: 2.8, element: "lightning" },
  feibiao: { mode: "throw", at: "palm", push: 2.0 },
  feibiao_volley: { mode: "throw", at: "palm", push: 1.6 },
};

export const hasDemo = (id) => Object.prototype.hasOwnProperty.call(SHOWS, id);

const layerParams = (norm, module, part) => {
  for (const l of norm.layers) if (l.module === module && (!part || l.params.part === part)) return l.params;
  return null;
};

// the staging for one effect: the table above + distances read from the preset (thrown weapons' flight, the dash)
function showFor(id, norm) {
  const s = { mode: "throw", at: "feet", from: 0, target: TARGET, push: 2.0, below: false, element: "", ...SHOWS[id] };
  s.below = s.below || !!norm.globals.below_actors;
  const body = layerParams(norm, "anqi", "body");
  if (s.mode === "throw" && body) s.target = PALM[0] + body.travel + (body.shape === "shuriken" ? 0.0 : THROW_SURFACE);
  const bolt = layerParams(norm, "lightning_thrust", "");
  if (s.mode === "dash" && bolt) {
    s.target = bolt.target;
    s.dash_dist = bolt.dash;
    s.charge_end = bolt.charge_end;
    s.dash_end = bolt.dash_end;
    s.from = roundi(s.charge_end * norm.globals.fps);
  }
  return s;
}

// where the effect origin sits at effect frame i (from the hero's feet, x towards the target, y up)
function originAt(show, i) {
  const at = i < show.from ? show.charge_at || show.at : show.at;
  if (at === "palm") return PALM;
  if (at === "orb") return ORB;
  if (at === "chest") return [0, CHEST];
  return [0, 0];
}

// the hero at effect time t (seconds from effect frame 0): { anim, frame, x, y, ghost }; strikeT is the time of frame `from`
function heroPose(show, t, strikeT) {
  if (show.mode === "dash") return dashPose(show, t, t);
  const s0 = strikeT - RELEASE;
  if (t < s0) return charging(t);
  if (t < s0 + STRIKE_LEN) return { anim: "charge_attack", frame: Math.min(7, Math.trunc((t - s0) * STRIKE_FPS)), x: 0, y: 0, ghost: false };
  return { anim: "idle", frame: Math.trunc(Math.max(t, 0.0) * 7.0) % 6, x: 0, y: 0, ghost: false };
}

function charging(t) {
  if (t < CHARGE_LEN) return { anim: "charge", frame: Math.min(2, Math.trunc(Math.max(t, 0.0) * 10.0)), x: 0, y: 0, ghost: false };
  return { anim: "charge_hold", frame: Math.trunc((t - CHARGE_LEN) * 10.0) % 5, x: 0, y: 0, ghost: false };
}

// dash: charge → run over (afterimages) → strike → stand → hop back (afterimages). clock only animates idle
function dashPose(show, eff, clock) {
  const ce = show.charge_end ?? 1.0, de = show.dash_end ?? 1.2167, dash = show.dash_dist ?? 131.0;
  if (eff < ce) return charging(eff);
  if (eff < de) {
    const q = clamp((eff - ce) / (de - ce), 0.0, 1.0);
    return { anim: "run", frame: Math.trunc((eff - ce) * 14.0) % 8, x: dash * q, y: 0, ghost: true };
  }
  if (eff < de + STRIKE_LEN) return { anim: "charge_attack", frame: Math.min(7, Math.trunc((eff - de) * STRIKE_FPS)), x: dash, y: 0, ghost: false };
  if (eff < HOP[0]) return { anim: "idle", frame: Math.trunc(clock * 7.0) % 6, x: dash, y: 0, ghost: false };
  if (eff < HOP[1]) {
    const u = (eff - HOP[0]) / (HOP[1] - HOP[0]);
    return { anim: "idle", frame: 0, x: dash * (1.0 - u), y: HOP_HEIGHT * 4.0 * u * (1.0 - u), ghost: true };
  }
  return { anim: "idle", frame: Math.trunc(clock * 7.0) % 6, x: 0, y: 0, ghost: false };
}

// the frames where the effect is designed to hit: each thrown weapon sticks (release + i × stagger + flight), else the hit-stop frame
function impacts(norm) {
  const out = [];
  const fps = norm.globals.fps;
  const body = layerParams(norm, "anqi", "body");
  if (body) {
    for (let i = 0; i < body.count; i++) out.push(Math.ceil((body.delay + i * body.stagger + body.fly) * fps - 0.001));
    return out;
  }
  if (norm.globals.hold_frame >= 1) out.push(norm.globals.hold_frame - 1);
  return out;
}

// one hit per designed impact: from that frame on, the first frame where the effect covers the target's body
// (3 or more sample points under opaque pixels) → [{ t (seconds from frame `from`), frame }]
function findHits(frames, w, h, starts, origin, from, at, dist, impactFrames) {
  const hits = [];
  for (let k = 0; k < impactFrames.length; k++) {
    const start = Math.max(impactFrames[k], from);
    const stopAt = k + 1 < impactFrames.length ? impactFrames[k + 1] : frames.length;
    for (let i = start; i < Math.min(stopAt, frames.length); i++) {
      const px = frames[i];
      let count = 0;
      for (let dy = BODY[1]; dy < BODY[1] + BODY[3]; dy += 3) {
        for (let dx = BODY[0]; dx < BODY[0] + BODY[2] + 1; dx += 3) {
          const ix = Math.trunc(dist + dx - at[0] + origin[0]);
          const iy = Math.trunc(dy + at[1] + origin[1]);
          if (ix >= 0 && iy >= 0 && ix < w && iy < h && px[(iy * w + ix) * 4 + 3] >= 128) count++;
        }
      }
      if (count >= 3) { hits.push({ t: starts[i] - starts[from], frame: i }); break; }
    }
  }
  return hits;
}

// Rect2 in float32: [x, y, w, h]
const merge = (a, b) => {
  const x = Math.min(a[0], b[0]), y = Math.min(a[1], b[1]);
  const ex = Math.max(f(a[0] + a[2]), f(b[0] + b[2])), ey = Math.max(f(a[1] + a[3]), f(b[1] + b[3]));
  return [x, y, f(ex - x), f(ey - y)];
};
const rect = (x, y, w, h) => [f(x), f(y), f(w), f(h)];

let HERO = null; // the atlas as RGBA bytes
function heroAtlas() {
  if (HERO) return HERO;
  const raw = ATLAS.RLE.join("");
  const bin = typeof atob === "function" ? atob(raw) : Buffer.from(raw, "base64").toString("binary");
  HERO = new Uint8ClampedArray(ATLAS.W * ATLAS.H * 4);
  let p = 0;
  for (let i = 0; i < bin.length; i += 2) {
    const c = ATLAS.PALETTE[bin.charCodeAt(i)];
    for (let n = bin.charCodeAt(i + 1); n > 0; n--, p += 4) HERO.set(c, p);
  }
  return HERO;
}

// the hero's atlas cell for an animation frame, as RGBA (optionally a pale blue see-through afterimage)
function heroCell(anim, frame, ghostAlpha) {
  const a = ANIMS[anim] || ANIMS.idle;
  const cx = CELL[0] * clamp(frame, 0, a[1] - 1), cy = a[0];
  const atlas = heroAtlas();
  const out = new Uint8ClampedArray(CELL[0] * CELL[1] * 4);
  for (let y = 0; y < CELL[1]; y++) out.set(atlas.subarray(((cy + y) * ATLAS.W + cx) * 4, ((cy + y) * ATLAS.W + cx + CELL[0]) * 4), y * CELL[0] * 4);
  if (ghostAlpha > 0) {
    const tmp = new Img(CELL[0], CELL[1]);
    for (let i = 0; i < CELL[0] * CELL[1]; i++) {
      const al = f(out[i * 4 + 3] / 255);
      setPixel(tmp, i % CELL[0], Math.trunc(i / CELL[0]), [GHOST_TINT[0], GHOST_TINT[1], GHOST_TINT[2], f(al * ghostAlpha)]);
    }
    return tmp.data;
  }
  return out;
}

function putHero(img, pose, x0, top, ghostAlpha) {
  const cell = heroCell(pose.anim, pose.frame, ghostAlpha);
  const left = pose.x - PIVOT[0];
  const bottom = pose.y - (CELL[1] - PIVOT[1]);
  blendRect(img, cell, CELL[0], CELL[1], Math.floor(left - x0), Math.floor(top - (bottom + CELL[1])));
}

// Compose the demo from an effect's rendered frames (see renderAll in ../index.js) and its normalized preset.
// → { w, h, fps, loop, frames: [Uint8ClampedArray], ms: [per frame], feet: [x, y], target, effectFrames }
export function composeDemo(id, norm, fx) {
  const show = showFor(id, norm);
  const { w: cw, h: ch, frames, fps, loop } = fx;
  const origin = fx.origin;
  const durs = fx.durations;
  const starts = [];
  let t = 0.0;
  for (let i = 0; i < frames.length; i++) { starts.push(f(t)); t += (i < durs.length ? durs[i] : 1.0) / fps; }
  const endT = t;
  const from = clamp(show.from, 0, Math.max(frames.length - 1, 0));
  const strikeT = starts.length ? starts[from] : 0.0;
  const hits = [];
  if (frames.length) {
    const at0 = originAt(show, from);
    for (const hh of findHits(frames, cw, ch, starts, origin, from, at0, show.target, impacts(norm))) {
      hits.push({ t: strikeT + hh.t, element: show.element, push: show.push, dir: 1.0 });
    }
  }
  // frames to draw: [effect frame (-1 = finished), time, ms]
  const plan = [];
  for (let i = 0; i < frames.length; i++) plan.push([i, starts[i], ((i < durs.length ? durs[i] : 1.0) * 1000.0) / fps]);
  if (!loop) for (let k = 0; k < Math.round(TAIL * TAIL_FPS); k++) plan.push([-1, endT + k / TAIL_FPS, 1000.0 / TAIL_FPS]);
  // picture bounds (x towards the target, y up): effect pixels + hero (incl. the dash) + target + ground
  let box = rect(-PIVOT[0], -1.0, CELL[0] + (show.dash_dist || 0.0), CELL[1]);
  box = merge(box, rect(show.target - TCW * 0.5, 0, TCW, TCH));
  const used = frames.map((px) => usedRect(px, cw, ch));
  for (let i = 0; i < frames.length; i++) {
    const r = used[i];
    if (!r) continue;
    const at = originAt(show, i);
    box = merge(box, rect(at[0] - origin[0] + r[0], at[1] + origin[1] - (r[1] + r[3]), r[2], r[3]));
  }
  const x0 = Math.floor(box[0]) - MARGIN;
  const top = Math.ceil(f(box[1] + box[3])) + MARGIN;
  const W = Math.ceil(f(box[0] + box[2])) + MARGIN - x0;
  const H = top - (Math.floor(box[1]) - MARGIN);
  const out = [], ms = [];
  for (const [fi, tt, dur] of plan) {
    const img = new Img(W, H);
    if (top >= 0 && top < H) for (let x = 0; x < W; x++) setPixel(img, x, top, GROUND);
    const px = fi >= 0 ? frames[fi] : null;
    const at = originAt(show, Math.max(fi, 0));
    const fxX = Math.floor(at[0] - origin[0] - x0), fxY = Math.floor(top - (at[1] + origin[1]));
    if (px && show.below) blendRect(img, px, cw, ch, fxX, fxY);
    const timg = drawTarget(tt, hits);
    blendRect(img, timg.data, timg.w, timg.h, Math.floor(show.target - TCW * 0.5 - x0), Math.floor(top - TCH));
    const pose = heroPose(show, tt, strikeT);
    if (show.mode === "dash" && pose.ghost) {
      for (let gi = GHOST_ALPHA.length - 1; gi >= 0; gi--) {
        const gp = dashPose(show, tt - GHOST_LAG * (gi + 1), tt);
        if (gp.ghost) putHero(img, gp, x0, top, GHOST_ALPHA[gi]);
      }
    }
    putHero(img, pose, x0, top, -1.0);
    if (px && !show.below) blendRect(img, px, cw, ch, fxX, fxY);
    out.push(img.data);
    ms.push(roundi(dur));
  }
  return { w: W, h: H, fps, loop, frames: out, ms, feet: [-x0, top], target: show.target, effectFrames: frames.length };
}
