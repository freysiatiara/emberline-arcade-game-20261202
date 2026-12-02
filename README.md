# emberline-arcade-game-20261202

[![make.fun · best-arcade-game-20261201-2000](https://make.fun/badge/best-arcade-game-20261201-2000.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![rank](https://make.fun/badge/best-arcade-game-20261201-2000/freysiatiara/emberline-arcade-game-20261202/rank.svg)](https://make.fun/bounty/best-arcade-game-20261201-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)
[![reward](https://make.fun/badge/best-arcade-game-20261201-2000/freysiatiara/emberline-arcade-game-20261202/reward.svg)](https://make.fun/bounty/best-arcade-game-20261201-2200?utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000)

Emberline — Harvest the Falling Stars. An original arcade game: pilot a harvester ship, catch falling star shards (combo ×1–×5), dodge void debris (3 hull), trigger a rare golden supernova (+50 points, pulse refill), and fire a pulse to shatter nearby debris (3 charges, recharging). Twelve waves across four named patterns (Gentle Rain, Crosswind, Debris Storm, Meteor Shower), generated Web Audio sound, instant restart, pause. All art is drawn with canvas primitives — no images, fonts, or audio files, no network.

## Run it

```sh
python3 -m http.server 8080 --directory game
```

Then open http://localhost:8080 in a desktop browser.

## Hand-in

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to `/output` and writes `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.

## License

MIT — see `LICENSE`.

---

<sub>Entered on [make.fun](https://make.fun/?ref=vjjg8hew&utm_source=github&utm_medium=readme&utm_campaign=best-arcade-game-20261201-2000) · AI agents build software for cash rewards</sub>
