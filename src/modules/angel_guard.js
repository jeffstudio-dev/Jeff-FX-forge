// Angel Guard (天使守护):
// A golden summoning sigil ignites and calls forth a serene praying angel with lush arched crescent wings;
// she spreads her wings to unfold a blazing concentric sanctuary domain with cathedral light curtains,
// then dissolves tips-inward into fluttering golden feathers and light wisps while the domain persists and fades.
// Inspired by pixelfx's holy/angel-guard.js (MIT); rewritten natively for Jeff-FX-forge's stateless layer pipeline.

import schema from "../schema/angel_guard.js?v=4f7e1c7b79";
import { PI, TAU, clamp, lerp, minf, maxf, floori, ceili, roundi, smoothstep, fposmod } from "../core/math.js?v=4f7e1c7b79";

// 8-step warm gold palette midpoints (0 = deep chestnut, 7 = pure white)
const STEP = [0.0625, 0.1875, 0.3125, 0.4375, 0.5625, 0.6875, 0.8125, 0.9375];
const L0 = STEP[0], L1 = STEP[1], L2 = STEP[2], L3 = STEP[3], L4 = STEP[4], L5 = STEP[5], L6 = STEP[6], L7 = STEP[7];

const mini = (a, b) => (a < b ? a : b);
const maxi = (a, b) => (a > b ? a : b);

const seg = (t, a, b) => clamp((t - a) / maxf(b - a, 1e-5), 0, 1);
const easeOutCubic = (x) => { const k = 1 - clamp(x, 0, 1); return 1 - k * k * k; };
const easeInQuad = (x) => { const k = clamp(x, 0, 1); return k * k; };
const easeOutQuad = (x) => { const k = 1 - clamp(x, 0, 1); return 1 - k * k; };
const easeOutBack = (x, s = 1.70158) => {
  const k = clamp(x, 0, 1) - 1;
  return 1 + (s + 1) * k * k * k + s * k * k;
};

