// Dragon: a golden Chinese dragon made of qi flies along a path (sky dive, spiral dive, rise & dive, wave rush)
// or hovers in place. Scaled body with belly plates, dorsal crest, four clawed legs, and a head with antlers, mane,
// beard, fangs and long whiskers; a qi trail follows the tail and embers fall off the body.

import schema from "../schema/dragon.js?v=b4d6b2eef7";
import {
  f32, PI, TAU, clamp, lerp, minf, maxf, fposmod, smoothstep, degToRad,
  v2, v2add, v2sub, v2mul, v2dist, v2lerp,
} from "../core/math.js?v=b4d6b2eef7";
import * as Noise from "../core/noise.js?v=b4d6b2eef7";

const STEP = 1.0; // arc-length step of the path lookup table (px)
const SPINE_STEP = 2.0; // spine sampling step (px)
// brightness steps (middle of each step of a 6-step palette): outline / dark / gold / light / cream / white
const C_LINE = 0.08, C_DARK = 0.25, C_GOLD = 0.42, C_LIGHT = 0.58, C_CREAM = 0.75, C_WHITE = 0.92;
const V = (pts) => pts.map(([x, y]) => v2(x, y));
// hover pose from tail tip to head (x forward, y down), scaled to the body length in prepare
const HOVER_POSE = V([
  [-0.6, 0.155], [-0.56, 0.126], [-0.512, 0.107], [-0.452, 0.131], [-0.417, 0.179],
  [-0.369, 0.19], [-0.352, 0.143], [-0.352, 0.088], [-0.317, 0.04], [-0.262, 0.036],
  [-0.202, 0.048], [-0.148, 0.088], [-0.095, 0.143], [-0.036, 0.183], [0.017, 0.167],
  [0.036, 0.114], [0.021, 0.06], [0.016, 0.022], [0.03, 0.002], [0.052, 0.006],
]);
const TAIL_START = 0.77; // where the tail starts to taper (t: 0 head → 1 tail tip)
// ---- the head (local units = head size; x forward, y toward the belly; origin where the neck joins)
const HEAD_UPPER = V([
  [-0.06, -0.21], [0.03, -0.32], [0.18, -0.41], [0.35, -0.44], [0.5, -0.38],
  [0.59, -0.29], [0.71, -0.26], [0.85, -0.26], [0.91, -0.32], [1.0, -0.35],
  [1.06, -0.29], [1.09, -0.21], [1.03, -0.15], [0.91, -0.12], [0.65, -0.09],
  [0.44, -0.06], [0.35, 0.06], [0.21, 0.12], [0.0, 0.12],
]);
const HEAD_TOP = V([
  [0.05, -0.31], [0.18, -0.39], [0.34, -0.41], [0.48, -0.36], [0.58, -0.27],
  [0.71, -0.24], [0.85, -0.24], [0.91, -0.3], [1.0, -0.33], [1.05, -0.28],
  [1.07, -0.21], [1.01, -0.23], [0.92, -0.25], [0.85, -0.2], [0.7, -0.19],
  [0.56, -0.22], [0.46, -0.31], [0.34, -0.35], [0.2, -0.33], [0.08, -0.26],
]);
const HEAD_BROW = V([[0.28, -0.33], [0.38, -0.4], [0.5, -0.39], [0.57, -0.31], [0.5, -0.33], [0.38, -0.35]]);
const HEAD_JAW = V([[0.41, -0.06], [0.65, -0.09], [0.91, -0.12], [0.97, -0.09], [0.94, 0.0], [0.76, 0.06], [0.53, 0.09], [0.35, 0.09]]);
const JAW_LIP = V([[0.43, -0.045], [0.65, -0.075], [0.9, -0.105], [0.95, -0.085], [0.9, -0.075], [0.65, -0.05], [0.43, -0.02]]);
const JAW_HINGE = v2(0.41, 0.0);
const MOUTH_TOP = V([[0.43, -0.05], [0.65, -0.085], [0.91, -0.115], [1.0, -0.13]]);
const MOUTH_BOTTOM = V([[0.97, -0.08], [0.91, -0.11], [0.65, -0.08], [0.43, -0.05]]);
const TONGUE = V([[0.48, -0.06], [0.7, -0.1], [0.86, -0.12], [0.92, -0.1], [0.75, -0.08], [0.5, -0.04]]);
const CHEEK_LINE = V([[0.33, -0.22], [0.29, -0.13], [0.33, -0.04]]);
const HEAD_EYE = V([[0.32, -0.26], [0.38, -0.32], [0.47, -0.32], [0.53, -0.27], [0.44, -0.22]]);
const PUPIL = v2(0.46, -0.27);
const FANGS_UP = [
  V([[0.84, -0.12], [0.9, -0.12], [0.87, 0.0]]),
  V([[0.61, -0.09], [0.65, -0.09], [0.63, -0.04]]),
  V([[0.71, -0.1], [0.75, -0.1], [0.73, -0.05]]),
  V([[0.95, -0.13], [0.99, -0.13], [0.97, -0.08]]),
];
const FANGS_DOWN = [
  V([[0.8, -0.08], [0.85, -0.09], [0.83, -0.2]]),
  V([[0.64, -0.07], [0.68, -0.07], [0.66, -0.12]]),
  V([[0.9, -0.09], [0.94, -0.1], [0.93, -0.16]]),
];
const HORN_MAIN = V([[0.22, -0.38], [0.12, -0.58], [-0.04, -0.72], [-0.24, -0.8], [-0.42, -0.8]]);
const HORN_TINES = [V([[0.12, -0.58], [0.2, -0.74], [0.2, -0.86]]), V([[-0.06, -0.72], [-0.04, -0.88], [0.02, -0.98]])];
const WHISKER_UP = V([[1.05, -0.25], [1.09, -0.35], [1.02, -0.44], [0.86, -0.49], [0.68, -0.5], [0.52, -0.56]]);
const WHISKER_DOWN = V([[0.99, -0.15], [1.04, -0.05], [1.0, 0.12], [0.86, 0.26], [0.62, 0.34], [0.36, 0.36], [0.08, 0.46], [-0.2, 0.5]]);
// a lock of hair: [root, angle (0 forward, π back, negative toward the back side), length, root width, bend, end curl]
const MANE_LOCKS = [
  [v2(0.1, -0.34), -2.55, 0.5, 0.24, -0.3, 1.3],
  [v2(0.02, -0.22), -2.85, 0.66, 0.27, -0.2, 1.1],
  [v2(0.0, -0.08), 3.1, 0.72, 0.27, 0.1, 0.9],
  [v2(0.06, 0.04), 2.85, 0.62, 0.25, 0.3, -1.1],
  [v2(0.22, 0.08), 2.45, 0.46, 0.2, 0.3, -1.3],
];
const MANE_ORDER = [2, 1, 3, 0, 4];
const BEARD_LOCKS = [[v2(0.62, 0.07), 2.0, 0.36, 0.14, 0.6, 0.6], [v2(0.47, 0.09), 2.3, 0.44, 0.18, 0.5, 0.8]];
const BROW_LOCK = [v2(0.5, -0.37), -2.75, 0.42, 0.16, 0.5, 0.6];
const CHEEK_LOCKS = [[v2(0.3, -0.1), 3.0, 0.32, 0.12, 0.2, 0.6], [v2(0.33, -0.02), 2.75, 0.3, 0.11, 0.3, -0.7]];
const floori = Math.floor, ceili = Math.ceil;
const mini = (a, b) => (a < b ? a : b), maxi = (a, b) => (a > b ? a : b);

