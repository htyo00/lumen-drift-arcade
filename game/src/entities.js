// LUMEN DRIFT — Entities. Every moving thing in the arena: the player
// skiff, five enemy kinds, bolts, pickups, particles and floating score
// text. No rendering here — render.js draws these; this file only moves
// them, collides them and says what died and why.
import { ENEMIES, PLAYER, VIEW } from './config.js';

export function dist2(ax, ay, bx, by) {
  const dx = ax - bx, dy = ay - by;
  return dx * dx + dy * dy;
}

export function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }

export class Player {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.angle = -Math.PI / 2;
    this.radius = PLAYER.radius;
    this.fireTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invuln = 0;
    this.dashDirX = 0; this.dashDirY = -1;
    this.alive = true;
    this.trail = [];
  }

  reset(x, y) {
    this.x = x; this.y = y; this.vx = 0; this.vy = 0;
    this.angle = -Math.PI / 2;
    this.fireTimer = 0; this.dashTimer = 0; this.dashCooldown = 0;
    this.invuln = PLAYER.invulnTime;
    this.alive = true;
    this.trail.length = 0;
  }

  update(dt, input) {
    if (!this.alive) return;
    const ax = input.moveAxis();
    this.vx += ax.x * PLAYER.accel * dt;
    this.vy += ax.y * PLAYER.accel * dt;
    const drag = Math.max(0, 1 - PLAYER.drag * dt);
    this.vx *= drag; this.vy *= drag;
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > PLAYER.maxSpeed) {
      this.vx = (this.vx / speed) * PLAYER.maxSpeed;
      this.vy = (this.vy / speed) * PLAYER.maxSpeed;
    }
    // Dash: a short burst in the current move (or aim) direction.
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    if ((input.dashHeld() || input.consume('dash')) && this.dashCooldown <= 0 && this.dashTimer <= 0) {
      const dx = ax.x !== 0 || ax.y !== 0 ? ax : { x: Math.cos(this.angle), y: Math.sin(this.angle) };
      const len = Math.hypot(dx.x, dx.y) || 1;
      this.dashDirX = dx.x / len; this.dashDirY = dx.y / len;
      this.dashTimer = PLAYER.dashTime;
      this.dashCooldown = PLAYER.dashCooldown;
      this.invuln = Math.max(this.invuln, PLAYER.dashTime + 0.08);
      return true; // dash started — the game plays the sound
    }
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.vx = this.dashDirX * PLAYER.dashSpeed;
      this.vy = this.dashDirY * PLAYER.dashSpeed;
    }
    this.x = clamp(this.x + this.vx * dt, this.radius, VIEW.w - this.radius);
    this.y = clamp(this.y + this.vy * dt, this.radius, VIEW.h - this.radius);
    this.angle = Math.atan2(input.mouseY - this.y, input.mouseX - this.x);
    this.invuln = Math.max(0, this.invuln - dt);
    this.fireTimer -= dt;
    this.trail.push({ x: this.x, y: this.y });
    if (this.trail.length > 14) this.trail.shift();
    return false;
  }

  canFire() { return this.fireTimer <= 0; }
  markFired() { this.fireTimer = PLAYER.fireInterval; }
  isDashing() { return this.dashTimer > 0; }
}

export class Enemy {
  constructor(kind, x, y, wave) {
    const spec = ENEMIES[kind];
    this.kind = kind;
    this.x = x; this.y = y;
    this.radius = spec.radius;
    this.hp = spec.hp;
    this.score = spec.score;
    this.color = spec.color;
    // Speed creeps up with the wave so later waves read as faster.
    this.speed = spec.speed * (1 + Math.min(0.6, (wave - 1) * 0.05));
    this.angle = Math.random() * Math.PI * 2;
    this.spin = (Math.random() - 0.5) * 3;
    this.shootTimer = spec.shootInterval ? spec.shootInterval * (0.5 + Math.random()) : 0;
    this.weavePhase = Math.random() * Math.PI * 2;
    this.weaveTimer = 0;
    this.blink = 0; // hit flash
    this.spawnedAt = 0;
  }

