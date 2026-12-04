// Wind blade orb: a glowing orb of wind with spinning streaks, inside a flattened whirlwind disc with spiral arms;
// flecks are drawn in along the arms. Hold mode loops in the palm; strike mode forms, pushes out and bursts.

import schema from "../schema/wind_orb.js?v=4f7e1c7b79";
import { PI, TAU, clamp, minf, maxf, roundi, fposmod, smoothstep } from "../core/math.js?v=4f7e1c7b79";

// mid value of each of the 8 palette steps: L0 darkest … L7 white
const L2 = 0.3125, L3 = 0.4375, L4 = 0.5625, L5 = 0.6875, L6 = 0.8125, L7 = 0.9375;
const K = 2.4; // how tightly the whirl spirals
const floori = Math.floor, ceili = Math.ceil;
const mini = (a, b) => (a < b ? a : b), maxi = (a, b) => (a > b ? a : b);

function prepare(p, ctx, rng) {
  const fa = [], fk = [], fo = [];
  for (let i = 0; i < Math.trunc(p.flecks); i++) {
    fa.push(rng.randf() * TAU);
    fk.push(rng.randi_range(2, 3));
    fo.push(rng.randf());
  }
  const ga = [], gr = [], go = [];
  for (let i = 0; i < 8; i++) {
    ga.push(rng.randf() * TAU);
    gr.push(rng.randf_range(0.35, 0.8));
    go.push(rng.randf());
  }
  const F = (a) => Float32Array.from(a);
  return { fa: F(fa), fk: Int32Array.from(fk), fo: F(fo), ga: F(ga), gr: F(gr), go: F(go), flip: ctx.cos_a < -0.01 ? -1 : 1 };
}

