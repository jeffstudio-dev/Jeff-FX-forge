// Grenade module. Single layer that draws the whole move; colors come from one palette ramp.
// Ported line by line from the original engine module; numbers stay double precision except where
// the original used single-precision arrays (Float32Array here). Random tables use the module's own xorshift32.
import schema from "../schema/grenade.js?v=4f7e1c7b79";
// Techniques follow pixelfx and Sprite Fusion's open-source effects (both MIT); see NOTICE.md.

const f32 = Math.fround;
const hyp = (a, b) => Math.sqrt(a * a + b * b);
// ---- 小工具（和引擎内置函数同样的算法）
const floori = Math.floor, ceili = Math.ceil;
const roundf = (x) => (x < 0 ? -Math.round(-x) : Math.round(x));
const clampf = (v, a, b) => (v < a ? a : v > b ? b : v);
const smoothstep = (a, b, x) => { if (Math.abs(a - b) < 1e-5) return x < a ? 0 : 1; const s = clampf((x - a) / (b - a), 0, 1); return s * s * (3 - 2 * s); };
const lerpf = (a, b, t) => a + (b - a) * t;
const posmod = (a, n) => { const v = a % n; return v < 0 ? v + n : v; };
const fposmod = (a, n) => { let v = a % n; if (v < 0) v += n; return v; };
const d2r = (d) => d * (PI / 180);

const xs = (s) => { s = (s ^ (s << 13)) >>> 0; s = (s ^ (s >>> 17)) >>> 0; s = (s ^ (s << 5)) >>> 0; return s; };
function h01(a, b, c) {
  let x = ((a * 73856093) ^ (b * 19349663) ^ (c * 83492791)) >>> 0;
  x = (x ^ (x >>> 13)) >>> 0; x = Math.imul(x, 1274126177) >>> 0; x = (x ^ (x >>> 16)) >>> 0;
  return (x & 0xffff) / 65535;
}

// ---- 常量（和 grenade.gd 一致）
const FPS = 30, NPAL = 27, EMPTY = 255;
// 色板分段：0~5 烟、6~7 焦痕、8 描边、9~14 手雷橄榄绿、15~16 金属、17~26 火（暗红 → 白）；阶数大的盖住阶数小的
const C_SMOKE = 0, C_SCORCH = 6, C_OUT = 8, C_BODY = 9, C_METAL = 15, C_FIRE = 17;
const TONE = (c) => c / (NPAL - 1);
const GW = 13, GH = 15, GCX = 6.5, GCY = 8.0;
const BAYER4 = new Float32Array([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16));
const PI = Math.PI, TAU = Math.PI * 2;
// 随机表的固定布局（数量取上限，参数改了别的表不挪位）
const NF = 16, NS = 30, NK = 60, NM = 12, ND = 10, NQ = 180;
const OFF_F = 0, OFF_S = OFF_F + NF * 6, OFF_K = OFF_S + NS * 3, OFF_M = OFF_K + NK * 4, OFF_D = OFF_M + NM * 6, OFF_L = OFF_D + ND * 4, OFF_Q = OFF_L + 12 + 16, NEED = OFF_Q + NQ * 6;

// ---------------------------------------------------------------- 准备：随机表 + 手雷像素图
function prepare(p, ctx) {
  const st = {};
  let rs = (ctx.seed ^ 0x9e3779b9) >>> 0; if (rs === 0) rs = 1;
  for (let i = 0; i < 8; i++) rs = xs(rs);
  const R = new Float32Array(NEED);
  for (let i = 0; i < NEED; i++) { rs = xs(rs); R[i] = rs / 4294967296; }
  st.R = R;
  st.g = p.kind === "ice" ? buildGrenadeIce() : p.kind === "light" ? buildGrenadeLight() : buildGrenade();
  return st;
}
function gput(g, x, y, c) { if (x >= 0 && y >= 0 && x < GW && y < GH) g[y * GW + x] = c; }
// 手雷：蛋形橄榄绿弹体（球面受光、按位置抖阶做颗粒，两道横压沟一道竖压沟），顶上金属引信帽、右侧保险片、左上拉环，外圈描边
function buildGrenade() {
  const g = new Uint8Array(GW * GH).fill(EMPTY), rx = 4.6, ry = 5.4, cy = 8.6, cx = 6.5;
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    const nx = (x + 0.5 - cx) / rx, ny = (y + 0.5 - cy) / ry, d2 = nx * nx + ny * ny; if (d2 > 1) continue;
    const nz = Math.sqrt(1 - d2), dif = Math.max(0, -0.48 * nx - 0.58 * ny + 0.66 * nz);
    let L = 0.06 + 0.8 * dif * dif + (dif > 0.93 ? 0.3 : 0);
    if (y === 7 || y === 11) L *= 0.45; else if (x === 6 && y > 4 && y < 13) L *= 0.6;
    let i = Math.floor(L * 5 + (h01(x, y, 5) - 0.5) * 0.9 + 0.5); if (i < 0) i = 0; else if (i > 5) i = 5;
    gput(g, x, y, C_BODY + i);
  }
  for (let y = 1; y <= 3; y++) for (let x = 5; x <= 8; x++) gput(g, x, y, y === 1 || x === 5 ? C_METAL + 1 : C_METAL);
  for (let y = 2; y <= 8; y++) gput(g, 10, y, y < 5 ? C_METAL + 1 : C_METAL);
  gput(g, 9, 2, C_METAL + 1);
  for (const q of [[2, 1], [3, 0], [4, 1], [2, 2], [4, 2], [3, 3]]) gput(g, q[0], q[1], C_METAL);
  const out = g.slice();
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (g[y * GW + x] !== EMPTY) continue;
    if ((y > 0 && g[(y - 1) * GW + x] !== EMPTY) || (y + 1 < GH && g[(y + 1) * GW + x] !== EMPTY) || (x > 0 && g[y * GW + x - 1] !== EMPTY) || (x + 1 < GW && g[y * GW + x + 1] !== EMPTY)) out[y * GW + x] = C_OUT;
  }
  return out;
}

// ---------------------------------------------------------------- 时间和轨迹
const secOf = (u, ctx) => (u * ctx.frames - 0.5) / FPS + 0.0001;
// 爆炸 [出手后几秒, 空中(1) / 落地(0)]
function burstAt(p) {
  const h0 = p.spawn_h, vz = p.speed_z, g = p.gravity, land = (vz + Math.sqrt(vz * vz + 2 * g * h0)) / g;
  if (p.burst === "target") { const u = (p.target - p.spawn_x) / p.speed_x; if (u > 0 && u < land) return [u, 1]; }
  return [land, 0];
}
// 出手后 u 秒手雷的位置 [x, 高度]（相对脚底）
function flight(p, u) { return [p.spawn_x + p.speed_x * u, Math.max(0, p.spawn_h + p.speed_z * u - 0.5 * p.gravity * u * u)]; }

function render(buf, p, st, u, ctx) {
  const s = secOf(u, ctx), b = burstAt(p), tb = p.release + b[0];
  if (p.show_grenade && s < tb) grenade(buf, p, st, s, ctx);
  if ((p.show_blast || p.show_smoke) && s >= tb && s - tb < blastLife(p)) blast(buf, p, st, s - tb, b, ctx);
  return 1;
}

