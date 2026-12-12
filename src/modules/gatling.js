// Gatling module. Single layer that draws the whole move; colors come from one palette ramp.
// Ported line by line from the original engine module; numbers stay double precision except where
// the original used single-precision arrays (Float32Array here). Random tables use the module's own xorshift32.
import schema from "../schema/gatling.js?v=b4d6b2eef7";
// Techniques follow pixelfx and Sprite Fusion's open-source effects (both MIT); see NOTICE.md.

const f32 = Math.fround;
const FPS = 30, NPAL = 39, EMPTY = 255;
const C_OUT = 6, C_STEEL = 7, C_ACC = 17, C_HOT = 19, C_MOTE = 26, C_BORE = 27, C_BRASS = 28, C_FIRE = 31;
const TONE = (c) => c / (NPAL - 1);
const RW = 152, RH = 46, PIV_RX = 10, PIV_RY = 21, MUZ_RX = 145, MUZ_RY = 20, PORT_RX = 62, PORT_RY = 9;
const PIV_CX = 19, PIV_CY = -45, BAR_Y = 20, BAR_R = 6.0, BAR_RB = 2.4, BAR_X0 = 80, BAR_X1 = 142;
const SWING_T = [0.07, 0.10, 0.1667, 0.20, 0.2667, 0.30, 0.3333, 0.3667, 0.40];
const SWING_A = [-108, -102, -96, -60, -54, -4, 3, -1, 0];
const SWING_PX = [-3.4, -2.6, -1.8, 24.2, 25.5, 17.7, 19.3, 18.9, 19.0];
const SWING_PY = [-64.0, -68.2, -70.5, -79.0, -82.0, -48.2, -45.6, -44.8, -45.0];
const BLINK = [0.0, 0.10, 0.22, 0.38, 0.60, 0.90];
const BAYER4 = new Float32Array([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16));
const PI = Math.PI, TAU = Math.PI * 2;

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

// ---------------------------------------------------------------- 模块：准备
const shotCount = (p) => Math.max(1, floori(p.fire_time * p.rate + 0.0001));
function prepare(p, ctx) {
  const st = {};
  let rs = (ctx.seed ^ 0x9e3779b9) >>> 0; if (rs === 0) rs = 1;
  for (let i = 0; i < 8; i++) rs = xs(rs);
  const n = shotCount(p); st.n = n;
  const need = n * 160 + 400, R = new Float64Array(need);
  for (let i = 0; i < need; i++) { rs = xs(rs); R[i] = rs / 4294967296; }
  const fl = p.flash, style = p.flash_style;
  const jit = [], hj = [], lobes = [], nlobe = [], fsp = [], star = [], isp = [], casing = [], smk = [], fk = [];
  for (let k = 0; k < n; k++) {
    const base = k * 160; let ri = base;
    jit.push((R[ri] * 2 - 1) * p.spread); hj.push(-1 + 5 * R[ri + 1]); ri += 2;
    const round = style === "alt" ? k % 2 === 1 : style === "round";
    const S = fl * 1.9 * (0.95 + 0.25 * R[ri]); ri += 1;
    const L = [];
    L.push(0.5, -0.08 + 0.16 * R[ri], (5.5 + 2.5 * R[ri + 1]) * S * (round ? 1.9 : 2.4), (2.1 + 0.5 * R[ri + 2]) * S * (round ? 3.4 : 2.5), 0.35); ri += 3;
    L.push(2.0, -0.07 + 0.14 * R[ri], (round ? 9 + 5 * R[ri + 1] : 16 + 10 * R[ri + 1]) * S, (1 + 0.3 * R[ri + 2]) * S, 0.245); ri += 3;
    for (let side = 0; side < 2; side++) {
      const sg = side === 0 ? -1 : 1;
      const specs = [[0.3, 0.5, round ? 8 : 6, 5, 1.1, 0.4, 0.85], [1.15, 0.55, round ? 7 : 4, round ? 4 : 3.5, 1.0, 0.3, 0.6], [2.0, 0.7, round ? 4 : 2.5, round ? 2 : 2.5, 1.0, 0.0, 0.7]];
      for (const sp of specs) {
        const on = R[ri] < sp[6], ang = sg * (sp[0] + sp[1] * R[ri + 1]), ln = (sp[2] + sp[3] * R[ri + 2]) * S, wd = (sp[4] + sp[5] * R[ri + 3]) * S, off = 0.5 + 1.5 * R[ri + 4];
        ri += 5; if (on) L.push(off, ang, ln, wd, 0.175);
      }
    }
    const cnt = L.length / 5; nlobe.push(cnt);
    for (let j = 0; j < 9; j++) for (let c = 0; c < 5; c++) lobes.push(j < cnt ? L[j * 5 + c] : 0);
    ri = base + 50;
    for (let j = 0; j < 4; j++) { fsp.push(-0.3 + 0.6 * R[ri], (170 + 210 * R[ri + 1]) * 1.4 * (j > 2 ? 0.5 : 1), (0.05 + 0.11 * R[ri + 2]) * (j > 2 ? 1.8 : 1)); ri += 3; }
    for (let j = 0; j < 7; j++) { const an = PI - 0.08 + (R[ri] * 2 - 1) * 1.1; let ln2 = (7 + 3.5 * R[ri + 1]) * 3; if (Math.cos(an - PI) < -0.2) ln2 *= 0.3; star.push(an, ln2, (1.6 + 0.5 * R[ri + 2]) * 1.3); ri += 3; }
    for (let j = 0; j < 8; j++) { isp.push(PI - 0.08 + (R[ri] * 2 - 1) * 0.8, (170 + 280 * R[ri + 1]) * 1.2, 0.12 + 0.18 * R[ri + 2]); ri += 3; }
    casing.push(-85 + 55 * R[ri], -270 + 80 * R[ri + 1], (R[ri + 2] < 0.5 ? 1 : -1) * (20 + 12 * R[ri + 3]), TAU * R[ri + 4], 10 * R[ri + 5]); ri += 6;
    for (let j = 0; j < 3; j++) { const port = j === 2;
      smk.push((port ? -12 + 18 * R[ri] : (45 + 55 * R[ri]) * (1 - j * 0.4)) * 1.6, -(port ? 14 + 12 * R[ri + 1] : 4 + 12 * R[ri + 1]) * 1.6, 1.5 + 0.7 * R[ri + 2], (3 + 4 * R[ri + 3]) * 1.6, (9 + 7 * R[ri + 4]) * 1.6, TAU * R[ri + 5]); ri += 6; }
    // 火光边上崩出去的火星点：方向（偏前）、速度、从主叶多远的地方出来
    for (let j = 0; j < 6; j++) { fk.push((R[ri] * 2 - 1) * 0.55, 140 + 160 * R[ri + 1], 0.55 + 0.5 * R[ri + 2]); ri += 3; }
  }
  st.jit = new Float32Array(jit); st.hj = new Float32Array(hj); st.lobes = new Float32Array(lobes); st.nlobe = nlobe;
  st.fsp = new Float32Array(fsp); st.star = new Float32Array(star); st.isp = new Float32Array(isp); st.casing = new Float32Array(casing); st.smk = new Float32Array(smk); st.fk = new Float32Array(fk);
  let ri = n * 160; const hsm = [];
  for (let j = 0; j < 40; j++) { hsm.push(-10 + 25 * R[ri], -(12 + 14 * R[ri + 1]), 1 + 0.5 * R[ri + 2], 10 + 10 * R[ri + 3], TAU * R[ri + 4]); ri += 5; }
  st.hsm = new Float32Array(hsm);
  const mote = [];
  for (let j = 0; j < 40; j++) { mote.push(4 + 140 * R[ri], 4 + 36 * R[ri + 1], -30 + 18 * R[ri + 2]); ri += 3; }
  st.mote = new Float32Array(mote);
  if (p.show_gun) buildGun(st, p.barrels);
  return st;
}