// ---------- path ----------

function pathPoint(p, s) {
  const travel = p.travel;
  switch (String(p.path)) {
    case "hover":
      return catmull(HOVER_POSE, s);
    case "wave":
      return v2(s * travel, -p.arch * Math.sin(PI * s) + p.weave * Math.sin(TAU * 1.25 * s) * (1 - 0.4 * s));
    case "sky_dive": {
      const rise = p.rise, coil = p.coil, drop = p.drop;
      const pts = [
        v2(0, 0), v2(-0.5 * coil, -0.2 * rise), v2(-0.1 * coil, -0.45 * rise),
        v2(-0.6 * coil, -0.72 * rise), v2(0.25 * travel + 0.3 * coil, -rise),
        v2(0.6 * travel + 0.8 * coil, -0.55 * rise), v2(travel, drop),
      ];
      return catmull(pts, s);
    }
  }
  const rise2 = p.rise, drop2 = p.drop;
  const p1 = v2(0.08 * travel, -1.55 * rise2 * 0.3);
  const p2 = v2(0.62 * travel, -1.55 * rise2 * 0.3);
  const p3 = v2(travel, drop2);
  const m = 1 - s;
  return v2add(v2add(v2mul(p1, 3 * m * m * s), v2mul(p2, 3 * m * s * s)), v2mul(p3, s * s * s));
}

// Uniform Catmull-Rom spline through all control points (single precision).
function catmull(pts, s) {
  const n = pts.length - 1;
  const f = clamp(s, 0, 1) * n;
  const i = mini(Math.trunc(f), n - 1);
  const t = f - i;
  const p0 = pts[maxi(i - 1, 0)], p1 = pts[i], p2 = pts[i + 1], p3 = pts[mini(i + 2, n)];
  const t2 = t * t, t3 = t2 * t;
  const a = v2mul(p1, 2);
  const b = v2mul(v2sub(p2, p0), t);
  const c = v2mul(v2sub(v2add(v2sub(v2mul(p0, 2), v2mul(p1, 5)), v2mul(p2, 4)), p3), t2);
  const d = v2mul(v2add(v2sub(v2sub(v2mul(p1, 3), p0), v2mul(p2, 3)), p3), t3);
  return v2mul(v2add(v2add(v2add(a, b), c), d), 0.5);
}

// Spiral dive path (3D: x forward, y up, z toward the camera; on screen = (x, -y + tilt·z)): spiral up around a
// vertical axis, arch over the top, then drop straight down. Returns screen points, depth and the back direction.
function spiral(p) {
  const rise = p.rise;
  const bigR = maxf(p.coil, 4);
  const drop = p.drop, tilt = p.tilt;
  const k = maxi(Math.trunc(p.turns), 1);
  const d = bigR * 0.5;
  const th0 = PI * 0.5, th1 = TAU * k;
  const n1 = 240 * k, n2 = 40, n3 = 120;
  const wx = [], wy = [], wz = [], ux = [], uy = [], uz = [];
  for (let i = 0; i <= n1; i++) {
    const q = i / n1;
    const th = lerp(th0, th1, q);
    const r = d + (bigR - d) * smoothstep(0, 0.25, q);
    wx.push(f32(-d + r * Math.sin(th)));
    wy.push(f32(rise * (0.75 * q + 0.25 * q * q * (3 - 2 * q))));
    wz.push(f32(r * Math.cos(th)));
  }
  for (let i = 0; i <= n1; i++) {
    const a = maxi(i - 1, 0), b = mini(i + 1, n1);
    let tx = wx[b] - wx[a], ty = wy[b] - wy[a], tz = wz[b] - wz[a];
    const tl = maxf(Math.sqrt(tx * tx + ty * ty + tz * tz), 0.0001);
    tx /= tl; ty /= tl; tz /= tl;
    const bx = -ty * tx, by = 1 - ty * ty, bz = -ty * tz;
    const bl = maxf(Math.sqrt(bx * bx + by * by + bz * bz), 0.0001);
    ux.push(f32(bx / bl)); uy.push(f32(by / bl)); uz.push(f32(bz / bl));
  }
  const a0 = Math.atan2(0.75 * rise / (th1 - th0), bigR);
  const rho = d / (1 + Math.sin(a0));
  const x0 = wx[n1], y0 = wy[n1], z0 = wz[n1];
  const cx = x0 + rho * Math.sin(a0), cy = y0 - rho * Math.cos(a0);
  let apex = n1;
  for (let i = 1; i <= n2; i++) {
    const a = lerp(a0, -PI * 0.5, i / n2);
    if (a >= 0) apex = n1 + i;
    wx.push(f32(cx - rho * Math.sin(a))); wy.push(f32(cy + rho * Math.cos(a))); wz.push(z0);
    ux.push(f32(-Math.sin(a))); uy.push(f32(Math.cos(a))); uz.push(0);
  }
  const y1 = wy[wy.length - 1];
  for (let i = 1; i <= n3; i++) {
    const f = i / n3;
    wx.push(0); wy.push(f32(lerp(y1, -drop, f))); wz.push(f32(z0 * (1 - f)));
    ux.push(1); uy.push(0); uz.push(0);
  }
  // twin dragons: rotate the whole path (with its back direction) about the spiral axis, then shift the axis forward
  const ph = degToRad(p.phase), shift = p.axis_shift;
  if (ph !== 0 || shift !== 0) {
    const cp = Math.cos(ph), sp = Math.sin(ph);
    for (let i = 0; i < wx.length; i++) {
      const ax = wx[i] + d, az = wz[i];
      wx[i] = f32(-d + ax * cp - az * sp + shift);
      wz[i] = f32(ax * sp + az * cp);
      const bx = ux[i], bz = uz[i];
      ux[i] = f32(bx * cp - bz * sp);
      uz[i] = f32(bx * sp + bz * cp);
    }
  }
  const pts = [], rx = [], ry = [];
  for (let i = 0; i < wx.length; i++) {
    pts.push(v2(wx[i], -wy[i] + tilt * wz[i]));
    rx.push(ux[i]);
    ry.push(f32(-uy[i] + tilt * uz[i]));
  }
  return { pts, z: wz, rx, ry, rz: uz, apex };
}

// Arc length reached by the head. ease[0] < 0: normal paths (fast at both ends, slower in the middle, then keep the
// impact speed into the end). ease[0] ≥ 0: spiral dive = (apex position on the path, time to apex, dive acceleration).
function headS(u, fly, hang, total, ease) {
  if (ease[0] < 0) {
    if (u <= fly) {
      const x = u / fly;
      return (x + hang * Math.sin(TAU * x) / TAU) * total;
    }
    return total + (u - fly) * (total * (1 + hang) / fly);
  }
  const sa = ease[0], xa = ease[1], k2 = ease[2];
  const x2 = u / fly;
  if (x2 <= xa) {
    const q = x2 / xa;
    return sa * (q + hang * q * (1 - q)) * total;
  }
  if (x2 <= 1) {
    const q2 = (x2 - xa) / (1 - xa);
    return (sa + (1 - sa) * (q2 - k2 * q2 * (1 - q2))) * total;
  }
  return total + (u - fly) * endSpeed(fly, hang, total, ease);
}

