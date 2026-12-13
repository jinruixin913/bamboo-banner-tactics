# bamboo-banner-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jinruixin913/bamboo-banner-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/jinruixin913/bamboo-banner-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Bamboo Banner — The Little Black Cat Tactics.** A complete, original
turn-based tactics game in plain static files: Hei the little black cat with
the red collar bell leads three friends — a bamboo archer, a shieldbearer and
a lantern adept — through three chapters of bamboo groves, river fords and
lantern shrines to win back the village bell from the Tiger Warlord. Built
for the [make.fun "Make the best turn-based tactics game" bounty](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600).
Open `game/index.html` in a desktop browser and it plays fully offline — no
network, no external fonts, images, audio or libraries. Every animal is drawn
on Canvas and every sound is synthesised with WebAudio.

## How to play

- **Move:** click a cat — blue tiles are its move range (bamboo and hills cost
  2, rivers block, bridges cross). The dotted line previews the path; red
  corner marks show foes it can strike after moving. Undo is free until it acts.
- **Fight:** hover a foe for the forecast — damage, hit %, crit % and the
  counterattack you would eat. **Flank** a foe (an ally directly behind it)
  for +2 damage and +15 hit. Misses tell you why: bamboo cover, or a slip aside.
- **Terrain matters:** bamboo groves give +2 DEF and +15 avoid, stone hills
  +1 ATK and +10 hit, flower fields +10 avoid, and lantern shrines heal 5 HP
  at your turn start.
- **Skills that combine:** Bell Chime stuns, Arrow Rain splashes a plus,
  Banner Guard shields neighbours, Kindle Mend heals 12 — each on a cooldown,
  so set the flank up first, then ring the bell.
- **Danger zone (D)** paints every tile the enemy can strike next turn.
  The turn-order strip up top shows who is still to act.
- **Campaign:** three chapters (rout the ford, hold the shrine against
  reinforcements, defeat the boss), a choice of boons between chapters —
  sharpened claws, river boots, lucky bells… — and stars for speed and for
  keeping every cat standing.
- **Keys:** WASD/arrows + Enter, Tab cycles cats, 1/2/3 attack/skill/wait,
  E end turn, D danger, H help, M mute, R restart.

## The enemy

Crow rogues dart in for crits, fox archers keep their distance, boar brutes
soak hits on the bridge, snake hexers snipe from the reeds, and the wolf
captain and tiger warlord hunt your weakest cat. Their AI picks the tile and
target with the best expected damage — cover, counters and kills all counted.

## Tech

- `game/index.html` + ES modules in `game/src/`, one job each: `config.js`
  (terrain, classes, chapters, boons), `world.js` (the rules: movement,
  forecasts, flanking, skills, enemy AI), `render.js` (all canvas art and
  HUD), `audio.js` (synthesised plucks and effects), `shots.js`
  (deterministic screenshot scenes), `main.js` (input, animation, turn loop).
  Zero dependencies, zero network.
- `main.ts` (Node 22) hands the entry in: copies `game/` and `screenshots/`
  to `/output` and writes `dossier.json` via the kit's
  `vendor/makefun-game.ts`.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 — or just open game/index.html in Chrome
```

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