// ---------------------------------------------------------------- 枪身像素图（黑紫枪钢、逐像素颗粒、按受光上色、断续的冷白高光线）
// 每个部件先算受光 L（0 = 最暗，1 = 高光），再按 L 取枪钢 10 阶里的一阶；取阶时加一点按像素位置的哈希抖动，
// 相邻两阶在边界上犬牙交错，这就是颗粒感（哈希在像素图坐标里，转动时颗粒跟着枪走，不会闪）。
function put(g, x, y, c) { if (x >= 0 && y >= 0 && x < RW && y < RH) g[y * RW + x] = c; }
function steel(L, x, y, grain, salt) {
  let i = floori(L * 9 + (h01(x, y, salt) - 0.5) * grain + 0.5);
  if (i < 0) i = 0; else if (i > 9) i = 9;
  return C_STEEL + i;
}
function sput(g, x, y, L, grain, salt) { if (x >= 0 && y >= 0 && x < RW && y < RH) g[y * RW + x] = steel(L, x, y, grain, salt); }
// 圆柱的受光：光从上前方来（0, -0.55, 0.835），漫反射平方压暗部，底边一点反光
function cylLight(n) {
  const nz = Math.sqrt(Math.max(0, 1 - n * n)), dif = Math.max(0, -0.55 * n + 0.835 * nz);
  return 0.05 + 0.6 * dif * dif + (n > 0.62 ? 0.1 : 0);
}
// 横放的圆柱：kL 压暗（后面的管子）；spec = 一行断续的冷白高光线
function hcyl(g, x0, x1, yc, r, kL, grain, salt, spec) {
  for (let y = floori(yc - r); y <= ceili(yc + r); y++) {
    const n = (y + 0.5 - yc) / r; if (Math.abs(n) > 1) continue;
    const L0 = cylLight(n) * kL, hi = spec && n >= -0.62 && n < -0.62 + 1 / r;
    for (let x = x0; x <= x1; x++) sput(g, x, y, hi && h01(x, y, salt + 1) > 0.06 ? 0.98 * kL + 0.02 : L0, grain, salt);
  }
}
// 竖放的圆柱（光从左来）
function vcyl(g, y0, y1, xc, r, kL, grain, salt) {
  for (let x = floori(xc - r); x <= ceili(xc + r); x++) {
    const n = (x + 0.5 - xc) / r; if (Math.abs(n) > 1) continue;
    const nz = Math.sqrt(Math.max(0, 1 - n * n)), dif = Math.max(0, -0.6 * n + 0.8 * nz), L0 = (0.05 + 0.6 * dif * dif) * kL;
    for (let y = y0; y <= y1; y++) sput(g, x, y, L0, grain, salt);
  }
}
// 钢板块：切角；顶边一道亮边（偶尔崩一个口）、下一行次亮；正面从上到下变暗；左边略亮、右边和底边暗
function slab(g, x0, y0, x1, y1, cut, Lt, Lb, grain, salt) {
  const mid = (y0 + y1) / 2;
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    const dx = Math.min(x - x0, x1 - x), dy = Math.min(y - y0, y1 - y); if (dx + dy < cut) continue;
    let L = Lt + (Lb - Lt) * (y - y0) / Math.max(1, y1 - y0);
    if (y === y0 || (dx + dy === cut && y < mid)) L = h01(x, y, salt + 2) < 0.82 ? 0.9 : 0.55;
    else if (y === y1) L = 0.0;
    else if (y === y0 + 1) L += 0.2;
    else if (y === y1 - 1) L *= 0.55;
    else if (x === x0 || dx + dy === cut) L += 0.16;
    else if (x === x1) L *= 0.5;
    sput(g, x, y, L, grain, salt);
  }
}
// 压沟：暗线 + 下（右）边一道亮线
function seamH(g, x0, x1, y, salt) { for (let x = x0; x <= x1; x++) { sput(g, x, y, 0.0, 0.6, salt); sput(g, x, y + 1, 0.5, 0.9, salt); } }
function seamV(g, x, y0, y1, salt) { for (let y = y0; y <= y1; y++) { sput(g, x, y, 0.0, 0.6, salt); sput(g, x + 1, y, 0.45, 0.9, salt); } }
function rivet(g, x, y) { put(g, x, y, C_STEEL + 8); put(g, x + 1, y, C_STEEL + 5); put(g, x, y + 1, C_STEEL + 4); put(g, x + 1, y + 1, C_STEEL); }
// 内凹的紫色涂装板：上、左内边落影，下、右内边受光；板面两阶紫色按上亮下暗加哈希抖着铺；左上一道斜反光
function inset(g, x0, y0, x1, y1, salt) {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
    let c;
    if (y === y0 || x === x0) c = steel(0.0, x, y, 0.5, salt);
    else if (y === y1 || x === x1) c = steel(0.6, x, y, 0.8, salt);
    else {
      const d = (x - x0) + (y - y0) * 2;
      if (d > 4 && d < 8) c = steel(0.72, x, y, 1.0, salt);
      else c = y - y0 <= 2 && h01(x, y, salt + 3) > 0.15 ? C_ACC + 1 : (h01(x, y, salt + 4) > 0.08 ? C_ACC : steel(0.2, x, y, 0.4, salt));
    }
    put(g, x, y, c);
  }
}
function buildGun(st, barrels) {
  const phases = [], heats = [];
  for (let ph = 0; ph < 4; ph++) {
    const heatw = new Float32Array(RW * RH), g = new Uint8Array(RW * RH).fill(EMPTY);
    // ---- 后握把：后框立柱 + 上下两根横撑接到机匣 + 中间一根竖着的胶柄（手握在胶柄中段，上下两头露出来）
    slab(g, 3, 5, 6, 34, 1, 0.42, 0.12, 1.0, 11);
    slab(g, 3, 5, 21, 8, 1, 0.5, 0.2, 1.0, 12);
    slab(g, 3, 31, 23, 34, 1, 0.36, 0.1, 1.0, 13);
    vcyl(g, 9, 30, 13.5, 2.5, 0.62, 1.0, 14);
    for (let y = 11; y < 30; y += 3) for (let x = 11; x <= 16; x++) if (g[y * RW + x] !== EMPTY) put(g, x, y, C_STEEL);
    hcyl(g, 10, 17, 9.0, 1.3, 1.0, 0.8, 15, false); hcyl(g, 10, 17, 30.5, 1.3, 0.8, 0.8, 15, false);
    // ---- 机匣：切角钢块（顶边亮、正面上亮下暗），上面压一块更亮的顶盖；一道横压沟、一道竖压沟；内凹紫板；散热格栅；铆钉；抛壳口
    slab(g, 18, 10, 70, 30, 3, 0.4, 0.1, 1.0, 21);
    slab(g, 24, 7, 54, 11, 2, 0.62, 0.3, 0.9, 27);
    seamH(g, 21, 67, 24, 22); seamV(g, 24, 12, 23, 23);
    inset(g, 29, 14, 46, 21, 24);
    for (let i = 0; i < 4; i++) { const vy = 13 + i * 2; for (let x = 51; x <= 63; x++) { sput(g, x, vy, i % 2 === 0 ? 0.0 : 0.02, 0.4, 25); if (i < 3) sput(g, x, vy + 1, x < 54 ? 0.85 : 0.58, 1.0, 25); } }
    for (const b of [[21, 13], [66, 13], [21, 26], [66, 26], [40, 26], [52, 26]]) rivet(g, b[0], b[1]);
    for (let x = 57; x <= 65; x++) { put(g, x, 10, C_BORE); sput(g, x, 11, 0.3, 0.6, 26); }
    // ---- 下导轨：一条暗钢轨，顶上一道亮线、几颗螺栓
    slab(g, 24, 30, 66, 33, 1, 0.32, 0.08, 0.8, 28);
    for (let x = 28; x <= 62; x += 8) { put(g, x, 31, C_STEEL + 7); put(g, x + 1, 32, C_STEEL); }
    // ---- 提把：两根立柱 + 一根横梁（小圆柱，一道高光），从机匣顶跨到电机罩上
    slab(g, 34, 3, 37, 8, 1, 0.55, 0.2, 0.9, 31); slab(g, 66, 3, 69, 10, 1, 0.5, 0.16, 0.9, 32);
    hcyl(g, 33, 70, 2.5, 2.0, 1.0, 0.9, 33, true);
    // ---- 电机罩：粗圆柱 + 前后两道亮钢箍 + 一圈紫色涂装带
    hcyl(g, 70, 80, BAR_Y, 9.0, 0.78, 1.0, 41, true);
    for (let y = floori(BAR_Y - 7); y <= ceili(BAR_Y + 7); y++) for (let x = 73; x <= 76; x++) {
      const n = (y + 0.5 - BAR_Y) / 9; put(g, x, y, (0.75 - n * 0.8 + (h01(x, y, 42) - 0.5) * 0.5) > 0.5 ? C_ACC + 1 : C_ACC); }
    hcyl(g, 70, 71, BAR_Y, 9.0, 1.0, 0.7, 43, true); hcyl(g, 79, 80, BAR_Y, 9.0, 1.0, 0.7, 43, true);
    // ---- 枪管组：中间一根暗轴（管缝里露出来）；barrels 根管子绕轴转，从后往前画，后面的压暗、前面的带高光线；ph 转过 (360 / barrels / 4)°
    hcyl(g, BAR_X0, BAR_X1, BAR_Y, 3.4, 0.3, 0.6, 51, false);
    const order = [];
    for (let k = 0; k < barrels; k++) { const th = d2r(ph * 90 / barrels + k * 360 / barrels); order.push([Math.cos(th), Math.sin(th)]); }
    order.sort((a, b) => a[0] - b[0]);
    for (const o of order) {
      const z = o[0], yy = BAR_Y + BAR_R * o[1];
      hcyl(g, BAR_X0, BAR_X1, yy, BAR_RB, 0.72 + 0.48 * (z + 1) / 2, 0.8, 52, z > 0.2);
      if (z > -0.2) { put(g, BAR_X1 + 1, floori(yy), C_BORE); put(g, BAR_X1 + 2, floori(yy), C_BORE); }
    }
    // 受热权重：只给枪管（不含箍和护罩），越靠枪口越早烧红
    for (let y = floori(BAR_Y - BAR_R - BAR_RB); y <= ceili(BAR_Y + BAR_R + BAR_RB); y++) for (let x = BAR_X0; x <= BAR_X1; x++)
      if (g[y * RW + x] !== EMPTY) heatw[y * RW + x] = clampf((x - BAR_X0) / (BAR_X1 - BAR_X0), 0, 1);
    // 中箍、枪口三道箍（钢圈 + 箍边亮线；箍之间露出枪管）
    for (const c of [[102, 106, 8.8], [127, 129, 9.2], [132, 134, 9.2], [138, 141, 9.4]]) {
      hcyl(g, c[0], c[1], BAR_Y, c[2], 0.95, 0.9, 61, true);
      for (let y = floori(BAR_Y - c[2] + 1); y <= ceili(BAR_Y + c[2] - 2); y++) sput(g, c[0], y, 0.78, 0.8, 62);
      for (let y = 0; y < RH; y++) for (let x = c[0]; x <= c[1]; x++) heatw[y * RW + x] = 0;
    }
    // ---- 小弹箱：挂在导轨下，顶上一道亮边、正面上亮下暗、右侧暗面；铜标牌；一截黄铜弹链斜着进机匣
    slab(g, 28, 33, 50, 41, 1, 0.34, 0.08, 1.0, 71);
    for (let y = 35; y <= 40; y++) for (let x = 47; x <= 49; x++) sput(g, x, y, 0.06, 0.6, 72);
    for (let y = 35; y <= 37; y++) for (let x = 31; x <= 40; x++) put(g, x, y, y === 35 ? C_BRASS + 2 : (x === 31 || y === 37 ? C_BRASS : C_BRASS + 1));
    put(g, 33, 36, C_BRASS); put(g, 36, 36, C_BRASS); put(g, 38, 36, C_BRASS);
    for (const b of [[51, 35], [54, 33], [57, 31]]) for (let x = b[0]; x < b[0] + 3; x++) { put(g, x, b[1], C_BRASS + 2); put(g, x, b[1] + 1, C_BRASS + 1); put(g, x, b[1] + 2, C_BRASS); }
    // ---- 描边：外圈一像素；上沿（下面挨着枪身）用暗紫、其余用最暗
    const out = g.slice();
    for (let y = 0; y < RH; y++) for (let x = 0; x < RW; x++) {
      if (g[y * RW + x] !== EMPTY) continue;
      const below = y + 1 < RH && g[(y + 1) * RW + x] !== EMPTY;
      const near = below || (y > 0 && g[(y - 1) * RW + x] !== EMPTY) || (x > 0 && g[y * RW + x - 1] !== EMPTY) || (x + 1 < RW && g[y * RW + x + 1] !== EMPTY);
      if (near) out[y * RW + x] = below ? C_STEEL + 1 : C_OUT;
    }
    phases.push(out); heats.push(heatw);
  }
  st.gun = phases; st.heatw = heats;
}