function endSpeed(fly, hang, total, ease) {
  if (ease[0] < 0) return total * (1 + hang) / fly;
  return (1 - ease[0]) * (1 + ease[2]) / (1 - ease[1]) * total / fly;
}

function prepare(p, ctx, rng) {
  const path = String(p.path);
  const hover = path === "hover", isSpiral = path === "spiral_dive";
  const length = p.length;
  let dense = [], sz = [], srx = [], sry = [], srz = [], apex = 0;
  if (isSpiral) {
    const sp = spiral(p);
    dense = sp.pts; sz = sp.z; srx = sp.rx; sry = sp.ry; srz = sp.rz; apex = sp.apex;
  } else {
    const n = 720;
    for (let i = 0; i <= n; i++) dense.push(pathPoint(p, i / n));
  }
  const cum = [0];
  for (let i = 1; i < dense.length; i++) cum.push(f32(cum[i - 1] + v2dist(dense[i], dense[i - 1])));
  if (hover) {
    const k = (length + 2) / maxf(cum[cum.length - 1], 0.0001);
    for (let i = 0; i < dense.length; i++) {
      dense[i] = v2mul(dense[i], k);
      cum[i] = f32(cum[i] * k);
    }
  }
  const total = maxf(cum[cum.length - 1], 1);
  const count = Math.trunc(Math.ceil(total / STEP)) + 2;
  const flip = ctx.cos_a < -0.01 ? -1 : 1;
  const px = new Float32Array(count), py = new Float32Array(count);
  const pz = isSpiral ? new Float32Array(count) : new Float32Array(0);
  const prx = isSpiral ? new Float32Array(count) : new Float32Array(0);
  const pry = isSpiral ? new Float32Array(count) : new Float32Array(0);
  const prz = isSpiral ? new Float32Array(count) : new Float32Array(0);
  let j = 0;
  for (let k = 0; k < count; k++) {
    const target = minf(k * STEP, total);
    while (j < cum.length - 2 && cum[j + 1] < target) j += 1;
    const seg = cum[j + 1] - cum[j];
    const f = seg > 0.0001 ? (target - cum[j]) / seg : 0;
    const lp = v2lerp(dense[j], dense[j + 1], f);
    const ly = lp[1] * flip;
    px[k] = ctx.ox + lp[0] * ctx.cos_a - ly * ctx.sin_a;
    py[k] = ctx.oy + lp[0] * ctx.sin_a + ly * ctx.cos_a;
    if (isSpiral) {
      pz[k] = lerp(sz[j], sz[j + 1], f);
      const rlx = lerp(srx[j], srx[j + 1], f);
      const rly = lerp(sry[j], sry[j + 1], f) * flip;
      prx[k] = rlx * ctx.cos_a - rly * ctx.sin_a;
      pry[k] = rlx * ctx.sin_a + rly * ctx.cos_a;
      prz[k] = lerp(srz[j], srz[j + 1], f);
    }
  }
  const tx = new Float32Array(count), ty = new Float32Array(count);
  for (let k = 0; k < count; k++) {
    const a = maxi(k - 2, 0), b = mini(k + 2, count - 1);
    const dx = px[b] - px[a], dy = py[b] - py[a];
    const l = Math.sqrt(dx * dx + dy * dy);
    tx[k] = l > 0.0001 ? dx / l : ctx.cos_a;
    ty[k] = l > 0.0001 ? dy / l : ctx.sin_a;
  }
  const fly = maxf(p.fly_time, 0.01);
  const hang = p.hang;
  let ease = [-1, 0, 0];
  if (isSpiral) {
    const sa = clamp(cum[apex] / total, 0.05, 0.95);
    const xa = clamp(1 - p.dive_time, 0.5, 0.95);
    const k2 = clamp(1 - sa * (1 - hang) * (1 - xa) / (xa * (1 - sa)), -0.95, 0.95);
    ease = [f32(sa), f32(xa), f32(k2)];
  }
  let gone = 1;
  if (isSpiral) gone = fly + (length + 4) / endSpeed(fly, hang, total, ease);
  else if (!hover) gone = fly + (length + 4) * fly / (total * (1 + hang));
  const ex = [], ey = [], eu = [], elife = [], evx = [], evy = [], eph = [];
  for (let i = 0; i < Math.trunc(p.embers); i++) {
    const ub = hover ? rng.randf() : rng.randf_range(0.04, minf(gone, 0.95));
    const tb = rng.randf_range(0.05, 0.95);
    const life = rng.randf_range(0.12, 0.3);
    const ang = rng.randf() * TAU;
    const spd = rng.randf_range(8, 36);
    const vx = Math.cos(ang) * spd, vy = Math.sin(ang) * spd - 28;
    const phase = rng.randf();
    const hs = hover ? total : headS(ub, fly, hang, total, ease);
    const s = hs - tb * length;
    if (s < 0 || s > total) continue;
    const k2 = mini(Math.trunc(s / STEP), count - 2);
    ex.push(px[k2]); ey.push(py[k2]); eu.push(ub); elife.push(life); evx.push(vx); evy.push(vy); eph.push(phase);
  }
  const F = (a) => Float32Array.from(a);
  return {
    px, py, tx, ty, total, flip, gone, ease, rolled: isSpiral, pz, prx, pry, prz,
    noise: Noise.table(ctx.seed, 8, 2),
    ex: F(ex), ey: F(ey), eu: F(eu), elife: F(elife), evx: F(evx), evy: F(evy), eph: F(eph),
  };
}

function render(buf, p, st, u, ctx) {
  const { px, py, tx, ty, total, flip, gone, ease } = st;
  const last = px.length - 2;
  const hover = String(p.path) === "hover";
  const length = p.length;
  const fly = maxf(p.fly_time, 0.01);
  const hang = p.hang;
  const radius = p.thickness * 0.5;
  const headSize = p.head;
  const glow = p.glow, tone = p.glow_tone, ol = p.outline;
  // draw only half (twin dragons are split into back and front layers): 0 whole, 1 far half, 2 near half
  let part = 0;
  if (st.rolled) {
    if (String(p.depth_part) === "back") part = 1;
    else if (String(p.depth_part) === "front") part = 2;
  }
  const hs = hover ? total : headS(u, fly, hang, total, ease);
  const sHead = minf(hs, total);
  const sTail = clamp(hs - length, 0, total);
  const bodyLen = sHead - sTail;
  const trailK = p.trail;
  if (trailK > 0 && !hover && part !== 2) {
    const fade = 1 - smoothstep(gone, 1, u);
    const tlen = trailK * length * (0.4 + 0.6 * clamp(hs / maxf(length, 1), 0, 1));
    if (fade > 0 && tlen > 2) drawTrail(buf, px, py, tx, ty, flip, sTail, maxf(sTail - tlen, 0), radius, u, fade, last);
  }
  if (bodyLen > 0.5) {
    const bob = hover ? radius * 0.25 * Math.sin(TAU * u) : 0;
    const sp = spine(p, st, px, py, tx, ty, flip, hs, sHead, sTail, length, radius, u, last, hover, bob);
    const claws = p.claws;
    if (claws) {
      if (sideOk(part, zAt(sp, 0.19))) drawLeg(buf, sp, 0.19, u, 0, true, false, radius, ol);
      if (sideOk(part, zAt(sp, 0.79))) drawLeg(buf, sp, 0.79, u, 0.5, false, false, radius, ol);
    }
    if (p.crest > 0) drawCrest(buf, sp, p.crest, radius, length, u, ol, part);
    drawBody(buf, p, st, sp, total, hs, radius, ol, part);
    if (claws) {
      if (sideOk(part, zAt(sp, 0.25))) drawLeg(buf, sp, 0.25, u, 0.25, true, true, radius, ol);
      if (sideOk(part, zAt(sp, 0.75))) drawLeg(buf, sp, 0.75, u, 0.75, false, true, radius, ol);
    }
    const sxs = sp.x, sys = sp.y;
    if (hs <= total + headSize * 0.3 && sideOk(part, zAt(sp, -1))) {
      let hflip = flip;
      if (rollAt(sp, 0) < 0) hflip = -flip;
      drawHead(buf, p, sxs[0], sys[0], sp.fx[0], sp.fy[0], hflip, headSize, u, ol, glow, tone);
    }
    if (glow > 0) {
      const srs = sp.r, gzs = sp.z;
      const stp = maxi(Math.trunc(8 / SPINE_STEP), 1);
      for (let i = 0; i < sxs.length; i += stp) {
        if (part === 0 || sideOk(part, gzs[i])) buf.glow(sxs[i], sys[i], srs[i] * 2 + 3, glow * 0.04, tone);
      }
      if (sTail <= 0.5 && !hover && part !== 1) buf.glow(px[0], py[0], radius * 3, glow * 0.4, tone);
    }
  }
  if (part !== 1) drawEmbers(buf, st, u, glow, tone, hover);
  return 1;
}

