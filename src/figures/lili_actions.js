// What Lili does: one pose per frame, in the format of actor.js. Both sizes share the timing; lengths are written in pixels of the
// small size and doubled (u) for the big one, only the footwork has its own numbers for each size.
// The staff stays in her far hand, the near hand is free; no effects are drawn.

/** [[frames, pose], ...] strung together. */
const seq = (...k) => k.flatMap(([n, p]) => Array.from({ length: n }, () => ({ ...p })));
const hold = (...k) => k.flatMap(([n, v]) => Array(n).fill(v));
const late = (a, n) => a.map((_, i) => a[(i + a.length - n) % a.length]);
const pick = (i, list) => list[i % list.length];
/** A blink from frame i on: half closed, closed (for `shut` frames), half closed. */
const blink = (poses, i, shut = 1) => poses.map((p, q) => (q === i || q === i + shut + 1 ? { ...p, eye: 1 } : q > i && q <= i + shut ? { ...p, eye: 2 } : p));
/** A loop played n times with blinks [frame, shut] in only some of the rounds. cycle: frames of one round. */
const rounds = (A, n, ...blinks) => ({
  ...A, cycle: A.poses.length,
  poses: blinks.reduce((P, [i, shut]) => blink(P, i, shut), Array.from({ length: n }, () => A.poses).flat()),
});

/** One breath, 16 frames: the body sinks and comes back, hair and hem follow a little later, the gem glows up and down. */
function breathe(deep) {
  const on = hold([4, 0], [8, 1], [4, 0]);
  const body = deep > 1 ? hold([4, 0], [2, 1], [6, 2], [2, 1], [2, 0]) : on;
  const glow = hold([3, 0], [2, 1], [2, 2], [4, 3], [2, 2], [2, 1], [1, 0]);
  const hair = late(on, 2), tip = late(on, 4), hem = late(on, 1), hem2 = late(on, 3);
  return on.map((_, i) => ({ body: body[i], hair: hair[i], tip: tip[i], hem: hem[i], hem2: hem2[i], glow: glow[i] }));
}

