/**
 * "Spilte som" – estimated playing strength for one game.
 *
 * Chess.com's Game Rating model is private, so this is a starting point:
 * an average of two rough mappings (accuracy → rating, ACPL → rating).
 * The plan is to recalibrate ACCURACY_TABLE by analysing a few hundred games
 * where the players' real ratings are known (see README).
 */

/** [accuracy, rating] points, linear interpolation in between. */
export const ACCURACY_TABLE: [number, number][] = [
  [30, 100],
  [45, 350],
  [55, 600],
  [65, 900],
  [72, 1150],
  [78, 1400],
  [83, 1650],
  [87, 1900],
  [91, 2200],
  [94, 2450],
  [97, 2750],
  [100, 3100],
]

function fromAccuracy(acc: number): number {
  const t = ACCURACY_TABLE
  if (acc <= t[0][0]) return t[0][1]
  for (let k = 1; k < t.length; k++) {
    if (acc <= t[k][0]) {
      const [a0, r0] = t[k - 1]
      const [a1, r1] = t[k]
      return r0 + ((acc - a0) / (a1 - a0)) * (r1 - r0)
    }
  }
  return t[t.length - 1][1]
}

/** Common rough fit: rating ≈ 3100 · e^(−0.01 · ACPL) */
function fromAcpl(acpl: number): number {
  return 3100 * Math.exp(-0.01 * acpl)
}

export function estimateRating(accuracy: number, acpl: number): number {
  const est = 0.6 * fromAccuracy(accuracy) + 0.4 * fromAcpl(acpl)
  return Math.round(Math.max(100, Math.min(3200, est)) / 50) * 50
}

/** Fewer non-book moves than this → show the estimate as uncertain. */
export const MIN_MOVES_FOR_RATING = 12
