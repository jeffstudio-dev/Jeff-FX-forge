// Dragon claw: a golden scaled forearm and claw lunge out from the caster's hand and snap shut on the target
// (speed lines, shock rings, tip trails, afterimages, glints, embers), then dissolve from the elbow forward.
// "show" mode holds the claw in place and breathes. The claw is a traced pixel map split into groups (forearm,
// three fingers, thumb, two elbow fins) that rotate about their joints and are drawn with a 1-pixel outline.

import schema from "../schema/dragon_claw.js?v=b4d6b2eef7";
import { LABEL_RLE, TIER_RLE } from "../data/dragon_claw_map.js?v=b4d6b2eef7";
import {
  f32, PI, TAU, clamp, lerp, minf, maxf, fposmod, smoothstep, degToRad,
  v2, v2add, v2sub, v2mul, v2dot, v2lenSq, v2normalized, v2rotated,
} from "../core/math.js?v=b4d6b2eef7";

const TIERS = 11;
const V_LINE = 0.5 / 11, V_ORANGE = 3.5 / 11, V_GOLD = 5.5 / 11, V_BRIGHT = 6.5 / 11, V_WHITE = 10.5 / 11;
const UNIT = 54.0; // design size: wrist to the longest claw tip ≈ 54 units ("size" = 54 → 1 unit = 1 px)
const GRAB = v2(22.0, 33.0); // middle of the closed claw (forearm space): the target goes here
const ARM_LEN = 107.0;
const GROUPS = 7; // 0 forearm, 1..3 fingers (1 biggest, nearest), 4 thumb, 5 / 6 elbow fins
const PIVOTS = [v2(0, 0), v2(22.0, -9.0), v2(9.5, 4.5), v2(-8.0, 12.5), v2(-42.5, 17.2), v2(-91.0, 0.0), v2(-76.0, 9.0)];
const JOINT_R = [0.0, 5.0, 4.0, 3.2, 6.6, 0.0, 0.0];
const POSE_OPEN = [0.0, -36.0, -30.0, -24.0, 20.0, 0.0, 0.0];
const POSE_FIST = [0.0, 14.0, 16.0, 16.0, -16.0, 0.0, 0.0];
const TIPS = [v2(61.5, 45.0), v2(23.0, 39.5), v2(0.0, 33.5), v2(12.5, 44.0)];
const TIP_GROUP = [1, 2, 3, 4];
const ORDER = [5, 6, 0, 3, 2, 4, 1]; // back to front
const MAP_W = 352, MAP_H = 176, MAP_RES = 2.0, MAP_X0 = -110.0, MAP_Y0 = -26.0;
const PART_GROUP = [0, 4, 0, 0, 1, 0, 4, 1, 0, 0, 0, 0, 2, 6, 0, 0, 0, 0, 2, 0, 3, 5, 0, 3, 0, 0, 1, 0, 0, 2, 0, 0];
const floori = Math.floor, ceili = Math.ceil;
const mini = (a, b) => (a < b ? a : b), maxi = (a, b) => (a > b ? a : b);

// ---- 2D affine transforms in single precision: {x: [a, b], y: [c, d], o: [e, f]} (columns, like the engine)
const tdotx = (t, v) => f32(f32(t.x[0] * v[0]) + f32(t.y[0] * v[1]));
const tdoty = (t, v) => f32(f32(t.x[1] * v[0]) + f32(t.y[1] * v[1]));
const basisXform = (t, v) => [tdotx(t, v), tdoty(t, v)];
const xform = (t, v) => [f32(tdotx(t, v) + t.o[0]), f32(tdoty(t, v) + t.o[1])];
const tmul = (a, b) => ({ x: [tdotx(a, b.x), tdoty(a, b.x)], y: [tdotx(a, b.y), tdoty(a, b.y)], o: xform(a, b.o) });
function rotation(ang) {
  ang = f32(ang);
  const c = f32(Math.cos(ang)), s = f32(Math.sin(ang));
  return { x: [c, s], y: [-s, c], o: [0, 0] };
}
function affineInverse(t) {
  const det = f32(f32(t.x[0] * t.y[1]) - f32(t.x[1] * t.y[0]));
  const idet = f32(1 / det);
  const x = [f32(t.y[1] * idet), f32(t.x[1] * -idet)];
  const y = [f32(t.y[0] * -idet), f32(t.x[0] * idet)];
  const r = { x, y, o: [0, 0] };
  r.o = basisXform(r, [-t.o[0], -t.o[1]]);
  return r;
}
const roundHalfAway = (x) => (x < 0 ? -Math.round(-x) : Math.round(x));

