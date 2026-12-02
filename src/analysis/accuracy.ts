/**
 * Accuracy.
 *
 * Per move: Lichess' published curve (https://lichess.org/page/accuracy),
 * but with lost win% scaled by `severity`. Per game: the plain average of
 * the moves.
 *
 * Why not Lichess' game formula? It mixes in a harmonic mean, which lets one
 * or two huge blunders drag the whole score down. Chess.com doesn't work like
 * that: in calibration/games, the player with 3 big blunders but many best moves
 * still got the higher accuracy, and "good" (not best) moves cost a lot.
 * A plain average with a stricter per-move curve matches that.
 */
export const ACCURACY_CURVE = { severity: 4 }

/** Accuracy of a single move from the mover's win% before and after (0–100). */
export function moveAccuracy(winBefore: number, winAfter: number): number {
  if (winAfter >= winBefore) return 100
  const loss = (winBefore - winAfter) * ACCURACY_CURVE.severity
  const raw = 103.1668100711649 * Math.exp(-0.04354415386753951 * loss) - 3.166924740191411
  return Math.max(0, Math.min(100, raw + 1)) // +1: small bonus for engine uncertainty
}

/** Game accuracy for one side: the average of its move accuracies. */
export function gameAccuracy(moveAccuracies: number[]): number {
  if (moveAccuracies.length === 0) return 0
  return moveAccuracies.reduce((s, a) => s + a, 0) / moveAccuracies.length
}
