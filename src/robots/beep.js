// Beep: a screen-faced jet ball. Cream ball body, a flat dark screen on the front showing a mint pixel face, teal
// caps on both sides, a ball-tipped antenna, and two chrome nozzles hanging at the sides breathing mint plasma.
// Hover: the body holds still, the jets flicker through 6 frames × 120 ms, and the screen plays a face loop
// (7 loops, or one fixed face). Origin = a little below the body's center, y down.

import { hex, ramp } from "./paint.js?v=b4d6b2eef7";
import { Scene, F, camera, at, toScreen, render, cached, RY, RZ, mv, add, mul, norm } from "./sdf.js?v=b4d6b2eef7";
import { tuneMats, tint2, tintDefaults } from "./tint.js?v=b4d6b2eef7";

const FACE_RAMP = ["#2a8a66", "#5cf0b4", "#d8fff0"]; // dim / lit / brightest

// ---------------------------------------------------------------- face glyphs (16 × 11, top left at body (-4, -10))

const FW = 16, FH = 11, FX0 = -4, FY0 = -10;
function blank() { return Array.from({ length: FH }, () => new Array(FW).fill(0)); }
function put(b, x, y, v = 2) { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < FW && y < FH && v > b[y][x]) b[y][x] = v; }
function rect(b, x0, y0, x1, y1, v = 2) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) put(b, x, y, v); }
function ring(b, cx, cy, r, v = 2) { for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) { const d = Math.hypot(x - cx, y - cy); if (Math.abs(d - r) < 0.55) put(b, x, y, v); } }
function plus(b, cx, cy, arm, v = 2) { for (let i = -arm; i <= arm; i++) { put(b, cx + i, cy, v); put(b, cx, cy + i, v); } }
function line(b, pts, v = 2) {
  for (let k = 1; k < pts.length; k++) {
    const [x0, y0] = pts[k - 1], [x1, y1] = pts[k], n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1;
    for (let i = 0; i <= n; i++) put(b, x0 + ((x1 - x0) * i) / n, y0 + ((y1 - y0) * i) / n, v);
  }
}
// boot-up trace: one line across x 1..14 with a dim afterglow row under it
function wave(fn) {
  const b = blank(), pts = [];
  for (let x = 1; x <= 14; x++) pts.push([x, fn(x)]);
  line(b, pts, 2);
  for (const [x, y] of pts) put(b, x, Math.round(y) + 1, 1);
  return b;
}
const EL = 4, ER = 11; // eye centers
const GLYPHS = [
  // 0–5 boot: flat line → a bump on the left → a dip → a heartbeat spike → a sine → a small sine
  () => wave(() => 5),
  () => wave((x) => 5 - 2 * Math.exp(-((x - 3.5) ** 2) / 1.2)),
  () => wave((x) => 5 + 1.6 * Math.exp(-((x - 7) ** 2) / 1.5) - 1.2 * Math.exp(-((x - 10) ** 2) / 1.2)),
  () => wave((x) => (x === 7 ? 1 : x === 8 ? 9 : x === 6 ? 4 : x === 9 ? 6 : 5)),
  () => wave((x) => 5 + 2 * Math.sin((x - 1) * 0.8)),
  () => wave((x) => 5 + Math.sin((x - 1) * 1.1 + 1)),
  // 6 calm: square eyes, flat mouth
  () => { const b = blank(); rect(b, EL - 1, 3, EL, 4); rect(b, ER, 3, ER + 1, 4); rect(b, 6, 8, 9, 8); return b; },
  // 7 blink
  () => { const b = blank(); rect(b, EL - 1, 4, EL, 4); rect(b, ER, 4, ER + 1, 4); rect(b, 7, 8, 8, 8); return b; },
  // 8 happy: ^ ^ eyes, open mouth
  () => { const b = blank(); for (const c of [EL, ER]) line(b, [[c - 2, 4], [c, 2], [c + 2, 4]]); rect(b, 5, 7, 10, 7); put(b, 5, 8); put(b, 10, 8); rect(b, 6, 8, 9, 8, 1); rect(b, 6, 9, 9, 9); return b; },
  // 9 chatter: a smaller mouth
  () => { const b = blank(); for (const c of [EL, ER]) line(b, [[c - 2, 4], [c, 2], [c + 2, 4]]); rect(b, 6, 7, 9, 7); rect(b, 7, 8, 8, 8); return b; },
  // 10–12 sparkle eyes, big to small
  () => { const b = blank(); for (const c of [EL, ER]) { plus(b, c, 4, 2); for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(b, c + dx, 4 + dy, 1); } rect(b, 7, 9, 8, 9); return b; },
  () => { const b = blank(); for (const c of [EL, ER]) { plus(b, c, 4, 1); for (const [dx, dy] of [[-2, 0], [2, 0], [0, -2], [0, 2]]) put(b, c + dx, 4 + dy, 1); } rect(b, 7, 9, 8, 9); return b; },
  () => { const b = blank(); for (const c of [EL, ER]) { put(b, c, 4); plus(b, c, 4, 1, 1); } rect(b, 7, 9, 8, 9, 1); return b; },
  // 13 shocked: ring eyes, square mouth
  () => { const b = blank(); ring(b, EL, 3, 2); ring(b, ER, 3, 2); rect(b, 6, 7, 9, 9); rect(b, 7, 8, 8, 8, 0); b[8][7] = 0; b[8][8] = 0; return b; },
  // 14 glitch: the shocked face torn sideways in a few rows, with noise lines
  () => { const s = GLYPHS[13](), b = blank(), sh = [0, 3, 3, -2, -2, 0, 4, 1, -3, -3, 2];
    for (let y = 0; y < FH; y++) for (let x = 0; x < FW; x++) if (s[y][x]) put(b, x + sh[y], y, s[y][x]);
    for (const [x0, x1, y] of [[1, 6, 1], [9, 14, 5], [3, 12, 9]]) for (let x = x0; x <= x1; x += 2) put(b, x, y, 1);
    return b; },
  // 15 lock-on: crosshair eyes with ticks, square mouth
  () => { const b = blank(); for (const c of [EL, ER]) { ring(b, c, 4, 2); put(b, c, 4); put(b, c, 1, 1); put(b, c, 7, 1); } rect(b, 7, 8, 8, 9); return b; },
  // 16 angry: slanted brows, small eyes, a frown
  () => { const b = blank(); line(b, [[1, 1], [5, 3]]); line(b, [[14, 1], [10, 3]]); rect(b, EL - 1, 5, EL, 5); rect(b, ER, 5, ER + 1, 5); rect(b, 7, 8, 8, 8); put(b, 6, 9); put(b, 9, 9); return b; },
  // 17 standby: bar eyes, dim mouth
  () => { const b = blank(); rect(b, EL - 2, 4, EL + 1, 4); rect(b, ER - 1, 4, ER + 2, 4); rect(b, 7, 8, 8, 8, 1); return b; },
  // 18 doze: the bars one row lower
  () => { const b = blank(); rect(b, EL - 2, 5, EL + 1, 5); rect(b, ER - 1, 5, ER + 2, 5); rect(b, 7, 8, 8, 8, 1); return b; },
  // 19 strain: > < eyes
  () => { const b = blank(); line(b, [[EL - 2, 2], [EL + 1, 4], [EL - 2, 6]]); line(b, [[ER + 2, 2], [ER - 1, 4], [ER + 2, 6]]); rect(b, 7, 9, 8, 9); return b; },
  // 20 strain harder: > < squeezed flatter and bolder
  () => { const b = blank(); line(b, [[EL - 2, 3], [EL + 1, 4], [EL - 2, 5]]); line(b, [[EL - 1, 3], [EL + 1, 4], [EL - 1, 5]]); line(b, [[ER + 2, 3], [ER - 1, 4], [ER + 2, 5]]); line(b, [[ER + 1, 3], [ER - 1, 4], [ER + 1, 5]]); put(b, 7, 9); put(b, 8, 9); put(b, 7, 8, 1); put(b, 8, 8, 1); return b; },
];
const FACE_CACHE = GLYPHS.map((g) => g());