// ---------------------------------------------------------------- 时间
const secOf = (u, ctx) => (u * ctx.frames - 0.5) / FPS + 0.0001;
function pose(p, s) {
  const f0 = p.fire_start, k = f0 / 0.4, ts = s / k, end = f0 + p.fire_time + p.cool_time;
  let reveal = 0, a = SWING_A[SWING_A.length - 1], px = SWING_PX[SWING_PX.length - 1], py = SWING_PY[SWING_PY.length - 1];
  if (p.swing) {
    if (ts < SWING_T[0]) return [SWING_A[0], SWING_PX[0], SWING_PY[0], 0];
    for (let i = 0; i < SWING_T.length - 1; i++) { const t0 = SWING_T[i], t1 = SWING_T[i + 1];
      if (ts >= t0 && ts < t1) { const q = (ts - t0) / (t1 - t0); a = lerpf(SWING_A[i], SWING_A[i + 1], q); px = lerpf(SWING_PX[i], SWING_PX[i + 1], q); py = lerpf(SWING_PY[i], SWING_PY[i + 1], q); break; } }
    reveal = clampf((ts - 0.07) / 0.03, 0, 1);
  } else {
    if (ts < 0.07) return [0, px, py, 0];
    reveal = clampf((ts - 0.07) / 0.2, 0, 1);
  }
  if (s >= end) reveal = -clampf((s - end) / 0.12, 0, 1);
  return [a, px, py, reveal];
}
function recoil(p, s) {
  const f0 = p.fire_start, dt = 1 / p.rate, n = shotCount(p);
  if (s < f0 || s >= f0 + n * dt) return [0, 0];
  const k = floori((s - f0) / dt);
  if (s - (f0 + k * dt) < 1 / FPS) return [-p.recoil, k % 2 === 1 ? -1 : 0];
  return [0, 0];
}
function spinOf(p, s) {
  const f0 = p.fire_start, f1 = f0 + p.fire_time, spd = 2 * p.spin; let acc = 0; const steps = floori(s * FPS);
  for (let i = 0; i < steps; i++) { const t = i / FPS; let sp = 0;
    if (t >= f0 - 0.07 && t < f1) sp = clampf((t - f0 + 0.07) / 0.15, 0, 1); else if (t >= f1) sp = clampf(1 - (t - f1) / 0.5, 0, 1); acc += sp * spd; }
  return acc;
}
function heatOf(p, s) {
  const f0 = p.fire_start, f1 = f0 + p.fire_time, hmax = p.heat;
  if (s < f0) return 0;
  if (s < f1) { const h = smoothstep(f0, f1 - 0.1, s) * hmax, ph = fposmod(s - f0, 0.2); return h * (ph >= 0.05 && ph < 0.1 ? 1 : 0.82); }
  const e = s - f1, cool = 1 - smoothstep(0, p.cool_time + 0.1, e); let on = false;
  for (let i = 0; i < BLINK.length - 1; i += 2) if (e >= BLINK[i] && e < BLINK[i + 1]) on = true;
  return hmax * cool * (on ? 1 : 0.55);
}
function muzzle(p, s, ctx) { const rc = recoil(p, s), gs = p.gun_size, sc = ctx.scale; return [ctx.ox + (PIV_CX + (MUZ_RX - PIV_RX) * gs + rc[0]) * sc, ctx.oy + (PIV_CY + (MUZ_RY - PIV_RY) * gs + rc[1]) * sc]; }
function port(p, s, ctx) { const rc = recoil(p, s), gs = p.gun_size; return [(PIV_CX + (PORT_RX - PIV_RX) * gs + rc[0]) * ctx.scale, (PIV_CY + (PORT_RY - PIV_RY) * gs) * ctx.scale]; }

