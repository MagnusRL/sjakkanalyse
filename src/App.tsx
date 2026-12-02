import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Chess } from 'chess.js'
import type { Arrow } from 'react-chessboard'
import { analyseGame, parseGame } from './analysis/analyseGame'
import { loadOpeningBook } from './analysis/openings'
import type { GameReview } from './analysis/types'
import { getEngine } from './engine/browserEngine'
import { BoardView } from './components/BoardView'
import { CoachPanel, type LineKind, type LinePreview } from './components/CoachPanel'
import { EvalGraph } from './components/EvalGraph'
import { ImportPanel } from './components/ImportPanel'
import { MoveList } from './components/MoveList'
import { Summary } from './components/Summary'

type Phase = 'import' | 'ready' | 'analysing' | 'summary' | 'review'

const START_FEN = new Chess().fen()
const DEPTHS = [14, 16, 18]

export default function App() {
  const [phase, setPhase] = useState<Phase>('import')
  const [pgn, setPgn] = useState('')
  const [headers, setHeaders] = useState<Record<string, string>>({})
  const [startFen, setStartFen] = useState(START_FEN)
  const [orientation, setOrientation] = useState<'white' | 'black'>('white')
  const [depth, setDepth] = useState(16)
  const [progress, setProgress] = useState({ done: 0, total: 0 })
  const [engineInfo, setEngineInfo] = useState('')
  const [review, setReview] = useState<GameReview | null>(null)
  const [ply, setPly] = useState(0)
  const [preview, setPreview] = useState<LinePreview | null>(null)
  const [playing, setPlaying] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  // Start loading the engine in the background as soon as the app opens
  useEffect(() => {
    getEngine()
      .then(({ flavor }) => setEngineInfo(flavor))
      .catch(() => setEngineInfo('motoren kunne ikke startes'))
  }, [])

  const loadGame = (text: string, myName?: string) => {
    try {
      const game = parseGame(text)
      const h = game.getHeaders()
      setPgn(text)
      setHeaders(h)
      setStartFen(game.history({ verbose: true })[0].before)
      setOrientation(myName && h.Black?.toLowerCase() === myName.toLowerCase() ? 'black' : 'white')
      setReview(null)
      setError(null)
      setPhase('ready')
    } catch (e) {
      setError((e as Error).message)
    }
  }

  const runReview = async () => {
    const controller = new AbortController()
    abortRef.current = controller
    setPhase('analysing')
    setProgress({ done: 0, total: 0 })
    setError(null)
    try {
      const [{ engine }, book] = await Promise.all([getEngine(), loadOpeningBook()])
      const result = await analyseGame(pgn, engine, book, {
        depth,
        signal: controller.signal,
        onProgress: (done, total) => setProgress({ done, total }),
      })
      setReview(result)
      setPly(0)
      setPreview(null)
      setPhase('summary')
    } catch (e) {
      if ((e as Error).name === 'AbortError') setPhase('ready')
      else {
        setError((e as Error).message)
        setPhase('ready')
      }
    }
  }

  const cancel = async () => {
    abortRef.current?.abort()
    ;(await getEngine()).engine.stop()
  }

  const total = review ? review.moves.length : 0
  const goTo = useCallback(
    (p: number) => {
      setPreview(null)
      setPlaying(false)
      setPly(Math.max(0, Math.min(total, p)))
    },
    [total],
  )

  const move = review && ply > 0 ? review.moves[ply - 1] : null
  const lineMoves = (kind: LineKind) => (move ? (kind === 'best' ? move.bestLine : move.replyLine) : [])
  const previewLength = preview ? lineMoves(preview.line).length : 0

  /** Step inside the line being previewed (-1 = its starting position). */
  const stepLine = useCallback(
    (delta: number) => {
      setPreview((p) => (p ? { ...p, index: Math.max(-1, Math.min(previewLength - 1, p.index + delta)) } : p))
    },
    [previewLength],
  )

  const playLine = (kind: LineKind) => {
    if (preview?.line === kind && playing) {
      setPlaying(false)
      return
    }
    // Restart from the beginning unless we're paused somewhere in the middle of this line
    if (preview?.line !== kind || preview.index >= lineMoves(kind).length - 1) setPreview({ line: kind, index: -1 })
    setPlaying(true)
  }

  // Autoplay: one move every 0.9 s, stop at the end of the line
  useEffect(() => {
    if (!playing || !preview) return
    const atEnd = preview.index >= previewLength - 1
    const t = setTimeout(() => (atEnd ? setPlaying(false) : stepLine(1)), preview.index === -1 ? 600 : 900)
    return () => clearTimeout(t)
  }, [playing, preview, previewLength, stepLine])

  // Keyboard navigation: arrows move through the line when one is open, otherwise through the game
  useEffect(() => {
    if (phase !== 'review') return
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).tagName === 'TEXTAREA' || (e.target as HTMLElement).tagName === 'INPUT') return
      if (preview) {
        if (e.key === 'ArrowLeft') stepLine(-1)
        else if (e.key === 'ArrowRight') stepLine(1)
        else if (e.key === 'Escape') {
          setPreview(null)
          setPlaying(false)
        } else return
        setPlaying(false)
      } else if (e.key === 'ArrowLeft') goTo(ply - 1)
      else if (e.key === 'ArrowRight') goTo(ply + 1)
      else if (e.key === 'Home') goTo(0)
      else if (e.key === 'End') goTo(total)
      else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [phase, ply, total, goTo, preview, stepLine])

  // What the board shows: the game position, or a position inside an engine line
  const board = useMemo(() => {
    if (!review) {
      return { fen: startFen, whiteWin: 50, evalText: '0.0', arrows: [] as Arrow[], lastMove: undefined }
    }
    const pos = review.positions[ply]
    if (preview && move) {
      const line = preview.line === 'best' ? move.bestLine : move.replyLine
      const c = new Chess(preview.line === 'best' ? move.fenBefore : move.fenAfter)
      let last: { from: string; to: string } | undefined
      for (const san of line.slice(0, preview.index + 1)) last = c.move(san)
      // Arrow showing the next move of the line
      const arrows: Arrow[] = []
      const next = line[preview.index + 1]
      if (next) {
        const peek = new Chess(c.fen()).move(next)
        arrows.push({ startSquare: peek.from, endSquare: peek.to, color: 'rgba(92,139,214,0.85)' })
      }
      // A line keeps the evaluation it started with (that's what best play means)
      const lineWin = preview.line === 'best' ? review.positions[ply - 1].whiteWin : pos.whiteWin
      const lineEval = (preview.line === 'best' ? move.bestLineEval : move.replyLineEval) ?? pos.display
      return { fen: c.fen(), whiteWin: lineWin, evalText: lineEval, arrows, lastMove: last }
    }
    const arrows: Arrow[] = []
    if (move?.bestUci && move.bestUci !== move.uci && !['book', 'forced'].includes(move.label)) {
      arrows.push({ startSquare: move.bestUci.slice(0, 2), endSquare: move.bestUci.slice(2, 4), color: 'rgba(123,179,66,0.85)' })
    }
    return {
      fen: pos.fen,
      whiteWin: pos.whiteWin,
      evalText: pos.display,
      arrows,
      lastMove: move ? { from: move.from, to: move.to, label: move.label } : undefined,
    }
  }, [review, ply, preview, move, startFen])

  const lineBanner =
    preview && move
      ? `${preview.line === 'best' ? `Alternativ linje: ${move.bestSan} i stedet for ${move.san}` : `Linje etter ${move.san}`} — ${
          preview.index === -1 ? 'startstilling' : `trekk ${preview.index + 1} av ${previewLength}`
        }`
      : null

  const title = headers.White ? `${headers.White} – ${headers.Black}` : 'Parti'

  return (
    <div className="app">
      <header className="topbar">
        <button className="brand" onClick={() => setPhase('import')}>
          <span className="brand-mark">♞</span> Sjakkanalyse
        </button>
        <span className="muted small">{engineInfo && `Stockfish 19 (${engineInfo})`}</span>
      </header>

      <main className="layout">
        <section className="left">
          <PlayerStrip name={orientation === 'white' ? headers.Black : headers.White} elo={orientation === 'white' ? headers.BlackElo : headers.WhiteElo} />
          {lineBanner && (
            <div className="line-banner">
              <span>{lineBanner}</span>
              <button
                onClick={() => {
                  setPreview(null)
                  setPlaying(false)
                }}
              >
                Tilbake til partiet ✕
              </button>
            </div>
          )}
          <BoardView
            fen={board.fen}
            orientation={orientation}
            lastMove={board.lastMove}
            arrows={board.arrows}
            whiteWin={board.whiteWin}
            evalText={board.evalText}
          />
          <PlayerStrip name={orientation === 'white' ? headers.White : headers.Black} elo={orientation === 'white' ? headers.WhiteElo : headers.BlackElo} />
        </section>

        <section className="right">
          {phase === 'import' && <ImportPanel onLoad={loadGame} />}

          {phase === 'ready' && (
            <div className="panel">
              <h2>{title}</h2>
              <p className="muted">
                {[headers.Event, headers.Date, headers.Result].filter((s) => s && s !== '?' && !s.includes('??')).join(' · ')}
              </p>
              <label className="depth">
                Dybde
                <select value={depth} onChange={(e) => setDepth(Number(e.target.value))}>
                  {DEPTHS.map((d) => (
                    <option key={d} value={d}>
                      {d}
                      {d === 14 ? ' (rask)' : d === 18 ? ' (grundig)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <div className="row">
                <button className="primary wide" onClick={runReview}>
                  Gjennomgå parti
                </button>
              </div>
              <div className="row">
                <button className="ghost" onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))}>
                  Snu brettet
                </button>
                <button className="ghost" onClick={() => setPhase('import')}>
                  Velg et annet parti
                </button>
              </div>
            </div>
          )}

          {phase === 'analysing' && (
            <div className="panel">
              <h2>Analyserer…</h2>
              <div className="progress">
                <div className="progress-bar" style={{ width: `${progress.total ? (progress.done / progress.total) * 100 : 0}%` }} />
              </div>
              <p className="muted">
                {progress.total ? `Stilling ${progress.done} av ${progress.total}` : 'Starter motoren…'}
              </p>
              <button className="ghost" onClick={cancel}>
                Avbryt
              </button>
            </div>
          )}

          {phase === 'summary' && review && (
            <Summary
              review={review}
              onStart={() => {
                setPhase('review')
                goTo(1)
              }}
            />
          )}

          {phase === 'review' && review && (
            <>
              <CoachPanel
                move={move}
                preview={preview}
                playing={playing}
                onPreview={(p) => {
                  setPlaying(false)
                  setPreview(p)
                }}
                onPlay={playLine}
              />
              <div className="panel tight">
                <EvalGraph review={review} ply={ply} onSelect={goTo} />
                <MoveList moves={review.moves} ply={ply} onSelect={goTo} />
                <div className="nav">
                  <button onClick={() => goTo(0)} title="Start (Home)">⏮</button>
                  <button onClick={() => goTo(ply - 1)} title="Forrige (←)">◀</button>
                  <button onClick={() => goTo(ply + 1)} title="Neste (→)">▶</button>
                  <button onClick={() => goTo(total)} title="Slutt (End)">⏭</button>
                  <button onClick={() => setOrientation((o) => (o === 'white' ? 'black' : 'white'))} title="Snu brettet">
                    ⇅
                  </button>
                </div>
                <button className="ghost wide" onClick={() => setPhase('summary')}>
                  Oversikt
                </button>
              </div>
            </>
          )}

          {error && <p className="error">{error}</p>}
        </section>
      </main>

      <footer className="footer muted small">
        Bruker <a href="https://stockfishchess.org">Stockfish</a> (GPLv3) via{' '}
        <a href="https://github.com/nmrugg/stockfish.js">stockfish.js</a>. Åpningsdata fra{' '}
        <a href="https://github.com/lichess-org/chess-openings">lichess-org/chess-openings</a> (CC0).
      </footer>
    </div>
  )
}

function PlayerStrip({ name, elo }: { name?: string; elo?: string }) {
  return (
    <div className="player-strip">
      <span>{name || '—'}</span>
      {elo && elo !== '?' && <span className="muted">({elo})</span>}
    </div>
  )
}
