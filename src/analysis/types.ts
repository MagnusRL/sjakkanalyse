import type { Color } from 'chess.js'
import type { Score } from '../engine/uci'
import type { LabelKey } from './labels'

export interface AnalysedLine {
  uci: string
  pv: string[]
  /** Score from White's point of view */
  score: Score
  /** White's winning chances, 0–100 */
  whiteWin: number
}

export interface PositionEval {
  fen: string
  /** Top engine lines (best first). Empty for finished positions. */
  lines: AnalysedLine[]
  whiteWin: number
  /** Centipawns from White's view, mate clamped to ±1000. Used for graph/ACPL. */
  whiteCp: number
  /** Human readable eval, e.g. "+1.3", "M4", "-M2", "1-0" */
  display: string
  terminal?: 'checkmate' | 'draw'
}

export interface MoveReview {
  ply: number
  moveNumber: number
  color: Color
  san: string
  uci: string
  from: string
  to: string
  fenBefore: string
  fenAfter: string
  label: LabelKey
  /** Mover's winning chances before/after, 0–100 */
  winBefore: number
  winAfter: number
  /** Win% given away by this move */
  loss: number
  /** Centipawns given away (mate clamped), for ACPL */
  cpLoss: number
  accuracy: number
  bestUci: string | null
  bestSan: string | null
  /** Engine's best line from the position before the move (SAN) */
  bestLine: string[]
  /** Eval at the end of the best line, e.g. "+2.1" */
  bestLineEval?: string
  /** Plain-language summary of where the best line leads */
  bestLineOutcome?: string
  /** Opponent's best answer to the move that was played, and the continuation (SAN) */
  replyLine: string[]
  replyLineEval?: string
  replyLineOutcome?: string
  opening?: string
}

export interface SideSummary {
  name: string
  rating?: string
  accuracy: number
  acpl: number
  estimatedRating: number
  /** False when there are too few non-book moves for a meaningful rating */
  reliable: boolean
  counts: Record<LabelKey, number>
}

export interface GameReview {
  headers: Record<string, string>
  startFen: string
  positions: PositionEval[]
  moves: MoveReview[]
  white: SideSummary
  black: SideSummary
  opening?: string
  depth: number
}
