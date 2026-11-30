// Self-check, also run by CI:
//   - every effect renders without errors, with sane sizes and timing, and is not empty
//   - every effect's frames match tools/golden.json (SHA-256 of all frames), so a change that alters the
//     output of any effect is noticed. The golden hashes were verified pixel for pixel against the original renderer.
//
//   node tools/check.mjs            check
//   node tools/check.mjs --update   rewrite tools/golden.json after an intended visual change

import fs from "node:fs";
import crypto from "node:crypto";
import { list, makeJob, MODULES, GLOBAL_DEFS } from "../src/index.js";

const goldenPath = new URL("./golden.json", import.meta.url);
const update = process.argv.includes("--update");
const golden = fs.existsSync(goldenPath) ? JSON.parse(fs.readFileSync(goldenPath, "utf8")) : {};
const next = {};
let failed = 0;
const fail = (id, msg) => { failed++; console.log(`FAIL ${id}: ${msg}`); };

for (const e of list()) {
  const t0 = performance.now();
  let job;
  try {
    job = makeJob(e.id);
  } catch (err) {
    fail(e.id, `makeJob threw: ${err.stack}`);
    continue;
  }
  if (!(job.w > 0 && job.h > 0 && job.w <= 1024 && job.h <= 1024)) fail(e.id, `bad size ${job.w}×${job.h}`);
  if (!(job.frameCount >= 2 && job.fps >= 1)) fail(e.id, `bad timing ${job.frameCount} frames at ${job.fps} fps`);
  for (const l of e.layers) if (!MODULES[l.module]) fail(e.id, `unknown module ${l.module}`);
  const hash = crypto.createHash("sha256");
  let drawn = 0;
  for (let f = 0; f < job.frameCount; f++) {
    let r;
    try {
      r = job.frame(f);
    } catch (err) {
      fail(e.id, `frame ${f} threw: ${err.stack}`);
      break;
    }
    if (r.opaque > 0) drawn++;
    hash.update(r.pixels);
  }
  if (drawn === 0) fail(e.id, "every frame is empty");
  const h = hash.digest("hex");
  next[e.id] = h;
  if (!update && golden[e.id] && golden[e.id] !== h) fail(e.id, "frames differ from tools/golden.json");
  if (!update && !golden[e.id]) fail(e.id, "missing from tools/golden.json (run with --update)");
  const ms = performance.now() - t0;
  console.log(`ok   ${e.id.padEnd(20)} ${job.w}×${job.h} ${String(job.frameCount).padStart(3)} frames  ${ms.toFixed(0)} ms`);
}
if (GLOBAL_DEFS.length === 0) fail("globals", "no global parameter definitions");
if (update) {
  fs.writeFileSync(goldenPath, JSON.stringify(next, null, 2) + "\n");
  console.log(`wrote ${Object.keys(next).length} hashes to tools/golden.json`);
}
console.log(failed ? `\n${failed} problem(s)` : `\nall ${list().length} effects ok`);
process.exit(failed ? 1 : 0);
