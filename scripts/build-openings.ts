/**
 * Builds src/data/openings.json from the Lichess opening list
 * (https://github.com/lichess-org/chess-openings, CC0).
 *
 *   git clone --depth 1 https://github.com/lichess-org/chess-openings ../chess-openings
 *   npm run openings -- ../chess-openings
 *
 * Output: { book: string[] (hashed positions), names: Record<hash, name> }
 * Every position reached along a named line counts as "book".
 */
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { Chess } from 'chess.js'
import { positionKey } from '../src/analysis/hash.ts'

const srcDir = process.argv[2] ?? '../chess-openings'
const book = new Set<string>()
const names: Record<string, string> = {}

for (const f of ['a', 'b', 'c', 'd', 'e']) {
  const rows = readFileSync(join(srcDir, `${f}.tsv`), 'utf8').trim().split('\n').slice(1)
  for (const row of rows) {
    const [eco, name, pgn] = row.split('\t')
    const chess = new Chess()
    chess.loadPgn(pgn)
    const replay = new Chess()
    for (const m of chess.history()) {
      replay.move(m)
      book.add(positionKey(replay.fen()))
    }
    // Prefer the most specific (longest) name if several lines reach the same position
    const key = positionKey(replay.fen())
    const label = `${name} (${eco})`
    if (!names[key] || names[key].length < label.length) names[key] = label
  }
}

const out = { book: [...book], names }
writeFileSync(join(import.meta.dirname, '..', 'src', 'data', 'openings.json'), JSON.stringify(out))
console.log(`Book positions: ${book.size}, named: ${Object.keys(names).length}`)
