// Lightning lunge: lightning gathers in one hand (charge), the caster dashes forward trailing bolts, strikes with the palm
// (a thunderclap: bolts burst out and stab into the ground), and the target is electrified for a while.
// Two layers per effect: the lightning (main palette, 8 steps) and the dust / smoke (accent palette).
// Techniques follow pixelfx and Sprite Fusion's open-source effects (both MIT); see NOTICE.md.

import schema from "../schema/lightning_thrust.js?v=4f7e1c7b79";
import {
  f32, PI, TAU, clamp, minf, maxf, roundi, posmod, smoothstep,
  v2, v2add, v2sub, v2mul, v2div, v2len, v2dist, v2lerp,
} from "../core/math.js?v=4f7e1c7b79";

const FPS = 30.0;
// mid value of each of the 8 steps of the main palette: V0 deep violet … V4 electric blue … V7 white
const V2 = 0.3125, V3 = 0.4375, V4 = 0.5625, V5 = 0.6875, V6 = 0.8125, V7 = 0.9375;
const RT = 8192;
// brightness of an arc during the frames it lives: strike, flicker, strike again, fade
const FL = [1.0, 0.7, 0.95, 0.55, 0.85, 0.45, 0.7, 0.35];
const LOOP_N = 48; // frames in the charge loop (hold mode)
const floori = Math.floor, ceili = Math.ceil;
const mini = (a, b) => (a < b ? a : b), maxi = (a, b) => (a > b ? a : b);
const signf = (x) => (x > 0 ? 1 : x < 0 ? -1 : 0);
const M = RT - 1;

function prepare(p, ctx, rng) {
  const rt = new Float32Array(RT);
  for (let i = 0; i < RT; i++) rt[i] = rng.randf();
  const hold = String(p.mode) === "hold";
  const power = p.power;
  const aF0 = [], aLen = [], aTh0 = [], aTh1 = [], aL = [], aW = [];
  const nCharge = hold ? LOOP_N : maxi(1, roundi(p.charge_end * FPS));
  let f = 1;
  while (f < nCharge - (hold ? 0 : 2)) {
    const ramp = hold ? 1 : f / nCharge;
    const cnt = maxi(1, roundi((1 + 2 * ramp) * power + rng.randf() * 0.8));
    for (let j = 0; j < cnt; j++) {
      const th = rng.randf() * TAU;
      aF0.push(f + j * rng.randi_range(0, 2));
      aLen.push(rng.randi_range(3, 7));
      aTh0.push(th);
      aTh1.push(th + rng.randf_range(-0.6, 0.6));
      aL.push(rng.randf_range(18, 26 + 14 * ramp) * (0.8 + 0.2 * power));
      const r = rng.randf();
      aW.push(r < 0.3 ? rng.randf_range(1.05, 1.35) : r < 0.7 ? rng.randf_range(0.6, 0.9) : rng.randf_range(0.3, 0.45));
    }
    f += rng.randi_range(4, 7);
  }
  // points on the target's outline (a rounded box: |x/hw|^4 + |y/hh|^4 = 1, relative to the body center)
  const edge = [];
  const hw = p.body_w, hh = p.body_h * 0.5;
  for (let i = 0; i < 128; i++) {
    const a = i / 128 * TAU;
    const c = Math.cos(a), s = Math.sin(a);
    edge.push(v2(hw * signf(c) * Math.sqrt(Math.abs(c)), hh * signf(s) * Math.sqrt(Math.abs(s))));
  }
  const hA = [], hV = [], hL = [];
  for (let i = 0; i < 22; i++) {
    hA.push(i < 16 ? rng.randf_range(-1.0, 0.7) : rng.randf_range(2.4, 3.9));
    hV.push(rng.randf_range(70, 160));
    hL.push(rng.randf_range(0.25, 0.5));
  }
  const jE = [], jA = [], jV = [], jL = [];
  for (let i = 0; i < 27; i++) {
    jE.push(rng.randi_range(0, 127));
    jA.push(rng.randf_range(-0.7, 0.7));
    jV.push(rng.randf_range(60, 140));
    jL.push(rng.randf_range(0.18, 0.4));
  }
  const dQ = [], dA = [], dV = [], dL = [];
  for (let i = 0; i < 10; i++) {
    dQ.push((i + rng.randf()) / 10);
    dA.push(rng.randf_range(-2.8, -2.0));
    dV.push(rng.randf_range(60, 140));
    dL.push(rng.randf_range(0.15, 0.35));
  }
  const uX = [], uVx = [], uVy = [], uR = [], uL = [];
  for (let i = 0; i < 19; i++) {
    uX.push(rng.randf_range(-3, 6));
    uVx.push(rng.randf_range(25, 70));
    uVy.push(rng.randf_range(-26, -8));
    uR.push(rng.randf_range(2.5, 5));
    uL.push(rng.randf_range(0.4, 0.7));
  }
  const F = (a) => Float32Array.from(a), I = (a) => Int32Array.from(a);
  return {
    rt, hold, a_f0: I(aF0), a_len: I(aLen), a_th0: F(aTh0), a_th1: F(aTh1), a_l: F(aL), a_w: F(aW), n_charge: nCharge,
    edge, h_a: F(hA), h_v: F(hV), h_l: F(hL), j_e: I(jE), j_a: F(jA), j_v: F(jV), j_l: F(jL),
    d_q: F(dQ), d_a: F(dA), d_v: F(dV), d_l: F(dL), u_x: F(uX), u_vx: F(uVx), u_vy: F(uVy), u_r: F(uR), u_l: F(uL),
    flip: ctx.cos_a < -0.01 ? -1 : 1,
  };
}