// ---------------------------------------------------------------- 手雷：出手前拿在手里（拉环一闪），出手后翻滚着飞，引信冒火星
function grenade(buf, p, st, s, ctx) {
  const t0 = p.release - p.hold;
  if (s < t0) { if (p.load) gather(buf, p, st, s, t0, ctx); return; }
  const sc = ctx.scale, u = s - p.release, pos = u < 0 ? [p.spawn_x, p.spawn_h] : flight(p, u);
  const gx = ctx.ox + pos[0] * sc, gy = ctx.oy - pos[1] * sc, ang = u < 0 ? 0 : -u * 13 * p.spin, ca = Math.cos(ang), sa = Math.sin(ang);
  const g = st.g, w = buf.w, h = buf.h, inv = 1 / sc, ext = 11 * sc;
  const xa = Math.max(floori(gx - ext), 0), xb = Math.min(ceili(gx + ext), w - 1), ya = Math.max(floori(gy - ext), 0), yb = Math.min(ceili(gy + ext), h - 1);
  let drew = false;
  for (let y = ya; y <= yb; y++) { const ddy = y + 0.5 - gy, row = y * w;
    for (let x = xa; x <= xb; x++) { const ddx = x + 0.5 - gx, lx = (ddx * ca + ddy * sa) * inv + GCX, ly = (-ddx * sa + ddy * ca) * inv + GCY;
      const ix = floori(lx), iy = floori(ly); if (ix < 0 || iy < 0 || ix >= GW || iy >= GH) continue;
      const code = g[iy * GW + ix]; if (code === EMPTY) continue;
      const i = row + x, val = (code + 0.5) / NPAL; if (val > buf.v[i]) buf.v[i] = val; buf.a[i] = 1; drew = true; } }
  if (drew) buf.touch(xa, ya, xb, yb);
  // 引信帽在像素图里 (6.5, 1.5)：转到画面上
  const fux = p.kind === "light" ? 11.5 : 6.5, fuy = p.kind === "light" ? 3.5 : 1.5, fx = gx + ((fux - GCX) * ca - (fuy - GCY) * sa) * sc, fy = gy + ((fux - GCX) * sa + (fuy - GCY) * ca) * sc;
  if (u < 0 && u > -p.hold + 0.001 && s - t0 < 0.07) {
    // 拉环一闪：十字星
    const X = floori(fx), Y = floori(fy - 2 * sc), cw = (C_FIRE + 9.5) / NPAL, cy2 = (C_FIRE + 7.5) / NPAL;
    buf.plot(X, Y, cw, 1); buf.plot(X - 1, Y, cy2, 1); buf.plot(X + 1, Y, cy2, 1); buf.plot(X, Y - 1, cy2, 1); buf.plot(X, Y + 1, cy2, 1);
    buf.glow(fx, fy - 2 * sc, 6 * sc, 0.4 * p.glow, TONE(C_FIRE + 8));
  }
  if (p.fuse && u >= 0) {
    const fr = floori(s * FPS + 0.5);
    buf.plot(floori(fx), floori(fy), (C_FIRE + (h01(fr, 3, 1) < 0.5 ? 9 : 7) + 0.5) / NPAL, 1);
    // 身后两三点火星：沿轨迹往回取，越远越暗
    for (let j = 1; j <= 3; j++) { const uj = u - j * 0.025; if (uj < 0) break; const q = flight(p, uj);
      if (h01(fr, j, 2) < 0.25) continue;
      buf.plot(floori(ctx.ox + q[0] * sc + (h01(fr, j, 3) - 0.5) * 3), floori(ctx.oy - q[1] * sc - 6 * sc + (h01(fr, j, 4) - 0.5) * 3), (C_FIRE + 7 - j * 2 + 0.5) / NPAL, 1); }
    buf.glow(fx, fy, 5 * sc, 0.25 * p.glow, TONE(C_FIRE + 6));
  }
}

// 装填：几颗光点往手上聚（金属灰、淡黄），手上一小团光越来越亮，聚齐时手雷出现在手里
function gather(buf, p, st, s, t0, ctx) {
  if (s < 0 || t0 <= 0) return;
  const R = st.R, sc = ctx.scale, q = Math.min(1, s / t0), hx = ctx.ox + p.spawn_x * sc, hy = ctx.oy - p.spawn_h * sc;
  for (let j = 0; j < 6; j++) { const an = R[OFF_L + j * 2] * TAU + q * 2.4, r = (6 + 10 * R[OFF_L + j * 2 + 1]) * (1 - q) * sc + 1.5;
    const X = floori(hx + Math.cos(an) * r + 0.5), Y = floori(hy + Math.sin(an) * r * 0.8 + 0.5);
    buf.plot(X, Y, ((j % 2 === 0 ? C_METAL + 1 : C_FIRE + 8) + 0.5) / NPAL, 1); }
  buf.plot(floori(hx + 0.5), floori(hy + 0.5), (C_FIRE + 8.5) / NPAL, 1);
  buf.glow(hx, hy, (5 + 6 * q) * sc, (0.15 + 0.3 * q) * p.glow, TONE(C_FIRE + 7));
}

