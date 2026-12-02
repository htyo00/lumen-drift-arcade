// LUMEN DRIFT — Render. Everything the player sees: the drifting starfield,
// the vector-drawn ships and enemies, the HUD (score on top, lives in the
// corner, wave number, combo), and the title / wave-clear / game-over
// screens. All sprites are drawn from code — no image files exist.
import { COLORS, PLAYER, VIEW } from './config.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.stars = [];
    for (let i = 0; i < 110; i++) {
      this.stars.push({
        x: Math.random() * VIEW.w,
        y: Math.random() * VIEW.h,
        z: 0.3 + Math.random() * 0.7,
        r: 0.6 + Math.random() * 1.6,
        tw: Math.random() * Math.PI * 2,
      });
    }
    this.shake = 0;
    this.flash = 0;
  }

  addShake(v) { this.shake = Math.min(14, this.shake + v); }
  addFlash(v) { this.flash = Math.min(0.7, this.flash + v); }

  drawBackground(dt, time) {
    const { ctx } = this;
    const g = ctx.createLinearGradient(0, 0, 0, VIEW.h);
    g.addColorStop(0, COLORS.bg1);
    g.addColorStop(1, COLORS.bg0);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    // Faint grid so motion reads at a glance.
    ctx.strokeStyle = COLORS.grid;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = 0; x <= VIEW.w; x += 60) { ctx.moveTo(x, 0); ctx.lineTo(x, VIEW.h); }
    for (let y = 0; y <= VIEW.h; y += 60) { ctx.moveTo(0, y); ctx.lineTo(VIEW.w, y); }
    ctx.stroke();
    // Parallax starfield.
    for (const s of this.stars) {
      const a = 0.35 + 0.65 * Math.abs(Math.sin(time * 0.7 + s.tw));
      ctx.globalAlpha = a * s.z;
      ctx.fillStyle = '#cfe4ff';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  beginFrame(dt) {
    const { ctx } = this;
    ctx.save();
    if (this.shake > 0.2) {
      ctx.translate((Math.random() - 0.5) * this.shake, (Math.random() - 0.5) * this.shake);
      this.shake *= Math.pow(0.001, dt);
    }
    if (this.flash > 0) {
      ctx.fillStyle = `rgba(255,80,80,${this.flash * 0.25})`;
      ctx.fillRect(-20, -20, VIEW.w + 40, VIEW.h + 40);
      this.flash = Math.max(0, this.flash - dt * 1.6);
    }
  }

  endFrame() { this.ctx.restore(); }

  drawShip(x, y, angle, color, scale = 1, alpha = 1, dashing = false) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.shadowColor = color;
    ctx.shadowBlur = dashing ? 26 : 14;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(18, 0);
    ctx.lineTo(-12, 10);
    ctx.lineTo(-6, 0);
    ctx.lineTo(-12, -10);
    ctx.closePath();
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath();
    ctx.arc(4, 0, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawEnemy(e, time) {
    const { ctx } = this;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.shadowColor = e.color;
    ctx.shadowBlur = 14;
    const flash = e.blink > 0;
    ctx.fillStyle = flash ? '#ffffff' : e.color;
    ctx.strokeStyle = flash ? '#ffffff' : e.color;
    if (e.kind === 'drifter') {
      ctx.rotate(e.angle);
      ctx.beginPath();
      ctx.moveTo(e.radius, 0);
      for (let i = 1; i < 5; i++) {
        const a = (i / 5) * Math.PI * 2;
        ctx.lineTo(Math.cos(a) * e.radius * 0.55, Math.sin(a) * e.radius * 0.55);
        const a2 = ((i + 0.5) / 5) * Math.PI * 2;
        ctx.lineTo(Math.cos(a2) * e.radius, Math.sin(a2) * e.radius);
      }
      ctx.closePath();
      ctx.fill();
    } else if (e.kind === 'spinner') {
      ctx.rotate(e.angle);
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const px = Math.cos(a) * e.radius, py = Math.sin(a) * e.radius;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.45, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'splitter') {
      ctx.rotate(e.angle);
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const px = Math.cos(a) * e.radius, py = Math.sin(a) * e.radius;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#3a2200';
      ctx.beginPath();
      ctx.arc(0, 0, e.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'mine') {
      const pulse = 1 + Math.sin(time * 5) * 0.12;
      ctx.scale(pulse, pulse);
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, e.radius, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2 + e.angle;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * e.radius, Math.sin(a) * e.radius);
        ctx.lineTo(Math.cos(a) * (e.radius + 7), Math.sin(a) * (e.radius + 7));
        ctx.stroke();
      }
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(0, 0, 3.5, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.kind === 'weaver') {
      ctx.rotate(e.angle);
      ctx.beginPath();
      ctx.moveTo(e.radius + 4, 0);
      ctx.lineTo(-e.radius, e.radius * 0.8);
      ctx.lineTo(-e.radius * 0.4, 0);
      ctx.lineTo(-e.radius, -e.radius * 0.8);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  drawBullets(bullets) {
    const { ctx } = this;
    for (const b of bullets) {
      ctx.save();
      ctx.shadowColor = b.friendly ? '#7df9ff' : '#ff5a4e';
      ctx.shadowBlur = 10;
      ctx.strokeStyle = b.friendly ? '#aefcff' : '#ff8a7a';
      ctx.lineWidth = b.friendly ? 3 : 3.5;
      ctx.lineCap = 'round';
      // A short bolt along the velocity reads as a shot, not a dot.
      const len = Math.hypot(b.vx, b.vy) || 1;
      const tx = b.x - (b.vx / len) * 14;
      const ty = b.y - (b.vy / len) * 14;
      ctx.beginPath();
      ctx.moveTo(tx, ty);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(b.x, b.y, 2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  drawPickups(pickups, time) {
    const { ctx } = this;
    for (const p of pickups) {
      const bobY = Math.sin(p.bob) * 3;
      const alpha = p.life < 3 ? 0.35 + 0.65 * Math.abs(Math.sin(time * 6)) : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(p.x, p.y + bobY);
      if (p.kind === 'shard') {
        ctx.rotate(time * 1.5);
        ctx.shadowColor = '#ffd166';
        ctx.shadowBlur = 12;
        ctx.fillStyle = '#ffd166';
        ctx.beginPath();
        ctx.moveTo(0, -9); ctx.lineTo(6, 0); ctx.lineTo(0, 9); ctx.lineTo(-6, 0);
        ctx.closePath();
        ctx.fill();
      } else if (p.kind === 'overcharge') {
        ctx.shadowColor = '#ff9f1c';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#ff9f1c';
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fff3d6';
        ctx.font = 'bold 12px monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('×2', 0, 0.5);
      } else {
        ctx.shadowColor = '#7dff9e';
        ctx.shadowBlur = 14;
        ctx.strokeStyle = '#7dff9e';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 10, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#7dff9e';
        ctx.fill();
      }
      ctx.restore();
    }
  }

  drawParticles(particles) {
    const { ctx } = this;
    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
  }

  drawFloaters(floaters) {
    const { ctx } = this;
    ctx.textAlign = 'center';
    ctx.font = 'bold 15px monospace';
    for (const f of floaters) {
      ctx.globalAlpha = Math.max(0, f.life);
      ctx.fillStyle = f.color;
      // Keep floating text below the HUD band so it never clips the score.
      ctx.fillText(f.text, f.x, Math.max(72, f.y));
    }
    ctx.globalAlpha = 1;
  }

  drawTrail(player) {
    const { ctx } = this;
    const n = player.trail.length;
    for (let i = 0; i < n; i++) {
      const t = player.trail[i];
      ctx.globalAlpha = (i / n) * 0.25;
      ctx.fillStyle = '#7df9ff';
      ctx.beginPath();
      ctx.arc(t.x, t.y, 3 * (i / n) + 1, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---- HUD: score across the top, wave top-left, lives top-right ----
  drawHud(state) {
    const { ctx } = this;
    ctx.textBaseline = 'alphabetic';
    // Score, dead centre at the top.
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.hud;
    ctx.font = 'bold 30px monospace';
    ctx.shadowColor = 'rgba(125,249,255,0.6)';
    ctx.shadowBlur = 10;
    ctx.fillText(String(state.score).padStart(6, '0'), VIEW.w / 2, 38);
    ctx.shadowBlur = 0;
    ctx.font = '11px monospace';
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText('S C O R E', VIEW.w / 2, 54);
    // Wave, top-left.
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.hud;
    ctx.font = 'bold 20px monospace';
    ctx.fillText(`WAVE ${state.wave}`, 18, 34);
    ctx.font = '11px monospace';
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText(state.enemiesLeft > 0 ? `${state.enemiesLeft} HOSTILES LEFT` : 'CLEAR THE FIELD', 18, 52);
    // Lives, top-right as little ships.
    ctx.textAlign = 'right';
    ctx.fillStyle = COLORS.hud;
    ctx.font = 'bold 13px monospace';
    ctx.fillText('SHIPS', VIEW.w - 18, 22);
    for (let i = 0; i < PLAYER.maxLives; i++) {
      const x = VIEW.w - 30 - i * 26;
      const y = 40;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = i < state.lives ? '#7df9ff' : 'rgba(140,160,190,0.25)';
      ctx.beginPath();
      ctx.moveTo(9, 0); ctx.lineTo(-7, 6); ctx.lineTo(-3, 0); ctx.lineTo(-7, -6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    // Combo meter under the score.
    if (state.combo > 1) {
      const w = 130 * (state.comboTimer / 2.5);
      ctx.fillStyle = 'rgba(255,209,102,0.25)';
      ctx.fillRect(VIEW.w / 2 - 65, 62, 130, 6);
      ctx.fillStyle = '#ffd166';
      ctx.fillRect(VIEW.w / 2 - 65, 62, Math.max(0, w), 6);
      ctx.textAlign = 'center';
      ctx.font = 'bold 13px monospace';
      ctx.fillStyle = '#ffd166';
      ctx.fillText(`COMBO ×${state.combo}`, VIEW.w / 2, 84);
    }
    // Dash cooldown, bottom-left.
    ctx.textAlign = 'left';
    ctx.font = '11px monospace';
    ctx.fillStyle = COLORS.hudDim;
    const dashReady = state.dashCooldown <= 0;
    ctx.fillText(dashReady ? 'DASH READY  [SHIFT]' : 'DASH CHARGING…', 18, VIEW.h - 16);
    if (state.overcharge > 0) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#ff9f1c';
      ctx.font = 'bold 13px monospace';
      ctx.fillText(`OVERCHARGE ×2 — ${state.overcharge.toFixed(1)}s`, VIEW.w - 18, VIEW.h - 16);
    }
    if (state.shield) {
      ctx.textAlign = 'right';
      ctx.fillStyle = '#7dff9e';
      ctx.font = 'bold 13px monospace';
      ctx.fillText('◈ SHIELD', VIEW.w - 18, VIEW.h - 36);
    }
  }

  drawBanner(text, sub, color) {
    const { ctx } = this;
    ctx.textAlign = 'center';
    ctx.fillStyle = color;
    ctx.font = 'bold 44px monospace';
    ctx.shadowColor = color;
    ctx.shadowBlur = 18;
    ctx.fillText(text, VIEW.w / 2, VIEW.h / 2 - 8);
    ctx.shadowBlur = 0;
    if (sub) {
      ctx.fillStyle = COLORS.hud;
      ctx.font = '16px monospace';
      ctx.fillText(sub, VIEW.w / 2, VIEW.h / 2 + 26);
    }
  }

  drawTitle(highScore, time) {
    const { ctx } = this;
    const pulse = 0.75 + 0.25 * Math.sin(time * 2.4);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#7df9ff';
    ctx.font = 'bold 64px monospace';
    ctx.shadowColor = '#7df9ff';
    ctx.shadowBlur = 24 * pulse;
    ctx.fillText('LUMEN DRIFT', VIEW.w / 2, 190);
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffd166';
    ctx.font = '16px monospace';
    ctx.fillText('RIDE THE LIGHT · DODGE THE DARK', VIEW.w / 2, 224);
    ctx.fillStyle = COLORS.hud;
    ctx.font = '15px monospace';
    ctx.fillText('WASD / ARROWS — FLY      MOUSE — AIM      HOLD CLICK / SPACE — FIRE', VIEW.w / 2, 300);
    ctx.fillText('SHIFT / RIGHT-CLICK — DASH      P — PAUSE      M — MUTE', VIEW.w / 2, 326);
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '13px monospace';
    ctx.fillText('Chain kills to raise your combo. Grab shards for points,', VIEW.w / 2, 372);
    ctx.fillText('×2 overcharge for double score — but the dark answers in kind.', VIEW.w / 2, 392);
    ctx.fillStyle = '#ffd166';
    ctx.font = `bold ${Math.round(15 + 3 * pulse)}px monospace`;
    ctx.fillText('— CLICK OR PRESS ENTER TO LAUNCH —', VIEW.w / 2, 452);
    if (highScore > 0) {
      ctx.fillStyle = COLORS.hudDim;
      ctx.font = '13px monospace';
      ctx.fillText(`BEST RUN: ${highScore.toLocaleString('en-US')}`, VIEW.w / 2, 486);
    }
  }

  drawGameOver(result, time) {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(5,5,16,0.72)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ff5a4e';
    ctx.font = 'bold 52px monospace';
    ctx.shadowColor = '#ff5a4e';
    ctx.shadowBlur = 22;
    ctx.fillText('GAME OVER', VIEW.w / 2, 150);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.hudDim;
    ctx.font = '14px monospace';
    ctx.fillText(result.deathCause, VIEW.w / 2, 182);
    ctx.fillStyle = COLORS.hud;
    ctx.font = '13px monospace';
    ctx.fillText('F I N A L   S C O R E', VIEW.w / 2, 248);
    ctx.fillStyle = '#ffd166';
    ctx.font = 'bold 58px monospace';
    ctx.shadowColor = '#ffd166';
    ctx.shadowBlur = 16;
    ctx.fillText(result.score.toLocaleString('en-US'), VIEW.w / 2, 312);
    ctx.shadowBlur = 0;
    ctx.fillStyle = COLORS.hud;
    ctx.font = '16px monospace';
    ctx.fillText(`WAVE ${result.wave}  ·  BEST COMBO ×${result.bestCombo}  ·  ${result.kills} KILLS`, VIEW.w / 2, 352);
    if (result.newBest) {
      ctx.fillStyle = '#7dff9e';
      ctx.font = 'bold 16px monospace';
      ctx.fillText('★ NEW BEST RUN ★', VIEW.w / 2, 386);
    }
    const pulse = 0.75 + 0.25 * Math.sin(time * 3);
    ctx.fillStyle = `rgba(232,246,255,${pulse})`;
    ctx.font = 'bold 16px monospace';
    ctx.fillText('PRESS R OR ENTER TO FLY AGAIN', VIEW.w / 2, 452);
  }

  drawPaused() {
    const { ctx } = this;
    ctx.fillStyle = 'rgba(5,5,16,0.6)';
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
    ctx.textAlign = 'center';
    ctx.fillStyle = COLORS.hud;
    ctx.font = 'bold 36px monospace';
    ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2);
    ctx.font = '14px monospace';
    ctx.fillStyle = COLORS.hudDim;
    ctx.fillText('PRESS P TO RESUME', VIEW.w / 2, VIEW.h / 2 + 30);
  }
}