function render(buf, p, st, u, ctx) {
  let t = 0, f = 0;
  if (st.hold) {
    f = posmod(roundi(u * ctx.frames), ctx.frames);
    t = f / FPS;
  } else {
    t = u * ctx.frames / FPS - 0.5 / FPS + 0.0001;
    f = floori(t * FPS + 0.5);
  }
  if (String(p.part) === "dust") dust(buf, p, st, t, f, ctx);
  else bolt(buf, p, st, t, f, ctx);
  return 1;
}

// ---------- positions (local: x forward, y down, relative to the origin) ----------

// Where the hand is: on the charging hand; moving with the feet during the dash; at the palm after the strike.
function hand(p, t) {
  const hx = p.hand_x, hy = p.hand_y;
  if (String(p.mode) === "hold") return v2(hx, -hy);
  const ce = p.charge_end, de = p.dash_end, th = p.hit, dash = p.dash;
  const run = v2(hx + 4, -hy - 3);
  if (t < ce) return v2(hx, -hy);
  if (t < de) {
    const q = (t - ce) / maxf(de - ce, 0.001);
    return v2add(v2(dash * q, 0), run);
  }
  const palm = v2(dash + p.palm_x, -p.palm_y);
  if (t < th) return v2lerp(v2add(v2(dash, 0), run), palm, (t - de) / maxf(th - de, 0.001));
  return palm;
}

// local → canvas
const toWorld = (ctx, flip, v) => v2(ctx.ox + v[0] * flip, ctx.oy + v[1]);
const dirv = (a, flip) => v2(Math.cos(a) * flip, Math.sin(a));

// ---------- lightning ----------

function bolt(buf, p, st, t, f, ctx) {
  const rt = st.rt, flip = st.flip, hold = st.hold;
  const glow = p.glow, tone = p.glow_tone;
  const ce = p.charge_end, th = p.hit;
  const hd = hand(p, t);
  const hw = toWorld(ctx, flip, hd);
  if (hold || t < ce + 0.05) {
    const ramp = hold ? 1 : clamp(t / maxf(ce, 0.01), 0, 1);
    chargeArcs(buf, p, st, f, hw, ramp, ctx, flip);
  }
  const dashing = !hold && t >= ce && t < th;
  if (hold || t < th + 0.35) {
    const ramp2 = hold ? 1 : clamp(t / maxf(ce, 0.01), 0, 1);
    const after = hold ? 0 : maxf(0, t - th);
    handLightning(buf, p, st, f, hw, ramp2, flip, dashing, after, glow, tone);
  }
  if (hold) return;
  const de = p.dash_end, dash = p.dash;
  if (dashing) {
    tails(buf, p, st, t, f, ctx, flip, glow, tone);
  } else if (t >= th && t < th + 0.3) {
    const age = t - th;
    const fh = floori(th * FPS + 0.5) - 1;
    const ntails = p.tails;
    for (let k = 0; k < mini(3, ntails); k++) {
      const paths = [];
      tailPath(p, st, th - 1 / FPS, fh, k, ntails, ctx, flip, paths);
      if (!paths.length) continue;
      const pts = paths[0][0];
      const a = 1 - age / 0.3;
      for (let i = 0; i < pts.length - 1; i++) {
        buf.linePx(floori(pts[i][0]), floori(pts[i][1]), floori(pts[i + 1][0]), floori(pts[i + 1][1]), age < 0.12 ? V3 : V2, a);
      }
    }
  }
  if (t >= ce && t < th + 0.35) {
    // scorch line on the ground where the feet passed, with a few thin strands crawling on it
    const feetNow = dash * clamp((t - ce) / maxf(de - ce, 0.001), 0, 1);
    for (let x = 2; x <= feetNow; x++) {
      const tp = ce + x / maxf(dash, 1) * (de - ce);
      const age2 = t - tp;
      if (age2 < 0.35) {
        const val = age2 < 0.08 ? V5 : age2 < 0.2 ? V4 : V3;
        const g = toWorld(ctx, flip, v2(x, 0));
        buf.plot(floori(g[0]), floori(g[1]) - 1, val, 1 - age2 / 0.35 * 0.6);
        if ((x + f) % 7 === 0 && age2 < 0.12) buf.plot(floori(g[0]), floori(g[1]) - 2, V6, 1);
      }
    }
    for (let j = 0; j < 2; j++) {
      const key = (f * 23 + j * 7) * 13 + 30000;
      const tq = t - 0.05 - 0.2 * rt[key & M];
      if (tq < ce) continue;
      const fx0 = dash * clamp((tq - ce) / maxf(de - ce, 0.001), 0, 1);
      if (fx0 < 4) continue;
      const ln = 6 + 10 * rt[(key + 1) & M];
      const paths3 = [];
      zig(rt, key, toWorld(ctx, flip, v2(fx0, -1.5)), toWorld(ctx, flip, v2(fx0 - ln, -1 - 2 * rt[(key + 2) & M])), 0.45, 0.3, 1, 1, paths3);
      crackle(buf, paths3, 0.6, glow * 0.3, tone);
    }
    const { d_q: dQ, d_a: dA, d_v: dV, d_l: dL } = st;
    for (let i = 0; i < dQ.length; i++) {
      const born = ce + dQ[i] * (de - ce);
      const age3 = t - born;
      if (age3 < 0 || age3 >= dL[i]) continue;
      sparkAt(buf, ctx, flip, dash * dQ[i], -1, Math.cos(dA[i]) * dV[i], Math.sin(dA[i]) * dV[i], age3, 1 - age3 / dL[i], 2.4, 200);
    }
  }
  if (t >= th) {
    thunderclap(buf, p, st, t, f, ctx, flip);
    electrified(buf, p, st, t, f, ctx, flip);
  }
}