// ---- the claw map (decoded once)
let decoded = null;
function unrle(b64) {
  const raw = typeof atob === "function" ? atob(b64) : Buffer.from(b64, "base64").toString("binary");
  const out = new Uint8Array(MAP_W * MAP_H);
  let o = 0;
  for (let i = 0; i < raw.length; i += 2) {
    const v = raw.charCodeAt(i), n = raw.charCodeAt(i + 1);
    out.fill(v, o, o + n);
    o += n;
  }
  return out;
}
function data() {
  if (decoded) return decoded;
  const label = unrle(LABEL_RLE), tier = unrle(TIER_RLE);
  const pgroup = Uint8Array.from(PART_GROUP);
  const lo = [], hi = [];
  for (let g = 0; g < GROUPS; g++) { lo.push([MAP_W, MAP_H]); hi.push([-1, -1]); }
  for (let y = 0; y < MAP_H; y++) {
    for (let x = 0; x < MAP_W; x++) {
      const part = label[y * MAP_W + x];
      if (part === 0) continue;
      const g = pgroup[part];
      if (x < lo[g][0]) lo[g][0] = x;
      if (x > hi[g][0]) hi[g][0] = x;
      if (y < lo[g][1]) lo[g][1] = y;
      if (y > hi[g][1]) hi[g][1] = y;
    }
  }
  // boxes: [x, y, width, height]
  const boxes = lo.map((l, g) => [l[0], l[1], hi[g][0] - l[0] + 1, hi[g][1] - l[1] + 1]);
  decoded = { label, tier, pgroup, boxes };
  return decoded;
}

function prepare(p, ctx, rng) {
  const st = { ...data() };
  const vals = new Float32Array(TIERS);
  for (let i = 0; i < TIERS; i++) vals[i] = (i + 0.5) / TIERS;
  st.vals = vals;
  const lines = [];
  const a = p.wind, b = a + p.out_time;
  for (let i = 0; i < Math.trunc(p.lines); i++) {
    const side = i % 2 === 0 ? -1 : 1;
    lines.push(Float32Array.from([rng.randf_range(a - 0.01, b + 0.02), side * rng.randf_range(0.55, 1.35), rng.randf_range(0.0, 0.55), rng.randf_range(0.2, 0.45)]));
  }
  st.lines = lines;
  const embers = [];
  for (let i = 0; i < Math.trunc(p.embers); i++) {
    embers.push(Float32Array.from([
      rng.randf(), rng.randf_range(-ARM_LEN + 6, 46), rng.randf_range(-14, 22),
      rng.randf_range(-26, -6), rng.randf_range(-30, -8), rng.randf_range(0.12, 0.3), rng.randf()]));
  }
  st.embers = embers;
  st.flip = ctx.cos_a < -0.01 ? -1 : 1;
  return st;
}

