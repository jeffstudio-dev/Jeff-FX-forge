// The training room, a 2.5D backdrop: the room (a wall and a floor) is real 3D seen through a perspective camera, while
// figures, targets and effects are flat pixel art standing in it. WebGL 2, one shader, no dependencies, browser only.
//
// The sprites never scale. The camera orbits the point under the actors' feet, and its distance is chosen so that one
// sprite pixel at that depth is exactly k screen pixels: the art stays on whole pixels while the room turns behind it.
// The camera opens with a 2 s move, then rests at one height and swings slowly from side to side. Wall and floor share one square tile.
//
//   const room = createRoom(canvas);          // null without WebGL 2
//   room.draw({ k, x, y, ...cameraAt(t), scroll, wall, actors });

export const TILE = 20; // sprite pixels per tile
const FOV = 31.4; // degrees, top to bottom
export const WALL = 12; // tiles from the actors back to the wall
const PITCH = 18.1, YAW = 16, OPEN = { time: 2, pitch: 13, yaw: 7 }, SWING = { yaw: 8, period: 24.6, phase: -0.83 };
const TITLE = { y: 2.5, cap: 1.05, every: 64 }; // tiles: height above the floor, letter height, distance between repeats
const RAD = Math.PI / 180, MAX_ACTORS = 4;

/** Camera angles (degrees) t seconds after the scene opens. still: the middle of the swing, for reduced motion. */
export function cameraAt(t, still = false) {
  if (still) return { yaw: YAW + SWING.yaw / 2, pitch: PITCH };
  const open = t < OPEN.time ? Math.pow(1 - Math.max(0, t) / OPEN.time, 1.5) : 0;
  const swing = 0.5 - 0.5 * Math.cos((t - OPEN.time) * 2 * Math.PI / SWING.period + SWING.phase);
  return { yaw: YAW + SWING.yaw * swing + OPEN.yaw * open, pitch: PITCH + OPEN.pitch * open };
}

const VERT = `#version 300 es
in vec2 p; void main() { gl_Position = vec4(p, 0., 1.); }`;
// Every pixel's ray meets both planes; the height where it meets the wall says which one is in front.
const FRAG = `#version 300 es
precision highp float;
uniform vec2 uRes; uniform float uF, uWall, uScroll, uEvery; uniform vec3 uCam, uR, uU, uD;
uniform vec3 uActor[${MAX_ACTORS}]; uniform sampler2D uTitle; uniform vec3 uTitleBox;
out vec4 o;
float hash(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
// grid lines of half width w on whole numbers: never thinner than a pixel, fading instead
float grid(vec2 uv, float w) {
  vec2 d = vec2(length(vec2(dFdx(uv.x), dFdy(uv.x))), length(vec2(dFdx(uv.y), dFdy(uv.y))));
  vec2 q = .5 - abs(fract(uv) - .5), e = clamp(vec2(w), d * .6, vec2(.5)), l = (1. - smoothstep(e - d * .7, e + d * .7, q)) * clamp(w / e, 0., 1.);
  return max(l.x, l.y);
}
void main() {
  vec2 s = gl_FragCoord.xy - uRes * .5;
  vec3 ray = uR * s.x + uU * s.y + uD * uF;
  vec2 w = ray.z > 1e-4 ? (uCam + ray * ((uWall - uCam.z) / ray.z)).xy : vec2(0., -40.); // on the wall: along it, height (rays that never meet it: below the floor)
  w.y = max(w.y, -40.);
  vec2 f = (uCam - ray * (uCam.y / min(ray.y, -1e-4))).xz; // on the floor: along the wall, toward it
  float wx = w.x + uScroll, back = uWall - f.y, pool = dot(f, f);

  vec2 fu = vec2(f.x + uScroll, back);
  vec3 fl = vec3(.508, .524, .537) * (1. + (hash(floor(fu)) - .5) * .05);
  fl = mix(fl, vec3(.235, .25, .262), grid(fu, .017) * .82);
  fl *= (.84 + .22 * exp(-pool / 70.)) * (1. - .30 * exp(-max(back, 0.) / .9));
  float sh = 0.;
  for (int i = 0; i < ${MAX_ACTORS}; i++) { float d = length((f - uActor[i].xy) / max(uActor[i].z, 1e-3)); sh = max(sh, step(1e-3, uActor[i].z) * (1. - smoothstep(.15, 1., d))); }
  fl *= 1. - .62 * sh;

  vec2 id = floor(vec2(wx, w.y)); float h = hash(id + 71.);
  vec3 wl = mix(vec3(.796, .798, .790), vec3(.781, .807, .793), step(.5, h)) + (hash(id + 7.) - .5) * .014;
  wl = mix(wl, vec3(.47, .49, .48), grid(vec2(wx, w.y), .016) * .75);
  wl *= .95 + .07 * smoothstep(0., 7., w.y) - .07 * exp(-max(w.y - .33, 0.) / .7);
  vec2 tu = vec2(wx / uTitleBox.y + .5, (w.y - uTitleBox.x) / uTitleBox.z), gx = dFdx(tu), gy = dFdy(tu);
  tu.x = (mod(wx + uEvery * .5, uEvery) - uEvery * .5) / uTitleBox.y + .5;
  float ink = all(greaterThan(tu, vec2(0.))) && all(lessThan(tu, vec2(1.))) ? textureGrad(uTitle, tu, gx, gy).r : 0.;
  wl = mix(wl, vec3(.13, .135, .135), ink * .94);
  float aw = fwidth(w.y) * .75;
  wl = mix(vec3(.100, .120, .120), wl, smoothstep(.33 - aw, .33 + aw, w.y)); // skirting board

  vec3 c = mix(fl, wl, smoothstep(-aw, aw, w.y));
  o = vec4(c + (hash(gl_FragCoord.xy) - .5) / 255., 1.);
}`;