// Lightning on the hand: a flickering white core, a bundle of arcs darting out (thick, medium and thin mixed),
// and a few curved arcs looping around the hand. While dashing most arcs sweep backwards.
function handLightning(buf, p, st, f, hw, ramp, flip, dashing, after, glow, tone) {
  const rt = st.rt;
  const power = p.power;
  const fade = 1 - after / 0.35;
  if (fade <= 0) return;
  let n = roundi(Math.trunc(p.bundle) * (0.35 + 0.65 * ramp) * fade);
  if (dashing) n = maxi(n - 2, 3);
  for (let j = 0; j < n; j++) {
    const key = (f * 41 + j * 13) * 17 + 20000;
    let a = rt[key & M] * TAU;
    if (dashing) a = PI + (rt[key & M] - 0.5) * 2.2;
    const r = rt[(key + 1) & M];
    const w = r < 0.2 ? 1.1 : r < 0.55 ? 0.7 : 0.36;
    let ln = (8 + 13 * rt[(key + 2) & M]) * (0.7 + 0.3 * ramp) * (0.85 + 0.15 * power);
    if (w < 0.5) ln *= 1.3;
    const from = v2add(hw, v2((rt[(key + 3) & M] - 0.5) * 3, (rt[(key + 4) & M] - 0.5) * 3));
    const to = v2add(from, v2mul(dirv(a, flip), ln));
    const paths = [];
    zig(rt, key, from, to, 0.42, 0.55, 1, 0, paths);
    const kk = ((f + j) % 3 !== 0 ? 0.95 : 0.7) * fade;
    boltW(buf, paths, kk, w, 0.8, false, glow * 0.5, tone);
  }
  const loops = !dashing ? 3 : 2;
  for (let j = 0; j < loops; j++) {
    const key2 = (f * 29 + j * 31) * 11 + 24000;
    const a0 = rt[key2 & M] * TAU;
    const span = 1.2 + 1.4 * rt[(key2 + 1) & M];
    const rr = 3 + 3 * rt[(key2 + 2) & M];
    const bow = 4 + 5 * rt[(key2 + 3) & M];
    const pa = v2add(hw, v2mul(dirv(a0, flip), rr));
    const pb = v2add(hw, v2mul(dirv(a0 + span, flip), rr));
    const mid = v2add(hw, v2mul(dirv(a0 + span * 0.5, flip), rr + bow));
    const paths2 = [];
    zig(rt, key2, pa, mid, 0.3, 0.2, 1, 1, paths2);
    zig(rt, key2 + 99, mid, pb, 0.3, 0.2, 1, 1, paths2);
    boltW(buf, paths2, 0.85 * fade, j > 0 ? 0.5 : 0.8, 0, false, glow * 0.4, tone);
  }
  const core = 1.2 + 0.6 * ((f * 7) % 3) / 2;
  disc(buf, hw[0], hw[1], core + 1.3, V5, fade);
  disc(buf, hw[0], hw[1], core, V7, fade);
  if (glow > 0) {
    const flick = 0.8 + 0.2 * rt[(f * 3 + 7) & M];
    buf.glow(hw[0], hw[1], 18 * (0.6 + 0.4 * ramp), glow * 0.55 * flick * fade, tone);
    buf.glow(hw[0], hw[1], 5, glow * 0.45 * fade, 1);
  }
}

