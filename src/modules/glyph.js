// Magic circle: concentric rings drawn stroke by stroke, a star polygon, runes on its points and tick marks;
// can spin (inner parts counter-rotating) and lie flat on the ground.

import schema from "../schema/glyph.js?v=4f7e1c7b79";
import { PI, TAU, clamp, minf, maxf, fposmod, smoothstep, v2, v2add, v2sub, v2mul } from "../core/math.js?v=4f7e1c7b79";

// How far a stroke is drawn at overall progress prog.
const phase = (prog, start, end) => clamp((prog - start) / maxf(end - start, 0.001), 0, 1);
// circle plane → screen (flattened onto the ground)
const toScreen = (x, y, ox, oy, squash) => v2(ox + x, oy + y * squash);

function render(buf, p, st, u, ctx) {
  const { radius, rings, star_points: nStar, star_step: step, star_scale: starScale, ticks, tick_len: tickLen, squash } = p;
  const gap = p.ring_gap;
  const lr = maxf(p.line * 0.5, 0.5);
  const drawTime = p.draw_time, fadeOut = p.fade_out;
  const pulse = 1 - p.pulse * 0.25 * (0.5 + 0.5 * Math.sin(TAU * fposmod(2 * u, 1)));
  const rot = TAU * fposmod(p.spin * u, 1) + ctx.angle;
  const rotIn = p.counter ? -rot : rot;
  const prog = drawTime > 0 ? clamp(u / drawTime, 0, 1) : 1;
  const ox = ctx.ox, oy = ctx.oy;
  for (let k = 0; k < rings; k++) {
    const e = phase(prog, 0 + 0.12 * k, 0.45 + 0.12 * k);
    if (e <= 0) continue;
    const r = radius - gap * k;
    if (r <= 0.5) continue;
    const segs = clamp(Math.trunc(r * 1.6), 16, 160);
    const count = Math.max(Math.trunc(Math.ceil(segs * e)), 1);
    const pts = [];
    const a0 = k % 2 === 0 ? rot : rotIn;
    for (let i = 0; i <= count; i++) {
      const a = a0 + TAU * minf(i / segs, e);
      pts.push(toScreen(Math.cos(a) * r, Math.sin(a) * r, ox, oy, squash));
    }
    buf.polyline(pts, lr, (k === 0 ? 0.95 : 0.68) * pulse, 1, false);
  }
  const innerR = radius - gap * Math.max(rings - 1, 0);
  const starR = rings > 0 ? innerR * starScale : radius * starScale;
  if (nStar >= 2) {
    const e2 = phase(prog, 0.35, 0.85);
    if (e2 > 0) {
      const verts = [];
      for (let i = 0; i < nStar; i++) {
        const a = rotIn + TAU * i / nStar - PI * 0.5;
        verts.push(v2(Math.cos(a) * starR, Math.sin(a) * starR));
      }
      const edges = nStar;
      const drawn = e2 * edges;
      for (let i = 0; i < edges; i++) {
        if (i >= drawn) break;
        const a = verts[i], b = verts[(i + step) % nStar];
        const part = minf(drawn - i, 1);
        const bb = v2add(a, v2mul(v2sub(b, a), part));
        const sa = toScreen(a[0], a[1], ox, oy, squash);
        const sb = toScreen(bb[0], bb[1], ox, oy, squash);
        buf.capsule(sa[0], sa[1], sb[0], sb[1], lr, lr, 0.8 * pulse, 0.8 * pulse, 1);
      }
      const rune = p.runes;
      if (rune > 0 && e2 >= 1) {
        for (const v of verts) {
          const s = toScreen(v[0], v[1], ox, oy, squash);
          buf.diamond(s[0], s[1], maxf(rune * 4 + lr, 1), pulse, 0.75 * pulse, 1);
        }
      }
    }
  }
  if (ticks > 0) {
    const e3 = phase(prog, 0.6, 1);
    const shown = Math.trunc(Math.ceil(ticks * e3));
    for (let i = 0; i < shown; i++) {
      const a = rot + TAU * i / ticks;
      const c = Math.cos(a), s2 = Math.sin(a);
      const p0 = toScreen(c * radius, s2 * radius, ox, oy, squash);
      const p1 = toScreen(c * (radius - tickLen), s2 * (radius - tickLen), ox, oy, squash);
      buf.capsule(p0[0], p0[1], p1[0], p1[1], lr, lr, 0.6 * pulse, 0.6 * pulse, 1);
    }
  }
  if (fadeOut > 0) return 1 - smoothstep(1 - fadeOut, 1, u);
  return 1;
}

export default { ...schema, prepare: () => ({}), render };