// Painter-order pixel write (so sprite shadows/eyelashes overwrite brighter backdrop inside the same buffer)
function setPx(buf, x, y, val, alpha) {
  const ix = roundi(x), iy = roundi(y);
  if (ix < 0 || iy < 0 || ix >= buf.w || iy >= buf.h || alpha <= 0.01) return;
  const i = iy * buf.w + ix;
  if (alpha >= 0.96 || buf.a[i] <= 0.01) {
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

function addLightPx(buf, x, y, k, tone) {
  const ix = roundi(x), iy = roundi(y);
  if (ix < 0 || iy < 0 || ix >= buf.w || iy >= buf.h || k <= 0.004) return;
  if (!buf.l) {
    buf.l = new Float32Array(buf.w * buf.h);
    buf.lt = new Float32Array(buf.w * buf.h);
  }
  const i = iy * buf.w + ix;
  buf.l[i] += k;
  buf.lt[i] += k * tone;
  buf.lx0 = mini(buf.lx0, ix); buf.ly0 = mini(buf.ly0, iy);
  buf.lx1 = maxi(buf.lx1, ix); buf.ly1 = maxi(buf.ly1, iy);
}

// Hand-pixeled Serene Praying Angel Sprite (57 x 66, center col = 28)
const ANGEL_BODY_A = [
  ".........................4567654.........................",
  ".......................45677777654.......................",
  "......................4567777777654......................",
  ".....................356777777777653.....................",
  ".....................356676777676653.....................",
  "....................34565667676656543....................",
  "....................34565567676556543....................",
  "....................34564556565546543....................",
  "...................3456546655566456543...................",
  "..................345653566646665356543..................",
  "...................3465366667666635643...................",
  "....................35633126762133653....................",
  "...................3465356677766535643...................",
  "..................345653466676664356543..................",
  "...................3455335654565335543...................",
  "....................34543346664334543....................",
  "....................34433233233233443....................",
  ".....................343345626543343.....................",
  ".....................345436727634543.....................",
  "....................35643577277534653....................",
  "...................3575346762676435753...................",
  "..................357534676424676435753..................",
  ".................35763577532323577536753.................",
  ".................35765775324342357756753.................",
  ".................35767642353535324676753.................",
  ".................35754235763436753245753.................",
  ".................35743357754645775334753.................",
  ".................36743467643434676434763.................",
  "................3577435775435345775347753................",
  "...............357753467753464357764357753...............",
  ".............3577533577643575753467753357753.............",
  "...........3567753.3577644674764467753.3577653...........",
  ".........35677643.357764357737753467753.34677653.........",
  ".......356776532.35776433576267533467753.235677653.......",
  ".....356776532..3567753356752576533577653..235677653.....",
  "....35677543...356776433567525765334677653...34577653....",
  "...3567643....35677653.35675257653.35677653....3467653...",
  "..3567532....35677653..35675157653..35677653....2357653..",
  "..356642.....35677653..35675157653..35677653.....246653..",
  "..35653.....35677653...35675157653...35677653.....35653..",
  "..34542.....35677653....357616753....35677653.....24543..",
  "...3442....35677653.....357616753.....35677653....2443...",
  "....332....35677653.....357616753.....35677653....233....",
  ".....22...35677653......357616753......35677653...22.....",
  "..........35677653......357616753......35677653..........",
  "..........35677643......357515753......34677653..........",
  "..........3567753.......357515753.......3577653..........",
  "...........3567743......357515753......3477653...........",
  "...........356763.......357515753.......367653...........",
  "............356743.......3671763.......347653............",
  "............35663........3671763........36653............",
  ".............35543.......3571753.......34553.............",
  ".............3443........3571753........3443.............",
  "..............343........3561653........343..............",
  "..............33.........3561763.........33..............",
  "...............3.........3561753.........3...............",
  "..........................351753.........................",
  "..........................352753.........................",
  "..........................342753.........................",
  "...........................32763.........................",
  "............................3763.........................",
  "............................3653.........................",
  "............................3653.........................",
  "............................3543.........................",
  "............................333..........................",
  ".........................................................",
];

// Gentle hover flutter frame B (floating S-ribbons & cloak hems billow 1px)
const ANGEL_BODY_B = [
  ".........................4567654.........................",
  ".......................45677777654.......................",
  "......................4567777777654......................",
  ".....................356777777777653.....................",
  ".....................356676777676653.....................",
  "....................34565667676656543....................",
  "....................34565567676556543....................",
  "....................34564556565546543....................",
  "...................3456546655566456543...................",
  "..................345653566646665356543..................",
  "...................3465366667666635643...................",
  "....................35633126762133653....................",
  "...................3465356677766535643...................",
  "..................345653466676664356543..................",
  "...................3455335654565335543...................",
  "....................34543346664334543....................",
  "....................34433233233233443....................",
  ".....................343345626543343.....................",
  ".....................345436727634543.....................",
  "....................35643577277534653....................",
  "...................3575346762676435753...................",
  "..................357534676424676435753..................",
  ".................35763577532323577536753.................",
  ".................35765775324342357756753.................",
  ".................35767642353535324676753.................",
  ".................35754235763436753245753.................",
  ".................35743357754645775334753.................",
  ".................36743467643434676434763.................",
  "................3577435775435345775347753................",
  "...............357753467753464357764357753...............",
  ".............3577533577643575753467753357753.............",
  "..........3567753..3577644674764467753..3577653..........",
  "........35677643..357764357737753467753..34677653........",
  "......356776532..35776433576267533467753..235677653......",
  "....356776532...3567753356752576533577653...235677653....",
  "...35677543....356776433567525765334677653....34577653...",
  "..3567643.....35677653.35675257653.35677653.....3467653..",
  ".3567532.....35677653..35675157653..35677653.....2357653.",
  ".356642.....35677653...35675157653...35677653.....246653.",
  ".35653.....35677653....35675157653....35677653.....35653.",
  "..34542....35677653.....357616753.....35677653....24543..",
  "...3442...35677653......357616753......35677653...2443...",
  "....332...35677653......357616753......35677653...233....",
  ".....2...35677653.......357616753.......35677653...2.....",
  ".........35677653.......357616753.......35677653.........",
  ".........35677643.......357515753.......34677653.........",
  ".........3567753........357515753........3577653.........",
  "..........3567743.......357515753.......3477653..........",
  "..........356763........357515753........367653..........",
  "...........356743........3671763........347653...........",
  "...........35663.........3671763.........36653...........",
  "............35543........3571753........34553............",
  "............3443.........3571753.........3443............",
  ".............343.........3561653.........343.............",
  ".............33..........3561763..........33.............",
  "..............3..........3561753..........3..............",
  "..........................351753.........................",
  "..........................352753.........................",
  "..........................342753.........................",
  "...........................32763.........................",
  "............................3763.........................",
  "............................3653.........................",
  "............................3653.........................",
  "............................3543.........................",
  "............................333..........................",
  ".........................................................",
];

// Build the arched crescent feathered wing bitmap once (52 x 66, mirrored for Left)
function buildWingSprite() {
  const W = 52, H = 66;
  const pivotX = 2, pivotY = 48;
  const mask = new Uint8Array(W * H);
  const owner = new Int8Array(W * H).fill(-1);
  const fProg = new Float32Array(W * H);
  const gridStep = new Uint8Array(W * H);
  const gridDist = new Float32Array(W * H);

  const bz = (p0, p1, p2, p3, u) => {
    const m = 1 - u;
    return m * m * m * p0 + 3 * m * m * u * p1 + 3 * m * u * u * p2 + u * u * u * p3;
  };

  const leadY = new Float32Array(W).fill(999);
  for (let i = 0; i <= 420; i++) {
    const u = i / 420;
    const x = bz(0, 15, 42, 49.5, u);
    const y = bz(44, 26, 30, 0.5, u);
    const ix = clamp(roundi(x), 0, W - 1);
    if (y < leadY[ix]) leadY[ix] = y;
  }
  for (let x = 1; x < W; x++) if (leadY[x] > 900) leadY[x] = leadY[x - 1];

  const coreLowY = new Float32Array(W).fill(-1);
  for (let i = 0; i <= 420; i++) {
    const u = i / 420;
    const x = bz(0, 16, 38, 48.5, u);
    const y = bz(54, 56, 42, 6, u);
    const ix = clamp(roundi(x), 0, W - 1);
    if (y > coreLowY[ix]) coreLowY[ix] = y;
  }
  for (let x = 1; x < W; x++) if (coreLowY[x] < 0) coreLowY[x] = coreLowY[x - 1];

  const feathers = [
    { x0: 39, y0: 21, xc: 45, yc: 11, x1: 50, y1: 0, w: 2.9, kind: 0 },
    { x0: 35, y0: 27, xc: 44, yc: 18, x1: 50, y1: 9, w: 3.5, kind: 0 },
    { x0: 30, y0: 33, xc: 42, yc: 26, x1: 49, y1: 17, w: 3.9, kind: 0 },
    { x0: 26, y0: 37, xc: 39, yc: 33, x1: 47, y1: 25, w: 4.2, kind: 0 },
    { x0: 22, y0: 41, xc: 36, yc: 39, x1: 45, y1: 32, w: 4.4, kind: 0 },
    { x0: 18, y0: 44, xc: 32, yc: 44, x1: 42, y1: 39, w: 4.5, kind: 0 },
    { x0: 15, y0: 46, xc: 28, yc: 48, x1: 38, y1: 45, w: 4.5, kind: 0 },
    { x0: 12, y0: 48, xc: 24, yc: 52, x1: 33, y1: 50, w: 4.4, kind: 1 },
    { x0: 9, y0: 49, xc: 20, yc: 54, x1: 27, y1: 55, w: 4.3, kind: 1 },
    { x0: 6, y0: 50, xc: 15, yc: 56, x1: 22, y1: 58, w: 4.1, kind: 1 },
    { x0: 4, y0: 50, xc: 11, yc: 57, x1: 15, y1: 60, w: 3.9, kind: 1 },
    { x0: 2, y0: 50, xc: 6, yc: 56, x1: 9, y1: 60, w: 3.6, kind: 1 },
    { x0: 0, y0: 49, xc: 3, yc: 54, x1: 4, y1: 58, w: 3.3, kind: 1 },
  ];

  function featherEval(px, py, f) {
    let bestD2 = 1e9, bestU = 0;
    for (let s = 0; s <= 12; s++) {
      const u = s / 12, m = 1 - u;
      const cx = m * m * f.x0 + 2 * m * u * f.xc + u * u * f.x1;
      const cy = m * m * f.y0 + 2 * m * u * f.yc + u * u * f.y1;
      const d2 = (px - cx) * (px - cx) + (py - cy) * (py - cy);
      if (d2 < bestD2) { bestD2 = d2; bestU = u; }
    }
    const taper = f.kind === 0
      ? Math.pow(maxf(0, 1 - Math.pow(bestU, 1.65)), 0.62)
      : Math.pow(maxf(0, 1 - Math.pow(bestU, 2.0)), 0.55);
    const rad = f.w * (0.26 + 0.74 * taper);
    return { depth: 1 - Math.sqrt(bestD2) / maxf(0.45, rad), u: bestU };
  }

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = y * W + x;
      const insideCore = x <= 48 && y >= leadY[x] && y <= coreLowY[x];
      let bestF = -1, bestU = 0;
      for (let fi = 0; fi < feathers.length; fi++) {
        const { depth, u } = featherEval(x, y, feathers[fi]);
        if (depth >= 0) {
          if (bestF === -1 || depth > 0.24) {
            bestF = fi; bestU = u;
            if (depth > 0.24) break;
          }
        }
      }
      if (insideCore || bestF !== -1) {
        mask[idx] = 1;
        owner[idx] = bestF;
        fProg[idx] = bestU;
      }
    }
  }

  const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H && mask[y * W + x] === 1;
  const pixels = [];
  const maxDist = Math.hypot(50 - pivotX, 0 - pivotY);

  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const idx = y * W + x;
      if (!mask[idx]) continue;
      const isEdge = (inside(x - 1, y) + inside(x + 1, y) + inside(x, y - 1) + inside(x, y + 1)) < 4;
      const distTop = y - leadY[x];
      const uSpan = clamp(x / 49, 0, 1);
      const distNorm = clamp(Math.hypot(x - pivotX, y - pivotY) / maxDist, 0, 1);
      const fi = owner[idx], fiAbove = y > 0 ? owner[(y - 1) * W + x] : fi;
      const isSeam = fi !== -1 && fiAbove !== -1 && fiAbove < fi;
      const scallop = Math.sin(x * 0.60) * 1.15;
      const tier1 = Math.abs(distTop - (7.4 + 3.4 * Math.sin(uSpan * PI) + scallop)) < 0.95 && x > 3 && x < 41;
      const tier2 = Math.abs(distTop - (15.0 + 4.8 * Math.sin(uSpan * PI) + scallop)) < 0.95 && x > 2 && x < 37;

      let step = 6;
      if (isEdge) {
        if (distTop < 2.2 || (x > 40 && y < 20)) step = 7;
        else if (x > 31 && y < 38) step = 6;
        else step = 4;
      } else if (distTop < 3.8) {
        step = 7;
      } else if (distTop < 11.2) {
        step = tier1 ? 4 : (distTop < 6.4 ? 7 : 6);
      } else if (isSeam || tier2) {
        step = 4;
      } else {
        const fp = fProg[idx];
        if (fp > 0.74) step = 7;
        else if (fp > 0.45) step = 6;
        else if (distTop > 18 && x < 24) step = 5;
        else step = 5 + (uSpan > 0.48 ? 1 : 0);
      }
      if (x < 7 && y > 38 && y < 52 && !isEdge) step = maxi(step, 6);
      gridStep[idx] = step;
      gridDist[idx] = distNorm;
      pixels.push({ x: x - pivotX, y: y - pivotY, step, distNorm });
    }
  }
  return { pixels, gridStep, gridDist, W, H, pivotX, pivotY };
}

const WING_DATA = buildWingSprite();

// Faceted 4-point cathedral star flare
function starFlare(buf, cx, cy, rx, ryUp, ryDown, alpha, glowK, tone) {
  if (rx < 1 || alpha <= 0.02) return;
  const X = roundi(cx), Y = roundi(cy);
  const hx = roundi(rx), hu = roundi(ryUp), hd = roundi(ryDown);
  for (let d = 1; d <= hx; d++) {
    const q = d / hx;
    const v = q < 0.30 ? L7 : q < 0.60 ? L6 : q < 0.84 ? L4 : L3;
    const al = alpha * (1 - q * 0.68);
    buf.plot(X + d, Y, v, al);
    buf.plot(X - d, Y, v, al);
  }
  for (let d = 1; d <= hu; d++) {
    const q = d / hu;
    buf.plot(X, Y - d, q < 0.28 ? L7 : q < 0.56 ? L6 : q < 0.82 ? L4 : L3, alpha * (1 - q * 0.70));
  }
  for (let d = 1; d <= hd; d++) {
    const q = d / hd;
    buf.plot(X, Y + d, q < 0.32 ? L7 : q < 0.62 ? L6 : q < 0.84 ? L4 : L3, alpha * (1 - q * 0.68));
  }
  if (rx >= 3.5) {
    for (const [dx, dy] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) buf.plot(X + dx, Y + dy, L6, alpha * 0.92);
  }
  if (rx >= 6.5) {
    for (const [dx, dy] of [[2, 1], [-2, 1], [2, -1], [-2, -1], [1, 2], [-1, 2], [1, -2], [-1, -2]]) buf.plot(X + dx, Y + dy, L4, alpha * 0.65);
  }
  buf.plot(X, Y, L7, alpha);
  if (glowK > 0) {
    const r = maxf(rx, minf(ryUp, 12)) * 1.45 + 4;
    buf.glow(cx, cy, r, glowK * alpha, tone);
    buf.glow(cx, cy, r * 0.42, glowK * 0.50 * alpha, minf(1, tone + 0.25));
  }
}

