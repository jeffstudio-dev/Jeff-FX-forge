// Puts a hand-made pixel figure together and moves it. A figure is a set of letter grids (see lili_art.js); a pose says which
// arms, legs and skirt to use and how far the parts shift. Only whole pixels move, nothing is rotated or scaled, so it never blurs.
// This file knows nothing about a single character and imports nothing: everything about one comes in through the config.
//
// The parts always lie in the same order, in every action and every frame, so hands, legs and weapon never swap places:
//   -4 skirt lining · -3 far arm · -2 weapon · -1 far fist (fingers over the weapon) · 0.5 hanging front panel of the skirt
//   (walk and run) · 1 far leg · 2 near leg · 4 skirt · 5..10 hair, body, face, hat · 11 near arm
//   A weapon in the near hand goes to the front instead: 11 near arm · 11.2 weapon · 11.6 near fist.
// Figures are drawn facing right; facing left is the mirror image.

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const R = Math.round;
const Z = { far: { arm: -3, weapon: -2, fist: -1 }, near: { arm: 11, weapon: 11.2, fist: 11.6 } };
// letters of the standing parts that play a role here; a figure may rename them or leave some out (fist: the hand on the weapon)
const TAGS = { nearArm: "L", farArm: "R", fist: "h", face: "f", nearLeg: "P", farLeg: "Q", patch: "X", skirt: ["I", "K", "T", "U"], lining: "I" };

/**
 * config:
 *   art       standing figure { mats, key, parts }            moves   arms, legs, skirts and key poses in motion (may be {})
 *   actions   { name: { fps, loop, poses } }                  tags    letters of the parts, see TAGS
 *   sink      letters of the parts that go down with a breath (the arms always do)
 *   sway      { letter: { from, to, by: [a, b], add } }: rows from `from` down trail behind by pose[a] pixels, from `to` down
 *             by pose[b] (add: a + b); the names are free, usually hair / tip and hem / hem2
 *   farTone   { material: [tone, ...] }: the far leg's tones, one step darker
 *   body      { waist, torso: where a lean bends, cut: row where the legs are cut off, hem, hemWalk: lower edge of the skirt,
 *               line: letter of a leg's outline, hip, hipRun: { near, far } where the legs hang }
 *   weapon    optional { hand: "far" | "near", planted: it stands on the ground, shaft: letter, head: [letters], nut: anchor of the
 *               head, up: hand to head, length: of the shaft, color: (t 0..1 from the head, row) => letters across the shaft }
 *   glow      optional { part: letter, mat: material }: lights up in three steps
 * A pose:
 *   standing      { near, far: names of arms, body: pixels it sinks, lean: pixels it leans forward, swing: near hand forward, + sway names }
 *   walk and run  plus { legs: { near: [phase, foot forward, foot up, whole leg forward], far: [...] }, walk: skirt | run: upper body }
 *   key pose      { key: a whole-body drawing }
 *   any of them   { eye: 1 half closed | 2 closed, x, y: shift of the figure, glow: 0..3,
 *                   weapon: { a: degrees forward from upright, up, down: hand to head, hand to foot, x, y: where it lies once dropped } }
 * Tweaks (all optional, from parameters):
 *   { blink: false, sway, bounce: factors, tilt: degrees, reach: factor for hand to weapon head, glow: a fixed level }
 */
