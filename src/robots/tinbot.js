// Wind-up tin robots, Boxy and Bean: one 3D skeleton for both. A body (a box, or a dome on a short drum), a
// brass wind-up key on the back (the blades hold the axle in their plane and spin about it), a fuse on top, two
// arms hanging at the sides, two short legs side by side joined by a bar under the hips, flat feet, and one lens
// eye on the front. The parts are rendered to a pixel sprite by sdf.js (each pose once, then cached).
//
// Pose fields (screen pixels, origin = between the feet, y down):
//   cx, cy  body center; rot body tilt (degrees, clockwise); w, h body size on screen
//   crank   key angle (degrees, 0 = blades up and down); crankY axle height below the body center; crankLen key scale
//   spark   fuse spark: 0 none, 1 small, 2 big; fuseLen how much fuse shows
//   feet    "stand" | "crouch" | "dangle" | "none"; lDx, rDx move each foot forward / back (screen x);
//           footDy, lDy, rDy move feet down (+) or up (-); dangle how far the legs hang
//   armSwing both arms swung back (degrees); armL, armR each arm on its own (armL = the near one)
//   walk    walk phase 0..1: feet, arms and bob come from the walk settings (walkPose)
//   eye     "calm" | "angry" | "dizzy"; eyeStyle "visor" for Bean's slit visor

import { hex } from "./paint.js?v=b4d6b2eef7";
import { Scene, F, camera, at, toScreen, spin, render, blit, cached, cat, RX, RY, RZ, mm, add, mul, norm } from "./sdf.js?v=b4d6b2eef7";
import { tuneMats, tint2, tintDefaults } from "./tint.js?v=b4d6b2eef7";

// Camera from the front right, a little above: the left face is the side (darker), the right face the front.
export const CAM = camera(50, 10);
{ // light from the upper right of the screen, slightly toward the camera
  const l = norm(add(add(mul(CAM.r, 0.75), mul(CAM.u, 0.85)), mul(CAM.c, 0.35)));
  CAM.L = l; CAM.H = norm(add(l, CAM.c));
}

export const TIN_MATS = {
  ivory: { ramp: ["#221a24", "#4a3c46", "#6e5c5a", "#94807a", "#b8a692", "#d8caae", "#eee4cc", "#fffcf2"].map(hex), spec: 0.45, shin: 30, litEdge: 6, amb: 0.14, wrap: 0.06, grain: 0.7 },
  copper: { ramp: ["#1c0e10", "#3e1c18", "#622e20", "#8a4428", "#b05e32", "#d27e44", "#eca664", "#fcd49a", "#fff4dc"].map(hex), spec: 0.9, shin: 20, litEdge: 7, amb: 0.12, wrap: 0.05, grain: 0.4 },
  teal: { ramp: ["#0a1a1e", "#12363a", "#1c5856", "#287c76", "#3aa092", "#66c4ae", "#a8e8d2"].map(hex), spec: 0.4, shin: 24 },
  brass: { ramp: ["#22140a", "#4a2c12", "#76481a", "#a46a24", "#cf9434", "#ecbe5a", "#fbe294", "#fffbe0"].map(hex), spec: 0.9, shin: 22, litEdge: 6 },
  key: { ramp: ["#1e1008", "#42240e", "#6a3e16", "#94601e", "#bc842c", "#dcaa44", "#f2d27a", "#fff2c0"].map(hex), spec: 0.5, shin: 18, amb: 0.16, litEdge: 5 },
  steel: { ramp: ["#12121a", "#2a2c38", "#454a5a", "#686e82", "#9298ac", "#c0c6d4", "#eceff6"].map(hex), spec: 0.8, shin: 30, grain: 0.4 },
  rubber: { ramp: ["#0a0910", "#16141c", "#221f29", "#302c37", "#423d4a", "#5a5562"].map(hex), spec: 0.2, shin: 12, amb: 0.25, grain: 0.5 },
  sole: { ramp: ["#0c0c12", "#1c1d26", "#2c2e3a", "#3e4250", "#555a6a", "#727889", "#969daf"].map(hex), spec: 0.3, shin: 14, amb: 0.24, litEdge: 5, grain: 0.4 },
  dark: { ramp: ["#08070c", "#121018", "#1c1a24", "#282530", "#36323e"].map(hex), dither: 0.3, amb: 0.4 },
  lens: { ramp: ["#05121a", "#0a2e40", "#11587a", "#1c8eb2", "#46c4e2", "#a2eeff", "#ffffff"].map(hex), emit: true, glow: 0.12, edge: true, dither: 0.2 },
  lensRed: { ramp: ["#160406", "#3e0a0a", "#7a1610", "#bc2c16", "#f05a26", "#ffb070", "#fff2d8"].map(hex), emit: true, glow: 0.25, edge: true, dither: 0.2 },
};
const MAT_KEYS = { ivory: "shell", copper: "shell", teal: "band", brass: "brass", key: "brass", steel: "steel", rubber: "steel", sole: "sole", lens: "lens", lensRed: "lens", dark: "dark" };
const FIRE = ["#ffffff", "#fff3a6", "#ffe26b", "#ffc23d", "#ff8a2a", "#f2561d", "#c9281f", "#8a1f17", "#4a1712"].map(hex);

