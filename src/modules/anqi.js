// Thrown weapons: darts, kunai and shuriken fly straight and stick in the target (volleys, optional lightning),
// with a hit spark or an electric burst. Two layers per effect: the weapon itself (main palette) and the impact (accent palette).
// Techniques follow pixelfx and Sprite Fusion's open-source effects (both MIT); see NOTICE.md.

import schema from "../schema/anqi.js?v=4f7e1c7b79";
import { f32, PI, TAU, clamp, minf, maxf, roundi } from "../core/math.js?v=4f7e1c7b79";

const FPS = 30.0;
const T1 = 0.15, T2 = 0.25, T3 = 0.35, T4 = 0.45, T5 = 0.55, T6 = 0.65, T7 = 0.75, T8 = 0.85, T9 = 0.95;
// mid values of the 6 steps of the impact palette (sparks or lightning)
const S2 = 0.4167, S3 = 0.5833, S4 = 0.75, S5 = 0.9167;
// Pixel art: digit = step of the main palette, "." empty; pointing right, tip in the last column, center line in the middle row
const FEIBIAO = [
  ".888...........88....",
  "8...85454545.888888..",
  "7...74545454777777779",
  "7...70000000.666666..",
  ".666...........44....",
];
const KUNAI = [
  ".666..........6677.......",
  "6...6545454.66667777777..",
  "4...443434366688888888889",
  "2...2303030.11112222222..",
  ".112..........1122.......",
];
const RT = 4096; // size of the random table for per-frame electric strands
const floori = Math.floor, ceili = Math.ceil;
const mini = (a, b) => (a < b ? a : b), maxi = (a, b) => (a > b ? a : b);
const signf = (x) => (x > 0 ? 1 : x < 0 ? -1 : 0);

// Weapon i: release time, hit time, height where it sticks (single precision, like the original Vector3).
function times(p, i) {
  const t0 = p.delay + i * p.stagger;
  const y = (i - (p.count - 1) * 0.5) * p.spread;
  return [f32(t0), f32(t0 + p.fly), f32(y)];
}

function prepare(p, ctx, rng) {
  const spr = [];
  const shape = String(p.shape);
  if (shape !== "shuriken") {
    const rows = shape === "feibiao" ? FEIBIAO : KUNAI;
    const tipX = rows[0].length - 1;
    const midY = Math.trunc(rows.length / 2);
    for (let row = 0; row < rows.length; row++) {
      const line = rows[row];
      for (let col = 0; col < line.length; col++) {
        const ch = line[col];
        if (ch !== ".") spr.push(col - tipX, row - midY, (parseInt(ch, 10) + 0.5) / 10);
      }
    }
  }
  const n = p.count;
  const ns = p.streaks;
  const sQ = [], sFrom = [], sSide = [], sLen = [], sLife = [], sOff = [], sDrift = [];
  for (let i = 0; i < n * ns; i++) {
    const k = i % maxi(ns, 1);
    sQ.push(0.15 + 0.85 * (k + rng.randf_range(0.2, 0.8)) / maxi(ns, 1));
    sFrom.push(rng.randf() < 0.6 ? 0 : 1);
    sSide.push(rng.randf() < 0.5 ? -1 : 1);
    sLen.push(rng.randf_range(8, 16));
    sLife.push(rng.randf_range(0.14, 0.26));
    sOff.push(rng.randf_range(2.5, 4.5));
    sDrift.push(rng.randf_range(1, 2.5));
  }
  const kA = [], kV = [], kL = [], kD = [], cA = [], cV = [], cUp = [], cL = [], cT = [], xTilt = [], xLen = [];
  const nsp = p.sparks;
  const lightning = String(p.element) === "lightning" && shape === "shuriken";
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < nsp; j++) {
      kA.push(lightning ? rng.randf_range(-1.2, 1.2) : rng.randf_range(-0.6, 0.6) - 0.15);
      kV.push(lightning ? rng.randf_range(50, 110) : rng.randf_range(90, 200));
      kL.push(lightning ? rng.randf_range(0.2, 0.4) : rng.randf_range(0.25, 0.45));
      kD.push(j > nsp * 0.75 ? rng.randf_range(0.01, 0.03) : 0);
    }
    for (let j = 0; j < 4; j++) {
      cA.push(rng.randf_range(-1.1, 0.5) - 0.3);
      cV.push(rng.randf_range(40, 90));
      cUp.push(rng.randf_range(20, 50));
      cL.push(rng.randf_range(0.22, 0.32));
      cT.push(rng.randf() < 0.5 ? S4 : S3);
    }
    xTilt.push(rng.randf_range(-0.08, 0.08));
    for (let j = 0; j < 5; j++) xLen.push(rng.randf());
  }
  const eQ = [], eK = [], eV = [], eL = [], rt = [];
  if (lightning) {
    for (let i = 0; i < n * 16; i++) {
      eQ.push(((i % 16) + rng.randf()) / 16);
      eK.push(rng.randi_range(0, 3));
      eV.push(rng.randf_range(80, 160));
      eL.push(rng.randf_range(0.12, 0.3));
    }
    for (let i = 0; i < RT; i++) rt.push(rng.randf());
  }
  const F = (a) => Float32Array.from(a);
  return {
    spr: F(spr), s_q: F(sQ), s_from: F(sFrom), s_side: F(sSide), s_len: F(sLen), s_life: F(sLife), s_off: F(sOff), s_drift: F(sDrift),
    k_a: F(kA), k_v: F(kV), k_l: F(kL), k_d: F(kD), c_a: F(cA), c_v: F(cV), c_up: F(cUp), c_l: F(cL), c_t: F(cT),
    x_tilt: F(xTilt), x_len: F(xLen), e_q: F(eQ), e_k: Int32Array.from(eK), e_v: F(eV), e_l: F(eL), rt: F(rt),
    lightning, flip: ctx.cos_a < -0.01 ? -1 : 1,
  };
}