function render(buf, p, st, u, ctx) {
  const show = String(p.mode) === "show";
  const k = p.size / UNIT;
  const ol = p.outline;
  const glow = p.glow, tone = p.glow_tone;
  const flip = st.flip;
  const mo = motion(p, u);
  const xf = frame(p, ctx, flip, k, mo[0], mo[2], show);
  const g = mo[1], rush = mo[3];
  const d = v2(ctx.cos_a, ctx.sin_a);
  const o = v2(ctx.ox, ctx.oy);
  // the forearm emerges from where it is thrown: nothing 6 px behind the origin, fading in over `soft` px
  let clip = [0, 0, f32(-1.0e9)];
  let soft = 0;
  if (!show && p.emerge) {
    soft = 12 * maxf(k, 0.5);
    clip = [d[0], d[1], f32(v2dot(d, o) - 6 * k)];
  }
  const emberClip = clip;
  const fadeFrom = p.fade_from;
  let outQ = 0;
  if (!show && u > fadeFrom) {
    outQ = clamp((u - fadeFrom) / maxf(1 - fadeFrom, 0.001), 0, 1);
    const sweep = 40 * maxf(k, 0.5);
    const back = v2dot(d, xform(xf, v2(-ARM_LEN, 0)));
    const front = v2dot(d, xform(xf, v2(66, 30)));
    const cSweep = lerp(back - sweep, front + 2, outQ);
    if (cSweep + sweep > clip[2] + soft) {
      clip = [d[0], d[1], f32(cSweep)];
      soft = sweep;
    }
  }
  if (!show) {
    if (p.shock) drawShock(buf, p, ctx, u, k);
    drawLines(buf, p, st, ctx, xf, u, k);
    if (rush > 0.2 && p.ghosts) {
      const a = p.wind;
      for (const j of [2, 1]) {
        const mj = motion(p, maxf(u - 0.013 * j, a));
        const xj = frame(p, ctx, flip, k, mj[0], mj[2], false);
        if (v2lenSq(v2sub(xf.o, xj.o)) < 9) continue;
        for (const grp of ORDER) blit(buf, st, grp, tmul(xj, about(PIVOTS[grp], groupAngle(grp, mj[1]))), false, clip, soft, j === 2 ? 0.28 : 0.5);
      }
    }
    if (p.trails > 0) drawTrails(buf, p, ctx, flip, k, u, p.trails);
  }
  const sway = Math.sin(TAU * 2 * u) * 4 * (1 - rush);
  const light = v2normalized(basisXform(xf, v2(-0.3, -0.95)));
  const mats = [];
  for (let grp = 0; grp < GROUPS; grp++) {
    let ang = groupAngle(grp, g);
    if (grp === 5) ang = degToRad(sway);
    else if (grp === 6) ang = degToRad(-sway * 0.8);
    mats.push(tmul(xf, about(PIVOTS[grp], ang)));
  }
  const joint = Float32Array.from([V_GOLD, V_ORANGE, V_ORANGE, 2.5 / 11, 1.5 / 11]);
  for (let grp = 0; grp < GROUPS; grp++) {
    const r = JOINT_R[grp];
    if (r <= 0) continue;
    const c = xform(xf, PIVOTS[grp]);
    if (clip[0] * c[0] + clip[1] * c[1] < clip[2] + soft) continue;
    if (ol) tube(buf, c[0], c[1], c[0], c[1], r * k, r * k, light[0], light[1], joint, 1);
    tube(buf, c[0], c[1], c[0], c[1], r * k, r * k, light[0], light[1], joint);
  }
  for (const grp of ORDER) {
    const pv = xform(xf, PIVOTS[grp]);
    if (grp !== 0 && outQ <= 0 && clip[0] * pv[0] + clip[1] * pv[1] < clip[2]) continue;
    blit(buf, st, grp, mats[grp], ol, clip, soft, 0);
  }
  if (!show) drawGlints(buf, p, ctx, flip, k, u, glow);
  if (glow > 0) {
    const c = xform(xf, GRAB);
    buf.glow(c[0], c[1], 30 * k, glow * 0.22 * (1 - outQ), tone);
    for (const at of [v2(2, -3), v2(-60, 2)]) {
      const q = xform(xf, at);
      if (clip[0] * q[0] + clip[1] * q[1] >= clip[2]) buf.glow(q[0], q[1], 32 * k, glow * 0.14 * (1 - outQ), tone);
    }
    if (soft > 0 && outQ <= 0) {
      const elbow = xform(xf, v2(-ARM_LEN, 0));
      if (clip[0] * elbow[0] + clip[1] * elbow[1] < clip[2] + soft) {
        const mid = xform(xf, v2(-40, 0));
        const cut = v2sub(mid, v2mul(d, v2dot(d, mid) - clip[2] - soft * 0.5));
        buf.glow(cut[0], cut[1], 18 * k, glow * 0.55, 0.72);
      }
    }
  }
  drawEmbers(buf, p, st, ctx, flip, k, u, glow, tone, show, emberClip);
  if (show) return 1;
  const a = p.wind;
  const fadeIn = a > 0 ? smoothstep(0, maxf(a * 0.6, 0.001), u) : 1;
  return fadeIn * (1 - smoothstep(0.82, 1, outQ));
}

