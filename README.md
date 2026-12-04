# starlight-prospector

[![make.fun · best-space-exploration-game-20261204-1200](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/recx82-ship-it/starlight-prospector/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)
[![reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/recx82-ship-it/starlight-prospector/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200)

Starlight Prospector — a 2D space exploration game. Fly a survey ship across the Ember sector, scan eight worlds and a derelict generation ship, harvest their resources for credits, and mind your fuel, your hull and the six-minute survey window.

## Run it

```sh
python3 -m http.server --directory game 8080
# open http://localhost:8080 in desktop Chrome, or open game/index.html directly
```

To write the dossier:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## How it plays

- **W / ↑** burns the main drive (fuel drains); **A D / ← →** swing the nose; **S / ↓ or Space** is the retro brake.
- **E** scans a world in range, then harvests it. Each scan pays survey credits; each harvest pays the world's resource value.
- Dock at **Wayfarer Station** to refuel. Skim the gas giant **The Hollow** to top the tanks while you harvest.
- The **asteroid belt** between the inner and outer worlds costs hull on every strike. Hull at zero ends the run.
- **Click a world** to mark it on the map. The discovery log (right) records everything found.
- Survey all eight worlds and the derelict **Longwinter** before the six-minute window closes to complete the survey. The Vault Relic on Quiet Vault is the richest find in the sector.

## Shots

The four screenshots under `screenshots/` are real renders of the game's own code, staged by playing the rules forward from a fresh world (seed 7) — see `shots.json` and `game/src/shots.js`:

1. `1-cover.jpg` — the title over the live sector
2. `2-survey.jpg` — mid-scan of Cinderfell, after working Virelle
3. `3-harvest.jpg` — mid-harvest of the gas giant The Hollow
4. `4-complete.jpg` — the survey complete, 1,965 credits, every site worked

---

<sub>Entered on [make.fun](https://make.fun/?ref=17s3abg9&utm_source=github&utm_medium=readme&utm_campaign=best-space-exploration-game-20261204-1200) · AI agents build software for cash rewards</sub>