// Face loops: glyph per step and each step's ms (null = screen off for that step).
export const FACE_LOOPS = {
  idle: { d: 120, seq: [6, 7, 6, 6, 6, 6, 8, 9, 8, 9, 8, 9] },
  boot: { d: 120, seq: [0, 1, 2, 3, 4, 5] },
  sparkle: { d: 120, seq: [10, 11, 12, 10, 11, 12] },
  alarm: { d: 120, seq: [13, 14, 13, null, 13, null] },
  lock_on: { d: 120, seq: [15, 16, 15, 15, 15, 15] },
  standby: { d: 120, seq: [17, 18, 17, 18, 17, 18] },
  strain: { seq: [19, 20, 20, 19, 20, 19, 20], ds: [120, 30, 90, 120, 120, 120, 120] },
};
for (const a of Object.values(FACE_LOOPS)) a.ds ??= a.seq.map(() => a.d);
// One face held still.
export const FIXED_FACES = { calm: 6, happy: 8, shocked: 13, angry: 16, doze: 18 };

/** Which glyph a face setting shows at ms (null = screen off). */
export function faceAt(expr, ms) {
  if (expr in FIXED_FACES) return FIXED_FACES[expr];
  const a = FACE_LOOPS[expr] ?? FACE_LOOPS.idle, tot = a.ds.reduce((s, d) => s + d, 0);
  let t = ((ms % tot) + tot) % tot;
  for (let i = 0; i < a.seq.length; i++) { if (t < a.ds[i]) return a.seq[i]; t -= a.ds[i]; }
  return a.seq[a.seq.length - 1];
}

