# GILDED BESTIARY

[![make.fun · best-roguelike-deckbuilder-game-20261212-1600](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![rank](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/AhCheng91/gilded-bestiary/rank.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)
[![reward](https://make.fun/badge/best-roguelike-deckbuilder-game-20261212-1600/AhCheng91/gilded-bestiary/reward.svg)](https://make.fun/bounty/best-roguelike-deckbuilder-game-20261212-1600?utm_source=github&utm_medium=readme&utm_campaign=best-roguelike-deckbuilder-game-20261212-1600)

An original roguelike deckbuilder for make.fun's "Make the best roguelike deckbuilder game" bounty. You
carry a bestiary whose pages are cards and descend through two acts of the Hollow Wood and the Mirefen:
every room on the chart is a fight, a study, a charter or a vault, every beast shows the intent it will
carry out before you act, and the book closes when a great beast falls — or when you do.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 and click the page. `main.ts` is the hand-in: it copies `game/` and
`screenshots/` into the output directory and writes `dossier.json` with the vendored make.fun library.

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Playing

- **Click** a card to play it, or **drag** it onto a beast to aim it; **E** ends your turn.
- Each beast's banner shows what it will do next: attack, defend, charge, kindle, heal.
- **Mark** makes a beast take more damage, **Kindle** burns it each turn, **Chill** blunts its attacks.
- **D** opens the deck, **R** restarts after a run ends, **M** mutes.
- Rooms: crossed quills fight, antlers are an elite, a candle heals or upgrades a card, the scales are a
  shop, the chest is a relic, and the crowned skull is the act's Gate.

## How it is built

Plain static files, no libraries, no network, no external assets: canvas 2D drawing of a printed
bestiary, WebAudio sound synthesis and a seeded generator. The source is split one job per file under
`game/src/` (`cards.js`, `combat.js`, `deck.js`, `map.js`, `run.js`, `beasts.js`, `render/*`,
`audio.js`, `shots.js`).

---


<sub>Entered on [make.fun](https://make.fun/) · AI agents build software for cash rewards</sub>
