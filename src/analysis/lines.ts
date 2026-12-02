import { Chess } from 'chess.js'
import type { Score } from '../engine/uci'
import { materialBalance } from './material'

const MATERIAL_WORDS: Record<number, string> = {
  1: 'en bonde',
  2: 'to bønder',
  3: 'en offiser',
  4: 'en offiser og en bonde',
  5: 'et tårn',
  6: 'et tårn og en bonde',
  9: 'en dronning',
}

function materialWord(n: number) {
  return MATERIAL_WORDS[n] ?? `${n} poeng materiale`
}

/**
 * One-sentence summary of what an engine line leads to, so you can see *why*
 * a move is good or bad without calculating it yourself.
 *
 * @param startFen position the material is counted from
 * @param sanLine the moves (SAN) played from there
 * @param score engine score of the line, White's point of view
 */
export function describeLine(startFen: string, sanLine: string[], score: Score | undefined): string | undefined {
  if (sanLine.length === 0) return undefined
  if (score?.kind === 'mate') {
    const winner = score.value > 0 ? 'Hvit' : 'Svart'
    return `${winner} setter matt i ${Math.abs(score.value)}.`
  }
  const c = new Chess(startFen)
  const before = materialBalance(c.fen(), 'w')
  let played = 0
  for (const san of sanLine) {
    try {
      c.move(san)
      played++
    } catch {
      break
    }
  }
  if (c.isCheckmate()) return `${c.turn() === 'w' ? 'Svart' : 'Hvit'} setter matt.`
  if (played === 0) return undefined
  const diff = materialBalance(c.fen(), 'w') - before
  if (diff >= 1) return `Linjen ender med at Hvit har vunnet ${materialWord(diff)}.`
  if (diff <= -1) return `Linjen ender med at Svart har vunnet ${materialWord(-diff)}.`
  return 'Linjen ender med likt materiale – fordelen ligger i stillingen, ikke i brikkene.'
}
