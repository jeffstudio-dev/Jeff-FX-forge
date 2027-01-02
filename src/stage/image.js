// RGBA8 images for the demo stage, with the same rounding as Godot's Image, so the stage composites to the same bytes:
// colors are float32, writing a color truncates (c × 255, no rounding), blending is Color.blend in float32.

const f = Math.fround;

export class Img {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.data = new Uint8ClampedArray(w * h * 4);
  }
}

// a float color [r, g, b, a] → bytes (truncated like Image.set_pixel)
const toByte = (c) => (c <= 0 ? 0 : c >= 1 ? 255 : Math.trunc(c * 255));

export function setPixel(img, x, y, c) {
  const o = (y * img.w + x) * 4, d = img.data;
  d[o] = toByte(c[0]);
  d[o + 1] = toByte(c[1]);
  d[o + 2] = toByte(c[2]);
  d[o + 3] = toByte(c[3]);
}

// "#rrggbb" or "rrggbb" → float32 color like Color("rrggbb")
export function hexColor(s) {
  const h = s.replace("#", "");
  return [f(parseInt(h.slice(0, 2), 16) / 255), f(parseInt(h.slice(2, 4), 16) / 255), f(parseInt(h.slice(4, 6), 16) / 255), 1];
}

// Color.lerp (float32)
export function lerpColor(a, b, w) {
  w = f(w);
  return [f(a[0] + f(f(b[0] - a[0]) * w)), f(a[1] + f(f(b[1] - a[1]) * w)), f(a[2] + f(f(b[2] - a[2]) * w)), f(a[3] + f(f(b[3] - a[3]) * w))];
}

// Image.blend_rect(src, whole src, (x, y)): src pixels with any alpha are blended over dst with Color.blend (float32)
export function blendRect(dst, data, sw, sh, x, y) {
  const x0 = Math.max(0, x), y0 = Math.max(0, y);
  const x1 = Math.min(dst.w, x + sw), y1 = Math.min(dst.h, y + sh);
  const d = dst.data;
  for (let py = y0; py < y1; py++) {
    for (let px = x0; px < x1; px++) {
      const so = ((py - y) * sw + (px - x)) * 4;
      const sab = data[so + 3];
      if (sab === 0) continue;
      const o = (py * dst.w + px) * 4;
      if (sab === 255) { // opaque over anything: the source bytes come back unchanged
        d[o] = data[so]; d[o + 1] = data[so + 1]; d[o + 2] = data[so + 2]; d[o + 3] = 255;
        continue;
      }
      const oa = f(sab / 255), sa = f(1 - oa);
      const a = f(d[o + 3] / 255);
      const ra = f(f(a * sa) + oa);
      if (ra === 0) { d[o] = d[o + 1] = d[o + 2] = d[o + 3] = 0; continue; }
      for (let c = 0; c < 3; c++) {
        const dc = f(d[o + c] / 255), sc = f(data[so + c] / 255);
        d[o + c] = toByte(f(f(f(f(dc * a) * sa) + f(sc * oa)) / ra));
      }
      d[o + 3] = toByte(ra);
    }
  }
}

// Image.get_used_rect: [x, y, w, h] of pixels with alpha > 0, or null when empty
export function usedRect(data, w, h) {
  let x0 = w, y0 = h, x1 = -1, y1 = -1;
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (data[(y * w + x) * 4 + 3] === 0) continue;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
  }
  return x1 < 0 ? null : [x0, y0, x1 - x0 + 1, y1 - y0 + 1];
}
