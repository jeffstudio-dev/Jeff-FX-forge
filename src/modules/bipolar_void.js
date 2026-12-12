// Bipolar Void (双极黑洞):
// Charges an azure attraction orb and a crimson repulsion orb in opposing hands with rising tension,
// spirals them together into a 4-frame anime impact flash, hovers a pitch-black dark orb crackling with
// violet lightning and ground gravity rings, then launches it supersonically with Mach cones, floor scorch
// trench, forked ground lightning, obsidian shards and a crisp crystalline collapse pop.

import schema from "../schema/bipolar_void.js?v=b4d6b2eef7";
import { PI, TAU, clamp, lerp, minf, maxf, floori, ceili, roundi, smoothstep, fposmod } from "../core/math.js?v=b4d6b2eef7";

// Palette mid-step values for 8-step ramps (0 = darkest, 7 = brightest white)
const L0 = 0.0625, L1 = 0.1875, L2 = 0.3125, L3 = 0.4375, L4 = 0.5625, L5 = 0.6875, L6 = 0.8125, L7 = 0.9375;
// 6-step polarity orb ramps (blue_orb / red_orb slots)
const P0 = 0.08, P1 = 0.25, P2 = 0.42, P3 = 0.58, P4 = 0.75, P5 = 0.94;

const mini = (a, b) => (a < b ? a : b);
const maxi = (a, b) => (a > b ? a : b);

const easeOutCubic = (x) => { const k = 1 - clamp(x, 0, 1); return 1 - k * k * k; };
const easeInCubic = (x) => { const k = clamp(x, 0, 1); return k * k * k; };
const easeInQuad = (x) => { const k = clamp(x, 0, 1); return k * k; };
const easeOutQuad = (x) => { const k = 1 - clamp(x, 0, 1); return 1 - k * k; };
const easeOutBack = (x, s = 1.70158) => {
  const k = clamp(x, 0, 1) - 1;
  return 1 + (s + 1) * k * k * k + s * k * k;
};

// Cheap deterministic 2D value noise (0..1)
function h2(x, y) {
  let n = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 1274126177) >>> 0;
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296;
}
function noise2(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const a = h2(xi, yi), b = h2(xi + 1, yi), c = h2(xi, yi + 1), d = h2(xi + 1, yi + 1);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

// Painter-overwrite pixel plot (used when dark event horizon or sharp shapes must occlude brighter pixels in same layer)
function putPx(buf, x, y, val, alpha) {
  const ix = roundi(x), iy = roundi(y);
  if (ix < 0 || iy < 0 || ix >= buf.w || iy >= buf.h || alpha <= 0.01) return;
  const i = iy * buf.w + ix;
  if (alpha >= 0.99 || buf.a[i] <= 0.01) {
    buf.v[i] = val;
    buf.a[i] = alpha;
  } else {
    const keep = buf.a[i] * (1 - alpha);
    const na = alpha + keep;
    buf.v[i] = (val * alpha + buf.v[i] * keep) / na;
    buf.a[i] = na;
  }
  buf.touch(ix, iy, ix, iy);
}

// Annulus additive light (r0..r1): leaves interior d < r0 completely dark so the Void Sphere stays pitch-black!
function ringGlow(buf, cx, cy, r0, r1, k, tone, squash = 1.0) {
  if (r1 <= r0 + 0.5 || k <= 0.004) return;
  const w = buf.w, h = buf.h;
  const ry = r1 * squash;
  const xa = maxi(floori(cx - r1), 0), xb = mini(ceili(cx + r1), w - 1);
  const ya = maxi(floori(cy - ry), 0), yb = mini(ceili(cy + ry), h - 1);
  if (xa > xb || ya > yb) return;
  if (!buf.l) {
    buf.l = new Float32Array(w * h);
    buf.lt = new Float32Array(w * h);
  }
  const l = buf.l, lt = buf.lt;
  const invSq = 1 / maxf(squash, 0.05);
  const span = maxf(r1 - r0, 0.5);
  for (let y = ya; y <= yb; y++) {
    const dy = (y + 0.5 - cy) * invSq, dy2 = dy * dy, row = y * w;
    for (let x = xa; x <= xb; x++) {
      const dx = x + 0.5 - cx;
      const d2 = dx * dx + dy2;
      if (d2 >= r1 * r1 || d2 < r0 * r0) continue;
      const d = Math.sqrt(d2);
      const f = 1 - (d - r0) / span;
      const add = f * f * k;
      l[row + x] += add;
      lt[row + x] += add * tone;
    }
  }
  buf.lx0 = mini(buf.lx0, xa); buf.ly0 = mini(buf.ly0, ya);
  buf.lx1 = maxi(buf.lx1, xb); buf.ly1 = maxi(buf.ly1, yb);
}

// Hole-punched disc glow (skips pixels inside an optional dark exclusion sphere)
function safeGlow(buf, cx, cy, r, k, tone, squash = 1.0, hole = null) {
  if (!hole || hole.r <= 1) {
    buf.glow(cx, cy, r, k, tone, squash);
    return;
  }
  if (r < 1 || k <= 0.004) return;
  const w = buf.w, h = buf.h, ry = r * squash;
  const xa = maxi(floori(cx - r), 0), xb = mini(ceili(cx + r), w - 1);
  const ya = maxi(floori(cy - ry), 0), yb = mini(ceili(cy + ry), h - 1);
  if (xa > xb || ya > yb) return;
  if (!buf.l) {
    buf.l = new Float32Array(w * h);
    buf.lt = new Float32Array(w * h);
  }
  const l = buf.l, lt = buf.lt;
  const invR = 1 / r, invRy = 1 / maxf(ry, 0.5);
  const hx = hole.x, hy = hole.y, hr2 = hole.r * hole.r;
  for (let y = ya; y <= yb; y++) {
    const py = y + 0.5, dy = (py - cy) * invRy, dy2 = dy * dy, row = y * w;
    const hdy2 = (py - hy) * (py - hy);
    for (let x = xa; x <= xb; x++) {
      const px = x + 0.5;
      const hdx = px - hx;
      if (hdx * hdx + hdy2 < hr2) continue;
      const dx = (px - cx) * invR, d2 = dx * dx + dy2;
      if (d2 >= 1) continue;
      const f = 1 - Math.sqrt(d2), add = f * f * k;
      l[row + x] += add;
      lt[row + x] += add * tone;
    }
  }
  buf.lx0 = mini(buf.lx0, xa); buf.ly0 = mini(buf.ly0, ya);
  buf.lx1 = maxi(buf.lx1, xb); buf.ly1 = maxi(buf.ly1, yb);
}

// 4-point pixel sparkle cross
function drawSparkle(buf, cx, cy, r, vHot, vArm, alpha, glowK = 0, tone = 0.75) {
  if (r < 1 || alpha <= 0.02) return;
  const ix = roundi(cx), iy = roundi(cy), len = roundi(r);
  buf.plot(ix, iy, vHot, alpha);
  for (let d = 1; d <= len; d++) {
    const q = 1 - d / (len + 1);
    const v = q > 0.55 ? vHot : vArm;
    const a = alpha * (0.35 + 0.65 * q);
    buf.plot(ix + d, iy, v, a);
    buf.plot(ix - d, iy, v, a);
    buf.plot(ix, iy + d, v, a);
    buf.plot(ix, iy - d, v, a);
  }
  if (r >= 4) {
    const d1 = maxi(1, roundi(r * 0.25));
    for (const [dx, dy] of [[d1, d1], [-d1, d1], [d1, -d1], [-d1, -d1]]) buf.plot(ix + dx, iy + dy, vArm, alpha * 0.7);
  }
  if (glowK > 0) buf.glow(cx, cy, r * 1.6 + 3, glowK * alpha, tone);
}

// Perspective ellipse ring band (far = sin < 0, near = sin >= 0)
function drawBand(buf, cx, cy, rx, squash, thick, alpha, vCore, vRim, half, hot) {
  if (rx < 1 || alpha <= 0.02) return;
  const ry = rx * squash;
  const steps = Math.ceil(rx * TAU * 1.4) + 20;
  for (let i = 0; i < steps; i++) {
    const g = (i / steps) * TAU;
    const sa = Math.sin(g);
    if (half === -1 && sa >= 0) continue;
    if (half === 1 && sa < 0) continue;
    const ca = Math.cos(g);
    const x = cx + ca * rx, y = cy + sa * ry;
    const a = alpha * (0.65 + 0.35 * (half === 1 ? 1 : 0.72));
    buf.plot(roundi(x), roundi(y), hot ? L7 : vCore, a);
    if (thick >= 1.4) {
      buf.plot(roundi(cx + ca * (rx - 1.1)), roundi(cy + sa * (ry - 1.1 * squash)), vRim, a * 0.85);
    }
    if (thick >= 2.2) {
      buf.plot(roundi(cx + ca * (rx + 1.0)), roundi(cy + sa * (ry + 1.0 * squash)), vRim, a * 0.65);
    }
  }
}

// Jagged midpoint-displaced lightning bolt (normalized segment offsets stored in prepare)
function makeBolt(rng, depth, jag) {
  let pts = [[0, 0], [1, 0]];
  for (let d = 0; d < depth; d++) {
    const next = [pts[0]];
    const spread = jag * Math.pow(0.55, d);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const mx = (a[0] + b[0]) * 0.5, my = (a[1] + b[1]) * 0.5;
      const dx = b[0] - a[0], dy = b[1] - a[1];
      const len = Math.hypot(dx, dy);
      const off = (rng.randf() * 2 - 1) * spread * len;
      next.push([mx - dy * off / maxf(len, 1e-4), my + dx * off / maxf(len, 1e-4)], b);
    }
    pts = next;
  }
  return pts;
}