// Dash trail: a sheaf of bolts behind the hand; bolt k links to an earlier hand position, fanning up / down.
function tails(buf, p, st, t, f, ctx, flip, glow, tone) {
  const ntails = p.tails;
  for (let k = 0; k < ntails; k++) {
    const paths = [];
    tailPath(p, st, t, f, k, ntails, ctx, flip, paths);
    if (!paths.length) continue;
    const w = 1.3 - 0.9 * k / maxf(ntails - 1, 1);
    boltW(buf, paths, (f + k) % 4 !== 0 ? 0.9 : 0.7, w, 0.55, false, glow, tone);
  }
  const rt = st.rt;
  const hd = hand(p, t);
  for (let j = 0; j < 2; j++) {
    const key = (f * 17 + j * 5) * 19 + 26000;
    if (rt[key & M] < 0.35) continue;
    const back = 14 + 22 * rt[(key + 1) & M];
    const g = v2(hd[0] - back, -1);
    if (g[0] < 0) continue;
    const paths2 = [];
    zig(rt, key, toWorld(ctx, flip, hd), toWorld(ctx, flip, g), 0.3, 0.5, 1, 0, paths2);
    boltW(buf, paths2, 0.8, j === 0 ? 0.6 : 0.4, 0.5, false, glow * 0.6, tone);
  }
}

function tailPath(p, st, t, f, k, ntails, ctx, flip, out) {
  const rt = st.rt;
  const ce = p.charge_end;
  const hd = hand(p, t);
  const dt = 0.05 + 0.035 * k;
  const back = hand(p, maxf(ce, t - dt));
  if (hd[0] - back[0] < 6) back[0] = f32(hd[0] - 6 - 4 * k);
  const side = k % 2 === 1 ? -1 : 1;
  const spread = (1.5 + 3.5 * k) * side;
  const key = (f * 59 + k * 23) * 7 + 28000;
  const end = v2add(back, v2(-4 * rt[key & M], spread + (rt[(key + 1) & M] - 0.5) * 4));
  if (end[1] > -1) end[1] = -1;
  const from = v2add(hd, v2(0, (rt[(key + 2) & M] - 0.5) * 2));
  zig(rt, key, toWorld(ctx, flip, from), toWorld(ctx, flip, end), 0.26, k < 3 ? 0.45 : 0.2, 1, 0, out);
}

// Long charge arcs: each lives a few frames (brightness FL), various thicknesses; arcs reaching below the ground
// strike it instead (a bright spot where they land, a splash of sparks).
function chargeArcs(buf, p, st, f, hw, ramp, ctx, flip) {
  const rt = st.rt, hold = st.hold;
  const { a_f0: aF0, a_len: aLen, a_th0: aTh0, a_th1: aTh1, a_l: aL, a_w: aW } = st;
  const glow = p.glow, tone = p.glow_tone;
  const floorY = ctx.oy - 1;
  for (let i = 0; i < aF0.length; i++) {
    const age = hold ? posmod(f - aF0[i], LOOP_N) : f - aF0[i];
    if (age < 0 || age >= aLen[i]) continue;
    const q = age / maxf(aLen[i] - 1, 1);
    const ang = aTh0[i] + (aTh1[i] - aTh0[i]) * (1 - (1 - q) * (1 - q));
    const a = v2add(hw, v2mul(dirv(ang, flip), 1.5));
    const ln = aL[i] * (age === 0 ? 0.75 : 1);
    let b = v2add(a, v2mul(dirv(ang, flip), ln));
    let zap = false;
    if (b[1] > floorY) {
      const k = (floorY - a[1]) / maxf(b[1] - a[1], 0.001);
      b = v2lerp(a, b, clamp(k, 0, 1));
      b[1] = f32(floorY);
      zap = true;
    }
    const paths = [];
    zig(rt, (i * 977 + f * 131) * 3, a, b, 0.32, 0.75, 1, 0, paths);
    const kk = FL[mini(age, FL.length - 1)];
    boltW(buf, paths, kk, aW[i], !zap ? 0.6 : 0.3, false, glow * 0.8, tone);
    if (zap && age < 4) {
      const fx = floori(b[0]), fy = floori(floorY);
      for (let dx = -3; dx < 4; dx++) buf.plot(fx + dx, fy, Math.abs(dx) < 2 ? V5 : V3, 1);
      buf.plot(fx, fy - 1, V7, 1);
      if (glow > 0) buf.glow(b[0], floorY, 12, glow * 0.5 * kk, tone, 0.4);
      for (let j = 0; j < 5; j++) {
        const key = (i * 53 + j * 11) * 5;
        const sa = -PI * 0.5 + (rt[key & M] - 0.5) * 2.4;
        const sv = 50 + 110 * rt[(key + 1) & M];
        const life = 0.25 + 0.25 * rt[(key + 2) & M];
        const sage = age / FPS;
        if (sage < life) sparkAt(buf, ctx, flip, (b[0] - ctx.ox) * flip, -1, Math.cos(sa) * sv, Math.sin(sa) * sv, sage, 1 - sage / life, 2.2, 260);
      }
    }
  }
}

