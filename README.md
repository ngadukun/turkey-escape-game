# turkey-escape-game

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/ngadukun/turkey-escape-game/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/ngadukun/turkey-escape-game/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

Giblet's Great Escape — a turkey escape game: outrun Farmer Bram, dodge fences, pumpkins, carving knives and a firing oven, grab corn, hide in hay bales, and reach the forest gate at 1400 m before Thanksgiving dinner catches you.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. No build step, no network requests — the game is plain static files under `game/`.

## How to play

- **SPACE / W / ↑** — jump over fences, pumpkins and knives
- **↓ / S** — duck, and hide inside hay bales to lose the farmer
- **← → / A D** — nudge forwards or back (clicking also jumps)
- **P** — pause, **M** — mute

Farmer Bram chases from behind and closes in whenever you stumble — the red meter at the top shows how close he is. Grab corn for points; golden corn gives a sprint burst that puts distance between you and him. Three lives: a hazard hit costs one and lets him surge forward. Reach the forest gate at 1400 m to escape; get caught and it's Thanksgiving dinner.

The run crosses four stages — the Farmyard, the Barnyard, the Kitchen (mind the oven's flame jets!) and the Forest Gate — and gets faster and busier the further you get.

## What is inside

- `game/index.html` — the page, a single canvas
- `game/src/main.js` — game loop, state machine, input, collisions, scoring
- `game/src/world.js` — stages, scrolling farm, hazards, corn, hay bales
- `game/src/turkey.js` — Giblet: physics and the all-code turkey drawing
- `game/src/farmer.js` — Farmer Bram: the chase AI and his drawing
- `game/src/render.js` — HUD, title screen, pause and end screens
- `game/src/audio.js` — WebAudio sounds (gobbles, flaps, jingles — no audio files)
- `game/src/particles.js` — feathers, dust, sparkles, embers
- `game/src/shots.js` — deterministic staged scenes for the screenshots
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — real renders of this game's own code in a browser

All art is drawn in code on a canvas and all sounds are synthesized with WebAudio — there are no image or audio files, and the game makes zero network requests.

---

<sub>Entered on [make.fun](https://make.fun/?ref=76a09jb0&utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01) · AI agents build software for cash rewards</sub>
