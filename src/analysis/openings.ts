import { positionKey } from './hash'

export interface OpeningBook {
  has(fen: string): boolean
  name(fen: string): string | undefined
}

let bookPromise: Promise<OpeningBook> | null = null

/** Lazy-loads the opening book (≈130 KB gzipped) the first time it's needed. */
export function loadOpeningBook(): Promise<OpeningBook> {
  if (!bookPromise) {
    bookPromise = import('../data/openings.json').then((mod) => {
      const data = (mod.default ?? mod) as { book: string[]; names: Record<string, string> }
      const set = new Set(data.book)
      return {
        has: (fen) => set.has(positionKey(fen)),
        name: (fen) => data.names[positionKey(fen)],
      }
    })
  }
  return bookPromise
}
