// 人物 · Figures
// Lili the mage on the figure module (src/modules/figure.js, drawing in src/figures/): two sizes, nine actions each, one preset per action.
// Preset format: plain data, see src/core/renderer.js. Palettes don't apply: figures bring their own colors.
// All actions of a size share one canvas and one origin (between the feet), so a game can switch actions without the sprite jumping.
// Loops hold several rounds so she doesn't blink in every one; `frames` may be cut down to one round (see `round`).
// The showcase shows one card per character, see CHARACTERS at the end.
// card_box is the part of the canvas that card shows: [x, y, w, h], room for every action without the empty margin.

const SIZES = [
  { id: "small", character: "lili", prefix: "lili_", canvas: [144, 96], origin: [72, 86], card_box: [8, 10, 128, 79], tall: 57, room_scale: 1, step: { walk: 4, run: 7 }, name: "莉莉（像素）", name_en: "Lili (pixel)", open_zoom: 2,
    fits: "和演示人物差不多高，库里的特效直接能配", fits_en: "about as tall as the demo hero, so the library's effects fit her as they are" },
  { id: "big", character: "lili_big", prefix: "lili_big_", canvas: [284, 184], origin: [142, 166], card_box: [28, 19, 228, 150], tall: 112, room_scale: 2, step: { walk: 9, run: 14 }, name: "莉莉（hd-2d）", name_en: "Lili (hd-2d)",
    fits: "单独画的一套，适合特写和大尺寸的精灵", fits_en: "drawn separately for close-ups and large sprites" },
];

// step: pixels she moves forward in a frame. room_scale: sprite pixels per room pixel in the training room, so both sizes look equally tall there.
// open_zoom: the dialog opens at this zoom even if a larger one fits (the zoom buttons still go higher).
// action: frames, fps, round = frames of one round of a loop, texts
const ACTIONS = [
  { id: "idle", frames: 48, fps: 9, round: 16, name: "待机", name_en: "Idle",
    tagline: "拄着法杖站着呼吸，头发和衣摆慢半拍跟着飘，偶尔眨一下眼。",
    tagline_en: "She stands breathing with her staff planted, hair and hem trailing half a beat behind, and blinks now and then." },
  { id: "walk", frames: 24, fps: 10, round: 8, name: "行走", name_en: "Walk",
    tagline: "拄着法杖往前走，空着的手和同侧的腿反着摆，衣摆跟着步子开合。",
    tagline_en: "She walks with her staff in hand, the free arm swinging against the near leg and the skirt opening with every step." },
  { id: "run", frames: 32, fps: 13, round: 8, name: "奔跑", name_en: "Run",
    tagline: "身体前倾跑起来，头发和长衣摆往后扬，每步有一帧双脚离地。",
    tagline_en: "She leans into a run, hair and long skirt streaming behind, both feet off the ground for a frame in every stride." },
  { id: "jump", frames: 20, fps: 16, name: "跳跃", name_en: "Jump",
    tagline: "屈膝、蹬地、空中收腿、落地缓冲，一次跳完。",
    tagline_en: "Crouch, push off, legs tucked in the air, and a cushioned landing." },
  { id: "attack", frames: 19, fps: 18, name: "杖击", name_en: "Staff Strike",
    tagline: "法杖举过头顶，迈出弓步砸下去，停一拍再收回。",
    tagline_en: "The staff goes up over her head and comes down in a lunge, holds a beat and returns.",
    note: "第 9 帧杖头砸到最前面。", note_en: "The staff lands on frame 9." },
  { id: "cast", frames: 31, fps: 15, name: "施法", name_en: "Cast",
    tagline: "举杖蓄力，宝石渐亮、头发飘起，再往前一送。",
    tagline_en: "She raises the staff and gathers power, the gem lighting up and her hair lifting, then pushes it forward.",
    note: "第 18 帧出手，法术特效从这一帧接。", note_en: "The spell leaves on frame 18: start the effect there." },
  { id: "hurt", frames: 10, fps: 14, name: "受击", name_en: "Hurt",
    tagline: "被打得后仰退一步，再站稳。",
    tagline_en: "Knocked back a step, then steady again." },
  { id: "down", frames: 30, fps: 14, name: "倒地", name_en: "Knocked Down",
    tagline: "仰面摔倒，法杖脱手落在一旁，最后躺着不动。",
    tagline_en: "She falls on her back, the staff drops beside her, and she lies still.",
    note: "停在最后一帧就是躺着的样子。", note_en: "Hold the last frame to keep her lying there." },
  { id: "cheer", frames: 24, fps: 12, round: 12, name: "胜利", name_en: "Cheer",
    tagline: "法杖和空手一起举过头顶，笑着颠两下。",
    tagline_en: "Staff and free hand go up together and she bounces twice, eyes closed in a smile." },
];