// Strike: the bolts turn white for one frame and burst out in seven forks of different widths, three of them
// stabbing the ground by the target's feet; a white diamond in the palm; a flattened shock ring; blue-white sparks.
function thunderclap(buf, p, st, t, f, ctx, flip) {
  const rt = st.rt;
  const glow = p.glow, tone = p.glow_tone, power = p.power, th = p.hit;
  const age = t - th;
  const fr = floori(age * FPS + 0.5);
  const palm = hand(p, th);
  const pw = toWorld(ctx, flip, palm);
  const tx = p.target;
  const ws = [1.45, 1.1, 0.8, 1.25, 0.9, 0.6, 0.45];
  if (fr <= 7) {
    const n = fr <= 1 ? 7 : fr <= 3 ? 5 : 3;
    const kk = [1.0, 0.95, 0.75, 0.9, 0.6, 0.75, 0.45, 0.4][fr];
    for (let j = 0; j < n; j++) {
      const key = (f * 61 + j * 17) * 11 + 9000;
      const paths = [];
      if (j < 3) {
        const gx = tx + (j - 1) * 14 + (rt[key & M] - 0.5) * 10;
        zig(rt, key, pw, toWorld(ctx, flip, v2(gx, -1)), 0.22, 0.55, 1, 0, paths);
      } else {
        let a = -PI * 0.5 + (j - 3) * 0.9 + (rt[key & M] - 0.5) * 0.8;
        if (j >= 5) a = (rt[(key + 3) & M] - 0.5) * 1.4;
        const ln = (30 + 18 * rt[(key + 1) & M]) * (fr <= 1 ? 1 : 0.75) * (0.85 + 0.15 * power);
        zig(rt, key, pw, v2add(pw, v2mul(dirv(a, flip), ln)), 0.32, 0.7, 1, 0, paths);
      }
      boltW(buf, paths, kk, ws[j], 0.55, fr === 0, glow, tone);
    }
    if (fr <= 3) {
      for (let j = 0; j < 6; j++) {
        const key2 = (f * 43 + j * 29) * 3 + 32000;
        const a2 = rt[key2 & M] * TAU;
        const paths2 = [];
        zig(rt, key2, pw, v2add(pw, v2mul(dirv(a2, flip), 10 + 14 * rt[(key2 + 1) & M])), 0.45, 0.4, 1, 1, paths2);
        crackle(buf, paths2, 0.8, glow * 0.3, tone);
      }
    }
    if (fr <= 1) {
      const rr = fr === 0 ? 5 : 3;
      const cx = floori(pw[0]), cy = floori(pw[1]);
      for (let dy = -rr - 1; dy < rr + 2; dy++) {
        for (let dx = -rr - 1; dx < rr + 2; dx++) {
          const mm = Math.abs(dx) + Math.abs(dy);
          if (mm <= rr) buf.plot(cx + dx, cy + dy, V7, 1);
          else if (mm === rr + 1) buf.plot(cx + dx, cy + dy, V5, 1);
        }
      }
    }
  }
  if (age < 0.4) {
    const q = age / 0.4;
    const e = 1 - (1 - q) * (1 - q);
    const rr2 = 8 + 52 * e;
    const n2 = ceili(rr2 * TAU * 1.2);
    const gc = toWorld(ctx, flip, v2(tx, 0));
    for (let j = 0; j < n2; j++) {
      if (q > 0.5 && j % 2 === 1) continue;
      const g = j / n2 * TAU;
      const x = floori(gc[0] + Math.cos(g) * rr2);
      const y = floori(gc[1] - 1 + Math.sin(g) * rr2 * 0.28);
      const val = q < 0.15 ? V7 : q < 0.35 ? V6 : q < 0.6 ? V5 : V3;
      buf.plot(x, y, val, 1);
      if (q < 0.3) buf.plot(x, y - 1, V4, 1);
    }
  }
  const { h_a: hA, h_v: hV, h_l: hL } = st;
  for (let i = 0; i < hA.length; i++) {
    if (age >= hL[i]) continue;
    sparkAt(buf, ctx, flip, palm[0], palm[1], Math.cos(hA[i]) * hV[i], Math.sin(hA[i]) * hV[i], age, 1 - age / hL[i], 2.4, 120);
  }
  if (glow > 0) {
    const pop = Math.exp(-age / 0.07);
    if (pop > 0.02) {
      buf.glow(pw[0], pw[1], 44, glow * 0.9 * pop, tone);
      buf.glow(pw[0], pw[1], 12, glow * 0.5 * pop, 1);
    }
    const fall = maxf(0, 1 - age / 0.5);
    if (fall > 0) {
      const gc2 = toWorld(ctx, flip, v2(tx, 0));
      buf.glow(gc2[0], gc2[1], 46, glow * 0.35 * fall, tone, 0.3);
    }
  }
}