function drawBolt(buf, x0, y0, x1, y1, unitPts, vMain, vFork, alpha, forksData) {
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy);
  if (len < 2 || alpha <= 0.02) return;
  const ux = dx / len, uy = dy / len, nx = -uy, ny = ux;
  const mapPt = (pt) => [x0 + ux * pt[0] * len + nx * pt[1] * len, y0 + uy * pt[0] * len + ny * pt[1] * len];
  let prev = mapPt(unitPts[0]);
  for (let i = 1; i < unitPts.length; i++) {
    const cur = mapPt(unitPts[i]);
    buf.linePx(roundi(prev[0]), roundi(prev[1]), roundi(cur[0]), roundi(cur[1]), vMain, alpha);
    prev = cur;
  }
  if (forksData) {
    for (const fk of forksData) {
      const root = mapPt(unitPts[mini(fk.idx, unitPts.length - 1)]);
      const ang = Math.atan2(dy, dx) + fk.angOff;
      const fx1 = root[0] + Math.cos(ang) * fk.len;
      const fy1 = root[1] + Math.sin(ang) * fk.len;
      const fmx = (root[0] + fx1) * 0.5 + fk.midOff * -Math.sin(ang);
      const fmy = (root[1] + fy1) * 0.5 + fk.midOff * Math.cos(ang);
      buf.linePx(roundi(root[0]), roundi(root[1]), roundi(fmx), roundi(fmy), vFork, alpha * 0.8);
      buf.linePx(roundi(fmx), roundi(fmy), roundi(fx1), roundi(fy1), vFork, alpha * 0.6);
    }
  }
}

// Spatial anchors (scaled by ctx.scale, relative to feet origin ctx.ox, ctx.oy)
function layout(p, ctx) {
  const s = ctx.scale;
  const ox = ctx.ox, oy = ctx.oy;
  const mergeX = ox + 44 * s, mergeY = oy - 34 * s;
  const endX = mergeX + p.travel;
  const targetX = ox + p.target_dist;
  const tRed = p.red_time;
  const tOrbit = maxf(p.orbit_time, tRed + 0.08);
  const tMerge = maxf(p.merge_time, tOrbit + 0.08);
  const tStill = minf(tMerge + 0.04, p.launch_time - 0.02);
  const tLaunch = maxf(p.launch_time, tStill + 0.06);
  const tStop = maxf(p.stop_time, tLaunch + 0.06);
  const tPop = maxf(p.pop_time, tStop + 0.025);
  const hitFrac = clamp((targetX - 10 * s - mergeX) / maxf(endX - mergeX, 1), 0.05, 0.95);
  const hitU = 1 - Math.sqrt(maxf(0, 1 - hitFrac));
  const tHit = tLaunch + hitU * (tStop - tLaunch);
  return {
    s, ox, oy,
    blueX: ox - 26 * s, blueY: oy - 44 * s,
    redX: ox + 36 * s, redY: oy - 42 * s,
    mergeX, mergeY, endX, targetX,
    tRed, tOrbit, tMerge, tStill, tLaunch, tStop, tPop, tHit,
  };
}

function orbPos(L, u) {
  const tt = u * 5.0;
  if (u < L.tOrbit) {
    const k = clamp((u - L.tRed) / maxf(L.tOrbit - L.tRed, 0.01), 0, 1);
    const vib = (k > 0.45 ? (k - 0.45) * 1.45 : 0) * L.s;
    const bobB = Math.sin(tt * 8.5) * 1.5 * L.s + Math.sin(tt * 42) * vib;
    const bobR = Math.cos(tt * 10.5) * 1.3 * L.s + Math.cos(tt * 46) * vib;
    return {
      bx: L.blueX + Math.cos(tt * 38) * vib * 0.6,
      by: L.blueY + bobB,
      rx: L.redX + Math.sin(tt * 40) * vib * 0.6,
      ry: L.redY + bobR,
    };
  }
  const q = clamp((u - L.tOrbit) / maxf(L.tMerge - L.tOrbit, 0.01), 0, 1);
  const mx = lerp(L.ox + 6 * L.s, L.mergeX, easeOutCubic(q));
  const my = lerp(L.oy - 44 * L.s, L.mergeY, easeOutCubic(q));
  const sep = (1 - easeInCubic(q)) * 31 * L.s;
  const ang = PI + easeInQuad(q) * TAU * 1.9;
  return {
    bx: mx + Math.cos(ang) * sep,
    by: my + Math.sin(ang) * sep * 0.62,
    rx: mx - Math.cos(ang) * sep,
    ry: my - Math.sin(ang) * sep * 0.62,
  };
}

function voidState(L, p, u) {
  const tt = u * 5.0;
  const RS = p.void_radius;
  if (u < L.tMerge) return { active: false, x: L.mergeX, y: L.mergeY, r: 0, speedK: 0, heat: 0, hoverK: 0 };
  if (u < L.tStill) {
    const q = (u - L.tMerge) / maxf(L.tStill - L.tMerge, 0.005);
    const jit = ((Math.floor(tt * 60) & 1) ? 0.6 : -0.6) * L.s;
    return { active: true, x: L.mergeX + jit, y: L.mergeY, r: (3.6 + 3.4 * (1 - q)) * L.s, speedK: 0, heat: 0.78, hoverK: 0 };
  }
  if (u < L.tLaunch) {
    const q = (u - L.tStill) / maxf(L.tLaunch - L.tStill, 0.01);
    const bloom = easeOutBack(clamp((u - L.tStill) / 0.032, 0, 1), 2.0);
    const breathe = 1 + 0.05 * Math.sin(tt * 15) + 0.06 * easeInQuad(q);
    const jit = q > 0.55 ? ((Math.floor(tt * 48) & 1) ? 0.6 : -0.6) * L.s * ((q - 0.55) / 0.45) : 0;
    const hoverY = L.mergeY + Math.sin(tt * 7) * 1.1 * L.s * (1 - q * 0.5);
    return { active: true, x: L.mergeX + jit, y: hoverY, r: RS * bloom * breathe, speedK: 0.05, heat: 0.95 + 0.35 * q, hoverK: q };
  }
  if (u < L.tStop) {
    const q = (u - L.tLaunch) / maxf(L.tStop - L.tLaunch, 0.01);
    const x = lerp(L.mergeX, L.endX, easeOutQuad(clamp(q, 0, 1)));
    const speedK = clamp(1.2 * (1 - q * 0.45), 0.25, 1.0);
    const pulse = 1 + 0.055 * Math.sin(tt * 34);
    return { active: true, x, y: L.mergeY, r: RS * pulse, speedK, heat: 1.15, hoverK: 0 };
  }
  if (u < L.tPop) {
    const q = (u - L.tStop) / maxf(L.tPop - L.tStop, 0.005);
    const r = RS * (1.06 - 0.85 * easeInQuad(q));
    const jit = ((Math.floor(tt * 50) & 1) ? 0.8 : -0.8) * L.s * q;
    return { active: true, x: L.endX + jit, y: L.mergeY, r, speedK: 0.05, heat: 1.35, hoverK: 0 };
  }
  return { active: false, x: L.endX, y: L.mergeY, r: 0, speedK: 0, heat: 0, hoverK: 0 };
}

