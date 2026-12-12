// Ring: shockwaves, pulses, shields. Expands / contracts / pulses / stays, can be split into segments,
// wobble along its edge and flatten into an ellipse on the ground.

import schema from "../schema/ring.js?v=b4d6b2eef7";
import { TAU, applyEase, lerp, smoothstep, fposmod, maxf, periodicNoise } from "../core/math.js?v=b4d6b2eef7";

const floori = Math.floor, ceili = Math.ceil;
const mini = (a, b) => (a < b ? a : b), maxi = (a, b) => (a > b ? a : b);

function fillEllipse(buf, ox, oy, r, squash, alpha) {
  const xa = maxi(floori(ox - r), 0), xb = mini(ceili(ox + r), buf.w - 1);
  const ya = maxi(floori(oy - r * squash), 0), yb = mini(ceili(oy + r * squash), buf.h - 1);
  if (xa > xb || ya > yb) return;
  const invSq = 1 / maxf(squash, 0.05), r2 = r * r;
  const bv = buf.v, ba = buf.a;
  for (let y = ya; y <= yb; y++) {
    const dy = (y + 0.5 - oy) * invSq, row = y * buf.w;
    for (let x = xa; x <= xb; x++) {
      const dx = x + 0.5 - ox, d2 = dx * dx + dy * dy;
      if (d2 > r2) continue;
      const val = 0.75 + 0.25 * (1 - d2 / r2), i = row + x;
      if (val > bv[i]) bv[i] = val;
      if (alpha > ba[i]) ba[i] = alpha;
    }
  }
  buf.touch(xa, ya, xb, yb);
}

export default {
  ...schema,
  prepare(p, ctx, rng) {
    return { noise: periodicNoise(256, 3, rng) };
  },
  render(buf, p, st, u, ctx) {
    const { radius, width, thin, start, squash, segments, gap, rings, mode, easing: easeId, fill, wobble } = p;
    const delay = rings > 1 ? p.ring_delay : 0;
    const spinTurns = p.spin;
    const rimPow = 1 - p.rim * 0.7;
    const noise = st.noise, nn = noise.length;
    const ox = ctx.ox, oy = ctx.oy;
    const invSq = 1 / maxf(squash, 0.05);
    const minHw = squash < 0.999 ? 0.5 * invSq : 0;
    const span = maxf(1 - delay * (rings - 1), 0.05);
    const needAngle = segments > 0 || wobble > 0;
    const phase = ctx.angle + spinTurns * TAU * u;
    const bv = buf.v, ba = buf.a;
    let drew = false;
    let bx0 = buf.w, by0 = buf.h, bx1 = -1, by1 = -1;
    let firstR = -1, firstW = 0;
    for (let k = 0; k < rings; k++) {
      const uk = (u - k * delay) / span;
      let r = radius, wd = width, alpha = 1;
      if (mode === "expand" || mode === "contract") {
        if (uk <= 0 || uk >= 1) continue;
        const e = applyEase(easeId, uk);
        r = radius * (mode === "expand" ? lerp(start, 1, e) : lerp(1, start, e));
        wd = width * lerp(1, 1 - thin, mode === "expand" ? e : 1 - e);
        alpha = 1 - smoothstep(0.55, 1, uk);
      } else if (mode === "pulse") {
        const s = 0.5 - 0.5 * Math.cos(TAU * (u + k / rings));
        r = radius * lerp(maxf(start, 0.6), 1, s);
        wd = width * lerp(1, 1 - thin * 0.6, s);
      } else {
        r = radius;
      }
      wd = maxf(wd, 1);
      if (k === 0) { firstR = r; firstW = wd; }
      const halfW = wd * 0.5;
      const amp = wobble * wd * 1.5;
      const reach = r + maxf(halfW, minHw) + amp + 1;
      const xa = maxi(floori(ox - reach), 0), xb = mini(ceili(ox + reach), buf.w - 1);
      const ya = maxi(floori(oy - reach * squash), 0), yb = mini(ceili(oy + reach * squash), buf.h - 1);
      if (xa > xb || ya > yb) continue;
      let inner2 = maxf(r - maxf(halfW, minHw) - amp - 1, 0);
      inner2 *= inner2;
      const outer2 = reach * reach;
      const vmul = k === 0 ? 1 : 0.85;
      for (let y = ya; y <= yb; y++) {
        const dy = (y + 0.5 - oy) * invSq, row = y * buf.w;
        for (let x = xa; x <= xb; x++) {
          const dx = x + 0.5 - ox, d2 = dx * dx + dy * dy;
          if (d2 > outer2 || d2 < inner2) continue;
          const d = Math.sqrt(d2);
          let rr = r;
          if (needAngle) {
            const th = Math.atan2(dy, dx) - phase;
            if (wobble > 0) rr += (noise[Math.trunc(fposmod(th, TAU) / TAU * nn) % nn] - 0.5) * amp;
            if (segments > 0 && fposmod(th / TAU * segments, 1) > 1 - gap) continue;
          }
          let hw = halfW;
          if (minHw > 0 && d > 0.001) {
            const g = Math.sqrt(dx * dx + dy * dy * invSq * invSq) / d;
            hw = maxf(halfW, 0.5 * g);
          }
          const q = (d - (rr - hw)) / (hw * 2);
          if (q < 0 || q > 1) continue;
          const val = (0.45 + 0.55 * Math.pow(q, rimPow)) * vmul, i = row + x;
          if (val > bv[i]) bv[i] = val;
          if (alpha > ba[i]) ba[i] = alpha;
          drew = true;
        }
      }
      bx0 = mini(bx0, xa); by0 = mini(by0, ya); bx1 = maxi(bx1, xb); by1 = maxi(by1, yb);
    }
    if (drew) buf.touch(bx0, by0, bx1, by1);
    const fillTime = 0.12 + 0.18 * fill;
    if (fill > 0 && firstR > 0 && u < fillTime) {
      const fu = u / fillTime;
      const fr = maxf(firstR - firstW * 0.5, 0) * (1 - fu * fu);
      if (fr >= 0.5) fillEllipse(buf, ox, oy, fr, squash, 1);
    }
    return 1;
  },
};