// Motion at time u: [distance of the grab point along the direction, grip, extra forearm rotation (deg), rush 0..1]
function motion(p, u) {
  const F = (a) => Float32Array.from(a);
  const grip = p.grip;
  if (String(p.mode) === "show") return F([0, grip + p.breath * Math.sin(TAU * u), 0, 0]);
  const a = p.wind;
  const b = a + maxf(p.out_time, 0.005);
  const c = b + maxf(p.grab_time, 0.005);
  const reach = p.reach;
  const start = minf(p.start, reach);
  const charge = p.charge;
  const back = (charge ? 0.22 : 0.1) * (reach - start);
  const open = -0.15, flat = 7.0, hook = -5.0 * grip;
  if (u < a) {
    // wind-up: the claw forms, fingers spread wider, pulls back a little
    const w = u / maxf(a, 0.0001);
    let s0 = start - back * (1 - (1 - w) * (1 - w));
    if (charge) s0 += Math.sin(u * 520) * 1.2 * w * w;
    return F([s0, lerp(0.35, open, smoothstep(0.2, 1, w)), flat * w, 0]);
  }
  if (u < b) {
    // lunge: fastest at first, slowing down near the target
    const e = (u - a) / (b - a);
    const ee = 1 - Math.pow(2, -10 * e);
    return F([lerp(start - back, reach, ee), open, flat, clamp((1 - ee) * 1.5 + 0.25, 0, 1)]);
  }
  let s = reach, g = grip, pitch = hook, rush = 0;
  if (u < c) {
    // close: squeeze past the grip and spring back while the forearm hooks down
    const w = (u - b) / (c - b);
    const w1 = w - 1;
    const snap = 1 + 2.7 * w1 * w1 * w1 + 1.7 * w1 * w1;
    g = lerp(open, grip, snap);
    pitch = lerp(flat, hook, snap);
  } else {
    // hold: the hand trembles less and less
    const q = u - c;
    g = grip + 0.035 * Math.sin(q * 300) * Math.exp(-q * 7);
    s += 1.6 * p.shake * Math.sin(q * 210) * Math.exp(-q * 16) * maxf(p.size / UNIT, 0.6);
    const pull = p.pull;
    if (pull > 0) {
      const w = clamp((q - 0.05) / maxf(p.pull_time, 0.005), 0, 1);
      const w1 = 1 - w;
      s -= pull * (1 - w1 * w1 * w1);
      rush = w < 1 ? 0.9 * Math.sin(PI * w) : 0;
    }
  }
  return F([s, g, pitch, rush]);
}

// Forearm space → canvas. x along the forearm, y toward the palm (mirrored when facing left), 1 unit = k px.
// The position snaps to whole pixels so the claw moves cell by cell without shimmering.
function frame(p, ctx, flip, k, s, pitch, show) {
  const d = v2(ctx.cos_a, ctx.sin_a);
  const f = v2rotated(d, degToRad(p.tilt + pitch) * flip);
  const n = v2mul([-f[1], f[0]], flip);
  let o = v2(ctx.ox, ctx.oy);
  if (!show) o = v2add(o, v2sub(v2mul(d, s), v2mul(v2add(v2mul(f, GRAB[0]), v2mul(n, GRAB[1])), k)));
  return { x: v2mul(f, k), y: v2mul(n, k), o: [roundHalfAway(o[0]), roundHalfAway(o[1])] };
}

function groupAngle(grp, g) {
  if (g <= 0.5) return degToRad(lerp(POSE_OPEN[grp], 0, g * 2));
  return degToRad(lerp(0, POSE_FIST[grp], (g - 0.5) * 2));
}

