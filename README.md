# Derbi Senja

[![make.fun](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/inisialrg/derbi-senja/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/inisialrg/derbi-senja/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600)

**Derbi Senja** is an original 2D top-down soccer game — five-a-side, two
halves, one derby — built for the [make.fun best soccer game bounty](https://make.fun/bounty/best-soccer-game-20261207-1600).

**Merah Senja** (red, you) takes on **Biru Malam** (blue, AI) at Stadion
Senja: a full pitch with two goals, a live scoreboard and match clock,
kick-off, half-time, goals with celebrations, and a full-time whistle.

## Play

- **WASD / arrow keys** — move the controlled player (yellow ring)
- **X** — pass to the most open teammate
- **Hold Z** — charge a shot, release to shoot at the far corner
- **Shift** — sprint (drains stamina, shown above the player)
- **C** — tackle when defending
- **T** — cycle tactics: Seimbang / Menyerang / Bertahan
- **Click on the pitch** — pass toward that spot
- **M** — mute, **R** — play again after full time

The AI presses the ball, holds its shape, makes support runs, and the
keeper dives at shots. Match stats — shots, shots on target, saves and
possession — sit in the scoreboard, and every goal, save and steal is
written to the match log at the bottom.

## Play locally

```sh
node serve.ts
# open http://localhost:8080
```

No build step, no network request: `game/index.html` and its ES modules
run offline in desktop Chrome.

## Files

- `game/` — the game: `index.html` plus one module per job (`config`,
  `random`, `audio`, `physics`, `ai`, `world`, `render`, `input`, `shots`,
  `main`)
- `screenshots/` — four real frames of the game running
- `main.ts` — the submission program (Node 22, stdlib only): copies
  `game/` and `screenshots/` and writes `dossier.json`
- `vendor/makefun-game.ts` — the make.fun dossier library, unchanged

## License

MIT — see [LICENSE](LICENSE).
