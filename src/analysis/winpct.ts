import type { Score } from '../engine/uci'

/**
 * Steepness of the eval → win% curve. 0.00368 is Lichess' fit (all ratings).
 * A flatter curve (smaller k) means an advantage is worth less – closer to how
 * lower-rated games actually go. Tuned in scripts/calibrate.ts.
 */
export const WIN_CURVE = { k: 0.00368208 }

/** Converts an engine evaluation into winning chances (0–100). */
export function winPercentFromCp(cp: number): number {
  const c = Math.max(-1000, Math.min(1000, cp))
  return 50 + 50 * (2 / (1 + Math.exp(-WIN_CURVE.k * c)) - 1)
}

export function winPercent(score: Score): number {
  if (score.kind === 'mate') return score.value > 0 ? 100 : 0
  return winPercentFromCp(score.value)
}

/** Centipawns with mate mapped to ±1000. */
export function scoreToCp(score: Score): number {
  if (score.kind === 'mate') return score.value > 0 ? 1000 : -1000
  return Math.max(-1000, Math.min(1000, score.value))
}

export function negate(score: Score): Score {
  return { kind: score.kind, value: -score.value }
}

export function formatScore(score: Score): string {
  if (score.kind === 'mate') return score.value > 0 ? `M${score.value}` : `-M${Math.abs(score.value)}`
  const v = score.value / 100
  return `${v > 0 ? '+' : ''}${v.toFixed(1)}`
}