export function actions(size) {
  const big = size === "big", u = big ? 2 : 1;
  const at = (x, y = 0) => ({ x: x * u, y: y * u });
  const st = (a, up) => ({ a, ...(up ? { up: up * u } : {}) }); // staff angle, hand to staff head
  const A = {};

  A.idle = rounds({ name: "待机", name_en: "Idle", fps: 9, loop: true, poses: breathe(u) }, 3, [13], [36]);

  // Walk: the planted foot slides back `step` pixels every frame; the far leg is half a round behind, the near arm swings against the near leg.
  // Legs: [phase, foot forward, foot up, whole leg forward], in pixels of that size.
  const pair = (T, i) => ({ near: T[i], far: T[(i + 4) % 8] });
  const W = big
    ? [["w1", -3], ["w2", 9], ["w3", 0], ["w4", -6], ["w5", 4], ["w6", 0, 1], ["w7", 0, 1], ["w8", 0, 2]]
    : [["w1", 0], ["w2", 4], ["w3", 0], ["w4", -3], ["w5", 0], ["w6", 0, 1], ["w7", 0, 1], ["w8", 0, 1]];
  const arm = [["back", 0], ["back", 0], ["rest", 0], ["down", 1], ["down", 3], ["down", 3], ["down", 1], ["rest", 0]];
  A.walk = rounds({ name: "行走", name_en: "Walk", fps: 10, loop: true, step: big ? 9 : 4, poses: W.map((_, i) => ({
    legs: pair(W, i), walk: i >> 1, body: pick(i, [1, 1, 0, 0]) * u, near: arm[i][0], swing: arm[i][1] * u,
    hair: pick(i, [0, 0, 1, 1]), tip: pick(i, [1, 0, 0, 1]),
  })) }, 3, [10]);

  // Run: both feet leave the ground for a frame after each push-off.
  const J = big
    ? [["r1", 0], ["r2", 7], ["r3", 0], ["r4", 3], ["r5", -8, 3], ["r6", -6, 3, -2], ["w7", 8, -1, -2], ["r8", -4, 2]]
    : [["r1", -1], ["w2", 3], ["w4", -2], ["r4", 0], ["r5", 0], ["w6", 0, 2, -1], ["w7", 3, 0], ["r8", 0, 1]];
  A.run = rounds({ name: "奔跑", name_en: "Run", fps: 13, loop: true, step: big ? 14 : 7, poses: J.map((_, i) => ({
    legs: pair(J, i), run: [0, 1, 4, 5, 6, 4, 3, 2][i], body: pick(i, [0, 1, 1, -1]) * u, y: i % 4 === 3 ? -u : 0,
    weapon: { ...st(24), down: big ? 40 : 19 },
  })) }, 4, [14, 2]);

  // Jump: crouch, push off, tuck, fall, cushion.
  A.jump = { name: "跳跃", name_en: "Jump", fps: 16, poses: blink([
    { body: u, near: "back" },
    ...seq([3, { key: "squat", weapon: st(12, 16) }]),
    ...[-3, -9, -14].map((y) => ({ key: "rise", ...at(0, y), weapon: st(14) })),
    ...[-17, -18, -18, -17].map((y) => ({ key: "top", ...at(0, y), weapon: st(10) })),
    ...[-14, -8, -2].map((y) => ({ key: "fall", ...at(0, y), weapon: st(12) })),
    ...seq([3, { key: "squat", weapon: st(14, 16) }], [2, { body: u, near: "back2" }], [1, {}]),
  ], 13, 2) };

  // Staff strike: draw back, lift it over her head, step in, smash down in a lunge and hold, recover.
  A.attack = { name: "杖击", name_en: "Staff Strike", fps: 18, hit: 8, poses: blink([
    { body: u, far: "bent" },
    ...seq([2, { key: "windup", weapon: st(14) }], [4, { key: "lift", weapon: st(-26, 19) }]),
    { key: "stride", weapon: st(28, 22) },
    ...seq([5, { key: "hit", weapon: st(118, 29) }], [2, { key: "hit", weapon: st(110, 29) }], [2, { key: "windup", weapon: st(24, 16) }]),
    { body: u, far: "bent", weapon: st(8) },
    {},
  ], 2, 2) };

  // Cast: gather, raise the staff with the gem alight and the hair lifting, lean in and push the staff forward, hold, recover.
  const up = { near: "palm", far: "high", glow: 3 }, out = { near: "back", far: "out", lean: 3 * u, body: u, glow: 3, hair: 2, hem: 1 };
  const hair = [0, 1, 1, 1, 2, 2, 2, 1, 1], tip = [0, 0, 1, 1, 2, 2, 2, 2, 1];
  A.cast = { name: "施法", name_en: "Cast", fps: 15, hit: 17, poses: blink([
    ...seq([2, { body: u, near: "chest", far: "bent" }], [3, { key: "windup", weapon: st(14), glow: 1 }], [2, { near: "chest", far: "high45", glow: 2 }]),
    ...hair.map((h, i) => ({ ...up, hair: h, tip: tip[i], body: i > 5 ? u : 0, hem: i > 1 ? 1 : 0, hem2: i > 3 ? 1 : 0 })),
    { near: "palm", far: "high45", weapon: st(16, 14), body: u, lean: u, glow: 3 },
    ...seq([2, { ...out, tip: 1, weapon: st(38, 12) }], [5, { ...out, tip: 2, hem2: 1, weapon: st(30, 12) }]),
    ...seq([2, { near: "back2", far: "out20", lean: 2 * u, weapon: st(20, 12), glow: 2, hair: 1, tip: 1 }], [2, { far: "bent", near: "rest", lean: u, weapon: st(12), glow: 1 }]),
    ...seq([2, { body: u, far: "bent" }], [1, {}]),
  ], 8, 4) };

  // Hurt: thrown back a step, then steady again.
  A.hurt = { name: "受击", name_en: "Hurt", fps: 14, poses: blink(seq(
    [1, { key: "reel", ...at(-1), weapon: st(16) }], [3, { key: "reel", ...at(-3), weapon: st(22) }],
    [3, { key: "windup", ...at(-2), weapon: st(12) }], [2, { body: u, near: "back2", ...at(-1) }], [1, {}],
  ), 3, 2) };

  // Knocked down: off her feet, onto her back, the staff drops beside her; stays on the last frame.
  const dropped = (a, x, y) => ({ a, up: 19 * u, x: x * u, y: y * u });
  A.down = { name: "倒地", name_en: "Knocked Down", fps: 14, stay: true, poses: seq(
    [2, { key: "reel", ...at(-1), weapon: st(16) }], [2, { key: "reel", ...at(-3), weapon: st(24) }],
    [2, { key: "tip", ...at(-5, -5), weapon: st(38) }], [2, { key: "tip", ...at(-7, -3), weapon: st(52) }],
    [2, { key: "land", ...at(-8, -1), weapon: dropped(66, 14, -22) }], [2, { key: "land", ...at(-8, 0), weapon: dropped(80, 17, -10) }],
    [2, { key: "land", ...at(-8, -2), weapon: dropped(90, 18, -7) }], [2, { key: "lie", ...at(-8, 0), weapon: dropped(86, 18, -8) }],
    [14, { key: "lie", ...at(-8, 0), weapon: dropped(90, 18, -7) }],
  ) };

  // Cheer: dip, then staff and free hand go up together and bounce twice.
  A.cheer = rounds({ name: "胜利", name_en: "Cheer", fps: 12, loop: true, poses: seq(
    [2, { body: u, near: "chest", far: "bent" }], [1, { near: "chest", far: "high45" }], [2, { near: "up", far: "high" }],
    [2, { near: "up", far: "high", body: u, hair: 1 }], [2, { near: "up", far: "high", tip: 1 }], [1, { near: "up", far: "high", body: u }],
    [1, { near: "chest", far: "high45" }], [1, { near: "chest", far: "bent" }],
  ) }, 2, [4, 2]);

  return A;
}
