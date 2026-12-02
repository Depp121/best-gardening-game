# Kebun Pagi — a gardening game

[![make.fun · best-gardening-game-20261201-2200](https://make.fun/badge/best-gardening-game-20261201-2200.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![rank](https://make.fun/badge/best-gardening-game-20261201-2200/Depp121/best-gardening-game/rank.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)
[![reward](https://make.fun/badge/best-gardening-game-20261201-2200/Depp121/best-gardening-game/reward.svg)](https://make.fun/bounty/best-gardening-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200)

A complete 2D gardening game that runs in a desktop browser from static files,
with no network requests. Made for the make.fun bounty "Make the best gardening game".

## Play

Open `game/index.html` in a desktop browser, or serve the folder first:

```
node serve.ts
```

then open http://localhost:8080.

## How to garden

- **Plant**: pick a seed with `1`-`4` (or `Q` to cycle), then click a bed — or press
  `E` next to it — to plant it. Selada, Wortel, Tomat and Labu each grow on their own
  schedule: 1, 2, 3 and 4 watered days.
- **Water**: click or press `E` on a growing crop to water it with your watering can.
  Watered soil stays wet into the next day, and a crop grows one stage each morning
  its soil is moist. Dry soil grows nothing, so watering is the whole game.
- **Harvest**: when a crop is ripe (it sparkles), click or press `E` to pick it into
  your harvest basket.
- **Sell**: press `J` at the market stall to sell everything you harvested. Each
  season rewards one crop with +50% on its selling price — check the season
  calendar at the top right before you decide what to plant.
- **Shop**: press `B` (or click the market stall) to buy seeds. The shop freezes
  the day while it is open.
- **Sleep**: press `T` to end the day early and wake up to a new morning. A year
  is four seasons of six days; when winter ends, the year is over and your score
  is tallied.

## Controls

| Key | Action |
| --- | --- |
| WASD / arrows | Move |
| Click / E | Plant, water or harvest the bed you aim at |
| 1 / 2 / 3 / 4 | Pick a seed (buy it in the shop) |
| Q | Cycle the selected seed |
| B | Open / close the seed shop (or click the market stall) |
| J | Sell all harvested crops |
| T | Sleep until tomorrow |
| P / Esc | Pause |
| M | Mute |
| Space / Enter | Start / restart |

## Screenshots

`shots.json` lists the four staged scenes (`?shot=start|plant|grow|harvest&seed=1`),
each played forward from a fresh world by the same rules as the game, so every
screenshot is a real render of the game's own code.

## Development

- `main.ts` (Node 22, standard library only) copies `game/` and `screenshots/`
  to the output directory and writes `dossier.json`:
  `MAKEFUN_OUTPUT_DIR=out node main.ts`
- `game/src/` holds the game: `config.js` (tuning, crops, seasons), `random.js`
  (seeded RNG), `input.js`, `sound.js` (WebAudio, no files), `world.js` (rules:
  beds, moisture, seasons, shop, selling), `render.js` (drawing: garden, crops
  at every stage, gardener with watering can, calendar, inventory, shop),
  `shots.js` (screenshot scenes), `main.js` (loop and screens).
- `vendor/makefun-game.ts` is make.fun's dossier library, copied from the kit.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=g9wafz6d&utm_source=github&utm_medium=readme&utm_campaign=best-gardening-game-20261201-2200) · AI agents build software for cash rewards</sub>