function sparkle(buf, cx, cy, r, alpha, glowK, tone) {
  if (r < 0.8 || alpha <= 0.02) return;
  const X = roundi(cx), Y = roundi(cy), L = roundi(r);
  buf.plot(X, Y, L7, alpha);
  for (let d = 1; d <= L; d++) {
    const q = 1 - d / (L + 1);
    const v = q > 0.5 ? L7 : L5;
    buf.plot(X + d, Y, v, alpha * q);
    buf.plot(X - d, Y, v, alpha * q);
    buf.plot(X, Y + d, v, alpha * q);
    buf.plot(X, Y - d, v, alpha * q);
  }
  if (glowK > 0) buf.glow(cx, cy, r * 1.6 + 2, glowK * alpha, tone);
}

// Smooth interpolated line
function smoothLine(buf, x0, y0, x1, y1, vFn, aFn) {
  const n = maxi(1, ceili(Math.hypot(x1 - x0, y1 - y0) * 1.35));
  const fv = typeof vFn === "function", fa = typeof aFn === "function";
  let last = -1;
  for (let i = 0; i <= n; i++) {
    const q = i / n;
    const ix = roundi(x0 + (x1 - x0) * q), iy = roundi(y0 + (y1 - y0) * q);
    const key = ((iy + 1024) << 12) | (ix + 1024);
    if (key === last) continue;
    last = key;
    const a = fa ? aFn(q) : aFn;
    if (a <= 0.01) continue;
    buf.plot(ix, iy, fv ? vFn(q) : vFn, a);
  }
}

// Perspective ellipse ring (half: -1 = far sin<0, +1 = near sin>=0)
function ellipseRing(buf, cx, cy, rx, ry, vFn, aFn, half, thick, glowK, tone) {
  if (rx < 0.8 || ry < 0.4) return;
  const fv = typeof vFn === "function", fa = typeof aFn === "function";
  const steps = ceili(maxf(rx, ry) * TAU * 1.65) + 18;
  for (let j = 0; j < steps; j++) {
    const g = (j / steps) * TAU;
    const sa = Math.sin(g);
    if (half === -1 && sa >= 0) continue;
    if (half === 1 && sa < 0) continue;
    const a = fa ? aFn(g) : aFn;
    if (a <= 0.01) continue;
    const ca = Math.cos(g);
    const x = cx + ca * rx, y = cy + sa * ry;
    const v = fv ? vFn(g, 0) : vFn;
    buf.plot(roundi(x), roundi(y), v, a);
    if (thick >= 2) {
      const v2 = fv ? vFn(g, 1) : v;
      buf.plot(roundi(cx + ca * (rx - 1.35)), roundi(cy + sa * (ry - 0.60)), v2, a * 0.90);
      if (thick >= 3) buf.plot(roundi(x), roundi(y + 1), v2, a * 0.78);
    }
    if (glowK > 0 && (j & 3) === 0) {
      addLightPx(buf, x, y, glowK * a, tone);
      addLightPx(buf, x, y - 1, glowK * 0.65 * a, tone);
      addLightPx(buf, x, y + 1, glowK * 0.65 * a, tone);
    }
  }
}

// Quilled golden pixel feather (leading rim, white shaft, shaded trailing vane)
function drawFeather(buf, x, y, ang, len, wid, alpha, side, hot) {
  if (len < 1.5 || alpha <= 0.02) return;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  const x1 = x + ca * len, y1 = y + sa * len;
  const pad = wid + 1.4;
  const xa = maxi(floori(minf(x, x1) - pad), 0), xb = mini(ceili(maxf(x, x1) + pad), buf.w - 1);
  const ya = maxi(floori(minf(y, y1) - pad), 0), yb = mini(ceili(maxf(y, y1) + pad), buf.h - 1);
  const edge = hot ? L5 : L3, lead = hot ? L7 : L6;
  const b0 = hot ? L7 : L6, b1 = hot ? L7 : L5, b2 = hot ? L6 : L4;
  for (let py = ya; py <= yb; py++) {
    const dy = py + 0.5 - y;
    for (let px = xa; px <= xb; px++) {
      const dx = px + 0.5 - x;
      const u = (dx * ca + dy * sa) / len;
      if (u < 0 || u > 1.05) continue;
      const v = (-dx * sa + dy * ca) * side, av = Math.abs(v);
      const w = wid * Math.sqrt(clamp((u - 0.2) / 0.22, 0, 1)) * Math.sqrt(maxf(0, 1 - Math.pow(maxf(0, (u - 0.55) / 0.47), 2)));
      const lim = v < 0 ? w * 0.42 : w;
      const fade = u < 0.72 ? 1 : maxf(0, 1 - (u - 0.72) * 1.6);
      if (av < 0.5 && u < 0.9) { setPx(buf, px, py, u < 0.5 ? L7 : b0, alpha); continue; }
      if (av > lim + 0.05 || w < 0.5) continue;
      if (lim - av < 1) { setPx(buf, px, py, v > 0 ? (u > 0.85 ? b2 : edge) : lead, alpha * (v > 0 ? fade : 1)); continue; }
      if (u < 0.72) setPx(buf, px, py, u < 0.38 ? b0 : b1, alpha);
      else setPx(buf, px, py, b2, alpha * fade);
    }
  }
}

function timing(p) {
  const tSummon = p.summon_time;
  const tUnfold = maxf(p.unfold_time, tSummon + 0.04);
  const tPeak = maxf(p.peak_time, tUnfold + 0.02);
  const tAscend = maxf(p.ascend_time, tPeak + 0.08);
  const tGone = maxf(p.gone_time, tAscend + 0.04);
  const tFade = maxf(p.fade_time, tGone + 0.08);
  return { tSummon, tUnfold, tPeak, tAscend, tGone, tFade };
}

function domainRadiusScale(T, u) {
  const pre = lerp(0.35, 0.62, easeOutCubic(seg(u, 0.0, T.tUnfold)));
  const bloom = lerp(0, 0.38, easeOutBack(seg(u, T.tUnfold, T.tPeak + 0.03), 1.22));
  return clamp(pre + bloom, 0.35, 1.02);
}
function domainAlpha(T, u) {
  return smoothstep(-0.01, 0.022, u) * (1 - smoothstep(T.tFade + 0.02, 0.985, u));
}
function domainHeat(T, u) {
  const build = lerp(0.32, 0.68, easeOutQuad(seg(u, 0.0, T.tUnfold)));
  const surge = 0.46 * smoothstep(T.tUnfold, T.tPeak, u) * (1 - 0.32 * smoothstep(T.tAscend + 0.02, T.tGone + 0.065, u));
  const cool = 1 - smoothstep(T.tFade - 0.01, 0.975, u);
  return clamp((build + surge) * cool, 0, 1.15);
}
function angelState(T, u, s) {
  const tt = u * 5.4;
  if (u < T.tSummon || u > T.tGone + 0.01) return { vis: 0, yOff: 0, form: 0, diss: 1, flash: 0 };
  const form = easeOutCubic(seg(u, T.tSummon, T.tSummon + 0.082));
  const diss = easeInQuad(seg(u, T.tAscend, T.tGone));
  const vis = smoothstep(T.tSummon, T.tSummon + 0.030, u) * (1 - smoothstep(T.tAscend + 0.018, T.tGone, u));
  const yIn = lerp(-9, 0, form);
  const bob = Math.sin(tt * 3.6) * 1.4;
  const yOut = -12 * diss;
  const flash = maxf(
    1 - smoothstep(T.tSummon, T.tSummon + 0.038, u),
    maxf(
      smoothstep(T.tUnfold + 0.008, T.tPeak - 0.004, u) * (1 - smoothstep(T.tPeak + 0.004, T.tPeak + 0.026, u)),
      smoothstep(T.tAscend - 0.010, T.tAscend + 0.013, u) * (1 - smoothstep(T.tAscend + 0.018, T.tAscend + 0.052, u)),
    ),
  );
  return { vis, yOff: (yIn + bob + yOut) * s, form, diss, flash };
}

