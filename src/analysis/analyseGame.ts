import { Chess } from 'chess.js'
import type { PositionEngine } from '../engine/uci'
import { gameAccuracy, moveAccuracy } from './accuracy'
import { classifyMove } from './classify'
import { describeLine } from './lines'
import { LABEL_ORDER, type LabelKey } from './labels'
import type { OpeningBook } from './openings'
import { estimateRating, MIN_MOVES_FOR_RATING } from './rating'
import type { GameReview, MoveReview, PositionEval, SideSummary } from './types'
import { formatScore, negate, scoreToCp, winPercent } from './winpct'

/** How many moves of each engine line to keep (half-moves). */
const LINE_LENGTH = 10

export interface AnalyseOptions {
  depth: number
  onProgress?: (done: number, total: number) => void
  signal?: AbortSignal
}

/** Parses a PGN, throwing a readable (Norwegian) error if it's invalid. */
export function parseGame(pgn: string): Chess {
  const game = new Chess()
  try {
    game.loadPgn(pgn.trim())
  } catch (e) {
    throw new Error(`Klarte ikke å lese PGN: ${(e as Error).message}`)
  }
  if (game.history().length === 0) throw new Error('Partiet har ingen trekk.')
  return game
}

export async function evaluatePosition(fen: string, engine: PositionEngine, depth: number): Promise<PositionEval> {
  const c = new Chess(fen)
  if (c.isCheckmate()) {
    const whiteMated = c.turn() === 'w'
    return {
      fen,
      lines: [],
      whiteWin: whiteMated ? 0 : 100,
      whiteCp: whiteMated ? -1000 : 1000,
      display: whiteMated ? '0-1' : '1-0',
      terminal: 'checkmate',
    }
  }
  if (c.isStalemate() || c.isInsufficientMaterial()) {
    return { fen, lines: [], whiteWin: 50, whiteCp: 0, display: '½-½', terminal: 'draw' }
  }
  const raw = await engine.analyse(fen, depth, 2)
  const stm = c.turn()
  const lines = raw.map((l) => {
    const score = stm === 'w' ? l.score : negate(l.score)
    return { uci: l.pv[0], pv: l.pv, score, whiteWin: winPercent(score) }
  })
  if (lines.length === 0) return { fen, lines, whiteWin: 50, whiteCp: 0, display: '?' }
  const best = lines[0]
  return { fen, lines, whiteWin: best.whiteWin, whiteCp: scoreToCp(best.score), display: formatScore(best.score) }
}

/** Recomputes win% from the stored engine scores (so curve changes apply to cached analysis). */
function refreshWinPercent(p: PositionEval): PositionEval {
  if (p.terminal || p.lines.length === 0) return p
  const lines = p.lines.map((l) => ({ ...l, whiteWin: winPercent(l.score) }))
  return { ...p, lines, whiteWin: lines[0].whiteWin }
}

/** Converts a UCI line to SAN, stopping at the first illegal move. */
export function uciLineToSan(fen: string, pv: string[], max = 6): string[] {
  const c = new Chess(fen)
  const out: string[] = []
  for (const uci of pv.slice(0, max)) {
    try {
      const m = c.move({ from: uci.slice(0, 2), to: uci.slice(2, 4), promotion: uci[4] })
      out.push(m.san)
    } catch {
      break
    }
  }
  return out
}

export async function analyseGame(
  pgn: string,
  engine: PositionEngine,
  book: OpeningBook,
  options: AnalyseOptions,
): Promise<GameReview> {
  const positions = await evaluateGame(pgn, engine, options)
  return buildReview(pgn, positions, book, options.depth)
}

/** Step 1 – the slow part: run the engine on every position (start + after each move). */
export async function evaluateGame(
  pgn: string,
  engine: PositionEngine,
  { depth, onProgress, signal }: AnalyseOptions,
): Promise<PositionEval[]> {
  const history = parseGame(pgn).history({ verbose: true })
  const fens = [history[0].before, ...history.map((m) => m.after)]
  await engine.newGame()
  const positions: PositionEval[] = []
  for (let i = 0; i < fens.length; i++) {
    if (signal?.aborted) throw new DOMException('Analysen ble avbrutt', 'AbortError')
    positions.push(await evaluatePosition(fens[i], engine, depth))
    onProgress?.(i + 1, fens.length)
  }
  return positions
}

/**
 * Step 2 – the fast part: label every move and summarise, from engine results.
 * Pure function, so calibration can re-run it with new thresholds instantly.
 */
