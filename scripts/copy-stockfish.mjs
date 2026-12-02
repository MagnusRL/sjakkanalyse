// Copies the Stockfish WASM engines from node_modules into public/stockfish
// so Vite serves them as static files. Runs automatically after `npm install`.
import { copyFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const binDir = join(dirname(require.resolve('stockfish/package.json')), 'bin')
const outDir = join(import.meta.dirname, '..', 'public', 'stockfish')
mkdirSync(outDir, { recursive: true })

const files = [
  'stockfish-19-lite.js',
  'stockfish-19-lite.wasm',
  'stockfish-19-lite-single.js',
  'stockfish-19-lite-single.wasm',
]
for (const f of files) copyFileSync(join(binDir, f), join(outDir, f))
console.log(`Copied ${files.length} Stockfish files to public/stockfish`)