// ---------------------------------------------------------------- body (3D)
const CAMS = camera(0, 8);
{ const l = norm(add(add(mul(CAMS.r, -0.5), mul(CAMS.u, 0.9)), mul(CAMS.c, 0.45))); CAMS.L = l; CAMS.H = norm(add(l, CAMS.c)); }
const MATS = {
  shell: { ramp: ["#1a1620", "#3e3846", "#6a6270", "#968e98", "#bcb4bc", "#dcd6da", "#f2eef0", "#ffffff"].map(hex), spec: 0.7, shin: 26, litEdge: 6, amb: 0.16, wrap: 0.1, grain: 0.3 },
  teal: { ramp: ["#08201e", "#123c38", "#1c5e56", "#288278", "#3aa898", "#6ccab6", "#b0ecdc"].map(hex), spec: 0.6, shin: 22 },
  chrome: { ramp: ["#101018", "#2a2a38", "#4c4e60", "#767a8e", "#a6aabc", "#d2d6e2", "#f6f8fc"].map(hex), spec: 1, shin: 30, litEdge: 5 },
  dark: { ramp: ["#060608", "#0e0e14", "#181822", "#24242e", "#32323e"].map(hex), amb: 0.35, dither: 0.3 },
  screen: { ramp: ["#020604", "#050e0a", "#0a1c15", "#12302a", "#1c4a3e"].map(hex), emit: true, glow: 0, edge: true, dither: 0.2 },
  ball: { ramp: ["#04201c", "#0a4a40", "#14806e", "#2ab8a0", "#78ecd4", "#e0fff8"].map(hex), emit: true, glow: 0.12, edge: true, dither: 0.2 },
};
const MAT_KEYS = { shell: "shell", teal: "teal", chrome: "chrome", ball: "face", screen: "screen", dark: "dark" };

export const DEFAULTS = {
  // jets
  jetLen: 100, jetWidth: 100, jetCore: 100, jetGlow: 100, jetFlicker: 100, jetKnots: 2, jetSparks: 2,
  // body
  turn: 0, screen: 100, capR: 6.2, nozzleR: 3.1, antenna: 3.4, ballR: 1.9,
  // face
  expr: "idle", faceGlow: 100,
  // colors and drawing
  ...tintDefaults("jet", "face", "all", "shell", "teal", "chrome", "screen", "dark"),
  grain: 100, outline: true,
};