// When drawing only half: is something at depth z drawn (z < 0 is far = "back")?
const sideOk = (part, z) => part === 0 || ((z < 0) === (part === 1));

// Depth at body parameter t (t < 0 = the head, first spine point); 0 without depth or outside the visible body.
function zAt(sp, t) {
  if (!sp.rolled) return 0;
  const zs = sp.z, ts = sp.t, n = ts.length;
  if (n < 1) return 0;
  if (t < 0) return zs[0];
  if (n < 2 || t < ts[0] || t > ts[n - 1]) return 0;
  const fi = (t - ts[0]) / maxf(ts[n - 1] - ts[0], 0.0001) * (n - 1);
  const i = mini(Math.trunc(fi), n - 2);
  return lerp(zs[i], zs[i + 1], fi - i);
}

// Spine samples from the head to the visible tail end, every SPINE_STEP px.
function spine(p, st, px, py, tx, ty, flip, hs, sHead, sTail, length, radius, u, last, hover, bob) {
  const sway = p.sway, waves = p.waves;
  const phase = TAU * fposmod(p.sway_speed * u, 1);
  const bodyLen = sHead - sTail;
  const n = maxi(Math.trunc(bodyLen / SPINE_STEP), 1) + 1;
  const rolled = st.rolled;
  const { pz, prx, pry, prz } = st;
  const xs = new Float32Array(n), ys = new Float32Array(n), nxs = new Float32Array(n), nys = new Float32Array(n);
  const fxs = new Float32Array(n), fys = new Float32Array(n), rs = new Float32Array(n), ts = new Float32Array(n), ss = new Float32Array(n);
  const zs = new Float32Array(rolled ? n : 0), rxs = new Float32Array(rolled ? n : 0), rys = new Float32Array(rolled ? n : 0), rzs = new Float32Array(rolled ? n : 0);
  for (let i = 0; i < n; i++) {
    const s = sHead - bodyLen * i / (n - 1);
    const fk = s / STEP;
    const k = mini(Math.trunc(fk), last);
    const f = fk - k;
    const x = px[k] + (px[k + 1] - px[k]) * f;
    const y = py[k] + (py[k + 1] - py[k]) * f + bob;
    if (rolled) {
      zs[i] = pz[k] + (pz[k + 1] - pz[k]) * f;
      rxs[i] = prx[k] + (prx[k + 1] - prx[k]) * f;
      rys[i] = pry[k] + (pry[k + 1] - pry[k]) * f;
      rzs[i] = prz[k] + (prz[k + 1] - prz[k]) * f;
    }
    const fx = tx[k], fy = ty[k];
    const nux = fy * flip, nuy = -fx * flip;
    const t = clamp((hs - s) / length, 0, 1);
    let env = smoothstep(0, 0.2, t);
    if (!hover) env *= smoothstep(0, 10, s);
    const off = sway * Math.sin(TAU * waves * t - phase) * env;
    xs[i] = x + nux * off;
    ys[i] = y + nuy * off;
    nxs[i] = nux; nys[i] = nuy; fxs[i] = fx; fys[i] = fy;
    const bulk = 0.76 + 0.24 * Math.exp(-Math.pow((t - 0.2) / 0.1, 2)) + 0.04 * Math.exp(-Math.pow((t - 0.75) / 0.07, 2));
    const xt = clamp((t - TAIL_START) / (1 - TAIL_START), 0, 1);
    const r = radius * bulk * (1 - Math.pow(xt, 1.3));
    rs[i] = maxf(r, 0.6);
    ts[i] = t;
    ss[i] = s;
  }
  return { x: xs, y: ys, nx: nxs, ny: nys, fx: fxs, fy: fys, r: rs, t: ts, s: ss, rolled, z: zs, rx: rxs, ry: rys, rz: rzs };
}

// Which side the back faces at spine point i: 1 normal side view, -1 flipped over, ~0 facing / away from the camera.
function rollAt(sp, i) {
  if (!sp.rolled) return 1;
  return sp.rx[i] * sp.nx[i] + sp.ry[i] * sp.ny[i];
}

// [x, y, back normal x, y, forward x, y, radius, roll] at body parameter t; null outside the visible body.
function bodyAt(sp, t) {
  const ts = sp.t, n = ts.length;
  if (n < 2 || t < ts[0] || t > ts[n - 1]) return null;
  const fi = (t - ts[0]) / maxf(ts[n - 1] - ts[0], 0.0001) * (n - 1);
  const i = mini(Math.trunc(fi), n - 2);
  const f = fi - i;
  const roll = lerp(rollAt(sp, i), rollAt(sp, i + 1), f);
  return [lerp(sp.x[i], sp.x[i + 1], f), lerp(sp.y[i], sp.y[i + 1], f), sp.nx[i], sp.ny[i], sp.fx[i], sp.fy[i], lerp(sp.r[i], sp.r[i + 1], f), roll];
}

