// Built-in palettes (dark → bright), color themes and dither tables.
// Palettes are hand-made hue-shifted ramps: cool shadows, warm highlights.

import { f32 } from "./math.js?v=b4d6b2eef7";

// id → [中文名, English name, colors dark → bright]
export const PALETTES = {
  steel: ["钢铁", "Steel", ["1a1c2c", "333c57", "566c86", "94b0c2", "d4e3ee", "ffffff"]],
  spark: ["火花", "Spark", ["5a2412", "a4481a", "e08a24", "ffcf4a", "fff3b0", "ffffff"]],
  fire: ["火焰", "Fire", ["2c0d1c", "6a1424", "aa281e", "dc5418", "f6962a", "ffd55a", "fff5c8"]],
  ice: ["冰霜", "Ice", ["101c3e", "1e467e", "327ebe", "66bce8", "b0e8ff", "ffffff"]],
  thunder: ["雷电", "Thunder", ["1a0e44", "382896", "5060de", "7eaeff", "c6eaff", "ffffff"]],
  poison: ["毒素", "Poison", ["1c112e", "3a1d4c", "3e6a1e", "6cac22", "b2e23e", "eefa9c"]],
  holy: ["神圣", "Holy", ["48260e", "985814", "da9e2a", "ffd65c", "fff2b6", "ffffff"]],
  shadow: ["暗影", "Shadow", ["0a0612", "220f38", "461f68", "7a35a6", "b66cde", "eccaff"]],
  blood: ["鲜血", "Blood", ["1c0408", "4a0a14", "8a1422", "c82832", "f0605a"]],
  nature: ["自然", "Nature", ["0e2214", "1c4c24", "388630", "70c03c", "c0ea78", "f2ffd0"]],
  water: ["水流", "Water", ["0a1634", "133a76", "1e6cb6", "3caade", "90dcf4", "ffffff"]],
  arcane: ["奥术", "Arcane", ["150a38", "321888", "5a38d4", "9278ff", "d0c2ff", "ffffff"]],
  energy: ["能量", "Energy", ["032026", "084e5c", "0e909e", "32d2cc", "9cfeee", "ffffff"]],
  heal: ["治愈", "Heal", ["0c281a", "185c38", "2c9e5e", "5cda88", "b2ffc6", "ffffff"]],
  smoke: ["烟雾", "Smoke", ["1a1a24", "363644", "5c5c6a", "8c8c98", "c2c2ca"]],
  dust: ["尘土", "Dust", ["2a190e", "543420", "845e3a", "b68e5c", "e0c598"]],
  sand: ["沙尘", "Sand", ["4a3a2e", "7a6450", "a8927a", "d0bea2", "efe4cc"]],
  ink: ["水墨", "Ink", ["0a0a0e", "1a1a22", "2e2e38", "4a4a56", "727280"]],
  rose: ["樱花", "Rose", ["380b24", "781c48", "c03872", "ee689e", "ffb2ce", "fff0f6"]],
};

// id → [中文名, English name, main, accent, smoke]
export const THEMES = {
  steel: ["钢铁", "Steel", "steel", "spark", "smoke"],
  fire: ["火焰", "Fire", "fire", "spark", "smoke"],
  ice: ["冰霜", "Ice", "ice", "water", "smoke"],
  thunder: ["雷电", "Thunder", "thunder", "energy", "smoke"],
  poison: ["毒素", "Poison", "poison", "nature", "smoke"],
  holy: ["神圣", "Holy", "holy", "spark", "dust"],
  shadow: ["暗影", "Shadow", "shadow", "arcane", "smoke"],
  blood: ["鲜血", "Blood", "blood", "fire", "smoke"],
  nature: ["自然", "Nature", "nature", "heal", "dust"],
  water: ["水流", "Water", "water", "ice", "smoke"],
  arcane: ["奥术", "Arcane", "arcane", "rose", "smoke"],
  energy: ["能量", "Energy", "energy", "thunder", "smoke"],
  heal: ["治愈", "Heal", "heal", "holy", "dust"],
  ink: ["水墨", "Ink", "ink", "steel", "smoke"],
  rose: ["樱花", "Rose", "rose", "holy", "smoke"],
  dust: ["尘土", "Dust", "sand", "dust", "smoke"],
  smoke: ["烟雾", "Smoke", "smoke", "spark", "smoke"],
};

// 4×4 Bayer thresholds (0..1), indexed by ((y & 3) << 2) | (x & 3)
export const BAYER4 = Float32Array.from([0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5], (v) => (v + 0.5) / 16);
export const BAYER2 = (() => {
  const m = [0, 2, 3, 1], out = new Float32Array(16);
  for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) out[y * 4 + x] = (m[(y & 1) * 2 + (x & 1)] + 0.5) / 4;
  return out;
})();
export const FLAT = new Float32Array(16).fill(0.5);

export function ditherTable(id) {
  return id === "bayer2" ? BAYER2 : id === "bayer4" ? BAYER4 : FLAT;
}

// "#rrggbb", "rrggbb" or "#rrggbbaa" → {r, g, b, a} in single precision, like the engine's Color.
export function parseColor(hex) {
  if (typeof hex === "object" && hex !== null) return hex;
  const s = String(hex).replace(/^#/, "");
  const byte = (i) => parseInt(s.slice(i, i + 2), 16);
  return {
    r: f32(byte(0) / 255), g: f32(byte(2) / 255), b: f32(byte(4) / 255),
    a: s.length >= 8 ? f32(byte(6) / 255) : 1,
  };
}

export function isColorList(v) {
  return Array.isArray(v) && v.length >= 2;
}

// Palette value (built-in id or a list of colors, dark → bright) → list of colors.
export function colorsOf(value) {
  if (isColorList(value)) return value.map(parseColor);
  const id = PALETTES[value] ? value : "steel";
  return PALETTES[id][2].map(parseColor);
}

export function themeOptions() {
  return [...Object.entries(THEMES).map(([id, t]) => [id, t[0], t[1]]), ["custom", "自定义", "Custom"]];
}

export function themeSlots(id) {
  const t = THEMES[id];
  return t ? { main: t[2], accent: t[3], smoke: t[4] } : null;
}

export const toHex = (c) =>
  "#" + [c.r, c.g, c.b].map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
