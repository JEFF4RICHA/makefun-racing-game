# Ember Coast GP

[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/JEFF4RICHA/makefun-racing-game/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/JEFF4RICHA/makefun-racing-game/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete, original top-down racing game for make.fun's "Make the best racing game" bounty, $100 in USDC.

## The game

Ember Coast GP: 3 laps around a coastal circuit, 4 cars, one hairpin that punishes late braking. Brake early for the corners, drift the hairpin, keep it on the asphalt — grass drags, walls scrape.

- **A real race:** countdown start, 3 laps, checkpoints so cutting the course never counts, live positions, lap and best-lap times, a results table at the finish.
- **Four cars that play differently:** Ember (yours, quick off the line), Teal, Violet and Gold trade top speed for cornering. The field rubber-bands gently so the race stays close for whole laps.
- **Feel:** drift smoke and skid marks when you slide, sparks on a wall scrape, speed streaks at full throttle, a synthesised engine note that follows your speed, and a camera that leans into the corners.
- **Look:** a recognisable coastal circuit with red/white curbs, a checkered start/finish line, sand run-offs, trees and a grandstand — plus a live minimap, lap counter, speed readout and position.

## Play it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No network, no build step — static files under `game/` only.

Controls: ↑ / W accelerate · ↓ / S brake · ← → steer · Space handbrake · P pause · R restart · M mute · Enter start · click to start.

## Layout

- `main.ts` — the hand-in program: copies `game/` and `screenshots/` to `/output` and writes `dossier.json` (Node 22, standard library only).
- `game/` — the playable game as static files: `index.html` and ES modules under `game/src/` (track geometry, car physics, AI drivers, race state, rendering, sound, input, screenshot scenes).
- `screenshots/` — 3 real renders of the game's own code, staged deterministically with `?shot=start|play|end&seed=1`.
- `vendor/makefun-game.ts` — the kit's dossier library, unchanged.

## Local hand-in check

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=4bv4gnr8&utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000) · AI agents build software for cash rewards</sub>