// Body: rasterized segment by segment, each pixel keeps only the nearest segment (relative to its radius), so bends
// have no seams; an extra ring of the darkest step is the outline. Belly plates on the belly side, scales elsewhere
// (rows around the body, alternate rows offset by half a scale, a curved dark edge toward the tail).
function drawBody(buf, p, st, sp, total, hs, radius, ol, part = 0) {
  const xs = sp.x, ys = sp.y, rs = sp.r, ss = sp.s;
  const n = xs.length;
  if (n < 2) return;
  const flip = st.flip;
  const noise = st.noise;
  const mask = Noise.MASK, shift = Noise.SHIFT;
  const scalesK = p.scales;
  const g = ol ? 1 : 0;
  const scaleLen = clamp(radius * 0.85, 3, 10);
  const rowAng = clamp(radius * 0.55, 2.8, 6) / radius;
  const edgeW = clamp(1.15 / scaleLen, 0.12, 0.3) * (0.6 + 0.4 * scalesK);
  const litW = edgeW + 0.32;
  const bulge = 0.5;
  const plateLen = maxf(radius * 0.95, 3);
  const sep = clamp(1.15 / plateLen, 0.1, 0.3);
  const belly = -0.28;
  const lineW = minf(1.1 / radius, 0.2);
  const th0 = Math.asin(belly + lineW);
  const px = st.px, py = st.py;
  const kEnd = mini(Math.trunc(total / STEP), px.length - 1);
  const endX = px[kEnd], endY = py[kEnd];
  const endR = radius * 2.4;
  const pouring = hs > total;
  const w = buf.w, h = buf.h;
  let bx0 = w, by0 = h, bx1 = -1, by1 = -1;
  for (let i = 0; i < n; i++) {
    const rr = rs[i] + g + 1;
    bx0 = mini(bx0, floori(xs[i] - rr)); by0 = mini(by0, floori(ys[i] - rr));
    bx1 = maxi(bx1, ceili(xs[i] + rr)); by1 = maxi(by1, ceili(ys[i] + rr));
  }
  bx0 = maxi(bx0, 0); by0 = maxi(by0, 0); bx1 = mini(bx1, w - 1); by1 = mini(by1, h - 1);
  if (bx0 > bx1 || by0 > by1) return;
  const bw = bx1 - bx0 + 1;
  const best = new Float32Array(bw * (by1 - by0 + 1)).fill(9);
  const bestS = new Float32Array(best.length);
  const far = radius * 4 + 4;
  const vnx = new Float32Array(n), vny = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const ia = maxi(i - 1, 0), ib = mini(i + 1, n - 1);
    const fx = xs[ia] - xs[ib], fy = ys[ia] - ys[ib];
    const fl = maxf(Math.sqrt(fx * fx + fy * fy), 0.0001);
    vnx[i] = fy / fl * flip;
    vny[i] = -fx / fl * flip;
  }
  const rolled = sp.rolled;
  const zs = sp.z;
  let vdn = null, vdv = null, bestZ = null;
  if (rolled) {
    vdn = new Float32Array(n);
    vdv = new Float32Array(n);
    for (let i = 0; i < n; i++) {
      vdn[i] = sp.rx[i] * vnx[i] + sp.ry[i] * vny[i];
      vdv[i] = sp.rz[i];
    }
    bestZ = new Float32Array(best.length);
  }
  const bv = buf.v, ba = buf.a;
  for (let i = 0; i < n - 1; i++) {
    const ax = xs[i], ay = ys[i];
    const dx = xs[i + 1] - ax, dy = ys[i + 1] - ay;
    const len2 = dx * dx + dy * dy;
    if (len2 < 0.0001) continue;
    const invLen2 = 1 / len2;
    const nax = vnx[i], nay = vny[i];
    const ndx = vnx[i + 1] - nax, ndy = vny[i + 1] - nay;
    let dna = 1, ddn = 0, dva = 0, ddv = 0, za = 0, dzz = 0;
    if (rolled) {
      dna = vdn[i]; ddn = vdn[i + 1] - dna;
      dva = vdv[i]; ddv = vdv[i + 1] - dva;
      za = zs[i]; dzz = zs[i + 1] - za;
    }
    const ra = rs[i], rb = rs[i + 1];
    const rm = maxf(ra, rb) + g + 0.5;
    const xa = maxi(floori(minf(ax, ax + dx) - rm), bx0), xb = mini(ceili(maxf(ax, ax + dx) + rm), bx1);
    const ya = maxi(floori(minf(ay, ay + dy) - rm), by0), yb = mini(ceili(maxf(ay, ay + dy) + rm), by1);
    if (xa > xb || ya > yb) continue;
    const sa = ss[i], sb = ss[i + 1];
    for (let y = ya; y <= yb; y++) {
      const cy = y + 0.5, row = y * w, brow = (y - by0) * bw - bx0, wy = cy - ay;
      for (let x = xa; x <= xb; x++) {
        const wx = x + 0.5 - ax;
        let f = (wx * dx + wy * dy) * invLen2;
        if (f < 0) f = 0; else if (f > 1) f = 1;
        const ox = wx - dx * f, oy = wy - dy * f;
        const d2 = ox * ox + oy * oy;
        const r = ra + (rb - ra) * f;
        const ro = r + g;
        if (d2 > ro * ro) continue;
        const q = Math.sqrt(d2) / r;
        const sHere = sa + (sb - sa) * f;
        const bi = brow + x;
        const bq = best[bi];
        if (bq < 8) {
          const ds = sHere - bestS[bi];
          if (ds > far || ds < -far) {
            if (!rolled || za + dzz * f <= bestZ[bi] + 0.5) continue;
          } else if (q >= bq) continue;
        }
        best[bi] = q;
        bestS[bi] = sHere;
        if (rolled) bestZ[bi] = za + dzz * f;
        const idx = row + x;
        if (part !== 0 && (za + dzz * f < 0) !== (part === 1)) {
          bv[idx] = 0;
          ba[idx] = 0;
          continue;
        }
        if (pouring) {
          const ex = x + 0.5 - endX, ey = cy - endY;
          const de = Math.sqrt(ex * ex + ey * ey);
          if (de < endR && noise[((y & mask) << shift) | (x & mask)] < (1 - de / endR) * 1.1) {
            bv[idx] = 0;
            ba[idx] = 0;
            continue;
          }
        }
        let val = C_LINE;
        if (q <= 1) {
          let side = (ox * (nax + ndx * f) + oy * (nay + ndy * f)) / r;
          if (rolled) {
            side = side * (dna + ddn * f) + Math.sqrt(maxf(1 - side * side, 0)) * (dva + ddv * f);
            side = clamp(side, -1, 1);
          }
          if (side < belly) {
            const bb = (belly - side) / (1 + belly);
            let c2 = sHere / plateLen + 0.25 * bb * bb;
            c2 -= Math.floor(c2);
            val = c2 < sep || side < -0.86 ? C_LIGHT : C_CREAM;
          } else if (side < belly + lineW) {
            val = C_DARK;
          } else if (scalesK <= 0) {
            val = side > 0.35 ? C_LIGHT : C_GOLD;
          } else if (side > 0.9) {
            val = C_LIGHT;
          } else {
            const vr = (Math.asin(side) - th0) / rowAng;
            const ri = Math.floor(vr);
            const fv = vr - ri;
            const cu = sHere / scaleLen + 0.5 * (ri - 2 * Math.floor(ri * 0.5));
            const e = 2 * fv - 1;
            let fu = cu - bulge * e * e;
            fu -= Math.floor(fu);
            if (fu < edgeW) val = C_DARK;
            else if (fu < litW && side > -0.1) val = C_LIGHT;
            else val = C_GOLD;
          }
        }
        bv[idx] = val;
        ba[idx] = 1;
      }
    }
  }
  buf.touch(bx0, by0, bx1, by1);
}

