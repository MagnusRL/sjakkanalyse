# Sjakkanalyse

Game review for your own chess games, in the browser. Import a game from PGN, Chess.com or Lichess, and Stockfish analyses every move:

- **Move labels** (in Norwegian): Briljant, Flott trekk, Beste, Utmerket, Bra, Bok, Tvunget, Unøyaktig, Feil, Bom, Bukk
- **Accuracy** per player (Lichess method)
- **"Spilte som"**: estimated playing strength for this game
- **Move-by-move review**: best-move arrow, plus a **line explorer**. For every move you can play out
  *the line you should have played* and *what the opponent can do now* move by move (▶ autoplay or ← →),
  with a one-line summary of where it ends ("Svart setter matt i 3", "Hvit har vunnet et tårn" …).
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

| Label | Rule (current defaults) |
| --- | --- |
| Bok | position is in the opening book (and you haven't left book yet) |
| Tvunget | only legal move (counts as "Best" when comparing with Chess.com) |
| Beste | same as the engine's best move |
| Utmerket / Bra | loss < 2 / < 6 |
| Unøyaktig / Feil / Bukk | loss < 8 / < 20 / ≥ 20 |
| Briljant | (near) best move that sacrifices material that wasn't already hanging (exchange or more, checked with a static exchange evaluation), and you're still OK afterwards |
| Flott trekk | best move, the second-best is ≥ 10 worse, not escaping check, not a plain recapture or mate-in-1 |
| Bom | the opponent just gave away ≥ 10 and you gave it back (mistake or worse) without falling below where you were before their error |

All the numbers are in `THRESHOLDS` in `src/analysis/classify.ts`.

**Accuracy** uses Lichess's per-move curve, made 4× stricter, and a plain average per player (`src/analysis/accuracy.ts`). **Spilte som** is a lookup table from accuracy (`src/analysis/rating.ts`). Both are tuned against Chess.com reviews (see Calibration).

## Calibration against Chess.com

`calibration/games/` holds games together with Chess.com's review of them (accuracy, game rating, label counts and any per-move labels we know).

```bash
bun run calibrate          # compare everything at depth 16
bun run calibrate -- -v    # also list every move
bun run calibrate -- 18    # at depth 18
```

The first run for a game analyses it with Stockfish and caches the result in `calibration/cache/`. After that the script takes under a second, so you can change `THRESHOLDS`, `ACCURACY_CURVE` or `ACCURACY_TABLE` and rerun right away. It prints the label counts side by side, every disagreement (with win % before→after and the gap to the second-best move), and the rating data points.

**To add a game:** copy a JSON file in `calibration/games/`, then paste the PGN and Chess.com's numbers. `moves` maps ply → label (ply 1 = White's first move, 2 = Black's first move, …). Only list the labels you actually know.

Status after game 1 (2026-12-01, Dutch Defense): 19/28 known move labels agree (12/28 before tuning). The label counts are close for both sides, and "Spilte som" gives 350/900 against Chess.com's 350/950. Our accuracy comes out ~9 points above Chess.com's but ranks the players the same way. Depth 16 agreed better than depth 18, so engine noise is a real part of what's left. More games are needed before trusting any of this.

### Testing the analysis without the UI

```bash
bun run test:analysis                  # Morphy's Opera Game (Qb8+ should be Briljant)
bun run test:analysis -- game.pgn 16   # your own game at depth 16
```

This prints every move with its label, win % before→after, the best move, and the summary.

### Updating the opening book

```bash
git clone --depth 1 https://github.com/lichess-org/chess-openings ../chess-openings
bun run openings -- ../chess-openings
```

## License

GPL-3.0-or-later, because the app ships Stockfish (GPLv3). Keeping the repo public meets the requirement. Opening data: [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0).