function prepare(p, ctx, rng) {
  const s = ctx.scale;
  const mkMotes = (n) => Array.from({ length: n }, () => ({
    a: rng.randf() * TAU,
    r0: rng.randf_range(16, 46) * s,
    ph: rng.randf(),
    freq: rng.randf_range(2.2, 4.4),
    swirl: rng.randf_range(1.4, 2.6),
    streak: rng.randf() < 0.42,
    hot: rng.randf() < 0.38,
  }));
  const mkSparks = (n) => Array.from({ length: n }, () => ({
    a: rng.randf() * TAU,
    sp: rng.randf_range(22, 54) * s,
    ph: rng.randf(),
    freq: rng.randf_range(3.0, 5.8),
    len: rng.randf_range(2.5, 6.0) * s,
    hot: rng.randf() < 0.45,
  }));
  const mkArcList = (n, kind) => Array.from({ length: n }, (_, i) => {
    const pts = makeBolt(rng, 4, 0.25);
    const fk = [
      { idx: rng.randi_range(3, 12), angOff: rng.randf_range(-0.9, 0.9), len: rng.randf_range(8, 16) * s, midOff: rng.randf_range(-3, 3) * s },
      { idx: rng.randi_range(4, 13), angOff: rng.randf_range(-0.9, 0.9), len: rng.randf_range(6, 13) * s, midOff: rng.randf_range(-3, 3) * s },
    ];
    return {
      kind,
      frac: (i + rng.randf_range(0.1, 0.9)) / n,
      dur: rng.randf_range(0.016, 0.028),
      gxOff: rng.randf_range(-24, 24) * s,
      sxOff: rng.randf_range(-10, 10) * s,
      syOff: rng.randf_range(-4, 14) * s,
      hot: rng.randf() < 0.46,
      pts,
      fk,
    };
  });
  const mkShards = (n, baseVx, speedMin, speedMax) => Array.from({ length: n }, () => {
    const a = rng.randf_range(-PI * 0.88, PI * 0.38);
    const sp = rng.randf_range(speedMin, speedMax) * s;
    return {
      ox: rng.randf_range(-7, 7) * s,
      oy: rng.randf_range(-10, 10) * s,
      vx: Math.cos(a) * sp + baseVx * s,
      vy: Math.sin(a) * sp - rng.randf_range(25, 80) * s,
      rot0: rng.randf() * TAU,
      va: rng.randf_range(-14, 14),
      sz: rng.randf_range(3.5, 7.6) * s,
      life: rng.randf_range(0.18, 0.30),
    };
  });
  const mkWedges = (n) => Array.from({ length: n }, (_, i) => {
    const thick = rng.randf() < 0.24;
    return {
      a: ((i + rng.randf_range(0.12, 0.88)) / n) * TAU,
      inner: (thick ? rng.randf_range(14, 24) : rng.randf_range(10, 38)) * s,
      outer: (thick ? rng.randf_range(74, 106) : rng.randf_range(52, 94)) * s,
      w: (thick ? rng.randf_range(3.3, 5.2) : rng.randf_range(1.1, 2.4)) * s,
    };
  });
  const wakeSparks = Array.from({ length: 44 }, () => ({
    a: rng.randf() * TAU,
    sp: rng.randf_range(55, 140) * s,
    vy: rng.randf_range(-32, 32) * s,
    ph: rng.randf(),
    freq: rng.randf_range(4.0, 8.0),
    len: rng.randf_range(4, 11) * s,
    hot: rng.randf() < 0.42,
  }));
  const hoverStreaks = mkMotes(34);
  const trenchDust = Array.from({ length: 28 }, (_, i) => ({
    frac: i / 28,
    vx: -rng.randf_range(26, 75) * s,
    vy: -rng.randf_range(14, 38) * s,
    r0: rng.randf_range(2.2, 4.6) * s,
    life: rng.randf_range(0.08, 0.16),
  }));
  return {
    blueMotes: mkMotes(42),
    blueGround: Array.from({ length: 14 }, () => ({
      dx: rng.randf_range(-20, 20) * s,
      ph: rng.randf(),
      freq: rng.randf_range(1.8, 3.2),
      h: rng.randf_range(26, 52) * s,
    })),
    redSparks: mkSparks(42),
    hoverStreaks,
    wakeSparks,
    trenchDust,
    crossArcs: mkArcList(9, "cross"),
    hoverArcs: mkArcList(12, "hover"),
    launchArcs: mkArcList(16, "launch"),
    hitArcs: mkArcList(3, "hit"),
    hitShards: mkShards(20, 32, 85, 195),
    popShards: mkShards(16, 0, 60, 150).map((b) => ({ ...b, life: minf(b.life, 0.21) })),
    impSets: [mkWedges(52), mkWedges(52)],
    impPh: [rng.randf() * TAU, rng.randf() * TAU, rng.randf() * TAU, rng.randf() * TAU],
    seedVal: (ctx.seed & 1023) * 0.17,
  };
}