  update(dt, player, wave, now) {
    this.blink = Math.max(0, this.blink - dt);
    const dx = player.x - this.x, dy = player.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    switch (this.kind) {
      case 'drifter':
        this.x += (dx / d) * this.speed * dt;
        this.y += (dy / d) * this.speed * dt;
        this.angle += this.spin * dt;
        break;
      case 'spinner': {
        // Keeps a middle distance and strafes in a circle.
        const want = 190;
        const radial = (d - want) / want;
        const tx = (dx / d) * radial + (-dy / d) * 0.9;
        const ty = (dy / d) * radial + (dx / d) * 0.9;
        this.x += tx * this.speed * dt;
        this.y += ty * this.speed * dt;
        this.angle += 2.2 * dt;
        this.shootTimer -= dt;
        break;
      }
      case 'splitter':
        this.x += (dx / d) * this.speed * dt;
        this.y += (dy / d) * this.speed * dt;
        this.angle += 0.8 * dt;
        break;
      case 'mine':
        this.angle += 0.6 * dt;
        break;
      case 'weaver': {
        this.weaveTimer += dt;
        const wob = Math.sin(this.weaveTimer * 3 + this.weavePhase) * 120;
        const px = -dy / d, py = dx / d;
        this.x += ((dx / d) * this.speed + px * wob) * dt;
        this.y += ((dy / d) * this.speed + py * wob) * dt;
        this.angle = Math.atan2(dy, dx);
        break;
      }
      default:
        break;
    }
    this.x = clamp(this.x, this.radius, VIEW.w - this.radius);
    this.y = clamp(this.y, this.radius, VIEW.h - this.radius);
    return this.shootTimer <= 0 && this.kind === 'spinner';
  }

  // A splitter bursts into two drifters where it died.
  split() {
    if (this.kind !== 'splitter') return [];
    const out = [];
    for (let i = 0; i < 2; i++) {
      const e = new Enemy('drifter', this.x + (i === 0 ? -14 : 14), this.y, 1);
      e.speed = ENEMIES.drifter.speed * 1.35;
      out.push(e);
    }
    return out;
  }
}

export class Bullet {
  constructor(x, y, vx, vy, friendly) {
    this.x = x; this.y = y;
    this.vx = vx; this.vy = vy;
    this.radius = friendly ? PLAYER.bulletRadius : 5;
    this.friendly = friendly;
    this.life = 1.6;
    this.dead = false;
  }
  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.life -= dt;
    if (this.x < -20 || this.x > VIEW.w + 20 || this.y < -20 || this.y > VIEW.h + 20) this.life = 0;
    if (this.life <= 0) this.dead = true;
  }
}

export class Pickup {
  constructor(kind, x, y) {
    this.kind = kind; // 'shard' | 'overcharge' | 'shield'
    this.x = x; this.y = y;
    this.radius = 11;
    this.life = 9; // seconds before it fades
    this.bob = Math.random() * Math.PI * 2;
    this.vx = (Math.random() - 0.5) * 24;
    this.vy = (Math.random() - 0.5) * 24;
  }
  update(dt) {
    this.bob += dt * 3;
    this.x = clamp(this.x + this.vx * dt, 12, VIEW.w - 12);
    this.y = clamp(this.y + this.vy * dt, 12, VIEW.h - 12);
    this.life -= dt;
  }
}

export class Particle {
  constructor(x, y, color, speed, life, size) {
    const a = Math.random() * Math.PI * 2;
    this.x = x; this.y = y;
    this.vx = Math.cos(a) * speed;
    this.vy = Math.sin(a) * speed;
    this.color = color;
    this.life = life;
    this.maxLife = life;
    this.size = size;
  }
  update(dt) {
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.96; this.vy *= 0.96;
    this.life -= dt;
  }
}

export class Floater {
  constructor(x, y, text, color) {
    this.x = x; this.y = y;
    this.text = text;
    this.color = color;
    this.life = 1.1;
  }
  update(dt) { this.y -= 34 * dt; this.life -= dt; }
}

export function burst(particles, x, y, color, n, speed = 260) {
  for (let i = 0; i < n; i++) {
    particles.push(new Particle(x, y, color, speed * (0.3 + Math.random() * 0.7), 0.4 + Math.random() * 0.5, 1.5 + Math.random() * 2.5));
  }
}
