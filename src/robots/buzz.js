// Buzz: a rotor egg. Coral upper shell, cream belt with three lilac lamps, a brass-ringed porthole eye, helicopter
// skids underneath (two long runners curling up at both ends), a red-knobbed stick on its tail and a mast on top
// carrying a two-blade rotor. Hover: the rotor blur cycles through 4 frames × 70 ms while the body bobs up and
// down over 1.8 s (54 steps at 30 per second). Origin = the rotor hub, y down.

import { hex } from "./paint.js?v=b4d6b2eef7";
import { Scene, F, camera, at, render, blit, cached, RX, RY, add, mul, norm } from "./sdf.js?v=b4d6b2eef7";
import { tuneMats, tint2, tintDefaults } from "./tint.js?v=b4d6b2eef7";

const CAMR = camera(0, 14);
{ const l = norm(add(add(mul(CAMR.r, -0.6), mul(CAMR.u, 0.9)), mul(CAMR.c, 0.3))); CAMR.L = l; CAMR.H = norm(add(l, CAMR.c)); }
const MATS = {
  coral: { ramp: ["#200a12", "#4a1420", "#7e2230", "#b23a40", "#dc5e56", "#f48c78", "#ffc2a8", "#fff0e4"].map(hex), spec: 0.8, shin: 22, litEdge: 6, amb: 0.14, wrap: 0.1, grain: 0.35 },
  cream: { ramp: ["#1e1a24", "#4a4452", "#7e7686", "#b0a8b4", "#d8d2d8", "#f4f0f0", "#ffffff"].map(hex), spec: 0.4, shin: 20, amb: 0.2 },
  dark: { ramp: ["#08080e", "#141420", "#22222e", "#323244", "#46465c"].map(hex), spec: 0.3, shin: 16, amb: 0.3 },
  brass: { ramp: ["#22140a", "#4a2c12", "#76481a", "#a46a24", "#cf9434", "#ecbe5a", "#fbe294", "#fffbe0"].map(hex), spec: 0.9, shin: 22 },
  chrome: { ramp: ["#101018", "#2a2a38", "#4c4e60", "#767a8e", "#a6aabc", "#d2d6e2", "#f6f8fc"].map(hex), spec: 1, shin: 30 },
  // the skids sit under the body: they take no cast shadow, or they would go black
  skid: { ramp: ["#101018", "#2a2a38", "#4c4e60", "#767a8e", "#a6aabc", "#d2d6e2", "#f6f8fc"].map(hex), spec: 0.8, shin: 20, amb: 0.3, noShadow: true },
  red: { ramp: ["#200606", "#4e0e0e", "#8a1a18", "#c42a22", "#ea5038", "#ff9a78", "#ffe0d0"].map(hex), spec: 0.8, shin: 18 },
  glass: { ramp: ["#041018", "#082a3c", "#0f5a78", "#1e90b4", "#4cc6e4", "#a6f0ff", "#ffffff"].map(hex), emit: true, glow: 0.1, edge: true, dither: 0.25 },
  lamp: { ramp: ["#120a22", "#2a1650", "#4e2a8a", "#7a4ec6", "#a682ec", "#dcc8ff", "#ffffff"].map(hex), emit: true, glow: 0.12, edge: true, dither: 0.2 },
};
const MAT_KEYS = { coral: "coral", cream: "cream", brass: "brass", glass: "glass", lamp: "lamp", red: "red", chrome: "chrome", skid: "chrome", dark: "dark" };

export const DEFAULTS = {
  // body
  bodyR: 11.2, eyeR: 3.2, lamps: 3, mast: 6, turn: 0,
  // tail stick
  stick: 10, stickY: -1.5, stickUp: 20, stickSide: 40, knobR: 2,
  // skids
  skids: true, legL: 4.5, skidLen: 18, skidUp: 2.6, skidW: 7.5, skidR: 1.5,
  // rotor
  bladeLen: 100, bladeTh: 100, bladeK: 100,
  // colors and drawing
  ...tintDefaults("blade", "all", "coral", "cream", "brass", "glass", "lamp", "red", "chrome", "dark"),
  grain: 100, outline: true,
};