const PRESETS = SIZES.flatMap((S) => ACTIONS.map((A) => {
  const step = S.step[A.id];
  const facts = [
    `连帽子 ${S.tall} 像素高，原点在两脚中间。`,
    A.round ? `一圈 ${A.round} 帧，这里连着放 ${A.frames / A.round} 圈，免得每圈都眨眼；只要一圈就把帧数改成 ${A.round}。` : "",
    step ? `每帧往前走 ${step} 像素，脚底不打滑。` : "",
    A.note ?? "",
  ].join("");
  const facts_en = [
    `${S.tall} pixels tall with the hat, origin between the feet.`,
    A.round ? `One round is ${A.round} frames; ${A.frames / A.round} rounds play here so she doesn't blink in every one. Set frames to ${A.round} for a single round.` : "",
    step ? `Move her ${step} pixels a frame and the feet don't slide.` : "",
    A.note_en ?? "",
  ].filter(Boolean).join(" ");
  return {
    id: S.prefix + A.id,
    category: "figures",
    character: S.character,
    action: A.id,
    action_name: A.name,
    action_name_en: A.name_en,
    round: A.round ?? A.frames,
    step: step ?? 0,
    name: `${S.name}·${A.name}`,
    name_en: `${S.name_en} · ${A.name_en}`,
    tagline: A.tagline,
    tagline_en: A.tagline_en,
    desc: facts,
    desc_en: facts_en,
    highlights: [
      "逐像素的部件拼起来动，只移动整像素，不旋转不缩放，放大也清楚",
      "法杖始终在同一只手，手臂、腿、衣摆、法杖的前后顺序每帧一致",
      "同一尺寸的 9 套动作共用画布和原点，切换时不跳位；朝左用「水平翻转」",
      "袍子、帽子、头发、宝石各自换色；起伏、飘动、法杖角度、眨眼可调",
    ],
    tags: ["人物", "法师", A.name, A.round ? "循环" : "一次性"],
    tags_en: ["figure", "mage", A.name_en.toLowerCase(), A.round ? "loop" : "one-shot"],
    globals: {
      canvas_w: S.canvas[0], canvas_h: S.canvas[1], frames: A.frames, fps: A.fps, loop: !!A.round,
      origin_x: S.origin[0] / S.canvas[0], origin_y: S.origin[1] / S.canvas[1], outline: "none", cleanup: false,
    },
    layers: [{ module: "figure", name: "莉莉", params: { figure: "lili", size: S.id, action: A.id } }],
  };
}));

export default PRESETS;

// The characters: one card each in the showcase, playing all their actions in turn. actions: ids of the presets, in showing order.
export const CHARACTERS = SIZES.map((S) => ({
  id: S.character,
  category: "figures",
  card_scale: 1,
  card_box: S.card_box,
  room_scale: S.room_scale,
  open_zoom: S.open_zoom,
  name: S.name,
  name_en: S.name_en,
  tagline: `会动的像素法师，连帽子 ${S.tall} 像素高，${S.fits}。`,
  tagline_en: `An animated pixel mage, ${S.tall} pixels tall with the hat, ${S.fits_en}.`,
  desc: `${ACTIONS.length} 套动作：${ACTIONS.map((A) => A.name).join("、")}。点开逐个看、换色、调动作细节。`,
  desc_en: `${ACTIONS.length} actions: ${ACTIONS.map((A) => A.name_en.toLowerCase()).join(", ")}. Open her to play them one by one, recolor her and tune the motion.`,
  actions: PRESETS.filter((e) => e.character === S.character).map((e) => e.id),
}));
