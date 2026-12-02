import { LABELS, type LabelKey } from '../analysis/labels'

export function LabelIcon({ label, size = 20 }: { label: LabelKey; size?: number }) {
  const info = LABELS[label]
  return (
    <span
      className="label-icon"
      title={info.name}
      style={{ background: info.color, width: size, height: size, fontSize: size * 0.55 }}
    >
      {info.symbol}
    </span>
  )
}