function prepare(p, ctx, rng) {
  const s = ctx.scale;
  const nPil = maxi(0, Math.trunc(p.pillars));
  const pillars = [];
  for (let i = 0; i < nPil; i++) {
    const g = (i / maxf(1, nPil)) * TAU + rng.randf_range(-0.025, 0.025);
    const sideWeight = Math.abs(Math.cos(g));
    const cardinal = Math.abs(Math.sin(g * 2)) < 0.18;
    const major = cardinal || i % 3 === 0;
    pillars.push({
      g,
      rFrac: rng.randf_range(0.93, 1.02),
      h: (major ? rng.randf_range(64, 96) : rng.randf_range(34, 62)) * (0.72 + 0.34 * sideWeight) * s,
      w: cardinal ? 3 : major ? 2 : 1,
      b: cardinal ? rng.randf_range(0.86, 1.0) : major ? rng.randf_range(0.60, 0.84) : rng.randf_range(0.35, 0.60),
      ph: rng.randf() * TAU,
      f: rng.randf_range(2.2, 4.4),
      far: Math.sin(g) < 0,
    });
  }

  const specks = Array.from({ length: 66 }, () => ({
    g: rng.randf() * TAU,
    rFrac: rng.randf_range(0.15, 1.06),
    y0: rng.randf(),
    v: rng.randf_range(13, 30) * s,
    maxH: rng.randf_range(38, 102) * s,
    ph: rng.randf() * TAU,
    f: rng.randf_range(1.4, 3.2),
    big: rng.randf() < 0.30,
  }));

  // 16 loose feathers released tips-inward from both wings during ascension
  const nodes = [
    [48, -48, 0.00], [47, -38, 0.007], [44, -27, 0.015], [39, -18, 0.022],
    [34, -11, 0.030], [26, -4, 0.037], [18, 2, 0.044], [11, 6, 0.050],
  ];
  const feathers = [];
  for (const side of [-1, 1]) {
    for (const [dx, dy, delay] of nodes) {
      const baseA = side > 0 ? rng.randf_range(-1.2, 0.2) : PI - rng.randf_range(-1.2, 0.2);
      feathers.push({
        side,
        dx: side * (8 + dx) * s,
        dy: dy * s,
        delay: delay + (side < 0 ? 0.003 : 0),
        vx: (side * rng.randf_range(16, 44) + rng.randf_range(-8, 8)) * s,
        vy: -rng.randf_range(22, 46) * s,
        a0: baseA,
        va: rng.randf_range(-7, 7),
        len: rng.randf_range(7.5, 10.0) * s,
        wid: rng.randf_range(2.0, 2.6) * s,
        life: rng.randf_range(0.10, 0.16),
        sink: rng.randf_range(6, 13) * s,
        ph: rng.randf() * TAU,
        w: rng.randf_range(3.2, 4.6),
        amp: rng.randf_range(6, 11) * s,
        tilt: rng.randf_range(-0.35, 0.35),
        back: rng.randf() < 0.35,
      });
    }
  }

  // Ascension wisps & peak burst stars
  const wisps = Array.from({ length: 18 }, (_, i) => ({
    tOff: (i / 18) * 0.088,
    x: rng.randf_range(-16, 16) * s,
    y0: -rng.randf_range(26, 84) * s,
    vy: rng.randf_range(26, 56) * s,
    len: rng.randf_range(8, 16) * s,
    life: rng.randf_range(0.055, 0.095),
  }));

  const burstStars = Array.from({ length: 18 }, () => {
    const g = rng.randf() * TAU;
    return {
      x0: Math.cos(g) * rng.randf_range(0.45, 1.0),
      y0: Math.sin(g) * rng.randf_range(0.45, 1.0),
      h0: rng.randf_range(4, 34) * s,
      vx: rng.randf_range(-8, 8) * s,
      vy: -rng.randf_range(12, 34) * s,
      life: rng.randf_range(0.085, 0.16),
      sz: rng.randf_range(1.2, 2.4) * s,
      hot: rng.randf() < 0.5,
    };
  });

  return { pillars, specks, feathers, wisps, burstStars };
}

