import type { PieceSymbol } from 'chess.js'
import type { LabelKey } from './labels'
import { sacrificeSize } from './material'

/**
 * All the knobs in one place. Values are in win-percentage points (0–100)
 * from the mover's point of view. Tune these against real games until the
 * labels "feel" right.
 */
export const THRESHOLDS = {
  /**
   * Max loss for each label. Above `mistake` = blunder ("bukk").
   * Calibrated against Chess.com (calibration/games): they call smaller
   * losses "Feil" than Lichess-style 10/20 limits would, so mistake starts at 8.
   */
  excellent: 2,
  good: 6,
  inaccuracy: 8,
  mistake: 20,

  /** Great move: the 2nd best move must be at least this much worse. */
  greatGap: 10,
  /** Great move: not given if the 2nd best move keeps at least this win%. */
  greatAlternativeCap: 85,

  /** Brilliant: net material offered (1 = pawn, 3 = minor piece). */
  brilliantMinSacrifice: 2,
  /** Brilliant: max loss allowed (the sacrifice must be (near) best). */
  brilliantMaxLoss: 2,
  /** Brilliant: mover must still be at least this well off afterwards. */
  brilliantMinWinAfter: 45,
  /** Brilliant isn't given if *every* reasonable move already wins this much. */
  alreadyWinning: 97,

  /** Miss: the opponent's previous move gave away at least this much… */
  missOpponentLoss: 10,
  /**
   * …your move gave it back (mistake or worse), but you ended up no more than
   * this much below where you were *before* their error. If you fell further,
   * your move also hurt you on its own → mistake/bukk instead.
   */
  missTolerance: 5,
}

export interface ClassifyInput {
  inBook: boolean
  legalMoveCount: number
  playedUci: string
  bestUci: string | null
  /** Mover's win% with best play, before the move */
  winBefore: number
  /** Mover's win% after the move that was played */
  winAfter: number
  /** Mover's win% if they had played the 2nd best move (null if only one line) */
  secondWin: number | null
  /** Was the best line a forced mate for the mover? */
  bestIsMate: boolean
  secondIsMate: boolean
  fenBefore: string
  fenAfter: string
  /** Does the move deliver checkmate? (mate-in-1 is just "best") */
  isCheckmate: boolean
  captured?: PieceSymbol
  promotion?: PieceSymbol
  /** Square the opponent's previous move captured on, if it was a capture */
  previousCaptureSquare: string | null
  to: string
  /** How much win% the opponent's previous move gave away */
  previousOpponentLoss: number
  /** Opponent's win% before their previous move (null on the first move) */
  previousOpponentWinBefore: number | null
  /** Was the mover in check before the move? */
  inCheck: boolean
}

export function classifyMove(i: ClassifyInput): LabelKey {
  const T = THRESHOLDS
  if (i.inBook) return 'book'
  if (i.legalMoveCount === 1) return 'forced'

  const loss = Math.max(0, i.winBefore - i.winAfter)
  const isBest = i.bestUci !== null && i.playedUci === i.bestUci

  let base: LabelKey
  if (isBest) base = 'best'
  else if (loss < T.excellent) base = 'excellent'
  else if (loss < T.good) base = 'good'
  else if (loss < T.inaccuracy) base = 'inaccuracy'
  else if (loss < T.mistake) base = 'mistake'
  else base = 'blunder'

  // --- Briljant: a (near) best move that gives up material ---
  if ((base === 'best' || base === 'excellent') && loss <= T.brilliantMaxLoss && i.winAfter >= T.brilliantMinWinAfter) {
    const everythingWins =
      i.winBefore >= T.alreadyWinning &&
      i.secondWin !== null &&
      i.secondWin >= T.alreadyWinning &&
      // a sacrifice that forces mate when the alternative doesn't is still brilliant
      !(i.bestIsMate && !i.secondIsMate)
    if (!everythingWins) {
      const sac = sacrificeSize(i.fenBefore, i.fenAfter, i.captured, i.promotion)
      if (sac >= T.brilliantMinSacrifice) return 'brilliant'
    }
  }

  // --- Flott trekk: the only move that keeps the position ---
  // (Escaping check is excluded: "find the only safe square" isn't great on Chess.com either.)
  if (base === 'best' && i.secondWin !== null && !i.isCheckmate && !i.inCheck) {
    const gap = i.winBefore - i.secondWin
    const simpleRecapture = i.captured !== undefined && i.previousCaptureSquare === i.to
    // If the 2nd best move still wins comfortably, finding the best one isn't "great"
    const alternativeStillWins = i.secondWin >= T.greatAlternativeCap
    if (gap >= T.greatGap && !simpleRecapture && !alternativeStillWins) return 'great'
  }

  // --- Bom: the opponent just erred and you let the chance slip ---
  if (
    (base === 'mistake' || base === 'blunder') &&
    i.previousOpponentLoss >= T.missOpponentLoss &&
    i.previousOpponentWinBefore !== null &&
    i.winAfter >= 100 - i.previousOpponentWinBefore - T.missTolerance
  ) {
    return 'miss'
  }

  return base
}