function render(buf, p, st, u, ctx) {
  const s = secOf(u, ctx);
  if (p.show_smoke) smoke(buf, p, st, s, ctx);
  if (p.show_gun) gun(buf, p, st, s, ctx);
  if (p.show_shell) shells(buf, p, st, s, ctx);
  if (p.show_fire) fire(buf, p, st, s, ctx);
  return 1;
}

// ---------------------------------------------------------------- 枪身
function gun(buf, p, st, s, ctx) {
  const ps = pose(p, s), reveal = ps[3];
  if (reveal === 0) { gather(buf, p, st, s, ctx); return; }
  const sc = ctx.scale, gs = p.gun_size, rc = recoil(p, s), ang = d2r(ps[0]), ca = Math.cos(ang), sa = Math.sin(ang);
  const dx0 = ctx.ox + (ps[1] + rc[0]) * sc, dy0 = ctx.oy + (ps[2] + rc[1]) * sc;
  const phase = posmod(floori(spinOf(p, s)), 4), g = st.gun[phase], heatw = st.heatw[phase], heat = heatOf(p, s);
  const bayer = ctx.bayer, w = buf.w, h = buf.h, k = sc * gs, inv = 1 / k, prev = pose(p, s - 1 / FPS), sweep = Math.abs(ps[0] - prev[0]);
  const bv = buf.v, ba = buf.a; let bx0 = w, by0 = h, bx1 = -1, by1 = -1;
  if (sweep > 6 && prev[3] > 0 && reveal > 0) {
    const a0 = d2r(prev[0]), a1 = ang, r0 = 52 * k, r1 = 128 * k;
    const xa = Math.max(floori(dx0 - r1), 0), xb = Math.min(ceili(dx0 + r1), w - 1), ya = Math.max(floori(dy0 - r1), 0), yb = Math.min(ceili(dy0 + r1), h - 1), span = a1 - a0;
    for (let y = ya; y <= yb; y++) { const ddy = y + 0.5 - dy0, row = y * w;
      for (let x = xa; x <= xb; x++) { const ddx = x + 0.5 - dx0, rr = Math.sqrt(ddx * ddx + ddy * ddy); if (rr < r0 || rr > r1) continue;
        const q = (Math.atan2(ddy, ddx) - a0) / span; if (q < 0 || q > 1) continue;
        const stroke = floori(rr / (2 * k)); if (stroke % 3 === 2) continue;
        let hs = ((stroke * 73856093) ^ 1540483477) >>> 0; hs = (hs ^ (hs >>> 13)) >>> 0; hs = Math.imul(hs, 1274126177) >>> 0;
        const hr = ((hs ^ (hs >>> 16)) & 0xffff) / 65535, radial = (rr - r0) / (r1 - r0);
        if (q < 1 - (0.25 + 0.75 * hr) * (0.3 + 0.7 * radial)) continue;
        let idx = stroke % 3 === 0 ? C_ACC + 1 : C_ACC; if (q > 0.92) idx = radial > 0.6 ? C_STEEL + 8 : C_ACC + 1;
        if (0.2 + 0.8 * q <= bayer[((y & 3) << 2) | (x & 3)]) continue;
        const i = row + x; bv[i] = (idx + 0.5) / NPAL; ba[i] = 1;
        bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y); } }
  }
  let minx = 1e9, miny = 1e9, maxx = -1e9, maxy = -1e9;
  for (let c = 0; c < 4; c++) { const lx = ((c % 2 === 0 ? 0 : RW) - PIV_RX) * k, ly = ((c < 2 ? 0 : RH) - PIV_RY) * k, X = dx0 + lx * ca - ly * sa, Y = dy0 + lx * sa + ly * ca;
    minx = Math.min(minx, X); miny = Math.min(miny, Y); maxx = Math.max(maxx, X); maxy = Math.max(maxy, Y); }
  const xa2 = Math.max(floori(minx), 0), xb2 = Math.min(ceili(maxx), w - 1), ya2 = Math.max(floori(miny), 0), yb2 = Math.min(ceili(maxy), h - 1);
  const front = (reveal > 0 ? reveal : -reveal) * RW;
  for (let y = ya2; y <= yb2; y++) { const ddy = y + 0.5 - dy0, row = y * w;
    for (let x = xa2; x <= xb2; x++) { const ddx = x + 0.5 - dx0, lx = (ddx * ca + ddy * sa) * inv + PIV_RX, ly = (-ddx * sa + ddy * ca) * inv + PIV_RY;
      const ix = floori(lx), iy = floori(ly); if (ix < 0 || iy < 0 || ix >= RW || iy >= RH) continue;
      const gi = iy * RW + ix, code = g[gi]; if (code === EMPTY) continue;
      const bth = bayer[((y & 3) << 2) | (x & 3)];
      if (reveal > 0 && reveal < 1) { if ((front - lx) / 6 <= bth) continue; } else if (reveal < 0) { if ((lx - front) / 6 <= bth) continue; }
      let idx = code; const hw = heatw[gi];
      if (hw > 0 && heat > 0 && idx >= C_STEEL + 2 && idx <= C_STEEL + 9) {
        // 红热：按这一像素原来的明暗换成热色——亮度取平方，暗缝只泛暗红、受光面橙红、高光线黄白，管子一根根还分得清；
        // 越靠枪口越热；斑驳是沿枪管方向 4 像素一段的短条纹（金属受热不匀），再加一点逐像素的颗粒
        const lt = (idx - C_STEEL) / 9, H = heat * (0.3 + 0.8 * hw);
        const T = H * (0.04 + 0.96 * lt * lt) + ((h01(ix >> 2, iy, 77) - 0.5) * 0.12 + (h01(ix, iy, 78) - 0.5) * 0.06) * Math.min(1, H);
        if (T >= 0.08) idx = C_HOT + Math.min(6, floori((T - 0.08) / 0.92 * 7));
      }
      const i = row + x; bv[i] = (idx + 0.5) / NPAL; ba[i] = 1;
      bx0 = Math.min(bx0, x); by0 = Math.min(by0, y); bx1 = Math.max(bx1, x); by1 = Math.max(by1, y); } }
  if (bx1 >= bx0) buf.touch(bx0, by0, bx1, by1);
  const glow = p.glow;
  if (heat > 0.2 && reveal >= 1) for (let j = 0; j < 4; j++) { const lx3 = 88 + j * 16; buf.glow(dx0 + (lx3 - PIV_RX) * k, dy0 + (BAR_Y - PIV_RY) * k, 9 * k, 0.07 * heat * glow * (0.5 + 0.17 * j), TONE(C_HOT + 4)); }
  if (reveal > 0 && reveal < 1) buf.glow(dx0, dy0, 22 * sc, 0.5 * glow * (1 - reveal), TONE(C_MOTE));
  if (reveal !== 0 && Math.abs(reveal) < 1) {
    const mote = st.mote;
    for (let j = 0; j < 40; j++) { const mx = mote[j * 3], dist = Math.abs(mx - front); if (dist > 14) continue;
      const lift = mote[j * 3 + 2] * (1 - dist / 14) * 0.3, lx2 = (mx - PIV_RX) * k, ly2 = (mote[j * 3 + 1] - PIV_RY) * k + lift;
      const X2 = floori(dx0 + lx2 * ca - ly2 * sa + 0.5), Y2 = floori(dy0 + lx2 * sa + ly2 * ca + 0.5), cv = (C_MOTE + 0.5) / NPAL;
      buf.plot(X2, Y2, cv, 1);
      if (j % 3 === 0) { const cw = (C_ACC + 1.5) / NPAL; buf.plot(X2 - 1, Y2, cw, 1); buf.plot(X2 + 1, Y2, cw, 1); buf.plot(X2, Y2 - 1, cw, 1); buf.plot(X2, Y2 + 1, cw, 1); } }
    buf.glow(dx0 + (front - PIV_RX) * ca * k, dy0 + (front - PIV_RX) * sa * k, 16 * sc, 0.35 * glow * (1 - Math.abs(reveal) * 0.5), TONE(C_MOTE));
  }
}
function gather(buf, p, st, s, ctx) {
  const t1 = 0.07 * p.fire_start / 0.4; if (s < 0 || s >= t1) return;
  const q = s / t1, sc = ctx.scale; let hx = ctx.ox + 4 * sc, hy = ctx.oy - 64 * sc;
  if (!p.swing) { hx = ctx.ox + (PIV_CX + 50) * sc; hy = ctx.oy + PIV_CY * sc; }
  const mote = st.mote;
  for (let j = 0; j < 8; j++) { const an = mote[j * 3] * 0.21 + j * 0.79, r = (6 + mote[j * 3 + 1] * 0.5) * (1 - q) * sc + 2;
    const X = floori(hx + Math.cos(an) * r + 0.5), Y = floori(hy + Math.sin(an) * r * 0.8 + 0.5);
    buf.plot(X, Y, ((j % 2 === 0 ? C_MOTE : C_ACC + 1) + 0.5) / NPAL, 1); if (j % 4 === 0) buf.plot(X + 1, Y, (C_ACC + 0.5) / NPAL, 1); }
  buf.plot(floori(hx + 0.5), floori(hy + 0.5), (C_MOTE + 0.5) / NPAL, 1);
  buf.glow(hx, hy, (8 + 10 * q) * sc, (0.25 + 0.35 * q) * p.glow, TONE(C_MOTE));
}

