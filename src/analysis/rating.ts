/**
 * "Spilte som" – estimated playing strength for one game, from accuracy.
 *
 * Chess.com's Game Rating model is private, so this is a calibration table:
 * [our accuracy, Chess.com game rating], linear in between.
 * Low end: calibration/games (Chess.com reviews). High end: master games.
 * Re-fit as more games are added – `npm run calibrate` prints the data points.
 */
export const ACCURACY_TABLE: [number, number][] = [
  [45, 100],
  [60, 150],
  [68, 350],
  [80, 950],
  [86, 1450],
  [91, 1950],
  [95, 2400],
  [98, 2800],
  [100, 3100],
]

export function estimateRating(accuracy: number): number {
  const t = ACCURACY_TABLE
  let est = t[t.length - 1][1]
  if (accuracy <= t[0][0]) est = t[0][1]
  else {
    for (let k = 1; k < t.length; k++) {
      if (accuracy <= t[k][0]) {
        const [a0, r0] = t[k - 1]
        const [a1, r1] = t[k]
        est = r0 + ((accuracy - a0) / (a1 - a0)) * (r1 - r0)
        break
      }
    }
  }
  return Math.round(Math.max(100, Math.min(3200, est)) / 50) * 50
}

/** Fewer non-book moves than this → show the estimate as uncertain. */
export const MIN_MOVES_FOR_RATING = 12
