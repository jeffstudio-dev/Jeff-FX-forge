// Analytic particles: position, size and brightness of every particle are closed-form functions of time,
// so any frame can be evaluated on its own. Units are pixels; time is the layer's local time u (0..1).
// Speed = pixels travelled over the whole layer without drag. Gravity always points down the screen.

import { f32, TAU, PI, clamp, lerp, smoothstep, fposmod, roundi, minf, maxf, degToRad, v2fromAngle, v2lerp, v2add, v2mul } from "./math.js?v=b4d6b2eef7";
import * as Font from "./pixel_font.js?v=b4d6b2eef7";

export const SHAPE_OPTIONS = [
  ["pixel", "像素点", "Pixel"], ["square", "方块", "Square"], ["disc", "圆点", "Disc"], ["plus", "十字", "Plus"],
  ["diamond", "菱形", "Diamond"], ["star", "四角星", "Star"], ["streak", "拖影线", "Streak"], ["shard", "碎片", "Shard"],
  ["puff", "烟团", "Puff"], ["smoke", "烟雾（三团）", "Smoke"],
];
export const EMIT_SHAPE_OPTIONS = [
  ["point", "一个点", "Point"], ["circle", "圆形区域", "Circle"], ["ring", "圆环上", "Ring"], ["line", "一条横线", "Line"],
  ["box", "矩形区域", "Box"], ["heart", "心形图案", "Heart"], ["star", "五角星图案", "Star"], ["smile", "笑脸图案", "Smile"],
  ["text", "文字", "Text"],
];
export const EMIT_MODE_OPTIONS = [["burst", "一次爆发", "Burst"], ["stream", "持续发射", "Stream"]];
export const FLOW_OPTIONS = [["out", "向外飞散", "Outward"], ["gather", "向中心汇聚", "Gather"]];

export const Shape = { PIXEL: 0, SQUARE: 1, DISC: 2, PLUS: 3, DIAMOND: 4, STAR: 5, STREAK: 6, SHARD: 7, PUFF: 8, SMOKE: 9 };
const SHAPE_IDS = ["pixel", "square", "disc", "plus", "diamond", "star", "streak", "shard", "puff", "smoke"];
const SEGS = 4;
const REST_DRAG = 7.0;

export const shapeIndex = (id) => Math.max(SHAPE_IDS.indexOf(id), 0);

const get = (cfg, key, def) => (Object.prototype.hasOwnProperty.call(cfg, key) ? cfg[key] : def);

