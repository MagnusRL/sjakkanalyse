/**
 * Runs the full review pipeline in Node with the real Stockfish engine.
 *   npm run test:analysis                 # Morphy's Opera Game
 *   npm run test:analysis -- game.pgn 16  # your own PGN, depth 16
 */
import { readFileSync } from 'node:fs'
import { analyseGame } from '../src/analysis/analyseGame.ts'
import { LABELS } from '../src/analysis/labels.ts'
import { loadBook, startEngine } from './lib/node.ts'

const OPERA = `[Event "Paris"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7
8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7
14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`

const pgn = process.argv[2] ? readFileSync(process.argv[2], 'utf8') : OPERA
const depth = Number(process.argv[3] ?? 16)

const { engine, close } = await startEngine()
const t0 = Date.now()
const review = await analyseGame(pgn, engine, loadBook(), {
  depth,
  onProgress: (d, t) => process.stdout.write(`\r${d}/${t}`),
})
console.log(`\nDone in ${((Date.now() - t0) / 1000).toFixed(1)}s, depth ${depth}\nOpening: ${review.opening}\n`)
for (const m of review.moves) {
  const n = `${m.moveNumber}${m.color === 'w' ? '.' : '...'}`
  console.log(
    `${n.padEnd(6)} ${m.san.padEnd(8)} ${LABELS[m.label].name.padEnd(12)} ` +
      `win ${m.winBefore.toFixed(0).padStart(3)}→${m.winAfter.toFixed(0).padStart(3)}  ` +
      `best ${String(m.bestSan).padEnd(7)} acc ${m.accuracy.toFixed(0)}`,
  )
}
for (const s of [review.white, review.black]) {
  console.log(`\n${s.name} (${s.rating ?? '?'}): accuracy ${s.accuracy.toFixed(1)}, ACPL ${s.acpl.toFixed(0)}, spilte som ~${s.estimatedRating}${s.reliable ? '' : ' (usikkert)'}`)
  console.log('  ' + Object.entries(s.counts).filter(([, c]) => c).map(([k, c]) => `${LABELS[k as keyof typeof LABELS].name}: ${c}`).join(', '))
}
close()
process.exit(0)