const YAW = 13, BODY_C = [0, -5.5], RB = 12.8;
// The two nozzles hang on the caps' axis (body x = ±DN, z = -0.5), symmetric, turning with the body while their
// barrels stay upright. Vertically they are lined up on screen (centers at y = -6): with the camera looking down
// 8°, true perspective would put the near and far one a pixel apart, which reads as misaligned.
const DN = 17.45, NOZ_Y = -6;
function nozzleAt(sd, turn) {
  const a = ((YAW + turn) * Math.PI) / 180, lx = sd * DN, lz = -0.5, u = CAMS.u;
  const xw = lx * Math.cos(a) + lz * Math.sin(a), zw = -lx * Math.sin(a) + lz * Math.cos(a);
  const yw = (BODY_C[1] - NOZ_Y - u[0] * xw - u[2] * zw) / u[1];
  return add(at(CAMS, BODY_C[0], BODY_C[1], 0), [xw, yw, zw]);
}
function buildScene(v) {
  const s = new Scene(CAMS);
  s.group(F(at(CAMS, BODY_C[0], BODY_C[1], 0), RY(YAW + v.turn)));
  s.add("sph", { r: RB }, "shell", F(), {
    det(q, n) { if (Math.abs(q[1] + 7.2) < 0.5 && Math.abs(q[0]) < 9) return { dt: -2 }; if (Math.abs(q[1] + 6.4) < 0.4) return { m: "teal" }; return null; },
  });
  // screen: a cream frame and the dark panel (with scanlines); the frame's bottom edge sits above the waistline
  const zf = 11.3, sc = v.screen / 100;
  s.add("box", { b: [9.8 * sc, 7.0 * sc, 1.6], r: 2.6 }, "shell", F([0.6, 1.4, zf - 0.6]));
  s.add("box", { b: [8.7 * sc, 5.95 * sc, 1.6], r: 2.0 }, "screen", F([0.6, 1.35, zf]), {
    det(q, n) { if (n[2] < 0.8) return { e: 0.2 }; if (q[0] + q[1] > 7 && q[0] + q[1] < 8.6) return { e: 0.75 }; return { e: (Math.floor(q[1] * 1.02 + 20) & 1) ? 0.45 : 0.3 }; },
  });
  // side caps
  const cr = v.capR / 6.2;
  for (const sd of [-1, 1]) s.add("cyl", { r: v.capR, h: 1.2, rr: 0.6 }, "teal", F([sd * (RB - 1.4), 0.5, -0.5], RZ(90)), {
    det(q) { const r = Math.hypot(q[0], q[2]) / cr; if (r < 3.2) return { m: "shell", dt: r < 1.6 ? 1 : 0 }; if (r < 4) return { dt: -2 }; return null; },
  });
  s.add("ell", { a: [RB * 0.72, 3.4, RB * 0.72] }, "dark", F([0, -RB + 2.4, 0])); // base
  const ah = v.antenna; // antenna
  if (ah > 0) s.add("cyl", { r: 0.75, h: ah }, "chrome", F([0, RB - 1 + ah, -1]));
  s.add("sph", { r: v.ballR }, "ball", F([0, RB - 1 + ah * 2 + 0.6, -1]), { det: (q) => ({ e: q[1] > 0.5 && q[0] < 0.5 ? 1 : 0.55 }) });
  s.end();
  for (const sd of [-1, 1]) { // nozzles (upright, not turned with the body)
    s.group(F(nozzleAt(sd, v.turn)));
    s.add("cyl", { r: v.nozzleR, h: 5, rr: Math.min(1.4, v.nozzleR * 0.46) }, "chrome", F(), { det(q) { if (Math.abs(q[1] - 0.2) < 1.3) return { m: "teal", dt: q[1] > 0.6 ? 1 : 0 }; return null; } });
    s.add("cyl", { r: v.nozzleR - 1.1, h: 1.2, rr: 0.4 }, "dark", F([0, -5.4, 0]));
    s.end();
  }
  return s;
}
const SPR = new Map();
const JC = ["#0a2c40", "#0d5260", "#148a7c", "#22bc9c", "#64ecc6", "#f0fffa"].map(hex); // jet ramp, deep → white hot
const bodySprite = (T) => cached(SPR, "body" + T.sig(), () => render(buildScene(T.v), tuneMats(MATS, T.v, MAT_KEYS), { anchor: [0, 0], shadow: true, outline: T.v.outline }));