// Build the particle table (see the cfg keys used below). Returns typed arrays:
// x y (spawn offset), vx vy (initial velocity), t0 (birth time), life, size, bright, rot, spin, phase.
export function spawn(cfg, rng) {
  const count = cfg.count;
  const emitShape = cfg.emit_shape;
  const radius = cfg.emit_radius;
  const center = cfg.angle;
  const spread = degToRad(cfg.spread);
  const full = spread >= TAU - 0.01;
  const speed = cfg.speed, speedRnd = cfg.speed_random;
  const life = cfg.life, lifeRnd = cfg.life_random;
  const stream = cfg.emit_mode === "stream";
  const emitTime = cfg.emit_time;
  const size = cfg.size, sizeRnd = cfg.size_random;
  const spin = cfg.spin;
  const mirror = get(cfg, "mirror", false);
  const squash = get(cfg, "squash", 1.0);
  const sphere = get(cfg, "sphere", false);
  const emitRise = get(cfg, "emit_rise", 0.0);
  const pattern = emitShape === "heart" || emitShape === "star" || emitShape === "smile";
  const letters = emitShape === "text" ? Font.points(String(get(cfg, "text", ""))) : [];
  const t = {};
  for (const key of ["x", "y", "vx", "vy", "t0", "life", "size", "bright", "rot", "spin", "phase"]) t[key] = new Float32Array(count);
  const { x: xs, y: ys, vx: vxs, vy: vys, t0: t0s, life: lifes, size: sizes, bright: brights, rot: rots, spin: spins, phase: phases } = t;
  const order = new Int32Array(count);
  for (let i = 0; i < count; i++) order[i] = i;
  if (stream) {
    for (let i = count - 1; i > 0; i--) {
      const j = rng.randi_range(0, i);
      const tmp = order[i]; order[i] = order[j]; order[j] = tmp;
    }
  }
  for (let i = 0; i < count; i++) {
    const k = (i + rng.randf()) / count;
    const ka = stream ? (order[i] + rng.randf()) / count : k;
    let ang = !full ? center + (ka - 0.5) * spread : center + ka * TAU;
    let px = 0, py = 0;
    switch (emitShape) {
      case "circle": {
        const rr = radius * Math.sqrt(rng.randf());
        px = Math.cos(ang) * rr; py = Math.sin(ang) * rr;
        break;
      }
      case "ring":
        px = Math.cos(ang) * radius; py = Math.sin(ang) * radius;
        break;
      case "line": {
        const lx = (rng.randf() * 2 - 1) * radius;
        px = -Math.sin(center) * lx; py = Math.cos(center) * lx;
        ang = center + (rng.randf() - 0.5) * spread;
        break;
      }
      case "box":
        px = (rng.randf() * 2 - 1) * radius;
        py = (rng.randf() - 0.5) * get(cfg, "emit_height", radius * 2);
        ang = center + (rng.randf() - 0.5) * spread;
        break;
    }
    let sp = speed * (1 - speedRnd * rng.randf());
    if (sphere) {
      const z = rng.randf() * 2 - 1;
      sp *= Math.sqrt(1 - z * z);
    }
    if (squash < 1) py *= squash;
    const mx = mirror && i % 2 === 1 ? -1 : 1;
    xs[i] = px * mx;
    ys[i] = py;
    vxs[i] = Math.cos(ang) * sp * mx;
    vys[i] = Math.sin(ang) * sp * (squash < 1 ? squash : 1);
    if (pattern) {
      const dir = patternPoint(emitShape, ka);
      vxs[i] = dir[0] * sp;
      vys[i] = dir[1] * sp * (squash < 1 ? squash : 1);
    } else if (letters.length) {
      const dot = letters[Math.min(Math.trunc(ka * letters.length), letters.length - 1)];
      xs[i] = dot[0] * radius; ys[i] = dot[1] * radius;
      vxs[i] = dot[0] * sp; vys[i] = dot[1] * sp;
    }
    t0s[i] = !stream ? rng.randf() * emitTime : k * maxf(emitTime, 0.001);
    if (emitRise > 0) ys[i] -= emitRise * rise(t0s[i] / maxf(emitTime, 0.001));
    lifes[i] = maxf(life * (1 - lifeRnd * rng.randf()), 0.02);
    sizes[i] = size * (1 - sizeRnd * rng.randf() * 0.7);
    brights[i] = 1 - 0.25 * rng.randf();
    rots[i] = rng.randf() * TAU;
    spins[i] = spin * TAU * (0.5 + rng.randf()) * (rng.randf() < 0.5 ? 1 : -1);
    phases[i] = rng.randf();
  }
  return t;
}

// Direction and speed factor for pattern bursts: u (0..1) walks once around the pattern (size ~1, y down).
function patternPoint(id, u) {
  const th = u * TAU;
  if (id === "heart") {
    const s = Math.sin(th);
    return [f32(s * s * s), f32(-(13 * Math.cos(th) - 5 * Math.cos(2 * th) - 2 * Math.cos(3 * th) - Math.cos(4 * th)) / 16 + 0.2)];
  }
  if (id === "smile") {
    const f0 = fposmod(u, 1);
    if (f0 < 0.58) return v2fromAngle(f0 / 0.58 * TAU);
    if (f0 < 0.74) {
      const e = (f0 - 0.58) / 0.08;
      const side = e < 1 ? -1 : 1;
      return v2add([f32(side * 0.36), f32(-0.3)], v2mul(v2fromAngle(fposmod(e, 1) * TAU), 0.09));
    }
    const m = (f0 - 0.74) / 0.26;
    return v2add(v2mul(v2fromAngle(PI * (0.18 + 0.64 * m)), 0.58), [0, f32(-0.05)]);
  }
  const f = fposmod(u, 1) * 10;
  const j = Math.trunc(f);
  const a = v2mul(v2fromAngle(-PI * 0.5 + j * PI / 5), j % 2 === 0 ? 1 : 0.42);
  const b = v2mul(v2fromAngle(-PI * 0.5 + (j + 1) * PI / 5), (j + 1) % 2 === 0 ? 1 : 0.42);
  return v2lerp(a, b, f - j);
}