// ---- Part 1: Blue Attraction Orb
function renderBlueOrb(buf, p, st, u, L) {
  if (u >= L.tMerge) return;
  const tt = u * 5.0;
  const pos = orbPos(L, u);
  const cB = clamp(u / maxf(L.tOrbit, 0.01), 0, 1);
  const grow = easeOutBack(clamp(u / 0.068, 0, 1));
  const r = p.orb_radius * (0.44 + 0.44 * grow + 0.22 * easeInQuad(cB)) * (1 + 0.08 * Math.sin(tt * (18 + 10 * cB)));

  // Blue binary-spiral ribbon during orbit -> merge
  if (u >= L.tOrbit) {
    const steps = 16;
    const span = 0.052;
    for (let i = 1; i <= steps; i++) {
      const u0 = maxf(L.tOrbit, u - span * (1 - (i - 1) / steps));
      const u1 = maxf(L.tOrbit, u - span * (1 - i / steps));
      if (u1 <= u0 + 1e-5) continue;
      const a = orbPos(L, u0), b = orbPos(L, u1);
      const fade = i / steps;
      buf.linePx(roundi(a.bx), roundi(a.by), roundi(b.bx), roundi(b.by), fade > 0.65 ? P5 : P4, fade);
      if (fade > 0.35) buf.linePx(roundi(a.bx), roundi(a.by + 1), roundi(b.bx), roundi(b.by + 1), P3, fade * 0.7);
    }
  }

  // Contracting suction arcs
  for (let i = 0; i < 3; i++) {
    const q = fposmod(tt * (1.3 + 0.45 * cB) + i * 0.333, 1);
    const rr = (25 + 5 * cB) * L.s * (1 - easeInQuad(q)) + r;
    const steps = Math.ceil(rr * TAU * 0.9) + 12;
    for (let j = 0; j < steps; j++) {
      const g = (j / steps) * TAU;
      if (Math.sin(g * 3 + tt * 8 + i * 2) <= -0.22) continue;
      const py = pos.by + Math.sin(g) * rr;
      if (py > L.oy - 1) continue;
      buf.plot(roundi(pos.bx + Math.cos(g) * rr), roundi(py), q > 0.7 ? P4 : P3, 0.25 + 0.55 * q);
    }
  }

  // Inward spiraling motes & streaks
  for (const m of st.blueMotes) {
    const q = fposmod(u * m.freq * (0.7 + 0.6 * cB) + m.ph, 1);
    const d = lerp(m.r0, r * 0.8, easeInQuad(q));
    const ang = m.a + q * m.swirl * (1 + 0.5 * cB);
    const x = pos.bx + Math.cos(ang) * d, y = minf(L.oy - 2, pos.by + Math.sin(ang) * d);
    const al = smoothstep(0, 0.18, q) * (1 - smoothstep(0.85, 1, q));
    if (al <= 0.05) continue;
    if (m.streak) {
      const dPrev = lerp(m.r0, r * 0.8, easeInQuad(maxf(0, q - 0.09)));
      const aPrev = m.a + maxf(0, q - 0.09) * m.swirl * (1 + 0.5 * cB);
      buf.linePx(roundi(pos.bx + Math.cos(aPrev) * dPrev), roundi(minf(L.oy - 2, pos.by + Math.sin(aPrev) * dPrev)), roundi(x), roundi(y), m.hot ? P5 : P4, al * 0.9);
    } else {
      buf.plot(roundi(x), roundi(y), m.hot ? P5 : P3, al);
    }
  }

  // Floor levitating azure motes during hand charge
  if (u < L.tOrbit) {
    for (const g of st.blueGround) {
      const q = fposmod(u * g.freq + g.ph, 1);
      const x = L.blueX + g.dx * (1 - q * 0.45);
      const y = L.oy - 2 - easeOutQuad(q) * g.h;
      const al = smoothstep(0, 0.15, q) * (1 - smoothstep(0.7, 1, q)) * (0.5 + 0.5 * cB);
      if (al > 0.05) buf.plot(roundi(x), roundi(y), q > 0.5 ? P4 : P3, al);
    }
  }

  // Blue orb body (swirling dark-blue eye, white-cyan rim, 4 spiraling suction tongues)
  const E = r + (7 + 2 * cB) * L.s;
  const xa = maxi(floori(pos.bx - E), 0), xb = mini(ceili(pos.bx + E), buf.w - 1);
  const ya = maxi(floori(pos.by - E), 0), yb = mini(ceili(pos.by + E), buf.h - 1);
  for (let y = ya; y <= yb; y++) {
    const dy = y + 0.5 - pos.by;
    for (let x = xa; x <= xb; x++) {
      const dx = x + 0.5 - pos.bx, d = Math.hypot(dx, dy);
      if (d > E) continue;
      const ang = Math.atan2(dy, dx);
      if (d < r - 1.1 * L.s) {
        const sw = Math.sin(ang * 3 + d * 0.55 / L.s - tt * (14 + 6 * cB));
        putPx(buf, x, y, d < r * 0.44 ? P0 : sw > 0.32 ? P2 : P1, 1);
      } else if (d < r + 0.6 * L.s) {
        putPx(buf, x, y, Math.sin(ang * 5 - tt * 18) > -0.25 ? P5 : P4, 1);
      } else {
        const e = (d - r) / L.s;
        const arm = Math.pow(0.5 + 0.5 * Math.sin(ang * 4 - e * 0.62 - tt * (13 + 6 * cB)), 2.3);
        const h = 1.4 + (4.8 + 2.2 * cB) * arm;
        if (e <= h) {
          const fq = e / h;
          putPx(buf, x, y, fq < 0.32 ? P4 : fq < 0.70 ? P3 : P2, 1 - fq * 0.72);
        }
      }
    }
  }

  if (u < 0.048) drawSparkle(buf, pos.bx, pos.by, 12 * L.s * (1 - u / 0.048), P5, P4, 0.85, p.glow * 0.45, 0.85);
  if (p.glow > 0) {
    ringGlow(buf, pos.bx, pos.by, maxf(0, r - 0.5), r + (14 + 3 * cB) * L.s, p.glow * (0.48 + 0.14 * cB), p.glow_tone);
    buf.glow(pos.bx, pos.by, r + 22 * L.s, p.glow * (0.24 + 0.08 * cB), p.glow_tone * 0.8);
    buf.glow(pos.bx, L.oy - 2 * L.s, 30 * L.s, p.glow * 0.2, p.glow_tone * 0.7, 0.32);
  }
}

// ---- Part 2: Red Repulsion Orb
function renderRedOrb(buf, p, st, u, L) {
  if (u < L.tRed || u >= L.tMerge) return;
  const tt = u * 5.0;
  const pos = orbPos(L, u);
  const cR = clamp((u - L.tRed) / maxf(L.tOrbit - L.tRed, 0.01), 0, 1);
  const grow = easeOutBack(clamp((u - L.tRed) / 0.06, 0, 1));
  const r = p.orb_radius * (0.44 + 0.44 * grow + 0.22 * easeInQuad(cR)) * (1 + 0.09 * Math.cos(tt * (20 + 12 * cR)));

  // Red binary-spiral ribbon during orbit -> merge
  if (u >= L.tOrbit) {
    const steps = 16;
    const span = 0.052;
    for (let i = 1; i <= steps; i++) {
      const u0 = maxf(L.tOrbit, u - span * (1 - (i - 1) / steps));
      const u1 = maxf(L.tOrbit, u - span * (1 - i / steps));
      if (u1 <= u0 + 1e-5) continue;
      const a = orbPos(L, u0), b = orbPos(L, u1);
      const fade = i / steps;
      buf.linePx(roundi(a.rx), roundi(a.ry), roundi(b.rx), roundi(b.ry), fade > 0.65 ? P5 : P4, fade);
      if (fade > 0.35) buf.linePx(roundi(a.rx), roundi(a.ry + 1), roundi(b.rx), roundi(b.ry + 1), P3, fade * 0.7);
    }
  }

  // Outward repulsion ripples
  for (let i = 0; i < 2; i++) {
    const q = fposmod((u - L.tRed) * (3.6 + 2.0 * cR) + i * 0.5, 1);
    const rr = lerp(4 * L.s, (22 + 12 * cR) * L.s, easeOutQuad(q));
    const al = (1 - q) * 0.78;
    if (al > 0.05) {
      const steps = Math.ceil(rr * TAU * 0.8) + 12;
      for (let j = 0; j < steps; j++) {
        const g = (j / steps) * TAU;
        if (Math.cos(g * 5 - tt * 7 + i * 2) < -0.3) continue;
        const py = pos.ry + Math.sin(g) * rr;
        if (py > L.oy - 1) continue;
        buf.plot(roundi(pos.rx + Math.cos(g) * rr), roundi(py), q < 0.3 ? P5 : P4, al);
      }
    }
  }

  // Outward bursting sparks
  for (const sp of st.redSparks) {
    const q = fposmod((u - L.tRed) * sp.freq + sp.ph, 1);
    const d0 = r * 0.55 + sp.sp * easeOutQuad(q);
    const d1 = maxf(r * 0.4, d0 - sp.len * (1 - q * 0.5));
    const x0 = pos.rx + Math.cos(sp.a) * d1, y0 = pos.ry + Math.sin(sp.a) * d1;
    const x1 = pos.rx + Math.cos(sp.a) * d0, y1 = pos.ry + Math.sin(sp.a) * d0;
    if (y1 > L.oy - 1) continue;
    const al = (1 - q) * smoothstep(0, 0.1, q);
    if (al > 0.06) buf.linePx(roundi(x0), roundi(y0), roundi(x1), roundi(y1), sp.hot && q < 0.4 ? P5 : P4, al);
  }

  // Red orb body (white-hot core, crimson mantle, radiating spiky corona)
  const E = r + (7 + 2.5 * cR) * L.s;
  const xa = maxi(floori(pos.rx - E), 0), xb = mini(ceili(pos.rx + E), buf.w - 1);
  const ya = maxi(floori(pos.ry - E), 0), yb = mini(ceili(pos.ry + E), buf.h - 1);
  for (let y = ya; y <= yb; y++) {
    const dy = y + 0.5 - pos.ry;
    for (let x = xa; x <= xb; x++) {
      const dx = x + 0.5 - pos.rx, d = Math.hypot(dx, dy);
      if (d > E) continue;
      const ang = Math.atan2(dy, dx);
      if (d < r * 0.54) {
        putPx(buf, x, y, P5, 1);
      } else if (d < r + 0.35 * L.s) {
        const fq = (d - r * 0.54) / maxf(r * 0.46 + 0.35 * L.s, 0.5);
        putPx(buf, x, y, fq < 0.45 ? P4 : P3, 1);
      } else {
        const e = (d - r) / L.s;
        const spike = Math.pow(0.5 + 0.5 * Math.cos(ang * 7 + tt * (18 + 8 * cR)), 2.8) * (0.6 + 0.4 * noise2(ang * 2 + tt * 12, 3));
        const h = 1.2 + (5.5 + 2.6 * cR) * spike;
        if (e <= h) {
          const fq = e / h;
          putPx(buf, x, y, fq < 0.3 ? P4 : fq < 0.65 ? P3 : P2, 1 - fq * 0.78);
        }
      }
    }
  }

  if (u - L.tRed < 0.044) drawSparkle(buf, pos.rx, pos.ry, 12 * L.s * (1 - (u - L.tRed) / 0.044), P5, P4, 0.85, p.glow * 0.45, 0.85);
  if (p.glow > 0) {
    buf.glow(pos.rx, pos.ry, r + (16 + 3 * cR) * L.s, p.glow * (0.48 + 0.12 * cR), p.glow_tone);
    buf.glow(pos.rx, pos.ry, r + 26 * L.s, p.glow * (0.22 + 0.08 * cR), p.glow_tone * 0.75);
    buf.glow(pos.rx, L.oy - 2 * L.s, 30 * L.s, p.glow * 0.22, p.glow_tone * 0.7, 0.32);
  }
}