function render(buf, p, st, u, ctx) {
  let rOrb = p.radius, rDisc = p.disc;
  const tilt = p.tilt, flip = st.flip;
  let cx = ctx.ox, cy = ctx.oy;
  let orbA = 1, discA = 1, thr = 0.12, burstQ = 0;
  if (String(p.mode) === "strike") {
    const gEnd = p.grow_end, p0 = p.push_start, p1 = maxf(p.push_end, p0 + 0.01), travel = p.travel;
    if (u < gEnd) {
      const q = u / gEnd;
      let e = 1 - (1 - q) * (1 - q) * (1 - q);
      if (String(p.grow_ease) === "build") {
        e = 0.12 + 0.88 * Math.pow(q, 1.6);
        e *= 1 + 0.1 * q * Math.sin(q * TAU * p.pulses);
      }
      rOrb *= maxf(e, 0.08);
      rDisc *= e * e;
    }
    let d = 0;
    if (u >= p1) d = travel;
    else if (u > p0) {
      const q2 = (u - p0) / (p1 - p0);
      d = travel * q2 * q2 * (3 - 2 * q2);
    }
    cx += ctx.cos_a * d;
    cy += ctx.sin_a * d;
    if (u > p1) {
      burstQ = (u - p1) / (1 - p1);
      const bk = p.burst;
      rOrb *= 1 - 0.75 * burstQ;
      rDisc *= 1 + (bk - 1) * (1 - (1 - burstQ) * (1 - burstQ));
      orbA = 1 - smoothstep(0, 0.5, burstQ);
      discA = 1 - smoothstep(0.35, 1, burstQ);
      thr = 0.12 + 0.5 * burstQ;
    }
  }
  const om = TAU * fposmod(p.orb_spin * u, 1);
  const ph = fposmod(p.disc_spin * u, 1);
  const ax = p.axis;
  const ca = Math.cos(ax), sa = Math.sin(ax);
  const haze = p.haze, arcs = p.arcs;
  const eye = clamp(rOrb * 1.05 / maxf(rDisc, 0.001), 0, 0.9);
  const ry = rDisc * tilt;
  const shell = rOrb * 1.4;
  const ext = maxf(maxf(rDisc, shell), 1) + 1;
  const xa = maxi(floori(cx - ext), 0), xb = mini(ceili(cx + ext), buf.w - 1);
  const ya = maxi(floori(cy - maxf(ry, shell) - 1), 0), yb = mini(ceili(cy + maxf(ry, shell) + 1), buf.h - 1);
  if (xa > xb || ya > yb) return 1;
  const w = buf.w, bv = buf.v, ba = buf.a;
  for (let y = ya; y <= yb; y++) {
    const py = y + 0.5 - cy;
    for (let x = xa; x <= xb; x++) {
      const px = (x + 0.5 - cx) * flip;
      // whirlwind disc: value dv, visibility dvis; dline = a streak / the white rim (covers the orb's front)
      let dv = 0, dvis = 0, dline = false;
      const front = py > 0;
      if (rDisc > 0.5 && discA > 0) {
        const dx = px / rDisc, dy = py / maxf(ry, 0.001);
        const rho = Math.sqrt(dx * dx + dy * dy);
        if (rho <= 1 && rho >= eye) {
          const th = Math.atan2(dy, dx);
          const k = (rho - eye) / maxf(1 - eye, 0.001);
          const fade = 1 - smoothstep(0.62, 1, k);
          if (haze > 0) {
            dv = k > 0.25 ? L2 : L3;
            dvis = haze * 0.5 * (1 - smoothstep(0.75, 1, k)) * discA * (1 - burstQ);
          }
          if (k < 0.045) {
            const g = 0.5 + 0.5 * Math.cos(th * 9 - ph * TAU * 6);
            dv = g > 0.7 ? L7 : g > 0.3 ? L6 : L4;
            dvis = discA;
            dline = true;
          } else {
            const s = Math.log(maxf(rho, 0.02));
            const a1 = th + K * s + ph * TAU;
            const b1 = th + K * 1.35 * s + ph * TAU * 2;
            const one = Math.pow(0.5 + 0.5 * Math.cos(7 * a1 + 0.9 * Math.sin(3 * a1 + s * 4)), 26);
            const two = Math.pow(0.5 + 0.5 * Math.cos(11 * b1 + 1.3), 34) * 0.7;
            const three = Math.pow(0.5 + 0.5 * Math.cos(17 * (th + K * 0.8 * s + ph * TAU * 3)), 30) * 0.8 * maxf(0, 1 - k * 2.2);
            const dash = 0.55 + 0.45 * Math.sin(s * 22 - ph * TAU * 4 + a1 * 2);
            const inten = (one + two + three) * dash * fade * minf(1, (k - 0.04) * 4) * (0.45 + 0.55 * Math.sin(PI * minf(1, k * 1.25)));
            if (inten > thr) {
              dv = inten > 0.75 ? L7 : inten > 0.45 ? L6 : inten > 0.25 ? L5 : L4;
              dvis = discA;
              dline = true;
            }
          }
        }
      }
      // the orb
      let sv = 0, svis = 0;
      const d2 = px * px + py * py;
      if (rOrb > 0.5 && orbA > 0 && d2 <= rOrb * rOrb) {
        const nx = px / rOrb, ny = py / rOrb;
        const nz = Math.sqrt(maxf(1 - nx * nx - ny * ny, 0));
        const edge = Math.sqrt(d2) / rOrb;
        const qy = ny * ca - nz * sa, qz = ny * sa + nz * ca;
        const lon = Math.atan2(qz, nx);
        const lat = Math.asin(clamp(-qy, -1, 1));
        const s1 = Math.pow(0.5 + 0.5 * Math.cos(3 * (lon - om) + 5 * lat + 1.6 * Math.sin(2 * lat - om)), 10);
        const dash1 = 0.6 + 0.4 * Math.sin(lon * 4 - om * 2 + lat * 7);
        const mx = nx * 0.5 - ny * 0.866, my = nx * 0.866 + ny * 0.5;
        const ry2 = my * 0.8 - nz * 0.6, rz2 = my * 0.6 + nz * 0.8;
        const lon2 = Math.atan2(rz2, mx);
        const lat2 = Math.asin(clamp(-ry2, -1, 1));
        const s2 = Math.pow(0.5 + 0.5 * Math.cos(5 * (lon2 + om * 1.3) - 4 * lat2), 24) * 0.8;
        const inten2 = (s1 * dash1 + s2) * (0.55 + 0.45 * nz);
        const lit = clamp(-0.45 * nx - 0.55 * ny + 0.7 * nz, 0, 1);
        if (edge > 0.93) { sv = L3; svis = 0.9; }
        else if (edge > 0.8) { sv = lit > 0.25 ? L5 : L4; svis = 0.85; }
        else { sv = lit > 0.55 ? L4 : L3; svis = 0.55 + 0.25 * lit; }
        if (nz > 0.985) { sv = L7; svis = 1; }
        else if (nz > 0.95) { sv = L6; svis = 0.95; }
        else if (nz > 0.88) { sv = L5; svis = 0.9; }
        else if (nz > 0.82) { sv = maxf(sv, L5); svis = maxf(svis, 0.8); }
        if (inten2 > thr && edge <= 0.93) {
          sv = inten2 > 0.75 ? L7 : inten2 > 0.35 ? L6 : L5;
          svis = 1;
        }
        svis *= orbA;
      }
      // wind arcs flying around the orb (round, not flattened)
      let av = 0, avis = 0;
      if (arcs > 0 && rOrb > 0.5 && orbA > 0) {
        const dd = Math.sqrt(d2);
        if (dd > rOrb * 1.02 && dd < shell) {
          const ang = Math.atan2(py, px);
          const rr = (dd - rOrb) / (shell - rOrb);
          const arc = Math.pow(0.5 + 0.5 * Math.cos(3 * (ang - om * 1.5) + rr * 3), 22) * (1 - rr);
          const arc2 = Math.pow(0.5 + 0.5 * Math.cos(2 * (ang + om) + 1 + rr * 2), 30) * (1 - rr) * 0.8;
          const ai = (arc + arc2) * arcs;
          if (ai > 0.2) {
            av = ai > 0.6 ? L7 : ai > 0.35 ? L6 : L5;
            avis = orbA;
          }
        }
      }
      // combine: front-half streaks cover the orb; the orb hides the back half; arcs sit in front of the back half
      let v = 0, vis = 0;
      if (svis > 0) {
        v = sv; vis = svis;
        if (front && dline) { v = dv; vis = dvis; }
      } else {
        v = dv; vis = dvis;
        if (avis > 0 && !(front && dline)) { v = av; vis = avis; }
      }
      if (vis > 0) {
        const idx = y * w + x;
        bv[idx] = v;
        ba[idx] = vis;
      }
    }
  }
  buf.touch(xa, ya, xb, yb);
  // flecks drawn in along the arms; the ones behind the orb are hidden
  const { fa, fk, fo } = st;
  if (rDisc > 0.5 && discA > 0) {
    for (let i = 0; i < fa.length; i++) {
      const kk = fk[i];
      const age = fposmod(u * kk + fo[i], 1);
      const rho2 = 0.85 - 0.62 * age * age;
      if (rho2 < eye) continue;
      if (age > 0.85 && fposmod(fo[i] * 13, 1) < (age - 0.85) * 6) continue;
      const th0 = fa[i] - K * Math.log(rho2);
      const an = th0 - age * (1.5 + 2.2 / rho2) * 2;
      const an2 = an + 0.14 / rho2;
      const x1 = Math.cos(an) * rho2 * rDisc, y1 = Math.sin(an) * rho2 * ry;
      const x2 = Math.cos(an2) * rho2 * rDisc, y2 = Math.sin(an2) * rho2 * ry;
      if (y1 < 0 && x1 * x1 + y1 * y1 < rOrb * rOrb) continue;
      const fv = age < 0.2 ? L5 : age < 0.6 ? L7 : L6;
      buf.linePx(roundi(cx + x2 * flip), roundi(cy + y2), roundi(cx + x1 * flip), roundi(cy + y1), fv, discA);
    }
  }
  // glints on the streaks
  const { ga, gr, go } = st;
  const glow = p.glow, tone = p.glow_tone;
  if (rDisc > 0.5 && discA > 0) {
    for (let i = 0; i < ga.length; i++) {
      const age2 = fposmod(u * 3 + go[i], 1);
      if (age2 > 0.4) continue;
      const kb = Math.sin(PI * age2 / 0.4);
      const th2 = ga[i] - u * TAU * p.disc_spin;
      const gx = cx + Math.cos(th2) * gr[i] * rDisc * flip;
      const gy = cy + Math.sin(th2) * gr[i] * ry;
      if (gy < cy && (gx - cx) * (gx - cx) + (gy - cy) * (gy - cy) < rOrb * rOrb) continue;
      buf.plot(roundi(gx), roundi(gy), L7, discA);
      if (kb > 0.55) {
        buf.plot(roundi(gx) + 1, roundi(gy), L6, discA);
        buf.plot(roundi(gx) - 1, roundi(gy), L6, discA);
        buf.plot(roundi(gx), roundi(gy) + 1, L6, discA);
        buf.plot(roundi(gx), roundi(gy) - 1, L6, discA);
      }
      if (glow > 0) buf.glow(gx, gy, 5, glow * 0.4 * kb * discA, tone);
    }
  }
  if (glow > 0) {
    if (rDisc > 0.5) buf.glow(cx, cy, rDisc * 0.9, glow * 0.2 * discA, tone, tilt);
    if (rOrb > 0.5) {
      buf.glow(cx, cy, rOrb * 2.2 + 4, glow * 0.28 * orbA, tone * 0.85);
      buf.glow(cx, cy, rOrb * 0.5 + 2, glow * 0.15 * orbA, tone);
    }
  }
  return 1;
}

export default { ...schema, prepare, render };