// Rise progress of the emitter (0..1 → 0..1, fast then slow).
function rise(k) {
  const r = 1 - clamp(k, 0, 1);
  return 1 - r * r * r;
}

// Closed-form motion with linear drag k and gravity g: position and velocity after dt (single precision).
export function move(x, y, vx, vy, g, k, dt) {
  if (k > 0.0001) {
    const e = Math.exp(-k * dt), f = (1 - e) / k;
    return [f32(x + vx * f), f32(y + vy * f + g / k * (dt - f)), f32(vx * e), f32(vy * e + g / k * (1 - e))];
  }
  return [f32(x + vx * dt), f32(y + vy * dt + 0.5 * g * dt * dt), f32(vx), f32(vy + g * dt)];
}

// Bounces off a floor line (computed once in prepare): up to 3 bounces, then the particle rests and slides.
export function bouncePaths(t, g, k, floorY, bounce) {
  const xs = t.x, ys = t.y, vxs = t.vx, vys = t.vy, lifes = t.life;
  const count = xs.length;
  const segN = new Int32Array(count);
  const st = new Float32Array(count * SEGS), sx = new Float32Array(count * SEGS), sy = new Float32Array(count * SEGS);
  const svx = new Float32Array(count * SEGS), svy = new Float32Array(count * SEGS), srest = new Float32Array(count * SEGS);
  const minVy = Math.sqrt(2 * maxf(g, 0));
  for (let i = 0; i < count; i++) {
    const b = i * SEGS;
    st[b] = 0; sx[b] = xs[i]; sy[b] = ys[i]; svx[b] = vxs[i]; svy[b] = vys[i];
    let n = 1, t0 = 0;
    const life = lifes[i];
    while (g > 0 && ys[i] < floorY && n < SEGS && t0 < life) {
      const s = b + n - 1;
      const step = maxf(life / 96, 0.0005);
      let ta = 0, hit = -1;
      while (t0 + ta < life) {
        const tb = ta + step;
        if (move(sx[s], sy[s], svx[s], svy[s], g, k, tb)[1] >= floorY) {
          let lo = ta, hi = tb;
          for (let r = 0; r < 14; r++) {
            const mid = (lo + hi) * 0.5;
            if (move(sx[s], sy[s], svx[s], svy[s], g, k, mid)[1] >= floorY) hi = mid; else lo = mid;
          }
          hit = hi;
          break;
        }
        ta = tb;
      }
      if (hit < 0) break;
      const at = move(sx[s], sy[s], svx[s], svy[s], g, k, hit);
      t0 += hit;
      const vyNew = -at[3] * bounce;
      const q = b + n;
      st[q] = t0; sx[q] = at[0]; sy[q] = floorY; svx[q] = at[2] * 0.7;
      if (-vyNew < minVy || n === SEGS - 1) {
        svy[q] = 0; srest[q] = 1; n += 1;
        break;
      }
      svy[q] = vyNew;
      n += 1;
    }
    segN[i] = n;
  }
  Object.assign(t, { seg_n: segN, seg_t: st, seg_x: sx, seg_y: sy, seg_vx: svx, seg_vy: svy, seg_rest: srest });
}