// ---- Shared supersonic Mach pressure cones
function drawMachCones(buf, cx, cy, r, speedK, tt, L, back, strength) {
  if (speedK < 0.15 || strength <= 0.01) return;
  const cones = [
    { dx: 4 * L.s, ry: r * 1.38, rx: r * 0.55, w: 2.4, v0: L7, v1: L6, a: 0.92 * speedK },
    { dx: -14 * L.s, ry: r * 1.56, rx: r * 0.64, w: 1.8, v0: L6, v1: L5, a: 0.70 * speedK },
    { dx: -34 * L.s, ry: r * 1.28, rx: r * 0.52, w: 1.3, v0: L5, v1: L4, a: 0.46 * speedK },
  ];
  for (let k = 0; k < cones.length; k++) {
    const c = cones[k];
    const x0 = cx + c.dx;
    for (let a = -1.28; a <= 1.28; a += 0.06) {
      const ca = Math.cos(a), sa = Math.sin(a);
      const px = x0 + (ca - 0.55) * c.rx;
      const py = cy + sa * c.ry;
      if (py > L.oy + 0.5) continue;
      if ((sa < -0.15) !== back) continue;
      if (!back && (px - cx) * (px - cx) + (py - cy) * (py - cy) < (r - 0.2) * (r - 0.2)) continue;
      const edge = 1 - Math.abs(a) / 1.28;
      const flutter = 0.7 + 0.3 * Math.sin(a * 7 + tt * 28 + k * 2);
      const al = clamp(c.a * edge * flutter * strength, 0, 1);
      if (al < 0.08) continue;
      buf.plot(roundi(px), roundi(py), edge > 0.55 ? c.v0 : c.v1, al);
      if (c.w > 1.5) buf.plot(roundi(px - 1), roundi(py), c.v1, al * 0.75);
      if (c.w > 2.0 && edge > 0.4) buf.plot(roundi(px - 2), roundi(py), L4, al * 0.5);
    }
  }
}

// ---- Part 3: Floor Scorch Trench, Cracks & Hover Gravity Rings
function renderScorch(buf, p, st, u, L) {
  const tt = u * 5.0;
  const vs = voidState(L, p, u);
  const hole = vs.active && vs.r > 3 ? { x: vs.x, y: vs.y, r: vs.r - 0.5 } : null;

  // Hovering pulsing ground gravity rings under the poised dark orb
  if (vs.active && u >= L.tStill && u < L.tLaunch) {
    for (let i = 0; i < 2; i++) {
      const q = fposmod(tt * 1.65 + i * 0.5, 1);
      const pr = (16 + q * 28) * L.s;
      const pa = 0.68 * (1 - q);
      drawBand(buf, vs.x, L.oy + 0.5, pr, 0.22, 1.6, pa, L6, L4, 0, false);
    }
    if (p.glow > 0) safeGlow(buf, vs.x, L.oy - 1 * L.s, minf(56 * L.s, vs.r * 2.2), p.glow * 0.34 * vs.heat, p.glow_tone * 0.75, 0.28, hole);
  }

  // Floor scorch trench & impact cracks after launch
  if (u >= L.tLaunch) {
    const xStart = L.mergeX + 6 * L.s;
    const xEnd = u < L.tStop ? vs.x + 8 * L.s : L.endX + 8 * L.s;
    const cool = u < L.tPop ? 1 : 1 - smoothstep(L.tPop, 0.96, u);
    const hitCool = u < L.tHit ? 0 : 1 - smoothstep(L.tHit + 0.03, 0.94, u);

    if (xEnd > xStart + 2 && cool > 0.01) {
      const xa = maxi(floori(xStart - 4 * L.s), 0), xb = mini(ceili(xEnd + 4 * L.s), buf.w - 1);
      const ya = maxi(floori(L.oy - 3 * L.s), 0), yb = mini(ceili(L.oy + 9 * L.s), buf.h - 1);
      for (let y = ya; y <= yb; y++) {
        const ly = (y + 0.5 - L.oy) / L.s;
        for (let x = xa; x <= xb; x++) {
          const fq = clamp((x + 0.5 - xStart) / maxf(1, xEnd - xStart), 0, 1);
          const taper = Math.sin(PI * Math.pow(fq, 0.72));
          const halfY = 1.6 + 3.4 * taper;
          const d = Math.abs(ly - 1.5) / halfY;
          if (d > 1.15) continue;
          const n = noise2((x / L.s) * 0.28 + st.seedVal, ly * 0.45);
          if (d > 0.72 + n * 0.32) continue;
          const hot = (1 - d) * cool * (0.65 + 0.35 * n);
          const v = hot > 0.68 ? L6 : hot > 0.44 ? L5 : hot > 0.24 ? L3 : L1;
          const a = minf(1, cool * 1.45 * (1 - d * 0.65));
          buf.plot(x, y, v, a);
        }
      }
      if (p.glow > 0) {
        for (let gx = xStart + 14 * L.s; gx < xEnd - 8 * L.s; gx += 26 * L.s) {
          const k = clamp((gx - xStart) / maxf(1, xEnd - xStart), 0, 1);
          const gk = 0.20 * cool * Math.sin(PI * k) * p.glow;
          if (gk > 0.01) safeGlow(buf, gx, L.oy, 16 * L.s, gk, p.glow_tone * 0.7, 0.35, hole);
        }
      }
    }

    // Impact cracks radiating from target feet
    if (hitCool > 0.01) {
      const crackAngles = [-0.28, -0.10, 0.08, 0.24, PI - 0.22, PI + 0.14];
      for (let i = 0; i < crackAngles.length; i++) {
        const ang = crackAngles[i];
        const len = (18 + (i % 3) * 9) * L.s * (0.6 + 0.4 * hitCool);
        const x1 = L.targetX + Math.cos(ang) * len;
        const y1 = L.oy + 1 * L.s + Math.sin(ang) * len * 0.24;
        const xm = (L.targetX + x1) * 0.5 + (i % 2 ? 2 : -2) * L.s;
        const ym = (L.oy + 1 * L.s + y1) * 0.5 + (i % 2 ? -1 : 1.2) * L.s;
        buf.linePx(roundi(L.targetX), roundi(L.oy + 1 * L.s), roundi(xm), roundi(ym), hitCool > 0.65 ? L7 : hitCool > 0.35 ? L6 : L4, hitCool * 0.9);
        buf.linePx(roundi(xm), roundi(ym), roundi(x1), roundi(y1), L4, hitCool * 0.7);
      }
    }

    // Floor shockwave rings at target hit and terminal pop
    const floorEvents = [
      { t0: L.tHit, dur: 0.10, x: L.targetX, r0: 10 * L.s, r1: 82 * L.s, th: 2.8, hot: true },
      { t0: L.tPop, dur: 0.09, x: L.endX, r0: 6 * L.s, r1: 56 * L.s, th: 2.2, hot: false },
    ];
    for (const ev of floorEvents) {
      const q = (u - ev.t0) / ev.dur;
      if (q < 0 || q >= 1) continue;
      const rr = lerp(ev.r0, ev.r1, easeOutCubic(q));
      drawBand(buf, ev.x, L.oy + 0.5, rr, 0.20, maxf(1, ev.th * (1 - q)), minf(1, (1 - q) * 1.4), L6, L4, 0, ev.hot && q < 0.35);
    }

    // Trench dust puffs kicked up behind flying orb
    for (const d of st.trenchDust) {
      const t0 = lerp(L.tLaunch, L.tStop, d.frac);
      const age = u - t0;
      if (age < 0 || age > d.life) continue;
      const q = age / d.life;
      const gx = lerp(L.mergeX, L.endX, easeOutQuad(d.frac));
      const px = gx + d.vx * age * 2.2;
      const py = L.oy - 2 * L.s + d.vy * age * 2.2 + 24 * L.s * age * age;
      buf.puff(px, minf(L.oy - 1, py), d.r0 * (1 + q * 0.4), L2, (1 - q) * 0.7, 0.5);
    }
  }
}