export function actor({ art, moves: M = {}, actions, tags, sink = "", sway = {}, farTone = {}, body: B = {}, weapon: W, glow: lit }) {
  const KEY = art.key, T = { ...TAGS, ...tags }, side = W?.hand ?? "far", parted = W ? [W.shaft, ...W.head] : [];
  const BASE = Object.fromEntries(Object.entries(art.mats).map(([name, colors]) => [name, colors.map(color)]));
  // the glowing part gets brighter in three steps: each moves its colors a third of the way to the next tone
  const hot = [undefined];
  if (lit) for (const n of [1, 2, 3]) {
    const c = BASE[lit.mat];
    BASE[lit.mat + n] = c.map((v, i) => blend(v, c[Math.min(i + 1, c.length - 1)], n / 3));
    hot[n] = Object.fromEntries(Object.entries(KEY).map(([k, [m, t]]) => [k, [m === lit.mat ? m + n : m, t]]));
  }
  // the far leg is one tone darker
  const dim = Object.fromEntries(Object.entries(KEY).map(([k, [m, t]]) => [k, [m, farTone[m]?.[t] ?? t]]));

  const head = (W?.head ?? []).map((t) => ({ t, rows: art.parts[t].rows, at: [art.parts[t].at[0] - W.nut[0], art.parts[t].at[1] - W.nut[1]] }));
  const headLow = Math.max(0, ...head.map((n) => n.at[1] + n.rows.length - 1)); // lowest row of the weapon's head below its anchor

  /** The weapon at an angle: a clean pixel line for the shaft, the head unchanged. grip: where the hand holds it. */
  function rod(grip, { a, up = W.up, down = W.length - up }) {
    const s = Math.sin((a * Math.PI) / 180), c = Math.cos((a * Math.PI) / 180);
    const N = [grip[0] + s * up, grip[1] - c * up], E = [grip[0] - s * down, grip[1] + c * down];
    const steep = Math.abs(c) >= Math.abs(s), along = steep ? 1 : 0, across = 1 - along, px = [];
    const i0 = R(Math.min(N[along], E[along])), i1 = R(Math.max(N[along], E[along]));
    for (let i = i0; i <= i1; i++) {
      const t = (i - N[along]) / (E[along] - N[along] || 1), o = N[across] + (E[across] - N[across]) * t, tones = W.color(t, i);
      tones.forEach((k, j) => { const q = R(o - (tones.length - 1) / 2) + j; px.push(steep ? [q, i, k] : [i, q, k]); });
    }
    const x0 = Math.min(...px.map((p) => p[0])), x1 = Math.max(...px.map((p) => p[0])), y0 = Math.min(...px.map((p) => p[1])), y1 = Math.max(...px.map((p) => p[1]));
    const g = Array.from({ length: y1 - y0 + 1 }, () => Array(x1 - x0 + 1).fill("."));
    for (const [x, y, k] of px) g[y - y0][x - x0] = k;
    return [{ tag: W.shaft, rows: g.map((r) => r.join("")), at: [x0, y0] }, ...head.map((n) => ({ tag: n.t, rows: n.rows, at: [R(N[0]) + n.at[0], R(N[1]) + n.at[1]] }))];
  }
  /** The weapon as drawn in the standing figure, moved to where the hand is. */
  const asDrawn = (grip) => parted.map((t) => {
    const p = art.parts[t], g = M[side].rest.grip;
    return { tag: t, rows: p.rows, at: [p.at[0] + grip[0] - g[0], p.at[1] + grip[1] - g[1]] };
  });

  /** A leg without what would stick out in front of the skirt (above its hem, past its front edge); the cut gets an outline. */
  function under(leg, skirt, hem, dx, dy, down, reach) {
    if (!skirt) return leg;
    const edge = (y) => skirt.at[0] + skirt.rows[clamp(y - skirt.at[1], 0, skirt.rows.length - 1)].length - 1;
    const cut = (x, y) => y - down < skirt.at[1] || (y - down < hem && x > edge(y - down));
    const g = leg.rows.map((r, j) => [...r].map((k, i) => (k !== "." && cut(leg.at[0] + i + dx + reach(leg.at[1] + j), leg.at[1] + j + dy) ? "." : k)));
    const opened = (i, j) => j > 0 && g[j - 1][i] === "." && (leg.rows[j - 1][i] ?? ".") !== ".", bare = KEY[B.line]?.[0];
    return { at: leg.at, rows: g.map((r, j) => r.map((k, i) => (k !== "." && opened(i, j) && KEY[k]?.[0] === bare ? B.line : k)).join("")) };
  }

  /** The same part with its eyes half closed (1) or closed (2). off: how far the eyes are from the standing face; null = can't blink. */
  const lids = new Map();
  function blink(p, n, off = [0, 0]) {
    if (!n || !off || !M.eyes) return p;
    const made = lids.get(p) ?? lids.set(p, {}).get(p);
    if (made[n]) return made[n];
    const g = p.rows.map((r) => [...r]);
    for (const [x, y, k] of M.eyes[n]) {
      const r = g[y + off[1] - p.at[1]], i = x + off[0] - p.at[0];
      if (r?.[i] && r[i] !== ".") r[i] = k;
    }
    return (made[n] = { ...p, rows: g.map((r) => r.join("")) });
  }

  /** How a standing part moves in this pose: { dy, dx: (row) → pixels } */
  function drift(t, P) {
    const s = sway[t], dy = sink.includes(t) || t === T.patch ? P.body ?? 0 : 0;
    if (!s) return { dy };
    const one = P[s.by[0]] ?? 0, two = (P[s.by[1]] ?? 0) + (s.add ? one : 0);
    return { dy, dx: (y) => (y >= s.to ? -two : y >= s.from ? -one : 0) };
  }

  /** The parts of one pose: [{ tag, rows, at, z, key, shift: (row) → pixels sideways }, ...] */
  function parts(pose, tw = {}) {
    const P = tweaked(pose, tw, Object.values(sway).flatMap((s) => s.by));
    const out = [], X = P.x ?? 0, Y = P.y ?? 0, down = P.body ?? 0;
    const lean = (y) => (P.lean ? R(P.lean * clamp((B.waist - y) / B.torso, 0, 1.2)) : 0);
    const add = (tag, p, z, { dx = 0, dy = 0, shift, key } = {}) => {
      if (p) out.push({ tag, rows: p.rows, at: [p.at[0] + X + dx, p.at[1] + Y + dy], z, key, shift: shift && ((j) => shift(p.at[1] + j)) });
    };
    // another angle or grip: the hand stays on the weapon, its head and foot stay above the ground
    const regrip = (y, a0, up, rest) => {
      let a = a0 + (tw.tilt ?? 0);
      const cos = () => Math.cos((a * Math.PI) / 180), low = () => R(y - cos() * up) + headLow > -1;
      up = Math.min(up, W.length * 0.88);
      rest ??= W.length - up;
      while (low() && a !== a0) a -= Math.sign(a - a0) * Math.min(1, Math.abs(a - a0));
      while (low() && up > 1) up -= 1;
      return { a, up, down: cos() > 0 ? Math.min(rest, (-2 - y) / cos()) : rest };
    };
    const running = P.run !== undefined, held = !!W && ((tw.tilt ?? 0) !== 0 || (tw.reach ?? 1) !== 1);
    const glow = (t) => (lit && t === lit.part ? hot[P.glow ?? 0] : undefined);

    // Standing still: the original drawing, part by part. A planted weapon and the hand on it hold still while the figure breathes.
    if (!P.key && !running && !P.legs && !P.far && !P.near && !P.lean && !P.weapon && !held) {
      const still = W?.planted ? [] : [...parted, T.fist];
      for (const [t, p] of Object.entries(art.parts)) {
        const m = t === T.nearArm || t === T.farArm || still.includes(t) ? { dy: down } : drift(t, P);
        add(t, t === T.face ? blink(p, P.eye) : p, p.z, { dy: m.dy, shift: m.dx, key: glow(t) });
      }
      return out;
    }

    let grip, hand = { dy: down };
    const skirt = (s) => { add("lining", s.lining, -4, { dy: down }); add("flap", s.flap, 0.5, { dy: down }); add("skirt", s.outer, 4, { dy: down }); };
    const arms = ({ arm, fist }, at) => { add(side === "far" ? T.farArm : T.nearArm, arm, Z[side].arm, at); add(T.fist, fist, Z[side].fist, at); };
    if (P.key) {
      const k = M.keys[P.key];
      add("body", blink(k.body, P.eye, k.eye ?? null), 5);
      arms(k, (hand = {}));
      grip = k.grip;
    } else if (running) {
      const r = M.run[P.run];
      skirt(r);
      add("body", blink(r.body, P.eye, r.eye ?? null), 6, { dy: down });
      arms(r, hand);
      grip = r.grip;
    } else {
      for (const [t, p] of Object.entries(M.base)) {
        const leg = t === T.nearLeg || t === T.farLeg, cloth = T.skirt.includes(t);
        if (P.legs && (leg || t === T.lining)) continue; // walking has its own legs and skirt
        const m = drift(t, P);
        const q = P.legs && cloth ? { at: p.at, rows: p.rows.slice(0, Math.max(0, B.cut - p.at[1])) } : t === T.face ? blink(p, P.eye) : p;
        if (q.rows.length) add(t, q, p.z, { dy: P.legs ? down : m.dy, shift: (y) => (m.dx?.(y) ?? 0) + (leg || cloth ? 0 : lean(y)) });
      }
      if (P.legs && M.walk) skirt(M.walk[P.walk]);
      for (const which of ["near", "far"]) {
        const a = M[which][P[which] ?? "rest"];
        if (a.grip) { // the hand with the weapon moves as one piece
          grip = a.grip;
          hand = { dy: down, dx: lean(grip[1]), shift: P.lean && ((y) => lean(y) - lean(a.grip[1])) };
          // the weapon stands on the ground: fist and weapon hold still
          const still = W.planted && !P.legs && !P[which] && !P.weapon;
          add(which === "far" ? T.farArm : T.nearArm, a.arm, Z[which].arm, hand);
          if (still) hand = {};
          add(T.fist, a.fist, Z[which].fist, hand);
        } else {
          const top = a.at[1], low = top + a.rows.length - 1, swing = (which === "near" ? P.swing : P.swingFar) ?? 0;
          add(which === "far" ? T.farArm : T.nearArm, a, Z[which].arm, { dy: down, shift: (y) => lean(y) + R(swing * clamp((y - top) / (low - top), 0, 1)) });
        }
      }
    }
    if (P.legs) {
      const cloth = (running ? M.run[P.run] : M.walk?.[P.walk])?.outer, hips = running ? B.hipRun : B.hip, hem = running ? B.hem : B.hemWalk;
      for (const [which, [phase, reach = 0, up = 0, slide = 0]] of Object.entries(P.legs)) {
        const dx = hips[which] + slide, shift = (y) => R(reach * clamp((y - B.cut) / (-1 - B.cut), 0, 1)), near = which === "near";
        add(near ? T.nearLeg : T.farLeg, under(M.legs[phase], cloth, hem, dx, -up, down, shift), near ? 2 : 1, { dx, dy: -up, shift, key: near ? undefined : dim });
      }
    }
    if (!W || (!grip && P.weapon?.x === undefined)) return out;

    const s = P.weapon ?? {}, dropped = s.x !== undefined;
    const at = dropped ? [s.x - X, s.y - Y] : [grip[0] + (hand.dx ?? 0), grip[1] + (hand.dy ?? 0)];
    let a = s.a ?? 0, up = s.up, rest = s.down;
    if (held && !dropped) ({ a, up, down: rest } = regrip(at[1] + Y, a, (up ?? W.up) * (tw.reach ?? 1), rest));
    for (const q of dropped || a || up ? rod(at, { a, up, down: rest }) : asDrawn(at)) {
      add(q.tag, q, Z[side].weapon + parted.indexOf(q.tag) / 10, { key: glow(q.tag) });
    }
    return out;
  }

  /** The colors of every material. tint: (colors, material) → colors, to recolor them. */
  const materials = (tint = (c) => c) => Object.fromEntries(Object.entries(BASE).map(([m, c]) => [m, tint(c, lit && m.startsWith(lit.mat) ? lit.mat : m)]));

  /** Draw frame i of an action: px(x, y, color) is called for every pixel, x and y from the figure's origin (between the feet). */
  function draw(px, action, i, tweaks, mats = BASE) {
    const list = parts(actions[action].poses[i], tweaks).map((p, n) => [p, n]).sort((a, b) => a[0].z - b[0].z || a[1] - b[1]);
    for (const [p] of list) {
      const key = p.key ?? KEY;
      p.rows.forEach((row, j) => {
        const x = p.at[0] + (p.shift?.(j) ?? 0), y = p.at[1] + j;
        for (let c = 0; c < row.length; c++) {
          const k = key[row[c]];
          if (k) px(x + c, y, mats[k[0]][k[1]]);
        }
      });
    }
  }

  return { ACTIONS: actions, parts, materials, draw };
}

// "#rrggbb" → 0xAABBGGRR, the byte order of a canvas
function color(h) {
  const v = parseInt(h.slice(1), 16);
  return ((255 << 24) | ((v & 255) << 16) | (v & 0xff00) | (v >> 16)) >>> 0;
}
function blend(a, b, t) {
  const f = (s) => R(((a >>> s) & 255) * (1 - t) + ((b >>> s) & 255) * t);
  return ((255 << 24) | (f(16) << 16) | (f(8) << 8) | f(0)) >>> 0;
}

// A pose with the parameters' factors applied.
function tweaked(P, { blink = true, sway = 1, bounce = 1, glow } = {}, loose) {
  if (blink && sway === 1 && bounce === 1 && glow === undefined) return P;
  const Q = { ...P };
  if (!blink) delete Q.eye;
  for (const k of loose) if (Q[k]) Q[k] = R(P[k] * sway);
  if (Q.body) Q.body = R(Q.body * bounce);
  if (glow !== undefined) Q.glow = glow;
  return Q;
}