// Draw the particles at time u into the buffer. Returns how many were drawn.
export function draw(buf, t, cfg, u) {
  const xs = t.x, ys = t.y, vxs = t.vx, vys = t.vy, t0s = t.t0, lifes = t.life, sizes = t.size;
  const brights = t.bright, rots = t.rot, spins = t.spin, phases = t.phase;
  const shape = cfg.shape, sizeEnd = cfg.size_end, g = cfg.gravity, k = cfg.drag;
  const cool = cfg.cool, bright = cfg.bright, flicker = cfg.flicker, streakLen = cfg.streak_len;
  const loop = cfg.loop, ox = cfg.ox, oy = cfg.oy;
  const gather = get(cfg, "gather", false);
  const sway = get(cfg, "sway", 0.0);
  const useFloor = Object.prototype.hasOwnProperty.call(cfg, "floor_y");
  const floorY = oy + get(cfg, "floor_y", 0.0);
  const paths = !!t.seg_n && !gather;
  const { seg_n: segN, seg_t: segT, seg_x: segX, seg_y: segY, seg_vx: segVx, seg_vy: segVy, seg_rest: segRest } = t;
  const opacity = get(cfg, "opacity", 1.0);
  const thin = get(cfg, "thin", 0.0);
  const shadeAlpha = opacity < 1 || thin > 0;
  const soft = get(cfg, "soft", 0.0);
  const glow = get(cfg, "glow", 0.0);
  const glowSize = get(cfg, "glow_size", 6.0);
  const glowTone = get(cfg, "glow_tone", 0.6);
  const flickerFrom = get(cfg, "flicker_from", 0.0);
  const flickerRate = get(cfg, "flicker_rate", 3.7);
  const fadeFrom = get(cfg, "fade_from", 0.6);
  const trail = get(cfg, "trail", 0.0);
  const split = get(cfg, "split", 0);
  const splitAt = get(cfg, "split_at", 0.5);
  const splitSpeed = get(cfg, "split_speed", 30.0);
  const splitLife = get(cfg, "split_life", 1.0);
  const freeFlight = !gather && !paths;
  let drawn = 0;
  const emitRise = get(cfg, "emit_rise", 0.0);
  if (get(cfg, "emit_head", false) && emitRise > 0) {
    const kk = u / maxf(get(cfg, "emit_time", 1.0), 0.001);
    if (kk >= 0 && kk <= 1) {
      const hy = oy - emitRise * rise(kk);
      buf.capsule(ox, hy, ox, hy + 3 + 6 * (1 - kk), 0.7, 0.4, 1.0, 0.7, 1.0);
      buf.plot(Math.floor(ox), Math.floor(hy), 1.0, 1.0);
      if (glow > 0) buf.glow(ox, hy, glowSize + 2, glow, glowTone);
    }
  }
  for (let i = 0; i < xs.length; i++) {
    let ta = u - t0s[i];
    if (loop) ta = fposmod(ta, 1);
    const life = lifes[i];
    if (ta < 0 || ta > life) continue;
    const tau = ta / life;
    if (flicker > 0 && tau >= flickerFrom && fposmod(phases[i] + tau * flickerRate, 1) < flicker * 0.45) continue;
    if (split > 0 && freeFlight && tau >= splitAt) {
      const ts = splitAt * life;
      const pm = move(xs[i], ys[i], vxs[i], vys[i], g, k, ts);
      const cEnd = ts + (life - ts) * splitLife;
      if (ta > cEnd) continue;
      const ctau = (ta - ts) / maxf(cEnd - ts, 0.0001);
      const cAlpha = (1 - smoothstep(0.6, 1, ctau)) * (shadeAlpha ? opacity : 1);
      const cVal = clamp(bright * brights[i] * (1 - cool * tau), 0, 1);
      const cSz = maxf(sizes[i] * lerp(1, sizeEnd, tau) * 0.75, 0.5);
      for (let j = 0; j < split; j++) {
        const a = rots[i] + TAU * j / split;
        const cvx = pm[2] * 0.3 + Math.cos(a) * splitSpeed;
        const cvy = pm[3] * 0.3 + Math.sin(a) * splitSpeed;
        const cm = move(pm[0], pm[1], cvx, cvy, g, k, ta - ts);
        if (trail > 0) drawTrail(buf, pm[0], pm[1], cvx, cvy, g, k, ox, oy, ta - ts, trail, cVal, cAlpha);
        drawOne(buf, shape, ox + cm[0], oy + cm[1], cSz, cVal, cAlpha, a, cm[2], cm[3], streakLen, soft);
        if (glow > 0) buf.glow(ox + cm[0], oy + cm[1], glowSize * 0.8, glow * cVal * cAlpha, glowTone);
      }
      drawn += 1;
      continue;
    }
    let x = 0, y = 0, vxNow = 0, vyNow = 0;
    let alpha = fadeFrom < 1 ? 1 - smoothstep(fadeFrom, 1, tau) : 1;
    let rotT = ta;
    if (gather) {
      const sx = xs[i] + vxs[i] * 0.35, sy = ys[i] + vys[i] * 0.35;
      const e2 = tau * tau;
      x = ox + sx * (1 - e2);
      y = oy + sy * (1 - e2);
      vxNow = -sx * 2 * tau / life;
      vyNow = -sy * 2 * tau / life;
      alpha = smoothstep(0, 0.25, tau) * (1 - smoothstep(0.85, 1, tau));
    } else if (paths) {
      const b = i * SEGS;
      let s = b;
      for (let q = b + 1; q < b + segN[i]; q++) if (segT[q] <= ta) s = q;
      const dt = ta - segT[s];
      if (segRest[s] > 0.5) {
        const e2 = Math.exp(-REST_DRAG * dt);
        x = ox + segX[s] + segVx[s] * (1 - e2) / REST_DRAG;
        y = oy + segY[s];
        vxNow = segVx[s] * e2;
        rotT = segT[s];
      } else {
        const m = move(segX[s], segY[s], segVx[s], segVy[s], g, k, dt);
        x = ox + m[0]; y = oy + m[1]; vxNow = m[2]; vyNow = m[3];
      }
      if (sway > 0) x += swayAt(sway, phases[i], tau);
    } else {
      const e = k > 0.0001 ? Math.exp(-k * ta) : 1;
      const f = k > 0.0001 ? (1 - e) / k : ta;
      x = ox + xs[i] + vxs[i] * f;
      y = oy + ys[i] + vys[i] * f;
      vyNow = vys[i] * e;
      if (k > 0.0001) {
        y += g / k * (ta - f);
        vyNow += g / k * (1 - e);
      } else {
        y += 0.5 * g * ta * ta;
        vyNow += g * ta;
      }
      vxNow = vxs[i] * e;
      if (sway > 0) x += swayAt(sway, phases[i], tau);
      if (useFloor && y > floorY) continue;
    }
    const sz = maxf(sizes[i] * lerp(1, sizeEnd, tau), 0.5);
    const val = clamp(bright * brights[i] * (1 - cool * tau), 0, 1);
    if (shadeAlpha) alpha *= opacity * maxf(1 - thin * tau, 0);
    if (alpha <= 0) continue;
    if (trail > 0 && freeFlight) drawTrail(buf, xs[i], ys[i], vxs[i], vys[i], g, k, ox, oy, ta, trail, val, alpha, sway, phases[i], life);
    drawOne(buf, shape, x, y, sz, val, alpha, rots[i] + spins[i] * rotT, vxNow, vyNow, streakLen, soft);
    if (glow > 0) buf.glow(x, y, glowSize, glow * val * alpha, glowTone);
    drawn += 1;
  }
  return drawn;
}