// ---- Part 4: Back Orbital Ring, Back Mach Cones & Kinetic Wake Tunnel
function renderVoidBack(buf, p, st, u, L) {
  const tt = u * 5.0;
  const vs = voidState(L, p, u);
  if (!vs.active || vs.r < 6 * L.s || u < L.tStill) return;

  // Far half of tilted 3D orbital ring
  drawBand(buf, vs.x, vs.y, vs.r * 1.45, 0.28, 2.0, 0.85, L6, L4, -1, true);

  // Hovering inward suction streaks
  if (u < L.tLaunch) {
    for (const m of st.hoverStreaks) {
      const q = fposmod((u - L.tStill) * m.freq * 1.6 + m.ph, 1);
      const d1 = lerp(vs.r + 42 * L.s, vs.r + 2 * L.s, easeInQuad(q));
      const d0 = lerp(vs.r + 42 * L.s, vs.r + 2 * L.s, easeInQuad(maxf(0, q - 0.14)));
      const x0 = vs.x + Math.cos(m.a) * d0, y0 = minf(L.oy - 2, vs.y + Math.sin(m.a) * d0);
      const x1 = vs.x + Math.cos(m.a) * d1, y1 = minf(L.oy - 2, vs.y + Math.sin(m.a) * d1);
      const al = smoothstep(0, 0.18, q) * (1 - smoothstep(0.85, 1, q));
      if (al > 0.05) buf.linePx(roundi(x0), roundi(y0), roundi(x1), roundi(y1), m.hot ? L7 : L5, al * 0.85);
    }
  }

  // Supersonic back Mach cones & horizontal kinetic wake streaks
  drawMachCones(buf, vs.x, vs.y, vs.r, vs.speedK, tt, L, true, p.mach_cones);
  if (vs.speedK >= 0.15 && p.mach_cones > 0.01) {
    const wakeLen = minf(vs.x - L.mergeX + 12 * L.s, 108 * L.s * vs.speedK);
    if (wakeLen > 8 * L.s) {
      for (let i = 0; i < 4; i++) {
        const px = vs.x - vs.r * 0.9 - i * 16 * L.s - fposmod(tt * 140 * L.s, 16 * L.s);
        if (px < L.mergeX - 8 * L.s) continue;
        buf.disc(px, vs.y + Math.sin(tt * 18 + i * 2) * 3 * L.s, vs.r * (0.58 - i * 0.1), L2, L1, 0.24 * vs.speedK * (1 - i * 0.2));
      }
      for (let i = 0; i < 7; i++) {
        const ly = vs.y + (i - 3) * (vs.r * 0.34) + Math.sin(tt * 24 + i * 2.1) * 2.2 * L.s;
        if (ly > L.oy - 2) continue;
        const l0 = vs.x - vs.r * 0.55 - (i % 3) * 7 * L.s;
        const l1 = maxf(L.mergeX - 10 * L.s, l0 - wakeLen * (0.52 + 0.48 * (((i * 37) % 10) / 10)));
        const col = i === 3 ? L7 : i === 2 || i === 4 ? L6 : L5;
        buf.linePx(roundi(l1), roundi(ly), roundi(l0), roundi(ly), col, 0.78 * vs.speedK * minf(1, p.mach_cones));
      }
    }
  }
}