function render(buf, p, st, u, ctx) {
  // frame f of a one-shot is sampled at its middle: turn it back into "frame f = f / 30 s" (plus a hair against rounding)
  const t = u * ctx.frames / FPS - 0.5 / FPS + 0.0001;
  const f = floori(t * FPS + 0.5);
  if (String(p.part) === "impact") {
    if (st.lightning) impactLightning(buf, p, st, t, f, ctx);
    else impact(buf, p, st, t, ctx);
  } else {
    body(buf, p, st, t, f, ctx);
  }
  return 1;
}

function body(buf, p, st, t, f, ctx) {
  const flip = st.flip, ox = ctx.ox, oy = ctx.oy;
  const shape = String(p.shape);
  const spinShape = shape === "shuriken";
  const { travel, bury, stick } = p;
  const fadeT = p.fade;
  const k = maxi(1, roundi(ctx.scale));
  const fk = k;
  const spr = st.spr;
  const glow = p.glow, tone = p.glow_tone;
  const n = p.count, ns = p.streaks;
  const { s_q: sQ, s_from: sFrom, s_side: sSide, s_len: sLen, s_life: sLife, s_off: sOff, s_drift: sDrift } = st;
  const rad = p.size;
  let bodyLen = 2 * rad;
  if (!spinShape) {
    let mn = 0;
    for (let j = 0; j < Math.trunc(spr.length / 3); j++) mn = minf(mn, spr[j * 3]);
    bodyLen = (1 - mn) * fk;
  }
  for (let i = 0; i < n; i++) {
    const tm = times(p, i);
    if (t < tm[0]) continue;
    const fly = tm[1] - tm[0];
    const q = minf((t - tm[0]) / fly, 1);
    const yi = oy + tm[2] * q;
    const front = (travel + bury) * q;
    const since = t - tm[0];
    const hitAge = t - tm[1];
    // release whoosh: an arc of wind by the hand (sweeps in 2 frames, fades in 0.15 s)
    if (p.whoosh && since < 0.15) {
      const sweep = minf(since / 0.06, 1);
      const aEnd = -1.9 + 2.3 * sweep;
      const wv = since < 0.04 ? T9 : since < 0.09 ? T8 : T7;
      const wa = since < 0.07 ? 1 : 1 - (since - 0.07) / 0.08;
      const r = 9 * fk;
      const steps = 18;
      for (let j = 0; j <= steps; j++) {
        const a = -1.9 + (aEnd + 1.9) * j / steps;
        if (a < aEnd - 1.2) continue;
        const px = -2 * fk + Math.cos(a) * r;
        const py = 2 * fk + Math.sin(a) * r;
        buf.plot(floori(ox + px * flip), floori(oy + py), wv, wa);
        if (j > Math.trunc(steps / 2)) buf.plot(floori(ox + (px - 1) * flip), floori(oy + py), T7, wa * 0.7);
      }
    }
    // air streaks peel off the head / tail, stay behind, stretch, drift outward and darken
    for (let j = 0; j < ns; j++) {
      const sj = i * ns + j;
      const born = tm[0] + sQ[sj] * fly;
      const age = t - born;
      if (age < 0 || age >= sLife[sj]) continue;
      const kk = age / sLife[sj];
      if (kk > 0.85) continue;
      let x0 = (travel + bury) * sQ[sj];
      let off = sOff[sj];
      if (spinShape) {
        x0 -= rad;
        off += rad - 2;
      } else {
        x0 -= sFrom[sj] * (bodyLen - 2 * fk);
      }
      const ln = sLen[sj] * (0.5 + kk) * fk;
      const y = floori(yi + sSide[sj] * (off + kk * sDrift[sj]) * fk + 0.5);
      const head = kk < 0.2 ? T9 : kk < 0.5 ? T8 : T7;
      const bodyT = kk < 0.3 ? T8 : kk < 0.6 ? T7 : T6;
      const xa = floori(ox + x0 * flip);
      const xb = floori(ox + (x0 - ln * 0.25) * flip);
      const xc = floori(ox + (x0 - ln * 0.7) * flip);
      const xd = floori(ox + (x0 - ln) * flip);
      buf.linePx(xc, y, xd, y, T6, 0.5);
      buf.linePx(xb, y, xc, y, bodyT, 1);
      buf.linePx(xa, y, xb, y, head, 1);
    }
    let visB = 1;
    if (hitAge > stick) {
      visB = 1 - (hitAge - stick) / fadeT;
      if (visB <= 0) continue;
    }
    if (spinShape) {
      shuriken(buf, p, st, t, f, i, ox + (front - rad) * flip, yi, q, hitAge, visB, ctx);
      continue;
    }
    // small eddy behind the tail while flying
    if (q < 1 && q > 0.15) {
      const ex = front - bodyLen - 3 * fk;
      const ea = since * 30 + i;
      for (let j = 0; j < 4; j++) {
        const a = ea + j * 0.5;
        buf.plot(floori(ox + (ex + Math.cos(a) * 1.6 * fk) * flip), floori(yi + 4 * fk + Math.sin(a) * 1.6 * fk), T7, 1 - j * 0.2);
      }
    }
    sprite(buf, p, spr, f, i, ox, front, yi, hitAge, visB, fk, k, flip, shape === "feibiao", travel);
    // glint running along the blade: once mid-flight, once after sticking
    let g = -1;
    if (q > 0.3 && q < 0.6) g = (q - 0.3) / 0.3;
    else if (hitAge > 0.12 && hitAge < 0.32) g = (hitAge - 0.12) / 0.2;
    const blade = shape === "feibiao" ? 9 : 12;
    if (g >= 0) {
      const gx = front - (blade - 1 - g * (blade - 2)) * fk;
      if (!(hitAge >= 0 && gx > travel)) {
        const arm = 1 + roundi(2 * Math.sin(g * PI));
        const cxp = floori(ox + gx * flip);
        const cyp = floori(yi - 1 * fk);
        buf.plot(cxp, cyp, T9, visB);
        for (let a = 1; a <= arm; a++) {
          const v2 = a < arm ? T8 : T7;
          buf.plot(cxp + a, cyp, v2, visB);
          buf.plot(cxp - a, cyp, v2, visB);
          buf.plot(cxp, cyp - a, v2, visB);
          buf.plot(cxp, cyp + a, v2, visB);
        }
        if (glow > 0) buf.glow(cxp + 0.5, cyp + 0.5, 5, glow * 0.25 * Math.sin(g * PI) * visB, tone);
      }
    }
    if (glow > 0 && q < 1) buf.glow(ox + (front - 3 * fk) * flip, yi, 6 * fk, glow * 0.12, tone);
  }
}

