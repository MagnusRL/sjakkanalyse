/**
 * A tiny UCI client. It doesn't care whether Stockfish runs in a Web Worker
 * (browser) or in Node (tests) – you pass in a `send` function and feed it
 * the engine's output lines through `handleLine`.
 */

/** Score from the side-to-move's point of view, exactly as the engine reports it. */
export type Score = { kind: 'cp'; value: number } | { kind: 'mate'; value: number }

export interface EngineLine {
  multipv: number
  depth: number
  score: Score
  /** Principal variation in UCI notation, e.g. ["e2e4", "e7e5", ...] */
  pv: string[]
}

export interface PositionEngine {
  analyse(fen: string, depth: number, multipv: number): Promise<EngineLine[]>
  newGame(): Promise<void>
  stop(): void
}

export class UciEngine implements PositionEngine {
  private send: (cmd: string) => void
  private waiters: { test: (line: string) => boolean; resolve: (line: string) => void }[] = []
  private infoListener: ((line: string) => void) | null = null
  private queue: Promise<unknown> = Promise.resolve()
  private currentMultiPv = 1

  constructor(send: (cmd: string) => void) {
    this.send = send
  }

  /** Feed every line of engine output into this. */
  handleLine = (raw: string) => {
    for (const line of raw.split('\n')) {
      if (!line) continue
      if (this.infoListener && line.startsWith('info')) this.infoListener(line)
      const idx = this.waiters.findIndex((w) => w.test(line))
      if (idx >= 0) {
        const [w] = this.waiters.splice(idx, 1)
        w.resolve(line)
      }
    }
  }

  /** Registers the waiter *before* sending, because some engines (e.g. in Node) answer synchronously. */
  private sendAndWait(cmds: string[], test: (line: string) => boolean): Promise<string> {
    const done = new Promise<string>((resolve) => this.waiters.push({ test, resolve }))
    for (const c of cmds) this.send(c)
    return done
  }

  async init(options: { threads?: number; hashMb?: number } = {}) {
    await this.sendAndWait(['uci'], (l) => l === 'uciok')
    if (options.threads && options.threads > 1) this.send(`setoption name Threads value ${options.threads}`)
    this.send(`setoption name Hash value ${options.hashMb ?? 64}`)
    await this.sendAndWait(['isready'], (l) => l === 'readyok')
  }

  newGame(): Promise<void> {
    return this.enqueue(async () => {
      await this.sendAndWait(['ucinewgame', 'isready'], (l) => l === 'readyok')
    })
  }

  stop() {
    this.send('stop')
  }

  analyse(fen: string, depth: number, multipv: number): Promise<EngineLine[]> {
    return this.enqueue(async () => {
      if (multipv !== this.currentMultiPv) {
        this.send(`setoption name MultiPV value ${multipv}`)
        this.currentMultiPv = multipv
      }
      const lines = new Map<number, EngineLine>()
      this.infoListener = (line) => {
        const parsed = parseInfo(line)
        if (parsed) lines.set(parsed.multipv, parsed)
      }
      await this.sendAndWait([`position fen ${fen}`, `go depth ${depth}`], (l) => l.startsWith('bestmove'))
      this.infoListener = null
      return [...lines.values()].sort((a, b) => a.multipv - b.multipv)
    })
  }

  private enqueue<T>(job: () => Promise<T>): Promise<T> {
    const next = this.queue.then(job, job)
    this.queue = next.catch(() => undefined)
    return next
  }
}

/** Parses "info depth 16 ... multipv 1 score cp 34 ... pv e2e4 e7e5". Returns null for other info lines. */
export function parseInfo(line: string): EngineLine | null {
  const t = line.split(' ')
  if (t[0] !== 'info') return null
  let depth = 0
  let multipv = 1
  let score: Score | null = null
  let pv: string[] = []
  let bound = false
  for (let i = 1; i < t.length; i++) {
    switch (t[i]) {
      case 'depth':
        depth = Number(t[++i])
        break
      case 'multipv':
        multipv = Number(t[++i])
        break
      case 'score': {
        const kind = t[++i]
        const value = Number(t[++i])
        if (kind === 'cp' || kind === 'mate') score = { kind, value }
        break
      }
      case 'lowerbound':
      case 'upperbound':
        bound = true
        break
      case 'pv':
        pv = t.slice(i + 1)
        i = t.length
        break
    }
  }
  if (!score || pv.length === 0 || bound) return null
  return { depth, multipv, score, pv }
}
