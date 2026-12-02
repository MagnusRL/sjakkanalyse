# Sjakkanalyse

Game review for your own chess games, in the browser. Import a game from PGN, Chess.com or Lichess, and Stockfish analyses every move:

- **Move labels** (in Norwegian): Briljant, Flott trekk, Beste, Utmerket, Bra, Bok, Tvunget, Unøyaktig, Feil, Bom, Bukk
- **Accuracy** per player (Lichess method)
- **"Spilte som"**: estimated playing strength for this game
- **Move-by-move review**: best-move arrow, the engine's best line, and the opponent's best reply after a mistake. Click any move in a line to see it on the board.
- Eval bar, clickable eval graph, keyboard navigation (← → Home End)

Everything runs on the user's machine (Stockfish 19 lite, WebAssembly), so there are no server costs.

## Getting started

```bash
bun install        # also copies Stockfish into public/stockfish
bun run dev        # http://localhost:5173
```

Push to a public GitHub repo, import it in Vercel, and it deploys as-is. `vercel.json` sets the headers that turn on multi-threaded Stockfish.

## How it works

```
src/
  engine/uci.ts            UCI client (works in both browser and Node)
  engine/browserEngine.ts  starts Stockfish in a Web Worker (multi-threaded if possible)
  analysis/analyseGame.ts  the pipeline: evaluate every position → label → summarise
  analysis/winpct.ts       centipawns → win % (logistic curve)
  analysis/classify.ts     ★ the labeling rules + THRESHOLDS for tuning
  analysis/material.ts     sacrifice detection (used for Briljant)
  analysis/accuracy.ts     accuracy per move and per game
  analysis/rating.ts       ★ the "Spilte som" estimate (calibration table)
  analysis/openings.ts     opening book (Bok) from lichess-org/chess-openings
  import/games.ts          Chess.com and Lichess APIs
  components/              UI
```

### The labels

Every position is analysed with MultiPV 2 (the best and second-best move). Each move is scored by **how much win % it gave away** from the mover's point of view:

| Label | Rule (default) |
| --- | --- |
| Bok | position is in the opening book (and you haven't left book yet) |
| Tvunget | only legal move |
| Beste | same as the engine's best move |
| Utmerket / Bra | loss < 2 / < 5 |
| Unøyaktig / Feil / Bukk | loss < 10 / < 20 / ≥ 20 |
| Briljant | (near) best move that sacrifices ≥ 2 points of material that wasn't already hanging, and you're still OK afterwards |
| Flott trekk | best move, the second-best is ≥ 15 worse, and it isn't just a recapture or mate-in-1 |
| Bom | the opponent just made a mistake and you gave back the advantage without actually losing |

All the numbers are in `THRESHOLDS` in `src/analysis/classify.ts`. Tune them until the labels feel right.

### Testing the analysis without the UI

```bash
bun run test:analysis                  # Morphy's Opera Game (Qb8+ should be Briljant)
bun run test:analysis -- game.pgn 16   # your own game at depth 16
```

This prints every move with its label, win % before→after, the best move, and the summary.

### Calibrating "Spilte som"

Chess.com's model isn't public, so `rating.ts` starts with a rough table (accuracy → rating) blended with an ACPL formula. To make it better:

1. Download a few hundred of your own games plus others' (the Chess.com/Lichess APIs give you PGNs with ratings).
2. Run them through `analyseGame` (see `scripts/test-analysis.ts`) and save `accuracy`, `acpl` and the real rating.
3. Fit a curve (rating as a function of accuracy) and replace `ACCURACY_TABLE`.

### Updating the opening book

```bash
git clone --depth 1 https://github.com/lichess-org/chess-openings ../chess-openings
bun run openings -- ../chess-openings
```

## License

GPL-3.0-or-later, because the app ships Stockfish (GPLv3). Keeping the repo public meets the requirement. Opening data: [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0).
