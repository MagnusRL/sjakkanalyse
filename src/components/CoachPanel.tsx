import { LABELS } from '../analysis/labels'
import type { MoveReview } from '../analysis/types'
import { LabelIcon } from './LabelIcon'

interface Props {
  move: MoveReview | null
  /** Index of the move in the best line currently previewed on the board, or null */
  previewIndex: number | null
  onPreview: (line: 'best' | 'reply', index: number) => void
  previewLine: 'best' | 'reply' | null
}

/** Explains the current move in plain Norwegian and shows the engine's idea. */
export function CoachPanel({ move, previewIndex, previewLine, onPreview }: Props) {
  if (!move) {
    return (
      <div className="panel coach">
        <p className="coach-text">Startstillingen. Bruk pilene eller klikk på et trekk for å gå gjennom partiet.</p>
      </div>
    )
  }
  const info = LABELS[move.label]
  const playedBest = move.bestUci === move.uci
  const showBest = !playedBest && move.bestSan && !['book', 'forced'].includes(move.label)
  const showReply = ['inaccuracy', 'mistake', 'miss', 'blunder'].includes(move.label) && move.replyLine.length > 0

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

      {showBest && (
        <Line
          title={`Beste var ${move.bestSan}`}
          moves={move.bestLine}
          startPly={move.ply}
          active={previewLine === 'best' ? previewIndex : null}
          onClick={(k) => onPreview('best', k)}
        />
      )}
      {showReply && (
        <Line
          title="Motstanderens beste svar"
          moves={move.replyLine}
          startPly={move.ply + 1}
          active={previewLine === 'reply' ? previewIndex : null}
          onClick={(k) => onPreview('reply', k)}
        />
      )}
    </div>
  )
}

function Line(props: {
  title: string
  moves: string[]
  startPly: number
  active: number | null
  onClick: (k: number) => void
}) {
  return (
    <div className="line">
      <div className="line-title">{props.title}</div>
      <div className="line-moves">
        {props.moves.map((san, k) => {
          const ply = props.startPly + k
          const isWhite = ply % 2 === 1
          const num = Math.ceil(ply / 2)
          return (
            <button key={k} className={props.active === k ? 'line-move active' : 'line-move'} onClick={() => props.onClick(k)}>
              {isWhite ? `${num}. ` : k === 0 ? `${num}… ` : ''}
              {san}
            </button>
          )
        })}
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
      return 'Et greit trekk, men det fantes noe litt bedre.'
    case 'book':
      return m.opening ? `Kjent åpningsteori: ${m.opening}.` : 'Kjent åpningsteori.'
    case 'forced':
      return 'Det var det eneste lovlige trekket.'
    case 'inaccuracy':
      return 'Ikke en stor feil, men du ga bort litt av stillingen.'
    case 'mistake':
      return 'Dette svekket stillingen din merkbart.'
    case 'miss':
      return 'Motstanderen hadde nettopp gjort en feil, men du utnyttet den ikke.'
    case 'blunder':
      return 'Dette endret partiet kraftig i motstanderens favør.'
  }
}
