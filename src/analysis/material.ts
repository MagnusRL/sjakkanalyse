import { Chess, type PieceSymbol } from 'chess.js'

export const PIECE_VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

/**
 * How much material the opponent can grab right now (position after our move,
 * opponent to move), using a one-step "take it, can they take back?" check.
 *
 * gain = value of what they capture − value of their capturing piece if we can recapture.
 * Not a full exchange evaluation, but good enough to spot sacrifices.
 */
export function bestImmediateGain(fenAfter: string): number {
  const chess = new Chess(fenAfter)
  let best = 0
  for (const m of chess.moves({ verbose: true })) {
    if (!m.captured) continue
    let gain = PIECE_VALUE[m.captured]
    if (m.promotion) gain += PIECE_VALUE[m.promotion] - 1
    chess.move(m)
    const canRecapture = chess.moves({ verbose: true }).some((r) => r.to === m.to)
    chess.undo()
    if (canRecapture) gain -= PIECE_VALUE[m.promotion ?? m.piece]
    if (gain > best) best = gain
  }
  return best
}

/**
 * What the opponent could grab *before* our move, if it were their turn
 * ("null move"). Used so a piece that was already hanging doesn't count as
 * a fresh sacrifice.
 */
export function threatBefore(fenBefore: string): number {
  const parts = fenBefore.split(' ')
  parts[1] = parts[1] === 'w' ? 'b' : 'w'
  parts[3] = '-'
  try {
    const flipped = new Chess(parts.join(' '))
    if (flipped.isCheck()) return 0
    return bestImmediateGain(flipped.fen())
  } catch {
    return 0 // we were in check: passing isn't legal
  }
}

/**
 * Net material offered by a move: what the opponent can newly win right away,
 * minus what the move itself just captured. ≥ 2 ≈ a real piece sacrifice
 * (pawn sacrifices don't count).
 */
export function sacrificeSize(
  fenBefore: string,
  fenAfter: string,
  capturedByMove?: PieceSymbol,
  promotion?: PieceSymbol,
): number {
  let taken = capturedByMove ? PIECE_VALUE[capturedByMove] : 0
  if (promotion) taken += PIECE_VALUE[promotion] - 1
  return bestImmediateGain(fenAfter) - threatBefore(fenBefore) - taken
}