/** Every design value (sizes are body units, about one pixel). Layer parameters override a few of them. */
export function tinDefaults(shape) {
  const dome = shape === "dome";
  return {
    // walk
    stride: 2.5, lift: 1.5, armWalk: 20, bob: 1,
    // body
    turn: 0, bodyW: 100, bodyH: 100, round: dome ? 1.4 : 1.6, band: dome ? 1.6 : 1.7, vents: true,
    // eye, key and fuse
    eyeSize: 100, eyeY: 0, eyeMode: "auto", keySize: 100, shaft: 8, fuse: 0, sparkK: 100,
    // arms
    armLen: 100, armR: 2, jointR: 100, handR: 100, armX: 0, armY: 0, armRest: 0,
    // legs and feet
    zl: 8.5, xl: 1, footL: 18, footW: 6, toe: -0.5, legR: 2.4, kneeR: 2.8, bar: true,
    // colors (whole robot, then per part) and drawing
    ...tintDefaults("all", "shell", "band", "brass", "steel", "sole", "lens", ...(dome ? ["dark"] : []), "spark"),
    grain: 100, outline: true,
  };
}

const D2R = Math.PI / 180;

// Screen width / height → box half sizes (side : front = 1 : RHO)
const RHO = 1.12;
function boxDims(w, h, cam = CAM, extra = 1.2) {
  const yaw = Math.atan2(cam.c[0], cam.c[2]), pitch = Math.asin(cam.c[1]);
  const bx = w / (2 * (Math.cos(yaw) + RHO * Math.sin(yaw))), bz = RHO * bx;
  const top = (2 * bx * Math.sin(yaw) + 2 * bz * Math.cos(yaw)) * Math.sin(pitch);
  const by = Math.max(1, (h - top) / (2 * Math.cos(pitch)) + extra);
  return { bx, by, bz };
}

// The wind-up key: two oval blades with a hole each, thick in the middle and thin at the rim.
function keySdf(q, k) {
  // q: key space, x along the axle (outward), y along the blades, z = the blades' normal
  const u = q[0], v = q[1], w = q[2];
  const lobe = (vc) => (Math.hypot(u / k.ru, (v - vc) / k.rv) - 1) * Math.min(k.ru, k.rv);
  const d2 = Math.min(lobe(k.s), lobe(-k.s));
  const dz = Math.abs(w) - (k.th * 0.45 + Math.min(Math.max(-d2, 0), 2.4) * 0.42);
  return Math.min(Math.max(d2 + 0.9, dz + 0.9), 0) + Math.hypot(Math.max(d2 + 0.9, 0), Math.max(dz + 0.9, 0)) - 0.9;
}

const domeR = (P) => P.w / 2 - 0.6;
const domeTop = (P) => (P.h - domeR(P) * Math.sin(10 * D2R)) / Math.cos(10 * D2R) / 2;
const domeYc = (P) => domeTop(P) - domeR(P) * 1.25; // height of the dome's center

/**
 * Walk cycle (both feet at the same pace, half a cycle apart): the planted foot slides back at an even speed,
 * the other lifts and swings forward; the body is lowest with both feet down; arms swing against the legs.
 */
function walkPose(P, v) {
  const tri = (ph) => 1 - 4 * Math.min(ph % 1, 1 - (ph % 1)); // ph 0 → front, 0.5 → back
  const up = (ph) => ((ph % 1) > 0.5 ? Math.sin(Math.PI * 2 * ((ph % 1) - 0.5)) : 0); // lifted on the way forward
  const a = P.walk, b = P.walk + 0.5, bob = -v.bob * Math.abs(Math.sin(Math.PI * 2 * a));
  return {
    ...P, cy: P.cy + bob,
    lDx: v.stride * tri(a), rDx: v.stride * tri(b),
    lDy: -bob - v.lift * up(a), rDy: -bob - v.lift * up(b),
    armL: v.armWalk * tri(a), armR: v.armWalk * tri(b),
  };
}