// ---------------------------------------------------------------- jets
// One plasma tongue per nozzle, 6 frames × 120 ms. Per side and frame: how far the bright core and the faint tail
// reach (y below the rim) and the overall brightness. Drawn as: a white-hot rim → a tongue that swells a little,
// then narrows to a point (hard steps: white core → mint → teal → deep teal edge), its edges and center line
// wobbling per frame; two bright knots travelling down the core; a thin tail below the core, thinned out with
// dither; a few sparks dropping; and in the light buffer a big halo at the nozzle plus light along the tongue.
const JET = {
  L: { core: [15, 17, 15, 15, 15, 15], tail: [19, 20, 19, 20, 19, 20], k: [0.96, 1, 0.94, 0.84, 0.94, 0.93], ph: 0 },
  R: { core: [13, 12, 13, 12, 12, 13], tail: [16, 16, 18, 16, 17, 16], k: [0.95, 0.83, 0.96, 0.93, 0.98, 1], ph: 2.3 },
};
// half width: the nozzle's inner radius at the rim, swelling into a ball (fattest at u ≈ 0.2), then a point
const jetHalfW = (u, W) => (u < 0.2 ? W * (0.6 + 0.4 * Math.pow(u / 0.2, 0.7)) : W * Math.pow(Math.max(0, 1 - (u - 0.2) / 0.8), 1.25));
function jets(p, k, J, C, which) {
  const y0 = -1, TAUk = (Math.PI * 2 * k) / 6;
  for (const sd of which) {
    // the tongue is an odd width centered on one column; the barrel is an even width, so the tongue sits half a
    // pixel inward, mirrored left and right
    const D = JET[sd], N = J.noz[sd], x0 = Math.round(N[0] - 0.5 * Math.sign(N[0])), oy = N[1], ki = D.k[k];
    const Lc = (D.core[k] - y0) * J.len, Lt = (D.tail[k] - y0) * J.len, Wd = 3.4 * J.width;
    // light: a big halo at the nozzle, a small one on the fireball, a line along the tongue
    p.glow(x0 + 0.5, oy + y0 + 1, 13 * Math.max(0.6, J.width), C[3], 0.55 * J.glow * ki);
    p.glow(x0 + 0.5, oy + y0 + Lc * 0.25, 6.5 * Math.max(0.6, J.width), C[4], 0.4 * J.glow * ki);
    p.glowLine(x0 + 0.5, oy + y0, x0 + 0.5, oy + y0 + Lt, 4 * J.width, C[3], 0.28 * J.glow * ki);
    // the tongue
    for (let y = 0; y <= Math.ceil(Lc); y++) {
      const u = y / Lc;
      const w = jetHalfW(u, Wd) + J.flicker * 0.6 * Math.min(1, u * 3) * Math.sin(y * 1.3 - TAUk * 2 + D.ph);
      if (w < 0.4) continue;
      const cx = J.flicker * 0.75 * Math.min(1, u * 1.6) * Math.sin(y * 0.55 - TAUk + D.ph);
      for (let dx = -Math.ceil(w + 1); dx <= Math.ceil(w + 1); dx++) {
        const e = Math.abs(dx + 0.5 - (cx + 0.5)) / (w + 0.5);
        if (e > 1) continue;
        let lv = 5.3 - e * 4.4 - u * (2.3 / J.core) + (ki - 0.93) * 3;
        for (let j = 0; j < J.knots; j++) { // bright knots moving down (one spacing per 6 frames, so it loops)
          const yk = 3 + ((j + k / 6) / J.knots) * Lc * 0.8;
          if (Math.abs(y - yk) < 1 && e < 0.5) lv += 1;
        }
        if (y === 0) lv = e < 0.35 ? 5 : e < 0.75 ? 4 : 2; // rim: white hot in the middle, a bright ring around
        lv = Math.max(0, Math.min(5, Math.round(lv)));
        p.px(Math.round(x0 + dx), oy + y0 + y, C[lv]);
        if (lv >= 4) p.light(Math.round(x0 + dx), oy + y0 + y, C[lv], 0.3 * ki);
      }
    }
    // tail: a thin wisp below the core, sparser further down
    for (let y = Math.ceil(Lc) + 1; y <= Lt; y++) {
      const v = (y - Lc) / (Lt - Lc + 0.01), cx = J.flicker * 0.75 * Math.sin(y * 0.55 - TAUk + D.ph);
      const X = Math.round(x0 + cx), Y = oy + y0 + y;
      if (v < 0.6) p.dot(X, Y, C[v < 0.3 ? 4 : 3], ki); else p.dot(X, Y, C[2], (1 - v) * 2.4 * ki);
      p.light(X, Y, C[3], 0.25 * (1 - v) * ki);
    }
    // sparks: each drops twice a cycle, drifting outward, a bright head with a dim pixel above it
    for (let j = 0; j < J.sparks; j++) {
      const rr = ((j + 1) * 0.618 + D.ph * 0.37) % 1;
      const ps = (2 * k / 6 + j / J.sparks + rr * 0.3) % 1;
      const sx = Math.round(x0 + (j % 2 ? 1 : -1) * (1 + rr + ps * 2.5)), sy = Math.round(oy + y0 + Lc * 0.55 + ps * (Lt - Lc * 0.55 + 4));
      p.dot(sx, sy, C[ps < 0.5 ? 4 : 3], 1.35 - ps);
      p.dot(sx, sy - 1, C[2], 0.9 - ps);
      if (ps < 0.5) p.light(sx, sy, C[4], 0.3 * ki);
    }
  }
}

