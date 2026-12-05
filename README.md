# WORDSPAN — every word is a plank

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/fouroneadoa/wordspan-01/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/fouroneadoa/wordspan-01/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A small, complete, original word game that runs in desktop Chrome from
this repository with no install and no network. Lay 120 feet of bridge
across a gorge before the storm hits — every word you play is a plank.

## The game

- **120 feet, 12 nails, 3 gusts, 1 cart · 3,461 words.** A gorge 120 feet
  wide. You hold 12 nails and a rack of 12 letters.
- **A word is a plank.** Play a valid word (3–8 letters, 3,461-word
  dictionary) and it becomes one plank: length = letters × 3 feet (3 letters
  = 9 ft, 8 letters = 24 ft), cost = 1 nail. A plank may never pass the gap
  that is left — the game always shows what the endgame needs
  ("GAP 24 FT — NEED AN 8-LETTER WORD").
- **Strength is letter value.** Vowels 2, everyday consonants 3, C/G/K/P/V/Y
  5, rare J/Q/X/Z 10. PIZZA is 29.
- **Gusts test the newest plank.** The 6:00 storm clock fires three gusts —
  15 at 04:00 left, 30 at 02:00, 45 at 00:30. A plank weaker than the gust
  cracks off the bridge (its span and its nail are gone); a plank as strong
  as the gust holds and banks forever. Towers at 40 and 80 feet bank every
  plank behind them.
- **Reinforce is the priced decision, every plank.** Spend +1 nail on a
  steel brace to double a plank's strength — brace PIZZA (29) and it holds
  gust 45 at 58; risk it and the gust cracks it. Twelve nails build about
  ten planks, so every brace is a nail the finish may need.
- **Pass** costs 10 seconds of storm clock and draws 3 fresh letters.
- **Win** by spanning exactly 120 feet so the cart rolls across. **Lose**
  when the storm hits 00:00 or the nails run out first.
- **Score:** SPAN × 10 + NAILS LEFT × 50 + GUSTS HELD × 100. The receipt
  adds every plank, nail and gust up in full view.

Type a word and press Enter (or click a rack letter, then PLAY). R braces
the newest exposed plank when nothing is typed; P passes. Click
REINFORCE / RISK IT on the decision panel when a gust is coming.

## Play it

```sh
node serve.ts   # http://localhost:8080
```

Screenshots: `node render-shots.mjs` (needs a Playwright Chromium on the
machine). Sim: `node sim.mjs` — plays a full game on seed 45 with the real
rules and prints the receipt numbers. Regenerate the dictionary:
`node gen-words.mjs`.

## Files

- `game/index.html`, `game/src/` — one file per job: `config.js` (tuning),
  `words.js` + `words-data.js` (dictionary + letter values), `random.js`
  (seeded RNG + letter bag), `span.js` (bridge rules), `gusts.js` (gust
  schedule + test), `nails.js` (nail economy), `decisions.js` (autopilot),
  `input.js`, `render.js`, `audio.js` (WebAudio, guarded), `shots.js`
  (staged screenshot frames), `main.js` (game loop).
- `main.ts` — hand-in: copies `game/` + `screenshots/` to the output
  directory and writes `dossier.json`.
- `vendor/makefun-game.ts` — the make.fun library, copied from the kit.
