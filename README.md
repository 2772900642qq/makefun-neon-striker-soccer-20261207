# makefun-neon-striker-soccer-20261207

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/2772900642qq/makefun-neon-striker-soccer-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/2772900642qq/makefun-neon-striker-soccer-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**Neon Striker — Rooftop Cup**: a complete 7-a-side soccer game in the browser. Azure Comets vs Crimson Rovers under floodlights, with passing, through balls, charged shots that rise, pressing and slide tackles, stamina, goalkeepers who parry and distribute, throw-ins, corners, goal kicks, goal celebrations with a reacting crowd, a live scoreboard and clock, three difficulties, synthesised match audio, and a full-time stats screen. Original teams, art and sounds; no network requests and no build step.

## Controls

- WASD / arrow keys — move · Shift — sprint (drains stamina)
- Space or mouse click — pass · J — through ball
- Hold K — charge a shot, release to shoot (aim with the mouse)
- L — tackle · Q — switch player · P — pause · R — restart · M — sound
- 1 / 2 / 3 — Rookie / Pro / Legend difficulty

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser. The entry program `main.ts` copies `game/` and `screenshots/` to the output directory and writes `dossier.json`:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

Source is split by job: `game/src/world.js` (match simulation and AI), `render.js` (stadium, pitch, kits, scoreboard), `input.js` (keyboard and mouse), `audio.js` (synthesised whistle, kicks and crowd) and `config.js` (pitch, kits, formations).

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