// Dart / kunai pixel art (the dart has a red ribbon), written over what is there; once stuck, the buried part is cut,
// the tail quivers a few times and the ribbon droops.
function sprite(buf, p, spr, f, i, ox, front, yi, hitAge, visB, fk, k, flip, ribbon, cut) {
  let shake = 0;
  if (hitAge >= 0) {
    const hf = floori(hitAge * FPS + 0.5);
    if (hf >= 1 && hf <= 4) shake = hf % 2 === 1 ? 1 : -1;
  }
  const w = buf.w, hgt = buf.h, bv = buf.v, ba = buf.a;
  let xa2 = w, ya2 = hgt, xb2 = -1, yb2 = -1;
  let mn = 0;
  for (let j = 0; j < Math.trunc(spr.length / 3); j++) mn = minf(mn, spr[j * 3]);
  const rib = p.ribbon;
  if (ribbon && rib > 0) {
    const lenR = Math.trunc(rib / fk);
    let hang = 0, flap = 1;
    if (hitAge > 0) {
      hang = minf(hitAge / 0.35, 1) * 3;
      flap = maxf(0.25, 1 - hitAge / 0.4);
    }
    let ph = f * 2.3 + i * 1.7;
    if (hitAge > 0) ph = floori(hitAge * FPS / 2) * 1.1 + i * 1.7;
    for (let s = 0; s < lenR; s++) {
      const fs = s + 1;
      const dy = Math.sin(fs * 0.9 - ph) * minf(fs / 3, 1.5) * flap + hang * Math.pow(fs / lenR, 1.5);
      const rx = front + (mn - fs) * fk;
      const ry = yi + (shake + dy) * fk;
      for (let kx = 0; kx < k; kx++) {
        for (let ky = 0; ky < 2 * k; ky++) {
          const px = floori(ox + (rx - kx + 0.5) * flip);
          const py = floori(ry) + ky - k;
          if (s >= lenR - 2 && ky < k && (s + f) % 2 === 0) continue;
          if (px < 0 || py < 0 || px >= w || py >= hgt) continue;
          const idx = py * w + px;
          bv[idx] = ky < k ? T3 : s > Math.trunc(lenR / 2) ? T1 : T2;
          ba[idx] = visB;
          xa2 = mini(xa2, px); ya2 = mini(ya2, py); xb2 = maxi(xb2, px); yb2 = maxi(yb2, py);
        }
      }
    }
  }
  const neck = mn * 0.45;
  for (let j = 0; j < Math.trunc(spr.length / 3); j++) {
    const dx = spr[j * 3], dy2 = spr[j * 3 + 1], tv = spr[j * 3 + 2];
    const wx = front + dx * fk;
    if (hitAge >= 0 && wx > cut) continue;
    const sh = dx < neck ? shake : 0;
    for (let kx = 0; kx < k; kx++) {
      for (let ky = 0; ky < k; ky++) {
        const px = floori(ox + (wx + kx + 0.5) * flip);
        const py = floori(yi + (dy2 + sh) * fk) + ky;
        if (px < 0 || py < 0 || px >= w || py >= hgt) continue;
        const idx = py * w + px;
        bv[idx] = tv;
        ba[idx] = visB;
        xa2 = mini(xa2, px); ya2 = mini(ya2, py); xb2 = maxi(xb2, px); yb2 = maxi(yb2, py);
      }
    }
  }
  if (xb2 >= xa2) buf.touch(xa2, ya2, xb2, yb2);
}