// ---------------------------------------------------------------- 火光
function fire(buf, p, st, s, ctx) {
  const n = st.n, f0 = p.fire_start, dt = 1 / p.rate, sc = ctx.scale, glow = p.glow, speed = p.speed, target_x = ctx.ox + p.target;
  const { jit, hj, lobes, nlobe, fsp, star, isp, fk } = st, nsp = p.sparks, ground = ctx.oy, w = buf.w, h = buf.h;
  // 火光 8 阶（0 暗红 … 7 白）；曳光、命中、火星沿用原来的 7 档：取 0、1、2、3、4、6、7 阶
  const F = [0, 1, 2, 3, 4, 6, 7].map((i) => (C_FIRE + i + 0.5) / NPAL), T_WARM = TONE(C_FIRE + 3), T_HOT = TONE(C_FIRE + 6), T_WHITE = TONE(C_FIRE + 7);
  for (let k = 0; k < n; k++) {
    const ts = f0 + k * dt, a = s - ts; if (a < 0) break;
    const m = muzzle(p, ts, ctx), mx = m[0], my = m[1];
    if (a < 2 / FPS) {
      // 枪口火光（pixelfx flashShape / flash 的火舌叶）：第一帧白芯的大火光、第二帧冷一档小一圈。
      // 火光按 0.7 倍的粗格子取样：一格落到画面上 1~2 像素，颗粒大小不匀；
      // 毛边和色带的哈希也按粗格子算，边缘一格一格地缺，色带一格一格地交错
      const hero = a < 1 / FPS, kl = hero ? 1 : 0.6, kw = hero ? 1 : 0.72, cool = hero ? 0 : 1;
      const nl = nlobe[k]; let ext = 3;
      for (let j = 0; j < nl; j++) ext = Math.max(ext, (lobes[(k * 9 + j) * 5] + lobes[(k * 9 + j) * 5 + 2] * kl) * sc + 2);
      const xa = Math.max(floori(mx - ext), 0), xb = Math.min(ceili(mx + ext), w - 1), ya = Math.max(floori(my - ext), 0), yb = Math.min(ceili(my + ext), h - 1);
      const bv = buf.v, ba = buf.a; let drew = false; const salt = k * 7 + (hero ? 1 : 2), rag = 0.9 * Math.min(1, ext / 14);
      for (let y = ya; y <= yb; y++) { const vy = floori((y + 0.5 - my) * 0.7), across = (vy + 0.5) / 0.7 / sc, row = y * w;
        for (let x = xa; x <= xb; x++) { const vx = floori((x + 0.5 - mx) * 0.7), along = (vx + 0.5) / 0.7 / sc; let mm = -9, hot = false, warm = false;
          for (let j = 0; j < nl; j++) { const b5 = (k * 9 + j) * 5, off = lobes[b5], la = lobes[b5 + 1], ln = lobes[b5 + 2] * kl, wd = lobes[b5 + 3] * kw, core = lobes[b5 + 4];
            const cl = Math.cos(la), sl = Math.sin(la), lu = (along - off) * cl + across * sl; if (lu < -1.5 || lu > ln + 1) continue;
            const lv = -(along - off) * sl + across * cl, kk = Math.max(lu, 0) / ln, r = wd * Math.pow(Math.max(0, 1 - kk), 0.8) * Math.min(1, 0.45 + kk * 3), q = r - Math.abs(lv);
            if (q > mm) mm = q; if (lu < ln * core * 1.5 && Math.abs(lv) <= r * 0.62) hot = true; if (q > r * 0.4) warm = true; }
          const dxc = along - 0.5, dm = 2.4 * kw - Math.sqrt(dxc * dxc + across * across); if (dm > mm) mm = dm; if (dm > 0.4) hot = true;
          mm += (h01(vx, vy, salt) - 0.5) * rag;
          if (mm < -0.85) continue;
          let ci = floori(((hot ? 1 : warm ? 0.7 : mm >= 0 ? 0.48 : 0.24) + (h01(vx, vy, salt + 13) - 0.5) * 0.24) * 7.99) - cool;
          if (ci < 0) ci = 0; else if (ci > 7) ci = 7;
          const val = (C_FIRE + ci + 0.5) / NPAL, i = row + x; if (val > bv[i]) bv[i] = val; ba[i] = 1; drew = true; } }
      if (drew) buf.touch(xa, ya, xb, yb);
    }
    // 火光边上崩出去的火星点：三帧，从主叶外沿往前飞，白 → 黄 → 橙，一半是两像素的小块
    if (a < 0.1) for (let j = 0; j < 6; j++) { const b3 = (k * 6 + j) * 3, an = fk[b3], q = a / 0.1;
      const d = (lobes[k * 45 + 2] * fk[b3 + 2] + 1.5) * sc + fk[b3 + 1] * sc * a;
      const X = floori(mx + Math.cos(an) * d), Y = floori(my + Math.sin(an) * d * 0.8), ci = q < 0.34 ? 6 : q < 0.67 ? 4 : 2;
      buf.plot(X, Y, (C_FIRE + ci + 0.5) / NPAL, 1); if (j % 2 === 0 && q < 0.5) buf.plot(X + 1, Y, (C_FIRE + ci - 0.5) / NPAL, 1); }
    for (let j = 0; j < 4; j++) { const an = fsp[(k * 4 + j) * 3], v0 = fsp[(k * 4 + j) * 3 + 1] * sc, life = fsp[(k * 4 + j) * 3 + 2]; if (a >= life) continue;
      const d1 = v0 * (1 - Math.exp(-2.2 * a)) / 2.2, d0 = v0 * (1 - Math.exp(-2.2 * Math.max(a - 0.012, 0))) / 2.2, gy = 0.5 * 420 * sc * a * a;
      if (my + Math.sin(an) * d1 + gy > ground + 2 * sc) continue; const hot2 = a / life < 0.5;
      buf.capsule(mx + 2 + Math.cos(an) * d0, my + Math.sin(an) * d0 + gy * 0.8, mx + 2 + Math.cos(an) * d1, my + Math.sin(an) * d1 + gy, 0.5, 0.6, hot2 ? F[3] : F[2], hot2 ? F[4] : F[3], 1); }
    if (a < 0.15) { const pop = Math.exp(-(a + 0.008) / 0.03);
      buf.glow(mx + 4 * sc, my, 20 * sc, 0.4 * pop * glow, T_WARM); buf.glow(mx + 2 * sc, my, 7 * sc, 0.3 * pop * glow, T_WHITE); buf.glow(mx + 6 * sc, ground, 26 * sc, 0.15 * pop * glow, T_WARM, 0.3); }
    const y = my + jit[k] * sc, tt = (target_x - mx) / speed;
    if (a < tt) {
      if (p.tracer) {
        const hx2 = mx + speed * a + 8 * sc, hot_len = 15 * sc, tail_len = 44 * sc, t0 = Math.max(mx + 6 * sc, hx2 - hot_len);
        if (hx2 > t0 + 1) { buf.capsule(t0, y, hx2, y, 0.6, 2.4 * sc, F[2], F[4], 1); buf.capsule(Math.max(t0, hx2 - hot_len * 0.7), y, hx2, y, 0.4, 1.0 * sc, F[4], F[6], 1); }
        let d = hot_len; const fr = floori(s * FPS + 0.5);
        while (d < tail_len) { const xx = hx2 - d; if (xx < mx + 6 * sc) break; const uu = d / tail_len;
          if (!(uu > 0.55 && h01(floori(d / 3), fr, k) < (uu - 0.55) * 1.6)) { const heat = 1 - Math.pow(uu, 0.8);
            buf.plot(floori(xx), floori(y), heat > 0.55 ? F[5] : heat > 0.42 ? F[4] : heat > 0.3 ? F[3] : heat > 0.15 ? F[2] : F[1], 1); }
          d += 1; }
        buf.glow(hx2 - 6 * sc, y, 10 * sc, 0.3 * glow, T_HOT);
      }
    } else if (p.impact) {
      const hh = a - tt;
      if (hh < 0.32) {
        const cx = target_x + hj[k] * sc;
        if (hh < 2 / FPS) { const first = hh < 1 / FPS, gr = first ? 1 : 1.25, gw = first ? 1 : 0.55;
          for (let j = 0; j < 7; j++) { const an2 = star[(k * 7 + j) * 3], ln2 = star[(k * 7 + j) * 3 + 1] * gr * sc, wd2 = star[(k * 7 + j) * 3 + 2] * gw * sc;
            buf.capsule(cx, y, cx + Math.cos(an2) * ln2, y + Math.sin(an2) * ln2, wd2, 0.4, first ? F[6] : F[5], first ? F[4] : F[3], 1); }
          buf.diamond(cx - 1, y, (first ? 6 : 3.5) * sc, F[6], first ? F[6] : F[5], 1); }
        const u = (hh - 0.03) / 0.18;
        if (u >= 0 && u < 1) { const e = 1 - Math.pow(1 - u, 3), rr = (7 + 16 * e) * sc, cv2 = u < 0.3 ? F[5] : u < 0.6 ? F[4] : F[3], nring = ceili(rr * TAU * 1.3);
          for (let j = 0; j < nring; j++) { const gq = j / nring * TAU; if (Math.cos(gq - PI) > -0.25) { const X = floori(cx + Math.cos(gq) * rr), Y = floori(y + Math.sin(gq) * rr * 0.8);
            if (1.15 - u > ctx.bayer[((Y & 3) << 2) | (X & 3)]) buf.plot(X, Y, cv2, 1); } } }
        for (let j = 0; j < nsp; j++) { const an3 = isp[(k * 8 + j) * 3], v1 = isp[(k * 8 + j) * 3 + 1] * sc, life2 = isp[(k * 8 + j) * 3 + 2]; if (hh >= life2) continue;
          const e1 = v1 * (1 - Math.exp(-4 * hh)) / 4, e0 = v1 * (1 - Math.exp(-4 * Math.max(hh - 0.015, 0))) / 4, gy2 = 0.5 * 500 * sc * hh * hh;
          if (y + Math.sin(an3) * e1 + gy2 > ground + 2 * sc) continue; const q3 = hh / life2;
          buf.capsule(cx - 1 + Math.cos(an3) * e0, y + Math.sin(an3) * e0 + gy2 * 0.8, cx - 1 + Math.cos(an3) * e1, y + Math.sin(an3) * e1 + gy2, 0.5, 0.6, q3 < 0.5 ? F[4] : F[2], q3 < 0.3 ? F[6] : q3 < 0.6 ? F[5] : F[3], 1); }
        const pop2 = Math.exp(-hh / 0.045);
        if (pop2 > 0.02) { buf.glow(cx - 2 * sc, y, 28 * sc, 0.6 * pop2 * glow, T_WARM); buf.glow(cx - 1 * sc, y, 8 * sc, 0.5 * pop2 * glow, T_WHITE); }
      }
    }
  }
}

