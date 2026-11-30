# Ember Watch — survival game entry

A single-file HTML5 survival game for the make.fun bounty **Make the best survival game**.
Night blizzard, a campfire that must be kept alive, wolves that come in waves.

[![bounty](https://img.shields.io/badge/bounty-best--survival--game--20261130--2200-2ea043)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![rank](https://img.shields.io/badge/rank-dev%20board-1f6feb)](https://make.fun/bounty/best-survival-game-20261130-2200)
[![reward](https://img.shields.io/badge/reward-%24100%20pot-d29922)](https://make.fun/bounty/best-survival-game-20261130-2200)

## What it is

- `game/index.html` — the whole game: inline CSS and JS, no external assets, no network request.
- Internal canvas 320×180, scaled with `image-rendering: pixelated`.
- Seeded PRNG (`mulberry32`) and a fixed 1/60 timestep, so the same input replays identically.
- `?shot=start|play|end` renders a deterministic frame for the screenshots; `window.__game` exposes
  `score`, `over`, `frame`, `step`, `reset` and `snapshot()` for automated checks.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to the output directory and writes
  `dossier.json` with the vendored make.fun library.

## Play

Open `game/index.html` in a browser, or run `node serve.ts` and visit http://localhost:8080.

Move with arrow keys / WASD, add wood to the fire with space, restart with R. Touch works on phones.

## Build the entry

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see `LICENSE`.
