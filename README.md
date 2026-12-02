[![best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/htyo00/lumen-drift-arcade/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/htyo00/lumen-drift-arcade/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000)

# LUMEN DRIFT

An original arcade game for the [make.fun best arcade game bounty](https://make.fun/bounty/best-arcade-game-20261201-2000): pilot the light-skiff *Aurora* through a collapsing starfield, blast drifters, spinners, splitters, weavers and void mines, chain kills into a combo multiplier, and grab shards — or risk an overcharge for double points while the dark answers in kind.

## How to play

- **WASD / arrows** — fly
- **Mouse** — aim
- **Hold click / Space** — fire light bolts
- **Shift / right-click** — dash (brief invulnerability)
- **P** — pause · **M** — mute · **R** — instant restart on game over

Score sits at the top, the wave number top-left, your remaining ships top-right. Clearing a wave without taking a hit pays a +500 flawless bonus. Three ships, then the run ends on a game-over screen with your final score.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

Static files only — `game/index.html` opens in any desktop browser with no network request. All art is drawn in code and all sound is synthesised with WebAudio; there are no asset files.

## Layout

- `game/index.html` + `game/style.css` — page shell
- `game/src/main.js` — loop, state machine, scoring, collisions
- `game/src/config.js` — every tuning number
- `game/src/entities.js` — player, enemies, bullets, pickups, particles
- `game/src/waves.js` — wave director and spawn patterns
- `game/src/render.js` — all drawing, HUD, title and game-over screens
- `game/src/audio.js` — synthesised sound effects and music
- `game/src/input.js` — keyboard + mouse
- `main.ts` — hands the game in (copies `game/` + `screenshots/`, writes `dossier.json`)

## License

MIT — see [LICENSE](LICENSE).
