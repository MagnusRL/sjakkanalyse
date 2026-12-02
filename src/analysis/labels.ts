export type LabelKey =
  | 'brilliant'
  | 'great'
  | 'best'
  | 'excellent'
  | 'good'
  | 'book'
  | 'forced'
  | 'inaccuracy'
  | 'mistake'
  | 'miss'
  | 'blunder'

export interface LabelInfo {
  name: string
  symbol: string
  color: string
}

/** Display order = order used in the summary table. */
export const LABELS: Record<LabelKey, LabelInfo> = {
  brilliant: { name: 'Briljant', symbol: '!!', color: '#26c2a3' },
  great: { name: 'Flott trekk', symbol: '!', color: '#5c8bd6' },
  best: { name: 'Beste', symbol: '★', color: '#7bb342' },
  excellent: { name: 'Utmerket', symbol: '✓', color: '#98bc4b' },
  good: { name: 'Bra', symbol: '•', color: '#9aa88f' },
  book: { name: 'Bok', symbol: '≡', color: '#b08d68' },
  forced: { name: 'Tvunget', symbol: '→', color: '#8a8a8a' },
  inaccuracy: { name: 'Unøyaktig', symbol: '?!', color: '#e6b83a' },
  mistake: { name: 'Feil', symbol: '?', color: '#e5853c' },
  miss: { name: 'Bom', symbol: '✕', color: '#e0607e' },
  blunder: { name: 'Bukk', symbol: '??', color: '#d63c3c' },
}

export const LABEL_ORDER = Object.keys(LABELS) as LabelKey[]