// ---------------------------------------------------------------- 弹壳
function casingAt(x, y, vx, vy, va, age, g, floor_y, a0) {
  let t0 = 0, ang = a0, hit = -1;
  for (let nb = 0; nb < 6; nb++) {
    const dd = floor_y - y, T = (-vy + Math.sqrt(Math.max(0, vy * vy + 2 * g * dd))) / g;
    if (age - t0 < T) { const uu = age - t0; return [x + vx * uu, y + vy * uu + 0.5 * g * uu * uu, ang + va * uu, hit, false, 0]; }
    x += vx * T; ang += va * T; t0 += T; hit = age - t0; const vin = vy + g * T; y = floor_y;
    if (vin * 0.42 < 45) { const u2 = age - t0, sl = (1 - Math.exp(-7 * u2)) / 7; return [x + vx * 0.6 * sl, floor_y, roundf(ang / PI) * PI, hit, true, u2]; }
    vy = -vin * 0.42; vx *= 0.55; va *= 0.6;
  }
  return [x, floor_y, roundf(ang / PI) * PI, hit, true, age - t0];
}
function shells(buf, p, st, s, ctx) {
  const n = st.n, f0 = p.fire_start, dt = 1 / p.rate, sc = ctx.scale, every = p.shell_every, cs = st.casing, bayer = ctx.bayer;
  const b1 = (C_BRASS + 0.5) / NPAL, b2 = (C_BRASS + 1.5) / NPAL, b3 = (C_BRASS + 2.5) / NPAL, white = (C_FIRE + 7.5) / NPAL;
  for (let k = 0; k < n; k++) {
    const ts = f0 + k * dt, age = s - ts; if (age < 0) break; if (k % every !== 0) continue;
    const pt = port(p, ts, ctx), r = casingAt(pt[0], pt[1], cs[k * 5] * sc, cs[k * 5 + 1] * sc, cs[k * 5 + 2], age, 900 * sc, cs[k * 5 + 4] * sc, cs[k * 5 + 3]);
    const rest = r[5], stopped = r[4]; if (stopped && rest > 0.65) continue;
    const fadeal = !stopped || rest < 0.35 ? 1 : 1 - (rest - 0.35) / 0.3, x = ctx.ox + r[0], y = ctx.oy + r[1] - 0.5, ca = Math.cos(r[2]), sa = Math.sin(r[2]);
    for (let d = 0; d < 7; d++) { const dd = d - 3, X = floori(x + ca * dd), Y = floori(y + sa * dd);
      if (fadeal < 1 && fadeal <= bayer[((Y & 3) << 2) | (X & 3)]) continue;
      buf.plot(X, Y, d === 0 ? b1 : d >= 5 ? b3 : b2, 1); if (d >= 1 && d <= 5) buf.plot(floori(x + ca * dd - sa), floori(y + sa * dd + ca), b1, 1); }
    const hit = r[3]; if (hit >= 0 && hit < 0.07) { buf.plot(floori(x + ca * 0.5), floori(y - 1), white, 1); buf.glow(x, y, 6 * sc, 0.5 * (1 - hit / 0.07), TONE(C_BRASS + 2)); }
  }
}

