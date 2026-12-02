// LUMEN DRIFT — Main. The game loop, the state machine (title → playing →
// wave-clear → game over), scoring and combo, collisions, and the reason
// every death is shown. Also the debug handle the screenshot script drives
// (seeded runs, autopilot, forced game over) — it never changes play.
import { COLORS, ENEMIES, PLAYER, SCORING, VIEW, WAVES } from './config.js';
import { SoundEngine } from './audio.js';
import { Input } from './input.js';
import { Bullet, Enemy, Floater, Pickup, Player, burst, clamp, dist2 } from './entities.js';
import { WaveDirector } from './waves.js';
import { Renderer } from './render.js';

const params = new URLSearchParams(window.location.search);
// A fixed seed makes screenshot runs reproducible; without one the game
// seeds from the clock like any arcade cabinet.
let seed = params.has('seed') ? parseInt(params.get('seed'), 10) || 1 : (Date.now() % 2147483647);
function rng() {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
}
if (params.has('seed')) Math.random = rng;

const canvas = document.getElementById('game');
const renderer = new Renderer(canvas);
const input = new Input(canvas);
const sound = new SoundEngine();
const director = new WaveDirector();

const game = {
  screen: 'title', // title | playing | waveclear | gameover | paused
  score: 0,
  highScore: 0,
  lives: PLAYER.maxLives,
  wave: 0,
  combo: 1,
  comboTimer: 0,
  bestCombo: 1,
  kills: 0,
  overcharge: 0,
  shield: false,
  hitThisWave: false,
  player: new Player(VIEW.w / 2, VIEW.h / 2 + 80),
  enemies: [],
  bullets: [],
  enemyBullets: [],
  pickups: [],
  particles: [],
  floaters: [],
  banner: null, // { text, sub, color, t }
  deathCause: '',
  result: null,
  time: 0,
  pausedFrom: null,
  autopilot: params.get('demo') === '1',
  autoTimer: 0,
};

function startGame() {
  game.score = 0;
  game.lives = PLAYER.maxLives;
  game.wave = 0;
  game.combo = 1;
  game.comboTimer = 0;
  game.bestCombo = 1;
  game.kills = 0;
  game.overcharge = 0;
  game.shield = false;
  game.enemies = [];
  game.bullets = [];
  game.enemyBullets = [];
  game.pickups = [];
  game.particles = [];
  game.floaters = [];
  game.player.reset(VIEW.w / 2, VIEW.h / 2 + 80);
  game.screen = 'playing';
  sound.ensure();
  sound.startMusic();
  nextWave();
}

function nextWave() {
  game.wave += 1;
  game.hitThisWave = false;
  director.startWave(game.wave);
  game.banner = { text: `WAVE ${game.wave}`, sub: game.wave === 1 ? 'HOSTILES INBOUND' : '', color: '#7df9ff', t: 2.0 };
  sound.waveHorn();
}

function addScore(base, x, y) {
  const mult = game.combo * (game.overcharge > 0 ? SCORING.overchargeBonus : 1);
  const pts = base * mult;
  game.score += pts;
  game.floaters.push(new Floater(x, y, `+${pts}`, mult > 1 ? '#ffd166' : '#e8f6ff'));
}

function registerKill() {
  game.kills += 1;
  game.comboTimer = SCORING.comboWindow;
  if (game.combo < SCORING.comboMax) game.combo += 1;
  game.bestCombo = Math.max(game.bestCombo, game.combo);
}

function killEnemy(e, index, cause) {
  game.enemies.splice(index, 1);
  burst(game.particles, e.x, e.y, e.color, 16, 300);
  addScore(e.score, e.x, e.y);
  registerKill();
  sound.enemyDie();
  renderer.addShake(3);
  // Splitters burst into two drifters; mines detonate and hurt neighbours.
  if (e.kind === 'splitter') {
    for (const child of e.split()) game.enemies.push(child);
  }
  if (e.kind === 'mine') {
    burst(game.particles, e.x, e.y, '#ff2e88', 26, 380);
    renderer.addShake(7);
    for (let i = game.enemies.length - 1; i >= 0; i--) {
      const other = game.enemies[i];
      if (other === e) continue;
      if (dist2(other.x, other.y, e.x, e.y) < ENEMIES.mine.blastRadius ** 2) {
        killEnemy(other, i, 'mine');
      }
    }
  }
  // Kills sometimes drop a shard; overcharge and shield are rarer.
  const roll = Math.random();
  if (roll < 0.22) game.pickups.push(new Pickup('shard', e.x, e.y));
  else if (roll < 0.27) game.pickups.push(new Pickup('overcharge', e.x, e.y));
  else if (roll < 0.30) game.pickups.push(new Pickup('shield', e.x, e.y));
}