/** Build the 3D scene of one pose (sparks are drawn afterwards). */
function buildScene(P, shape, v) {
  const s = new Scene(CAM);
  const { bx, by, bz } = boxDims(P.w, P.h);
  const root = cat(F(at(CAM, P.cx, P.cy, 0), spin(CAM, P.rot ?? 0)), F([0, 0, 0], RY(v.turn ?? 0))); // turn: the whole robot about its own vertical axis
  s.group(root);
  const dome = shape === "dome";
  const shell = dome ? "copper" : "ivory";

  // ---- body
  if (!dome) {
    // box: three vent slots low on the front (+X)
    s.add("box", { b: [bx, by, bz], r: v.round }, shell, F(), {
      det(q, n) {
        if (v.vents && n[0] > 0.8 && q[1] < -by * 0.3 && q[1] > -by * 0.84 && Math.abs(q[2]) < bz - 2.4) {
          const k = (q[1] + by * 0.84) / 2.8, f = k - Math.floor(k);
          if (f < 0.36) return { dt: -3 };
          if (f < 0.6) return { dt: 1 };
        }
        return null;
      },
    });
    s.add("cyl", { r: 1.5, h: 0.5, rr: 0.4 }, "steel", F([-bx * 0.42, by * 0.45, bz + 0.2], RX(90))); // one big bolt on the side
    s.add("box", { b: [bx + 0.45, v.band, bz + 0.45], r: Math.min(0.7, v.band * 0.45) }, "teal", F([0, by * 0.06, 0]), { // belt
      det(q, n) { if (Math.abs(n[1]) < 0.5 && q[1] > 1.0) return { dt: 1 }; return null; },
    });
  } else {
    // dome: a short drum below, a half-ellipsoid cap of the same width above, a teal belt between, two riveted seams on the cap
    const R0 = domeR(P), Rv = R0 * 1.25, Ht = domeTop(P) * 2, yc = Ht / 2 - Rv, yb = -Ht / 2;
    const seam = (q, n) => {
      const a = Math.atan2(q[2], q[0]);
      if (q[1] > yc + 0.5) { // cap: two seams along the meridians and a row of rivets
        for (const a0 of [0.35, 1.75]) { const d = Math.abs(a - a0) * Math.hypot(q[0], q[2]); if (d < 0.55) return { dt: -2 }; if (d < 1.1) return { dt: 1 }; }
        if (Math.abs(q[1] - yc - 1.6) < 0.6 && Math.sin(a * 9) > 0.55) return { dt: 2 };
      } else if (v.vents && q[1] < yc - 3.6 && q[1] > yb + 2.4 && Math.cos(a - 0.9) > 0.45) { // drum: three vent slots on the front
        const k = (q[1] - yb - 2.4) / 2.8, f = k - Math.floor(k);
        if (f < 0.34) return { dt: -3 }; if (f < 0.58) return { dt: 1 };
      }
      return null;
    };
    s.add("cyl", { r: R0, h: (yc - yb) / 2, rr: v.round }, shell, F([0, (yc + yb) / 2, 0]), { det: seam });
    s.add("ell", { a: [R0, Rv, R0] }, shell, F([0, yc, 0]), { cut: [{ k: "half", a: { y: 0 }, keep: true, R: RX(180) }], det: (q, n) => seam([q[0], q[1] + yc, q[2]], n) });
    s.add("cyl", { r: R0 + 0.5, h: v.band, rr: Math.min(0.6, v.band * 0.4) }, "teal", F([0, yc - 0.6, 0]));
  }

  // ---- arms, one on each side below the belt: brass shoulder → upper arm → brass elbow → forearm → round hand
  const swOf = (side) => ((P.armSwing ?? 0) + v.armRest + ((side > 0 ? P.armL : P.armR) ?? 0)) * D2R;
  const armAt = dome
    ? (side) => { const R = domeR(P) + 1.2, a = 66 * D2R; return { S: [R * Math.cos(a) + v.armX, domeYc(P) - 7.5 + v.armY, side * R * Math.sin(a)], L: 9.5 }; }
    : (side) => ({ S: [4.5 + v.armX, -2.6 + v.armY, side * (bz + 1.3)], L: 11 });
  const jr = v.jointR / 100, hr = v.handR / 100;
  for (const side of [1, -1]) {
    const sw = swOf(side), adir = [-Math.sin(sw), -Math.cos(sw), 0];
    const { S, L: L0 } = armAt(side), L = L0 * v.armLen / 100, E = add(S, mul(adir, L * 0.45)), Hd = add(S, mul(adir, L * 0.86));
    s.add("sph", { r: 2.6 * jr }, "brass", F(S));
    s.add("cap", { a: S, b: E, r: v.armR }, "steel");
    s.add("sph", { r: 2.2 * jr }, "brass", F(E));
    s.add("cap", { a: E, b: Hd, r: v.armR * 0.95 }, "steel");
    s.add("ell", { a: [2.5 * hr, 2.8 * hr, 2.1 * hr] }, "steel", F(Hd), { det: (q, n) => (n[1] < -0.5 ? { dt: -1 } : null) });
  }

  // ---- eye on the upper front (+X): a round lens in a brass rim, or Bean's visor
  const eyeY = (dome ? domeTop(P) - domeR(P) * 1.25 + 3.4 : by * 0.5) + v.eyeY, eyeZ = -bz * 0.18, es = v.eyeSize / 100;
  const lensM = P.eye === "angry" ? "lensRed" : "lens";
  if (P.eyeStyle === "visor") {
    // a strip of dark glass bent along the front of the dome, a glowing bar in the middle
    const R0 = domeR(P) * Math.sqrt(1 - (3.4 / (domeR(P) * 1.25)) ** 2);
    s.add("tor", { R: R0 - 0.6, r: 2.0 * es }, "dark", F([0, eyeY, 0]), { cut: [{ k: "fn", a: { f: (q) => Math.max(-q[0] + R0 * 0.25, Math.abs(Math.atan2(q[2], q[0]) + 0.25) * R0 - R0 * 0.62), bnd: 99 }, keep: true }] });
    s.add("tor", { R: R0 + 0.55 * es, r: 1.05 * es }, lensM, F([0, eyeY + 0.2, 0]), { cut: [{ k: "fn", a: { f: (q) => Math.max(-q[0] + R0 * 0.3, Math.abs(Math.atan2(q[2], q[0]) + 0.25) * R0 - R0 * 0.5), bnd: 99 }, keep: true }],
      det(q) { if (P.eye === "dizzy") return { e: (Math.floor(q[2] * 0.9) & 1) ? 0.8 : 0.1 }; return { e: q[1] > 0.35 ? 0.95 : q[1] > -0.35 ? 0.6 : 0.3 }; },
    });
  } else {
    s.add("cyl", { r: 3.4 * es, h: 0.9, rr: 0.5 }, "brass", F([bx + 0.3, eyeY, eyeZ], RZ(90)));
    s.add("cyl", { r: 2.4 * es, h: 0.9, rr: 0.6 }, lensM, F([bx + 0.75, eyeY, eyeZ], RZ(90)), {
      det(q) {
        const r = Math.hypot(q[0], q[2]) / es, a = Math.atan2(q[2], -q[0]);
        if (P.eye === "dizzy") return { e: Math.sin(a * 1 + r * 3.2) > 0 ? 0.85 : 0.1 };
        if (r < 0.9 && q[0] < 0.3 * es && q[2] > -0.4 * es) return { e: 1 };
        return { e: 0.75 - r * 0.22 + (q[0] < 0 ? 0.1 : -0.15) };
      },
    });
  }

  // ---- wind-up key in the middle of the back (-X); the axle points back, the blades spin about it:
  //      0° blades up and down, 90° blades sideways. When the robot turns, the key stays on its tail.
  const kk = (P.crankLen ?? 1) * v.keySize / 100;
  const key = { ru: 5.7 * kk, rv: 6.3 * kk, s: 5.3 * kk, hx: 0.9 * kk, hr: 1.4 * kk, th: 1.25 };
  const back = dome ? domeR(P) : bx, ky = -(P.crankY ?? 2) / Math.cos(10 * D2R);
  const shaftL = v.shaft, kxc = -(back + shaftL + key.ru);
  const Rkey = [-1, 0, 0, 0, 1, 0, 0, 0, -1]; // columns: key x (axle, pointing back), y (blades, vertical), z (blade normal)
  const keyR = mm(Rkey, RX(-(P.crank ?? 0)));
  s.add("fn", { f: (q) => keySdf(q, key), bnd: key.s + key.rv + 1 }, "key", F([kxc, ky, 0], keyR), {
    det(q, n) { const r = Math.min(Math.hypot(q[0] - key.hx, q[1] - key.s), Math.hypot(q[0] - key.hx, q[1] + key.s)); if (Math.abs(n[2]) > 0.5) { if (r < key.hr) return { dt: -4 }; if (r < key.hr + 0.8) return { dt: q[1] * Math.sign(q[1]) > key.s ? 1 : -1 }; } return null; },
  });
  s.add("cyl", { r: 1.3, h: shaftL / 2 + 0.5, rr: 0.4 }, "brass", F([-(back + shaftL / 2) + 0.5, ky, 0], RZ(90))); // axle
  s.add("cyl", { r: 2.3, h: 0.6, rr: 0.3 }, "brass", F([-(back + 0.3), ky, 0], RZ(90))); // washer

  // ---- fuse socket
  const fx = dome ? 0 : -bx * 0.2;
  const topY = dome ? domeTop(P) : by;
  s.add("cyl", { r: 1.7, h: 1.1, rr: 0.5 }, "steel", F([fx, topY + 0.7, 0]));

  // ---- legs: two short legs side by side (the right leg is on +Z, near the camera), a bar between the hips;
  //      hip → knee (bent forward a little) → ankle, on a long flat foot pointing forward (+X).
  const mode = P.feet ?? "stand";
  if (mode !== "none") {
    const G = { zl: v.zl, xl: v.xl, L: v.footL, W: v.footW, toe: v.toe };
    const fh = mode === "crouch" ? 4 : 7, drop = mode === "dangle" ? (P.dangle ?? 4) : 0;
    const yTop = dome ? -domeTop(P) : -by; // bottom of the body
    const sh = 2.2, yh = yTop - 0.4;
    const bend = mode === "crouch" ? 1.8 : mode === "dangle" ? 0.3 : 0.9;
    if (v.bar) s.add("cap", { a: [G.xl + 1, yh - 1.6, G.zl], b: [G.xl + 1, yh - 1.6, -G.zl], r: 1.9 }, "steel", F(), { det: (q, n) => (n[1] > 0.5 ? { dt: 1 } : null) });
    for (const [side, dxs, dys] of [[1, P.lDx ?? 0, P.lDy ?? 0], [-1, P.rDx ?? 0, P.rDy ?? 0]]) {
      const z = side * G.zl, dX = dxs / 0.643;
      const yb = yTop - fh * 0.98 - ((P.footDy ?? 0) + dys + drop) / 0.985, ya = yb + sh + 1.3; // sole, ankle
      const welt = (q, n) => (Math.abs(n[1]) < 0.6 && Math.abs(q[1] + 0.1) < 0.4 ? { dt: -1 } : n[1] > 0.6 ? { dt: 1 } : null);
      s.add("box", { b: [G.L / 2, sh / 2, G.W / 2], r: 1.0 }, "sole", F([G.xl + dX + G.toe, yb + sh / 2, z]), { det: welt });
      s.add("ell", { a: [4.2, 2.7, G.W / 2 + 0.2] }, "sole", F([G.xl + dX + 0.4, yb + sh, z]), { det: (q, n) => (n[1] > 0.55 ? { dt: 1 } : null) }); // instep
      const H = [G.xl, yh, z], A = [G.xl + dX, ya, z], K = [G.xl + dX / 2 + bend, (yh + ya) / 2, z];
      s.add("cap", { a: H, b: K, r: v.legR }, "steel");
      s.add("cap", { a: K, b: A, r: v.legR - 0.2 }, "steel");
      s.add("sph", { r: v.kneeR }, "steel", F(K), { det: (q, n) => (n[1] > 0.4 ? { dt: 1 } : null) }); // knee
      s.add("sph", { r: Math.max(v.legR - 0.1, v.kneeR - 0.5) }, "steel", F(A)); // ankle
    }
  }
  s.end();
  return { s, fuseTop: pt3(root, [fx, topY + 1.6, 0]) };
}
const pt3 = (T, l) => add(T.t, [T.R[0] * l[0] + T.R[1] * l[1] + T.R[2] * l[2], T.R[3] * l[0] + T.R[4] * l[1] + T.R[5] * l[2], T.R[6] * l[0] + T.R[7] * l[1] + T.R[8] * l[2]]);