// Shuriken: a four-pointed steel star with a hole. The face turning into the spin is lit, tips and leading edge
// brightest. Lightning: a spinning disc of lightning underneath, fresh strands every frame, sparks flung off the tips.
function shuriken(buf, p, st, t, f, i, cx, cy, q, hitAge, visB, ctx) {
  const flip = st.flip, ox = ctx.ox;
  const rad = p.size;
  const ri = rad * 0.5, rc = ri * 0.7071;
  const travel = p.travel;
  const lightning = st.lightning;
  const glow = p.glow, tone = p.glow_tone;
  const quarter = Math.trunc(p.spin);
  let ang = quarter * PI * 0.5 * q;
  const stuck = hitAge >= 0;
  if (stuck) ang = quarter * PI * 0.5 + 0.18 * Math.exp(-hitAge / 0.08) * Math.cos(hitAge * 70);
  const ca = Math.cos(ang), sa = Math.sin(ang);
  let eR = rad * 0.55;
  if (stuck) eR *= maxf(0, 1 - hitAge / 0.15);
  const whir = !stuck;
  const ext = rad + 2;
  const xa = maxi(floori(cx - ext), 0), xb = mini(ceili(cx + ext), buf.w - 1);
  const ya = maxi(floori(cy - ext), 0), yb = mini(ceili(cy + ext), buf.h - 1);
  if (xa > xb || ya > yb) return;
  const w = buf.w, bv = buf.v, ba = buf.a;
  const cutX = ox + travel * flip;
  for (let y = ya; y <= yb; y++) {
    const ly = y + 0.5 - cy;
    for (let x = xa; x <= xb; x++) {
      const wxp = x + 0.5;
      if (stuck && (wxp - cutX) * flip > 0) continue;
      const lx = (wxp - cx) * flip;
      const r = Math.sqrt(lx * lx + ly * ly);
      if (r > rad + 1) continue;
      const uu = lx * ca + ly * sa;
      const vv = -lx * sa + ly * ca;
      const au = Math.abs(uu), av = Math.abs(vv);
      const along = maxf(au, av), across = minf(au, av);
      const cross = au >= av ? vv * signf(uu) : -uu * signf(vv);
      let hw = 0;
      if (along >= rc) hw = rc * (rad - along) / (rad - rc);
      const inside = r <= ri || (along >= rc && across <= hw);
      let val = -1;
      if (inside && r >= 1.1) {
        const edge = r <= ri ? ri - r : hw - across;
        if (r < 1.9) val = T3;
        else if (along > rad - 1.3 && r > ri) val = cross > 0 ? T9 : T5;
        else if (cross > 0) val = edge < 0.8 ? T5 : T4;
        else val = edge < 0.8 ? T2 : T3;
        if (across < 0.5 && along > ri && along <= rad - 1.3) val = T4;
        if (lightning && !stuck && cross > 0 && edge < 0.8 && r > ri) val = T8;
      } else if (lightning && r <= eR) {
        const th = Math.atan2(ly, lx);
        if (r < 1.8) val = T9;
        else if (r > eR - 1.1) val = T8;
        else {
          const arm = Math.sin(3 * (th - ang * 0.5) - r * 0.85);
          val = arm > 0.65 ? T8 : arm > 0.2 ? T7 : T6;
        }
      } else if (whir && !inside && r > rad - 0.7 && r <= rad + 0.4) {
        const idx0 = y * w + x;
        if (T6 > bv[idx0]) bv[idx0] = T6;
        if (0.4 * visB > ba[idx0]) ba[idx0] = 0.4 * visB;
        continue;
      }
      if (val < 0) continue;
      const idx = y * w + x;
      bv[idx] = val;
      ba[idx] = visB;
    }
  }
  buf.touch(xa, ya, xb, yb);
  if (!lightning) {
    if (glow > 0 && !stuck) buf.glow(cx, cy, rad * 1.6, glow * 0.15, tone);
    return;
  }
  const rt = st.rt;
  let arcs = 3;
  if (stuck) arcs = hitAge < 0.15 ? 3 : hitAge < 0.3 ? 2 : hitAge < 0.45 && f % 2 === 0 ? 1 : 0;
  for (let j = 0; j < arcs; j++) {
    const base = (f * 37 + j * 11 + i * 101) * 7;
    const tip = floori(rt[base & (RT - 1)] * 4);
    const a0 = ang + tip * PI * 0.5 + (rt[(base + 1) & (RT - 1)] - 0.5) * 0.5;
    let lx0 = cx + Math.cos(a0) * (rad - 0.5) * flip;
    let ly0 = cy + Math.sin(a0) * (rad - 0.5);
    let dir = a0 + (rt[(base + 2) & (RT - 1)] - 0.5) * 1.6;
    const seg = 2 + 2 * rt[(base + 3) & (RT - 1)];
    for (let s = 0; s < 3; s++) {
      dir += (rt[(base + 4 + s) & (RT - 1)] - 0.5) * 1.4;
      const px = lx0 + Math.cos(dir) * seg * flip;
      const py = ly0 + Math.sin(dir) * seg;
      buf.linePx(floori(lx0), floori(ly0), floori(px), floori(py), s === 0 ? T9 : T8, visB);
      lx0 = px;
      ly0 = py;
    }
  }
  const { e_q: eQ, e_k: eK, e_v: eV, e_l: eL } = st;
  const tm = times(p, i);
  const fly = tm[1] - tm[0];
  const V = (travel + p.bury - rad) / fly;
  for (let j = 0; j < 16; j++) {
    const ej = i * 16 + j;
    const born = tm[0] + eQ[ej] * fly;
    const age = t - born;
    if (age < 0 || age >= eL[ej]) continue;
    const qb = eQ[ej];
    const ab = quarter * PI * 0.5 * qb + eK[ej] * PI * 0.5;
    const bxl = (travel + p.bury - rad) * qb + Math.cos(ab) * (rad + 1);
    const byl = tm[2] * qb + Math.sin(ab) * (rad + 1);
    const vx = V - Math.sin(ab) * eV[ej];
    const vy = Math.cos(ab) * eV[ej];
    const e = Math.exp(-2.4 * age);
    const px = bxl + vx * (1 - e) / 2.4;
    const py = byl + (vy - 25) * (1 - e) / 2.4 + 25 * age;
    const cvx = vx * e;
    const cvy = (vy - 25) * e + 25;
    const sp = Math.sqrt(cvx * cvx + cvy * cvy);
    const ln = clamp(sp * 0.014, 1, 7);
    const kk = age / eL[ej];
    const hx = ox + px * flip, hy = ctx.oy + py;
    const tx = hx - cvx / maxf(sp, 0.01) * ln * flip;
    const ty = hy - cvy / maxf(sp, 0.01) * ln;
    buf.linePx(floori(tx), floori(ty), floori(hx), floori(hy), kk < 0.5 ? T7 : T6, 1);
    buf.plot(floori(hx), floori(hy), kk < 0.4 ? T9 : T8, 1);
  }
  if (glow > 0) {
    const gk = visB * (!stuck ? 1 : maxf(0, 1 - hitAge / 0.45));
    buf.glow(cx, cy, rad * 3, glow * 0.4 * gk, tone);
    buf.glow(cx, cy, 6, glow * 0.35 * gk, 1);
    buf.glow(cx + Math.cos(ang) * rad * flip, cy + Math.sin(ang) * rad, 5, glow * 0.4 * gk, 1);
    if (!stuck && q > 0.25) {
      buf.glow(cx - 10 * flip, cy, 8, glow * 0.25, tone);
      buf.glow(cx - 20 * flip, cy, 7, glow * 0.15, tone);
    }
  }
}

