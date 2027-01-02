// What __NAME__ does: one pose per frame, in the format described at the top of src/figures/actor.js.
// Both sizes share the timing. Lengths are pixels of the small size, doubled (u) for the big one; only footwork is measured per size.
// FREE is the empty arm, HELD the one with the weapon. Without a weapon HELD is simply the other empty arm.
const WEAPON = __HAS_WEAPON__, HELD = "__HAND__", FREE = HELD === "far" ? "near" : "far", SWING = FREE === "near" ? "swing" : "swingFar";

const seq = (...k) => k.flatMap(([n, p]) => Array.from({ length: n }, () => ({ ...p }))); // [[frames, pose], ...] one after another
const hold = (...k) => k.flatMap(([n, v]) => Array(n).fill(v));
const late = (a, n) => a.map((_, i) => a[(i + a.length - n) % a.length]); // the same, n frames later
/** Blinks from frame i on: half closed, closed for `shut` frames, half closed */
const blink = (poses, i, shut = 1) => poses.map((p, q) => (q === i || q === i + shut + 1 ? { ...p, eye: 1 } : q > i && q <= i + shut ? { ...p, eye: 2 } : p));
/** Plays a loop n times and blinks in only some of the rounds. blinks: [frame, frames closed] */
const rounds = (A, n, ...blinks) => ({
  ...A, cycle: A.poses.length, poses: blinks.reduce((P, [i, shut]) => blink(P, i, shut), Array.from({ length: n }, () => A.poses).flat()),
});

/** One breath in 16 frames: the body sinks and comes back, hair and hem follow a few frames later. */
function breathe(u) {
  const on = hold([4, 0], [8, 1], [4, 0]), body = u > 1 ? hold([4, 0], [2, 1], [6, 2], [2, 1], [2, 0]) : on;
  const glow = hold([3, 0], [2, 1], [2, 2], [4, 3], [2, 2], [2, 1], [1, 0]), hair = late(on, 2), tip = late(on, 4), hem = late(on, 1), hem2 = late(on, 3);
  return on.map((_, i) => ({ body: body[i], hair: hair[i], tip: tip[i], hem: hem[i], hem2: hem2[i], glow: glow[i] }));
}

