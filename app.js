// Jeff FX showcase page: hero, effect library, live tuning dialog, sprite-sheet export.
import * as FX from "./src/index.js?v=766402eb33";
import { isShown } from "./src/core/visibility.js?v=766402eb33";
import { GROUP_NAMES } from "./src/core/globals.js?v=766402eb33";
import { createRoom, cameraAt } from "./src/stage/training_room.js?v=766402eb33";
import MEDIA, { HERO, COMMUNITY, SUPPORT } from "./media/media.js?v=766402eb33";
import { T } from "./i18n.js?v=766402eb33";

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const el = (tag, props = {}, ...kids) => {
  const e = Object.assign(document.createElement(tag), props);
  for (const k of kids) e.append(k);
  return e;
};
let lang = document.documentElement.dataset.lang || "en";
const tr = (k) => (T[k] ? T[k][lang === "zh" ? 0 : 1] : k);
const nm = (o) => (lang === "zh" ? o.name : o.name_en || o.name);
const pick = (o, k) => (lang === "zh" ? o[k] : o[k + "_en"] || o[k]);
const lab = (d) => (lang === "zh" ? d.label : d.label_en || d.label);
const optLab = (o) => (lang === "zh" ? o[1] : o[2] || o[1]);
const EFFECTS = FX.list();
const BY_ID = Object.fromEntries(EFFECTS.map((e) => [e.id, e]));
const CHARS = Object.fromEntries(FX.CHARACTERS.map((c) => [c.id, c]));
// what the library lists: every effect, and one entry per character instead of one per action
const ENTRIES = EFFECTS.flatMap((e) => (!e.character ? [e] : CHARS[e.character].actions[0] === e.id ? [CHARS[e.character]] : []));
const ENTRY = Object.fromEntries(ENTRIES.map((e) => [e.id, e]));
const CAT = Object.fromEntries(FX.CATEGORIES.map((c) => [c.id, c]));
const REPO = "https://github.com/jeffstudio-dev/Jeff-FX-forge";
const PAGES = "https://jeffstudio-dev.github.io/Jeff-FX-forge";

function toast(msg) {
  const t = $("#toast");
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.hidden = true), 1600);
}
async function copyText(s) {
  try { await navigator.clipboard.writeText(s); } catch { const a = el("textarea", { value: s }); document.body.append(a); a.select(); document.execCommand("copy"); a.remove(); }
  toast(tr("copied"));
}

// ---------------------------------------------------------------- language & theme
function applyLang() {
  document.documentElement.lang = lang === "zh" ? "zh-CN" : "en";
  document.documentElement.dataset.lang = lang;
  $$("[data-i18n]").forEach((n) => (n.textContent = tr(n.dataset.i18n)));
  $$("[data-i18n-ph]").forEach((n) => (n.placeholder = tr(n.dataset.i18nPh)));
  $("#langBtn").textContent = lang === "zh" ? "EN" : "中文";
  applyTheme();
  document.title = lang === "zh" ? "Jeff FX · 开源像素战斗特效" : "Jeff FX · Open-source pixel battle effects";
}
function applyTheme() {
  const dark = document.documentElement.dataset.theme === "dark";
  $("#themeBtn span").textContent = dark ? tr("themeLight") : tr("theme");
}
$("#langBtn").addEventListener("click", () => {
  lang = lang === "zh" ? "en" : "zh";
  localStorage.setItem("jfx-lang", lang);
  applyLang();
  buildCats(); buildStats(); buildGrid(); buildStack();
  if (cur) { fillInfo(); buildActs(); buildParams(); }
});
$("#themeBtn").addEventListener("click", () => {
  const t = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  document.documentElement.dataset.theme = t;
  localStorage.setItem("jfx-theme", t);
  applyTheme();
});
fetch("https://api.github.com/repos/jeffstudio-dev/Jeff-FX-forge").then((r) => r.json()).then((j) => {
  if (j.stargazers_count != null) $(".stars").textContent = "★ " + j.stargazers_count;
}).catch(() => {});

// ---------------------------------------------------------------- dropdown menus: community + support (sidebar), support (top bar)
const menus = $$(".follow");
function showMenu(m, on) {
  m.classList.toggle("open", on);
  m.querySelector("[aria-expanded]").setAttribute("aria-expanded", String(on));
}
function loadImgs(m) { // QR codes are fetched only when their menu is first opened
  m.querySelectorAll("img[data-src]").forEach((img) => { if (img.dataset.src && !img.getAttribute("src")) img.src = img.dataset.src; });
}
if (COMMUNITY && COMMUNITY.wechat) $("#wechatQr").dataset.src = COMMUNITY.wechat; else $("#wechatRow").hidden = true;
$$("[data-alipay]").forEach((row) => {
  if (SUPPORT && SUPPORT.alipay) row.querySelector("img").dataset.src = SUPPORT.alipay; else row.hidden = true;
});
for (const m of menus) {
  m.addEventListener("mouseenter", () => loadImgs(m));
  m.querySelector("[aria-expanded]").addEventListener("click", (ev) => {
    ev.stopPropagation();
    loadImgs(m);
    const on = !m.classList.contains("open");
    menus.forEach((x) => showMenu(x, false));
    showMenu(m, on);
  });
}
document.addEventListener("click", (ev) => menus.forEach((m) => { if (!m.contains(ev.target)) showMenu(m, false); }));
document.addEventListener("keydown", (ev) => { if (ev.key === "Escape") menus.forEach((m) => showMenu(m, false)); });
$("#qqCopy").addEventListener("click", () => copyText("679543950"));