// Electrified: arcs crawl over the target and jump between points on its outline (redrawn every two frames),
// with a jolt now and then (more arcs, a ring of sparks, a big flash) and discharges into the ground.
function electrified(buf, p, st, t, f, ctx, flip) {
  const rt = st.rt;
  const glow = p.glow, tone = p.glow_tone, th = p.hit, shock = p.shock;
  const age = t - th;
  if (age >= shock || shock <= 0) return;
  const tx = p.target, bh = p.body_h;
  const center = v2(tx, -6 - bh * 0.5);
  const edge = st.edge;
  const fade = 1 - smoothstep(shock - 0.3, shock, age);
  let jolt = -1, joltK = 0;
  const js = [0.1, 0.45, 0.8];
  for (let j = 0; j < 3; j++) {
    const ja = age - js[j];
    if (ja >= 0 && ja < 3 / FPS) { jolt = j; joltK = 1 - ja * FPS / 3; }
  }
  const half = f >> 1;
  const n = 2 + (jolt >= 0 ? 2 : rt[(half * 13 + 5) & M] < 0.5 ? 1 : 0);
  for (let i = 0; i < n; i++) {
    const key = (half * 97 + i * 31) * 7 + 12000;
    if (rt[(key + 6) & M] > fade + 0.15) continue;
    const ia = floori(rt[key & M] * 128) & 127;
    const pa = v2add(center, edge[ia]);
    const ang = rt[(key + 1) & M] * TAU;
    const d = 6 + 8 * rt[(key + 2) & M];
    let pb = v2add(pa, v2mul(v2(Math.cos(ang), Math.sin(ang)), d));
    for (let k2 = 0; k2 < 10; k2++) {
      const ic = floori(rt[(key + 10 + k2) & M] * 128) & 127;
      const pc = v2add(center, edge[ic]);
      if (v2dist(pc, pb) < 5 && v2dist(pc, pa) > 4) pb = pc;
    }
    const kk = (f % 2 === 1 ? 0.75 : 0.95) * (0.6 + 0.4 * rt[(key + 3) & M]) * maxf(fade, 0.3);
    const paths = [];
    zig(rt, key + f, toWorld(ctx, flip, pa), toWorld(ctx, flip, pb), 0.42, 0.35, 1, 0, paths);
    if (i === 0 && (jolt >= 0 || rt[(key + 7) & M] < 0.3)) boltW(buf, paths, kk, 0.8, 0.3, false, glow * 0.5, tone);
    else crackle(buf, paths, kk, glow * 0.5, tone);
  }
  const gk = (f * 19 + 3) & M;
  if (rt[gk] < (jolt >= 0 ? 0.9 : 0.35) * fade) {
    const sgn = rt[(gk + 1) & M] < 0.5 ? 1 : -1;
    const x0 = tx + sgn * (3 + 5 * rt[(gk + 2) & M]);
    const paths2 = [];
    zig(rt, gk * 3 + 1, toWorld(ctx, flip, v2(x0, -1.5)), toWorld(ctx, flip, v2(x0 + sgn * (5 + 7 * rt[(gk + 3) & M]), -0.5)), 0.45, 0.3, 1, 0, paths2);
    crackle(buf, paths2, 0.7, glow * 0.4, tone);
  }
  const { j_e: jE, j_a: jA, j_v: jV, j_l: jL } = st;
  for (let j = 0; j < 3; j++) {
    const ja2 = age - js[j];
    if (ja2 < 0) continue;
    for (let i = 0; i < 9; i++) {
      const si = j * 9 + i;
      if (ja2 >= jL[si]) continue;
      const e = edge[jE[si]];
      const out = Math.atan2(e[1], e[0]) + jA[si];
      const o = v2add(center, e);
      sparkAt(buf, ctx, flip, o[0], o[1], Math.cos(out) * jV[si], Math.sin(out) * jV[si] - 20, ja2, 1 - ja2 / jL[si], 2.2, 160);
    }
  }
  if (glow > 0) {
    const c = toWorld(ctx, flip, center);
    buf.glow(c[0], c[1], 26, glow * (0.5 * joltK + 0.15 * fade), tone);
    buf.glow(c[0], ctx.oy - 2, 20, glow * 0.18 * fade, tone, 0.4);
  }
}

