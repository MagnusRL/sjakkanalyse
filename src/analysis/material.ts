import { Chess, type PieceSymbol, type Square } from 'chess.js'

export const PIECE_VALUE: Record<PieceSymbol, number> = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }

/**
 * Static exchange evaluation: how much the side to move wins by starting (or
 * not starting) a capture sequence on `square`, always capturing with the
 * least valuable piece. Uses legal moves, so pins are respected.
 */
export function see(chess: Chess, square: Square): number {
  const captures = chess.moves({ verbose: true }).filter((m) => m.to === square && m.captured)
  if (captures.length === 0) return 0
  captures.sort((a, b) => PIECE_VALUE[a.piece] - PIECE_VALUE[b.piece])
  const m = captures[0]
  chess.move(m)
  const value = PIECE_VALUE[m.captured!] + (m.promotion ? PIECE_VALUE[m.promotion] - 1 : 0) - see(chess, square)
  chess.undo()
  return Math.max(0, value) // you can always choose not to capture
}

/**
 * The most material the side to move can win right now with one capture
 * (followed by the best exchange sequence on that square).
 */
export function bestImmediateGain(fen: string): number {
  const chess = new Chess(fen)
  let best = 0
  for (const m of chess.moves({ verbose: true })) {
    if (!m.captured) continue
    chess.move(m)
    const gain = PIECE_VALUE[m.captured] + (m.promotion ? PIECE_VALUE[m.promotion] - 1 : 0) - see(chess, m.to)
    chess.undo()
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
  if (new Chess(fenBefore).isCheck()) return 0 // in check: passing isn't legal, so no "standing" threat
  const parts = fenBefore.split(' ')
  parts[1] = parts[1] === 'w' ? 'b' : 'w'
  parts[3] = '-'
  try {
    return bestImmediateGain(new Chess(parts.join(' ')).fen())
  } catch {
    return 0
  }
}

/**
 * Net material offered by a move: what the opponent can newly win right away,
 * minus what the move itself just captured. ≥ 2 ≈ a real sacrifice
 * (an exchange or more; pawn sacrifices don't count).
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

/** Material balance from `color`'s point of view (kings excluded). */
export function materialBalance(fen: string, color: 'w' | 'b'): number {
  let total = 0
  for (const row of new Chess(fen).board()) {
    for (const sq of row) {
      if (!sq) continue
      total += sq.color === color ? PIECE_VALUE[sq.type] : -PIECE_VALUE[sq.type]
    }
  }
  return total
}
