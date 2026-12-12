# 🏮 Lantern Maze

[![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/cassim1030/maze-lantern/rank.svg)](https://make.fun/c/best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/cassim1030/maze-lantern/reward.svg)](https://make.fun/c/best-maze-game-20261212-1200)

A lantern-night maze game for the make.fun **best maze game** bounty. Collect
every ⭐ lantern star to unlock the glowing EXIT gate, dodge the 👻 night
spirits that patrol the hedges, and escape before par time — while your map
fills in gold as you explore.

![Lantern Maze gameplay](screenshots/1-cover.jpg)

## How to play

- **Move:** arrow keys / WASD, swipe, or click any corridor and the keeper walks the maze route there.
- **Goal:** light all lantern stars (they hide in far dead ends, so the route bends), then run for the green EXIT gate.
- **Danger:** night spirits patrol and drift toward you when close; a touch costs a heart (3 hearts).
- **Run:** every run is timed against par and step-counted; finish fast with hearts intact for a 3-star rating and a higher score.
- **Tools:** 💡 HINT draws a dotted path (+5s), pause, sound toggle, 🎲 new maze.
- **Levels:** procedurally generated mazes grow each level — more stars, more and faster spirits, more loops.

## Run it

Static files, no build step, no network requests, no external assets
(all art is canvas, all sound is synthesised WebAudio):

```sh
node serve.ts        # then open the local address it prints
```

Hand-in (copies `game/` + `screenshots/` and writes `dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Structure

- `game/src/maze.js` — seeded procedural generation (backtracker + braiding), BFS pathfinding, star/spirit placement (pure logic)
- `game/src/render.js` — canvas rendering: hedge maze, fog, filling minimap, HUD, overlays
- `game/src/main.js` — game state and flow (title → play → win/lose → next level)
- `game/src/input.js` — keyboard / mouse / touch
- `game/src/audio.js` — synthesised WebAudio sound effects
- `game/src/config.js` — layout, colours, level curve, scoring

Original game, art, names and sounds. MIT licensed (see `LICENSE`).