// Rotation by ang about pivot.
function about(pivot, ang) {
  const t = rotation(ang);
  t.o = v2sub(pivot, basisXform(t, pivot));
  return t;
}

// Draw one group. Pass 1: map each canvas pixel back into the claw map and record part id and shade;
// pass 2: outline where the part id differs from its right / lower neighbour and around the group, fill the rest.
// clip = (nx, ny, c): pixels with nx·x + ny·y < c are not drawn; soft > 0 fades them in over soft px.
// ghost > 0 draws an afterimage: one gold, translucent, no outline, only over empty or fainter pixels.
function blit(buf, st, grp, m, ol, clip, soft, ghost) {
  const box = st.boxes[grp];
  if (box[2] <= 0) return;
  const { label, tier, pgroup, vals } = st;
  const cell = tmul(m, { x: v2(1 / MAP_RES, 0), y: v2(0, 1 / MAP_RES), o: v2(MAP_X0, MAP_Y0) });
  const bx0 = box[0], by0 = box[1], bx1 = box[0] + box[2], by1 = box[1] + box[3];
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const corner of [[bx0, by0], [bx1, by0], [bx0, by1], [bx1, by1]]) {
    const q = xform(cell, corner);
    minX = minf(minX, q[0]); minY = minf(minY, q[1]);
    maxX = maxf(maxX, q[0]); maxY = maxf(maxY, q[1]);
  }
  const w = buf.w, h = buf.h;
  const x0 = maxi(floori(minX) - 1, 0), y0 = maxi(floori(minY) - 1, 0);
  const x1 = mini(ceili(maxX) + 1, w - 1), y1 = mini(ceili(maxY) + 1, h - 1);
  if (x0 > x1 || y0 > y1) return;
  const inv = affineInverse(cell);
  const ax = inv.x[0], ay = inv.x[1];
  const tw = x1 - x0 + 3, th = y1 - y0 + 3;
  const ids = new Uint8Array(tw * th), tv = new Uint8Array(tw * th);
  let any = false;
  for (let y = y0; y <= y1; y++) {
    const fy = y + 0.5;
    let sx = inv.o[0] + inv.x[0] * (x0 + 0.5) + inv.y[0] * fy;
    let sy = inv.o[1] + inv.x[1] * (x0 + 0.5) + inv.y[1] * fy;
    let cl = clip[0] * (x0 + 0.5) + clip[1] * fy;
    let t = (y - y0 + 1) * tw + 1;
    for (let x = x0; x <= x1; x++) {
      if (sx >= bx0 && sx < bx1 && sy >= by0 && sy < by1 && cl >= clip[2]) {
        const mi = Math.trunc(sy) * MAP_W + Math.trunc(sx);
        const part = label[mi];
        if (part !== 0 && pgroup[part] === grp) {
          ids[t] = part;
          tv[t] = tier[mi];
          any = true;
        }
      }
      sx += ax; sy += ay; cl += clip[0]; t += 1;
    }
  }
  if (!any) return;
  const fade = soft > 0;
  const invSoft = fade ? 1 / soft : 0;
  const bv = buf.v, ba = buf.a;
  if (ghost > 0) {
    const gv = ghost >= 0.4 ? V_GOLD : V_ORANGE;
    for (let y = y0; y <= y1; y++) {
      const trow = (y - y0 + 1) * tw + 1 - x0, row = y * w;
      const crow = clip[0] * 0.5 + clip[1] * (y + 0.5) - clip[2];
      for (let x = x0; x <= x1; x++) {
        if (ids[trow + x] === 0) continue;
        let al = ghost;
        if (fade) al *= clamp((crow + clip[0] * x) * invSoft, 0, 1);
        if (al > ba[row + x]) { bv[row + x] = gv; ba[row + x] = al; }
      }
    }
    buf.touch(x0, y0, x1, y1);
    return;
  }
  for (let y = y0; y <= y1; y++) {
    const trow = (y - y0 + 1) * tw + 1 - x0, row = y * w;
    const crow = clip[0] * 0.5 + clip[1] * (y + 0.5) - clip[2];
    for (let x = x0; x <= x1; x++) {
      const t = trow + x, id = ids[t];
      let val = V_LINE;
      if (id === 0) {
        if (!ol || (ids[t - 1] | ids[t + 1] | ids[t - tw] | ids[t + tw]) === 0) continue;
      } else {
        const r = ids[t + 1], dn = ids[t + tw];
        if (!ol || !((r !== 0 && r !== id) || (dn !== 0 && dn !== id))) val = vals[tv[t]];
      }
      let al = 1;
      if (fade) {
        al = (crow + clip[0] * x) * invSoft;
        if (al <= 0.04) continue;
        if (al > 1) al = 1;
      }
      bv[row + x] = val;
      ba[row + x] = al;
    }
  }
  buf.touch(x0, y0, x1, y1);
}

