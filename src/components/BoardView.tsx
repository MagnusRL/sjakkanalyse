import type { CSSProperties } from 'react'
import { Chessboard, type Arrow } from 'react-chessboard'
import { LABELS, type LabelKey } from '../analysis/labels'

interface Props {
  fen: string
  orientation: 'white' | 'black'
  /** Highlight the last move and put a label badge on its target square */
  lastMove?: { from: string; to: string; label?: LabelKey }
  arrows?: Arrow[]
  /** White's winning chances 0–100, for the eval bar */
  whiteWin: number
  evalText: string
}

export function BoardView({ fen, orientation, lastMove, arrows = [], whiteWin, evalText }: Props) {
  const color = lastMove?.label ? LABELS[lastMove.label].color : '#f5d76e'
  const highlight: CSSProperties = { background: hexToRgba(color, 0.45) }
  const squareStyles: Record<string, CSSProperties> = lastMove
    ? { [lastMove.from]: highlight, [lastMove.to]: highlight }
    : {}

  const whiteOnBottom = orientation === 'white'
  const whiteHeight = Math.max(3, Math.min(97, whiteWin))

  return (
    <div className="board-wrap">
      <div className={`eval-bar ${whiteOnBottom ? '' : 'flipped'}`} title={evalText}>
        <div className="eval-white" style={{ height: `${whiteHeight}%` }} />
        <span className={`eval-text ${whiteWin >= 50 ? 'on-white' : 'on-black'}`}>{evalText}</span>
      </div>
      <div className="board">
        <Chessboard
          options={{
            position: fen,
            boardOrientation: orientation,
            allowDragging: false,
            allowDrawingArrows: true,
            arrows,
            animationDurationInMs: 150,
            lightSquareStyle: { backgroundColor: '#e4e1d6' },
            darkSquareStyle: { backgroundColor: '#8b9da8' },
            squareRenderer: ({ square, children }) => (
              <div style={{ width: '100%', height: '100%', position: 'relative', ...squareStyles[square] }}>
                {children}
                {lastMove?.label && square === lastMove.to && (
                  <span className="square-badge" style={{ background: LABELS[lastMove.label].color }}>
                    {LABELS[lastMove.label].symbol}
                  </span>
                )}
              </div>
            ),
          }}
        />
      </div>
    </div>
  )
}

function hexToRgba(hex: string, alpha: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}
