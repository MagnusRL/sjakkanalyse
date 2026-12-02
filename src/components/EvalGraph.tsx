import { LABELS } from '../analysis/labels'
import type { GameReview } from '../analysis/types'

const W = 600
const H = 90
const MARK = new Set(['brilliant', 'great', 'mistake', 'miss', 'blunder'])

/** White's winning chances over the game. Click to jump to a move. */
export function EvalGraph({ review, ply, onSelect }: { review: GameReview; ply: number; onSelect: (ply: number) => void }) {
  const n = review.positions.length - 1
  const x = (i: number) => (n === 0 ? 0 : (i / n) * W)
  const y = (win: number) => H - (win / 100) * H
  const pts = review.positions.map((p, i) => `${x(i)},${y(p.whiteWin)}`).join(' ')
  const area = `0,${H} ${pts} ${W},${H}`

  return (
    <svg
      className="eval-graph"
      viewBox={`0 0 ${W} ${H}`}
      preserveAspectRatio="none"
      onClick={(e) => {
        const rect = (e.currentTarget as SVGSVGElement).getBoundingClientRect()
        const i = Math.round(((e.clientX - rect.left) / rect.width) * n)
        onSelect(Math.max(0, Math.min(n, i)))
      }}
    >
      <rect x={0} y={0} width={W} height={H} fill="#2b2f37" />
      <polygon points={area} fill="#e9e6dd" />
      <line x1={0} x2={W} y1={H / 2} y2={H / 2} stroke="#888" strokeWidth={0.5} strokeDasharray="3 3" />
      <line x1={x(ply)} x2={x(ply)} y1={0} y2={H} stroke="#f0b429" strokeWidth={2} vectorEffect="non-scaling-stroke" />
      {review.moves
        .filter((m) => MARK.has(m.label))
        .map((m) => (
          <circle
            key={m.ply}
            cx={x(m.ply)}
            cy={y(review.positions[m.ply].whiteWin)}
            r={4}
            fill={LABELS[m.label].color}
            stroke="#111"
            strokeWidth={1}
            vectorEffect="non-scaling-stroke"
          />
        ))}
    </svg>
  )
}