// Trail: the path of the last `trail` time units, 6 one-pixel segments, darker and fainter towards the tail.
function drawTrail(buf, x0, y0, vx, vy, g, k, ox, oy, dtNow, trail, val, alpha, sway = 0, phase = 0, life = 1) {
  const span = minf(trail, dtNow);
  if (span <= 0) return;
  const n = 6;
  const prev = move(x0, y0, vx, vy, g, k, dtNow);
  if (sway > 0) prev[0] = f32(prev[0] + swayAt(sway, phase, dtNow / life));
  for (let s = 1; s <= n; s++) {
    const u0 = (s - 1) / n, u1 = s / n;
    const cur = move(x0, y0, vx, vy, g, k, dtNow - span * u1);
    if (sway > 0) cur[0] = f32(cur[0] + swayAt(sway, phase, (dtNow - span * u1) / life));
    buf.capsule(ox + prev[0], oy + prev[1], ox + cur[0], oy + cur[1], 0.5, 0.5, val * (1 - 0.55 * u0), val * (1 - 0.55 * u1), alpha * Math.pow(1 - u0, 0.8));
    prev[0] = cur[0]; prev[1] = cur[1]; prev[2] = cur[2]; prev[3] = cur[3];
  }
}

function swayAt(sway, phase, tau) {
  return sway * (Math.sin(TAU * (phase + tau * 1.25)) - Math.sin(TAU * phase));
}