export function actions(size) {
  const big = size === "big", u = big ? 2 : 1, A = {};
  const at = (x, y = 0) => ({ x: x * u, y: y * u });
  const st = (a, up) => (WEAPON ? { weapon: { a, ...(up ? { up: up * u } : {}) } } : {}); // degrees forward from upright, hand to head
  const arms = (free, held) => ({ ...(free ? { [FREE]: free } : {}), ...(held ? { [HELD]: held } : {}) });

  A.idle = rounds({ name: "待机", name_en: "Idle", fps: 9, loop: true, poses: breathe(u) }, 3, [13], [36]);

  // Walk: the foot on the ground moves back `step` pixels every frame. The far leg is half a round late, each arm swings against its leg.
  // A leg: [drawing, foot forward, foot up, whole leg forward]. Adjust these one by one to what check.mjs --steps prints.
  const pair = (T, i) => ({ near: T[i], far: T[(i + 4) % 8] });
  const W = ["w1", "w2", "w3", "w4", "w5", "w6", "w7", "w8"].map((n, i) => [n, 0, i > 4 ? 1 : 0]);
  const swing = [["back", 0], ["back", 0], ["rest", 0], ["down", 1], ["down", 3], ["down", 3], ["down", 1], ["rest", 0]];
  const arm = (i) => swing[(i + (FREE === "near" ? 0 : 4)) % 8];
  A.walk = rounds({ name: "行走", name_en: "Walk", fps: 10, loop: true, step: big ? 9 : 4, poses: W.map((_, i) => ({
    legs: pair(W, i), walk: i >> 1, body: [1, 1, 0, 0][i % 4] * u, hair: [0, 0, 1, 1][i % 4], tip: [1, 0, 0, 1][i % 4],
    [FREE]: arm(i)[0], [SWING]: arm(i)[1] * u, ...(WEAPON ? {} : { far: arm(i + 4)[0], swingFar: arm(i + 4)[1] * u }),
  })) }, 3, [10]);

  // Run: both feet are off the ground for one frame after each push. run: which upper body, its arm has to match the legs.
  const J = ["r1", "r2", "r3", "r4", "r5", "r6", "r7", "r8"].map((n, i) => [n, 0, i > 4 && i < 7 ? 2 : 0]);
  A.run = rounds({ name: "奔跑", name_en: "Run", fps: 13, loop: true, step: big ? 14 : 7, poses: J.map((_, i) => ({
    legs: pair(J, i), run: [0, 1, 2, 3, 2, 3, 0, 1][i], body: [0, 1, 1, -1][i % 4] * u, y: i % 4 === 3 ? -u : 0, ...st(24),
  })) }, 4, [14, 2]);

  // Jump: crouch, push off, legs tucked, fall, cushion
  A.jump = { name: "跳跃", name_en: "Jump", fps: 16, poses: blink([
    { body: u, ...arms("back") }, ...seq([3, { key: "squat", ...st(12, 16) }]),
    ...[-3, -9, -14].map((y) => ({ key: "rise", ...at(0, y), ...st(14) })),
    ...[-17, -18, -18, -17].map((y) => ({ key: "top", ...at(0, y), ...st(10) })),
    ...[-14, -8, -2].map((y) => ({ key: "fall", ...at(0, y), ...st(12) })),
    ...seq([3, { key: "squat", ...st(14, 16) }], [2, { body: u, ...arms("back2") }], [1, {}]),
  ], 13, 2) };

  // Attack: wind up, over the head, one big step, strike and hold, recover. hit: the frame that lands
  A.attack = { name: "攻击", name_en: "Attack", fps: 18, hit: 8, poses: blink([
    { body: u, ...arms(null, "bent") }, ...seq([2, { key: "windup", ...st(14) }], [4, { key: "lift", ...st(-26, 19) }]), { key: "stride", ...st(28, 22) },
    ...seq([5, { key: "hit", ...st(118, 29) }], [2, { key: "hit", ...st(110, 29) }], [2, { key: "windup", ...st(24, 16) }]),
    { body: u, ...arms(null, "bent"), ...st(8) }, {},
  ], 2, 2) };

  // Hurt: thrown back a step, then steady again
  A.hurt = { name: "受击", name_en: "Hurt", fps: 14, poses: blink(seq(
    [1, { key: "reel", ...at(-1), ...st(16) }], [3, { key: "reel", ...at(-3), ...st(22) }], [3, { key: "windup", ...at(-2), ...st(12) }],
    [2, { body: u, ...arms("back2"), ...at(-1) }], [1, {}],
  ), 3, 2) };

  // Knocked down: off the feet, onto the back, the weapon drops beside. Holds the last frame
  const dropped = (a, x, y) => (WEAPON ? { weapon: { a, up: 19 * u, x: x * u, y: y * u } } : {});
  A.down = { name: "倒地", name_en: "Knocked Down", fps: 14, stay: true, poses: seq(
    [2, { key: "reel", ...at(-1), ...st(16) }], [2, { key: "reel", ...at(-3), ...st(24) }],
    [2, { key: "tip", ...at(-5, -5), ...st(38) }], [2, { key: "tip", ...at(-7, -3), ...st(52) }],
    [2, { key: "land", ...at(-8, -1), ...dropped(66, 14, -22) }], [2, { key: "land", ...at(-8, 0), ...dropped(80, 17, -10) }],
    [2, { key: "land", ...at(-8, -2), ...dropped(90, 18, -7) }], [2, { key: "lie", ...at(-8, 0), ...dropped(86, 18, -8) }],
    [14, { key: "lie", ...at(-8, 0), ...dropped(90, 18, -7) }],
  ) };

  // Cheer: a dip, then both hands go up and bounce twice
  const up = arms("up", "high");
  A.cheer = rounds({ name: "胜利", name_en: "Cheer", fps: 12, loop: true, poses: seq(
    [2, { body: u, ...arms("chest", "bent") }], [1, arms("chest", "high45")], [2, up], [2, { ...up, body: u, hair: 1 }], [2, { ...up, tip: 1 }],
    [1, { ...up, body: u }], [1, arms("chest", "high45")], [1, arms("chest", "bent")],
  ) }, 2, [4, 2]);

  return A;
}
