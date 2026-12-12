// Per-frame compositing:
//   layer intensity maps → shading (palette + dither + dissolve) → stacked in order → orphan cleanup
//   → outline → soft glow → additive light → flip → RGBA8

import { BAYER4 } from "./palette.js?v=b4d6b2eef7";

export const Dissolve = { DITHER: 0, SHRINK: 1, DARKEN: 2, FADE: 3, TRANSLUCENT: 4 };
export const Outline = { NONE: 0, OUTER: 1, INNER: 2, SELECTIVE: 3 };

const mini = (a, b) => (a < b ? a : b);
const maxi = (a, b) => (a > b ? a : b);

export class Post {
  constructor(w, h) {
    this.w = w;
    this.h = h;
    const n = w * h;
    this.cr = new Float32Array(n);
    this.cg = new Float32Array(n);
    this.cb = new Float32Array(n);
    this.ca = new Float32Array(n);
    this.om = new Uint8Array(n); // 1 = opaque pixel that takes part in the outline
    this.dl = new Float32Array(n).fill(1); // dither-dissolve amount (1 = solid)
    this.kp = new Uint8Array(n); // 1 = intentional lone pixels (particles): not cleaned up
    this.bayer = BAYER4;
    this.bx0 = w; this.by0 = h; this.bx1 = -1; this.by1 = -1;
  }

  // parts: [{buf, fade, r, g, b (palette channels dark → bright), outline, dissolve, keep}]
  run(parts, s) {
    this.bayer = s.bayer;
    for (const part of parts) this.shade(part, s);
    if (this.bx1 >= this.bx0) {
      if (s.cleanup) this.removeOrphans();
      if (s.min_cluster > 1) this.removeSmallClusters(s.min_cluster);
      const omode = s.outline, ow = s.outline_width;
      if (omode === Outline.INNER) this.outlineInner(ow, s.outline_square, s.outline_rgb);
      else if (omode !== Outline.NONE) {
        this.grow(ow);
        this.outlineOuter(ow, s.outline_square, s.outline_rgb, omode === Outline.SELECTIVE);
      }
      if (s.soft > 0) {
        const rad = 1 + Math.round(s.soft * 3);
        this.grow(rad * 2);
        this.glow(rad, s.soft, s.alpha_levels, s.glow_rgb);
      }
    }
    this.light(parts, s.light ?? 1);
    return this.pack(s.flip_h, s.flip_v);
  }

  grow(d) {
    this.bx0 = maxi(this.bx0 - d, 0);
    this.by0 = maxi(this.by0 - d, 0);
    this.bx1 = mini(this.bx1 + d, this.w - 1);
    this.by1 = mini(this.by1 + d, this.h - 1);
  }

  shade(part, s) {
    const buf = part.buf, fade = part.fade;
    if (buf.isEmpty() || fade <= 0) return;
    if (buf.rgb) return this.shadeRGB(part);
    const w = this.w, lv = buf.v, la = buf.a;
    const pr = part.r, pg = part.g, pb = part.b;
    const dtab = s.dither_tab, bayer = this.bayer;
    let dmode = part.dissolve ?? -1;
    if (dmode < 0) dmode = s.dissolve;
    const levels = s.alpha_levels, flevels = levels;
    const steps = pr.length, fsteps = steps;
    const damt = s.dither_strength / fsteps;
    const oflag = part.outline ? 1 : 0;
    const kflag = part.keep ? 1 : 0;
    const { cr, cg, cb, ca, om, dl, kp } = this;
    this.bx0 = mini(this.bx0, buf.x0);
    this.by0 = mini(this.by0, buf.y0);
    this.bx1 = maxi(this.bx1, buf.x1);
    this.by1 = maxi(this.by1, buf.y1);
    for (let y = buf.y0; y <= buf.y1; y++) {
      const row = y * w, yb = (y & 3) << 2;
      for (let x = buf.x0; x <= buf.x1; x++) {
        const i = row + x;
        const av = la[i];
        if (av <= 0) continue;
        const ea = av * fade;
        let vv = lv[i];
        let alpha = 1, dith = 1;
        if (ea < 1) {
          if (dmode === Dissolve.DITHER || (dmode === Dissolve.FADE && levels <= 1)) {
            if (ea <= bayer[yb | (x & 3)]) continue;
            dith = ea;
          } else if (dmode === Dissolve.SHRINK) {
            if (vv < 1 - ea) continue;
          } else if (dmode === Dissolve.DARKEN) {
            vv -= 1 - ea;
            if (vv < 0) continue;
          } else if (dmode === Dissolve.TRANSLUCENT) {
            alpha = Math.floor(ea * 8 + bayer[yb | (x & 3)]) / 8;
            if (alpha <= 0) continue;
          } else {
            alpha = Math.ceil(ea * flevels) / flevels;
          }
        }
        let ci = Math.trunc((vv + (dtab[yb | (x & 3)] - 0.5) * damt) * fsteps);
        if (ci < 0) ci = 0;
        else if (ci >= steps) ci = steps - 1;
        if (alpha >= 1) {
          cr[i] = pr[ci]; cg[i] = pg[ci]; cb[i] = pb[ci]; ca[i] = 1;
          om[i] = oflag; dl[i] = dith; kp[i] = kflag;
        } else {
          const keep = ca[i] * (1 - alpha);
          const na = alpha + keep;
          cr[i] = (pr[ci] * alpha + cr[i] * keep) / na;
          cg[i] = (pg[ci] * alpha + cg[i] * keep) / na;
          cb[i] = (pb[ci] * alpha + cb[i] * keep) / na;
          ca[i] = na;
          if (oflag === 1 && na >= 0.5) om[i] = 1;
          if (kflag === 1) kp[i] = 1;
        }
      }
    }
  }