// Hit spark: a skewed cross + white diamond (frame 1) → longer and thinner (frame 2) → only the long ray burns out (frame 3);
// a cone of sparks sprays along the flight direction; a few chips drop and vanish; a flash of light.
function impact(buf, p, st, t, ctx) {
  const flip = st.flip, ox = ctx.ox, oy = ctx.oy;
  const travel = p.travel;
  const fl = p.flare * ctx.scale;
  const glow = p.glow;
  const n = p.count;
  const { x_tilt: xTilt, x_len: xLen, c_a: cA, c_v: cV, c_up: cUp, c_l: cL, c_t: cT } = st;
  for (let i = 0; i < n; i++) {
    const tm = times(p, i);
    const a = t - tm[1];
    if (a < 0 || a > 0.6) continue;
    const hx = ox + travel * flip;
    const hy = oy + tm[2];
    const tilt = xTilt[i];
    const la = [35 + 4 * xLen[i * 5], 8 + 2 * xLen[i * 5 + 1], 15 + 3 * xLen[i * 5 + 2], 10 + 2 * xLen[i * 5 + 3], 5 + 2 * xLen[i * 5 + 4]];
    const aa = [tilt, PI + tilt, -PI * 0.5 + tilt, PI * 0.5 + tilt, -PI * 0.25 + tilt];
    const wa = [2.2, 2.2, 2.6, 2.3, 1.0];
    const fr = floori(a * FPS + 0.5);
    if (fr <= 2) {
      for (let r = 0; r < 5; r++) {
        if (fr === 2 && r > 0) break;
        const ang = aa[r];
        const ln = la[r] * fl * (fr === 0 ? 1 : fr === 1 ? 1.2 : 1.3);
        const wd = wa[r] * (fr === 0 ? 1 : fr === 1 ? 0.55 : 0.3);
        const from = fr === 0 ? 0 : fr === 1 ? 0.12 : 0.4;
        const c = Math.cos(ang) * flip, s = Math.sin(ang);
        let d = from * ln;
        while (d <= ln) {
          const uu = d / ln;
          const hw = wd * Math.pow(1 - uu, 1.6);
          let col = uu < 0.3 ? S5 : uu < 0.62 ? S4 : uu < 0.88 ? S3 : S2;
          if (fr === 2) col = uu < 0.7 ? S3 : S2;
          buf.plot(floori(hx + c * d), floori(hy + s * d), col, 1);
          let o = 0.5;
          while (o <= hw) {
            const cc = uu < 0.3 && o < 1 ? S4 : S3;
            buf.plot(floori(hx + c * d - s * o), floori(hy + s * d + c * o), cc, 1);
            buf.plot(floori(hx + c * d + s * o), floori(hy + s * d - c * o), cc, 1);
            o += 0.5;
          }
          d += 0.5;
        }
      }
      if (fr <= 1) diamond(buf, floori(hx), floori(hy), fr === 0 ? 4 : 3);
    }
    sparks(buf, p, st, i, a, hx, hy, flip, fl, glow);
    for (let j = 0; j < 4; j++) {
      const cj = i * 4 + j;
      if (a >= cL[cj]) continue;
      const ang3 = cA[cj];
      const vx3 = Math.cos(ang3) * cV[cj] * fl;
      const vy3 = Math.sin(ang3) * cV[cj] * fl - cUp[cj] * fl;
      const e3 = Math.exp(-1.6 * a);
      const px3 = vx3 * (1 - e3) / 1.6;
      const py3 = (vy3 - 300 / 1.6) * (1 - e3) / 1.6 + 300 / 1.6 * a;
      buf.plot(floori(hx + px3 * flip), floori(hy + py3), cT[cj], 1);
    }
    if (glow > 0) {
      const pop = Math.exp(-a / 0.045);
      if (pop > 0.02) {
        buf.glow(hx, hy, 22 * fl, glow * 0.5 * pop, 0.75);
        buf.glow(hx, hy, 7 * fl, glow * 0.25 * pop, 1);
        buf.glow(hx + 13 * fl * flip, hy, 13 * fl, glow * 0.3 * pop, 0.85);
      }
      const fall = maxf(0, 1 - a / 0.18);
      if (fall > 0) buf.glow(hx, hy, 38 * fl, glow * 0.35 * fall * fall, 0.75);
    }
  }
}