export function buildReview(pgn: string, rawPositions: PositionEval[], book: OpeningBook, depth: number): GameReview {
  const positions = rawPositions.map(refreshWinPercent)
  const game = parseGame(pgn)
  const headers = game.getHeaders()
  const history = game.history({ verbose: true })
  const fens = [history[0].before, ...history.map((m) => m.after)]

  // Label every move
  const moves: MoveReview[] = []
  let inBook = true
  let opening: string | undefined
  let previousLoss = 0
  let previousWinBefore: number | null = null

  history.forEach((m, i) => {
    const before = positions[i]
    const after = positions[i + 1]
    const forMover = (whiteWin: number) => (m.color === 'w' ? whiteWin : 100 - whiteWin)
    const cpForMover = (cp: number) => (m.color === 'w' ? cp : -cp)
    const uci = m.from + m.to + (m.promotion ?? '')

    const best = before.lines[0]
    const second = before.lines[1]
    const winBefore = forMover(before.whiteWin)
    const cpBefore = cpForMover(before.whiteCp)

    // If the played move is one of the engine's top lines, use that eval (same search,
    // less noise). Otherwise use the evaluation of the position after the move.
    const match = before.lines.find((l) => l.uci === uci)
    let winAfter = match ? forMover(match.whiteWin) : forMover(after.whiteWin)
    let cpAfter = match ? cpForMover(scoreToCp(match.score)) : cpForMover(after.whiteCp)

    inBook = inBook && book.has(m.after)
    if (inBook) {
      opening = book.name(m.after) ?? opening
      winAfter = winBefore // theory doesn't cost you anything
      cpAfter = cpBefore
    }

    const prev = history[i - 1]
    const board = new Chess(m.before)
    const label = classifyMove({
      inBook,
      legalMoveCount: board.moves().length,
      playedUci: uci,
      bestUci: best?.uci ?? null,
      winBefore,
      winAfter,
      secondWin: second ? forMover(second.whiteWin) : null,
      bestIsMate: best?.score.kind === 'mate' && forMover(best.whiteWin) === 100,
      secondIsMate: second?.score.kind === 'mate' && forMover(second.whiteWin) === 100,
      fenBefore: m.before,
      fenAfter: m.after,
      isCheckmate: m.san.endsWith('#'),
      captured: m.captured,
      promotion: m.promotion,
      previousCaptureSquare: prev?.captured ? prev.to : null,
      to: m.to,
      previousOpponentLoss: previousLoss,
      previousOpponentWinBefore: previousWinBefore,
      inCheck: board.isCheck(),
    })

    const loss = Math.max(0, winBefore - winAfter)
    const reply = after.lines[0]
    const bestLine = best ? uciLineToSan(m.before, best.pv, LINE_LENGTH) : []
    const replyLine = reply ? uciLineToSan(m.after, reply.pv, LINE_LENGTH) : []
    moves.push({
      ply: i + 1,
      moveNumber: Number(m.before.split(' ')[5]),
      color: m.color,
      san: m.san,
      uci,
      from: m.from,
      to: m.to,
      fenBefore: m.before,
      fenAfter: m.after,
      label,
      winBefore,
      winAfter,
      loss,
      cpLoss: Math.min(1000, Math.max(0, cpBefore - cpAfter)),
      accuracy: moveAccuracy(winBefore, winAfter),
      bestUci: best?.uci ?? null,
      bestSan: best ? (uciLineToSan(m.before, [best.uci], 1)[0] ?? null) : null,
      bestLine,
      bestLineEval: best ? formatScore(best.score) : undefined,
      bestLineOutcome: best ? describeLine(m.before, bestLine, best.score) : undefined,
      replyLine,
      replyLineEval: reply ? formatScore(reply.score) : undefined,
      // counted from *before* the move, so a sacrifice + its consequences add up
      replyLineOutcome: reply ? describeLine(m.before, [m.san, ...replyLine], reply.score) : undefined,
      opening: inBook ? opening : undefined,
    })
    previousLoss = loss
    previousWinBefore = winBefore
  })

  // 3) Per-side summary
  const summarise = (color: 'w' | 'b'): SideSummary => {
    const own = moves.filter((mv) => mv.color === color)
    const counts = Object.fromEntries(LABEL_ORDER.map((k) => [k, 0])) as Record<LabelKey, number>
    for (const mv of own) counts[mv.label]++
    const accuracy = gameAccuracy(own.map((mv) => mv.accuracy))
    const acpl = own.length ? own.reduce((s, mv) => s + mv.cpLoss, 0) / own.length : 0
    const nonBook = own.filter((mv) => mv.label !== 'book' && mv.label !== 'forced').length
    return {
      name: (color === 'w' ? headers.White : headers.Black) || (color === 'w' ? 'Hvit' : 'Svart'),
      rating: color === 'w' ? headers.WhiteElo : headers.BlackElo,
      accuracy,
      acpl,
      estimatedRating: estimateRating(accuracy),
      reliable: nonBook >= MIN_MOVES_FOR_RATING,
      counts,
    }
  }

  return {
    headers,
    startFen: fens[0],
    positions,
    moves,
    white: summarise('w'),
    black: summarise('b'),
    opening,
    depth,
  }
}