// ---------- dust and smoke (accent palette) ----------

function dust(buf, p, st, t, f, ctx) {
  const flip = st.flip, hold = st.hold;
  const { u_x: uX, u_vx: uVx, u_vy: uVy, u_r: uR, u_l: uL, a_f0: aF0, a_th0: aTh0, a_l: aL } = st;
  const hd = v2(p.hand_x, -p.hand_y);
  const ce = p.charge_end;
  for (let i = 0; i < aF0.length; i++) {
    const b = v2add(hd, v2mul(v2(Math.cos(aTh0[i]), Math.sin(aTh0[i])), 1.5 + aL[i]));
    if (b[1] < -1) continue;
    const k = (-1 - hd[1]) / maxf(b[1] - hd[1], 0.001);
    const gx = hd[0] + (b[0] - hd[0]) * clamp(k, 0, 1);
    const age = (hold ? posmod(f - aF0[i], LOOP_N) : f - aF0[i]) / FPS;
    if (age < 0.05 || age > 0.75 || (!hold && aF0[i] / FPS > ce)) continue;
    const q = (age - 0.05) / 0.7;
    buf.puff(ctx.ox + gx * flip, ctx.oy - 2 - q * 10, 1.5 + q * 2.5, 0.55 - 0.25 * q, 0.5 * (1 - q), 0.5);
  }
  if (hold) return;
  const de = p.dash_end, th = p.hit, dash = p.dash, tx = p.target;
  for (let i = 0; i < 19; i++) {
    let born = ce, x0 = uX[i], dir = -1;
    if (i >= 8 && i < 13) { born = de; x0 = dash + uX[i]; dir = 1; }
    else if (i >= 13) { born = th; x0 = tx + uX[i] * 2; dir = i % 2 === 0 ? 1 : -1; }
    const age = t - born;
    if (age < 0 || age >= uL[i]) continue;
    const q = age / uL[i];
    const e = 1 - Math.exp(-3 * age);
    const x = x0 + dir * uVx[i] * e / 3 * (i >= 13 ? 1.6 : 1);
    const y = -1.5 + uVy[i] * e / 3 * (i >= 13 ? 0.5 : 1);
    const r = uR[i] * (0.7 + 0.8 * q);
    buf.puff(ctx.ox + x * flip, ctx.oy + y - r * 0.5, r, 0.65 - 0.3 * q, 0.55 * (1 - q * q), 0.5);
  }
}

// ---------- drawing helpers ----------

// A bolt: midpoint displacement into a jagged line (segments ~3 px) that forks and thins along the way.
// Appends [points, width] entries to out.
function zig(rt, key, a, b, jag, forks, w, depth, out) {
  const length = v2dist(a, b);
  let pts = [a, b];
  let off = length * jag;
  let k = key;
  const targetN = 2 + length / 3;
  while (pts.length < targetN) {
    const nxt = [pts[0]];
    for (let i = 0; i < pts.length - 1; i++) {
      const pa = pts[i], pb = pts[i + 1];
      const d = v2sub(pb, pa);
      const l = maxf(v2len(d), 1);
      const o = (rt[k & M] * 2 - 1) * off;
      k += 7;
      nxt.push(v2add(v2mul(v2add(pa, pb), 0.5), v2mul(v2div([-d[1], d[0]], l), o)));
      nxt.push(pb);
    }
    pts = nxt;
    off *= 0.52;
  }
  out.push([pts, w]);
  if (depth < 2 && forks > 0) {
    const n = pts.length;
    for (let i = 2; i < n - 3; i++) {
      k += 13;
      if (rt[k & M] < forks / (1 + depth) / maxf(4, n / 6)) {
        const pa2 = pts[i], pb2 = pts[mini(n - 1, i + 3)];
        const sgn = rt[(k + 1) & M] < 0.5 ? 1 : -1;
        const ang = Math.atan2(pb2[1] - pa2[1], pb2[0] - pa2[0]) + sgn * (0.35 + 0.55 * rt[(k + 2) & M]);
        const fl = (length - i / n * length) * (0.25 + 0.3 * rt[(k + 3) & M]);
        zig(rt, k * 31 + 5, pa2, v2add(pa2, v2mul(v2(Math.cos(ang), Math.sin(ang)), fl)), jag * 1.1, forks, w * 0.55, depth + 1, out);
      }
    }
  }
}

