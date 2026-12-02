/**
 * Accuracy, following Lichess' published method:
 * https://lichess.org/page/accuracy
 */

/** Accuracy of a single move from the mover's win% before and after (0–100). */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  if (winAfter >= winBefore) return 100
  const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * (winBefore - winAfter)) - 3.166924740191411
  return clamp(raw + 1, 0, 100) // +1: small bonus for engine uncertainty
}

/**
 * Game accuracy for one side: average of a volatility-weighted mean and a
 * harmonic mean of the move accuracies. The harmonic mean punishes big
 * blunders; the weighting makes moves in sharp positions count more.
 *
 * @param whiteWins White's win% for every position (start + after each move)
 * @param moveAccuracies accuracy of every move (ply order)
 * @param color which side to compute for
 * @param whiteStarts false if the game starts with Black to move
 */
export function gameAccuracy(
  whiteWins: number[],
  moveAccuracies: number[],
  color: 'w' | 'b',
  whiteStarts = true,
): number {
  const n = moveAccuracies.length
  if (n === 0) return 0
  const windowSize = clamp(Math.floor(n / 10), 2, 8)
  const windows: number[][] = []
  const first = whiteWins.slice(0, windowSize)
  for (let k = 0; k < windowSize - 2; k++) windows.push(first)
  if (whiteWins.length <= windowSize) windows.push(whiteWins)
  else for (let s = 0; s + windowSize <= whiteWins.length; s++) windows.push(whiteWins.slice(s, s + windowSize))
  const weights = windows.map((w) => clamp(stdDev(w), 0.5, 12))

  const accs: number[] = []
  const ws: number[] = []
  for (let i = 0; i < n; i++) {
    const mover = (i % 2 === 0) === whiteStarts ? 'w' : 'b'
    if (mover !== color) continue
    accs.push(moveAccuracies[i])
    ws.push(weights[Math.min(i, weights.length - 1)])
  }
  if (accs.length === 0) return 0
  const weighted = accs.reduce((s, a, k) => s + a * ws[k], 0) / ws.reduce((s, w) => s + w, 0)
  const harmonic = accs.length / accs.reduce((s, a) => s + 1 / Math.max(a, 1), 0)
  return (weighted + harmonic) / 2
}

function stdDev(xs: number[]): number {
  const mean = xs.reduce((s, x) => s + x, 0) / xs.length
  return Math.sqrt(xs.reduce((s, x) => s + (x - mean) ** 2, 0) / xs.length)
}

function clamp(x: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, x))
}
