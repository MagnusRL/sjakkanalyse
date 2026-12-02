/**
 * Compares our review with Chess.com's on every game in calibration/games/.
 *
 *   bun run calibrate            # depth 16, all games
 *   bun run calibrate -- 18      # depth 18
 *   bun run calibrate -- 16 -v   # also list every move
 *
 * Engine results are cached in calibration/cache/, so after the first run
 * you can change THRESHOLDS / rating.ts and re-run in under a second.
 *
 * Adding a game: copy an existing JSON in calibration/games/, paste the PGN,
 * fill in Chess.com's summary (accuracy, game rating, label counts) and any
 * per-move labels you know ("ply": label; ply 1 = White's first move).
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { buildReview, evaluateGame } from '../src/analysis/analyseGame.ts'
import { LABEL_ORDER, LABELS, type LabelKey } from '../src/analysis/labels.ts'
import type { PositionEval, SideSummary } from '../src/analysis/types.ts'
import { loadBook, startEngine } from './lib/node.ts'

interface RefSide {
  accuracy: number
  gameRating: number
  counts: Partial<Record<LabelKey, number>>
}
interface CalibrationGame {
  id: string
  pgn: string
  reference: { white: RefSide; black: RefSide; moves: Record<string, LabelKey> }
}

const depth = Number(process.argv.find((a) => /^\d+$/.test(a)) ?? 16)
const verbose = process.argv.includes('-v')
const root = join(import.meta.dirname, '..', 'calibration')
const files = readdirSync(join(root, 'games')).filter((f) => f.endsWith('.json'))
const book = loadBook()
let engineHandle: Awaited<ReturnType<typeof startEngine>> | null = null

// Chess.com has no "forced" bucket; forced moves count as best there
const toChessCom = (l: LabelKey): LabelKey => (l === 'forced' ? 'best' : l)

let known = 0
let agree = 0
const confusion = new Map<string, number>()
const ratingPoints: string[] = []

for (const file of files) {
  const game = JSON.parse(readFileSync(join(root, 'games', file), 'utf8')) as CalibrationGame
  const cachePath = join(root, 'cache', `${game.id}-d${depth}.json`)
  let positions: PositionEval[]
  if (existsSync(cachePath)) {
    positions = JSON.parse(readFileSync(cachePath, 'utf8'))
  } else {
    engineHandle ??= await startEngine()
    positions = await evaluateGame(game.pgn, engineHandle.engine, {
      depth,
      onProgress: (d, t) => process.stdout.write(`\r  analysing ${game.id}: ${d}/${t}`),
    })
    process.stdout.write('\n')
    writeFileSync(cachePath, JSON.stringify(positions))
  }

  const review = buildReview(game.pgn, positions, book, depth)
  console.log(`\n=== ${game.id} (depth ${depth}) ===`)

  // Summary table
  const sides: [string, SideSummary, RefSide][] = [
    ['White', review.white, game.reference.white],
    ['Black', review.black, game.reference.black],
  ]
  for (const [name, ours, ref] of sides) {
    const oursCounts: Record<string, number> = {}
    for (const m of review.moves.filter((mv) => mv.color === (name === 'White' ? 'w' : 'b'))) {
      const k = toChessCom(m.label)
      oursCounts[k] = (oursCounts[k] ?? 0) + 1
    }
    console.log(
      `${name.padEnd(6)} accuracy ours ${ours.accuracy.toFixed(1).padStart(5)} / chess.com ${ref.accuracy.toFixed(1).padStart(5)}` +
        `   rating ours ${String(ours.estimatedRating).padStart(4)} / chess.com ${String(ref.gameRating).padStart(4)}   (ACPL ${ours.acpl.toFixed(0)})`,
    )
    ratingPoints.push(`${ours.accuracy.toFixed(1)}\t${ours.acpl.toFixed(0)}\t${ref.accuracy}\t${ref.gameRating}`)
    console.log(
      '        ' +
        LABEL_ORDER.filter((k) => k !== 'forced')
          .map((k) => `${LABELS[k].name} ${oursCounts[k] ?? 0}/${ref.counts[k] ?? 0}`)
          .join('  '),
    )
  }

  // Per-move comparison
  console.log('\n  ply  move          chess.com     ours          win before→after  2nd-best gap')
  for (const m of review.moves) {
    const ref = game.reference.moves[String(m.ply)]
    const ours = toChessCom(m.label)
    if (ref) {
      known++
      if (ref === ours) agree++
      else confusion.set(`${ref} → ${ours}`, (confusion.get(`${ref} → ${ours}`) ?? 0) + 1)
    }
    if (!verbose && (!ref || ref === ours)) continue
    const pos = positions[m.ply - 1]
    const second = pos.lines[1]
    const forMover = (w: number) => (m.color === 'w' ? w : 100 - w)
    const gap = second ? (m.winBefore - forMover(second.whiteWin)).toFixed(0) : '-'
    const mark = !ref ? ' ' : ref === ours ? '✓' : '✗'
    console.log(
      `${mark} ${String(m.ply).padStart(3)}  ${(m.moveNumber + (m.color === 'w' ? '.' : '...') + m.san).padEnd(13)} ` +
        `${(ref ? LABELS[ref].name : '').padEnd(13)} ${LABELS[ours].name.padEnd(13)} ` +
        `${m.winBefore.toFixed(0).padStart(3)} → ${m.winAfter.toFixed(0).padStart(3)}  (−${m.loss.toFixed(1)})   ${gap}`,
    )
  }
}

console.log(`\nKnown move labels: ${agree}/${known} agree (${((agree / Math.max(known, 1)) * 100).toFixed(0)}%)`)
if (confusion.size) {
  console.log('Disagreements (chess.com → ours):')
  for (const [k, v] of [...confusion].sort((a, b) => b[1] - a[1])) console.log(`  ${k}: ${v}`)
}
console.log('\nRating data (our acc, our ACPL, chess.com acc, chess.com rating):\n' + ratingPoints.join('\n'))
engineHandle?.close()
process.exit(0)