// Rotor blades in each frame: [x0, x1, center y, brightness, thickness]
const BLADES = [
  [[-28, 3, -2, 0.55, 3], [-7, 25, 1.5, 0.55, 4]],
  [[-26, 23, 0, 0.2, 6]], // the whole disc blurred, faint
  [[-11, 25, -2, 0.7, 3], [-32, 8, 1.5, 0.85, 4], [-32, 28, 0, 0.5, 1]],
  [[-29, -8, 0, 0.32, 3], [14, 21, 0, 0.32, 5]],
];

function buildScene(P, v) {
  const s = new Scene(CAMR);
  // the body hangs under the rotor hub: the hub stays near the origin, so a bigger body or taller mast moves the body down
  const R = v.bodyR, cy = R + v.mast - 0.7;
  s.group(F(at(CAMR, 0, cy, 0), RY(P.yaw * 55 + v.turn)));
  // shell: coral upper half (a slightly flattened egg), cream belt, dark base plate
  s.add("ell", { a: [R, R * 0.98, R * 0.92] }, "coral", F(), {
    cut: [{ k: "half", a: { y: -1.2 }, keep: true, R: RX(180) }],
    det(q) { if (Math.abs(q[1] - 7.2) < 0.5 && q[2] > 0) return { dt: -2 }; if (Math.abs(q[1] - 6.4) < 0.4 && q[2] > 0) return { dt: 1 }; return null; },
  });
  s.add("cyl", { r: R * 0.97, h: 3.4, rr: 1.6 }, "cream", F([0, -3.6, 0]), { det(q) { if (q[1] > 2.6) return { dt: -2 }; return null; } });
  s.add("ell", { a: [R * 0.8, 3.6, R * 0.74] }, "dark", F([0, -7.6, 0]));
  // lamps on the belt
  for (let i = 0; i < v.lamps; i++) {
    const a = v.lamps > 1 ? -40 + (80 * i) / (v.lamps - 1) : 0;
    const r = (a * Math.PI) / 180;
    s.add("sph", { r: 1.25 }, "lamp", F([Math.sin(r) * R * 0.98, -3.8, Math.cos(r) * R * 0.98]), { det: (q) => ({ e: q[1] > 0.3 ? 1 : 0.6 }) });
  }
  // porthole eye on the front of the shell: brass ring, blue glass
  const ey = 4.2, ez = Math.sqrt(R * R - ey * ey) * 0.92;
  const er = v.eyeR / 3.2;
  s.add("tor", { R: 3.6 * er, r: 1.0 * Math.sqrt(er) }, "brass", F([0, ey, ez - 0.4], RX(90 - 18)));
  s.add("sph", { r: v.eyeR }, "glass", F([0, ey, ez - 1.6]), {
    det(q) { if (q[0] < -0.6 && q[1] > 0.8 && Math.hypot(q[0] + 1.3, q[1] - 1.4) < 0.9) return { e: 1 }; return { e: 0.45 + q[1] * 0.08 + (q[0] < 0 ? 0.1 : 0) }; },
  });
  // helicopter skids: two long runners front to back (the porthole faces +Z), both ends curling up;
  //   two struts per runner, slanting out and down from the base plate
  if (v.skids) {
    const yb = -R + 0.6, yf = yb - v.legL, hl = v.skidLen / 2, up = v.skidUp, tr = v.skidR;
    const top = (q, n) => (n[1] > 0.6 ? { dt: 1 } : null); // a bright line along the top of the tube
    for (const sd of [-1, 1]) {
      const x = sd * v.skidW;
      s.add("cap", { a: [x, yf, -hl], b: [x, yf, hl], r: tr }, "skid", F(), { det: top });
      for (const e of [-1, 1]) { // the upturned ends, bent in two segments
        const p0 = [x, yf, e * hl], p1 = [x, yf + up * 0.4, e * (hl + up * 0.6)], p2 = [x, yf + up, e * (hl + up * 0.85)];
        s.add("cap", { a: p0, b: p1, r: tr }, "skid", F(), { det: top });
        s.add("cap", { a: p1, b: p2, r: tr * 0.92 }, "skid", F(), { det: top });
      }
      for (const zz of [-hl * 0.42, hl * 0.42]) s.add("cap", { a: [sd * 3.4, yb + 1.4, zz * 0.75], b: [x, yf + 0.2, zz], r: 0.6 }, "chrome", F());
    }
  }
  // tail stick: rooted right behind the body (opposite the porthole), tilted up and back, a little to the left, red knob on top
  if (v.stick > 0) {
    const L = v.stick, el = (v.stickUp * Math.PI) / 180, az = (v.stickSide * Math.PI) / 180;
    const by = v.stickY, b = [0, by, -Math.sqrt(Math.max(0, R * R - by * by)) * 0.88];
    const d = [-Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)], tip = add(b, mul(d, L));
    s.add("sph", { r: 1.6 }, "chrome", F(b));
    s.add("cap", { a: b, b: tip, r: 1.0 }, "chrome", F());
    s.add("sph", { r: v.knobR }, "red", F(tip));
  }
  // mast and hub cap
  s.add("cyl", { r: 1.1, h: (v.mast + 0.8) / 2 }, "chrome", F([0, R + (v.mast - 0.8) / 2, 0]));
  s.add("sph", { r: 1.9 }, "chrome", F([0, R + v.mast, 0]));
  s.end();
  return s;
}