// ---- Part 5: Pitch-Black Void Core, Front Rings/Cones, Forked Lightning, Shards & Pop
function renderVoidCore(buf, p, st, u, L) {
  const tt = u * 5.0;
  const vs = voidState(L, p, u);
  const hole = vs.active && vs.r > 3 ? { x: vs.x, y: vs.y, r: vs.r - 0.6 } : null;

  // Cross-polarity lightning arcs jumping between Blue & Red during late charge and spiral
  if (p.lightning > 0 && u >= L.tOrbit - 0.08 && u < L.tMerge) {
    const pos = orbPos(L, u);
    const nCross = roundi(st.crossArcs.length * minf(1, p.lightning));
    for (let i = 0; i < nCross; i++) {
      const a = st.crossArcs[i];
      const t0 = lerp(L.tOrbit - 0.08, L.tMerge - 0.015, a.frac);
      const q = (u - t0) / a.dur;
      if (q < 0 || q >= 1) continue;
      drawBolt(buf, pos.bx, pos.by, pos.rx, pos.ry, a.pts, q < 0.5 || a.hot ? L7 : L6, L5, minf(1, (1 - q) * 1.6), a.fk);
    }
  }

  // Organic air shockwave rings (merge, launch, target hit, collapse pop)
  const airRings = [
    { t0: L.tMerge, dur: 0.055, x: L.mergeX, y: L.mergeY, r0: 8 * L.s, r1: 68 * L.s, th: 2.4, seed: 1.1 },
    { t0: L.tLaunch, dur: 0.050, x: L.mergeX, y: L.mergeY, r0: p.void_radius * 0.7, r1: 60 * L.s, th: 2.2, seed: 6.1 },
    { t0: L.tHit, dur: 0.054, x: L.targetX, y: L.mergeY, r0: p.void_radius * 0.75, r1: 72 * L.s, th: 2.6, seed: 8.4 },
    { t0: L.tPop, dur: 0.052, x: L.endX, y: L.mergeY, r0: 4 * L.s, r1: 52 * L.s, th: 2.0, seed: 11.7 },
  ];
  for (const r of airRings) {
    const q = (u - r.t0) / r.dur;
    if (q < 0 || q >= 1) continue;
    const rr = lerp(r.r0, r.r1, easeOutCubic(q));
    const steps = Math.ceil(rr * TAU * 1.1) + 16;
    const breakThr = -0.7 + q * 1.05;
    for (let i = 0; i < steps; i++) {
      const g = (i / steps) * TAU;
      const py = r.y + Math.sin(g) * rr;
      if (py > L.oy + 0.5) continue;
      const segWave = Math.sin(g * 5 + r.seed) * 0.65 + Math.cos(g * 9 - r.seed * 1.7) * 0.35;
      if (segWave < breakThr) continue;
      const px = r.x + Math.cos(g) * rr;
      const al = minf(1, (1 - q) * 1.5);
      buf.plot(roundi(px), roundi(py), q < 0.32 ? L7 : L6, al);
      if (r.th * (1 - q) > 1.2) buf.plot(roundi(r.x + Math.cos(g) * (rr - 1)), roundi(r.y + Math.sin(g) * (rr - 1)), L5, al * 0.75);
    }
  }

  // Void Sphere itself (pitch-black event horizon + blazing rim + crawling plasma tongues)
  if (vs.active && vs.r >= 0.8) {
    const tailReach = (12 * vs.heat + 22 * vs.speedK) * L.s;
    const xa = maxi(floori(vs.x - vs.r - tailReach - 2), 0);
    const xb = mini(ceili(vs.x + vs.r + 10 * vs.heat * L.s + 2), buf.w - 1);
    const ya = maxi(floori(vs.y - vs.r - 11 * vs.heat * L.s - 2), 0);
    const yb = mini(ceili(vs.y + vs.r + 11 * vs.heat * L.s + 2), buf.h - 1);

    for (let y = ya; y <= yb; y++) {
      const dy = y + 0.5 - vs.y;
      for (let x = xa; x <= xb; x++) {
        const dx = x + 0.5 - vs.x;
        const d = Math.hypot(dx, dy);
        if (d < vs.r - 0.6 * L.s) {
          const e = (vs.r - d) / L.s, ang = Math.atan2(dy, dx);
          if (e < 1.6 && Math.cos(ang - 0.55) > 0.62) putPx(buf, x, y, L2, 1);
          else if (vs.r > 10 * L.s && (dx + vs.r * 0.42) ** 2 + (dy + vs.r * 0.42) ** 2 < 2.2 * L.s * L.s) putPx(buf, x, y, L3, 1);
          else putPx(buf, x, y, L0, 1);
          continue;
        }
        const e = (d - (vs.r - 0.6 * L.s)) / L.s;
        if (e < 1.3) {
          const ang = Math.atan2(dy, dx);
          putPx(buf, x, y, Math.sin(ang * 9 + tt * 20) > -0.45 ? L7 : L6, 1);
          continue;
        }
        const ang = Math.atan2(dy, dx);
        const backBias = vs.speedK > 0.05 ? Math.pow(maxf(0, -Math.cos(ang)), 1.45) * (1.1 + vs.speedK * 2.1) : 0.45;
        const topBias = maxf(0, -Math.sin(ang)) * (1 - 0.55 * vs.speedK);
        const a1 = ang - tt * 2.6, a2 = ang + tt * 4.2;
        const t1 = Math.pow(0.5 + 0.5 * Math.cos(a1 * 8), 2.4) * (0.55 + 0.45 * noise2(tt * 9 + ang * 2.3, 1));
        const t2 = Math.pow(0.5 + 0.5 * Math.cos(a2 * 14), 3.0) * (0.5 + 0.5 * noise2(tt * 14 - ang * 3.1, 2));
        const h = vs.heat * (0.35 + 0.68 * topBias + 0.9 * backBias) * (1.8 + 10.5 * t1 + 5.8 * t2);
        if (e > h + 1.2) continue;
        const fq = (e - 1.2) / maxf(0.5, h);
        const v = fq < 0.16 ? L7 : fq < 0.38 ? L6 : fq < 0.62 ? L5 : fq < 0.84 ? L4 : L3;
        const al = fq < 0.78 ? 1 : (1 - fq) * 4.5;
        putPx(buf, x, y, v, al);
      }
    }

    // Front orbital ring, tightening hover suction ring & front Mach cones
    if (vs.r > 8 * L.s && u >= L.tStill) {
      if (u < L.tLaunch) {
        const cu = fposmod(tt * 2.2, 1);
        const rr = vs.r + 30 * L.s * (1 - easeInQuad(cu));
        const steps = Math.ceil(rr * TAU * 0.9) + 14;
        for (let i = 0; i < steps; i++) {
          const g = (i / steps) * TAU;
          const py = vs.y + Math.sin(g) * rr;
          if (py > L.oy + 0.5 || Math.sin(g * 4 - tt * 9) <= -0.2) continue;
          buf.plot(roundi(vs.x + Math.cos(g) * rr), roundi(py), cu > 0.68 ? L6 : L4, 0.3 + 0.5 * cu);
        }
      }
      drawBand(buf, vs.x, vs.y, vs.r * 1.45, 0.28, 2.2, 0.92, L7, L5, 1, true);
      drawMachCones(buf, vs.x, vs.y, vs.r, vs.speedK, tt, L, false, p.mach_cones);
    }

    // Trailing sparks streaming off flying Void Sphere (spawn strictly outside event horizon)
    if (u >= L.tLaunch && u < L.tStop) {
      for (const sp of st.wakeSparks) {
        const q = fposmod((u - L.tLaunch) * sp.freq + sp.ph, 1);
        const rimAng = PI * 0.5 + (sp.a / TAU) * PI; // rear hemisphere (left-facing)
        const sx = vs.x + Math.cos(rimAng) * (vs.r + 2 * L.s) - sp.sp * q;
        const sy = vs.y + Math.sin(rimAng) * (vs.r + 1.5 * L.s) + sp.vy * q;
        if (sx < L.mergeX - 18 * L.s || sy > L.oy - 1) continue;
        const dx = sx - vs.x, dy = sy - vs.y;
        if (dx * dx + dy * dy < (vs.r + 1.2 * L.s) ** 2) continue;
        const al = (1 - q) * smoothstep(0, 0.08, q);
        if (al > 0.06) buf.linePx(roundi(sx), roundi(sy), roundi(sx - sp.len * (1 - q * 0.5)), roundi(sy), sp.hot && q < 0.35 ? L7 : L6, al);
      }
    }

    // Annulus-only violet light halo around the event horizon (keeps black core pitch-black!)
    if (p.glow > 0) {
      ringGlow(buf, vs.x, vs.y, maxf(0, vs.r - 0.3), vs.r + 16 * L.s, p.glow * 0.58 * vs.heat, minf(1, p.glow_tone + 0.1));
      ringGlow(buf, vs.x, vs.y, vs.r, minf(56 * L.s, vs.r + 32 * L.s), p.glow * 0.34 * vs.heat, p.glow_tone * 0.85);
    }
  }

  // Hover & Launch ground-stabbing forked lightning arcs (anchor on lower event horizon rim so black interior stays pure)
  if (p.lightning > 0 && u >= L.tStill + 0.015 && u < L.tStop + 0.04) {
    const drawGroup = (list, tA, tB) => {
      const count = roundi(list.length * minf(1, p.lightning));
      for (let i = 0; i < count; i++) {
        const a = list[i];
        const t0 = lerp(tA, tB, a.frac);
        const q = (u - t0) / a.dur;
        if (q < 0 || q >= 1) continue;
        const sv = voidState(L, p, clamp(u, L.tStill, L.tStop));
        const rimAng = PI * 0.5 + clamp(a.sxOff / maxf(10 * L.s, 1), -1, 1) * 0.72;
        const x0 = sv.x + Math.cos(rimAng) * (sv.r + 0.6 * L.s);
        const y0 = minf(L.oy - 4 * L.s, sv.y + Math.sin(rimAng) * (sv.r + 0.6 * L.s));
        const x1 = clamp(sv.x + a.gxOff, L.ox + 16 * L.s, L.endX + 18 * L.s);
        const al = minf(1, (1 - q) * 1.5);
        drawBolt(buf, x0, y0, x1, L.oy, a.pts, q < 0.5 || a.hot ? L7 : L6, L5, al, a.fk);
        if (p.glow > 0) safeGlow(buf, (x0 + x1) * 0.5, (y0 + L.oy) * 0.5, 13 * L.s, p.glow * 0.28 * (1 - q), p.glow_tone, 1, hole);
      }
    };
    drawGroup(st.hoverArcs, L.tStill + 0.015, L.tLaunch - 0.01);
    drawGroup(st.launchArcs, L.tLaunch, L.tStop);
  }

  // Target collision dark 4-point star + flare + sparks
  const hu = (u - L.tHit) / 0.046;
  if (hu >= 0 && hu < 1) {
    drawSparkle(buf, L.targetX, L.mergeY, 34 * L.s * (1 - hu), L7, L5, 0.85 * (1 - hu), 0);
    if (hu < 0.55) {
      const len = 34 * L.s * (1 - hu / 0.55);
      const rot = 0.42 + hu * 1.4, c = Math.cos(rot), sn = Math.sin(rot);
      const b0 = ceili(len) + 2;
      const xa = maxi(floori(L.targetX - b0), 0), xb = mini(ceili(L.targetX + b0), buf.w - 1);
      const ya = maxi(floori(L.mergeY - b0), 0), yb = mini(ceili(L.mergeY + b0), buf.h - 1);
      for (let y = ya; y <= yb; y++) {
        const dy = y + 0.5 - L.mergeY;
        for (let x = xa; x <= xb; x++) {
          const dx = x + 0.5 - L.targetX;
          const uu = Math.abs(dx * c + dy * sn) / len, vv = Math.abs(-dx * sn + dy * c) / len;
          if (uu >= 1 || vv >= 1) continue;
          const f = Math.pow(uu, 0.38) + Math.pow(vv, 0.38);
          if (f > 1.06) continue;
          putPx(buf, x, y, f < 0.76 ? L0 : f < 0.92 ? L7 : L5, 1);
        }
      }
    }
    if (p.glow > 0) safeGlow(buf, L.targetX, L.mergeY, 48 * L.s, p.glow * 0.55 * (1 - hu), 0.9, 1, hole);
  }

  // Finger-flick launch sparkle & terminal collapse pop sparkle
  const lu = (u - L.tLaunch) / 0.032;
  if (lu >= 0 && lu < 1) drawSparkle(buf, L.ox + 28 * L.s, L.mergeY, 11 * L.s * (1 - lu), L7, L5, 0.78 * (1 - lu), p.glow * 0.35, 0.9);
  const pu = (u - L.tPop) / 0.052;
  if (pu >= 0 && pu < 1) {
    drawSparkle(buf, L.endX, L.mergeY, 24 * L.s * (1 - pu), L7, L5, 0.86 * (1 - pu), p.glow * 0.45, 0.9);
    if (pu < 0.35) buf.disc(L.endX, L.mergeY, 3.6 * L.s * (1 - pu / 0.35), L0, L1, 1);
  }

  // Ballistic obsidian shards (target impact + collapse pop) with ground bounce
  const drawShardList = (list, t0, originX, originY) => {
    const age = u - t0;
    if (age <= 0) return;
    const g = 340 * L.s;
    for (const b of list) {
      if (age >= b.life) continue;
      const dtSec = age * 5.0;
      const drag = 1.4;
      const f = (1 - Math.exp(-drag * dtSec)) / drag;
      let px = originX + b.ox + b.vx * f;
      let py = originY + b.oy + b.vy * f + 0.5 * g * dtSec * dtSec * 0.52;
      if (py > L.oy - 1) {
        const over = py - (L.oy - 1);
        py = L.oy - 1 - over * 0.28;
      }
      const fa = minf(1, (b.life - age) / 0.08);
      const ang = b.rot0 + b.va * dtSec;
      const ca = Math.cos(ang), sa = Math.sin(ang);
      const len = b.sz, wid = maxf(1.8 * L.s, len * 0.52);
      if (px < 4 || px > buf.w - 5 || py < 4 || py > buf.h - 5) continue;
      const pts = [
        [px + ca * len * 0.5, py + sa * len * 0.5],
        [px - ca * len * 0.5 - sa * wid * 0.5, py - sa * len * 0.5 + ca * wid * 0.5],
        [px - ca * len * 0.5 + sa * wid * 0.5, py - sa * len * 0.5 - ca * wid * 0.5],
      ];
      buf.polygon(pts, L2, fa);
      buf.linePx(roundi(pts[0][0]), roundi(pts[0][1]), roundi(pts[1][0]), roundi(pts[1][1]), L6, fa);
      buf.plot(roundi(pts[0][0]), roundi(pts[0][1]), L7, fa);
    }
  };
  drawShardList(st.hitShards, L.tHit, L.targetX, L.mergeY);
  drawShardList(st.popShards, L.tPop, L.endX, L.mergeY);
}