// Lightning impact: white diamond + six forked arcs (frame 1), then fewer and shorter each frame; a ring of
// electricity ripples out; strands crawl over the target for 0.4 s; blue-white sparks; a flash that dims slowly.
function impactLightning(buf, p, st, t, f, ctx) {
  const flip = st.flip, ox = ctx.ox, oy = ctx.oy;
  const travel = p.travel;
  const fl = p.flare * ctx.scale;
  const glow = p.glow;
  const n = p.count;
  const rt = st.rt;
  for (let i = 0; i < n; i++) {
    const tm = times(p, i);
    const a = t - tm[1];
    if (a < 0 || a > 0.7) continue;
    const hx = ox + travel * flip;
    const hy = oy + tm[2];
    const fr = floori(a * FPS + 0.5);
    const bolts = fr === 0 ? 6 : fr <= 2 ? 4 : fr <= 4 ? 3 : fr <= 7 && fr % 2 === 0 ? 2 : 0;
    const reach = fr === 0 ? 1 : maxf(0.45, 1 - fr * 0.08);
    for (let j = 0; j < bolts; j++) {
      const base = (f * 53 + j * 19 + i * 131) * 5 + 1000;
      const a0 = rt[base & (RT - 1)] * TAU;
      const ln = (14 + 12 * rt[(base + 1) & (RT - 1)]) * fl * reach;
      let px0 = hx, py0 = hy;
      for (let s = 1; s < 6; s++) {
        const dd = ln * s / 5;
        const jit = (rt[(base + s + 2) & (RT - 1)] - 0.5) * 6 * fl;
        const px = hx + Math.cos(a0) * dd * flip - Math.sin(a0) * jit * flip;
        const py = hy + Math.sin(a0) * dd + Math.cos(a0) * jit;
        buf.linePx(floori(px0), floori(py0), floori(px), floori(py), s <= 2 ? S5 : s <= 4 ? S4 : S3, 1);
        if (s === 3 && rt[(base + 9) & (RT - 1)] < 0.6) {
          const fa = a0 + (rt[(base + 10) & (RT - 1)] - 0.5) * 1.6;
          const fx2 = px + Math.cos(fa) * ln * 0.3 * flip;
          const fy2 = py + Math.sin(fa) * ln * 0.3;
          buf.linePx(floori(px), floori(py), floori(fx2), floori(fy2), S3, 1);
        }
        px0 = px;
        py0 = py;
      }
    }
    if (fr <= 1) diamond(buf, floori(hx), floori(hy), fr === 0 ? 4 : 2);
    if (a < 0.2) {
      const qq = a / 0.2;
      const rr = (4 + 20 * (1 - (1 - qq) * (1 - qq))) * fl;
      const nn = ceili(rr * TAU * 1.2);
      for (let j = 0; j < nn; j++) {
        if (qq > 0.5 && j % 2 === 1) continue;
        const g = j / nn * TAU;
        buf.plot(floori(hx + Math.cos(g) * rr), floori(hy + Math.sin(g) * rr * 0.9), qq < 0.4 ? S4 : S3, 1);
      }
    }
    if (a < 0.4 && fr % 3 !== 2) {
      for (let j = 0; j < 2; j++) {
        const base2 = (f * 29 + j * 13 + i * 71) * 3 + 2000;
        const x1 = hx + (rt[base2 & (RT - 1)] * 16 - 2) * fl * flip;
        const y1 = hy + (rt[(base2 + 1) & (RT - 1)] * 36 - 20) * fl;
        const x2 = hx + (rt[(base2 + 2) & (RT - 1)] * 16 - 2) * fl * flip;
        const y2 = hy + (rt[(base2 + 3) & (RT - 1)] * 36 - 20) * fl;
        let px0 = x1, py0 = y1;
        for (let s = 1; s < 5; s++) {
          let px = x1 + (x2 - x1) * s / 4 + (rt[(base2 + 4 + s) & (RT - 1)] - 0.5) * 4 * fl;
          let py = y1 + (y2 - y1) * s / 4 + (rt[(base2 + 8 + s) & (RT - 1)] - 0.5) * 4 * fl;
          if (s === 4) { px = x2; py = y2; }
          buf.linePx(floori(px0), floori(py0), floori(px), floori(py), j === 0 ? S5 : S4, 1);
          px0 = px;
          py0 = py;
        }
      }
    }
    sparks(buf, p, st, i, a, hx, hy, flip, fl, glow);
    if (glow > 0) {
      const pop = Math.exp(-a / 0.06);
      if (pop > 0.02) {
        buf.glow(hx, hy, 30 * fl, glow * 0.6 * pop, 0.7);
        buf.glow(hx, hy, 8 * fl, glow * 0.35 * pop, 1);
      }
      const fall = maxf(0, 1 - a / 0.4);
      if (fall > 0) buf.glow(hx + 4 * fl * flip, hy - 2 * fl, 26 * fl, glow * 0.3 * fall, 0.65);
    }
  }
}