// Dorsal crest: flame-shaped tufts along the back, big (cream) and small (light gold) alternating,
// swept back and swaying; drawn from tail to head so each tuft overlaps the next.
function drawCrest(buf, sp, k, radius, length, u, ol, part = 0) {
  const gap = maxf(radius * 0.6, 3);
  const count = Math.trunc(length / gap);
  const ph = TAU * fposmod(3 * u, 1);
  for (let m = count - 1; m >= 0; m--) {
    const t = (m + 0.5) * gap / length;
    if (t < 0.06 || t > 0.985) continue;
    const at = bodyAt(sp, t);
    if (!at) continue;
    if (part !== 0 && !sideOk(part, zAt(sp, t))) continue;
    const roll = at[7];
    if (Math.abs(roll) < 0.25) continue;
    const sg = roll > 0 ? 1 : -1;
    const r = at[6];
    const big = m % 2 === 0;
    const env = (1 + 0.5 * Math.exp(-Math.pow((t - 0.15) / 0.09, 2)) + 0.3 * Math.exp(-Math.pow((t - 0.58) / 0.09, 2))) * (1 - 0.4 * smoothstep(0.7, 1, t));
    const hgt = k * env * (big ? 1 : 0.62) * (r * 1.1 + 3) * Math.abs(roll);
    const a = -1.9 + 0.12 * Math.sin(ph - m * 0.8);
    const tuft = lock(v2(0, -r * 0.6), a, hgt, gap * 1.5, -0.5, -0.4, 4);
    part_(buf, xf(tuft, at[0], at[1], at[4], at[5], -at[2] * sg, -at[3] * sg), big ? C_CREAM : C_LIGHT, ol);
  }
}

// A leg: thick upper and lower leg, a tuft behind the elbow / knee, and a clawed foot (three toes forward,
// one short toe back, each toe two segments and a white hooked claw). front = foreleg, near = near side.
function drawLeg(buf, sp, tLeg, u, phase, front, near, radius, ol) {
  const at = bodyAt(sp, tLeg);
  if (!at) return;
  const sg = at[7] < 0 ? -1 : 1;
  const x = at[0], y = at[1];
  const nx = at[2] * sg, ny = at[3] * sg;
  const fx = at[4], fy = at[5];
  const r = maxf(at[6], radius * 0.55);
  const dx = -nx, dy = -ny;
  const swing = 0.3 * Math.sin(TAU * fposmod(2 * u + phase, 1));
  const back = near ? 0 : r * 0.5;
  const sx = x + dx * r * 0.25 - fx * back;
  const sy = y + dy * r * 0.25 - fy * back;
  let ex, ey, wx, wy;
  if (front) {
    const kb = r * (0.45 - 0.35 * swing);
    ex = sx + dx * r * 1.2 - fx * kb;
    ey = sy + dy * r * 1.2 - fy * kb;
    const kf = r * (0.75 + 0.3 * swing);
    wx = ex + fx * kf + dx * r * 0.85;
    wy = ey + fy * kf + dy * r * 0.85;
  } else {
    const kf2 = r * (0.7 + 0.3 * swing);
    ex = sx + dx * r * 1.0 + fx * kf2;
    ey = sy + dy * r * 1.0 + fy * kf2;
    const kb2 = r * (0.35 - 0.25 * swing);
    wx = ex - fx * kb2 + dx * r * 1.05;
    wy = ey - fy * kb2 + dy * r * 1.05;
  }
  const rt0 = maxf(r * (front ? 0.66 : 0.8), 2), rt1 = maxf(r * 0.44, 1.6);
  const rs0 = maxf(r * 0.4, 1.4), rs1 = maxf(r * 0.32, 1.2);
  const tuft = xf(lock(v2(0, 0), PI - 0.3, r * 1.4, r * 0.8, 0.4, 0.8, 6), ex, ey, fx, fy, dx, dy);
  const footA = 0.08 + 0.2 * swing;
  const sole = legDir(fx, fy, dx, dy, footA + PI * 0.5);
  const toeR = maxf(r * 0.18, 0.9), nailR = maxf(r * 0.17, 0.8);
  // [toe root offset along the sole, direction relative to the foot, length factor, hook side]
  const toeDefs = [[0.0, PI - 0.6, 0.5, -1.0], [-1.1, -0.22, 0.8, 1.0], [0.0, 0.0, 1.0, 1.0], [1.1, 0.3, 0.85, 1.0]];
  const feet = [];
  for (const td of toeDefs) {
    const a0 = footA + td[1];
    const lf = td[2], c = td[3];
    const nk = 0.6 + 0.4 * lf;
    const p0 = v2add(v2(wx, wy), v2mul(sole, toeR * td[0]));
    const p1 = v2add(p0, v2mul(legDir(fx, fy, dx, dy, a0), r * 0.58 * lf));
    const p2 = v2add(p1, v2mul(legDir(fx, fy, dx, dy, a0 + c * 0.12), r * 0.48 * lf));
    const p3 = v2add(p2, v2mul(legDir(fx, fy, dx, dy, a0 + c * 0.55), r * 0.3 * nk));
    const p4 = v2add(p3, v2mul(legDir(fx, fy, dx, dy, a0 + c * 1.35), r * 0.28 * nk));
    feet.push([p0, p1, p2, p3, p4]);
  }
  const vLit = near ? C_LIGHT : C_GOLD, vMid = near ? C_GOLD : C_DARK;
  const vClaw = near ? C_WHITE : C_CREAM, vClaw2 = near ? C_CREAM : C_LIGHT;
  if (ol) {
    polySet(buf, tuft, C_LINE, true);
    const mx = sx + (ex - sx) * (near ? 0.5 : 0), my = sy + (ey - sy) * (near ? 0.5 : 0);
    tube(buf, mx, my, ex, ey, lerp(rt0, rt1, near ? 0.5 : 0), rt1, 0, 0, C_LINE, C_LINE, C_LINE, 1);
    tube(buf, ex, ey, wx, wy, rs0, rs1, 0, 0, C_LINE, C_LINE, C_LINE, 1);
  }
  for (const [q0, q1, q2, q3, q4] of feet) {
    if (ol) {
      tube(buf, q0[0], q0[1], q1[0], q1[1], toeR * 0.9, toeR, 0, 0, C_LINE, C_LINE, C_LINE, 1);
      tube(buf, q1[0], q1[1], q2[0], q2[1], toeR * 0.95, toeR * 0.85, 0, 0, C_LINE, C_LINE, C_LINE, 1);
      tube(buf, q2[0], q2[1], q3[0], q3[1], nailR, nailR * 0.6, 0, 0, C_LINE, C_LINE, C_LINE, 1);
      tube(buf, q3[0], q3[1], q4[0], q4[1], nailR * 0.6, -0.5, 0, 0, C_LINE, C_LINE, C_LINE, 1);
    }
    tube(buf, q0[0], q0[1], q1[0], q1[1], toeR * 0.9, toeR, nx, ny, vLit, vMid, C_DARK);
    tube(buf, q1[0], q1[1], q2[0], q2[1], toeR * 0.95, toeR * 0.85, nx, ny, vLit, vMid, C_DARK);
    tube(buf, q2[0], q2[1], q3[0], q3[1], nailR, nailR * 0.6, nx, ny, vClaw, vClaw, vClaw2);
    tube(buf, q3[0], q3[1], q4[0], q4[1], nailR * 0.6, 0.1, nx, ny, vClaw, vClaw, vClaw2);
  }
  polySet(buf, tuft, near ? C_CREAM : C_LIGHT);
  tube(buf, sx, sy, ex, ey, rt0, rt1, nx, ny, vLit, vMid, C_DARK);
  tube(buf, ex, ey, wx, wy, rs0, rs1, nx, ny, vLit, vMid, C_DARK);
}

// Direction in the leg's plane: angle 0 = forward (fx, fy), π/2 = toward the belly (dx, dy).
function legDir(fx, fy, dx, dy, a) {
  const ca = Math.cos(a), sa = Math.sin(a);
  return v2(fx * ca + dx * sa, fy * ca + dy * sa);
}