  // A layer that brings its own colors (buf.rgb: r, g, b 0..1 per pixel, e.g. the robots' pre-lit sprites):
  // copied as is, no palette, dither or dissolve; translucent pixels blend over what's below.
  shadeRGB(part) {
    const buf = part.buf, fade = part.fade, w = this.w, rgb = buf.rgb, la = buf.a;
    const oflag = part.outline ? 1 : 0, kflag = part.keep ? 1 : 0;
    const { cr, cg, cb, ca, om, dl, kp } = this;
    this.bx0 = mini(this.bx0, buf.x0);
    this.by0 = mini(this.by0, buf.y0);
    this.bx1 = maxi(this.bx1, buf.x1);
    this.by1 = maxi(this.by1, buf.y1);
    for (let y = buf.y0; y <= buf.y1; y++) {
      const row = y * w;
      for (let x = buf.x0; x <= buf.x1; x++) {
        const i = row + x, alpha = la[i] * fade;
        if (alpha <= 0) continue;
        const r = rgb[i * 3], g = rgb[i * 3 + 1], b = rgb[i * 3 + 2];
        if (alpha >= 1) {
          cr[i] = r; cg[i] = g; cb[i] = b; ca[i] = 1;
          om[i] = oflag; dl[i] = 1; kp[i] = kflag;
        } else {
          const keep = ca[i] * (1 - alpha), na = alpha + keep;
          cr[i] = (r * alpha + cr[i] * keep) / na;
          cg[i] = (g * alpha + cg[i] * keep) / na;
          cb[i] = (b * alpha + cb[i] * keep) / na;
          ca[i] = na;
          if (oflag === 1 && na >= 0.5) om[i] = 1;
          if (kflag === 1) kp[i] = 1;
        }
      }
    }
  }

  // Remove single pixels with no neighbour among the 8 around them (dither patterns and particles are kept).
  removeOrphans() {
    const { w, h, ca, dl, kp, om } = this;
    const kill = [];
    for (let y = this.by0; y <= this.by1; y++) {
      const row = y * w, up = y > 0, down = y < h - 1;
      for (let x = this.bx0; x <= this.bx1; x++) {
        const i = row + x;
        if (ca[i] <= 0 || dl[i] < 1 || kp[i] === 1) continue;
        const left = x > 0, right = x < w - 1;
        if (left && ca[i - 1] > 0) continue;
        if (right && ca[i + 1] > 0) continue;
        if (up && (ca[i - w] > 0 || (left && ca[i - w - 1] > 0) || (right && ca[i - w + 1] > 0))) continue;
        if (down && (ca[i + w] > 0 || (left && ca[i + w - 1] > 0) || (right && ca[i + w + 1] > 0))) continue;
        kill.push(i);
      }
    }
    for (const i of kill) { ca[i] = 0; om[i] = 0; }
  }