/** A four-armed spark: arm length, core / arm / tip colors, plus a little light. */
function star(p, x, y, arm, cCore, cArm, cTip, k = 1) {
  x = Math.round(x); y = Math.round(y);
  for (let i = -arm; i <= arm; i++) {
    const u = Math.abs(i) / Math.max(1, arm), col = u < 0.35 ? cCore : u < 0.75 ? cArm : cTip;
    p.px(x + i, y, col); p.px(x, y + i, col);
  }
  if (arm >= 3) for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) { p.px(x + dx, y + dy, cArm); if (arm >= 4) p.px(x + dx * 2, y + dy * 2, cTip); }
  p.px(x, y, cCore);
  p.glow(x + 0.5, y + 0.5, arm * 2.2 + 2, cArm, 0.35 * k);
  p.glow(x + 0.5, y + 0.5, arm + 1, cCore, 0.4 * k);
}

const CACHE = new Map();
const POSE_KEYS = ["cx", "cy", "w", "h", "rot", "crank", "crankY", "crankLen", "feet", "rDx", "lDx", "rDy", "lDy", "footDy", "dangle", "armSwing", "armL", "armR", "eye", "eyeStyle"];

/** Draw one pose: the sprite, then the twisted fuse and its spark. */
export function drawTinbot(p, P0, shape, T) {
  const v = T.v;
  let P = { w: 25, h: 29, ...P0 };
  if (P.walk !== undefined) P = walkPose(P, v);
  P.w *= v.bodyW / 100; P.h *= v.bodyH / 100;
  if (v.eyeMode !== "auto") P.eye = v.eyeMode;
  const mats = cached(CACHE, "mats" + T.sig(), () => tuneMats(TIN_MATS, v, MAT_KEYS));
  const built = cached(CACHE, shape + T.sig() + JSON.stringify(P, POSE_KEYS), () => {
    const B = buildScene(P, shape, v);
    return { spr: render(B.s, mats, { anchor: [Math.round(P.cx), Math.round(P.cy)], shadow: true, outline: v.outline }), fuseTop: B.fuseTop };
  });
  const [tx, ty] = toScreen(CAM, built.fuseTop);
  const rot = (P.rot ?? 0) * D2R, ux = Math.sin(rot), uy = -Math.cos(rot);
  const len0 = P.fuseLen ?? 6, len = len0 > 0 ? Math.max(0, len0 + v.fuse) : 0;
  blit(p, built.spr, 0, 0);
  const BR = mats.brass.ramp, FI = cached(CACHE, "fire" + T.sig(), () => tint2(FIRE, v, "spark"));
  for (let k = 0; k < len; k++) { // the fuse: a thin twisted cord
    const x = tx + ux * k + (k & 1 ? 0.5 : -0.5) * -uy, y = ty + uy * k + (k & 1 ? 0.5 : -0.5) * ux;
    p.px(Math.floor(x), Math.floor(y), k & 1 ? BR[5] : BR[2]);
  }
  const tip = [tx + ux * (len + 0.5), ty + uy * (len + 0.5)], sk = v.sparkK / 100;
  if (P.spark && sk > 0) {
    const big = P.spark === 2;
    star(p, tip[0], tip[1] - (big ? 1 : 0), Math.max(1, Math.round((big ? 4 : 2) * sk)), FI[0], big ? FI[2] : FI[3], FI[5], 0.1);
  }
}

// ---------------------------------------------------------------- the two robots

const walk = (stand) => [0, 1, 2, 3, 4, 5].map((i) => ({ d: 100, ...stand, crank: 30 * i, spark: i % 2 ? 2 : 1, walk: i / 6 }));

/** Boxy: ivory box body, teal belt, round lens eye. Walk: 6 frames × 100 ms, the key turns 30° a frame. */
export const BOXY = {
  defaults: tinDefaults("box"),
  frames: walk({ cx: 2.5, cy: -17.5, w: 25, h: 29, crankY: 2, fuseLen: 7, crank: 0, spark: 1, feet: "stand", footDy: 0, eye: "calm" }),
  draw(p, f, T) { drawTinbot(p, f, "box", T); },
};
/** Bean: copper dome on a short drum, slit visor. Same walk. */
export const BEAN = {
  defaults: tinDefaults("dome"),
  frames: walk({ cx: 1.5, cy: -21, w: 24, h: 32, crankY: 5, fuseLen: 6, crank: 0, spark: 1, feet: "stand", footDy: 2, eye: "calm", eyeStyle: "visor" }),
  draw(p, f, T) { drawTinbot(p, f, "dome", T); },
};