export function drawOne(buf, shape, x, y, sz, val, alpha, rot, vx, vy, streakLen, soft = 0) {
  switch (shape) {
    case Shape.PIXEL:
      if (sz < 1.6) buf.plot(Math.floor(x), Math.floor(y), val, alpha);
      else {
        const s = roundi(sz);
        buf.rect(Math.floor(x - s * 0.5 + 0.5), Math.floor(y - s * 0.5 + 0.5), s, s, val, alpha);
      }
      break;
    case Shape.SQUARE: {
      const s2 = Math.max(1, roundi(sz));
      buf.rect(Math.floor(x - s2 * 0.5 + 0.5), Math.floor(y - s2 * 0.5 + 0.5), s2, s2, val, alpha);
      break;
    }
    case Shape.DISC:
      buf.disc(x, y, maxf(sz * 0.5, 0.6), val, val * 0.85, alpha);
      break;
    case Shape.PLUS: {
      const arm = Math.max(1, roundi(sz * 0.5));
      const cx = Math.floor(x), cy = Math.floor(y);
      const ht = sz >= 6.5 ? 1 : 0;
      buf.rect(cx - arm, cy - ht, arm * 2 + 1, ht * 2 + 1, val * 0.85, alpha);
      buf.rect(cx - ht, cy - arm, ht * 2 + 1, arm * 2 + 1, val * 0.85, alpha);
      buf.rect(cx - ht, cy - ht, ht * 2 + 1, ht * 2 + 1, val, alpha);
      break;
    }
    case Shape.DIAMOND:
      buf.diamond(x, y, maxf(sz * 0.6, 0.7), val, val * 0.8, alpha);
      break;
    case Shape.STAR:
      star(buf, x, y, sz, rot, val, alpha);
      break;
    case Shape.STREAK: {
      const sp = Math.sqrt(vx * vx + vy * vy);
      const length = maxf(sp * streakLen * 0.12, 1);
      const nx = sp > 0.001 ? vx / sp : 1, ny = sp > 0.001 ? vy / sp : 0;
      buf.capsule(x, y, x - nx * length, y - ny * length, maxf(sz * 0.35, 0.5), 0.35, val, val * 0.55, alpha);
      break;
    }
    case Shape.SHARD: {
      const r = maxf(sz, 1);
      buf.polygon([
        [f32(x + Math.cos(rot) * r), f32(y + Math.sin(rot) * r)],
        [f32(x + Math.cos(rot + 2.4) * r * 0.55), f32(y + Math.sin(rot + 2.4) * r * 0.55)],
        [f32(x + Math.cos(rot - 2.4) * r * 0.55), f32(y + Math.sin(rot - 2.4) * r * 0.55)],
      ], val, alpha);
      break;
    }
    case Shape.PUFF:
      buf.puff(x, y, maxf(sz * 0.5, 0.6), val, alpha, soft);
      break;
    case Shape.SMOKE: {
      const r = maxf(sz * 0.5, 0.6);
      buf.puff(x - r * 0.55, y + r * 0.3, r * 0.72, val * 0.85, alpha, soft);
      buf.puff(x + r * 0.5, y + r * 0.35, r * 0.66, val * 0.8, alpha, soft);
      buf.puff(x, y - r * 0.15, r, val, alpha, soft);
      break;
    }
  }
}

// Four-pointed star: four tapering arms plus a diamond core (also used for flash bursts).
export function star(buf, x, y, size, rot, val, alpha) {
  const arm = maxf(size, 1);
  const base = maxf(arm * 0.2, 0.75);
  for (let q = 0; q < 4; q++) {
    const a = rot + q * PI * 0.5;
    buf.capsule(x, y, x + Math.cos(a) * arm, y + Math.sin(a) * arm, base, 0.4, val, val * 0.9, alpha);
  }
  buf.diamond(x, y, maxf(arm * 0.32, 0.8), val, val, alpha);
}
