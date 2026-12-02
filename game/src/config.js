// LUMEN DRIFT — tuning constants. One place for every number the game
// balances on, so a wave or a weapon can be retuned without touching logic.
export const VIEW = { w: 960, h: 600 };

export const PLAYER = {
  radius: 13,
  accel: 2600,
  maxSpeed: 340,
  drag: 3.2,
  fireInterval: 0.14,
  bulletSpeed: 640,
  bulletRadius: 4,
  dashSpeed: 900,
  dashTime: 0.16,
  dashCooldown: 1.6,
  invulnTime: 2.0,
  maxLives: 3,
};

export const ENEMIES = {
  drifter: { radius: 15, speed: 95, hp: 1, score: 100, color: '#ff5a4e' },
  spinner: { radius: 17, speed: 55, hp: 2, score: 150, color: '#c77dff', shootInterval: 2.4 },
  splitter: { radius: 21, speed: 60, hp: 2, score: 200, color: '#ffb703' },
  mine: { radius: 14, speed: 0, hp: 1, score: 50, color: '#ff2e88', blastRadius: 90 },
  weaver: { radius: 14, speed: 150, hp: 1, score: 175, color: '#4cc9f0' },
};

export const SCORING = {
  comboWindow: 2.5, // seconds a kill chain stays alive
  comboMax: 8, // multiplier cap
  shardScore: 50,
  flareBonus: 500, // clearing a wave without taking a hit
  overchargeSeconds: 8,
  overchargeBonus: 2, // score multiplier while overcharged
};

export const WAVES = {
  // Base spawn budget grows with the wave; the director spends it on patterns.
  baseBudget: 6,
  budgetPerWave: 3,
  spawnInterval: 0.9, // seconds between pattern drops, shrinking per wave
  minSpawnInterval: 0.35,
  maxAlive: 26,
};

export const COLORS = {
  bg0: '#050510',
  bg1: '#0d1030',
  grid: 'rgba(90,120,255,0.07)',
  hud: '#e8f6ff',
  hudDim: '#8fa8c8',
  accent: '#ffd166',
  danger: '#ff5a4e',
  good: '#7dff9e',
};