// The rotor blur: a few steps of solid blue-grey pixels. Fainter frames use darker steps (over a dark background
// they read as see-through); the middle of a blade is brightest, the ends and edges one step darker, and only the
// very tips fade out with dither.
const BL = ["#2c3444", "#46526a", "#66748e", "#8e9cb4", "#bccadc", "#e8f0fa"].map(hex);
function rotor(p, list, ox, oy, v, BL) {
  const sl = v.bladeLen / 100, st = v.bladeTh / 100, sk = v.bladeK / 100;
  for (const [x00, x10, yc, k0, th0] of list) {
    const x0 = x00 * sl, x1 = x10 * sl, k = Math.min(1, k0 * sk), th = th0 * st;
    const len = x1 - x0;
    for (let x = Math.floor(x0); x <= x1; x++) {
      const u = Math.abs(x - (x0 + x1) / 2) / (len / 2 + 0.01);
      const t = Math.max(1, Math.round(th * (1 - u * 0.45)));
      for (let j = 0; j < t; j++) {
        const y = Math.round(yc - t / 2 + j + 0.5), edge = t > 2 && (j === 0 || j === t - 1);
        let lv = k * 6.2 - u * u * 2.2 - (edge ? 1 : 0) - (j === t - 1 && t > 1 ? 0.6 : 0);
        lv = Math.max(0, Math.min(5, Math.round(lv)));
        if (u > 0.82) p.dot(ox + x, oy + y, BL[lv], 1.6 - u * 1.4);
        else p.px(ox + x, oy + y, BL[lv]);
      }
    }
  }
}

const CACHE = new Map();
function drawBuzz(p, P, dy, T) {
  const v = T.v, oy = Math.round(dy);
  const spr = cached(CACHE, T.sig() + JSON.stringify(P, ["yaw"]), () => render(buildScene(P, v), tuneMats(MATS, v, MAT_KEYS), { anchor: [0, 0], shadow: true, outline: v.outline }));
  blit(p, spr, 0, oy);
  rotor(p, BLADES[P.blade], 0, oy, v, cached(CACHE, "bl" + T.sig(), () => tint2(BL, v, "blade")));
}

// Hover bob: screen offset per step (up is negative), 54 steps = 1.8 s per cycle.
const BOB = [-18, -18, -18, -18, -18, -18, -18, -18, -17, -17, -16, -15, -14, -13, -12, -11, -10, -9, -8, -7, -6, -5, -4, -3, -2, -2, -1, 0, 0, 0, 0, 0, 0, 0, 0, -1, -1, -2, -3, -4, -5, -6, -7, -8, -9, -10, -11, -12, -13, -14, -15, -16, -16, -17];

export const BUZZ = {
  defaults: DEFAULTS,
  frames: [0, 1, 2, 3].map((k) => ({ d: 70, blade: k, yaw: 0.55 })),
  seconds: BOB.length / 30, // the bob sets the length; the rotor keeps cycling through it
  bobAt: (ms) => BOB[Math.floor(ms * 0.03 + 1e-6) % BOB.length],
  draw(p, f, T, ms) { drawBuzz(p, f, this.bobAt(ms), T); },
};