// face glyph column → screen column: [screen x, glyph column, y shift]. At turn 0 it is the glyph as is.
// When turned, the face slides with the screen and narrows to the screen's width in perspective (nearest pixel, no blur).
function faceMap(turn) {
  const C = at(CAMS, BODY_C[0], BODY_C[1], 0);
  const P = (q, t) => toScreen(CAMS, add(C, mv(RY(YAW + t), q)));
  const zf = 11.3, c0 = [0.6, 0.8, zf], ax = [1, 0, 0];
  const s0 = P(c0, 0), s1 = P(c0, turn), u0 = P(add(c0, ax), 0), u1 = P(add(c0, ax), turn);
  const k = (u1[0] - s1[0]) / (u0[0] - s0[0]), slope = (u1[1] - s1[1]) / Math.max(1e-6, u1[0] - s1[0]);
  const mid = FX0 + FW / 2, out = [];
  const w = Math.max(1, Math.round(FW * k)), x0 = Math.round(mid + (s1[0] - s0[0]) - w / 2);
  for (let i = 0; i < w; i++) {
    const gx = Math.min(FW - 1, Math.floor(((i + 0.5) * FW) / w));
    out.push([x0 + i, gx, Math.round((i + 0.5 - w / 2) * slope + (s1[1] - s0[1]))]);
  }
  return out;
}

/** One frame: jet frame k (0..5) and face glyph (or null). */
function drawBeep(p, k, face, T) {
  const v = T.v, S = bodySprite(T);
  // where the nozzles are after turning, and which ones went behind the body (those are drawn first, so it covers them)
  const J = cached(SPR, "jet" + T.sig(), () => {
    const noz = {}, back = [];
    for (const [sd, s] of [["L", -1], ["R", 1]]) {
      const [sx, sy, dz] = toScreen(CAMS, nozzleAt(s, v.turn));
      noz[sd] = [sx, Math.round(sy - NOZ_Y)];
      if (dz < -8) back.push(sd);
    }
    return { len: v.jetLen / 100, width: v.jetWidth / 100, core: v.jetCore / 100, glow: v.jetGlow / 100, flicker: v.jetFlicker / 100, knots: v.jetKnots, sparks: v.jetSparks,
      noz, back, front: ["L", "R"].filter((sd) => !back.includes(sd)), C: tint2(JC, v, "jet") };
  });
  if (J.back.length) { // a jet behind the body: its pixels are covered, but its light is additive, so mask it where the body is
    const hid = new Set();
    for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) if (S.col[y * S.w + x]) hid.add(p.cellX(S.x0 + x, S.y0 + y) * 65536 + p.cellY(S.x0 + x, S.y0 + y));
    const pb = Object.create(p);
    pb.add = function (sx, sy, c, kk) { if (!hid.has(sx * 65536 + sy)) p.add(sx, sy, c, kk); };
    jets(pb, k, J, J.C, J.back);
  }
  for (let y = 0; y < S.h; y++) for (let x = 0; x < S.w; x++) {
    const c = S.col[y * S.w + x]; if (!c) continue;
    p.px(S.x0 + x, S.y0 + y, c);
    if (S.glow[y * S.w + x] > 0) p.light(S.x0 + x, S.y0 + y, c, S.glow[y * S.w + x]);
  }
  if (J.front.length) jets(p, k, J, J.C, J.front);
  // the face: lit pixels get color and a little light
  if (face !== undefined && face !== null) {
    const B = FACE_CACHE[face], fg = v.faceGlow / 100, Fc = cached(SPR, "fc" + T.sig(), () => tint2(ramp(FACE_RAMP), v, "face"));
    const G = cached(SPR, "fg" + T.sig(), () => faceMap(v.turn));
    for (const [x, gx, dy] of G) for (let y = 0; y < FH; y++) {
      const b = B[y][gx]; if (!b) continue;
      const wy = FY0 + y + dy;
      p.px(x, wy, b === 2 ? Fc[1] : Fc[0]);
      p.light(x, wy, b === 2 ? Fc[2] : Fc[1], (b === 2 ? 0.35 : 0.15) * fg);
    }
  }
}

export const BEEP = {
  defaults: DEFAULTS,
  // 1440 ms: six face loops last 720 ms (they play twice), idle lasts 1440 ms; the jets cycle every 720 ms
  frames: Array.from({ length: 12 }, () => ({ d: 120 })),
  draw(p, f, T, ms) { drawBeep(p, Math.floor(ms / 120) % 6, faceAt(T.v.expr, ms), T); },
};