export function createRoom(canvas, { title = "JEFF FX / TRAINING ROOM" } = {}) {
  const gl = canvas.getContext("webgl2", { alpha: false, antialias: false, depth: false });
  if (!gl) return null;
  const prog = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(prog, s);
  }
  gl.bindAttribLocation(prog, 0, "p"); gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const at = (n) => gl.getUniformLocation(prog, n), U = Object.fromEntries(["uRes", "uF", "uWall", "uScroll", "uEvery", "uCam", "uR", "uU", "uD", "uActor", "uTitleBox"].map((n) => [n, at(n)]));

  // the lettering: drawn once, then it lies on the wall like paint
  const cv = document.createElement("canvas"), c = cv.getContext("2d"), font = '200px Impact, Haettenschweiler, "DIN Condensed", "Arial Narrow", sans-serif';
  c.font = font;
  const words = title.split(" "), gap = 62, wide = words.reduce((a, s) => a + c.measureText(s).width, gap * (words.length - 1));
  const m = c.measureText("H"), cap = m.actualBoundingBoxAscent;
  cv.width = Math.ceil(wide) + 16; cv.height = Math.ceil(cap) + 16;
  c.font = font; c.fillStyle = "#000"; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = "#fff";
  let x0 = 8; for (const s of words) { c.fillText(s, x0, 8 + cap); x0 += c.measureText(s).width + gap; }
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, cv);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  const an = gl.getExtension("EXT_texture_filter_anisotropic");
  if (an) gl.texParameterf(gl.TEXTURE_2D, an.TEXTURE_MAX_ANISOTROPY_EXT, 8);
  const tile = TITLE.cap / cap; // tiles per texture pixel

  return {
    /** k: screen pixels per sprite pixel. x, y: where the middle of the actors' ground line is on the canvas (pixels, y down).
     *  actors: how far each stands from there, in sprite pixels (for their shadows). scroll: how far they have walked along the wall, in sprite pixels;
     *  wall: how many tiles they stand from it. A yaw of 90 looks along the wall, with the wall on the right: for walking toward the viewer or away. */
    draw({ k, x, y, yaw, pitch, scroll = 0, wall = WALL, actors = [] }) {
      const W = canvas.width, H = canvas.height, u = k * TILE, f = H / 2 / Math.tan(FOV / 2 * RAD);
      const sy = Math.sin(yaw * RAD), cy = Math.cos(yaw * RAD), sp = Math.sin(pitch * RAD), cp = Math.cos(pitch * RAD);
      const R = [cy, 0, sy], V = [-sy * sp, cp, cy * sp], D = [-sy * cp, -sp, cy * cp];
      const a = (x - W / 2) / u, b = (H / 2 - y) / u, d = f / u; // the actors' ground point as the camera sees it, in tiles
      gl.viewport(0, 0, W, H);
      gl.uniform2f(U.uRes, W, H); gl.uniform1f(U.uF, f); gl.uniform1f(U.uWall, wall); gl.uniform1f(U.uEvery, TITLE.every);
      gl.uniform1f(U.uScroll, (scroll / TILE) % (TITLE.every * 8));
      gl.uniform3f(U.uCam, -(R[0] * a + V[0] * b + D[0] * d), -(R[1] * a + V[1] * b + D[1] * d), -(R[2] * a + V[2] * b + D[2] * d));
      gl.uniform3fv(U.uR, R); gl.uniform3fv(U.uU, V); gl.uniform3fv(U.uD, D);
      const sh = new Float32Array(MAX_ACTORS * 3);
      actors.slice(0, MAX_ACTORS).forEach((v, i) => sh.set([R[0] * v / TILE, R[2] * v / TILE, 0.78], i * 3));
      gl.uniform3fv(U.uActor, sh);
      gl.uniform3f(U.uTitleBox, TITLE.y - 8 * tile, cv.width * tile, cv.height * tile);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    },
  };
}