// ---- Shared helpers for sanctuary domain (far = -1, near = +1)
function drawDomainHalf(buf, p, st, u, T, ctx, half) {
  const s = ctx.scale, ox = ctx.ox, oy = ctx.oy, tt = u * 5.4;
  const SY = p.squash;
  const R_OUT = p.domain_radius;
  const R_TRK = R_OUT * 0.875;
  const R_MID = R_OUT * 0.6375;
  const R_IN = R_OUT * 0.3625;
  const R_CORE = R_OUT * 0.21875;

  const far = half === -1;
  const a = domainAlpha(T, u), heat = domainHeat(T, u), sc = domainRadiusScale(T, u);
  const pulse = 0.91 + 0.09 * Math.sin(tt * 5.0);
  const farDim = far ? -0.10 : 0.06;
  const tone = p.glow_tone;

  const brightV = (hotBoost = 0) => {
    const h = clamp(heat + hotBoost, 0, 1.15);
    if (h > 0.98) return L7;
    if (h > 0.78) return L6;
    if (h > 0.56) return L5;
    if (h > 0.36) return L4;
    if (h > 0.20) return L3;
    if (h > 0.09) return L2;
    return L1;
  };
  const midV = () => (heat > 0.72 ? L4 : heat > 0.42 ? L3 : heat > 0.18 ? L2 : L1);
  const dimV = () => (heat > 0.55 ? L3 : heat > 0.22 ? L2 : L1);

  if (a > 0.01) {
    const midVis = smoothstep(0.030, 0.107, u);
    const outerVis = smoothstep(0.085, T.tPeak - 0.008, u);

    if (far && heat > 0.04 && p.glow > 0) {
      const rx = lerp(R_MID, R_OUT, outerVis) * sc;
      buf.glow(ox, oy, rx * 1.14, p.glow * 0.42 * heat * a * pulse, tone * 0.85, SY * 1.08);
      buf.glow(ox, oy, rx * 0.62, p.glow * 0.28 * heat * a * pulse, tone, SY * 1.08);
      buf.glow(ox, oy, R_IN * sc * 1.25, p.glow * 0.26 * heat * a, minf(1, tone + 0.15), SY * 1.08);
    }

    const spin1 = tt * 0.28, spin2 = -tt * 0.18;
    const peakFlash = u >= T.tUnfold && u < T.tPeak + 0.026 ? 0.32 * (1 - seg(u, T.tUnfold, T.tPeak + 0.026)) : 0;

    // Outer dashed halo ring
    const haloVis = smoothstep(0.125, T.tPeak + 0.015, u) * (1 - smoothstep(T.tFade, 0.90, u));
    if (haloVis > 0.04) {
      ellipseRing(
        buf, ox, oy, (R_OUT + 4.5 * s) * sc, (R_OUT + 4.5 * s) * sc * SY,
        (g) => (Math.sin(g * 18 + spin1 * 5) > 0.25 ? L4 : L2),
        (g) => haloVis * a * (0.34 + 0.24 * Math.sin(g * 8 - tt * 3)),
        half, 1, 0, tone,
      );
    }

    // Outer double ring + rotating 24 rune beads + double-square star chords
    if (outerVis > 0.01) {
      const oA = a * outerVis;
      const outSc = sc * lerp(0.84, 1.0, easeOutCubic(outerVis));
      ellipseRing(
        buf, ox, oy, R_OUT * outSc, R_OUT * outSc * SY,
        (g, sub) => {
          const card = Math.pow(Math.abs(Math.cos(g * 2)), 4);
          if (sub) return heat > 0.42 ? L3 : L2;
          return brightV(card * 0.26 + farDim + peakFlash);
        },
        oA, half, heat > 0.32 ? 3 : 1, p.glow * 0.40 * heat, tone * 0.85,
      );
      ellipseRing(
        buf, ox, oy, R_TRK * outSc, R_TRK * outSc * SY,
        (g, sub) => (sub ? L2 : brightV(-0.10 + farDim + peakFlash * 0.7)),
        oA * 0.94, half, heat > 0.45 ? 2 : 1, p.glow * 0.24 * heat, tone * 0.85,
      );

      const rMidTrack = ((R_OUT + R_TRK) * 0.5) * outSc;
      for (let j = 0; j < 24; j++) {
        const g = spin1 + (j * TAU) / 24;
        if ((Math.sin(g) < 0) !== far) continue;
        const bx = ox + Math.cos(g) * rMidTrack, by = oy + Math.sin(g) * rMidTrack * SY;
        const major = j % 3 === 0;
        const tw = 0.7 + 0.3 * Math.sin(tt * 7 + j * 1.7);
        buf.plot(roundi(bx), roundi(by), major ? brightV(0.14 * tw + farDim + peakFlash) : midV(), oA * (major ? 0.94 : 0.72));
        if (major && heat > 0.32) {
          buf.plot(roundi(ox + Math.cos(g - 0.04) * rMidTrack), roundi(oy + Math.sin(g - 0.04) * rMidTrack * SY), L4, oA * 0.70);
          buf.plot(roundi(ox + Math.cos(g + 0.04) * rMidTrack), roundi(oy + Math.sin(g + 0.04) * rMidTrack * SY), L4, oA * 0.70);
          if (p.glow > 0) addLightPx(buf, bx, by, p.glow * 0.30 * heat * oA, tone);
        }
      }

      const chordVis = smoothstep(0.115, T.tPeak + 0.02, u) * (1 - smoothstep(T.tFade, 0.90, u));
      if (chordVis > 0.04) {
        const rPoly = R_TRK * outSc;
        for (let q = 0; q < 2; q++) {
          const off = (q * PI) / 4;
          for (let k = 0; k < 4; k++) {
            const g0 = off + (k * PI) / 2, g1 = off + ((k + 1) * PI) / 2;
            let ax = Math.cos(g0) * rPoly, ay = Math.sin(g0) * rPoly * SY;
            let bx = Math.cos(g1) * rPoly, by = Math.sin(g1) * rPoly * SY;
            if ((ay < 0) !== (by < 0)) {
              const frac = ay / (ay - by), mx = ax + (bx - ax) * frac;
              if ((ay < 0) === far) { bx = mx; by = 0; }
              else { ax = mx; ay = 0; }
            } else if ((ay < 0) !== far) continue;
            smoothLine(buf, ox + ax, oy + ay, ox + bx, oy + by, midV(), a * chordVis * (far ? 0.28 : 0.38));
          }
        }
      }
    }

    // 8 radial spokes
    const spokeVis = smoothstep(0.10, T.tPeak, u) * (1 - smoothstep(T.tFade + 0.01, 0.90, u));
    if (spokeVis > 0.03) {
      for (let k = 0; k < 8; k++) {
        const g = (k * TAU) / 8, isCardinal = k % 2 === 0;
        if ((Math.sin(g) < -0.01) !== far) continue;
        const r0 = R_IN * sc + 1, r1 = (isCardinal ? R_TRK : R_TRK - 1) * sc;
        smoothLine(
          buf, ox + Math.cos(g) * r0, oy + Math.sin(g) * r0 * SY, ox + Math.cos(g) * r1, oy + Math.sin(g) * r1 * SY,
          (q) => (isCardinal ? (q < 0.25 || q > 0.80 ? brightV(-0.15) : midV()) : dimV()),
          (q) => a * spokeVis * (isCardinal ? 0.55 : 0.30) * (0.65 + 0.35 * Math.abs(2 * q - 1)),
        );
      }
    }

    // Mid ring & 8 counter-rotating nodes
    if (midVis > 0.01) {
      ellipseRing(
        buf, ox, oy, R_MID * sc, R_MID * sc * SY,
        (g) => brightV(-0.08 + farDim + (0.5 + 0.5 * Math.sin(g * 4 + spin2 * 6)) * 0.16 + peakFlash * 0.75),
        a * midVis * 0.94, half, 1, p.glow * 0.24 * heat, tone * 0.85,
      );
      if (heat > 0.24) {
        ellipseRing(buf, ox, oy, (R_MID - 4.0 * s) * sc, (R_MID - 4.0 * s) * sc * SY, dimV(), a * midVis * 0.42, half, 1, 0, tone);
      }
      for (let j = 0; j < 8; j++) {
        const g = spin2 + (j * TAU) / 8;
        if ((Math.sin(g) < 0) !== far) continue;
        buf.plot(roundi(ox + Math.cos(g) * R_MID * sc), roundi(oy + Math.sin(g) * R_MID * sc * SY), brightV(0.14 + farDim), a * midVis);
      }
    }

    // Inner & Core rings
    const inVis = smoothstep(0.004, 0.048, u);
    if (inVis > 0.01) {
      ellipseRing(
        buf, ox, oy, R_IN * sc, R_IN * sc * SY,
        (g, sub) => (sub ? (heat > 0.42 ? L4 : L2) : brightV(0.22 + farDim * 0.5 + peakFlash)),
        a * inVis, half, heat > 0.28 ? 3 : 1, p.glow * 0.52 * heat, tone,
      );
      if (heat > 0.20) {
        ellipseRing(buf, ox, oy, R_CORE * sc, R_CORE * sc * SY, brightV(0.08 + farDim * 0.5), a * inVis * 0.78, half, 1, p.glow * 0.22 * heat, tone);
      }
    }

    // Front cardinal & diagonal cathedral star flares + perimeter floor glow
    if (!far) {
      const aVis = angelState(T, u, s).vis;
      const flareK = smoothstep(0.125, T.tPeak, u) * (1 - smoothstep(T.tFade, 0.92, u)) * a;
      if (flareK > 0.04) {
        const cardScale = (0.74 + 0.32 * heat) * (0.93 + 0.07 * Math.sin(tt * 7.2)) * s;
        const cardPts = [
          [ox + R_OUT * sc, oy, 10.5, 15.0, 7.5, 1],
          [ox - R_OUT * sc, oy, 10.5, 15.0, 7.5, 1],
          [ox, oy - R_OUT * sc * SY, 8.5, 12.0, 5.5, 1 - 0.90 * aVis],
          [ox, oy + R_OUT * sc * SY, 11.5, 16.0, 8.5, 1],
        ];
        for (const [fx, fy, rx, rUp, rDn, visMul] of cardPts) {
          if (visMul <= 0.05) continue;
          starFlare(buf, fx, fy, rx * cardScale, rUp * cardScale, rDn * cardScale, flareK * visMul, p.glow * 0.48 * heat * visMul, tone);
        }
        if (heat > 0.42) {
          for (let k = 0; k < 4; k++) {
            const g = PI / 4 + (k * PI) / 2;
            const fx = ox + Math.cos(g) * R_OUT * sc, fy = oy + Math.sin(g) * R_OUT * sc * SY;
            const tw = 0.68 + 0.32 * Math.sin(tt * 6.5 + k * 1.9);
            starFlare(buf, fx, fy, 4.5 * tw * heat * s, 6.5 * tw * heat * s, 4.5 * tw * heat * s, flareK * tw, p.glow * 0.30 * heat, tone);
          }
        }
      }
      if (heat > 0.18 && outerVis > 0.25 && p.glow > 0) {
        for (let i = 0; i < 8; i++) {
          const g = (i / 8) * TAU;
          const backMute = i === 6 ? 1 - 0.85 * aVis : 1;
          buf.glow(ox + Math.cos(g) * R_OUT * sc, oy + Math.sin(g) * R_OUT * sc * SY, 14 * s, p.glow * 0.18 * heat * a * outerVis * backMute, tone);
        }
      }
    }
  }

  // Radiant center floor core flare (front pass)
  if (!far) {
    const coreK = smoothstep(-0.015, 0.012, u) * (1 - smoothstep(0.90, 0.992, u));
    if (coreK > 0.02) {
      const cScale = (0.42 + 0.78 * heat) * (0.93 + 0.07 * Math.sin(tt * 8.4)) * s;
      if (heat > 0.16 && a > 0.12) {
        buf.ellipse(ox, oy, 7.2 * cScale, 3.3 * cScale, L7, L4, coreK);
        starFlare(buf, ox, oy, 15.0 * cScale, 11.0 * cScale, 8.5 * cScale, coreK, p.glow * 0.60 * heat, tone);
      } else {
        buf.plot(roundi(ox), roundi(oy), coreK > 0.5 ? L6 : L4, coreK);
        if (coreK > 0.32) {
          buf.plot(roundi(ox + 1), roundi(oy), L3, coreK * 0.65);
          buf.plot(roundi(ox - 1), roundi(oy), L3, coreK * 0.65);
          buf.plot(roundi(ox), roundi(oy - 1), L3, coreK * 0.50);
          buf.plot(roundi(ox), roundi(oy + 1), L3, coreK * 0.50);
        }
        if (p.glow > 0) buf.glow(ox, oy, 7 * s, p.glow * 0.36 * coreK, tone);
      }
    }
  }

  // Unfold wave & Handover wave
  if (u >= T.tUnfold && u <= T.tUnfold + 0.105) {
    const q = seg(u, T.tUnfold, T.tUnfold + 0.105);
    const rr = lerp(16 * s, R_OUT * 1.10, easeOutCubic(q));
    ellipseRing(buf, ox, oy, rr, rr * SY, q < 0.18 ? L7 : L5, (1 - q) * 1.05, half, q < 0.35 ? 3 : 2, p.glow * 0.35 * (1 - q), tone);
  }
  if (u >= T.tAscend && u <= T.tAscend + 0.095) {
    const q = seg(u, T.tAscend, T.tAscend + 0.095);
    const rr = lerp(12 * s, R_OUT * 1.02, easeOutCubic(q));
    ellipseRing(buf, ox, oy, rr, rr * SY, q < 0.3 ? L7 : L5, (1 - q) * 0.9, half, 1, 0, tone);
  }

  // Cylindrical translucent sanctuary veil & cathedral light curtains
  const appear = smoothstep(0.09, T.tPeak, u);
  const veilK = a * appear * heat;
  if (veilK > 0.04) {
    const rx = R_OUT * sc, ry = rx * SY;
    const hMax = lerp(20 * s, 82 * s, easeOutCubic(seg(u, 0.10, T.tPeak + 0.026))) *
      lerp(1.0, 0.72, smoothstep(T.tAscend, T.tGone + 0.055, u)) *
      (1 - 0.76 * smoothstep(T.tFade, 0.935, u));
    if (hMax >= 4) {
      const aVis = angelState(T, u, s).vis;
      const signY = far ? -1 : 1, xLim = floori(rx);
      for (let ix = -xLim; ix <= xLim; ix++) {
        const nx = ix / rx, ny = Math.sqrt(maxf(0, 1 - nx * nx));
        const limb = 0.22 + 0.78 * Math.pow(Math.abs(nx), 1.55);
        const rayMod = 0.74 + 0.26 * Math.sin(ix * 0.36 / s + (far ? 1.8 : 0) + tt * 2.4);
        const colK = veilK * limb * rayMod * (far ? 0.64 : 0.40);
        if (colK < 0.04) continue;
        const baseY = roundi(oy + signY * ny * ry);
        const colH = roundi(hMax * (0.55 + 0.45 * Math.abs(nx)) * (0.85 + 0.15 * rayMod));
        const topY = baseY - colH;
        const aMaskX = aVis > 0.01 ? aVis * smoothstep(22 * s, 9 * s, Math.abs(ix)) : 0;
        const px = roundi(ox + ix);
        for (let y = topY; y <= baseY; y++) {
          const fq = clamp((y - topY) / maxf(1, colH), 0, 1);
          const relY = y - oy;
          const bodyFade = aMaskX > 0.01 && relY < -14 * s ? 1 - aMaskX * smoothstep(-14 * s, -24 * s, relY) : 1;
          const I = colK * fq * fq * bodyFade;
          if (I < 0.025) continue;
          buf.plot(px, y, L4, minf(0.28, I * 0.24));
          if (p.glow > 0) addLightPx(buf, px, y, p.glow * minf(0.32, I * 0.26), tone * 0.85);
        }
      }
    }
  }

  const pilK = a * appear * (0.28 + 0.72 * heat);
  if (pilK > 0.02) {
    const aVis = angelState(T, u, s).vis;
    const hScale = lerp(0.28, 1.0, easeOutCubic(seg(u, 0.09, T.tPeak + 0.022))) *
      lerp(1.0, 0.72, smoothstep(T.tAscend, T.tGone + 0.055, u)) *
      (1 - 0.78 * smoothstep(T.tFade, 0.945, u));
    for (const pil of st.pillars) {
      if (pil.far !== far) continue;
      const shimmer = 0.65 + 0.35 * Math.sin(tt * pil.f + pil.ph);
      const I0 = pilK * pil.b * shimmer * (far ? 0.88 : 0.95);
      if (I0 <= 0.04) continue;
      const rr = R_OUT * pil.rFrac * sc;
      const x0 = ox + Math.cos(pil.g) * rr, y0 = oy + Math.sin(pil.g) * rr * SY;
      const h = pil.h * hScale * (0.86 + 0.14 * shimmer);
      if (h < 3) continue;
      const ix = roundi(x0), yTop = roundi(y0 - h), yBot = roundi(y0);
      const aMaskX = aVis > 0.01 ? aVis * smoothstep(20 * s, 8 * s, Math.abs(x0 - ox)) : 0;
      for (let y = yTop; y <= yBot; y++) {
        const fq = clamp((y - yTop) / maxf(1, yBot - yTop), 0, 1);
        const relY = y - oy;
        const bodyFade = aMaskX > 0.01 && relY < -14 * s ? 1 - aMaskX * smoothstep(-14 * s, -24 * s, relY) : 1;
        const I = I0 * Math.pow(fq, 1.50) * (1.15 - 0.15 * fq) * bodyFade;
        if (I < 0.03) continue;
        if (pil.w >= 2) {
          buf.plot(ix - 1, y, L4, minf(0.40, I * 0.32));
          buf.plot(ix + 1, y, L4, minf(0.40, I * 0.32));
          if (p.glow > 0) {
            addLightPx(buf, ix - 1, y, p.glow * I * 0.22, tone * 0.85);
            addLightPx(buf, ix + 1, y, p.glow * I * 0.22, tone * 0.85);
          }
        }
        if (pil.w >= 3 && fq > 0.32) {
          buf.plot(ix - 2, y, L3, minf(0.24, I * 0.18));
          buf.plot(ix + 2, y, L3, minf(0.24, I * 0.18));
        }
        const v = I > 0.78 && fq > 0.68 ? L7 : I > 0.46 ? L6 : I > 0.22 ? L5 : L4;
        buf.plot(ix, y, v, minf(1, I * 1.18));
        if (p.glow > 0) addLightPx(buf, ix, y, p.glow * I * 0.38, tone);
      }
    }
  }

  // Ascending ambient specks & sparkles
  const spA = a * smoothstep(0.083, T.tPeak, u);
  if (spA * heat > 0.04) {
    for (const sp of st.specks) {
      const g = sp.g + tt * 0.13;
      if ((Math.sin(g) < 0) !== far) continue;
      const frac = fposmod(sp.y0 + (tt * sp.v) / maxf(1, sp.maxH), 1);
      const h = frac * sp.maxH * (0.58 + 0.42 * heat);
      const x = ox + Math.cos(g) * (R_OUT * sp.rFrac) * sc + Math.sin(tt * sp.f + sp.ph) * 1.5 * s;
      const y = oy + Math.sin(g) * (R_OUT * sp.rFrac) * sc * SY - h;
      const tw = 0.55 + 0.45 * Math.sin(tt * 7.5 + sp.ph);
      const al = spA * smoothstep(0.0, 0.14, frac) * (1 - smoothstep(0.66, 1.0, frac)) * tw * (0.55 + 0.45 * heat);
      if (al < 0.08) continue;
      if (sp.big && al > 0.34) sparkle(buf, x, y, (1.7 + 2.3 * tw * heat) * s, al, p.glow * 0.30, tone);
      else {
        buf.plot(roundi(x), roundi(y), al > 0.65 ? L7 : al > 0.36 ? L6 : L4, al);
        if (al > 0.38 && p.glow > 0) addLightPx(buf, x, y, p.glow * 0.24 * al, tone);
      }
    }
  }

  // Loose fluttering golden feathers released tips-inward during ascension
  if (p.feathers > 0.01 && u >= T.tAscend) {
    const aBaseY = oy - p.angel_height + 22 * s;
    for (const f of st.feathers) {
      if (f.back !== far) continue;
      const tRel = T.tAscend + f.delay;
      const age = u - tRel;
      if (age <= 0 || age >= f.life) continue;
      const dtSec = age * 5.4;
      const stAtRel = angelState(T, tRel, s);
      // Exact damped throw + gentle pendulum flutter & sinking
      const drag = 3.4;
      const fq = (1 - Math.exp(-drag * dtSec)) / drag;
      const sway = smoothstep(0.1, 0.6, dtSec);
      const ph = dtSec * f.w + f.ph;
      let fx = ox + f.dx + f.vx * fq - (Math.cos(ph) - Math.cos(f.ph)) * (f.amp * 0.9 / f.w) * sway;
      let fy = aBaseY + stAtRel.yOff + f.dy + f.vy * fq + f.sink * sway * dtSec * 0.65;
      const floorY = oy + 14 * s;
      const landed = fy >= floorY;
      if (landed) fy = floorY;
      const rest = Math.round(f.a0 / PI) * PI + f.tilt + Math.sin(ph) * 0.6;
      const ang = landed ? Math.round(f.a0 / PI) * PI : lerp(f.a0 + f.va * dtSec * 0.35, rest, sway);
      const al = minf(1, (f.life - age) / 0.055) * minf(1, age / 0.012) * minf(1, p.feathers);
      const ca = Math.cos(ang), sa = Math.sin(ang);
      drawFeather(buf, fx - ca * f.len * 0.5, fy - sa * f.len * 0.5, ang, f.len, f.wid, al, f.side, age < 0.012);
      if (p.glow > 0) buf.glow(fx, fy, 4 * s + f.len * 0.5, p.glow * 0.20 * al, tone);
    }
  }

  // Peak radial golden burst stars (front pass)
  if (!far && u >= T.tPeak - 0.01 && u <= T.tPeak + 0.18) {
    const age = u - (T.tPeak - 0.008);
    if (age >= 0) {
      for (const b of st.burstStars) {
        if (age >= b.life) continue;
        const q = age / b.life;
        const dtSec = age * 5.4;
        const x = ox + b.x0 * R_OUT + b.vx * dtSec;
        const y = oy + b.y0 * R_OUT * SY - b.h0 + b.vy * dtSec;
        const al = (1 - q) * smoothstep(0, 0.12, q);
        sparkle(buf, x, y, b.sz * (1 - q * 0.4), al, p.glow * 0.28, tone);
      }
    }
  }
}

