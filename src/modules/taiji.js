// Taiji formation on the ground: a yin-yang disc, the eight trigrams appearing one by one, outer rings drawn in one stroke,
// tick marks, and taiji ripples spreading outward. Flattened to lie on the floor.

import schema from "../schema/taiji.js?v=4f7e1c7b79";
import { PI, TAU, clamp, lerp, maxf, fposmod, smoothstep, v2 } from "../core/math.js?v=4f7e1c7b79";

// brightness steps (middle of each step of a 6-step palette)
const V_DARK = 0.08, V_DIM = 0.25, V_MID = 0.42, V_LIGHT = 0.58, V_CREAM = 0.75, V_WHITE = 0.92;
// the eight trigrams: three lines each from the inside out, 1 = solid (yang), 0 = broken (yin);
// counter-clockwise from the top (far side of the formation)
const XIANTIAN = [[1, 1, 1], [1, 1, 0], [1, 0, 1], [1, 0, 0], [0, 0, 0], [0, 0, 1], [0, 1, 0], [0, 1, 1]];
const HOUTIAN = [[1, 0, 1], [0, 1, 1], [1, 0, 0], [0, 0, 1], [0, 1, 0], [1, 1, 1], [1, 1, 0], [0, 0, 0]];
const EYE = 0.15; // fish-eye radius relative to the taiji radius
const floori = Math.floor, ceili = Math.ceil;
const mini = (a, b) => (a < b ? a : b), maxi = (a, b) => (a > b ? a : b);

function render(buf, p, st, u, ctx) {
  const bigR = p.radius, squash = p.squash;
  const lr = maxf(p.line * 0.5, 0.5);
  const ox = ctx.ox, oy = ctx.oy;
  const pulse = 1 - p.pulse * 0.25 * (0.5 + 0.5 * Math.sin(TAU * fposmod(2 * u, 1)));
  const rot = TAU * fposmod(p.spin * u, 1) + ctx.angle;
  const rotB = TAU * fposmod(p.ring_spin * u, 1) + ctx.angle;
  const growTime = p.grow_time;
  let prog = 1, g = 1;
  if (growTime > 0) {
    prog = clamp(u / growTime, 0, 1);
    g = easeBack(prog, p.overshoot);
  }
  const rtFull = bigR * p.taiji;
  const gap = p.yao_gap;
  const rb0Full = rtFull + maxf(bigR * 0.1, 3);
  const rings = p.rings, ringGap = p.ring_gap;
  // 1. taiji: yin and yang faces → outer circle → S-shaped divide
  const rt = rtFull * g;
  if (rt >= 1) {
    if (p.fill > 0) fillTaiji(buf, ox, oy, rt, squash, rot, p.fill, V_LIGHT * pulse, V_DARK);
    buf.polyline(ellipseArc(ox, oy, rt, squash, rot, TAU), lr, V_WHITE * pulse, 1, true);
    buf.polyline(sCurve(ox, oy, rt, squash, rot), lr, V_CREAM * pulse, 1, false);
  }
  // 2. trigrams, one by one counter-clockwise from the top
  const bagua = String(p.bagua);
  const eB = clamp((prog - 0.3) / 0.35, 0, 1);
  if (bagua !== "none" && eB > 0) {
    const table = bagua === "xiantian" ? XIANTIAN : HOUTIAN;
    const shown = eB * 8;
    for (let k = 0; k < 8; k++) {
      if (k >= shown) break;
      const a = rotB - PI * 0.5 - k * PI * 0.25;
      const na = Math.cos(a), nb = Math.sin(a);
      const yao = table[k];
      for (let j = 0; j < 3; j++) {
        const r = (rb0Full + gap * j) * g;
        const hl = r * 0.25;
        const cx = na * r, cy = nb * r;
        const x0 = cx + nb * hl, y0 = cy - na * hl;
        const x1 = cx - nb * hl, y1 = cy + na * hl;
        const v = V_CREAM * pulse;
        if (yao[j] === 1) {
          buf.capsule(ox + x0, oy + y0 * squash, ox + x1, oy + y1 * squash, lr, lr, v, v, 1);
        } else {
          const xm0 = cx + nb * hl * 0.22, ym0 = cy - na * hl * 0.22;
          const xm1 = cx - nb * hl * 0.22, ym1 = cy + na * hl * 0.22;
          buf.capsule(ox + x0, oy + y0 * squash, ox + xm0, oy + ym0 * squash, lr, lr, v, v, 1);
          buf.capsule(ox + xm1, oy + ym1 * squash, ox + x1, oy + y1 * squash, lr, lr, v, v, 1);
        }
      }
    }
  }
  // 3. outer rings, drawn in one stroke from the top (outermost brightest), inner ones first
  for (let k = 0; k < rings; k++) {
    const eR = clamp((prog - 0.45 - 0.1 * (rings - 1 - k)) / 0.35, 0, 1);
    if (eR <= 0) continue;
    const rr = (bigR - ringGap * k) * g;
    if (rr < 1) continue;
    const pts = ellipseArc(ox, oy, rr, squash, rotB - PI * 0.5, TAU * eR);
    buf.polyline(pts, lr, (k === 0 ? V_WHITE : V_LIGHT) * pulse, 1, eR >= 1);
  }
  // 4. tick marks between the two outermost rings
  const ticks = p.ticks;
  const eK = clamp((prog - 0.7) / 0.3, 0, 1);
  if (ticks > 0 && rings > 0 && eK > 0) {
    const tOut = bigR * g;
    const tIn = (bigR - ringGap * (rings >= 2 ? 1 : 0.6)) * g;
    const shownT = Math.trunc(Math.ceil(ticks * eK));
    for (let i = 0; i < shownT; i++) {
      const a2 = rotB - PI * 0.5 + TAU * i / ticks;
      const c2 = Math.cos(a2), s2 = Math.sin(a2);
      buf.capsule(ox + c2 * tIn, oy + s2 * tIn * squash, ox + c2 * tOut, oy + s2 * tOut * squash, lr, lr, V_MID * pulse, V_LIGHT * pulse, 1);
    }
  }
  // 5. ripples: taiji shadows growing from the center, darker and fainter as they grow
  const nrip = p.ripples;
  if (nrip > 0) {
    const cycles = p.ripple_speed, far = p.ripple_range;
    for (let i = 0; i < nrip; i++) {
      const q = fposmod(cycles * u + i / nrip, 1);
      const rr2 = bigR * lerp(0.12, far, 1 - (1 - q) * (1 - q));
      const fade = 1 - q;
      if (rr2 < 1.5 || fade < 0.04) continue;
      const vv = lerp(V_DIM, V_CREAM, fade) * pulse;
      const rot2 = rot + PI * 0.5 * q;
      buf.polyline(ellipseArc(ox, oy, rr2, squash, rot2, TAU), lr, vv, fade, true);
      const sFade = clamp(1 - rr2 / (bigR * 0.9), 0, 1);
      if (sFade > 0.05) buf.polyline(sCurve(ox, oy, rr2, squash, rot2), lr, vv, fade * sFade, false);
    }
  }
  // 6. a pool of light on the ground
  if (p.glow > 0 && g > 0.05) buf.glow(ox, oy, bigR * g * 1.15, p.glow * 0.35 * pulse, p.glow_tone, squash);
  if (p.fade_out > 0) return 1 - smoothstep(1 - p.fade_out, 1, u);
  return 1;
}

