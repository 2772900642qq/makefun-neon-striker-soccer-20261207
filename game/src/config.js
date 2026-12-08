// Neon Striker — Rooftop Cup: pitch geometry, kits and formations.
export const VIEW = { w: 1280, h: 720 };
export const PITCH = { x: 92, y: 104, w: 1096, h: 520 };
export const GOAL = { depth: 34, mouth: 132 };
export const MATCH_SECONDS = 120;
export const TEAMS = [
  {
    id: 'azure', name: 'AZURE COMETS', short: 'AZU', attack: 1,
    kit: '#1e7fe8', kitDark: '#0b3f7d', trim: '#bfe9ff', shorts: '#0a2547', skin: ['#f2c79b', '#c68642', '#8d5524', '#ffdbac'],
  },
  {
    id: 'crimson', name: 'CRIMSON ROVERS', short: 'CRI', attack: -1,
    kit: '#e63b4e', kitDark: '#7d1220', trim: '#ffe3e7', shorts: '#2b0d16', skin: ['#ffdbac', '#e0ac69', '#a0662c', '#f2c79b'],
  },
];
// 7-a-side homes in pitch fractions, written for a team attacking right.
export const FORMATION = [
  { role: 'GK', x: 0.045, y: 0.50, pace: 0.86 },
  { role: 'DF', x: 0.20, y: 0.24, pace: 0.94 },
  { role: 'DF', x: 0.18, y: 0.72, pace: 0.94 },
  { role: 'MF', x: 0.38, y: 0.38, pace: 1.00 },
  { role: 'MF', x: 0.38, y: 0.64, pace: 1.00 },
  { role: 'FW', x: 0.56, y: 0.30, pace: 1.07 },
  { role: 'FW', x: 0.58, y: 0.58, pace: 1.09 },
];
export const DIFFICULTY = [
  { label: 'ROOKIE', aiPace: 0.86, press: 0.55, shot: 0.72 },
  { label: 'PRO', aiPace: 0.97, press: 0.82, shot: 0.92 },
  { label: 'LEGEND', aiPace: 1.07, press: 1.10, shot: 1.10 },
];
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const lerp = (a, b, t) => a + (b - a) * t;
export function pitchPoint(fx, fy, attack) {
  const x = attack > 0 ? PITCH.x + fx * PITCH.w : PITCH.x + (1 - fx) * PITCH.w;
  return { x, y: PITCH.y + fy * PITCH.h };
}