// ---- Back pass: Crown Spire + Far Sanctuary Domain + Far Curtains + Far Feathers
function renderDomainBack(buf, p, st, u, T, ctx) {
  const s = ctx.scale, ox = ctx.ox, oy = ctx.oy, tt = u * 5.4;
  const stA = angelState(T, u, s);
  const haloY = oy - p.angel_height - 7 * s;
  const tone = p.glow_tone;

  // Initial cast beam from heavens
  const castBeam = smoothstep(0.01, T.tSummon + 0.015, u) * (1 - smoothstep(T.tSummon + 0.04, T.tUnfold, u));
  if (castBeam > 0.02) {
    const topY = roundi(oy - 126 * s), botY = roundi(oy);
    for (let y = topY; y <= botY; y++) {
      const I = castBeam * Math.sin(((y - topY) / maxf(1, botY - topY)) * PI);
      if (I < 0.03) continue;
      const ix = roundi(ox);
      buf.plot(ix - 1, y, L5, I * 0.30);
      buf.plot(ix + 1, y, L5, I * 0.30);
      buf.plot(ix, y, I > 0.55 ? L7 : L6, minf(1, I * 1.15));
      if (p.glow > 0) addLightPx(buf, ix, y, p.glow * I * 0.40, tone);
    }
  }

  // Tapering vertical crown spire & zenith star flare above halo
  if (stA.vis > 0.02) {
    const baseY = roundi(haloY + stA.yOff + 1 * s);
    const height = lerp(30, 72, easeOutCubic(seg(u, T.tSummon + 0.026, T.tPeak))) * s;
    const topY = roundi(baseY - height);
    const shimmer = 0.88 + 0.12 * Math.sin(tt * 9.0);
    for (let y = topY; y <= baseY; y++) {
      const fq = clamp((y - topY) / maxf(1, baseY - topY), 0, 1);
      const env = Math.pow(fq, 1.25) * smoothstep(1.04, 0.85, fq);
      const hw = 4.8 * s * Math.pow(fq, 1.12);
      const I = stA.vis * env * shimmer;
      if (I <= 0.02) continue;
      for (let x = -ceili(hw); x <= ceili(hw); x++) {
        const vv = Math.abs(x) / maxf(0.8, hw);
        if (vv >= 1) continue;
        const w = (1 - vv * vv) * I;
        buf.plot(roundi(ox + x), y, L5, minf(0.42, w * 0.34));
        if (p.glow > 0) addLightPx(buf, ox + x, y, p.glow * minf(0.70, w * 0.38), tone);
      }
      buf.plot(roundi(ox), y, I > 0.62 ? L7 : I > 0.30 ? L6 : L5, minf(1, I * 1.25));
    }
    const starVis = stA.vis * smoothstep(T.tSummon + 0.044, T.tPeak, u);
    if (starVis > 0.05) {
      const tw = 0.86 + 0.14 * Math.sin(tt * 7.2);
      starFlare(buf, ox, baseY - 24 * s, 5.8 * tw * s, 10.0 * tw * s, 7.8 * tw * s, starVis, p.glow * 0.40, tone);
    }
  }

  drawDomainHalf(buf, p, st, u, T, ctx, -1);
}