  // Remove 8-connected clusters smaller than minSize.
  removeSmallClusters(minSize) {
    const { w, h, ca, dl, kp, om } = this;
    const seen = new Uint8Array(w * h);
    const stack = [], comp = [];
    for (let y = this.by0; y <= this.by1; y++) {
      for (let x = this.bx0; x <= this.bx1; x++) {
        const start = y * w + x;
        if (seen[start] === 1 || ca[start] <= 0 || dl[start] < 1 || kp[start] === 1) continue;
        comp.length = 0;
        stack.length = 0;
        stack.push(start);
        seen[start] = 1;
        while (stack.length) {
          const i = stack.pop();
          comp.push(i);
          const px = i % w, py = Math.trunc(i / w);
          for (let oy = -1; oy <= 1; oy++) {
            const ny = py + oy;
            if (ny < 0 || ny >= h) continue;
            for (let ox = -1; ox <= 1; ox++) {
              const nx = px + ox;
              if (nx < 0 || nx >= w) continue;
              const j = ny * w + nx;
              if (seen[j] === 0 && ca[j] > 0 && dl[j] >= 1 && kp[j] === 0) {
                seen[j] = 1;
                stack.push(j);
              }
            }
          }
        }
        if (comp.length < minSize) for (const i of comp) { ca[i] = 0; om[i] = 0; }
      }
    }
  }

  outlineOuter(width, square, oc, selective) {
    const { w, h, ca, om, dl, cr, cg, cb } = this;
    const n = w * h;
    let front = new Uint8Array(n);
    for (let y = this.by0; y <= this.by1; y++) {
      const row = y * w;
      for (let x = this.bx0; x <= this.bx1; x++) {
        const i = row + x;
        if (om[i] === 1 && ca[i] >= 0.5) front[i] = 1;
      }
    }
    for (let ring = 0; ring < width; ring++) {
      const add = [], src = [];
      for (let y = this.by0; y <= this.by1; y++) {
        const row = y * w;
        for (let x = this.bx0; x <= this.bx1; x++) {
          const i = row + x;
          if (ca[i] >= 0.5) continue;
          let j = -1;
          if (x > 0 && front[i - 1] === 1) j = i - 1;
          else if (x < w - 1 && front[i + 1] === 1) j = i + 1;
          else if (y > 0 && front[i - w] === 1) j = i - w;
          else if (y < h - 1 && front[i + w] === 1) j = i + w;
          else if (square) {
            if (x > 0 && y > 0 && front[i - w - 1] === 1) j = i - w - 1;
            else if (x < w - 1 && y > 0 && front[i - w + 1] === 1) j = i - w + 1;
            else if (x > 0 && y < h - 1 && front[i + w - 1] === 1) j = i + w - 1;
            else if (x < w - 1 && y < h - 1 && front[i + w + 1] === 1) j = i + w + 1;
          }
          if (j < 0) continue;
          const dj = dl[j];
          if (dj < 1 && this.bayer[((y & 3) << 2) | (x & 3)] >= dj) continue;
          add.push(i);
          src.push(j);
        }
      }
      const next = new Uint8Array(n);
      for (let q = 0; q < add.length; q++) {
        const i = add[q], j = src[q];
        if (selective) {
          cr[i] = cr[j] * 0.42;
          cg[i] = cg[j] * 0.40;
          cb[i] = cb[j] * 0.50 + 0.02;
        } else {
          cr[i] = oc.r; cg[i] = oc.g; cb[i] = oc.b;
        }
        ca[i] = ca[j] < 1 ? ca[j] : 1;
        dl[i] = dl[j];
        next[i] = 1;
      }
      front = next;
    }
  }

  outlineInner(width, square, oc) {
    const { w, h, ca, om, cr, cg, cb } = this;
    const mask = new Uint8Array(w * h);
    for (let y = this.by0; y <= this.by1; y++) {
      const row = y * w;
      for (let x = this.bx0; x <= this.bx1; x++) {
        const i = row + x;
        if (om[i] === 1 && ca[i] >= 0.5) mask[i] = 1;
      }
    }
    for (let ring = 0; ring < width; ring++) {
      const edge = [];
      for (let y = this.by0; y <= this.by1; y++) {
        const row = y * w;
        for (let x = this.bx0; x <= this.bx1; x++) {
          const i = row + x;
          if (mask[i] === 0) continue;
          let outside = (x > 0 && mask[i - 1] === 0) || (x < w - 1 && mask[i + 1] === 0) || (y > 0 && mask[i - w] === 0) || (y < h - 1 && mask[i + w] === 0);
          if (!outside && square) {
            outside = (x > 0 && y > 0 && mask[i - w - 1] === 0) || (x < w - 1 && y > 0 && mask[i - w + 1] === 0) ||
              (x > 0 && y < h - 1 && mask[i + w - 1] === 0) || (x < w - 1 && y < h - 1 && mask[i + w + 1] === 0);
          }
          if (outside) edge.push(i);
        }
      }
      for (const i of edge) { cr[i] = oc.r; cg[i] = oc.g; cb[i] = oc.b; mask[i] = 0; }
    }
  }

