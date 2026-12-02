import { LABEL_ORDER, LABELS } from '../analysis/labels'
import type { GameReview, SideSummary } from '../analysis/types'
import { LabelIcon } from './LabelIcon'

export function Summary({ review, onStart }: { review: GameReview; onStart: () => void }) {
  const { white, black } = review
  return (
    <div className="panel summary">
      <h2>Partigjennomgang</h2>
      {review.opening && <p className="opening">{review.opening}</p>}

      <div className="players">
        <PlayerCard side={white} color="white" />
        <PlayerCard side={black} color="black" />
      </div>

      <table className="counts">
        <tbody>
          {LABEL_ORDER.map((k) => (
            <tr key={k} className={white.counts[k] + black.counts[k] === 0 ? 'zero' : ''}>
              <td className="num">{white.counts[k]}</td>
              <td className="lbl">
                <LabelIcon label={k} size={18} />
                <span style={{ color: LABELS[k].color }}>{LABELS[k].name}</span>
              </td>
              <td className="num">{black.counts[k]}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <button className="primary wide" onClick={onStart}>
        Start gjennomgang
      </button>
      <p className="muted small">Analysert med Stockfish, dybde {review.depth}.</p>
    </div>
  )
}

function PlayerCard({ side, color }: { side: SideSummary; color: 'white' | 'black' }) {
  return (
    <div className="player-card">
      <div className="player-name">
        <span className={`dot ${color}`} /> {side.name}
        {side.rating && <span className="muted"> ({side.rating})</span>}
      </div>
      <div className="stat">
        <span className="stat-value">{side.accuracy.toFixed(1)}</span>
        <span className="stat-label">Nøyaktighet</span>
      </div>
      <div className="stat">
        <span className="stat-value">
          {side.estimatedRating}
          {!side.reliable && <span className="uncertain" title="For få egne trekk til et sikkert anslag">?</span>}
        </span>
        <span className="stat-label">Spilte som</span>
      </div>
    </div>
  )
}
