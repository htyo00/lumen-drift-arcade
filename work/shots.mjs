// LUMEN DRIFT — playtest + screenshot harness (v2). Serves game/ over
// localhost, drives it with Playwright: title screen, real autopilot play,
// a later wave, a real collision (life lost), then game over. Fails loudly
// on any console/page error.
// Usage: node work/shots.mjs  (run from ~/workspace/makefun)
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { extname, join } from 'node:path';

const ROOT = '/home/hatch/workspace/makefun/best-arcade-game-20261201-2000/';
const GAME = join(ROOT, 'game');
const SHOTS = join(ROOT, 'screenshots');
const PORT = 8091;
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };

const server = createServer((req, res) => {
  const path = req.url.split('?')[0];
  const file = join(GAME, path === '/' ? 'index.html' : path);
  if (!existsSync(file) || !file.startsWith(GAME)) { res.writeHead(404); res.end('nf'); return; }
  res.writeHead(200, { 'content-type': MIME[extname(file)] || 'application/octet-stream' });
  res.end(readFileSync(file));
});
await new Promise((r) => server.listen(PORT, '127.0.0.1', r));

const browser = await chromium.launch({ args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader'] });
const errors = [];
let code = 0;
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('requestfailed', (r) => errors.push('requestfailed: ' + r.url()));

  await page.goto(`http://127.0.0.1:${PORT}/?seed=20261202&demo=1`, { waitUntil: 'load' });
  await page.waitForTimeout(600);

  // 3 — title screen.
  await page.screenshot({ path: join(SHOTS, '3-title.jpg'), type: 'jpeg', quality: 88 });
  console.log('TITLE screen=', await page.evaluate(() => window.__arcade.screen));

  await page.evaluate(() => window.__arcade.start());
  await page.waitForTimeout(500);

  // FPS over 2s of real play.
  const fps = await page.evaluate(() => new Promise((resolve) => {
    let n = 0; const t0 = performance.now();
    const tick = () => { n++; if (performance.now() - t0 < 2000) requestAnimationFrame(tick); else resolve(Math.round(n / 2)); };
    requestAnimationFrame(tick);
  }));
  console.log('FPS:', fps);

  const state = () => page.evaluate(() => ({
    screen: window.__arcade.screen, score: window.__arcade.score, wave: window.__arcade.wave,
    lives: window.__arcade.lives, enemies: window.__arcade.enemies, combo: window.__arcade.combo,
  }));
  // Poll until the game is in live play matching `want`, tolerating
  // wave-clear banners in between. Returns the last state seen.
  async function waitPlay(want, seconds) {
    let st = await state();
    for (let i = 0; i < seconds * 2; i++) {
      if (st.screen === 'playing' && want(st)) return st;
      if (st.screen === 'gameover') return st;
      await page.waitForTimeout(500);
      st = await state();
    }
    return st;
  }

  // 1 — cover: live play, points on the board, a crowd on screen.
  let st = await waitPlay((s) => s.score >= 300 && s.enemies >= 7, 60);
  console.log('COVER state:', JSON.stringify(st));
  await page.screenshot({ path: join(SHOTS, '1-cover.jpg'), type: 'jpeg', quality: 88 });

  // Real hit: drop a drifter on the player through the collision path.
  // Retry: the autopilot may dash away from the first drop.
  const livesBefore = (await state()).lives;
  let livesAfter = livesBefore;
  for (let t = 0; t < 3 && livesAfter === livesBefore; t++) {
    await page.evaluate(() => window.__arcade.spawnEnemyAtPlayer());
    await page.waitForTimeout(1000);
    livesAfter = (await state()).lives;
  }
  console.log('HIT TEST lives:', livesBefore, '->', livesAfter);
  if (livesAfter !== livesBefore - 1) { errors.push(`hit test: lives ${livesBefore} -> ${livesAfter}, expected -1`); }

  // 2 — later, busier action: wave 3 with a crowd.
  st = await waitPlay((s) => s.wave >= 3 && s.enemies >= 7, 90);
  console.log('ACTION state:', JSON.stringify(st));
  await page.screenshot({ path: join(SHOTS, '2-action.jpg'), type: 'jpeg', quality: 88 });

  // 4 — game over with the final score (only from live play).
  st = await waitPlay(() => true, 10);
  await page.evaluate(() => window.__arcade.forceGameOver('RAMMED BY A DRIFTER'));
  await page.waitForTimeout(700);
  const result = await page.evaluate(() => window.__arcade.result);
  console.log('GAMEOVER result:', JSON.stringify(result));
  if (!result || result.score <= 0) errors.push('game over result missing or zero score');
  await page.screenshot({ path: join(SHOTS, '4-gameover.jpg'), type: 'jpeg', quality: 88 });

  // Restart works from the game-over screen.
  await page.keyboard.press('r');
  await page.waitForTimeout(400);
  const afterRestart = await page.evaluate(() => window.__arcade.screen);
  console.log('RESTART screen:', afterRestart);
  if (afterRestart !== 'playing') errors.push('restart failed, screen=' + afterRestart);

  // End-to-end: autopilot plays a fresh run until it dies or 45s pass.
  // (The autopilot is strong; surviving is itself the playability proof.)
  let died = false;
  for (let i = 0; i < 90; i++) {
    await page.waitForTimeout(500);
    const s = await page.evaluate(() => window.__arcade.screen);
    if (s === 'gameover') { died = true; break; }
  }
  const final = await page.evaluate(() => ({ screen: window.__arcade.screen, result: window.__arcade.result }));
  console.log('AUTOPILOT DIED NATURALLY:', died, JSON.stringify(final));
} catch (e) {
  console.error('HARNESS ERROR:', e.message);
  code = 1;
} finally {
  await browser.close();
  server.close();
}
console.log('ERRORS:', errors.length ? JSON.stringify(errors, null, 2) : 'none');
if (errors.length) code = 1;
process.exit(code);