function hurtPlayer(cause) {
  const p = game.player;
  if (p.invuln > 0 || !p.alive) return;
  game.hitThisWave = true;
  game.combo = 1;
  game.comboTimer = 0;
  if (game.shield) {
    game.shield = false;
    p.invuln = 1.5;
    game.floaters.push(new Floater(p.x, p.y - 24, 'SHIELD DOWN', '#7dff9e'));
    burst(game.particles, p.x, p.y, '#7dff9e', 20, 300);
    sound.enemyDie();
    renderer.addShake(6);
    return;
  }
  game.lives -= 1;
  game.deathCause = cause;
  burst(game.particles, p.x, p.y, '#7df9ff', 34, 420);
  sound.playerDie();
  renderer.addShake(12);
  renderer.addFlash(0.6);
  if (game.lives <= 0) {
    p.alive = false;
    endGame();
  } else {
    p.reset(VIEW.w / 2, VIEW.h / 2 + 80);
    game.enemies.length = 0;
    game.bullets.length = 0;
    game.enemyBullets.length = 0;
  }
}

function endGame() {
  game.screen = 'gameover';
  game.result = {
    score: game.score,
    wave: game.wave,
    bestCombo: game.bestCombo,
    kills: game.kills,
    deathCause: game.deathCause,
    newBest: game.score > game.highScore && game.score > 0,
  };
  if (game.result.newBest) game.highScore = game.score;
  sound.stopMusic();
  sound.gameOver();
}

function firePlayerBullet() {
  const p = game.player;
  const a = p.angle;
  const bx = p.x + Math.cos(a) * 20;
  const by = p.y + Math.sin(a) * 20;
  game.bullets.push(new Bullet(bx, by, Math.cos(a) * PLAYER.bulletSpeed, Math.sin(a) * PLAYER.bulletSpeed, true));
  sound.shoot();
}

function fireEnemyBullet(e) {
  const p = game.player;
  const a = Math.atan2(p.y - e.y, p.x - e.x);
  game.enemyBullets.push(new Bullet(e.x, e.y, Math.cos(a) * 170, Math.sin(a) * 170, false));
}

