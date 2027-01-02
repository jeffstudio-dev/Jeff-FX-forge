// Deterministic random numbers.
// Rng reproduces Godot 4's RandomNumberGenerator (PCG32 with the default stream) bit for bit,
// so an effect renders the same pixels for the same seed everywhere.

const MASK64 = (1n << 64n) - 1n;
const MUL = 6364136223846793005n;
const DEFAULT_INC = 1442695040888963407n;
const f32 = Math.fround;

export class Rng {
  constructor(seed = 0) {
    this.inc = ((DEFAULT_INC << 1n) | 1n) & MASK64;
    this.seed = seed;
  }

  set seed(value) {
    const init = BigInt.asUintN(64, BigInt(Math.trunc(value)));
    this.state = 0n;
    this.next();
    this.state = (this.state + init) & MASK64;
    this.next();
  }

  // One raw 32-bit output (unsigned).
  next() {
    const old = this.state;
    this.state = (old * MUL + this.inc) & MASK64;
    const xorshifted = Number(((old >> 18n) ^ old) >> 27n & 0xffffffffn) >>> 0;
    const rot = Number(old >> 59n);
    return ((xorshifted >>> rot) | (xorshifted << ((-rot) & 31))) >>> 0;
  }

  randi() {
    return this.next();
  }

  // Uniform float in [0, 1], same construction as Godot (single precision).
  randf() {
    const proto = this.next();
    if (proto === 0) return 0;
    const sig = f32((this.next() | 0x80000001) >>> 0);
    return f32(sig * 2 ** (-32 - Math.clz32(proto)));
  }

  randf_range(from, to) {
    const a = f32(from);
    return f32(f32(this.randf() * f32(f32(to) - a)) + a);
  }

  _bounded(bound) {
    const threshold = ((0x100000000 - bound) % bound) >>> 0;
    for (;;) {
      const r = this.next();
      if (r >= threshold) return r % bound;
    }
  }

  randi_range(from, to) {
    from |= 0;
    to |= 0;
    if (from === to) return from;
    const bound = ((Math.abs(from - to) >>> 0) + 1) >>> 0;
    const base = Math.min(from, to);
    // A full 32-bit span wraps `bound` to 0; skip modulo to avoid `r % 0` (NaN).
    return (bound === 0 ? this.next() : this._bounded(bound)) + base;
  }
}

// Godot's hash(Vector2i(x, y)): MurmurHash3 steps + final mix, as an unsigned 32-bit integer.
function murmurStep(input, seed) {
  let k = Math.imul(input | 0, 0xcc9e2d51);
  k = (k << 15) | (k >>> 17);
  k = Math.imul(k, 0x1b873593);
  let h = (seed ^ k) | 0;
  h = (h << 13) | (h >>> 19);
  return (Math.imul(h, 5) + 0xe6546b64) | 0;
}

function fmix32(h) {
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

export function hashVec2i(x, y) {
  let h = murmurStep(Number(BigInt.asIntN(32, BigInt(Math.trunc(x)))), 0x7f07c65);
  h = murmurStep(Number(BigInt.asIntN(32, BigInt(Math.trunc(y)))), h);
  return fmix32(h);
}

// Derive a layer seed from the effect seed and the layer index.
export function mixSeed(seed, salt) {
  return hashVec2i(seed, salt);
}
