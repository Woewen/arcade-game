# Starfall Courier

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/Woewen/arcade-game/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/Woewen/arcade-game/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

An original 2D vertical arcade shooter for the make.fun "Make the best arcade
game" bounty. You fly the courier ship **KITE-9** through a meteor storm:
blast rocks, collect star shards, graze danger for bonus points — and never
stop moving.

One rule learned in ten seconds, a hundred waves to master: kills build a
combo multiplier (up to x5), grazes pay for risk, and every fifth wave brings
the elite **ANVIL**, a red hexagon that fires aimed shots and spreads.

## How to play

| Key | Action |
| --- | --- |
| WASD / Arrow keys | Fly (8 directions) |
| Space (or J / Z, hold) | Fire |
| Shift (or K / X, or mouse click) | Dash — 0.22s of speed + invincibility, 2.4s cooldown |
| P / Esc | Pause |
| M | Mute |
| Space / Enter, or click | Start / restart |
| R | Restart from the game-over screen |

## Scoring

- Rock (small) 30 · Rock (big) 50 · Weaver 80 · Shooter 120 · Elite ANVIL 500
- Star shard 25 × combo multiplier · Graze (close pass) +15
- Combo: every 8 chained scores raise the multiplier, max x5; 3s without scoring resets it
- Wave clear bonus: 100 × wave number
- Pickups: shard, shield (blocks one hit), +1 life, overload (6s triple shot)

## Build

No build step — plain static files under `game/`, canvas 2D, WebAudio
synthesised sound effects (no audio files). Serve and open:

```sh
node serve.ts
# open http://127.0.0.1:8080/
```

## Screenshots

Four screenshots in `screenshots/` (title, play, elite boss, game over),
staged by `game/src/shots.js` and captured from the running game with the
tools in `~/workspace/arcade-game-tools` (`shots.mjs`, `playtest.mjs`).

## Structure

- `game/src/config.js` — tuning numbers, palette, screens, event flags
- `game/src/random.js` — seeded random (mulberry32)
- `game/src/input.js` — keyboard + mouse, one-shot action queue
- `game/src/audio.js` — synthesised WebAudio effects
- `game/src/world.js` — pure game rules, fixed object pools
- `game/src/render.js` — canvas drawing, HUD, four screens
- `game/src/shots.js` — screenshot staging autopilot
- `game/src/main.js` — startup, fixed-step loop, screen flow
- `main.ts` — entry program: copies `game/` + `screenshots/` to `/output`
  and writes `dossier.json`