// Chinese dragon head, drawn back to front: far antler → mane → beard → jaw and mouth → skull → upper fangs → eye
// → brow → nostril → near antler → whiskers.
function drawHead(buf, p, hx, hy, fx, fy, flip, size, u, ol, glow, tone) {
  const dx = -fy * flip, dy = fx * flip;
  const tp = (q) => v2(hx + (fx * q[0] + dx * q[1]) * size, hy + (fy * q[0] + dy * q[1]) * size);
  const to = (local) => local.map(tp);
  const jawOpen = p.jaw * (0.88 + 0.12 * Math.sin(TAU * fposmod(3 * u, 1)));
  const ang = 0.6 * jawOpen;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const rot = (q) => {
    const d = v2sub(q, JAW_HINGE);
    return v2add(JAW_HINGE, v2(d[0] * ca - d[1] * sa, d[0] * sa + d[1] * ca));
  };
  const ph = TAU * fposmod(2 * u, 1);
  const maneK = p.mane, horns = p.horns;
  if (horns) horn(buf, tp, v2(0.1, 0.03), size, -dx, -dy, C_LIGHT, C_GOLD, C_DARK, ol);
  if (maneK > 0) {
    for (const k of MANE_ORDER) {
      const m = MANE_LOCKS[k];
      const a0 = m[1] + 0.08 * Math.sin(ph + k * 1.3);
      const back = k === 1 || k === 2;
      part_(buf, to(lock(m[0], a0, m[2] * maneK, m[3], m[4], m[5], 6)), back ? C_LIGHT : C_CREAM, ol);
      polySet(buf, to(lock(m[0], a0, m[2] * maneK * 0.8, m[3] * 0.3, m[4], m[5], 6)), back ? C_GOLD : C_LIGHT);
    }
    for (let k = 0; k < BEARD_LOCKS.length; k++) {
      const b = BEARD_LOCKS[k];
      const a1 = b[1] + ang + 0.1 * Math.sin(ph + 2 + k);
      const root = rot(b[0]);
      part_(buf, to(lock(root, a1, b[2] * maneK, b[3], b[4], b[5], 5)), k === 0 ? C_LIGHT : C_CREAM, ol);
      polySet(buf, to(lock(root, a1, b[2] * maneK * 0.75, b[3] * 0.3, b[4], b[5], 5)), k === 0 ? C_GOLD : C_LIGHT);
    }
  }
  part_(buf, to(HEAD_JAW.map(rot)), C_GOLD, ol);
  polySet(buf, to(JAW_LIP.map(rot)), C_LIGHT);
  if (jawOpen > 0.04) {
    polySet(buf, to([...MOUTH_TOP, ...MOUTH_BOTTOM.map(rot)]), C_LINE);
    polySet(buf, to(TONGUE.map(rot)), C_DARK);
    for (const fang of FANGS_DOWN) polySet(buf, to(fang.map(rot)), C_WHITE);
  }
  part_(buf, to(HEAD_UPPER), C_GOLD, ol);
  polySet(buf, to(HEAD_TOP), C_LIGHT);
  polySet(buf, to(HEAD_BROW), C_CREAM);
  lineSet(buf, to(CHEEK_LINE), 0.55, C_DARK);
  if (maneK > 0) {
    for (let k = 0; k < CHEEK_LOCKS.length; k++) {
      const cl = CHEEK_LOCKS[k];
      const lk = lock(cl[0], cl[1] + 0.08 * Math.sin(ph + 1 + k), cl[2] * (0.5 + 0.5 * maneK), cl[3], cl[4], cl[5], 4);
      part_(buf, to(lk), k === 0 ? C_CREAM : C_LIGHT, ol);
    }
  }
  if (jawOpen > 0.04) for (const fang2 of FANGS_UP) polySet(buf, to(fang2), C_WHITE);
  part_(buf, to(HEAD_EYE), C_WHITE, ol);
  const pupil = tp(PUPIL);
  discSet(buf, pupil[0], pupil[1], maxf(size * 0.04, 0.8), C_LINE);
  if (maneK > 0) {
    const bl = BROW_LOCK;
    const lk = lock(bl[0], bl[1] + 0.08 * Math.sin(ph), bl[2] * (0.5 + 0.5 * maneK), bl[3], bl[4], bl[5], 5);
    part_(buf, to(lk), C_CREAM, ol);
  }
  const nose = tp(v2(1.0, -0.27));
  discSet(buf, nose[0], nose[1], maxf(size * 0.03, 0.7), C_LINE);
  if (horns) horn(buf, tp, v2(0, 0), size, -dx, -dy, C_CREAM, C_LIGHT, C_GOLD, ol);
  if (glow > 0) {
    const c = tp(v2(0.5, -0.15));
    buf.glow(c[0], c[1], size * 0.8, glow * 0.03, tone);
  }
  const whisk = p.whiskers;
  if (whisk > 0) {
    for (let k = 0; k < 2; k++) {
      const ctrl = k === 0 ? WHISKER_UP : WHISKER_DOWN;
      const base = ctrl[0];
      const line = [];
      const segs = 16;
      for (let i = 0; i <= segs; i++) {
        const a3 = i / segs;
        const q3 = v2add(base, v2mul(v2sub(catmull(ctrl, a3), base), whisk));
        const wave = 0.06 * Math.sin(TAU * (a3 * 1.3 - fposmod(2 * u, 1)) + k * 1.7) * a3;
        line.push(v2add(q3, v2(0, wave)));
      }
      const pts = to(line);
      lineSet(buf, pts.map((q2) => v2add(q2, [0, 1])), 0.55, C_DARK);
      lineSet(buf, pts, 0.55, C_CREAM);
    }
  }
}

// Antler: the beam sweeps back and up from the brow with two tines; outline first, then fill (lit on the back side).
function horn(buf, tp, offset, size, lx, ly, vLit, vMid, vDark, ol) {
  const r0 = maxf(size * 0.075, 1);
  const segs = [];
  const nm = HORN_MAIN.length;
  for (let i = 0; i < nm - 1; i++) {
    const a = tp(v2add(HORN_MAIN[i], offset)), b = tp(v2add(HORN_MAIN[i + 1], offset));
    segs.push([a, b, r0 * (1 - 0.5 * i / (nm - 1)), r0 * (1 - 0.5 * (i + 1) / (nm - 1))]);
  }
  for (const tine of HORN_TINES) {
    for (let i = 0; i < tine.length - 1; i++) {
      const a2 = tp(v2add(tine[i], offset)), b2 = tp(v2add(tine[i + 1], offset));
      segs.push([a2, b2, maxf(r0 * (0.65 - 0.2 * i), 0.5), maxf(r0 * (0.45 - 0.2 * i), 0.5)]);
    }
  }
  if (ol) for (const [a3, b3, s0, s1] of segs) tube(buf, a3[0], a3[1], b3[0], b3[1], s0, s1, 0, 0, C_LINE, C_LINE, C_LINE, 1);
  for (const [a4, b4, s0, s1] of segs) tube(buf, a4[0], a4[1], b4[0], b4[1], s0, s1, lx, ly, vLit, vMid, vDark);
}

