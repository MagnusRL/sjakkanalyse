import { UciEngine } from './uci'

let enginePromise: Promise<{ engine: UciEngine; flavor: string }> | null = null

/**
 * Starts Stockfish in a Web Worker (once) and returns it.
 * Uses the multi-threaded lite build when the page is cross-origin isolated,
 * otherwise the single-threaded lite build, which runs anywhere.
 */
export function getEngine() {
  if (!enginePromise) {
    enginePromise = (async () => {
      const multiThreaded = typeof SharedArrayBuffer !== 'undefined' && self.crossOriginIsolated
      const file = multiThreaded ? 'stockfish-19-lite.js' : 'stockfish-19-lite-single.js'
      const worker = new Worker(`/stockfish/${file}`)
      const engine = new UciEngine((cmd) => worker.postMessage(cmd))
      worker.onmessage = (e: MessageEvent) => engine.handleLine(String(e.data))
      const threads = multiThreaded ? Math.max(1, Math.min(4, (navigator.hardwareConcurrency ?? 2) - 1)) : 1
      await engine.init({ threads, hashMb: 64 })
      return { engine, flavor: `lite, ${threads} ${threads === 1 ? 'tråd' : 'tråder'}` }
    })()
  }
  return enginePromise
}