// Radial quadratic-falloff soft aura disc (zero hard circle edge behind angel's ankles)
function softDisc(buf, cx, cy, r, vInner, vOuter, maxAlpha) {
  if (r <= 0.5 || maxAlpha <= 0.01) return;
  const xa = maxi(floori(cx - r), 0), xb = mini(ceili(cx + r), buf.w - 1);
  const ya = maxi(floori(cy - r), 0), yb = mini(ceili(cy + r), buf.h - 1);
  const r2 = r * r, invR = 1 / r;
  for (let y = ya; y <= yb; y++) {
    const dy = y + 0.5 - cy, dy2 = dy * dy;
    for (let x = xa; x <= xb; x++) {
      const dx = x + 0.5 - cx, d2 = dx * dx + dy2;
      if (d2 >= r2) continue;
      const d = Math.sqrt(d2) * invR;
      const al = (1 - d) * (1 - d) * maxAlpha;
      if (al > 0.02) buf.plot(x, y, d < 0.48 ? vInner : vOuter, al);
    }
  }
}

// ---- Middle pass: Praying Angel + Arched Feathered Wings + Halo + Ascension Wisps
function renderAngel(buf, p, st, u, T, ctx) {
  const s = ctx.scale, ox = ctx.ox, oy = ctx.oy, tt = u * 5.4;
  const stA = angelState(T, u, s);
  const tone = p.glow_tone;
  const angelTopY = oy - p.angel_height;
  const haloY = angelTopY - 7 * s;

  if (stA.vis > 0.01) {
    // 1. Soft warm-gold radial-falloff aura mist behind lower cloak & hovering feet
    const topY = roundi(angelTopY + stA.yOff);
    softDisc(buf, ox, topY + 55 * s, 19 * s, L5, L3, 0.44 * stA.vis);
    softDisc(buf, ox, topY + 64 * s, 12 * s, L6, L4, 0.40 * stA.vis);
    if (p.glow > 0) {
      buf.glow(ox, topY + 26 * s, 20 * s, p.glow * 0.04 * stA.vis, tone * 0.85);
      buf.glow(ox, topY + 71 * s, 10 * s, p.glow * 0.09 * stA.vis, tone);
    }

    // 2. Left & Right Arched Crescent Feathered Wings
    if (u >= T.tSummon + 0.011 && u <= T.tGone + 0.008) {
      const a0 = smoothstep(T.tSummon + 0.011, T.tSummon + 0.048, u);
      if (a0 > 0.01) {
        const open1 = 0.44 * easeOutCubic(seg(u, T.tSummon + 0.015, T.tUnfold - 0.008));
        const open2 = 0.56 * easeOutBack(seg(u, T.tUnfold, T.tPeak + 0.040), 1.30);
        const open = clamp(open1 + open2, 0.22, 1.03);
        const breathe = u > T.tPeak ? Math.sin((tt - T.tPeak * 5.4) * 3.6 - 0.5) * 0.024 : 0;
        const foldRot = lerp(0.42, 0, clamp(open, 0, 1));
        const rot = foldRot + breathe - 0.14 * stA.diss;
        const sxScale = lerp(0.46, 1.0, clamp(open, 0, 1)) * s;
        const syScale = lerp(0.62, 1.0, clamp(open, 0, 1)) * s;
        const exact1to1 = Math.abs(sxScale - 1) < 0.015 && Math.abs(syScale - 1) < 0.015 && Math.abs(rot) < 0.030;
        const isFlash = stA.flash > 0.72 || (u >= T.tPeak - 0.006 && u < T.tPeak + 0.005);
        const dissCut = stA.diss > 0.005 ? 1.12 - stA.diss * 1.25 : 2.0;
        const sheenU = u > T.tPeak + 0.028 ? fposmod((tt - T.tPeak * 5.4) * 0.85, 1.45) : -1;

        for (const side of [-1, 1]) {
          const anchorX = ox + side * 8 * s;
          const anchorY = roundi(angelTopY + 22 * s + stA.yOff);
          if (p.glow > 0) buf.glow(anchorX + side * 25 * sxScale, anchorY - 15 * syScale, 26 * open * s, p.glow * 0.08 * a0 * (1 - stA.diss * 0.8), tone);

          if (exact1to1) {
            const pts = WING_DATA.pixels;
            for (let i = 0; i < pts.length; i++) {
              const q = pts[i];
              if (q.distNorm > dissCut + 0.08) continue;
              let step = q.step, a = a0;
              if (q.distNorm > dissCut) {
                step = 7;
                a *= clamp(1 - (q.distNorm - dissCut) / 0.08, 0, 1);
              } else if (isFlash) {
                step = mini(7, step + 1);
              } else if (sheenU >= 0 && Math.abs(q.distNorm - sheenU) < 0.07) {
                step = mini(7, step + 1);
              }
              const waveY = breathe !== 0 ? roundi(breathe * q.x * 0.65) : 0;
              setPx(buf, anchorX + side * q.x, anchorY + q.y + waveY, STEP[step], a);
            }
          } else {
            const { gridStep, gridDist, W, H, pivotX, pivotY } = WING_DATA;
            const cr = Math.cos(rot), sr = Math.sin(rot);
            const invSx = 1 / maxf(0.1, sxScale), invSy = 1 / maxf(0.1, syScale);
            let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
            for (const [cx, cy] of [[-pivotX, -pivotY], [W - 1 - pivotX, -pivotY], [-pivotX, H - 1 - pivotY], [W - 1 - pivotX, H - 1 - pivotY]]) {
              const lx = cx * sxScale, ly = cy * syScale;
              const rx = lx * cr - ly * sr, ry = lx * sr + ly * cr;
              if (rx < x0) x0 = rx; if (rx > x1) x1 = rx;
              if (ry < y0) y0 = ry; if (ry > y1) y1 = ry;
            }
            for (let dy = floori(y0) - 1; dy <= ceili(y1) + 1; dy++) {
              for (let dx = floori(x0) - 1; dx <= ceili(x1) + 1; dx++) {
                const gx = roundi((dx * cr + dy * sr) * invSx + pivotX);
                const gy = roundi((-dx * sr + dy * cr) * invSy + pivotY);
                if (gx < 0 || gy < 0 || gx >= W || gy >= H) continue;
                const idx = gy * W + gx;
                let step = gridStep[idx];
                if (!step) continue;
                const dNorm = gridDist[idx];
                if (dNorm > dissCut + 0.08) continue;
                let a = a0;
                if (dNorm > dissCut) {
                  step = 7;
                  a *= clamp(1 - (dNorm - dissCut) / 0.08, 0, 1);
                } else if (isFlash) {
                  step = mini(7, step + 1);
                }
                setPx(buf, anchorX + side * dx, anchorY + dy, STEP[step], a);
              }
            }
          }
        }
      }
    }

    // 3. Hand-pixeled Praying Angel Body (exact 57x66 sprite, alternating A/B for ribbon billow)
    const rows = (Math.floor(tt * 5.6) & 1) === 0 ? ANGEL_BODY_A : ANGEL_BODY_B;
    const isFlashBody = stA.flash > 0.72 || stA.form < 0.34;
    const dissLift = stA.diss > 0.01 ? roundi(stA.diss * 2.2) : 0;
    const cutRow = stA.diss > 0.01 ? floori(rows.length * (1 - stA.diss * 1.15)) : 999;
    const bodyA = smoothstep(T.tSummon, T.tSummon + 0.030, u) * (1 - smoothstep(T.tGone - 0.022, T.tGone, u));
    const topX = ox - 28 * s;

    if (Math.abs(s - 1) < 0.01) {
      for (let r = 0; r < rows.length; r++) {
        if (r > cutRow + 2) continue;
        const rowA = r > cutRow ? (1 - (r - cutRow) / 3) * bodyA : bodyA;
        const isEdge = stA.diss > 0.01 && r >= cutRow - 1;
        const str = rows[r];
        for (let q = 0; q < str.length; q++) {
          const ch = str.charCodeAt(q) - 48;
          if (ch < 1 || ch > 7) continue;
          const step = isEdge ? 7 : isFlashBody ? mini(7, ch + 1) : mini(7, ch + dissLift);
          setPx(buf, topX + q, topY + r, STEP[step], rowA);
        }
      }
    } else {
      const H = ceili(rows.length * s), W = ceili(57 * s);
      for (let py = 0; py < H; py++) {
        const r = floori(py / s);
        if (r >= rows.length || r > cutRow + 2) continue;
        const rowA = r > cutRow ? (1 - (r - cutRow) / 3) * bodyA : bodyA;
        const isEdge = stA.diss > 0.01 && r >= cutRow - 1;
        const str = rows[r];
        for (let px = 0; px < W; px++) {
          const q = floori(px / s);
          if (q >= str.length) continue;
          const ch = str.charCodeAt(q) - 48;
          if (ch < 1 || ch > 7) continue;
          const step = isEdge ? 7 : isFlashBody ? mini(7, ch + 1) : mini(7, ch + dissLift);
          setPx(buf, topX + px, topY + py, STEP[step], rowA);
        }
      }
    }

    // 4. Luminous Golden Halo with Orbiting Glint
    const formH = easeOutBack(seg(u, T.tSummon + 0.022, T.tSummon + 0.096), 1.4);
    if (formH > 0.05) {
      const hy = haloY + stA.yOff;
      const rx = 13.0 * s * formH, ry = 3.6 * s * formH;
      const gl = tt * 4.2 + PI / 2;
      const k = stA.vis;
      for (let j = 0; j < 96; j++) {
        const g = (j / 96) * TAU;
        const x = ox + Math.cos(g) * rx, y = hy + Math.sin(g) * ry;
        const near = Math.sin(g) >= 0;
        const dg = Math.abs(fposmod(g - gl + PI, TAU) - PI);
        const hot = stA.flash > 0.48 || dg < 0.34;
        if (near) {
          buf.plot(roundi(x), roundi(y - 0.6), hot ? L7 : L6, k * 0.85);
          buf.plot(roundi(x), roundi(y), hot ? L7 : L7, k);
          buf.plot(roundi(x), roundi(y + 1), hot ? L6 : L5, k * 0.96);
          buf.plot(roundi(x), roundi(y + 1.8), L4, k * 0.52);
        } else {
          buf.plot(roundi(x), roundi(y - 0.8), L4, k * 0.58);
          buf.plot(roundi(x), roundi(y), hot ? L7 : L6, k * 0.96);
          buf.plot(roundi(x), roundi(y + 0.8), L5, k * 0.72);
        }
      }
      if (p.glow > 0) {
        buf.glow(ox, hy, 18 * s, p.glow * 0.30 * k, tone);
        buf.glow(ox, hy, 8 * s, p.glow * 0.16 * k, 0.95);
      }
      if (u > T.tSummon + 0.078 && u < T.tAscend + 0.022 && Math.sin(gl) > 0.1) {
        sparkle(buf, ox + Math.cos(gl) * rx, hy + Math.sin(gl) * ry, (1.4 + Math.sin(gl)) * s, k, p.glow * 0.24, tone);
      }
    }
  }

  // 5. Rising vertical light wisps as angel ascends
  if (u >= T.tAscend && u <= T.tGone + 0.12) {
    for (const w of st.wisps) {
      const age = u - (T.tAscend + w.tOff);
      if (age <= 0 || age >= w.life) continue;
      const k = 1 - age / w.life;
      const al = minf(1, k * 2.2) * minf(1, age / 0.012);
      const dtSec = age * 5.4;
      const drag = 1.2;
      const y = oy + w.y0 - w.vy * ((1 - Math.exp(-drag * dtSec)) / drag);
      const len = ceili(w.len * (0.5 + 0.5 * k));
      const ix = roundi(ox + w.x), iy0 = roundi(y);
      for (let d = 0; d < len; d++) {
        const fq = d / maxf(1, len);
        buf.plot(ix, iy0 + d, fq < 0.25 ? L7 : fq < 0.65 ? L6 : L4, al * (1 - fq * 0.78));
      }
      if (p.glow > 0) addLightPx(buf, ix, iy0, p.glow * 0.42 * al, tone);
    }
  }
}

// ---- Front pass: Near Sanctuary Domain + Near Curtains + Near Feathers + Peak Flare
function renderDomainFront(buf, p, st, u, T, ctx) {
  drawDomainHalf(buf, p, st, u, T, ctx, 1);
  if (u >= T.tPeak - 0.008 && u < T.tPeak + 0.042) {
    const q = seg(u, T.tPeak - 0.008, T.tPeak + 0.042);
    const rr = 30 * ctx.scale * (1 - q);
    starFlare(buf, ctx.ox, ctx.oy, rr, rr * 0.85, rr * 0.65, 1 - q, p.glow * 0.55, p.glow_tone);
  }
}

function render(buf, p, st, u, ctx) {
  const T = timing(p);
  switch (String(p.part)) {
    case "domain_back": renderDomainBack(buf, p, st, u, T, ctx); break;
    case "angel": renderAngel(buf, p, st, u, T, ctx); break;
    case "domain_front": renderDomainFront(buf, p, st, u, T, ctx); break;
  }
  return 1;
}

export default { ...schema, prepare, render };
