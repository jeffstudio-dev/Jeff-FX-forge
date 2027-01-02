// One layer's intensity canvas for one frame.
//   v: brightness 0..1 (which step of the palette ramp)
//   a: visibility 0..1 (0 = empty; below 1 the layer's dissolve mode applies)
// Every write keeps the larger value (max blending).
// An optional additive light layer (l / lt) is allocated on the first glow() call:
//   l: light intensity (adds up), lt: intensity-weighted tone (0 = darkest palette color, 1 = brightest).
// A module may instead fill rgb (r, g, b 0..1 per pixel, with a as alpha) to bring its own colors: the
// compositor then copies them without a palette (see Post.shadeRGB). Nothing else uses it.

const floori = Math.floor, ceili = Math.ceil;
const mini = (a, b) => (a < b ? a : b);
const maxi = (a, b) => (a > b ? a : b);

export class Buffer {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    this.v = new Float32Array(w * h);
    this.a = new Float32Array(w * h);
    this.x0 = w; this.y0 = h; this.x1 = -1; this.y1 = -1;
    this.l = null;
    this.lt = null;
    this.rgb = null;
    this.lx0 = w; this.ly0 = h; this.lx1 = -1; this.ly1 = -1;
  }

  isEmpty() { return this.x1 < this.x0; }
  hasLight() { return this.lx1 >= this.lx0; }

  // Round light: intensity k at the center, fading to 0 at radius r ((1 - d)² falloff);
  // squash < 1 flattens it into an ellipse (a pool of light on the ground).
  glow(cx, cy, r, k, tone = 0.6, squash = 1.0) {
    if (r < 1 || k <= 0.004) return;
    const w = this.w, h = this.h;
    const ry = r * squash;
    const xa = maxi(floori(cx - r), 0), xb = mini(ceili(cx + r), w - 1);
    const ya = maxi(floori(cy - ry), 0), yb = mini(ceili(cy + ry), h - 1);
    if (xa > xb || ya > yb) return;
    if (!this.l) {
      this.l = new Float32Array(w * h);
      this.lt = new Float32Array(w * h);
    }
    const l = this.l, lt = this.lt;
    const invR = 1 / r, invRy = 1 / (ry > 0.5 ? ry : 0.5);
    for (let y = ya; y <= yb; y++) {
      const dy = (y + 0.5 - cy) * invRy, dy2 = dy * dy, row = y * w;
      for (let x = xa; x <= xb; x++) {
        const dx = (x + 0.5 - cx) * invR, d2 = dx * dx + dy2;
        if (d2 >= 1) continue;
        const f = 1 - Math.sqrt(d2), add = f * f * k;
        l[row + x] += add;
        lt[row + x] += add * tone;
      }
    }
    this.lx0 = mini(this.lx0, xa); this.ly0 = mini(this.ly0, ya);
    this.lx1 = maxi(this.lx1, xb); this.ly1 = maxi(this.ly1, yb);
  }

  touch(xa, ya, xb, yb) {
    this.x0 = mini(this.x0, maxi(xa, 0));
    this.y0 = mini(this.y0, maxi(ya, 0));
    this.x1 = maxi(this.x1, mini(xb, this.w - 1));
    this.y1 = maxi(this.y1, mini(yb, this.h - 1));
  }

  plot(x, y, val, alpha) {
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x;
    if (val > this.v[i]) this.v[i] = val;
    if (alpha > this.a[i]) this.a[i] = alpha;
    this.touch(x, y, x, y);
  }

  // Filled circle, brightness from v_center at the middle to v_edge at the rim.
  disc(cx, cy, r, vCenter, vEdge, alpha) {
    if (r <= 0) return;
    const w = this.w, v = this.v, a = this.a;
    const xa = maxi(floori(cx - r), 0), xb = mini(ceili(cx + r), w - 1);
    const ya = maxi(floori(cy - r), 0), yb = mini(ceili(cy + r), this.h - 1);
    if (xa > xb || ya > yb) return;
    const r2 = r * r, invR = 1 / r, dv = vEdge - vCenter;
    let drew = false;
    for (let y = ya; y <= yb; y++) {
      const dy = y + 0.5 - cy, dy2 = dy * dy, row = y * w;
      for (let x = xa; x <= xb; x++) {
        const dx = x + 0.5 - cx, d2 = dx * dx + dy2;
        if (d2 > r2) continue;
        const val = vCenter + dv * Math.sqrt(d2) * invR, i = row + x;
        if (val > v[i]) v[i] = val;
        if (alpha > a[i]) a[i] = alpha;
        drew = true;
      }
    }
    if (drew) this.touch(xa, ya, xb, yb);
  }

  // Smoke puff: a disc lit from the top left (dust, smoke). soft > 0 makes the rim more transparent.
  puff(cx, cy, r, val, alpha, soft = 0) {
    if (r <= 0) return;
    const w = this.w, v = this.v, a = this.a;
    const xa = maxi(floori(cx - r), 0), xb = mini(ceili(cx + r), w - 1);
    const ya = maxi(floori(cy - r), 0), yb = mini(ceili(cy + r), this.h - 1);
    if (xa > xb || ya > yb) return;
    const r2 = r * r, k = 0.65 / r;
    let drew = false;
    for (let y = ya; y <= yb; y++) {
      const dy = y + 0.5 - cy, dy2 = dy * dy, row = y * w;
      for (let x = xa; x <= xb; x++) {
        const dx = x + 0.5 - cx, d2 = dx * dx + dy2;
        if (d2 > r2) continue;
        let lit = 0.5 - (dx * 0.3 + dy * 0.7) * k;
        lit = lit < 0 ? 0 : lit > 1 ? 1 : lit;
        const val2 = val * (0.5 + 0.5 * lit);
        const al = soft <= 0 ? alpha : alpha * (1 - soft * d2 / r2);
        const i = row + x;
        if (val2 > v[i]) v[i] = val2;
        if (al > a[i]) a[i] = al;
        drew = true;
      }
    }
    if (drew) this.touch(xa, ya, xb, yb);
  }

  // Line segment with tapering radius and brightness (a capsule).
  capsule(ax, ay, bx, by, r0, r1, v0, v1, alpha) {
    const rm = r0 > r1 ? r0 : r1;
    if (rm <= 0) return;
    const w = this.w, v = this.v, a = this.a;
    const xa = maxi(floori((ax < bx ? ax : bx) - rm), 0), xb = mini(ceili((ax > bx ? ax : bx) + rm), w - 1);
    const ya = maxi(floori((ay < by ? ay : by) - rm), 0), yb = mini(ceili((ay > by ? ay : by) + rm), this.h - 1);
    if (xa > xb || ya > yb) return;
    const dx = bx - ax, dy = by - ay, len2 = dx * dx + dy * dy;
    const invLen2 = len2 < 0.000001 ? 0 : 1 / len2;
    const dr = r1 - r0, dvv = v1 - v0;
    let drew = false;
    for (let y = ya; y <= yb; y++) {
      const py = y + 0.5 - ay, row = y * w;
      for (let x = xa; x <= xb; x++) {
        const px = x + 0.5 - ax;
        let t = (px * dx + py * dy) * invLen2;
        if (t < 0) t = 0; else if (t > 1) t = 1;
        const qx = px - dx * t, qy = py - dy * t, rr = r0 + dr * t;
        if (qx * qx + qy * qy > rr * rr) continue;
        const val = v0 + dvv * t, i = row + x;
        if (val > v[i]) v[i] = val;
        if (alpha > a[i]) a[i] = alpha;
        drew = true;
      }
    }
    if (drew) this.touch(xa, ya, xb, yb);
  }

  // 1-pixel line (Bresenham).
  linePx(xa, ya, xb, yb, val, alpha) {
    const w = this.w, h = this.h, v = this.v, a = this.a;
    const dx = Math.abs(xb - xa), dy = -Math.abs(yb - ya);
    const sx = xa < xb ? 1 : -1, sy = ya < yb ? 1 : -1;
    let err = dx + dy, x = xa, y = ya;
    for (;;) {
      if (x >= 0 && y >= 0 && x < w && y < h) {
        const i = y * w + x;
        if (val > v[i]) v[i] = val;
        if (alpha > a[i]) a[i] = alpha;
      }
      if (x === xb && y === yb) break;
      const e2 = 2 * err;
      if (e2 >= dy) { err += dy; x += sx; }
      if (e2 <= dx) { err += dx; y += sy; }
    }
    this.touch(mini(xa, xb), mini(ya, yb), maxi(xa, xb), maxi(ya, yb));
  }

  // Filled rectangle (integer pixel coordinates).
  rect(rx, ry, rw, rh, val, alpha) {
    const w = this.w, v = this.v, a = this.a;
    const xa = maxi(rx, 0), ya = maxi(ry, 0);
    const xb = mini(rx + rw - 1, w - 1), yb = mini(ry + rh - 1, this.h - 1);
    if (xa > xb || ya > yb) return;
    for (let y = ya; y <= yb; y++) {
      const row = y * w;
      for (let x = xa; x <= xb; x++) {
        const i = row + x;
        if (val > v[i]) v[i] = val;
        if (alpha > a[i]) a[i] = alpha;
      }
    }
    this.touch(xa, ya, xb, yb);
  }

  // Diamond (|dx| + |dy| ≤ r), brightness from center to rim.
  diamond(cx, cy, r, vCenter, vEdge, alpha) {
    if (r <= 0) return;
    const w = this.w, v = this.v, a = this.a;
    const xa = maxi(floori(cx - r), 0), xb = mini(ceili(cx + r), w - 1);
    const ya = maxi(floori(cy - r), 0), yb = mini(ceili(cy + r), this.h - 1);
    if (xa > xb || ya > yb) return;
    const invR = 1 / r, dv = vEdge - vCenter;
    let drew = false;
    for (let y = ya; y <= yb; y++) {
      const dy = Math.abs(y + 0.5 - cy), row = y * w;
      for (let x = xa; x <= xb; x++) {
        const d = Math.abs(x + 0.5 - cx) + dy;
        if (d > r) continue;
        const val = vCenter + dv * d * invR, i = row + x;
        if (val > v[i]) v[i] = val;
        if (alpha > a[i]) a[i] = alpha;
        drew = true;
      }
    }
    if (drew) this.touch(xa, ya, xb, yb);
  }

  // Polyline of equal-width capsules; points are [x, y] pairs (single precision).
  polyline(points, radius, val, alpha, closed = false) {
    const n = points.length;
    if (n < 2) {
      if (n === 1) this.disc(points[0][0], points[0][1], radius > 0.5 ? radius : 0.5, val, val, alpha);
      return;
    }
    const last = closed ? n : n - 1;
    for (let i = 0; i < last; i++) {
      const p0 = points[i], p1 = points[(i + 1) % n];
      this.capsule(p0[0], p0[1], p1[0], p1[1], radius, radius, val, val, alpha);
    }
  }

  // Filled ellipse, brightness from center to rim.
  ellipse(cx, cy, rx, ry, vCenter, vEdge, alpha) {
    if (rx <= 0 || ry <= 0) return;
    const w = this.w, v = this.v, a = this.a;
    const xa = maxi(floori(cx - rx), 0), xb = mini(ceili(cx + rx), w - 1);
    const ya = maxi(floori(cy - ry), 0), yb = mini(ceili(cy + ry), this.h - 1);
    if (xa > xb || ya > yb) return;
    const irx = 1 / rx, iry = 1 / ry, dv = vEdge - vCenter;
    let drew = false;
    for (let y = ya; y <= yb; y++) {
      const dy = (y + 0.5 - cy) * iry, dy2 = dy * dy, row = y * w;
      for (let x = xa; x <= xb; x++) {
        const dx = (x + 0.5 - cx) * irx, d2 = dx * dx + dy2;
        if (d2 > 1) continue;
        const val = vCenter + dv * Math.sqrt(d2), i = row + x;
        if (val > v[i]) v[i] = val;
        if (alpha > a[i]) a[i] = alpha;
        drew = true;
      }
    }
    if (drew) this.touch(xa, ya, xb, yb);
  }

  // Filled polygon (scanline, even-odd), sampled at pixel centers. Points are [x, y] pairs (single precision).
  polygon(points, val, alpha) {
    const n = points.length;
    if (n < 3) return;
    const w = this.w, v = this.v, a = this.a;
    let minY = Infinity, maxY = -Infinity, minX = Infinity, maxX = -Infinity;
    for (const p of points) {
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
    }
    const ya = maxi(floori(minY), 0), yb = mini(ceili(maxY), this.h - 1);
    let drew = false;
    const xs = [];
    for (let y = ya; y <= yb; y++) {
      const sy = y + 0.5;
      xs.length = 0;
      for (let k = 0; k < n; k++) {
        const p0 = points[k], p1 = points[(k + 1) % n];
        if ((p0[1] <= sy && p1[1] > sy) || (p1[1] <= sy && p0[1] > sy)) {
          xs.push(Math.fround(p0[0] + (sy - p0[1]) / (p1[1] - p0[1]) * (p1[0] - p0[0])));
        }
      }
      if (xs.length < 2) continue;
      xs.sort((p, q) => p - q);
      const row = y * w;
      for (let k2 = 0; k2 + 1 < xs.length; k2 += 2) {
        const xa = maxi(ceili(xs[k2] - 0.5), 0), xb = mini(floori(xs[k2 + 1] - 0.5), w - 1);
        for (let x = xa; x <= xb; x++) {
          const i = row + x;
          if (val > v[i]) v[i] = val;
          if (alpha > a[i]) a[i] = alpha;
          drew = true;
        }
      }
    }
    if (drew) this.touch(maxi(floori(minX), 0), ya, mini(ceili(maxX), w - 1), yb);
  }
}