// ---------------------------------------------------------------- 爆炸
// 构成：叠加发光层（一团白黄光球 → 一大团金色发光云 + 发白的亮斑 + 一颗颗金色亮点）+ 橙红爆光（往外喷一圈细点）
//      + 普通层（暗橙褐色的半透明雾，中心一些黄色圆亮团）。逐像素生成：
// 光层（叠加发光）画发光云、白闪、爆光、亮点的光晕；画布写半透明的雾、亮点的芯、飞散的细点。
// 时间连续变化：0~0.07 秒白闪，0.07~0.22 秒最亮（白黄 → 金），之后每 0.1 秒暗一半，约 0.57 秒全部消失。
function pput(V, A, w, h, bb, x, y, idx, al) {
  if (x < 2 || y < 2 || x > w - 3 || y > h - 3) return;
  const i = y * w + x, val = (idx + 0.5) / NPAL;
  if (val > V[i]) V[i] = val; if (al > A[i]) A[i] = al;
  if (x < bb[0]) bb[0] = x; if (y < bb[1]) bb[1] = y; if (x > bb[2]) bb[2] = x; if (y > bb[3]) bb[3] = y;
}
// 半透明的软圆：不透明度从中心 al 往边上按 (1 - d²) 减到 0（画布再按 8 档 + 点阵出半透明）；
// tex > 0 时再乘一层块状纹理（相对圆心的 5 像素 / 3 像素格子取哈希，跟着圆走；同一格只算一次），雾就有云絮的层次；ymax 以下不画（落地炸时是地面）
function tpuff(V, A, w, h, bb, cx, cy, r, idx, al, tex, sd, ymax) {
  if (r < 1 || al < 0.03) return;
  const xa = Math.max(floori(cx - r), 2), xb = Math.min(ceili(cx + r), w - 3), ya = Math.max(floori(cy - r), 2), yb = Math.min(ceili(cy + r), h - 3, ymax);
  if (xa > xb || ya > yb) return;
  const ir2 = 1 / (r * r), val = (idx + 0.5) / NPAL, top = 1 + 0.6 * tex;
  for (let y = ya; y <= yb; y++) { const dy = y + 0.5 - cy, dy2 = dy * dy, row = y * w, gy = floori(y - cy), gy5 = floori(gy / 5), gy3 = floori(gy / 3);
    let l5 = -99999, l3 = -99999, n5 = 0, n3 = 0;
    for (let x = xa; x <= xb; x++) { const dx = x + 0.5 - cx, f = 1 - (dx * dx + dy2) * ir2; if (f <= 0) continue;
      let al2 = al * f; if (al2 * top < 0.03) continue;
      if (tex > 0) { const gx = floori(x - cx), c5 = floori(gx / 5), c3 = floori(gx / 3);
        if (c5 !== l5) { l5 = c5; n5 = h01(c5, gy5, sd); } if (c3 !== l3) { l3 = c3; n3 = h01(c3, gy3, sd + 1); }
        al2 *= 1 - tex + tex * 1.6 * (0.65 * n5 + 0.35 * n3); }
      if (al2 < 0.03) continue; const i = row + x;
      if (val > V[i]) V[i] = val; if (al2 > A[i]) A[i] = al2; } }
  if (xa < bb[0]) bb[0] = xa; if (ya < bb[1]) bb[1] = ya; if (xb > bb[2]) bb[2] = xb; if (yb > bb[3]) bb[3] = yb;
}
// 光不碰画布边：横向半径收到离左右边还差 2 像素；上下放不下就把光压扁
function bglow(buf, cx, cy, r, k, tone, squash = 1) {
  const rx = Math.min(r, cx - 2, buf.w - 2 - cx);
  if (rx < 1) return;
  buf.glow(cx, cy, rx, k, tone, Math.min(squash, (cy - 2) / rx, (buf.h - 2 - cy) / rx));
}
function center(p, b, ctx) { const q = flight(p, b[0]); return [ctx.ox + q[0] * ctx.scale, ctx.oy - q[1] * ctx.scale]; }
// 爆炸持续多久（最后一点光、雾消失的时刻）
function blastLife(p) { return p.kind === "ice" || p.kind === "light" ? kindLife(p) : 0.5 * Math.sqrt(p.size); }
function blast(buf, p, st, a, b, ctx) {
  if (p.kind === "ice") return blastIce(buf, p, st, a, b, ctx);
  if (p.kind === "light") return blastLight(buf, p, st, a, b, ctx);
  const R = st.R, sc = ctx.scale, k = p.size * sc, E = center(p, b, ctx), ex = E[0], air = b[1] === 1, ground = ctx.oy, w = buf.w, h = buf.h;
  const glow = p.glow, fireOn = p.show_blast, smokeOn = p.show_smoke, sm = smokeOn ? p.smoke : 0, fr = floori(a * FPS + 0.5), LIFE = blastLife(p);
  const V = buf.v, A = buf.a, bb = new Int32Array([w, h, -1, -1]), F = C_FIRE, RC = 70 * k, u = a / LIFE;
  // 落地炸时整团云坐在地上（云心在地面上方半个半径）
  const ey = air ? E[1] : ground - 0.5 * RC;
  const grow = 0.72 + 0.28 * (1 - Math.exp(-12 * a));
  // 亮度包络：0.07 秒起最亮，0.22 秒后每 0.1 秒暗一半；最后一成时间收到 0
  const env = smoothstep(0.03, 0.08, a) * (a < 0.22 * LIFE / 0.57 ? 1 : Math.exp(-(a - 0.22 * LIFE / 0.57) / (0.1 * LIFE / 0.57))) * (1 - smoothstep(0.88, 1, u));
  // 最亮那段（0.07~0.2 秒）再提一点，整团都亮
  const peak = 1 + 0.45 * (1 - smoothstep(0.12 * LIFE / 0.57, 0.26 * LIFE / 0.57, a));
  // 焦痕（落地）：地上一条参差的暗带，刚炸时透着火光，最后两成时间按抖动网格散掉
  if (fireOn && !air && p.scorch) {
    const rx = (34 + 26 * Math.min(1, a / 0.1)) * k, fade = 1 - smoothstep(0.6, 0.92, u), heat = Math.max(0, 1 - a / (0.4 * LIFE));
    if (fade > 0) for (let y = floori(ground) - 2; y <= floori(ground) + 1; y++) for (let x = floori(ex - rx); x <= ceili(ex + rx); x++) {
      const dx = Math.abs(x + 0.5 - ex) / rx, hz = h01(x, y, 61), edge = 1 - 0.3 * hz - (y < floori(ground) - 1 || y > floori(ground) ? 0.35 : 0);
      if (dx > edge) continue;
      if (fade < 1 && fade <= ctx.bayer[((y & 3) << 2) | (x & 3)]) continue;
      const g = heat * (1.1 - dx) - hz * 0.5;
      pput(V, A, w, h, bb, x, y, g > 0.6 ? F + 4 : g > 0.35 ? F + 2 : g > 0.15 ? F : dx < 0.5 ? C_SCORCH : C_SCORCH + 1, 1); }
  }
  // 雾（普通层）：十二团最暗那档红的半透明软雾（带一点云絮纹理），铺满整团云，主要靠光叠上去成琥珀色；烟量越大越浓、留得越久
  if (smokeOn) {
    const amp = Math.min(1, 0.5 + 0.2 * sm), hz = smoothstep(0.05, 0.1, a) * (1 - smoothstep(0.35 + 0.08 * sm, 1, u));
    if (hz > 0) for (let j = 0; j < 12; j++) { const o = OFF_Q + (22 + j) * 6, an = R[o] * TAU, dd = Math.sqrt(R[o + 1]) * 0.5 * RC * grow;
      tpuff(V, A, w, h, bb, ex + Math.cos(an) * dd, ey + Math.sin(an) * dd * 0.85 - 14 * k * a, (0.48 + 0.22 * R[o + 2]) * RC * grow, F, amp * hz * (0.75 + 0.25 * R[o + 3]), 0.3, 80 + j, air ? h - 3 : floori(ground)); }
  }
  if (fireOn) {
    // 飞散的细点：一把 1 像素的金点从云里往外喷，由金冷到暗橙，0.06 秒起、0.25 秒前散完
    const ns = Math.min(120, p.shrapnel * 4);
    for (let j = 0; j < ns; j++) { const o = OFF_Q + (56 + j) * 6, t0 = 0.06, tl = (0.12 + 0.13 * R[o + 3]) * LIFE / 0.57;
      if (a < t0 || a > t0 + tl) continue;
      const q = (a - t0) / tl, an = R[o] * TAU, rr = Math.sqrt(R[o + 1]) * 0.5 * RC + (90 + 160 * R[o + 2]) * k * (1 - Math.exp(-5 * (a - t0))) / 5;
      const X = floori(ex + Math.cos(an) * rr), Y = floori(ey + Math.sin(an) * rr * 0.9);
      if (X < 3 || X > w - 4 || Y < 3 || Y > (air ? h - 4 : ground - 1)) continue;
      pput(V, A, w, h, bb, X, Y, F + (q < 0.4 ? (R[o + 4] < 0.5 ? 7 : 6) : q < 0.75 ? 5 : 3), 1); }
    // 金色亮点：一颗颗发光的点（芯是画布上 1 像素 / 2×2 的亮色，外面一小团光），慢慢往外漂、往上飘，后半段一闪一闪
    for (let j = 0; j < p.sparks; j++) { const o = OFF_K + j * 4, t0 = 0.07 + 0.05 * R[o + 3], t1 = (0.3 + 0.22 * R[o + 2]) * LIFE / 0.57;
      if (a < t0 || a > t1) continue;
      const q = (a - t0) / (t1 - t0), an = R[o] * TAU, rr = Math.sqrt(R[o + 1]) * 0.88 * RC * grow + (14 + 24 * R[o + 2]) * k * (a - t0);
      const X = floori(ex + Math.cos(an) * rr), Y = floori(ey + Math.sin(an) * rr * 0.88 - 14 * k * (a - t0));
      if (X < 4 || X > w - 5 || Y < 4 || Y > (air ? h - 5 : ground - 2)) continue;
      if (q > 0.6 && h01(fr, j, 17) < 0.3) continue;
      const big = R[o + 3] > 0.45 && q < 0.75, fd = 1 - smoothstep(0.65, 1, q);
      pput(V, A, w, h, bb, X, Y, F + (q < 0.5 ? 6 : 5), 1);
      if (big) { pput(V, A, w, h, bb, X + 1, Y, F + 5, 1); pput(V, A, w, h, bb, X, Y + 1, F + 5, 1); pput(V, A, w, h, bb, X + 1, Y + 1, F + 4, 1); }
      bglow(buf, X + (big ? 1 : 0.5), Y + (big ? 1 : 0.5), (big ? 6 : 4) * k, 0.7 * fd * glow, TONE(F + 5)); }
    // 碎屑（落地）：一把暗色小方块往上崩、落回地面
    if (!air && p.scorch) for (let j = 0; j < ND; j++) { const o = OFF_D + j * 4, life = (0.6 + 0.3 * R[o + 2]) * LIFE; if (a >= life) continue;
      const an = -PI * (0.15 + 0.7 * R[o]), v = (150 + 200 * R[o + 1]) * k, X = floori(ex + Math.cos(an) * v * a), Y = floori(ground + Math.sin(an) * v * a + 0.5 * 760 * sc * a * a);
      if (Y > ground - 2 || X < 5 || X > w - 6 || Y < 5) continue;
      pput(V, A, w, h, bb, X, Y, R[o + 3] < 0.25 ? C_OUT : C_SMOKE + 2, 1);
      if (R[o + 3] < 0.5) pput(V, A, w, h, bb, X + 1, Y, C_SMOKE + 1, 1); }
  }
  if (bb[2] >= bb[0]) buf.touch(bb[0], bb[1], bb[2], bb[3]);
  if (!fireOn) return;
  // ---- 光层
  // 白闪：0~0.08 秒中心一大团白光
  if (p.flash && a < 0.08) { const fz = 1 - smoothstep(0.04, 0.08, a); bglow(buf, ex, ey, (0.6 + 0.6 * a / 0.08) * RC, 2.4 * fz * glow, TONE(F + 8.6)); }
  // 爆光：0.05~0.17 秒一团橙红光，往外撑
  if (p.ring && a > 0.04 && a < 0.17) { const bz = smoothstep(0.04, 0.07, a) * (1 - smoothstep(0.1, 0.17, a)); bglow(buf, ex, ey, (0.55 + 1.2 * (a - 0.04)) * RC, 1.1 * bz * glow, TONE(F + 3.5)); }
  // 发光云：二十二团金光叠出云絮的层次，最亮时叠成白黄（饱和成白），之后由金转琥珀、变暗；偏白的几团是云里发白的亮斑
  if (env > 0.004) {
    const shift = 1.1 * smoothstep(0.1, 0.42, a / (LIFE / 0.57));
    for (let j = 0; j < 22; j++) { const o = OFF_Q + j * 6, an = R[o] * TAU, dd = Math.sqrt(R[o + 1]) * 0.72 * RC * grow, wt = R[o + 3] < 0.2;
      const tb = 5.6 + (wt ? 1.8 : R[o + 3] < 0.55 ? 0.6 : 0) - shift * (wt ? 1.4 : 0.9);
      bglow(buf, ex + Math.cos(an) * dd, ey + Math.sin(an) * dd * 0.85 - 12 * k * a, (0.34 + 0.32 * R[o + 2]) * RC * grow, 0.55 * (0.5 + 0.5 * R[o + 4]) * env * peak * glow, TONE(F + tb)); }
    // 云里撒二十个小亮斑
    for (let j = 0; j < 20; j++) { const o = OFF_Q + (34 + j) * 6, an = R[o] * TAU, dd = Math.sqrt(R[o + 1]) * 0.8 * RC * grow;
      bglow(buf, ex + Math.cos(an) * dd, ey + Math.sin(an) * dd * 0.85 - 12 * k * a, (6 + 8 * R[o + 2]) * k, 0.35 * env * glow, TONE(F + 6.2 - 0.8 * shift)); }
    // 整团再垫一层大光，边上那圈琥珀色的晕
    bglow(buf, ex, ey - 6 * k * a, 1.35 * RC * grow, 0.85 * env * peak * glow, TONE(F + 5 - 0.4 * shift));
  }
  // 落地炸时地上一摊光
  if (!air && env > 0.01) bglow(buf, ex, ground - 2 * sc, 1.0 * RC, 0.3 * env * glow, TONE(F + 5), 0.2);
}
// ---------------------------------------------------------------- 霜冻 / 雷暴
// 投掷、轨迹、节拍和烈焰手雷一样；换的是手雷图和爆炸。颜色全从色板来（预设各给一套：霜冻是深蓝到白的冰色，雷暴是蓝、青到淡黄、白的电光色）。
function goutline(g) {
  const out = g.slice();
  for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
    if (g[y * GW + x] !== EMPTY) continue;
    if ((y > 0 && g[(y - 1) * GW + x] !== EMPTY) || (y + 1 < GH && g[(y + 1) * GW + x] !== EMPTY) || (x > 0 && g[y * GW + x - 1] !== EMPTY) || (x + 1 < GW && g[y * GW + x + 1] !== EMPTY)) out[y * GW + x] = C_OUT;
  }
  return out;
}
// 霜冻手雷：细长的冰晶管（5 像素宽，圆柱受光：左亮右暗，中间一道发光的芯），两道金属箍，顶上金属帽、左上拉环
function buildGrenadeIce() {
  const g = new Uint8Array(GW * GH).fill(EMPTY);
  for (let y = 3; y <= 13; y++) for (let x = 4; x <= 8; x++) {
    if ((y === 13 || y === 3) && (x === 4 || x === 8)) continue;
    const cx = (x - 6) / 2.5, lit = 1 - Math.abs(cx + 0.35) * 1.1, glow = x === 6 && y > 4 && y < 12 ? 0.35 : 0;
    let i = Math.floor((0.25 + 0.75 * Math.max(0, lit) + glow) * 5 + (h01(x, y, 7) - 0.5) * 0.7 + 0.5); if (i < 0) i = 0; else if (i > 5) i = 5;
    gput(g, x, y, C_BODY + i);
  }
  for (const y of [6, 10]) for (let x = 4; x <= 8; x++) gput(g, x, y, x <= 5 ? C_METAL + 1 : C_METAL);
  for (let y = 1; y <= 2; y++) for (let x = 5; x <= 7; x++) gput(g, x, y, y === 1 || x === 5 ? C_METAL + 1 : C_METAL);
  for (const q of [[2, 1], [3, 0], [4, 1], [2, 2], [4, 2], [3, 3]]) gput(g, q[0], q[1], C_METAL);
  return goutline(g);
}
// 雷暴手雷：横躺的白色长圆筒（11×7 像素，上亮下暗、按位置抖阶），右端一道深蓝的帽箍，帽箍上方一个浅蓝的拉环
function buildGrenadeLight() {
  const g = new Uint8Array(GW * GH).fill(EMPTY), SH = [5, 5, 4, 4, 3, 2, 1];
  for (let y = 5; y <= 11; y++) for (let x = 1; x <= 11; x++) {
    if ((x === 1 || x === 11) && (y === 5 || y === 11)) continue;
    let i = SH[y - 5] - (x === 1 ? 1 : 0) + (h01(x, y, 9) < 0.18 ? -1 : 0); if (i < 0) i = 0; else if (i > 5) i = 5;
    gput(g, x, y, x >= 9 ? (y <= 6 ? C_METAL + 1 : C_METAL) : C_BODY + i);
  }
  for (const q of [[10, 4], [11, 3], [12, 4], [10, 2], [11, 1], [12, 2]]) gput(g, q[0], q[1], C_METAL + 1);
  return goutline(g);
}
// 覆盖写（不取较大值）：冰晶片一片压一片、亮团上的蓝色电纹才看得见
function pset(V, A, w, h, bb, x, y, idx, al) {
  if (x < 2 || y < 2 || x > w - 3 || y > h - 3) return;
  const i = y * w + x; V[i] = (idx + 0.5) / NPAL; A[i] = al;
  if (x < bb[0]) bb[0] = x; if (y < bb[1]) bb[1] = y; if (x > bb[2]) bb[2] = x; if (y > bb[3]) bb[3] = y;
}
// 一片冰晶（细长的菱形，最宽处在三成长度）：沿 ang 从 (cx, cy) 长出去，中线左边是亮面 iL、右边是暗面 iR，最外一圈是蓝边 iE；覆盖写；
// 沿斜向每半像素取一点，转了角度也不漏像素；e0 > 0 时离中心 e0 倍长度以内不描边（一簇冰晶叠在中心，里面不出蓝线）
function kite(V, A, w, h, bb, cx, cy, ang, len, wid, iL, iR, iE, al, e0) {
  if (len < 1) return;
  const ca = Math.cos(ang), sa = Math.sin(ang);
  for (let t = 0; t < len; t += 0.5) { const hw = wid * (t < 0.3 * len ? t / (0.3 * len) : (len - t) / (0.7 * len)) + 0.5;
    for (let s = -hw; s <= hw; s += 0.5) { const X = floori(cx + ca * t - sa * s), Y = floori(cy + sa * t + ca * s);
      pset(V, A, w, h, bb, X, Y, Math.abs(s) > hw - 1 && t >= e0 * len ? iE : s < 0 ? iL : iR, al); } }
}
function ksline(V, A, w, h, bb, x0, y0, x1, y1, idx, al) {
  const n = Math.max(1, ceili(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let s = 0; s <= n; s++) { const t = s / n; pset(V, A, w, h, bb, floori(x0 + (x1 - x0) * t), floori(y0 + (y1 - y0) * t), idx, al); }
}
// 平滑的值噪声：c 像素一格，格点取哈希、格内平滑插值（0~1）
function vnoise(x, y, c, sd) {
  const gx = x / c, gy = y / c, ix = floori(gx), iy = floori(gy), fx = gx - ix, fy = gy - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const n00 = h01(ix, iy, sd), n10 = h01(ix + 1, iy, sd), n01 = h01(ix, iy + 1, sd), n11 = h01(ix + 1, iy + 1, sd);
  return (n00 * (1 - sx) + n10 * sx) * (1 - sy) + (n01 * (1 - sx) + n11 * sx) * sy;
}
function psq(V, A, w, h, bb, x, y, s, idx, al) {
  for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) pput(V, A, w, h, bb, x + dx, y + dy, idx, al);
}
function kline(V, A, w, h, bb, x0, y0, x1, y1, idx, al) {
  const n = Math.max(1, ceili(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let s = 0; s <= n; s++) { const t = s / n; pput(V, A, w, h, bb, floori(x0 + (x1 - x0) * t), floori(y0 + (y1 - y0) * t), idx, al); }
}
// 一段带光边的闪电：1 像素的芯（覆盖写）+ 上下左右各一像素半透明的光边（取较大值，压不过更亮的像素）；一段段首尾相接，整道闪电是连着的
function glowline(V, A, w, h, bb, x0, y0, x1, y1, core, halo) {
  const n = Math.max(1, ceili(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let s = 0; s <= n; s++) { const t = s / n, X = floori(x0 + (x1 - x0) * t), Y = floori(y0 + (y1 - y0) * t);
    pput(V, A, w, h, bb, X + 1, Y, halo, 0.45); pput(V, A, w, h, bb, X - 1, Y, halo, 0.45); pput(V, A, w, h, bb, X, Y + 1, halo, 0.45); pput(V, A, w, h, bb, X, Y - 1, halo, 0.45);
    pset(V, A, w, h, bb, X, Y, core, 1); }
}
// 一道锯齿电弧：从 (x0, y0) 沿 ang 方向走 len 像素，每段 4~8 像素随机拐一下；前半段白、后半段淡黄；走到一半分出一根短叉。sd 换一组形状
function bolt(V, A, w, h, bb, x0, y0, ang, len, sd, F, branch) {
  let x = x0, y = y0, d = 0, i = 0;
  while (d < len && i < 24) {
    const sl = 4 + 4 * h01(sd, i, 31), an = ang + (h01(sd, i, 33) - 0.5) * 1.3;
    const nx = x + Math.cos(an) * sl, ny = y + Math.sin(an) * sl;
    kline(V, A, w, h, bb, x, y, nx, ny, F + (d < len * 0.5 ? 9 : 7), 1);
    if (branch && i === 2) bolt(V, A, w, h, bb, nx, ny, ang + (h01(sd, i, 35) < 0.5 ? -0.8 : 0.8), len * 0.4, sd * 7 + 3, F, false);
    x = nx; y = ny; d += sl; i++;
  }
}
// 霜冻、雷暴的爆炸持续多久：霜冻约 0.84 秒，雷暴约 0.57 秒
function kindLife(p) { return (p.kind === "ice" ? 0.74 : 0.5) * Math.sqrt(p.size); }
// 焦痕（落地，霜冻是一片霜、雷暴是焦黑）和碎屑：和烈焰手雷的一样，颜色跟色板走
function groundBits(V, A, w, h, bb, p, R, a, ex, ground, k, sc, LIFE, ctx, F) {
  const u = a / LIFE, rx = (34 + 26 * Math.min(1, a / 0.1)) * k, fade = 1 - smoothstep(0.6, 0.92, u), heat = Math.max(0, 1 - a / (0.4 * LIFE));
  if (fade > 0) for (let y = floori(ground) - 2; y <= floori(ground) + 1; y++) for (let x = floori(ex - rx); x <= ceili(ex + rx); x++) {
    const dx = Math.abs(x + 0.5 - ex) / rx, hz = h01(x, y, 61), edge = 1 - 0.3 * hz - (y < floori(ground) - 1 || y > floori(ground) ? 0.35 : 0);
    if (dx > edge) continue;
    if (fade < 1 && fade <= ctx.bayer[((y & 3) << 2) | (x & 3)]) continue;
    const g = heat * (1.1 - dx) - hz * 0.5;
    pput(V, A, w, h, bb, x, y, g > 0.6 ? F + 6 : g > 0.35 ? F + 4 : g > 0.15 ? F + 2 : dx < 0.5 ? C_SCORCH : C_SCORCH + 1, 1); }
  for (let j = 0; j < ND; j++) { const o = OFF_D + j * 4, life = (0.6 + 0.3 * R[o + 2]) * LIFE; if (a >= life) continue;
    const an = -PI * (0.15 + 0.7 * R[o]), v = (150 + 200 * R[o + 1]) * k, X = floori(ex + Math.cos(an) * v * a), Y = floori(ground + Math.sin(an) * v * a + 0.5 * 760 * sc * a * a);
    if (Y > ground - 2 || X < 5 || X > w - 6 || Y < 5) continue;
    pput(V, A, w, h, bb, X, Y, R[o + 3] < 0.5 ? F + 5 : C_SMOKE + 2, 1); if (R[o + 3] < 0.5) pput(V, A, w, h, bb, X + 1, Y, F + 3, 1); }
}
// 冰雾团：按平滑噪声定边的不规则雾团，由里到外浅青、青、蓝边；
// 叠在冰晶上：雾浓的地方把底下的冰晶染青（白 → 淡白、淡面 → 浅青、蓝边 → 青，染过的再染不变，几团雾叠着也一样），冰晶的棱面还看得出来；
// 雾薄的边上半透明、只取较大值。噪声跟着爆炸中心走（nx, ny），几团雾叠在一起纹理接得上；cool 0~2：一块块（按噪声）往暗一档、两档过渡（由青转蓝）
function mistLump(V, A, w, h, bb, cx, cy, r, thin, cool, k, nx, ny, ymax, ctx, F) {
  if (r < 2) return;
  const xa = Math.max(floori(cx - 1.2 * r), 2), xb = Math.min(ceili(cx + 1.2 * r), w - 3), ya = Math.max(floori(cy - 1.2 * r), 2), yb = Math.min(ceili(cy + 1.2 * r), h - 3, ymax);
  for (let y = ya; y <= yb; y++) for (let x = xa; x <= xb; x++) {
    const dx = x + 0.5 - cx, dy = y + 0.5 - cy, d = Math.sqrt(dx * dx + dy * dy) / r; if (d > 1.2) continue;
    const m = 1 - d + 0.7 * (vnoise(x - nx, y - ny, 7 * k, 140) - 0.5) - thin; if (m <= 0.05) continue;
    let i = m > 0.5 ? 6 : m > 0.28 ? 5 : 3;
    if (cool > 0) { const bz = vnoise(x - nx, y - ny, 5 * k, 170); if (cool > bz) i -= 1; if (cool - 1 > bz) i -= 1; if (i < 1) i = 1; }
    const q = y * w + x, c = floori(V[q] * NPAL) - F;
    if (m > 0.28 && A[q] > 0.5 && c >= 3) { const tc = c >= 8 ? 8 : c >= 6 ? 6 : 5; if (tc > i) i = tc; pset(V, A, w, h, bb, x, y, F + i, 1); }
    else pput(V, A, w, h, bb, x, y, F + i, m > 0.28 ? 1 : 0.55); }
}
// 第 j 团冰雾此刻的位置（相对爆炸中心、未算上升）、半径、鼓出来的程度 0~1、额外变薄多少：
// 前十二团 0~0.12 秒在冰花四周鼓出来；后四团 0.15~0.22 秒在冰花中间鼓出来；鼓出来时由小变大、往外推，之后慢慢往外飘
function mistAt(R, j, a, T, RC, k, u) {
  const o = OFF_Q + (90 + j) * 6, late = j >= 12, t0 = late ? (0.15 + 0.07 * R[o + 3]) * T : 0.12 * T * R[o + 3], gj = smoothstep(t0, t0 + 0.1 * T, a);
  const an = R[o] * TAU, dd = (late ? 0.05 + 0.3 * Math.sqrt(R[o + 1]) : 0.25 + 0.6 * Math.sqrt(R[o + 1])) * RC * (0.55 + 0.45 * gj) + 8 * k * a;
  const r = (0.17 + 0.1 * R[o + 2]) * RC * (0.5 + 0.5 * gj) * (1 + 0.25 * u);
  return [Math.cos(an) * dd, Math.sin(an) * dd * 0.85, r, gj, 0.25 * R[o + 4] * smoothstep(0.3 * T, 0.6 * T, a)];
}
// ---- 霜冻：青色光心 → 白色冰花（一簇带棱面的宽冰晶加几根长冰针，0.09~0.3 秒，一层冰雾团叠在上面）→ 冰雾由青转蓝、变薄散开，
// 冰晶碎片翻着飞散、四角星闪一闪一闪；后面垫一层深蓝的半透明雾
function blastIce(buf, p, st, a, b, ctx) {
  const R = st.R, sc = ctx.scale, k = p.size * sc, E = center(p, b, ctx), ex = E[0], air = b[1] === 1, ground = ctx.oy, w = buf.w, h = buf.h;
  const glow = p.glow, fireOn = p.show_blast, smokeOn = p.show_smoke, sm = smokeOn ? p.smoke : 0, fr = floori(a * FPS + 0.5), LIFE = kindLife(p);
  const V = buf.v, A = buf.a, bb = new Int32Array([w, h, -1, -1]), F = C_FIRE, RC = 66 * k, u = a / LIFE, T = LIFE / 0.84;
  const ey = air ? E[1] : ground - 0.5 * RC, grow = 0.75 + 0.25 * (1 - Math.exp(-10 * a)), ymax = air ? h - 3 : floori(ground);
  const env = smoothstep(0.0, 0.05, a) * (a < 0.32 * T ? 1 : Math.exp(-(a - 0.32 * T) / (0.1 * T))) * (1 - smoothstep(0.8, 1, u));
  const thin = 0.1 + 0.9 * smoothstep(0.25 * T, 0.7 * T, a), cool = 2 * smoothstep(0.25 * T, 0.55 * T, a), rise = 10 * k * a;
  if (fireOn && !air && p.scorch) groundBits(V, A, w, h, bb, p, R, a, ex, ground, k, sc, LIFE, ctx, F);
  // 雾（后层）：十二小团深蓝的半透明软雾（不规则地散开，带云絮纹理）；烟量越大越浓、留得越久
  if (smokeOn) { const amp = Math.min(1, 0.32 + 0.15 * sm), hz = smoothstep(0.02, 0.08, a) * (1 - smoothstep(0.4 + 0.08 * sm, 0.95, u));
    if (hz > 0) for (let j = 0; j < 12; j++) { const o = OFF_Q + (22 + j) * 6, an = R[o] * TAU, dd = Math.sqrt(R[o + 1]) * 0.75 * RC * grow;
      tpuff(V, A, w, h, bb, ex + Math.cos(an) * dd, ey + Math.sin(an) * dd * 0.85 - rise, (0.22 + 0.2 * R[o + 2]) * RC * grow, C_SMOKE + (j % 3 === 0 ? 4 : 3), amp * hz * (0.7 + 0.3 * R[o + 3]), 0.45, 90 + j, ymax); } }
  if (fireOn) {
    // 冰花：十四片宽窄不一的冰晶 + 三根细长的冰针从中心向外开，中心一团白；亮面白、暗面淡蓝、外圈蓝边，一片压一片；
    // 0.09 秒起长出来，0.18 秒起分三档变暗（白 → 淡蓝 → 青，慢慢被冰雾吞掉）、稍稍缩回，0.3 秒碎掉
    if (p.flash && a > 0.08 * T && a < 0.3 * T) {
      const gr = smoothstep(0.08 * T, 0.13 * T, a), fq = smoothstep(0.18 * T, 0.3 * T, a), stg = floori(2.99 * fq), sh = 1 - 0.18 * fq;
      const iL = F + 9 - stg, iR = F + 7 - stg, iE = F + 4 - stg;
      for (let j = 0; j < 14; j++) { const o = OFF_Q + (60 + j) * 6, an = (j + 0.7 * R[o]) / 14 * TAU, Ls = (0.35 + 0.55 * R[o + 1]) * RC * gr * sh;
        kite(V, A, w, h, bb, ex, ey, an, Ls, Math.max(2, Ls * (0.1 + 0.16 * R[o + 2])), iL, iR, iE, 1, 0.3); }
      for (let j = 0; j < 3; j++) { const o = OFF_Q + (86 + j) * 6, an = (j + R[o]) / 3 * TAU, Ls = (0.7 + 0.25 * R[o + 1]) * RC * gr * sh;
        kite(V, A, w, h, bb, ex, ey, an, Ls, Math.max(1.5, Ls * 0.05), iL, iR, iE, 1, 0.3); }
      const rh = 0.13 * RC * gr * sh;
      for (let y = floori(ey - rh) - 1; y <= ceili(ey + rh) + 1; y++) for (let x = floori(ex - rh) - 1; x <= ceili(ex + rh) + 1; x++) {
        const dx = x + 0.5 - ex, dy = y + 0.5 - ey; if (Math.sqrt(dx * dx + dy * dy) < rh * (0.8 + 0.4 * h01(x, y, 151))) pset(V, A, w, h, bb, x, y, iL, 1); }
    }
    // 小冰花：十朵六瓣的小冰晶在雾里随机的时刻开出来、慢慢转，0.25 秒后缩回去
    for (let j = 0; j < 10; j++) { const o = OFF_Q + (76 + j) * 6, t0 = (0.14 + 0.3 * R[o + 2]) * T, tl = 0.25 * T; if (a < t0 || a > t0 + tl) continue;
      const q = (a - t0) / tl, an = R[o] * TAU, dd = (0.3 + 0.65 * Math.sqrt(R[o + 1])) * RC, X = ex + Math.cos(an) * dd, Y = ey + Math.sin(an) * dd * 0.85;
      if (X < 10 || X > w - 11 || Y < 10 || Y > (air ? h - 11 : ground - 4)) continue;
      const rf = (4 + 4 * R[o + 3]) * k * Math.sin(Math.min(1, q * 1.6) * PI * 0.5) * (1 - smoothstep(0.7, 1, q)), rot = R[o + 4] * TAU + q * 1.2;
      for (let m = 0; m < 6; m++) kite(V, A, w, h, bb, X, Y, rot + m * TAU / 6, rf, Math.max(1, rf * 0.3), F + 8, F + 7, F + 4, 1, 0); }
    // 冰雾团（前层）：十六团青色冰雾，十二团 0~0.12 秒在冰花四周鼓出来，四团 0.15~0.22 秒罩到冰花中间（冰花正在变暗，被雾染青）；往外飘、往上升，0.25 秒起变薄、由青转蓝
    if (thin < 0.9) for (let j = 0; j < 16; j++) { const L = mistAt(R, j, a, T, RC, k, u); if (L[3] <= 0) continue;
      mistLump(V, A, w, h, bb, ex + L[0], ey + L[1] - rise, L[2], thin + L[4], cool, k, ex, ey - rise, ymax, ctx, F); }
    // 冰晶碎片：一颗颗小菱形冰晶（亮面、淡面、蓝边），0.1 秒起从冰花边上往外飞、慢下来、翻着落，寿命不超过爆炸
    for (let j = 0; j < p.sparks; j++) { const o = OFF_K + j * 4, t0 = 0.08 * T + 0.06 * T * R[o + 3], t1 = (0.4 + 0.45 * R[o + 2]) * LIFE; if (a < t0 || a > t1) continue;
      const q = (a - t0) / (t1 - t0), an = R[o] * TAU, v = (70 + 170 * R[o + 1]) * k, bt = a - t0, e = Math.exp(-3 * bt), dd = (0.4 + 0.25 * Math.sqrt(R[o + 1])) * RC + v * (1 - e) / 3;
      const x = ex + Math.cos(an) * dd, y = ey + Math.sin(an) * dd * 0.85 + 80 * sc * bt * bt;
      if (x < 6 || x > w - 7 || y < 6 || y > (air ? h - 7 : ground - 2)) continue;
      const rot = R[o + 2] * TAU + bt * (5 + 7 * R[o + 3]), L = (1.8 + 1.4 * R[o + 3]) * k * (q > 0.75 ? 0.6 : 1), ux = Math.cos(rot), uy = Math.sin(rot), big = R[o + 3] > 0.35;
      kite(V, A, w, h, bb, x - ux * L, y - uy * L, rot, 2 * L, big ? 1.6 * k : 1.1 * k, F + (q < 0.6 ? 9 : 8), F + 7, F + 4, 1, 0); }
    // 四角星闪：一颗颗白色十字星（中心白、四臂淡蓝、外面一团光），在雾里随机的时刻亮 0.12 秒
    for (let j = 0; j < p.shrapnel; j++) { const o = OFF_S + j * 3, t0 = (0.12 + 0.42 * R[o + 2]) * T, tl = 0.12 * T; if (a < t0 || a > t0 + tl) continue;
      const q = (a - t0) / tl, an = R[o] * TAU, dd = Math.sqrt(R[o + 1]) * 0.95 * RC, X = floori(ex + Math.cos(an) * dd), Y = floori(ey + Math.sin(an) * dd * 0.85);
      if (X < 8 || X > w - 9 || Y < 8 || Y > (air ? h - 9 : ground - 3)) continue;
      const pk = Math.sin(q * PI), m = floori((2 + 4 * pk) * Math.min(1.4, k));
      pput(V, A, w, h, bb, X, Y, F + 9, 1); pput(V, A, w, h, bb, X + 1, Y, F + 9, 1); pput(V, A, w, h, bb, X, Y + 1, F + 9, 1); pput(V, A, w, h, bb, X - 1, Y, F + 8, 1); pput(V, A, w, h, bb, X, Y - 1, F + 8, 1);
      for (let s = 2; s <= m; s++) { const ci = F + (s < m - 1 ? 8 : 7); pput(V, A, w, h, bb, X + s, Y, ci, 1); pput(V, A, w, h, bb, X - s, Y, ci, 1); pput(V, A, w, h, bb, X, Y + s, ci, 1); pput(V, A, w, h, bb, X, Y - s, ci, 1); }
      bglow(buf, X + 0.5, Y + 0.5, (4 + 1.5 * m) * k, 0.8 * pk * glow, TONE(F + 7.5)); }
  }
  if (bb[2] >= bb[0]) buf.touch(bb[0], bb[1], bb[2], bb[3]);
  if (!fireOn) return;
  // 光：一开始青色的光心；「爆光」开着时 0.04~0.14 秒一下青色光往外撑；冰晶爆光那段一团淡白光；
  // 二十团青蓝光叠成一块块不规则的光云，每团冰雾上再罩一团青光（冰雾发光），中心垫一层青光，之后由青转蓝、变暗；外面一层蓝色的大光晕
  if (p.flash && a < 0.1 * T) bglow(buf, ex, ey, (0.4 + 0.3 * a / (0.1 * T)) * RC, 1.3 * glow, TONE(F + 6));
  if (p.ring && a > 0.03 * T && a < 0.15 * T) { const bz = smoothstep(0.03 * T, 0.06 * T, a) * (1 - smoothstep(0.09 * T, 0.15 * T, a)); bglow(buf, ex, ey, (0.6 + 4 * (a - 0.03 * T)) * RC, 0.9 * bz * glow, TONE(F + 5)); }
  if (p.flash && a > 0.08 * T && a < 0.3 * T) { const fz = smoothstep(0.08 * T, 0.12 * T, a) * (1 - smoothstep(0.2 * T, 0.3 * T, a)); bglow(buf, ex, ey, 0.9 * RC, 0.3 * fz * glow, TONE(F + 9)); }
  const pz = p.flash ? smoothstep(0.08 * T, 0.12 * T, a) * (1 - smoothstep(0.24 * T, 0.32 * T, a)) : 0, ev = env * (1 - 0.5 * pz);
  if (env > 0.004) { const shift = 1.8 * smoothstep(0.2, 0.65, u);
    for (let j = 0; j < 20; j++) { const o = OFF_Q + j * 6, an = R[o] * TAU, dd = Math.sqrt(R[o + 1]) * 0.75 * RC * grow, hi = R[o + 3] < 0.25;
      bglow(buf, ex + Math.cos(an) * dd, ey + Math.sin(an) * dd * 0.85 - 8 * k * a, (0.18 + 0.22 * R[o + 2]) * RC * grow, (hi ? 0.9 : 0.55) * (0.4 + 0.6 * R[o + 4]) * ev * glow, TONE(F + (hi ? 7.6 : 6) - shift)); }
    for (let j = 0; j < 16; j++) { const L = mistAt(R, j, a, T, RC, k, u); if (L[3] <= 0) continue;
      bglow(buf, ex + L[0], ey + L[1] - rise, 1.5 * L[2], 0.35 * L[3] * (1 - thin) * glow, TONE(F + 6 - 0.6 * cool)); }
    bglow(buf, ex, ey - 5 * k * a, 0.7 * RC * grow, 0.4 * ev * glow, TONE(F + 6 - 0.8 * shift));
    bglow(buf, ex, ey - 5 * k * a, 1.2 * RC * grow, 0.35 * env * glow, TONE(F + 4.4 - 0.5 * shift)); }
  if (!air && env > 0.01) bglow(buf, ex, ground - 2 * sc, 1.0 * RC, 0.3 * env * glow, TONE(F + 6), 0.2);
}
// ---- 雷暴：一团半透明的金黄光，叠一层白里透蓝的亮团：
// 0~0.1 秒一小团白光芯往外放细光线 → 一团分层的亮球（白芯、奶白、淡黄、金、暗金边，由一大四小五团叠成、边缘云絮状），
// 十六道闪电从中心往外打、一笔连到底；0.12 秒起中心透出一块带电纹的蓝，四小团往外分开；0.24 秒起由白黄转淡青、往里收；
// 淡蓝的碎晶往外飘，后面闪着发光的黄色小电点
function blastLight(buf, p, st, a, b, ctx) {
  const R = st.R, sc = ctx.scale, k = p.size * sc, E = center(p, b, ctx), ex = E[0], air = b[1] === 1, ground = ctx.oy, w = buf.w, h = buf.h;
  const glow = p.glow, fireOn = p.show_blast, smokeOn = p.show_smoke, sm = smokeOn ? p.smoke : 0, fr = floori(a * FPS + 0.5), LIFE = kindLife(p);
  const V = buf.v, A = buf.a, bb = new Int32Array([w, h, -1, -1]), F = C_FIRE, RC = 72 * k, u = a / LIFE, T = LIFE / 0.57, f2 = fr >> 1;
  const ey = air ? E[1] : ground - 0.5 * RC, ymax = air ? h - 3 : floori(ground);
  const env = smoothstep(0.0, 0.05 * T, a) * (a < 0.3 * T ? 1 : Math.exp(-(a - 0.3 * T) / (0.09 * T))) * (1 - smoothstep(0.85, 0.95, u));
  const gw = 0.55 + 0.45 * smoothstep(0.02 * T, 0.1 * T, a), sep = smoothstep(0.1 * T, 0.45 * T, a), cool = smoothstep(0.24 * T, 0.4 * T, a);
  const RB = 0.78 * RC * gw * (1 + 0.25 * sep);
  if (fireOn && !air && p.scorch) groundBits(V, A, w, h, bb, p, R, a, ex, ground, k, sc, LIFE, ctx, F);
  // 烟：0.3 秒起十小团灰青色的半透明软雾（不规则地散开，带云絮纹理），和光一起淡掉；光和烟在爆炸时长的 95% 前散完，最后一帧是空的
  if (smokeOn) { const amp = Math.min(1, 0.3 + 0.15 * sm), hz = smoothstep(0.28 * T, 0.4 * T, a) * (1 - smoothstep(0.66 + 0.05 * sm, 0.94, u));
    if (hz > 0) for (let j = 0; j < 10; j++) { const o = OFF_Q + (22 + j) * 6, an = R[o] * TAU, dd = Math.sqrt(R[o + 1]) * 0.5 * RC;
      tpuff(V, A, w, h, bb, ex + Math.cos(an) * dd, ey + Math.sin(an) * dd * 0.85 - 16 * k * a, (0.2 + 0.16 * R[o + 2]) * RC, C_SMOKE + (j % 3 === 0 ? 5 : 4), amp * hz * (0.6 + 0.4 * R[o + 3]), 0.3, 70 + j, ymax); } }
  if (fireOn) {
    // 亮球：一大团（中心，往后缩小）加四小团（往外分开）叠成，按平滑噪声定边（每两帧换一下纹理）；
    // 由里到外白、奶白、淡黄、金（最外一圈半透明）；中间那块蓝：淡蓝底上爬着深蓝的电纹；转冷时一块块（按大格子的噪声）换成奶白、淡青、浅蓝，0.3 秒起往里收掉（最后 0.06 秒收得更快，0.53 秒前收干净）
    if (a > 0.02 * T && a < 0.56 * T) {
      const ero = smoothstep(0.3 * T, 0.53 * T, a) + 0.4 * smoothstep(0.47 * T, 0.53 * T, a), dim = a > 0.42 * T ? 1 : 0, hole = smoothstep(0.12 * T, 0.22 * T, a) * (1 - smoothstep(0.4 * T, 0.5 * T, a));
      const r0 = 0.52 * RC * gw * (1 - 0.4 * sep), lx = [ex, 0, 0, 0, 0], ly = [ey, 0, 0, 0, 0], lr = [r0, 0, 0, 0, 0];
      let xa = ex - r0, xb = ex + r0, ya = ey - r0, yb = ey + r0;
      for (let j = 1; j < 5; j++) { const o = OFF_Q + (36 + j) * 6, an = (j + 0.5 * R[o]) / 4 * TAU, dl = (0.12 + 0.3 * sep) * RC * (0.8 + 0.4 * R[o + 1]);
        lx[j] = ex + Math.cos(an) * dl; ly[j] = ey + Math.sin(an) * dl * 0.9; lr[j] = (0.36 + 0.1 * R[o + 2]) * RC * gw;
        xa = Math.min(xa, lx[j] - lr[j]); xb = Math.max(xb, lx[j] + lr[j]); ya = Math.min(ya, ly[j] - lr[j]); yb = Math.max(yb, ly[j] + lr[j]); }
      const X0 = Math.max(floori(xa - 0.25 * RC), 2), X1 = Math.min(ceili(xb + 0.25 * RC), w - 3), Y0 = Math.max(floori(ya - 0.25 * RC), 2), Y1 = Math.min(ceili(yb + 0.25 * RC), h - 3, ymax);
      for (let y = Y0; y <= Y1; y++) for (let x = X0; x <= X1; x++) {
        let e = -1;
        for (let j = 0; j < 5; j++) { const dx = x + 0.5 - lx[j], dy = (y + 0.5 - ly[j]) / 0.92, q = 1 - Math.sqrt(dx * dx + dy * dy) / lr[j]; if (q > e) e = q; }
        const nx = x - ex, ny = y - ey;
        e += 0.45 * (vnoise(nx, ny, 6 * k, 300 + f2) - 0.5) - ero; if (e <= 0) continue;
        let ih = e > 0.55 ? 9 : e > 0.36 ? 8 : e > 0.2 ? 7 : 6, ic = dim > 0 ? (e > 0.35 ? 4 : 3) : e > 0.42 ? 8 : e > 0.24 ? 4 : 3;
        if (hole > 0 && e > 0.2) { const dc = Math.sqrt(nx * nx + ny * ny) / (0.3 * RC), bz = hole * (1 - dc) + 0.4 * (vnoise(nx, ny, 5 * k, 330 + f2) - 0.5);
          if (bz > 0.2) { const rg = Math.abs(vnoise(nx, ny, 4 * k, 360 + f2) - 0.5); ih = rg < 0.05 ? 2 : bz > 0.4 ? 3 : 4; ic = ih; } }
        const cz = cool > 0 && cool > vnoise(nx, ny, 9 * k, 390), ii = cz ? ic : ih;
        pset(V, A, w, h, bb, x, y, F + ii, !cz && e <= 0.09 ? 0.55 : 1); }
    }
    // 初闪（「爆光」开着时）：0~0.1 秒，十四道白、淡蓝的细光线从光芯往外放
    if (p.ring && a < 0.1 * T) { const q = a / (0.1 * T), rc = (0.2 + 0.25 * q) * RC, ext = Math.sin(Math.min(1, q * 1.5) * PI * 0.5);
      for (let j = 0; j < 14; j++) { const an = (j + 0.8 * h01(j, f2, 81)) / 14 * TAU, r1 = rc + (0.12 + 0.22 * h01(j, f2, 83)) * RC * ext;
        kline(V, A, w, h, bb, ex + Math.cos(an) * rc * 0.5, ey + Math.sin(an) * rc * 0.5, ex + Math.cos(an) * r1, ey + Math.sin(an) * r1, F + (j % 3 === 0 ? 4 : 8), 1); } }
    // 闪电：十六道闪电从亮球中心往外打，一笔连到底——从中间那块蓝的边上起，每段 2~3.5 像素、锯齿拐弯（偏离放射方向不超过 50°），穿过金边伸到球外一点；
    // 芯是 1 像素的白、外面包一圈半透明的金光（白芯里看不出来，到奶白、淡黄、金边上和球外才露出来）；一半在半路分出一根短叉。
    // 十六道的主方向固定（整团闪电的样子稳定），路径每两帧重新抖一次；0.38 秒起一道道少下去；转冷后芯变淡黄、金光变暗金
    if (p.flash && a > 0.03 * T && a < 0.52 * T) {
      const nb = floori(16 * (1 - smoothstep(0.38 * T, 0.52 * T, a)) + 0.5), reach = smoothstep(0.03 * T, 0.09 * T, a);
      const core = F + (cool > 0.5 ? 7 : 9), halo = F + (cool > 0.5 ? 5 : 6);
      for (let j = 0; j < nb; j++) {
        const base = (j + 0.8 * h01(j, 7, 91)) / 16 * TAU, rEnd = (0.75 + 0.4 * h01(j, f2, 93)) * RB * reach, fork = 3 + (j % 3) * 2;
        let x = ex + Math.cos(base) * 0.3 * RB, y = ey + Math.sin(base) * 0.3 * RB * 0.92, dev = 0, s = 0;
        while (s < 40) {
          const qx = x - ex, qy = (y - ey) / 0.92; if (Math.sqrt(qx * qx + qy * qy) >= rEnd) break;
          dev = Math.max(-0.9, Math.min(0.9, 0.3 * dev + 1.5 * (h01(j * 41 + s, f2, 95) - 0.5)));
          const st = (2 + 1.5 * h01(j * 41 + s, f2, 97)) * k, d = base + dev, nx = x + Math.cos(d) * st, ny = y + Math.sin(d) * st * 0.92;
          glowline(V, A, w, h, bb, x, y, nx, ny, core, halo);
          if (s === fork && (j & 1) === 0) {
            let bx = nx, by = ny, bd = dev + (h01(j, f2, 99) < 0.5 ? -0.75 : 0.75);
            for (let t2 = 0; t2 < 5; t2++) { bd = 0.6 * bd + 0.9 * (h01(j * 43 + t2, f2, 101) - 0.5) + (bd > 0 ? 0.2 : -0.2);
              const bs = (2.5 + 1.5 * h01(j * 43 + t2, f2, 103)) * k, cx = bx + Math.cos(base + bd) * bs, cy = by + Math.sin(base + bd) * bs * 0.92;
              glowline(V, A, w, h, bb, bx, by, cx, cy, core, halo); bx = cx; by = cy; } }
          x = nx; y = ny; s++;
        }
      }
    }
    // 碎晶：一片片淡蓝的小碎晶（亮面、暗面、边）往外崩、慢下来、翻着飘，留到最后
    for (let j = 0; j < p.shrapnel; j += 2) { const o = OFF_S + j * 3, t0 = 0.05 * T, life = (0.33 + 0.19 * R[o + 2]) * T; if (a < t0 || a >= life) continue;
      const bt = a - t0, an = R[o] * TAU, v = (160 + 200 * R[o + 1]) * k, dd = (0.3 + 0.2 * R[o + 1]) * RC + v * (1 - Math.exp(-4 * bt)) / 4;
      const X = ex + Math.cos(an) * dd, Y = ey + Math.sin(an) * dd * 0.9 + 40 * sc * bt * bt;
      if (X < 6 || X > w - 7 || Y < 6 || Y > (air ? h - 7 : ground - 2)) continue;
      const rot = R[o + 2] * TAU + bt * 6, L = (1.2 + 2 * R[o + 2] * R[o + 2]) * k, ux = Math.cos(rot), uy = Math.sin(rot), q = bt / (life - t0);
      kite(V, A, w, h, bb, X - ux * L, Y - uy * L, rot, 2 * L, 1.1 * k, F + (q < 0.6 ? 4 : 3), F + (q < 0.6 ? 3 : 2), F + (q < 0.6 ? 3 : 2), 1, 0); }
    // 黄色电点：一颗颗发光的小黄点（芯 1 像素、四周一圈淡黄），0.2 秒起在随机的时刻、随机的地方亮两三帧
    for (let j = 0; j < p.sparks; j++) { const o = OFF_K + j * 4, t0 = (0.2 + 0.32 * R[o + 2]) * T; if (a < t0 || a > t0 + 2.5 / FPS || a > 0.54 * T) continue;
      const an = R[o] * TAU, dd = (0.2 + 0.7 * Math.sqrt(R[o + 1])) * RC, X = floori(ex + Math.cos(an) * dd), Y = floori(ey + Math.sin(an) * dd * 0.85);
      if (X < 6 || X > w - 7 || Y < 6 || Y > (air ? h - 7 : ground - 3)) continue;
      pput(V, A, w, h, bb, X, Y, F + 9, 1);
      if (R[o + 3] > 0.5) { pset(V, A, w, h, bb, X + 1, Y, F + 7, 1); pset(V, A, w, h, bb, X - 1, Y, F + 7, 1); pset(V, A, w, h, bb, X, Y + 1, F + 7, 1); pset(V, A, w, h, bb, X, Y - 1, F + 7, 1); }
      bglow(buf, X + 0.5, Y + 0.5, 4 * k, 0.5 * glow, TONE(F + 6.5)); }
  }
  if (bb[2] >= bb[0]) buf.touch(bb[0], bb[1], bb[2], bb[3]);
  if (!fireOn) return;
  // 光：一开始一小团白光；亮球外一圈金黄的光，球心一层奶白光，四小团上各一点；
  // 转冷时换成一层淡青的光，四小团上各一点奶白光；没有外圈的光罩
  if (p.flash && a < 0.08 * T) bglow(buf, ex, ey, (0.35 + 0.3 * a / (0.08 * T)) * RC, 1.1 * glow, TONE(F + 9));
  if (env > 0.004) { const hot = env * (1 - cool);
    if (hot > 0.004) { bglow(buf, ex, ey, 1.1 * RB, 0.22 * hot * glow, TONE(F + 6)); bglow(buf, ex, ey, 0.95 * RB, 0.22 * hot * glow, TONE(F + 7)); bglow(buf, ex, ey, 0.5 * RB, 0.18 * hot * glow, TONE(F + 8)); }
    if (cool > 0) { bglow(buf, ex, ey - 6 * k * a, 0.95 * RB, 0.5 * env * cool * glow, TONE(F + 4));
      for (let j = 1; j < 5; j++) { const o = OFF_Q + (36 + j) * 6, an = (j + 0.5 * R[o]) / 4 * TAU, dl = (0.12 + 0.3 * sep) * RC * (0.8 + 0.4 * R[o + 1]);
        bglow(buf, ex + Math.cos(an) * dl, ey + Math.sin(an) * dl * 0.9, 0.3 * RC, 0.35 * env * cool * glow, TONE(F + 8)); } } }
  if (!air && env > 0.01) bglow(buf, ex, ground - 2 * sc, 1.0 * RC, 0.3 * env * glow, TONE(F + 6), 0.2);
}


export default { ...schema, prepare, render };
export { burstAt, flight, blastLife };