  // Soft glow: blur the image twice and lay it under as stepped translucent halo.
  glow(rad, soft, levels, gc) {
    const { w, h, ca, cr, cg, cb } = this;
    const n = w * h;
    const sa = new Float32Array(n), sr = new Float32Array(n), sg = new Float32Array(n), sb = new Float32Array(n);
    for (let y = this.by0; y <= this.by1; y++) {
      const row = y * w;
      for (let x = this.bx0; x <= this.bx1; x++) {
        const i = row + x, al = ca[i];
        sa[i] = al; sr[i] = cr[i] * al; sg[i] = cg[i] * al; sb[i] = cb[i] * al;
      }
    }
    const ba = this.boxBlur(this.boxBlur(sa, rad), rad);
    const br = this.boxBlur(this.boxBlur(sr, rad), rad);
    const bgr = this.boxBlur(this.boxBlur(sg, rad), rad);
    const bb = this.boxBlur(this.boxBlur(sb, rad), rad);
    const gl = levels > 2 ? levels : 2;
    const strength = (0.6 + 0.6 * soft) * 1.6;
    for (let y = this.by0; y <= this.by1; y++) {
      const row = y * w;
      for (let x = this.bx0; x <= this.bx1; x++) {
        const i = row + x, oa = ca[i];
        if (oa >= 1) continue;
        const bl = ba[i];
        let gv = bl * strength;
        if (gv > 0.75) gv = 0.75;
        gv = Math.floor(gv * gl + 0.5) / gl;
        if (gv <= 0) continue;
        let gr = gc.r, gg = gc.g, gb = gc.b;
        if (bl > 0.001) {
          gr = br[i] / bl + (1 - br[i] / bl) * 0.25;
          gg = bgr[i] / bl + (1 - bgr[i] / bl) * 0.25;
          gb = bb[i] / bl + (1 - bb[i] / bl) * 0.25;
        }
        const keep = gv * (1 - oa), na = oa + keep;
        cr[i] = (cr[i] * oa + gr * keep) / na;
        cg[i] = (cg[i] * oa + gg * keep) / na;
        cb[i] = (cb[i] * oa + gb * keep) / na;
        ca[i] = na;
      }
    }
  }

  // Additive light from every layer, quantized to 16 steps with a 4×4 dither between steps.
  light(parts, k) {
    if (k <= 0) return;
    const { w, h, ca, cr, cg, cb } = this;
    const lit = [];
    let lx0 = w, ly0 = h, lx1 = -1, ly1 = -1;
    for (const part of parts) {
      const buf = part.buf;
      if (!buf.hasLight() || part.fade <= 0) continue;
      lit.push(part);
      lx0 = mini(lx0, buf.lx0); ly0 = mini(ly0, buf.ly0);
      lx1 = maxi(lx1, buf.lx1); ly1 = maxi(ly1, buf.ly1);
    }
    if (!lit.length) return;
    const n = w * h;
    const sr = new Float32Array(n), sg = new Float32Array(n), sb = new Float32Array(n);
    for (const part of lit) {
      const buf = part.buf, ll = buf.l, lt = buf.lt;
      const pr = part.r, pg = part.g, pb = part.b;
      const top = pr.length - 1;
      const kk = k * part.fade;
      for (let y = buf.ly0; y <= buf.ly1; y++) {
        const row = y * w;
        for (let x = buf.lx0; x <= buf.lx1; x++) {
          const i = row + x, li = ll[i];
          if (li <= 0) continue;
          let q = lt[i] / li;
          q = q < 0 ? 0 : q > 1 ? 1 : q;
          const pos = q * top;
          const j = Math.trunc(pos), j2 = j + 1 < top ? j + 1 : top, f = pos - j;
          const e = li * kk;
          sr[i] += (pr[j] + (pr[j2] - pr[j]) * f) * e;
          sg[i] += (pg[j] + (pg[j2] - pg[j]) * f) * e;
          sb[i] += (pb[j] + (pb[j2] - pb[j]) * f) * e;
        }
      }
    }
    this.bx0 = mini(this.bx0, lx0); this.by0 = mini(this.by0, ly0);
    this.bx1 = maxi(this.bx1, lx1); this.by1 = maxi(this.by1, ly1);
    const bayer = this.bayer;
    for (let y = ly0; y <= ly1; y++) {
      const row = y * w, yb = (y & 3) << 2;
      for (let x = lx0; x <= lx1; x++) {
        const i = row + x;
        let lr = sr[i], lg = sg[i], lb = sb[i];
        const m = lr > (lg > lb ? lg : lb) ? lr : (lg > lb ? lg : lb);
        if (m <= 0) continue;
        const q = Math.floor(m * 16 + bayer[yb | (x & 3)]) / 16;
        if (q <= 0) continue;
        const sc = q / m;
        lr *= sc; lg *= sc; lb *= sc;
        const oa = ca[i];
        if (oa >= 1) {
          cr[i] = Math.min(cr[i] + lr, 1);
          cg[i] = Math.min(cg[i] + lg, 1);
          cb[i] = Math.min(cb[i] + lb, 1);
          continue;
        }
        const mq = oa > q ? oa : q;
        const na = 1 < mq ? 1 : mq;
        cr[i] = Math.min((cr[i] * oa + lr) / na, 1);
        cg[i] = Math.min((cg[i] * oa + lg) / na, 1);
        cb[i] = Math.min((cb[i] * oa + lb) / na, 1);
        ca[i] = na;
      }
    }
  }

