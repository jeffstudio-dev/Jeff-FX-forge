// A small two-buffer pixel canvas for the robots: `color` holds opaque pixels (faded with ordered dither, never
// blended) and `light` holds additive glow that is composited on top at the end. Colors are 32-bit ABGR numbers
// (red in the low byte). Robots draw in local pixel coordinates around their origin (the feet, or the rotor hub).
// The two-buffer idea and the Bayer threshold follow pixelfx (MIT, see NOTICE.md); this is a fresh, minimal take.

export const rgb = (r, g, b) => (255 << 24) | ((b & 255) << 16) | ((g & 255) << 8) | (r & 255);
export const red = (c) => c & 255;
export const green = (c) => (c >>> 8) & 255;
export const blue = (c) => (c >>> 16) & 255;
const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

/** "#rgb" or "#rrggbb" to a color number. */
export function hex(h) {
  if (typeof h === "number") return h;
  let s = h.replace("#", "");
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  const v = parseInt(s.slice(0, 6), 16);
  return rgb((v >> 16) & 255, (v >> 8) & 255, v & 255);
}
/** Blend a toward b by t (0..1). */
export function mix(a, b, t) {
  t = clamp01(t);
  return rgb(red(a) + (red(b) - red(a)) * t, green(a) + (green(b) - green(a)) * t, blue(a) + (blue(b) - blue(a)) * t);
}
export const ramp = (list) => list.map(hex);

// 4×4 ordered thresholds: a pixel at alpha a is drawn when a is above its cell's threshold.
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);

export class Canvas {
  constructor(w, h) {
    this.w = w; this.h = h;
    this.C = new Uint32Array(w * h);
    this.L = new Uint32Array(w * h);
    this.tx = 0; this.ty = 0;
  }
  /** Put the robot's origin at (x, y) on the canvas (whole pixels). */
  place(x, y) { this.tx = x; this.ty = y; return this; }
  // the canvas pixel of the local pixel cell holding (x, y)
  cellX(x) { return Math.floor(this.tx + Math.floor(x) + 0.5); }
  cellY(x, y) { return Math.floor(this.ty + Math.floor(y) + 0.5); }

  // ---- raw writes in canvas space. Color 0 means "nothing" and never erases.
  put(sx, sy, c, a = 1) {
    if (!c) return;
    if (a < 1 && a <= BAYER[((sy & 3) << 2) | (sx & 3)]) return;
    if (sx < 0 || sy < 0 || sx >= this.w || sy >= this.h) return;
    this.C[sy * this.w + sx] = c;
  }
  add(sx, sy, c, k = 1) {
    if (k <= 0.004 || sx < 0 || sy < 0 || sx >= this.w || sy >= this.h) return;
    const i = sy * this.w + sx, d = this.L[i];
    const r = Math.min(255, (d & 255) + (c & 255) * k) | 0;
    const g = Math.min(255, ((d >>> 8) & 255) + ((c >>> 8) & 255) * k) | 0;
    const b = Math.min(255, ((d >>> 16) & 255) + ((c >>> 16) & 255) * k) | 0;
    this.L[i] = (255 << 24) | (b << 16) | (g << 8) | r;
  }

  // ---- local space
  /** One opaque pixel. */
  px(x, y, c) { this.put(this.cellX(x, y), this.cellY(x, y), c, 1); }
  /** One pixel at alpha a, faded by ordered dither. */
  dot(x, y, c, a = 1) { if (a > 0) this.put(this.cellX(x, y), this.cellY(x, y), c, a); }
  /** Add light to one pixel. */
  light(x, y, c, k = 1) { this.add(this.cellX(x, y), this.cellY(x, y), c, k); }
  /** Round glow: k at the center, (1 - d)² falloff to 0 at radius r. */
  glow(x, y, r, c, k = 0.5) {
    if (r < 1 || k <= 0.004) return;
    const cx = this.tx + x, cy = this.ty + y;
    const x0 = Math.floor(cx - r), x1 = Math.ceil(cx + r), y0 = Math.floor(cy - r), y1 = Math.ceil(cy + r);
    for (let sy = y0; sy <= y1; sy++) {
      const dy = (sy + 0.5 - cy) / r;
      for (let sx = x0; sx <= x1; sx++) {
        const dx = (sx + 0.5 - cx) / r, d = dx * dx + dy * dy;
        if (d >= 1) continue;
        const f = 1 - Math.sqrt(d);
        this.add(sx, sy, c, f * f * k);
      }
    }
  }
  /** Glow around a segment, same falloff across it. */
  glowLine(x0, y0, x1, y1, r, c, k = 0.5) {
    if (r < 1 || k <= 0.004) return;
    const ax = this.tx + x0, ay = this.ty + y0, bx = this.tx + x1, by = this.ty + y1;
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
    const X0 = Math.floor(Math.min(ax, bx) - r), X1 = Math.ceil(Math.max(ax, bx) + r);
    const Y0 = Math.floor(Math.min(ay, by) - r), Y1 = Math.ceil(Math.max(ay, by) + r);
    for (let sy = Y0; sy <= Y1; sy++)
      for (let sx = X0; sx <= X1; sx++) {
        const px = sx + 0.5, py = sy + 0.5, u = clamp01(((px - ax) * dx + (py - ay) * dy) / L2);
        const ex = ax + dx * u - px, ey = ay + dy * u - py, d = Math.sqrt(ex * ex + ey * ey) / r;
        if (d >= 1) continue;
        const f = 1 - d;
        this.add(sx, sy, c, f * f * k);
      }
  }

  /**
   * Color plus light over a transparent background, written into a Jeff FX layer buffer as direct color
   * (buf.rgb, 0..1 per channel, and buf.a). Light over an empty pixel becomes a translucent glow pixel.
   */
  toBuffer(buf, lightK = 1) {
    const { w, h, C, L } = this;
    const rgbv = buf.rgb ?? (buf.rgb = new Float32Array(buf.w * buf.h * 3)), av = buf.a;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = y * w + x, c = C[i], l = L[i] & 0xffffff;
        if (!c && !l) continue;
        let r = c & 255, g = (c >>> 8) & 255, b = (c >>> 16) & 255, a = c >>> 24;
        if (l) {
          const lr = (l & 255) * lightK, lg = ((l >>> 8) & 255) * lightK, lb = ((l >>> 16) & 255) * lightK;
          if (a < 255) {
            const pa = a / 255, pr = r * pa + lr, pg = g * pa + lg, pb = b * pa + lb;
            const na = Math.min(1, Math.max(pa, Math.max(lr, lg, lb) / 255));
            if (na > 0) { r = Math.min(255, pr / na); g = Math.min(255, pg / na); b = Math.min(255, pb / na); a = na * 255; }
          } else {
            r = Math.min(255, r + lr); g = Math.min(255, g + lg); b = Math.min(255, b + lb);
          }
        }
        if (a <= 0) continue;
        if (x >= buf.w || y >= buf.h) continue;
        const j = y * buf.w + x;
        rgbv[j * 3] = r / 255; rgbv[j * 3 + 1] = g / 255; rgbv[j * 3 + 2] = b / 255;
        av[j] = a / 255;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    if (x1 >= x0) buf.touch(x0, y0, x1, y1);
    return buf;
  }
}
