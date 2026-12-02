import { LABELS } from '../analysis/labels'
import type { MoveReview } from '../analysis/types'
import { LabelIcon } from './LabelIcon'

export type LineKind = 'best' | 'reply'
export interface LinePreview {
  line: LineKind
  /** -1 = the starting position of the line, 0 = after its first move, … */
  index: number
}

interface Props {
  move: MoveReview | null
  preview: LinePreview | null
  playing: boolean
  onPreview: (p: LinePreview) => void
  onPlay: (line: LineKind) => void
}

const ERRORS = ['inaccuracy', 'mistake', 'miss', 'blunder']

/** Explains the current move in plain Norwegian and lets you play out the engine's lines. */
export function CoachPanel({ move, preview, playing, onPreview, onPlay }: Props) {
  if (!move) {
    return (
      <div className="panel coach">
        <p className="coach-text">Startstillingen. Bruk pilene eller klikk på et trekk for å gå gjennom partiet.</p>
      </div>
    )
  }
  const info = LABELS[move.label]
  const playedBest = move.bestUci === move.uci
  const theory = move.label === 'book' || move.label === 'forced'
  const isError = ERRORS.includes(move.label)

  return (
    <div className="panel coach">
      <div className="coach-head">
        <LabelIcon label={move.label} size={28} />
        <div>
          <div className="coach-title" style={{ color: info.color }}>
            {move.moveNumber}
            {move.color === 'w' ? '.' : '…'} {move.san} er {describe(move)}
          </div>
          <div className="muted small">
            Vinnersjanse {Math.round(move.winBefore)}% → {Math.round(move.winAfter)}%
          </div>
        </div>
      </div>

      <p className="coach-text">{explain(move)}</p>

      {!playedBest && !theory && move.bestSan && move.bestLine.length > 0 && (
        <Line
          kind="best"
          title={`Beste var ${move.bestSan}`}
          moves={move.bestLine}
          startPly={move.ply}
          evalText={move.bestLineEval}
          outcome={move.bestLineOutcome}
          preview={preview}
          playing={playing}
          onPreview={onPreview}
          onPlay={onPlay}
        />
      )}
      {!theory && move.replyLine.length > 0 && (
        <Line
          kind="reply"
          title={isError ? 'Hva motstanderen kan gjøre nå' : 'Fortsettelsen'}
          moves={move.replyLine}
          startPly={move.ply + 1}
          evalText={move.replyLineEval}
          outcome={move.replyLineOutcome}
          preview={preview}
          playing={playing}
          onPreview={onPreview}
          onPlay={onPlay}
        />
      )}
    </div>
  )
}

function Line(props: {
  kind: LineKind
  title: string
  moves: string[]
  startPly: number
  evalText?: string
  outcome?: string
  preview: LinePreview | null
  playing: boolean
  onPreview: (p: LinePreview) => void
  onPlay: (line: LineKind) => void
}) {
  const active = props.preview?.line === props.kind
  const index = active ? props.preview!.index : null
  return (
    <div className={active ? 'line active' : 'line'}>
      <div className="line-head">
        <span className="line-title">{props.title}</span>
        {props.evalText && <span className="line-eval">{props.evalText}</span>}
      </div>
      {props.outcome && <p className="line-outcome">{props.outcome}</p>}
      <div className="line-moves">
        {props.moves.map((san, k) => {
          const ply = props.startPly + k
          const isWhite = ply % 2 === 1
          const num = Math.ceil(ply / 2)
          return (
            <button
              key={k}
              className={index === k ? 'line-move active' : 'line-move'}
              onClick={() => props.onPreview({ line: props.kind, index: k })}
            >
              {isWhite ? `${num}. ` : k === 0 ? `${num}… ` : ''}
              {san}
            </button>
          )
        })}
      </div>
      <div className="line-controls">
        <button className="ghost small-btn" onClick={() => props.onPlay(props.kind)}>
          {active && props.playing ? '⏸ Pause' : '▶ Spill av linjen'}
        </button>
        {active && (
          <span className="muted small">
            {index === -1 ? 'Startstilling' : `Trekk ${index! + 1} av ${props.moves.length}`} · ← → for å bla
          </span>
        )}
      </div>
    </div>
  )
}

function describe(m: MoveReview): string {
  switch (m.label) {
    case 'brilliant':
      return 'briljant!'
    case 'great':
      return 'et flott trekk!'
    case 'best':
      return 'det beste trekket.'
    case 'excellent':
      return 'utmerket.'
    case 'good':
      return 'et bra trekk.'
    case 'book':
      return 'et teoritrekk.'
    case 'forced':
      return 'tvunget.'
    case 'inaccuracy':
      return 'unøyaktig.'
    case 'mistake':
      return 'en feil.'
    case 'miss':
      return 'en bom.'
    case 'blunder':
      return 'en bukk.'
  }
}

function explain(m: MoveReview): string {
  switch (m.label) {
    case 'brilliant':
      return 'Du ofret materiale, og motstanderen kan ikke dra nytte av det. Sterkt sett!'
    case 'great':
      return 'Dette var det eneste trekket som holdt stillingen. Alle andre trekk var klart dårligere.'
    case 'best':
      return 'Motoren ville spilt akkurat det samme.'
    case 'excellent':
      return 'Nesten like godt som motorens førstevalg.'
    case 'good':
      return 'Et greit trekk, men det fantes noe bedre.'
    case 'book':
      return m.opening ? `Kjent åpningsteori: ${m.opening}.` : 'Kjent åpningsteori.'
    case 'forced':
      return 'Det var det eneste lovlige trekket.'
    case 'inaccuracy':
      return 'Ikke en stor feil, men du ga bort litt av stillingen.'
    case 'mistake':
      return 'Dette svekket stillingen merkbart. Spill av linjene under for å se hvorfor.'
    case 'miss':
      return 'Motstanderen hadde nettopp gjort en feil, men du utnyttet den ikke. Se hva du kunne ha gjort.'
    case 'blunder':
      return 'Dette endret partiet kraftig. Spill av linjene under for å se hva som går galt.'
  }
}