// Yin and yang faces, written directly (yin darker than the lines). In taiji space (radius 1) the upper small circle
// and the right half are yang, the lower small circle and the left half yin; each small circle has an opposite fish eye.
function fillTaiji(buf, ox, oy, rt, squash, rot, alpha, vYang, vYin) {
  const w = buf.w;
  const xa = maxi(floori(ox - rt), 0), xb = mini(ceili(ox + rt), w - 1);
  const ya = maxi(floori(oy - rt * squash), 0), yb = mini(ceili(oy + rt * squash), buf.h - 1);
  if (xa > xb || ya > yb) return;
  const c = Math.cos(rot), s = Math.sin(rot);
  const inv = 1 / rt, invSq = 1 / squash;
  const e2 = EYE * EYE;
  const bv = buf.v, ba = buf.a;
  for (let y = ya; y <= yb; y++) {
    const py = (y + 0.5 - oy) * invSq, row = y * w;
    for (let x = xa; x <= xb; x++) {
      const px = x + 0.5 - ox;
      const tx = (px * c + py * s) * inv;
      const ty = (-px * s + py * c) * inv;
      if (tx * tx + ty * ty > 1) continue;
      const dt = tx * tx + (ty + 0.5) * (ty + 0.5);
      const db = tx * tx + (ty - 0.5) * (ty - 0.5);
      let yang = tx > 0;
      if (dt < e2) yang = false;
      else if (db < e2) yang = true;
      else if (dt < 0.25) yang = true;
      else if (db < 0.25) yang = false;
      bv[row + x] = yang ? vYang : vYin;
      ba[row + x] = alpha;
    }
  }
  buf.touch(xa, ya, xb, yb);
}

// S-shaped divide: left half of the upper small circle joined to the right half of the lower one.
function sCurve(ox, oy, rt, squash, rot) {
  const pts = [];
  const n = clamp(Math.trunc(rt * 1.4), 8, 96);
  const c = Math.cos(rot), s = Math.sin(rot);
  for (let i = 0; i <= n; i++) {
    const f = i / n;
    let lx, ly;
    if (f <= 0.5) {
      const a = -PI * 0.5 - PI * f * 2;
      lx = 0.5 * Math.cos(a);
      ly = -0.5 + 0.5 * Math.sin(a);
    } else {
      const a2 = -PI * 0.5 + PI * (f - 0.5) * 2;
      lx = 0.5 * Math.cos(a2);
      ly = 0.5 + 0.5 * Math.sin(a2);
    }
    pts.push(v2(ox + (lx * c - ly * s) * rt, oy + (lx * s + ly * c) * rt * squash));
  }
  return pts;
}

// An arc on the ground (flattened ellipse) starting at angle a0, sweeping `sweep` radians.
function ellipseArc(ox, oy, r, squash, a0, sweep) {
  const segs = clamp(Math.trunc(r * 1.6), 16, 160);
  const count = Math.max(Math.trunc(Math.ceil(segs * sweep / TAU)), 1);
  const pts = [];
  for (let i = 0; i <= count; i++) {
    const a = a0 + sweep * i / count;
    pts.push(v2(ox + Math.cos(a) * r, oy + Math.sin(a) * r * squash));
  }
  return pts;
}

// Unfolding ease: fast then slow, overshooting a little and settling (overshoot 0 = ease-out cubic).
function easeBack(x, overshoot) {
  const c1 = overshoot * 17;
  const t = x - 1;
  return 1 + (c1 + 1) * t * t * t + c1 * t * t;
}

export default { ...schema, prepare: () => ({}), render };