function updatePlaying(dt) {
  const p = game.player;
  const dashed = p.update(dt, input);
  if (dashed) sound.dash();

  // Firing follows the mouse; holding Space fires toward the pointer too.
  if (input.firing() && p.canFire() && p.alive) {
    p.markFired();
    firePlayerBullet();
  }

  director.update(dt, game.enemies, p);

  // Enemies move, spinners shoot.
  for (const e of game.enemies) {
    if (e.update(dt, p, game.wave, game.time) && p.alive) fireEnemyBullet(e);
  }

  // Bullets fly.
  for (const b of game.bullets) b.update(dt);
  for (const b of game.enemyBullets) b.update(dt);
  game.bullets = game.bullets.filter((b) => !b.dead);
  game.enemyBullets = game.enemyBullets.filter((b) => !b.dead);

  // Player bolts vs enemies.
  for (const b of game.bullets) {
    if (b.dead) continue;
    for (let i = game.enemies.length - 1; i >= 0; i--) {
      const e = game.enemies[i];
      const rr = e.radius + b.radius;
      if (dist2(b.x, b.y, e.x, e.y) < rr * rr) {
        b.dead = true;
        e.hp -= 1;
        e.blink = 0.12;
        burst(game.particles, b.x, b.y, '#aefcff', 4, 140);
        if (e.hp <= 0) killEnemy(e, i, e.kind);
        break;
      }
    }
  }

  // Enemy bolts and bodies vs the player — each death names its cause.
  if (p.alive && p.invuln <= 0) {
    for (const b of game.enemyBullets) {
      const rr = p.radius + b.radius;
      if (dist2(b.x, b.y, p.x, p.y) < rr * rr) {
        b.dead = true;
        hurtPlayer('CUT DOWN BY A SPINNER BOLT');
        break;
      }
    }
    if (p.alive) {
      for (let i = game.enemies.length - 1; i >= 0; i--) {
        const e = game.enemies[i];
        const rr = p.radius + e.radius - 2;
        if (dist2(p.x, p.y, e.x, e.y) < rr * rr) {
          const names = {
            drifter: 'RAMMED BY A DRIFTER',
            spinner: 'CAUGHT BY A SPINNER',
            splitter: 'SHATTERED BY A SPLITTER',
            mine: 'DETONATED ON A VOID MINE',
            weaver: 'SLICED BY A WEAVER',
          };
          hurtPlayer(names[e.kind] || 'LOST IN THE DRIFT');
          break;
        }
      }
    }
  }

  // Pickups drift, expire, and pay out on touch.
  for (let i = game.pickups.length - 1; i >= 0; i--) {
    const pk = game.pickups[i];
    pk.update(dt);
    if (pk.life <= 0) { game.pickups.splice(i, 1); continue; }
    const rr = p.radius + pk.radius + 4;
    if (p.alive && dist2(p.x, p.y, pk.x, pk.y) < rr * rr) {
      game.pickups.splice(i, 1);
      if (pk.kind === 'shard') {
        addScore(SCORING.shardScore, pk.x, pk.y);
        registerKill();
        sound.pickup();
      } else if (pk.kind === 'overcharge') {
        game.overcharge = SCORING.overchargeSeconds;
        game.floaters.push(new Floater(pk.x, pk.y - 16, 'OVERCHARGE ×2!', '#ff9f1c'));
        sound.overcharge();
        // The dark answers in kind: two fresh drifters join the fight.
        for (let k = 0; k < 2; k++) {
          const pos = director.edgeSpawn(p);
          game.enemies.push(new Enemy('drifter', pos.x, pos.y, game.wave));
        }
      } else {
        game.shield = true;
        game.floaters.push(new Floater(pk.x, pk.y - 16, 'SHIELD UP', '#7dff9e'));
        sound.pickup();
      }
    }
  }

  // Combo decays; overcharge ticks down.
  if (game.comboTimer > 0) {
    game.comboTimer -= dt;
    if (game.comboTimer <= 0) game.combo = 1;
  }
  game.overcharge = Math.max(0, game.overcharge - dt);

  // Particles and floating text always age.
  for (const pt of game.particles) pt.update(dt);
  game.particles = game.particles.filter((pt) => pt.life > 0);
  for (const f of game.floaters) f.update(dt);
  game.floaters = game.floaters.filter((f) => f.life > 0);

  // Wave cleared: bonus for a clean wave, then the next one.
  if (director.done && game.enemies.length === 0 && p.alive) {
    if (!game.hitThisWave) {
      game.score += SCORING.flareBonus;
      game.floaters.push(new Floater(VIEW.w / 2, VIEW.h / 2 - 60, `FLAWLESS +${SCORING.flareBonus}`, '#7dff9e'));
    }
    sound.waveClear();
    game.screen = 'waveclear';
    game.banner = { text: `WAVE ${game.wave} CLEAR`, sub: `+${game.hitThisWave ? 0 : SCORING.flareBonus} FLAWLESS BONUS`, color: '#7dff9e', t: 1.8 };
  }
}

