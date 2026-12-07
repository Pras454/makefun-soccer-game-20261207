// Ember League — Lantern Cup. Original 6v6 soccer under the harbour lanterns:
// the Ember eleven (you) against the Tide, two halves, a clock that runs to 90,
// throw-ins, corners, goal kicks, a halftime side-swap and a full-time whistle.

export const W = 1280;
export const H = 720;

// The pitch in canvas pixels. Goals sit on the left and right lines.
export const PITCH = { x: 96, y: 124, w: 1088, h: 512 };
PITCH.right = PITCH.x + PITCH.w;
PITCH.bottom = PITCH.y + PITCH.h;
PITCH.cx = PITCH.x + PITCH.w / 2;
PITCH.cy = PITCH.y + PITCH.h / 2;
export const GOAL_HALF = 52;          // half the goal mouth, px
export const GOAL_DEPTH = 30;

export const TEAMS = [
  {
    id: 'ember', name: 'EMBER', short: 'EMB', crest: 'flame',
    kit: '#ff7a2f', kitDark: '#c94e12', trim: '#ffe3b3', shorts: '#7a2408',
    gk: '#ffd23e', label: '#ffb37a',
  },
  {
    id: 'tide', name: 'TIDE', short: 'TID', crest: 'wave',
    kit: '#1fb6c9', kitDark: '#0d7d94', trim: '#d8fbff', shorts: '#06394d',
    gk: '#b8f04d', label: '#8fe8f5',
  },
];

// Formation anchors in normalised pitch space (x: 0 own goal -> 1 far goal).
export const FORMATION = [
  { role: 'GK', num: 1,  x: 0.035, y: 0.50, speed: 205 },
  { role: 'DF', num: 4,  x: 0.20,  y: 0.28, speed: 238 },
  { role: 'DF', num: 5,  x: 0.20,  y: 0.72, speed: 238 },
  { role: 'MF', num: 8,  x: 0.40,  y: 0.34, speed: 252 },
  { role: 'MF', num: 10, x: 0.44,  y: 0.66, speed: 262 },
  { role: 'FW', num: 9,  x: 0.62,  y: 0.50, speed: 272 },
];

export const NAMES = [
  ['Rook', 'Bram', 'Sol', 'Ivo', 'Kian', 'Dario'],
  ['Marn', 'Teo', 'Wade', 'Finn', 'Casp', 'Juno'],
];

export const DIFFICULTIES = [
  { id: 'rookie', label: 'ROOKIE', aiSpeed: 0.86, aiReact: 0.55, aiShoot: 0.55, gk: 0.8 },
  { id: 'pro',    label: 'PRO',    aiSpeed: 0.97, aiReact: 0.8,  aiShoot: 0.78, gk: 1.0 },
  { id: 'legend', label: 'LEGEND', aiSpeed: 1.06, aiReact: 1.0,  aiShoot: 0.95, gk: 1.18 },
];

export const MATCH_LENGTHS = [2, 3, 5]; // real minutes for the full 90'

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const dist = (ax, ay, bx, by) => Math.hypot(bx - ax, by - ay);

// Small deterministic RNG so ?shot= staging and crowd speckle are stable.
export function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