// A bolt with weight: thick ones are drawn as halo / body / white core, thin ones as a single bright line.
// taper = how much it thins outward; k = brightness (forks skipped below 0.5); hero = the strike frame, all white.
function boltW(buf, paths, k, weight, taper, hero, glow, tone) {
  if (k <= 0.02) return;
  const halo = hero ? V3 : V2;
  for (const [pts, pw] of paths) {
    const trunk = pw >= 1;
    if (!trunk && k < 0.5) continue;
    let total = 0;
    for (let i = 0; i < pts.length - 1; i++) total += v2dist(pts[i], pts[i + 1]);
    total = maxf(total, 1);
    let run = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const l = maxf(1, v2dist(a, b));
      for (let d = 0; d <= l; d += 1) {
        const pt = v2lerp(a, b, d / l);
        const e = weight * pw * (1 - taper * (run + d) / total);
        if (e >= 0.5) {
          disc(buf, pt[0], pt[1], 0.6 + 1.5 * e, halo, e > 0.75 ? 1 : 0.6);
          disc(buf, pt[0], pt[1], 0.2 + 1 * e, trunk ? (hero ? V7 : V5) : (hero ? V6 : V4), 1);
          if (trunk && k > 0.3) buf.plot(floori(pt[0]), floori(pt[1]), V7, 1);
        } else {
          buf.plot(floori(pt[0]), floori(pt[1]), k > 0.6 && e > 0.3 ? V7 : V6, 1);
        }
      }
      run += l;
      if (glow > 0 && i % 4 === 0) {
        const e2 = weight * pw;
        buf.glow(a[0], a[1], 4 + 7 * e2, glow * 0.45 * k * minf(e2, 1), tone);
      }
    }
  }
}

// Thin crackle: a 1-pixel core (white when bright), a 1-pixel body beside it, a dotted halo when bright.
function crackle(buf, paths, k, glow, tone) {
  if (k <= 0.02) return;
  for (const [pts, w] of paths) {
    const thick = w >= 1;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const l = maxf(1, v2dist(a, b));
      for (let d = 0; d <= l; d += 1) {
        const pt = v2lerp(a, b, d / l);
        const x = floori(pt[0]), y = floori(pt[1]);
        if (k > 0.45 && thick) {
          const ha = minf(1, (k - 0.45) * 1.6);
          buf.plot(x + 1, y, V3, ha);
          buf.plot(x - 1, y, V3, ha);
          buf.plot(x, y + 1, V3, ha);
          buf.plot(x, y - 1, V3, ha);
        }
        if (k > 0.25 && (thick || w > 0.4)) {
          buf.plot(x + 1, y, V5, 1);
          buf.plot(x, y + 1, V5, 1);
        }
        buf.plot(x, y, thick && k > 0.3 ? V7 : V6, 1);
      }
      if (glow > 0 && i % 3 === 0) buf.glow(a[0], a[1], (thick ? 9 : 5) * (0.5 + k * 0.5), glow * k * w, tone);
    }
  }
}

function disc(buf, x, y, r, val, alpha) {
  if (r <= 0.5) {
    buf.plot(floori(x), floori(y), val, alpha);
    return;
  }
  const r2 = r * r;
  for (let py = floori(y - r); py <= ceili(y + r); py++) {
    const dy = py + 0.5 - y;
    for (let px = floori(x - r); px <= ceili(x + r); px++) {
      const dx = px + 0.5 - x;
      if (dx * dx + dy * dy <= r2) buf.plot(px, py, val, alpha);
    }
  }
}

// One spark from (x0, y0) (local) with velocity (vx, vy), drag kd, gravity g, after age seconds;
// stretched along its speed, bright head, dark tail, dies when it reaches the ground.
function sparkAt(buf, ctx, flip, x0, y0, vx, vy, age, k, kd, g) {
  const e = Math.exp(-kd * age);
  const x = x0 + vx * (1 - e) / kd;
  const y = y0 + (vy - g / kd) * (1 - e) / kd + g / kd * age;
  if (y > -0.5) return;
  const cvx = vx * e;
  const cvy = (vy - g / kd) * e + g / kd;
  const sp = maxf(Math.sqrt(cvx * cvx + cvy * cvy), 1);
  const ux = cvx / sp, uy = cvy / sp;
  const head = k > 0.6 ? V7 : k > 0.3 ? V6 : V5;
  const ln = minf(8, 1 + sp * 0.022);
  const hx = ctx.ox + x * flip, hy = ctx.oy + y;
  buf.linePx(floori(hx - ux * ln * flip), floori(hy - uy * ln), floori(hx - ux * ln * 0.4 * flip), floori(hy - uy * ln * 0.4), k > 0.5 ? head : V4, 1);
  buf.linePx(floori(hx - ux * ln * 0.45 * flip), floori(hy - uy * ln * 0.45), floori(hx), floori(hy), head, 1);
  buf.glow(hx, hy, 3, 0.3 * k, 0.75);
}

export default { ...schema, prepare, render };
