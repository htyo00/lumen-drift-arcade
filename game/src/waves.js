// LUMEN DRIFT — Waves. The director spends each wave's budget on readable
// spawn patterns (rings, lines, spirals, ambushes) instead of random drops,
// so every wave escalates in a shape the player can learn to read.
import { VIEW, WAVES } from './config.js';
import { Enemy } from './entities.js';

const PATTERNS = [
  { name: 'ring', cost: 5, kinds: ['drifter', 'drifter', 'drifter', 'drifter', 'spinner'] },
  { name: 'line', cost: 4, kinds: ['weaver', 'weaver', 'weaver', 'weaver'] },
  { name: 'pack', cost: 4, kinds: ['splitter', 'drifter', 'drifter', 'drifter'] },
  { name: 'minefield', cost: 3, kinds: ['mine', 'mine', 'mine'] },
  { name: 'spiral', cost: 6, kinds: ['drifter', 'drifter', 'weaver', 'spinner', 'drifter', 'weaver'] },
  { name: 'ambush', cost: 5, kinds: ['spinner', 'spinner', 'splitter', 'drifter', 'drifter'] },
];

export class WaveDirector {
  constructor() {
    this.wave = 0;
    this.budget = 0;
    this.spawnTimer = 0;
    this.queue = []; // kinds waiting to spawn
    this.betweenWaves = 0;
  }

  startWave(n) {
    this.wave = n;
    this.budget = WAVES.baseBudget + WAVES.budgetPerWave * (n - 1);
    this.queue = [];
    this.spawnTimer = 0.4;
    // Minefields only join from wave 2, weavers from wave 2, spinners
    // from the start — the first wave stays a gentle ring + pack.
    while (this.budget > 0) {
      const pool = PATTERNS.filter((p) => {
        if (p.name === 'minefield' && n < 2) return false;
        if (p.name === 'spiral' && n < 3) return false;
        if (p.name === 'ambush' && n < 4) return false;
        return p.cost <= this.budget;
      });
      if (pool.length === 0) break;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      this.budget -= pick.cost;
      this.queue.push(...pick.kinds);
    }
  }

  interval() {
    return Math.max(WAVES.minSpawnInterval, WAVES.spawnInterval - (this.wave - 1) * 0.05);
  }

  // Drops the next pattern chunk at the arena edge, away from the player.
  update(dt, enemies, player) {
    if (this.queue.length === 0) return;
    this.spawnTimer -= dt;
    if (this.spawnTimer > 0) return;
    if (enemies.length >= WAVES.maxAlive) { this.spawnTimer = 0.5; return; }
    this.spawnTimer = this.interval();
    // Spawn in pairs when the queue is deep, so the field fills fast and
    // later waves feel crowded instead of trickling in one by one.
    const batch = this.queue.length >= 2 && enemies.length + 1 < WAVES.maxAlive ? 2 : 1;
    for (let n = 0; n < batch && this.queue.length > 0; n++) {
      const kind = this.queue.shift();
      const pos = this.edgeSpawn(player);
      enemies.push(new Enemy(kind, pos.x, pos.y, this.wave));
    }
  }

  edgeSpawn(player) {
    for (let tries = 0; tries < 12; tries++) {
      const side = Math.floor(Math.random() * 4);
      let x, y;
      if (side === 0) { x = 30 + Math.random() * (VIEW.w - 60); y = 30; }
      else if (side === 1) { x = 30 + Math.random() * (VIEW.w - 60); y = VIEW.h - 30; }
      else if (side === 2) { x = 30; y = 30 + Math.random() * (VIEW.h - 60); }
      else { x = VIEW.w - 30; y = 30 + Math.random() * (VIEW.h - 60); }
      const d = Math.hypot(x - player.x, y - player.y);
      if (d > 220) return { x, y };
    }
    return { x: 40, y: 40 };
  }

  get done() { return this.queue.length === 0; }
}
