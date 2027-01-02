// Writes enlarged pictures to look at.
//   node look.mjs ruler out.png picture.png [12]                       with rows and columns, the numbers parts.txt uses
//   node look.mjs ruler out.png knight:small[:action:frame] [10]       in figure coordinates: 0,0 is the ground between the feet
//   node look.mjs frames out.png knight:small 4 walk run:0,3 [--left] [--cols 8]     frames side by side, 4 times enlarged
//   node look.mjs shadow out.png knight:small 4 idle:0                 the silhouette, which shows a bent back or a flat pose best
import { role, frame, photo, ruler, tile, box, crop } from "./lib.mjs";
import { main } from "./pixels.mjs";

async function open(dir, size) {
  const s = (await role(dir)).sizes[size];
  if (!s?.fig) throw new Error(`${dir}:${size} can't be drawn yet${s?.error ? `: ${s.error.message}` : ", run trace.mjs first"}`);
  return s;
}

await main(import.meta.url, async ({ rest, flag, option }) => {
  const cols = +option("--cols", 8), left = flag("--left"), [cmd, out, who, ...more] = rest;
  if (!who || !["ruler", "frames", "shadow"].includes(cmd)) return "usage";
  if (cmd === "ruler" && /\.png$/i.test(who)) return console.log(ruler(out, [photo(who)], +(more[0] ?? 12)));
  const [dir, size, action = "idle", at = 0] = who.split(":"), s = await open(dir, size), [w, h] = s.canvas;
  if (cmd === "ruler") {
    const C = frame(s, action, +at), b = box([C], w, h);
    return console.log(ruler(out, [{ ...crop(C, w, b), x0: b[0] - s.origin[0], y0: b[1] - s.origin[1] }], +(more[0] ?? 10)));
  }
  const [up, ...actions] = more, list = actions.flatMap((t) => {
    const [name, frames] = t.split(":"), A = s.fig.ACTIONS[name];
    if (!A) throw new Error(`no action "${name}"${s.skipped ? `; still without drawings: ${s.skipped.join(", ")}` : ""}`);
    return (frames ? frames.split(",").map(Number) : [...Array(A.cycle ?? A.poses.length).keys()]).map((i) => frame(s, name, i, { left }));
  });
  if (!list.length) return "usage";
  const b = box(list, w, h);
  if (cmd === "shadow") for (const C of list) C.forEach((v, i) => { if (v) C[i] = 0xff181018; });
  console.log(tile(out, list.map((C) => ({ ...crop(C, w, b), ground: s.origin[1] - b[1] })), +up, Math.min(cols, list.length)), `${list.length} frames`);
});