// A tube with round ends (written over), radius r0 → r1, shaded across from the lit side to the dark side;
// grow > 0 thickens it and fills only the outline color. a = b gives a ball.
function tube(buf, ax, ay, bx, by, r0, r1, lx, ly, tiers, grow = 0) {
  r0 += grow;
  r1 += grow;
  const rm = maxf(r0, r1);
  if (rm <= 0) return;
  const w = buf.w;
  const xa = maxi(floori(minf(ax, bx) - rm), 0), xb = mini(ceili(maxf(ax, bx) + rm), w - 1);
  const ya = maxi(floori(minf(ay, by) - rm), 0), yb = mini(ceili(maxf(ay, by) + rm), buf.h - 1);
  if (xa > xb || ya > yb) return;
  const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
  const invLen2 = len2 < 0.000001 ? 0 : 1 / len2;
  const dr = r1 - r0;
  const nt = tiers.length, last = nt - 1, half = nt * 0.5;
  const line = grow > 0;
  const bv = buf.v, ba = buf.a;
  let drew = false;
  for (let y = ya; y <= yb; y++) {
    const py = y + 0.5 - ay, row = y * w;
    for (let x = xa; x <= xb; x++) {
      const px = x + 0.5 - ax;
      let t = (px * dx + py * dy) * invLen2;
      if (t < 0) t = 0; else if (t > 1) t = 1;
      const qx = px - dx * t, qy = py - dy * t, rr = r0 + dr * t;
      if (qx * qx + qy * qy > rr * rr) continue;
      if (line) bv[row + x] = V_LINE;
      else {
        let ti = Math.trunc((1 - (qx * lx + qy * ly) / maxf(rr, 0.5)) * half);
        if (ti < 0) ti = 0; else if (ti > last) ti = last;
        bv[row + x] = tiers[ti];
      }
      ba[row + x] = 1;
      drew = true;
    }
  }
  if (drew) buf.touch(xa, ya, xb, yb);
}

// ---------- trails, speed lines, embers ----------

function tipsAt(p, ctx, flip, k, u) {
  const mo = motion(p, u);
  const xf = frame(p, ctx, flip, k, mo[0], mo[2], false);
  const out = [];
  for (let i = 0; i < 4; i++) {
    const grp = TIP_GROUP[i];
    out.push(xform(xf, xform(about(PIVOTS[grp], groupAngle(grp, mo[1])), TIPS[i])));
  }
  return out;
}

// Tip trails: a bright line behind each claw tip along its recent path, white at the head, turning gold and thinner.
function drawTrails(buf, p, ctx, flip, k, u, amount) {
  const steps = 7;
  const window = 0.05 * amount;
  const a = p.wind;
  if (u <= a) return;
  let prev = tipsAt(p, ctx, flip, k, u);
  for (let j = 1; j <= steps; j++) {
    const uj = maxf(u - window * j / steps, a);
    const cur = tipsAt(p, ctx, flip, k, uj);
    const age = j / steps, age0 = (j - 1) / steps;
    for (let i = 0; i < 4; i++) {
      if (v2lenSq(v2sub(cur[i], prev[i])) < 0.6) continue;
      const thick = maxf(k, 0.6) * (i !== 2 ? 1 : 0.7);
      const r0 = maxf((2.2 - 1.7 * age0) * thick, 0.5), r1 = maxf((2.2 - 1.7 * age) * thick, 0.5);
      const v0 = lerp(V_WHITE, V_GOLD, age0 * age0), v1 = lerp(V_WHITE, V_GOLD, age * age);
      buf.capsule(prev[i][0], prev[i][1], cur[i][0], cur[i][1], r0, r1, v0, v1, 1 - smoothstep(0.6, 1, age));
    }
    prev = cur;
  }
}