// ---------------------------------------------------------------- hero stack
let stackOrder = [], stackTimer = 0, stackRunning = !matchMedia("(prefers-reduced-motion: reduce)").matches;
function buildStack() {
  const box = $("#stack");
  box.replaceChildren();
  const cards = HERO.filter((id) => BY_ID[id]).map((id, i) => {
    const e = BY_ID[id], m = MEDIA[id];
    const c = el("div", { className: "st", title: nm(e) });
    c.dataset.pos = i;
    c.append(
      el("div", { className: "media" }, el("img", { className: "px", src: m.hero || m.file, width: m.w, height: m.h, alt: nm(e) })),
      el("div", { className: "cap" }, el("b", { textContent: nm(e) }), el("span", { textContent: m.seconds.toFixed(2) + "s" })),
    );
    c.addEventListener("click", () => openFx(id));
    box.append(c);
    return c;
  });
  const btn = el("button", { type: "button", className: "pause" });
  box.append(btn);
  stackOrder = cards.map((_, i) => i);
  let place = () => stackOrder.forEach((c, pos) => (cards[c].dataset.pos = Math.min(pos, 3)));
  const setPos = place;
  const loop = () => {
    clearInterval(stackTimer);
    if (stackRunning) stackTimer = setInterval(() => { stackOrder.push(stackOrder.shift()); place(); }, 4000);
    btn.textContent = stackRunning ? tr("pause") : tr("resume");
  };
  btn.addEventListener("click", () => { stackRunning = !stackRunning; loop(); });
  // An animated image keeps playing while it waits behind the others, so when a card comes to the front its
  // animation is restarted (a fresh object URL of the same bytes) from its busiest frame.
  const blobs = {};
  HERO.forEach((id, i) => { const m = MEDIA[id]; if (m) fetch(m.hero || m.file).then((r) => r.blob()).then((b) => { blobs[i] = b; }).catch(() => {}); });
  const restartFront = () => {
    const i = stackOrder[0], img = cards[i]?.querySelector("img");
    if (!img || !blobs[i]) return;
    const old = img.dataset.blob;
    img.src = img.dataset.blob = URL.createObjectURL(blobs[i]);
    if (old) setTimeout(() => URL.revokeObjectURL(old), 2000);
  };
  const placeAndRestart = () => { setPos(); restartFront(); };
  place = placeAndRestart;
  place();
  loop();
}

// ---------------------------------------------------------------- training room: the 2.5D backdrop of the characters
// One room per canvas; the sprite lies on its own canvas above it, always at whole pixels. null without WebGL 2.
const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");
function makeRoom(canvas, t = 0, options) {
  const open = () => { try { return createRoom(canvas, options); } catch (err) { console.error(err); return null; } };
  let room = open(), turn = null, walked = 0;
  if (!room) return null;
  canvas.addEventListener("webglcontextlost", (ev) => { ev.preventDefault(); room = null; });
  canvas.addEventListener("webglcontextrestored", () => { room = open(); });
  return {
    reopen() { t = 0; turn = null; },
    /** dt: seconds since the last call. z: CSS pixels per sprite pixel. x, y: the ground point between the actors, in CSS pixels.
     *  way: 1 facing right, -1 left. speed: sprite pixels walked per second. actors: where each stands from that point. scale: sprite pixels per room pixel. */
    draw(dt, { z, x, y, way = 1, speed = 0, actors = [0], scale = 1 }) {
      const d = devicePixelRatio || 1, W = Math.round(canvas.clientWidth * d), H = Math.round(canvas.clientHeight * d);
      if (!room || !W || !H) return;
      if (canvas.width !== W || canvas.height !== H) { canvas.width = W; canvas.height = H; }
      t += dt;
      turn = turn === null || lessMotion.matches ? way : turn + Math.sign(way - turn) * Math.min(Math.abs(way - turn), dt * 3); // the camera swings over to her other side
      const cam = cameraAt(t, lessMotion.matches), yaw = cam.yaw * Math.sin((turn * Math.PI) / 2);
      walked += (way * speed * dt) / Math.cos((yaw * Math.PI) / 180); // seen at an angle, the wall passes as fast as her feet
      room.draw({ k: z * d * scale, x: x * d, y: y * d, pitch: cam.pitch, yaw, scroll: walked / scale, actors: actors.map((a) => a / scale) });
    },
  };
}