// ---- Autopilot: plays the game itself so screenshots show real action. ----
function autopilot(dt) {
  const p = game.player;
  if (!p.alive) return;
  game.autoTimer += dt;
  // Steer toward the nearest shard, else away from the nearest enemy.
  let tx = p.x, ty = p.y;
  let nearest = null, nd = Infinity;
  for (const e of game.enemies) {
    const d = dist2(p.x, p.y, e.x, e.y);
    if (d < nd) { nd = d; nearest = e; }
  }
  if (game.pickups.length > 0) {
    const pk = game.pickups[0];
    tx = pk.x; ty = pk.y;
  } else if (nearest && nd < 200 * 200) {
    // Flee: run from the threat, toward the centre if cornered.
    const dx = p.x - nearest.x, dy = p.y - nearest.y;
    const len = Math.hypot(dx, dy) || 1;
    tx = p.x + (dx / len) * 120;
    ty = p.y + (dy / len) * 120;
  } else if (nearest) {
    tx = nearest.x; ty = nearest.y;
  }
  const dx = tx - p.x, dy = ty - p.y;
  const len = Math.hypot(dx, dy) || 1;
  input.keys = new Set();
  if (dx > 12) input.keys.add('d');
  if (dx < -12) input.keys.add('a');
  if (dy > 12) input.keys.add('s');
  if (dy < -12) input.keys.add('w');
  // Aim at the nearest enemy and fire.
  if (nearest) {
    input.mouseX = nearest.x;
    input.mouseY = nearest.y;
  } else {
    input.mouseX = p.x;
    input.mouseY = p.y - 100;
  }
  input.mouseDown = true;
  // Dash away when something gets too close.
  if (nearest && nd < 70 * 70 && p.dashCooldown <= 0) input.keys.add('shift');
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.time += dt;
  renderer.drawBackground(dt, game.time);

  // Global keys.
  if (input.consume('m')) sound.toggleMute();
  if (input.consume('enter') || input.consume(' ')) {
    sound.ensure();
    if (game.screen === 'title' || game.screen === 'gameover') startGame();
  }
  if (input.consume('r') && game.screen === 'gameover') startGame();
  if (input.consume('p') && (game.screen === 'playing' || game.screen === 'paused')) {
    if (game.screen === 'playing') { game.pausedFrom = 'playing'; game.screen = 'paused'; }
    else game.screen = game.pausedFrom || 'playing';
  }
  if (input.consume('escape') && game.screen === 'paused') game.screen = 'playing';

  if (game.screen === 'title') {
    input.mouseDown = false;
    renderer.drawTitle(game.highScore, game.time);
  } else if (game.screen === 'playing') {
    if (game.autopilot) autopilot(dt);
    updatePlaying(dt);
    renderer.beginFrame(dt);
    renderer.drawTrail(game.player);
    if (game.player.alive) {
      const blink = game.player.invuln > 0 && Math.floor(game.time * 12) % 2 === 0;
      renderer.drawShip(game.player.x, game.player.y, game.player.angle, '#7df9ff', 1.15, blink ? 0.35 : 1, game.player.isDashing());
    }
    for (const e of game.enemies) renderer.drawEnemy(e, game.time);
    renderer.drawBullets(game.bullets);
    renderer.drawBullets(game.enemyBullets);
    renderer.drawPickups(game.pickups, game.time);
    renderer.drawParticles(game.particles);
    renderer.drawFloaters(game.floaters);
    renderer.endFrame();
    renderer.drawHud({
      score: game.score,
      wave: game.wave,
      lives: game.lives,
      enemiesLeft: game.enemies.length + director.queue.length,
      combo: game.combo,
      comboTimer: game.comboTimer,
      dashCooldown: game.player.dashCooldown,
      overcharge: game.overcharge,
      shield: game.shield,
    });
    if (game.banner) {
      game.banner.t -= dt;
      renderer.drawBanner(game.banner.text, game.banner.sub, game.banner.color);
      if (game.banner.t <= 0) game.banner = null;
    }
  } else if (game.screen === 'waveclear') {
    if (game.banner) {
      game.banner.t -= dt;
      renderer.drawBanner(game.banner.text, game.banner.sub, game.banner.color);
      if (game.banner.t <= 0) { game.banner = null; nextWave(); game.screen = 'playing'; }
    }
  } else if (game.screen === 'gameover') {
    renderer.drawGameOver(game.result, game.time);
  } else if (game.screen === 'paused') {
    renderer.drawPaused();
  }

  input.clearPressed();
  requestAnimationFrame(frame);
}

// Debug handle for the screenshot harness: state reads, and the only
// scripted moves are starting the game and forcing the end screen.
window.__arcade = {
  get screen() { return game.screen; },
  get score() { return game.score; },
  get wave() { return game.wave; },
  get lives() { return game.lives; },
  get combo() { return game.combo; },
  get enemies() { return game.enemies.length; },
  get result() { return game.result; },
  start: () => startGame(),
  forceGameOver: (cause) => {
    if (game.screen !== 'playing') return;
    game.deathCause = cause || 'RAMMED BY A DRIFTER';
    game.lives = 0;
    game.player.alive = false;
    endGame();
  },
  // Drops a drifter on the player so the real collision path can be tested.
  spawnEnemyAtPlayer: () => {
    if (game.screen !== 'playing') return;
    game.player.invuln = 0;
    game.shield = false; // a shield would absorb the hit — test the life loss
    game.enemies.push(new Enemy('drifter', game.player.x, game.player.y, game.wave));
  },
};

requestAnimationFrame(frame);