// ---- Part 6: 4-frame Localized Anime Impact Flash
function renderImpactFlash(buf, p, st, u, L, ctx) {
  const frameIdx = Math.floor((u - L.tMerge) * ctx.frames + 0.001);
  if (frameIdx < 0 || frameIdx >= 4) return;
  const inv = frameIdx === 2 || frameIdx === 3;
  const ink = inv ? L7 : L0;
  const paper = inv ? L0 : L7;
  const accent = inv ? L5 : L4;
  const set = st.impSets[frameIdx % 2], n = set.length, ph = st.impPh[frameIdx];
  const cx = L.mergeX, cy = L.mergeY;
  const x0 = maxi(floori(cx - 104 * L.s), 2), x1 = mini(ceili(cx + 112 * L.s), buf.w - 3);
  const y0 = maxi(floori(cy - 90 * L.s), 2), y1 = mini(ceili(L.oy + 4 * L.s), buf.h - 3);

  for (let y = y0; y <= y1; y++) {
    const dy = y + 0.5 - cy;
    for (let x = x0; x <= x1; x++) {
      const dx = x + 0.5 - cx;
      const rho = Math.hypot(dx, dy * 1.1);
      const ang = Math.atan2(dy * 1.1, dx);
      const star = (16 + 13 * Math.abs(Math.sin(ang * 4 + ph)) + 6 * Math.abs(Math.sin(ang * 8 + ph * 2.3))) * L.s;
      if (rho < star) {
        putPx(buf, x, y, rho < star * 0.36 ? paper : rho < star * 0.84 ? ink : accent, 1);
        continue;
      }
      const slot = Math.floor((fposmod(ang, TAU)) / (TAU / n));
      let hit = false;
      for (let k = -1; k <= 1; k++) {
        const l = set[(slot + k + n) % n];
        let d = fposmod(ang - l.a, TAU);
        if (d > PI) d = TAU - d;
        if (rho < l.inner || rho > l.outer) continue;
        const hw = l.w * clamp((rho - l.inner) / (26 * L.s), 0, 1) * clamp((l.outer - rho) / (14 * L.s), 0, 1);
        if (d * rho < maxf(0.55 * L.s, hw)) {
          putPx(buf, x, y, rho < l.inner + 14 * L.s ? paper : ink, 1);
          hit = true;
          break;
        }
      }
      if (!hit && rho < 42 * L.s && Math.abs(Math.sin(ang * 18 + ph)) > 0.74) {
        putPx(buf, x, y, paper, 0.85);
      }
    }
  }
  if (p.glow > 0) buf.glow(cx, cy, 78 * L.s, p.glow * (inv ? 0.52 : 0.68), inv ? 0.72 : 0.96);
}

function render(buf, p, st, u, ctx) {
  const L = layout(p, ctx);
  switch (String(p.part)) {
    case "blue_orb": renderBlueOrb(buf, p, st, u, L); break;
    case "red_orb": renderRedOrb(buf, p, st, u, L); break;
    case "scorch": renderScorch(buf, p, st, u, L); break;
    case "void_back": renderVoidBack(buf, p, st, u, L); break;
    case "void_core": renderVoidCore(buf, p, st, u, L); break;
    case "impact_flash": renderImpactFlash(buf, p, st, u, L, ctx); break;
  }
  return 1;
}

export default { ...schema, prepare, render };