// ---------------------------------------------------------------- library
let curCat = "all", query = "";
function buildCats() {
  const box = $("#cats");
  box.replaceChildren();
  const add = (id, label, n) => {
    const b = el("button", { type: "button" }, label, el("span", { textContent: n }));
    b.classList.toggle("on", curCat === id);
    b.addEventListener("click", () => { curCat = id; buildCats(); filterGrid(); });
    box.append(b);
  };
  add("all", tr("all"), ENTRIES.length);
  for (const c of FX.CATEGORIES) add(c.id, nm(c), ENTRIES.filter((e) => e.category === c.id).length);
}
function buildStats() {
  $("#stats").replaceChildren(el("div", {}, el("b", { textContent: ENTRIES.length }), tr("statFx")));
}
// A card fills its box with the animation; a preset's card_scale (0.5 for the small robots) shows it smaller,
// at a whole number of screen pixels per effect pixel so it stays crisp; re-fitted whenever the box changes size.
const cardFit = new ResizeObserver((entries) => {
  for (const { target: box } of entries) {
    const f = box._fit, W = box.clientWidth, H = box.clientHeight;
    if (!f || !W || !H) continue;
    // rounded up (so robots of slightly different heights land on the same zoom), but never past what fits
    const dpr = devicePixelRatio || 1, fit = Math.min(W / f.w, H / f.h) * dpr;
    const z = Math.max(1, Math.min(Math.floor(fit), Math.ceil(fit * f.scale - 0.05))) / dpr;
    f.img.style.width = f.w * z + "px";
    f.img.style.height = f.h * z + "px";
  }
});
// A character's card plays all its actions in turn, drawn live while the card is on screen; the corner names the action.
// Loops play whole rounds for at least 1.5 s, one-shots play through and hold their last frame for a moment.
const reels = new Set(), rooms = {};
const reelView = new IntersectionObserver((entries) => { for (const e of entries) e.target._reel.on = e.isIntersecting; });
function reelCard(c) {
  const jobs = [], job = (k) => (jobs[k] ??= FX.makeJob(c.actions[k])), [bx, by, bw, bh] = c.card_box;
  const [backdrop, room] = (rooms[c.id] ??= ((v) => [v, makeRoom(v, 2, { title: "" })])(el("canvas", { className: "room" }))); // made once: browsers allow few WebGL canvases
  const canvas = el("canvas", { className: "px", width: bw, height: bh }), label = el("span", { className: "dur" });
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", nm(c));
  const r = canvas._reel = { on: false, k: 0, f: -1, t: 0, step(dt) {
    const e = BY_ID[c.actions[r.k]], j = job(r.k), loop = j.loop;
    r.t += dt;
    const n = loop ? e.round * Math.max(1, Math.ceil((1.5 * j.fps) / e.round)) : j.frameCount, f = Math.floor(r.t * j.fps);
    if (!loop && f >= n && r.t < n / j.fps + 0.45) return;
    if (f >= n) { r.k = (r.k + 1) % c.actions.length; r.t = 0; r.f = -1; return r.step(0); }
    if (f === r.f) return;
    r.f = f;
    canvas.getContext("2d").putImageData(new ImageData(j.frame(f % j.frameCount).pixels, j.w, j.h), -bx, -by);
    label.textContent = `${pick(e, "action_name")} ${r.k + 1}/${c.actions.length}`;
  } };
  r.scene = (dt) => {
    const box = backdrop.getBoundingClientRect(), at = canvas.getBoundingClientRect(), z = at.width / bw, e = BY_ID[c.actions[r.k]];
    room?.draw(dt, { z, x: at.left - box.left + (job(0).origin[0] - bx) * z, y: at.top - box.top + (job(0).origin[1] - by) * z, speed: e.step * job(r.k).fps, scale: c.room_scale });
  };
  reels.add(r);
  reelView.observe(canvas);
  r.step(0);
  return { view: canvas, backdrop: room ? backdrop : "", label, w: bw, h: bh };
}
let reelLast = 0;
requestAnimationFrame(function run(t) {
  const dt = Math.min((t - reelLast) / 1000, 0.1);
  reelLast = t;
  if (!dlg.open) for (const r of reels) if (r.on) { if (!lessMotion.matches) r.step(dt); r.scene(lessMotion.matches ? 0 : dt); }
  requestAnimationFrame(run);
});
function effectCard(e) {
  const m = MEDIA[e.id];
  return { view: el("img", { className: "px", src: m.file, loading: "lazy", width: m.w, height: m.h, alt: nm(e) }), w: m.w, h: m.h,
    label: el("span", { className: "dur", textContent: m.loop ? "∞ " + m.seconds.toFixed(1) + "s" : m.seconds.toFixed(2) + "s" }) };
}
function buildGrid() {
  const grid = $("#grid");
  cardFit.disconnect();
  reelView.disconnect();
  reels.clear();
  grid.replaceChildren();
  for (const e of ENTRIES) {
    const m = e.actions ? reelCard(e) : effectCard(e), img = m.view;
    const media = el("div", { className: "media", title: tr("tune") }, m.backdrop || "", img, el("span", { className: "tag", textContent: nm(CAT[e.category]) }), m.label);
    media.addEventListener("click", () => openFx(e.id));
    if (e.card_scale) { media._fit = { img, w: m.w, h: m.h, scale: e.card_scale }; cardFit.observe(media); }
    const tune = el("button", { type: "button", className: "pill main", textContent: tr("tune") });
    tune.addEventListener("click", () => openFx(e.id, "tune"));
    const copy = el("button", { type: "button", className: "pill", textContent: tr("copy") });
    copy.addEventListener("click", () => copyText(e.actions ? codeForAll(e) : codeFor(e.id, null)));
    const sheet = el("button", { type: "button", className: "pill", textContent: tr("sheet") });
    sheet.addEventListener("click", () => exportSheet((e.actions || [e.id]).map((id) => ({ id, preset: FX.get(id) })), e));
    const card = el("article", { className: "card" }, media,
      el("div", { className: "body" }, el("h3", { textContent: nm(e) }), el("code", { textContent: e.id }), el("p", { textContent: pick(e, "tagline") + " " + pick(e, "desc") })),
      el("div", { className: "foot" }, copy, sheet, tune));
    card.dataset.id = e.id;
    grid.append(card);
  }
  filterGrid();
}
function filterGrid() {
  let shown = 0;
  for (const card of $$("#grid .card")) {
    const e = ENTRY[card.dataset.id];
    const hay = [e, ...(e.actions || []).map((id) => BY_ID[id])].flatMap((e) => [e.id, e.name, e.name_en, e.tagline, e.tagline_en, ...(e.tags || []), ...(e.tags_en || [])]).join(" ").toLowerCase();
    const ok = (curCat === "all" || e.category === curCat) && (!query || hay.includes(query));
    card.hidden = !ok;
    if (ok) shown++;
  }
  $("#empty").hidden = shown > 0;
}
$("#q").addEventListener("input", (ev) => { query = ev.target.value.trim().toLowerCase(); filterGrid(); });
addEventListener("keydown", (ev) => {
  if ((ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k") { ev.preventDefault(); $("#q").focus(); $("#library").scrollIntoView(); }
});

// ---------------------------------------------------------------- live tuning dialog
const dlg = $("#fx"), cv = $("#cv"), ctx = cv.getContext("2d");
let cur = null; // { id, base, preset }
let anim = { frames: [], w: 0, h: 0, fps: 30, loop: false, durations: [], origin: [0, 0] };
let playing = true, speed = 1, zoom = 0, fi = 0, acc = 0, last = 0, gen = 0;
const bgs = { fx: "none", figure: "room" }; // the backdrop last chosen for effects and for characters
let room; // the dialog's training room, made when it is first needed
let actors = true; // show the demo hero and straw target (effects that have a demo staging)

function openFx(id, tab = "info", overrides = null) {
  if (CHARS[id]) id = CHARS[id].actions[0];
  const e = BY_ID[id];
  if (!e) return;
  const base = FX.normalized(id);
  let preset = structuredClone(base);
  if (overrides) preset = FX.normalized(FX.withOverrides(preset, overrides));
  const wasOpen = dlg.open;
  cur = { id, base, preset, kind: e.character ? "figure" : "fx" };
  zoom = 0;
  $("#actorsSeg").hidden = !FX.hasDemo(id);
  $("#exportDemoNote").hidden = !FX.hasDemo(id);
  fillInfo();
  buildActs();
  buildParams();
  setTab(tab);
  anim.frames = [];
  if (!wasOpen) { cv.width = anim.w = 0; dlg.showModal(); } // no leftover picture of the last one
  setBg(bgs[cur.kind], !wasOpen);
  rerender(0);
  updateHash();
}
// a character's actions as buttons under the stage; colors and other changes carry over from one action to the next
function buildActs() {
  const c = CHARS[BY_ID[cur.id].character];
  $("#acts").hidden = $("#dlAll").hidden = !c;
  $("#acts").replaceChildren(...(c ? c.actions : []).map((id) => {
    const b = el("button", { type: "button", className: id === cur.id ? "on" : "", textContent: pick(BY_ID[id], "action_name") });
    b.setAttribute("aria-pressed", String(id === cur.id));
    b.addEventListener("click", () => switchAct(id));
    return b;
  }));
}
function switchAct(id) {
  if (id === cur.id) return;
  const z = zoom, ov = overridesOf();
  fi = 0;
  acc = 0;
  openFx(id, $("#tabs button.on").dataset.tab, ov);
  zoom = z; // all actions of a character share one canvas
  $$("#acts button").find((b) => b.classList.contains("on"))?.focus();
}
function fillInfo() {
  const e = BY_ID[cur.id];
  $("#fxName").textContent = nm(e);
  $("#fxTag").textContent = pick(e, "tagline");
  $("#fxDesc").textContent = pick(e, "desc");
  const hi = lang === "zh" ? e.highlights || [] : [];
  $("#fxHi").replaceChildren(...hi.map((h) => el("li", { textContent: h })));
  const g = cur.base.globals;
  const secs = (g.frames / g.fps).toFixed(2);
  const rows = [
    [tr("canvas"), `${g.canvas_w}×${g.canvas_h}`],
    [tr("frames"), `${g.frames} · ${g.fps} ${tr("fpsU")}`],
    [tr("duration"), `${secs} ${tr("sec")} · ${g.loop ? tr("loop") : tr("once")}`],
    [tr("origin"), `${Math.round(g.origin_x * g.canvas_w)}, ${Math.round(g.origin_y * g.canvas_h)} px`],
    [tr("tags"), (lang === "zh" ? e.tags : e.tags_en || e.tags || []).join(" · ")],
    ["id", e.id],
  ];
  $("#fxSpec").replaceChildren(...rows.flatMap(([k, v]) => [el("dt", { textContent: k }), el("dd", { textContent: v })]));
}
function setTab(t) {
  $$("#tabs button").forEach((b) => b.classList.toggle("on", b.dataset.tab === t));
  $$(".tab").forEach((p) => (p.hidden = p.dataset.tab !== t));
  if (t === "export") $("#code").textContent = codeFor(cur.id, overridesOf());
}
$$("#tabs button").forEach((b) => b.addEventListener("click", () => setTab(b.dataset.tab)));
$("#fxClose").addEventListener("click", () => dlg.close());
dlg.addEventListener("click", (ev) => { if (ev.target === dlg) dlg.close(); });
dlg.addEventListener("close", () => { gen++; cur = null; history.replaceState(null, "", location.pathname + location.search); });

// render all frames in small slices so the page stays responsive; the old animation plays until the new one is ready
function rerender(delay = 90) {
  const my = ++gen;
  clearTimeout(rerender.t);
  rerender.t = setTimeout(() => {
    if (my !== gen || !cur) return;
    if (actors && FX.hasDemo(cur.id)) { renderDemo(my); return; }
    let job;
    try { job = FX.makeJob(cur.preset); } catch (err) { console.error(err); return; }
    const out = [];
    let f = 0;
    const busy = $("#busy");
    const step = () => {
      if (my !== gen) return;
      const t0 = performance.now();
      while (f < job.frameCount && performance.now() - t0 < 24) { out.push(new ImageData(job.frame(f).pixels, job.w, job.h)); f++; }
      if (f < job.frameCount) {
        busy.hidden = false;
        busy.textContent = `${tr("rendering")} ${Math.round((100 * f) / job.frameCount)}%`;
        requestAnimationFrame(step);
        return;
      }
      busy.hidden = true;
      const sizeChanged = anim.w !== job.w || anim.h !== job.h;
      anim = { frames: out, w: job.w, h: job.h, fps: job.fps, loop: job.loop, durations: Array.from(job.durations), origin: job.origin };
      if (fi >= out.length) fi = 0;
      if (sizeChanged || !zoom) fitZoom();
    };
    requestAnimationFrame(step);
  }, delay);
}
// the effect played by the demo hero on a straw target; mirroring flips the whole picture so the hero still faces the target
function renderDemo(my) {
  let d;
  const flip = !!cur.preset.globals.flip_h;
  try {
    const p = structuredClone(cur.preset);
    p.id = cur.id;
    p.globals.flip_h = false;
    d = FX.renderDemo(p);
  } catch (err) { console.error(err); return; }
  if (my !== gen) return;
  const frames = d.frames.map((px) => {
    if (flip) {
      const m = new Uint8ClampedArray(px.length), row = d.w * 4;
      for (let y = 0; y < d.h; y++) for (let x = 0; x < d.w; x++) m.set(px.subarray(y * row + x * 4, y * row + x * 4 + 4), y * row + (d.w - 1 - x) * 4);
      px = m;
    }
    return new ImageData(px, d.w, d.h);
  });
  $("#busy").hidden = true;
  const sizeChanged = anim.w !== d.w || anim.h !== d.h;
  anim = { frames, w: d.w, h: d.h, fps: d.fps, loop: d.loop, durations: d.ms.map((ms) => (ms * d.fps) / 1000), origin: d.feet, target: d.target };
  if (fi >= frames.length) fi = 0;
  if (sizeChanged || !zoom) fitZoom();
}
// what of the picture has to fit on the stage: [x, y, w, h]; in the training room a character's empty margin may stick out
const inRoom = () => $("#stage").dataset.bg === "room";
const shownBox = () => (inRoom() && CHARS[BY_ID[cur.id].character]?.card_box) || [0, 0, anim.w, anim.h];
function fitZoom(z) {
  const st = $("#stage"), [, , bw, bh] = shownBox();
  if (!z) {
    const W = st.clientWidth - 16, H = Math.max(st.clientHeight, 300) - 16;
    z = Math.max(1, Math.min(CHARS[BY_ID[cur.id].character]?.open_zoom ?? 4, Math.floor(Math.min(W / bw, H / bh))));
  }
  zoom = z;
  cv.width = anim.w;
  cv.height = anim.h;
  cv.style.width = anim.w * z + "px";
  cv.style.height = anim.h * z + "px";
  $$("#zooms button").forEach((b) => b.classList.toggle("on", +b.dataset.z === z));
  drawRoom(0);
  draw();
}
// Backdrop of the stage. open: play the camera's opening move.
function setBg(id, open = false) {
  const st = $("#stage"), e = BY_ID[cur.id], fits = !!e.character || e.category === "robots" || FX.hasDemo(e.id); // things that stand on the ground
  if (fits && room === undefined) { $("#room").hidden = false; room = makeRoom($("#room")); }
  $('#bgs [data-bg="room"]').hidden = !fits || !room;
  if (id === "room" && (!fits || !room)) id = "none";
  st.dataset.bg = id;
  $("#room").hidden = id !== "room";
  if (id === "room" && open) room.reopen();
  if (id !== "room") cv.style.left = cv.style.top = "";
  $$("#bgs button").forEach((x) => x.classList.toggle("on", x.dataset.bg === id));
}
// The room behind the sprite: the ground line sits low on the stage and never below it.
function drawRoom(dt) {
  if (!inRoom() || !room || !cur || !anim.w) return;
  const st = $("#stage"), W = st.clientWidth, H = st.clientHeight, [bx, by, bw, bh] = shownBox(), e = BY_ID[cur.id], flip = !!cur.preset.globals.flip_h;
  const ox = flip && anim.target !== undefined ? anim.w - anim.origin[0] : anim.origin[0];
  const oy = anim.origin[1] > anim.h * 0.7 ? anim.origin[1] : anim.h - 2; // a hovering robot's origin is its body: its shadow falls below it
  const left = Math.round((W - bw * zoom) / 2 - bx * zoom), top = Math.round(Math.min((H - bh * zoom) * 0.62 - by * zoom, H - 28 - oy * zoom));
  cv.style.left = left + "px";
  cv.style.top = top + "px";
  const way = flip ? -1 : 1, half = ((anim.target || 0) * way) / 2; // the camera looks at the middle between hero and target
  room.draw(dt, { z: zoom, x: left + (ox + half) * zoom, y: top + oy * zoom, way, speed: (e.step || 0) * anim.fps,
    actors: anim.target ? [-half, half] : [0], scale: CHARS[e.character]?.room_scale });
}
function draw() {
  const f = anim.frames[fi];
  if (!f) return;
  ctx.putImageData(f, 0, 0);
  $("#frameinfo").textContent = `${tr("frame")} ${fi + 1}/${anim.frames.length} · ${anim.w}×${anim.h} · ${anim.fps} ${tr("fpsU")}`;
}
function tick(t) {
  const dt = Math.min((t - last) / 1000, 0.1);
  last = t;
  if (dlg.open && playing && anim.frames.length) {
    acc += dt * speed;
    let d = (anim.durations[fi] || 1) / anim.fps;
    let moved = false;
    while (acc >= d) {
      acc -= d;
      fi = (fi + 1) % anim.frames.length;
      if (!anim.loop && fi === 0) acc -= 0.5; // short pause before a one-shot replays
      d = (anim.durations[fi] || 1) / anim.fps;
      moved = true;
    }
    if (moved) draw();
  }
  if (dlg.open) drawRoom(playing ? dt * speed : 0);
  requestAnimationFrame(tick);
}
requestAnimationFrame(tick);
$("#actorsBtn").addEventListener("click", () => {
  actors = !actors;
  $("#actorsBtn").classList.toggle("on", actors);
  fi = 0; acc = 0; zoom = 0;
  rerender(0);
});
$("#play").addEventListener("click", () => { playing = !playing; $("#play").textContent = playing ? "❚❚" : "▶"; });
$("#again").addEventListener("click", () => { fi = 0; acc = 0; playing = true; $("#play").textContent = "❚❚"; draw(); });
$$("#speeds button").forEach((b) => b.addEventListener("click", () => { speed = +b.dataset.s; $$("#speeds button").forEach((x) => x.classList.toggle("on", x === b)); }));
$$("#zooms button").forEach((b) => b.addEventListener("click", () => fitZoom(+b.dataset.z)));
$$("#bgs button").forEach((b) => b.addEventListener("click", () => { bgs[cur.kind] = b.dataset.bg; setBg(b.dataset.bg, true); fitZoom(); }));

// ---------------------------------------------------------------- parameter panel
const SKIP_GLOBALS = new Set(["canvas_w", "canvas_h", "frames", "fps", "origin_x", "origin_y", "below_actors", "hold_frame", "hold_mult", "theme"]);
function control(d, value, onInput, onChange, changed) {
  const row = el("div", { className: "row" + (changed ? " changed" : "") });
  const label = el("label", { textContent: lab(d), title: d.tip || "" });
  row.append(label);
  const commit = (v, final) => { onInput(v); if (final) onChange(); };
  switch (d.kind) {
    case "num": case "int": case "angle": {
      const step = d.step || (d.kind === "int" ? 1 : 0.01);
      const r = el("input", { type: "range", min: d.min, max: d.max, step, value });
      const n = el("input", { type: "number", min: d.min, max: d.max, step, value: +(+value).toFixed(4) });
      r.addEventListener("input", () => { n.value = r.value; commit(+r.value, false); });
      r.addEventListener("change", () => commit(+r.value, true));
      n.addEventListener("change", () => { r.value = n.value; commit(+n.value, true); });
      row.append(r, n);
      break;
    }
    case "bool": {
      const c = el("input", { type: "checkbox", checked: !!value });
      c.addEventListener("change", () => commit(c.checked, true));
      row.className += " wide";
      row.append(el("div", {}, c));
      break;
    }
    case "enum": case "slot": {
      const s = el("select", {}, ...d.options.map((o) => el("option", { value: o[0], textContent: optLab(o), selected: o[0] === value })));
      s.addEventListener("change", () => commit(s.value, true));
      row.className += " wide";
      row.append(s);
      break;
    }
    case "text": {
      const t = el("input", { type: "text", value, maxLength: d.max_length || 24 });
      t.addEventListener("change", () => commit(t.value, true));
      row.className += " wide";
      row.append(t);
      break;
    }
    case "color": {
      const hex = typeof value === "string" ? value.slice(0, 7) : "#140f1e";
      const c = el("input", { type: "color", value: hex });
      c.addEventListener("change", () => commit(c.value, true));
      row.className += " wide";
      row.append(c);
      break;
    }
    case "palette": {
      const orig = Array.isArray(value) || Array.isArray(d._orig);
      const s = el("select");
      if (Array.isArray(d._orig)) s.append(el("option", { value: "__orig", textContent: tr("original"), selected: Array.isArray(value) }));
      for (const [id, p] of Object.entries(FX.PALETTES)) s.append(el("option", { value: id, textContent: lang === "zh" ? p[0] : p[1], selected: id === value }));
      s.addEventListener("change", () => commit(s.value === "__orig" ? d._orig : s.value, true));
      row.className += " wide";
      row.append(s);
      void orig;
      break;
    }
    default:
      return null;
  }
  return row;
}
function buildParams() {
  const box = $("#params");
  const open = new Set($$("details.grp", box).filter((d) => d.open).map((d) => d.dataset.key));
  const scroll = box.parentElement.scrollTop;
  box.replaceChildren();
  const p = cur.preset, b = cur.base, M = FX.MODULES;
  const changedV = (a, c) => JSON.stringify(a) !== JSON.stringify(c);
  const rebuild = () => buildParams();
  const after = () => { rerender(); updateHash(); };
  // overall settings
  const g = el("details", { className: "grp" });
  g.dataset.key = "g";
  g.open = open.size === 0 || open.has("g");
  g.append(el("summary", {}, tr("globals")));
  const gr = el("div", { className: "rows" });
  for (const d of FX.GLOBAL_DEFS) {
    if (SKIP_GLOBALS.has(d.id) || !isShown(p, M, d, "global", -1)) continue;
    const dd = d.kind === "palette" ? { ...d, _orig: b.globals[d.id] } : d;
    const row = control(dd, p.globals[d.id], (v) => { p.globals[d.id] = v; after(); }, rebuild, changedV(p.globals[d.id], b.globals[d.id]));
    if (row) gr.append(row);
  }
  g.append(gr);
  box.append(g);
  // layers
  p.layers.forEach((l, i) => {
    const m = M[l.module];
    const det = el("details", { className: "grp" });
    det.dataset.key = "l" + i;
    det.open = open.has("l" + i) || (open.size === 0 && p.layers.length === 1);
    det.append(el("summary", {}, el("span", { textContent: `${i + 1}. ${l.name}` }), el("small", { textContent: nm(m) })));
    const rows = el("div", { className: "rows" });
    rows.append(el("div", { className: "sub-h", textContent: tr("layerSettings") }));
    for (const d of FX.LAYER_DEFS) {
      if (!isShown(p, M, d, "layer", i)) continue;
      const row = control(d, l[d.id], (v) => { l[d.id] = v; after(); }, rebuild, changedV(l[d.id], b.layers[i][d.id]));
      if (row) rows.append(row);
    }
    let group = null;
    for (const d of m.params) {
      if (!isShown(p, M, d, "param", i)) continue;
      if (d.group !== group) {
        group = d.group;
        const gn = GROUP_NAMES[group];
        if (gn) rows.append(el("div", { className: "sub-h", textContent: lang === "zh" ? gn[0] : gn[1] }));
      }
      const row = control(d, l.params[d.id], (v) => { l.params[d.id] = v; after(); }, rebuild, changedV(l.params[d.id], b.layers[i].params[d.id]));
      if (row) rows.append(row);
    }
    det.append(rows);
    box.append(det);
  });
  box.parentElement.scrollTop = scroll;
}
$("#seedBtn").addEventListener("click", () => { cur.preset.globals.seed = Math.floor(Math.random() * 99999); buildParams(); rerender(0); updateHash(); });
$("#flipBtn").addEventListener("click", () => { cur.preset.globals.flip_h = !cur.preset.globals.flip_h; buildParams(); rerender(0); updateHash(); });
$("#resetBtn").addEventListener("click", () => { cur.preset = structuredClone(cur.base); buildParams(); rerender(0); updateHash(); });

// differences from the default preset, in the overrides format of makeJob()
function overridesOf() {
  if (!cur) return null;
  const p = cur.preset, b = cur.base, out = {};
  const diff = (a, c) => { const o = {}; for (const k of Object.keys(a)) if (k !== "params" && JSON.stringify(a[k]) !== JSON.stringify(c[k])) o[k] = a[k]; return o; };
  const g = diff(p.globals, b.globals);
  if (Object.keys(g).length) out.globals = g;
  p.layers.forEach((l, i) => {
    const s = diff(l, b.layers[i]);
    const pr = diff(l.params, b.layers[i].params);
    if (Object.keys(pr).length) s.params = pr;
    if (Object.keys(s).length) (out.layers ??= {})[i] = s;
  });
  return Object.keys(out).length ? out : null;
}
function codeFor(id, ov) {
  const args = ov ? `"${id}", ${JSON.stringify(ov)}` : `"${id}"`;
  return `import { makeJob } from "${PAGES}/src/index.js";\n\nconst job = makeJob(${args});\n// job.w × job.h, job.frameCount frames at job.fps; origin = job.origin\nconst { pixels } = job.frame(0); // Uint8ClampedArray, RGBA`;
}
// every action of a character, as jobs by name
function codeForAll(c) {
  const ids = Object.fromEntries(c.actions.map((id) => [BY_ID[id].action, id]));
  return `import { makeJob } from "${PAGES}/src/index.js";\n\n// ${c.name_en}: all actions share one canvas and origin, so switching never moves the sprite\nconst ids = ${JSON.stringify(ids)};\nconst actions = Object.fromEntries(Object.entries(ids).map(([name, id]) => [name, makeJob(id)]));\nconst job = actions.walk;\nconst { pixels } = job.frame(0); // Uint8ClampedArray, RGBA, job.w × job.h`;
}
const b64 = (s) => btoa(unescape(encodeURIComponent(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const unb64 = (s) => decodeURIComponent(escape(atob(s.replace(/-/g, "+").replace(/_/g, "/"))));
function shareUrl() {
  const ov = overridesOf();
  return `${location.origin}${location.pathname}#fx=${cur.id}${ov ? "&o=" + b64(JSON.stringify(ov)) : ""}`;
}
function updateHash() {
  if (!cur) return;
  history.replaceState(null, "", shareUrl().slice(location.origin.length));
  if (!$('.tab[data-tab="export"]').hidden) $("#code").textContent = codeFor(cur.id, overridesOf());
}
$("#copyCode").addEventListener("click", () => copyText(codeFor(cur.id, overridesOf())));
$("#copyLink").addEventListener("click", () => copyText(shareUrl()));
$("#dlSheet").addEventListener("click", () => exportSheet([{ id: cur.id, preset: cur.preset }], BY_ID[cur.id]));
$("#dlAll").addEventListener("click", () => {
  const c = CHARS[BY_ID[cur.id].character], ov = overridesOf() || {};
  exportSheet(c.actions.map((id) => ({ id, preset: FX.withOverrides(FX.get(id), ov) })), c);
});

// ---------------------------------------------------------------- sprite-sheet export (in the browser)
// items: [{ id, preset }], one effect or all actions of a character (same canvas), each with its own frame tag; e: what the file is named after
function exportSheet(items, e) {
  const runs = items.map(({ id, preset }) => ({ id, ...FX.renderAll(preset) })), { w, h, origin } = runs[0];
  const all = runs.flatMap((r) => r.frames.map((px, i) => ({ px, key: `${r.id} ${i}`, ms: Math.round((1000 * r.durations[i]) / r.fps) })));
  const n = all.length, cols = Math.ceil(Math.sqrt(n)), rows = Math.ceil(n / cols);
  const c = el("canvas", { width: cols * w, height: rows * h });
  const x = c.getContext("2d");
  const frames = {};
  all.forEach(({ px, key, ms }, i) => {
    const fx = (i % cols) * w, fy = Math.floor(i / cols) * h;
    x.putImageData(new ImageData(px, w, h), fx, fy);
    frames[key] = { frame: { x: fx, y: fy, w, h }, rotated: false, trimmed: false,
      spriteSourceSize: { x: 0, y: 0, w, h }, sourceSize: { w, h }, duration: ms };
  });
  let at = 0;
  const tags = runs.map((r) => ({ name: r.id, from: at, to: (at += r.frames.length) - 1, direction: "forward" }));
  const one = runs.length === 1 ? { fps: runs[0].fps, loop: runs[0].loop }
    : { actions: Object.fromEntries(runs.map((r, i) => [BY_ID[r.id].action, { from: tags[i].from, to: tags[i].to, fps: r.fps, loop: r.loop, round: BY_ID[r.id].round }])) };
  const json = { frames, meta: { app: REPO, image: `${e.id}.png`, format: "RGBA8888", size: { w: c.width, h: c.height }, scale: "1",
    frameTags: tags,
    jeff_fx: { id: e.id, name: e.name, name_en: e.name_en, ...one, frames: n, frame_size: { w, h }, columns: cols,
      pivot: { x: origin[0], y: origin[1] }, pivot_normalized: { x: origin[0] / w, y: origin[1] / h } } } };
  const save = (blob, name) => { const a = el("a", { href: URL.createObjectURL(blob), download: name }); document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); };
  c.toBlob((blob) => {
    save(blob, `${e.id}.png`);
    setTimeout(() => save(new Blob([JSON.stringify(json, null, 2)], { type: "application/json" }), `${e.id}.json`), 300);
    toast(tr("downloaded"));
  }, "image/png");
}

// ---------------------------------------------------------------- start
applyLang();
buildStack();
buildCats();
buildStats();
buildGrid();
function fromHash() {
  const h = new URLSearchParams(location.hash.slice(1));
  const id = h.get("fx");
  if (!id || !(BY_ID[id] || CHARS[id])) return;
  let ov = null;
  try { if (h.get("o")) ov = JSON.parse(unb64(h.get("o"))); } catch { ov = null; }
  openFx(id, ov ? "tune" : "info", ov);
}
fromHash();