// Speed lines darting forward on both sides of the forearm while it lunges.
function drawLines(buf, p, st, ctx, xf, u, k) {
  const lines = st.lines;
  if (!lines.length) return;
  const reach = p.reach;
  const d = v2(ctx.cos_a, ctx.sin_a);
  const n = [-d[1], d[0]];
  const o = v2(ctx.ox, ctx.oy);
  const lift = v2dot(v2sub(xform(xf, v2(-30, 0)), o), n);
  const life = 0.085;
  for (const l of lines) {
    const age = (u - l[0]) / life;
    if (age < 0 || age >= 1) continue;
    const e = 1 - (1 - age) * (1 - age);
    const length = l[3] * reach * (1 - 0.6 * age);
    const head = minf(lerp(l[2] * reach * 0.6, reach * 1.05, e) + length * 0.5, reach * 1.1);
    const pa = v2add(v2add(o, v2mul(d, head)), v2mul(n, lift * 0.5 + l[1] * 17 * k));
    const cuts = 4;
    for (let c = 0; c < cuts; c++) {
      const f0 = c / cuts, f1 = (c + 1) / cuts;
      const q0 = v2sub(pa, v2mul(d, length * f0));
      const q1 = v2sub(pa, v2mul(d, length * f1));
      buf.capsule(q0[0], q0[1], q1[0], q1[1], 0.5, 0.5, lerp(V_WHITE, V_GOLD, f0), lerp(V_WHITE, V_GOLD, f1), (1 - smoothstep(0.5, 1, age)) * (c < 2 ? 1 : 0.55));
    }
  }
}

// Shock rings: upright ellipses across the lunge direction, widening, thinning, white to gold.
function drawShock(buf, p, ctx, u, k) {
  const a = p.wind;
  const c = a + maxf(p.out_time, 0.005) + maxf(p.grab_time, 0.005);
  const reach = p.reach;
  const d = v2(ctx.cos_a, ctx.sin_a);
  const n = [-d[1], d[0]];
  const o = v2(ctx.ox, ctx.oy);
  const kk = maxf(k, 0.5);
  const lr = p.launch_ring, hr = p.hit_ring;
  if (p.charge && u < a && a > 0) {
    const w = u / a;
    for (let j = 0; j < 2; j++) {
      const e = fposmod(w * 2 + j * 0.5, 1);
      const cy = lerp(30, 5, e * e) * kk * Math.sqrt(lr);
      const cv = lerp(V_GOLD, V_WHITE, e);
      let last = v2add(o, v2mul(n, cy));
      for (let i = 1; i < 25; i++) {
        const ang = TAU * i / 24;
        const cur = v2add(v2add(o, v2mul(d, Math.sin(ang) * cy * 0.4)), v2mul(n, Math.cos(ang) * cy));
        buf.capsule(last[0], last[1], cur[0], cur[1], 0.6, 0.6, cv, cv, smoothstep(0, 0.5, e) * (0.5 + 0.5 * w));
        last = cur;
      }
    }
    buf.glow(o[0], o[1], (14 + 20 * w) * kk, 0.7 * w * w, 0.75);
  }
  // [start, duration, distance of the center from the origin, start radius, growth, flatness, forward drift, boldness]
  const rings = [
    [a, 0.15, reach * 0.1, 12 * lr, 20 * lr, 0.32, 10, Math.sqrt(lr)],
    [a + 0.015, 0.13, reach * 0.48, 9, 15, 0.3, 10, 1],
    [c - 0.015, 0.2, reach, 12 * hr, 34 * hr, 0.5, 0, Math.sqrt(hr)],
  ];
  for (const ring of rings) {
    const q = (u - ring[0]) / ring[1];
    if (q <= 0 || q >= 1) continue;
    const e = 1 - Math.pow(1 - q, 3);
    const center = v2add(o, v2mul(d, ring[2] + ring[6] * e * kk));
    const ry = (ring[3] + ring[4] * e) * kk;
    const rx = ry * ring[5];
    const val = lerp(V_WHITE, V_GOLD, q * q);
    const alpha = 1 - smoothstep(0.65, 1, q);
    const bold = ring[7];
    const rad = maxf(2.4 * (1 - q) * kk * bold, 0.5);
    const seg = 28;
    let prev = v2add(center, v2mul(n, ry));
    for (let i = 1; i <= seg; i++) {
      const ang = TAU * i / seg;
      const cur = v2add(v2add(center, v2mul(d, Math.sin(ang) * rx)), v2mul(n, Math.cos(ang) * ry));
      if (bold > 1.2) buf.capsule(prev[0], prev[1], cur[0], cur[1], rad + 1, rad + 1, V_GOLD, V_GOLD, alpha);
      buf.capsule(prev[0], prev[1], cur[0], cur[1], rad, rad, val, val, alpha);
      prev = cur;
    }
  }
}