// A flame-shaped lock of hair: the center line leaves root at angle ang and bends segment by segment, width tapering
// from `width` to a point. Local coordinates; returns a polygon (one side root → tip, the other side back).
function lock(root, ang, length, width, bend, curl, nseg) {
  const cx = [root[0]], cy = [root[1]];
  const seg = length / nseg;
  let a = ang, x = root[0], y = root[1];
  for (let k = 0; k < nseg; k++) {
    const f = (k + 1) / nseg;
    a += (bend + curl * f * f * 2) / nseg;
    x += Math.cos(a) * seg;
    y += Math.sin(a) * seg;
    cx.push(f32(x));
    cy.push(f32(y));
  }
  const left = [], right = [];
  for (let k = 0; k <= nseg; k++) {
    const k0 = maxi(k - 1, 0), k1 = mini(k + 1, nseg);
    const tx = cx[k1] - cx[k0], ty = cy[k1] - cy[k0];
    const l = maxf(Math.sqrt(tx * tx + ty * ty), 0.0001);
    const fk = k / nseg;
    const half = width * 0.5 * Math.pow(1 - fk, 0.75);
    left.push(v2(cx[k] - ty / l * half, cy[k] + tx / l * half));
    right.push(v2(cx[k] + ty / l * half, cy[k] - tx / l * half));
  }
  right.reverse();
  return left.concat(right);
}

// local (x along (fx, fy), y along (dx, dy), pixels) → canvas
function xf(local, ox, oy, fx, fy, dx, dy) {
  return local.map((q) => v2(ox + fx * q[0] + dx * q[1], oy + fy * q[0] + dy * q[1]));
}

// A part: an outline one pixel outward in the darkest step, then the fill.
function part_(buf, poly, val, ol) {
  if (ol) polySet(buf, poly, C_LINE, true);
  polySet(buf, poly, val);
}

// Polygon fill written over what is there, sampled at pixel centers; grow = true expands it by one pixel (outline).
function polySet(buf, pts, val, grow = false) {
  const n = pts.length;
  if (n < 3) return;
  let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity;
  for (const pt of pts) {
    minY = minf(minY, pt[1]); maxY = maxf(maxY, pt[1]);
    minX = minf(minX, pt[0]); maxX = maxf(maxX, pt[0]);
  }
  const g = grow ? 1 : 0;
  const w = buf.w;
  const ya = maxi(floori(minY) - g, 0), yb = mini(ceili(maxY) + g, buf.h - 1);
  if (ya > yb) return;
  const bv = buf.v, ba = buf.a;
  const xs = [];
  let drew = false;
  for (let y = ya; y <= yb; y++) {
    const row = y * w;
    for (let dyy = -g; dyy <= g; dyy++) {
      const sy = y - dyy + 0.5;
      const ext = dyy === 0 ? g : 0;
      xs.length = 0;
      for (let k = 0; k < n; k++) {
        const p0 = pts[k], p1 = pts[(k + 1) % n];
        if ((p0[1] <= sy && p1[1] > sy) || (p1[1] <= sy && p0[1] > sy)) xs.push(f32(p0[0] + (sy - p0[1]) / (p1[1] - p0[1]) * (p1[0] - p0[0])));
      }
      if (xs.length < 2) continue;
      xs.sort((a, b) => a - b);
      for (let k2 = 0; k2 + 1 < xs.length; k2 += 2) {
        const xa = maxi(ceili(xs[k2] - 0.5) - ext, 0), xb = mini(floori(xs[k2 + 1] - 0.5) + ext, w - 1);
        for (let x = xa; x <= xb; x++) {
          bv[row + x] = val;
          ba[row + x] = 1;
        }
        if (xb >= xa) drew = true;
      }
    }
  }
  if (drew) buf.touch(maxi(floori(minX) - g, 0), ya, mini(ceili(maxX) + g, w - 1), yb);
}

// A tube (written over) from a to b, radius r0 → r1, lit side v_lit, middle v_mid, dark side v_dark;
// grow > 0 thickens it and fills only v_mid (outline).
function tube(buf, ax, ay, bx, by, r0, r1, lx, ly, vLit, vMid, vDark, grow = 0) {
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
  const shade = grow <= 0 && (lx !== 0 || ly !== 0);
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
      let val = vMid;
      if (shade) {
        const side = (qx * lx + qy * ly) / maxf(rr, 0.5);
        if (side > 0.3) val = vLit;
        else if (side < -0.45) val = vDark;
      }
      bv[row + x] = val;
      ba[row + x] = 1;
      drew = true;
    }
  }
  if (drew) buf.touch(xa, ya, xb, yb);
}

function lineSet(buf, pts, r, val, grow = 0) {
  for (let i = 0; i < pts.length - 1; i++) tube(buf, pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], r, r, 0, 0, val, val, val, grow);
}

// Small solid disc written over (pupils, nostrils).
function discSet(buf, cx, cy, r, val) {
  const xa = maxi(floori(cx - r), 0), xb = mini(ceili(cx + r), buf.w - 1);
  const ya = maxi(floori(cy - r), 0), yb = mini(ceili(cy + r), buf.h - 1);
  if (xa > xb || ya > yb) return;
  const w = buf.w, bv = buf.v, ba = buf.a, r2 = r * r;
  for (let y = ya; y <= yb; y++) {
    const dy = y + 0.5 - cy;
    for (let x = xa; x <= xb; x++) {
      const dx = x + 0.5 - cx;
      if (dx * dx + dy * dy <= r2) { bv[y * w + x] = val; ba[y * w + x] = 1; }
    }
  }
  buf.touch(xa, ya, xb, yb);
}

// Qi trail: two thin strands spiralling around the path behind the tail, older parts darker and fainter.
function drawTrail(buf, px, py, tx, ty, flip, sNew, sOld, radius, u, fade, last) {
  const span = sNew - sOld;
  if (span < 1) return;
  const step = 2;
  const n = Math.trunc(span / step);
  const phase = TAU * fposmod(2 * u, 1);
  for (let strand = 0; strand < 2; strand++) {
    const sign = strand === 0 ? 1 : -1;
    let prev = [0, 0];
    for (let i = 0; i <= n; i++) {
      const s = sNew - i * step;
      const k = mini(Math.trunc(s / STEP), last);
      const nux = ty[k] * flip, nuy = -tx[k] * flip;
      const age = i / maxf(n, 1);
      const off = sign * (radius * 0.6 + 1.5) * Math.sin(TAU * s / 30 - phase + sign * 0.8) * (1 - 0.5 * age);
      const cur = v2(px[k] + nux * off, py[k] + nuy * off);
      if (i > 0) {
        const val = 0.7 - 0.3 * age;
        buf.capsule(prev[0], prev[1], cur[0], cur[1], 0.5, 0.5, val, val, (1 - age) * fade);
      }
      prev = cur;
    }
  }
}

// Embers falling off the body: spawn positions computed in prepare, drifting with time, flickering before they die.
function drawEmbers(buf, st, u, glow, tone, hover) {
  const { ex, ey, eu, elife, evx, evy, eph } = st;
  for (let i = 0; i < ex.length; i++) {
    const age = hover ? fposmod(u - eu[i], 1) : u - eu[i];
    const life = elife[i];
    if (age < 0 || age > life) continue;
    const a = age / life;
    if (a > 0.5 && fposmod(eph[i] + a * 5, 1) < 0.3) continue;
    const x = ex[i] + evx[i] * age, y = ey[i] + evy[i] * age;
    buf.plot(floori(x), floori(y), 1 - 0.35 * a, 1);
    if (glow > 0) buf.glow(x, y, 3, glow * 0.12 * (1 - a), tone);
  }
}

export default { ...schema, prepare, render };
