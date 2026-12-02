import { useEffect, useRef } from 'react'
import { LABELS } from '../analysis/labels'
import type { MoveReview } from '../analysis/types'

/** Moves that are worth an icon in the list (others just get a coloured dot on hover). */
const SHOW_ICON = new Set(['brilliant', 'great', 'book', 'inaccuracy', 'mistake', 'miss', 'blunder', 'best'])

export function MoveList({ moves, ply, onSelect }: { moves: MoveReview[]; ply: number; onSelect: (ply: number) => void }) {
  const activeRef = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    activeRef.current?.scrollIntoView({ block: 'nearest' })
  }, [ply])

  const rows: { num: number; white?: MoveReview; black?: MoveReview }[] = []
  for (const m of moves) {
    if (m.color === 'w' || rows.length === 0) rows.push({ num: m.moveNumber })
    rows[rows.length - 1][m.color === 'w' ? 'white' : 'black'] = m
  }

  const cell = (m?: MoveReview) =>
    m ? (
      <button ref={m.ply === ply ? activeRef : undefined} className={m.ply === ply ? 'mv active' : 'mv'} onClick={() => onSelect(m.ply)}>
        {SHOW_ICON.has(m.label) && (
          <span className="mv-icon" style={{ color: LABELS[m.label].color }}>
            {LABELS[m.label].symbol}
          </span>
        )}
        {m.san}
      </button>
    ) : (
      <span />
    )

  return (
    <div className="move-list">
      {rows.map((r) => (
        <div className="mv-row" key={r.num}>
          <span className="mv-num">{r.num}.</span>
          {cell(r.white)}
          {cell(r.black)}
        </div>
      ))}
    </div>
  )
}