// Tip glints: each claw tip flashes a cross star the moment the claw closes.
function drawGlints(buf, p, ctx, flip, k, u, glow) {
  const c = p.wind + maxf(p.out_time, 0.005) + maxf(p.grab_time, 0.005);
  const q = (u - c + 0.02) / 0.09;
  if (q <= 0 || q >= 1) return;
  const tips = tipsAt(p, ctx, flip, k, u);
  const size = (1.5 + 4.5 * Math.sin(PI * q)) * maxf(k, 0.6);
  for (let i = 0; i < 4; i++) {
    const s = size * (i === 0 || i === 3 ? 1 : 0.7);
    const t = tips[i];
    buf.capsule(t[0] - s, t[1], t[0] + s, t[1], 0.5, 0.5, V_WHITE, V_WHITE, 1);
    buf.capsule(t[0], t[1] - s, t[0], t[1] + s, 0.5, 0.5, V_WHITE, V_WHITE, 1);
    if (glow > 0) buf.glow(t[0], t[1], s * 2.5, glow * 0.5 * (1 - q), 0.9);
  }
}

// Embers: small golden points falling off the claw and drifting back and up.
function drawEmbers(buf, p, st, ctx, flip, k, u, glow, tone, show, clip) {
  const embers = st.embers;
  if (!embers.length) return;
  const t0 = show ? 0 : p.wind + p.out_time;
  const fadeFrom = p.fade_from;
  let index = -1;
  for (const e of embers) {
    index += 1;
    let born = e[0];
    if (!show) {
      if (index % 2 === 0) born = lerp(t0, fadeFrom, e[0]);
      else born = fadeFrom + (1 - fadeFrom) * (0.04 + 0.78 * (e[1] + ARM_LEN) / (ARM_LEN + 60));
    }
    const age = show ? fposmod(u - born, 1) : u - born;
    const life = e[5];
    if (age < 0 || age > life) continue;
    const a = age / life;
    if (a > 0.5 && fposmod(e[6] + a * 5, 1) < 0.3) continue;
    const mo = motion(p, born);
    const xf = frame(p, ctx, flip, k, mo[0], mo[2], show);
    const pos = xform(xf, v2add(v2(e[1], e[2]), v2mul(v2mul(v2(e[3], e[4]), a), 0.9)));
    if (clip[0] * pos[0] + clip[1] * pos[1] < clip[2]) continue;
    buf.plot(floori(pos[0]), floori(pos[1]), lerp(V_WHITE, V_BRIGHT, a), 1);
    if (glow > 0) buf.glow(pos[0], pos[1], 3, glow * 0.12 * (1 - a), tone);
  }
}

export default { ...schema, prepare, render };