// ---------------------------------------------------------------- 烟
function puff(buf, x, y, r, shade, al) { if (al <= 0.004) return; buf.puff(x, y, r, clampf(shade, 0.05, 0.99) * 6 / NPAL, Math.min(al, 0.95), 0.5); }
function smoke(buf, p, st, s, ctx) {
  const amt = p.smoke, hamt = p.heat_smoke, n = st.n, f0 = p.fire_start, f1 = f0 + p.fire_time, dt = 1 / p.rate, sc = ctx.scale, sm = st.smk, top = 2;
  if (amt > 0) for (let k = 0; k < n; k++) {
    const ts = f0 + k * dt, age = s - ts; if (age < 0) break;
    const m = muzzle(p, ts, ctx), pt = port(p, ts, ctx);
    for (let j = 0; j < 3; j++) { const b = (k * 3 + j) * 6, life = sm[b + 2], dl = j * 0.03; if (age < dl || age - dl >= life) continue;
      const a = age - dl, kq = a / life, isPort = j === 2, x0 = isPort ? ctx.ox + pt[0] : m[0] + 3 * sc, y0 = isPort ? ctx.oy + pt[1] - 2 * sc : m[1];
      const x = x0 + sm[b] * sc * (1 - Math.exp(-3.2 * a)) / 3.2 - sm[b + 3] * sc * a * a + Math.sin(a * 2.1 + sm[b + 5]) * a * 4 * sc;
      const y = y0 + sm[b + 1] * sc * (1 - Math.exp(-2.4 * a)) / 2.4 - 0.5 * sm[b + 4] * sc * a * a;
      const rad = ((isPort ? 1.6 : 2.0) + sm[b + 5] * 0.9 * (1 - Math.exp(-1.4 * a))) * sc * Math.sqrt(Math.max(amt, 0.3)); if (y - rad < top) continue;
      puff(buf, x, y, rad, 0.92 - kq * 0.6, Math.min(1, a * 10) * Math.pow(1 - kq, 1.6) * (isPort ? 0.34 : 0.5) * Math.min(amt, 1)); }
    if (p.show_fire && p.impact) { const travel = ctx.ox + p.target - m[0], hh = age - travel / p.speed;
      if (hh >= 0 && hh < 0.45) { const q = hh / 0.45; puff(buf, ctx.ox + p.target - (2 + 12 * q) * sc, m[1] + st.jit[k] * sc - 6 * q * sc, (1.5 + 3 * q) * sc, 0.62, 0.35 * (1 - q) * Math.min(amt, 1)); } }
  }
  if (hamt > 0) {
    const hsm = st.hsm, gs = p.gun_size, dur = p.cool_time + 0.15; let e = 0, idx = 0;
    while (e < dur) {
      const born = f1 + e, strength = 1 - smoothstep(0, dur, e);
      for (let j = 0; j < 5; j++) { const hb = (idx % 40) * 5; idx += 1; const a2 = s - born, life2 = hsm[hb + 2]; if (a2 < 0 || a2 >= life2) continue;
        const kq2 = a2 / life2, lxr = j < 4 ? 92 + j * 13 : MUZ_RX, bx = ctx.ox + (PIV_CX + (lxr - PIV_RX) * gs) * sc, by = ctx.oy + (PIV_CY + (BAR_Y - 6 - PIV_RY) * gs) * sc;
        const vx = hsm[hb] * sc + (j === 4 ? 14 : 0) * sc, vy = hsm[hb + 1] * sc;
        const x2 = bx + vx * (1 - Math.exp(-3.2 * a2)) / 3.2 - 6 * sc * a2 * a2 + Math.sin(a2 * 2.1 + hsm[hb + 4]) * a2 * 4 * sc;
        const y2 = by + vy * (1 - Math.exp(-2.4 * a2)) / 2.4 - 0.5 * hsm[hb + 3] * sc * a2 * a2;
        const rad2 = (1.6 + 3.2 * (1 - Math.exp(-1.6 * a2))) * sc * Math.sqrt(Math.max(hamt, 0.3)); if (y2 - rad2 < top) continue;
        const burst = j === 4 && e < 0.1 ? 1.6 : 1;
        puff(buf, x2, y2, rad2 * burst, 0.95 - kq2 * 0.55, Math.min(1, a2 * 10) * Math.pow(1 - kq2, 1.6) * 0.42 * strength * Math.min(hamt, 1)); }
      e += 0.05;
    }
  }
}


export default { ...schema, prepare, render };
