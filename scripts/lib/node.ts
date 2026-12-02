/** Shared helpers for the Node scripts: a Stockfish engine and the opening book. */
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { positionKey } from '../../src/analysis/hash.ts'
import type { OpeningBook } from '../../src/analysis/openings.ts'
import { UciEngine } from '../../src/engine/uci.ts'

export async function startEngine() {
  // The WASM engine doesn't hold the Node event loop open on its own
  const keepAlive = setInterval(() => {}, 1000)
  const require = createRequire(import.meta.url)
  let engine: UciEngine
  const sf = require('stockfish')('lite-single', (line: string) => engine.handleLine(line))
  engine = new UciEngine((cmd) => sf.processCommand(cmd))
  await engine.init()
  const close = () => {
    clearInterval(keepAlive)
    sf.terminate?.()
  }
  return { engine, close }
}

export function loadBook(): OpeningBook {
  const data = JSON.parse(readFileSync(new URL('../../src/data/openings.json', import.meta.url), 'utf8'))
  const set = new Set<string>(data.book)
  return { has: (f) => set.has(positionKey(f)), name: (f) => data.names[positionKey(f)] }
}