  // Box blur over the current content area (sliding window, cost independent of the radius).
  boxBlur(src, rad) {
    const { w, h } = this;
    const n = w * h;
    const tmp = new Float32Array(n), out = new Float32Array(n);
    const inv = 1 / (rad * 2 + 1);
    const { bx0, by0, bx1, by1 } = this;
    for (let y = by0; y <= by1; y++) {
      const row = y * w;
      let acc = 0;
      for (let xx = bx0; xx <= mini(bx0 + rad, bx1); xx++) acc += src[row + xx];
      for (let x = bx0; x <= bx1; x++) {
        tmp[row + x] = acc * inv;
        const addX = x + rad + 1;
        if (addX <= bx1) acc += src[row + addX];
        const remX = x - rad;
        if (remX >= bx0) acc -= src[row + remX];
      }
    }
    for (let x = bx0; x <= bx1; x++) {
      let acc = 0;
      for (let yy = by0; yy <= mini(by0 + rad, by1); yy++) acc += tmp[yy * w + x];
      for (let y = by0; y <= by1; y++) {
        out[y * w + x] = acc * inv;
        const addY = y + rad + 1;
        if (addY <= by1) acc += tmp[addY * w + x];
        const remY = y - rad;
        if (remY >= by0) acc -= tmp[remY * w + x];
      }
    }
    return out;
  }

  // Flip and pack into RGBA8 bytes.
  pack(flipH, flipV) {
    const { w, h, ca, cr, cg, cb } = this;
    const px = new Uint8ClampedArray(w * h * 4);
    let opaque = 0, edge = false;
    let qx0 = w, qy0 = h, qx1 = -1, qy1 = -1;
    const c255 = (v) => {
      const n = Math.trunc(v * 255 + 0.5);
      return n < 0 ? 0 : n > 255 ? 255 : n;
    };
    for (let y = this.by0; y <= this.by1; y++) {
      const row = y * w, ty = flipV ? h - 1 - y : y;
      for (let x = this.bx0; x <= this.bx1; x++) {
        const i = row + x;
        let a8 = Math.trunc(ca[i] * 255 + 0.5);
        if (a8 <= 0) continue;
        if (a8 > 255) a8 = 255;
        const tx = flipH ? w - 1 - x : x;
        const o = (ty * w + tx) * 4;
        px[o] = c255(cr[i]); px[o + 1] = c255(cg[i]); px[o + 2] = c255(cb[i]); px[o + 3] = a8;
        if (a8 >= 128) opaque += 1;
        if (tx === 0 || ty === 0 || tx === w - 1 || ty === h - 1) edge = true;
        qx0 = mini(qx0, tx); qy0 = mini(qy0, ty); qx1 = maxi(qx1, tx); qy1 = maxi(qy1, ty);
      }
    }
    const bbox = qx1 < qx0 ? [0, 0, 0, 0] : [qx0, qy0, qx1 - qx0 + 1, qy1 - qy0 + 1];
    return { pixels: px, opaque, edge, bbox };
  }
}