// White diamond: solid white with a ring one step darker.
function diamond(buf, cx, cy, rr) {
  for (let dy = -rr - 1; dy < rr + 2; dy++) {
    for (let dx = -rr - 1; dx < rr + 2; dx++) {
      const mm = Math.abs(dx) + Math.abs(dy);
      if (mm <= rr) buf.plot(cx + dx, cy + dy, S5, 1);
      else if (mm === rr + 1) buf.plot(cx + dx, cy + dy, S3, 1);
    }
  }
}

// Sparks: drag 2.2/s, gravity only 120 px/s², stretched along their speed, burn out in the air.
function sparks(buf, p, st, i, a, hx, hy, flip, fl, glow) {
  const nsp = p.sparks;
  const { k_a: kA, k_v: kV, k_l: kL, k_d: kD } = st;
  for (let j = 0; j < nsp; j++) {
    const sj = i * nsp + j;
    const age = a - kD[sj];
    if (age < 0 || age >= kL[sj]) continue;
    const kk = age / kL[sj];
    const ang2 = kA[sj];
    const vx = Math.cos(ang2) * kV[sj] * fl;
    const vy = Math.sin(ang2) * kV[sj] * fl - 40 * fl;
    const e = Math.exp(-2.2 * age);
    const g = 120;
    const px = vx * (1 - e) / 2.2;
    const py = (vy - g / 2.2) * (1 - e) / 2.2 + g / 2.2 * age;
    const cvx = vx * e;
    const cvy = (vy - g / 2.2) * e + g / 2.2;
    const sp = Math.sqrt(cvx * cvx + cvy * cvy);
    const ln2 = clamp(sp * 0.03, 1, 6);
    const hx2 = hx + px * flip, hy2 = hy + py;
    const tx = hx2 - cvx / maxf(sp, 0.01) * ln2 * flip;
    const ty = hy2 - cvy / maxf(sp, 0.01) * ln2;
    const head = kk < 0.35 ? S5 : kk < 0.7 ? S4 : S3;
    buf.linePx(floori(tx), floori(ty), floori(hx2), floori(hy2), kk < 0.5 ? S3 : S2, 1);
    buf.plot(floori(hx2), floori(hy2), head, 1);
    if (glow > 0 && kk < 0.6) buf.glow(hx2, hy2, 4, glow * 0.15 * (1 - kk), 0.8);
  }
}

export default { ...schema, prepare, render };
