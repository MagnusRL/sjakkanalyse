/** A game in a list of recent games, from either site. */
export interface GameSummary {
  id: string
  pgn: string
  white: string
  black: string
  whiteRating?: number
  blackRating?: number
  /** "1-0", "0-1", "½-½" */
  result: string
  date: Date
  speed: string
  source: 'chess.com' | 'lichess'
}

const MAX_GAMES = 25

/**
 * Chess.com Published-Data API (no key needed).
 * https://www.chess.com/news/view/published-data-api
 * Reads the newest monthly archives until we have enough games.
 */
export async function fetchChessComGames(username: string): Promise<GameSummary[]> {
  const user = username.trim().toLowerCase()
  const res = await fetch(`https://api.chess.com/pub/player/${encodeURIComponent(user)}/games/archives`)
  if (res.status === 404) throw new Error(`Fant ingen Chess.com-bruker med navnet «${username}».`)
  if (!res.ok) throw new Error(`Chess.com svarte med feil ${res.status}.`)
  const { archives } = (await res.json()) as { archives: string[] }

  const games: GameSummary[] = []
  for (const url of [...archives].reverse()) {
    const r = await fetch(url)
    if (!r.ok) break
    const data = (await r.json()) as { games: ChessComGame[] }
    for (const g of [...data.games].reverse()) {
      if (g.rules !== 'chess' || !g.pgn) continue
      games.push({
        id: g.url,
        pgn: g.pgn,
        white: g.white.username,
        black: g.black.username,
        whiteRating: g.white.rating,
        blackRating: g.black.rating,
        result: chessComResult(g),
        date: new Date(g.end_time * 1000),
        speed: g.time_class,
        source: 'chess.com',
      })
      if (games.length >= MAX_GAMES) return games
    }
  }
  return games
}

interface ChessComGame {
  url: string
  pgn?: string
  end_time: number
  time_class: string
  rules: string
  white: { username: string; rating: number; result: string }
  black: { username: string; rating: number; result: string }
}

function chessComResult(g: ChessComGame) {
  if (g.white.result === 'win') return '1-0'
  if (g.black.result === 'win') return '0-1'
  return '½-½'
}

/**
 * Lichess API: https://lichess.org/api#tag/Games/operation/apiGamesUser
 * Streams NDJSON, one game per line.
 */
export async function fetchLichessGames(username: string): Promise<GameSummary[]> {
  const user = username.trim()
  const url = `https://lichess.org/api/games/user/${encodeURIComponent(user)}?max=${MAX_GAMES}&pgnInJson=true&clocks=false&evals=false&opening=true`
  const res = await fetch(url, { headers: { Accept: 'application/x-ndjson' } })
  if (res.status === 404) throw new Error(`Fant ingen Lichess-bruker med navnet «${username}».`)
  if (!res.ok) throw new Error(`Lichess svarte med feil ${res.status}.`)
  const text = await res.text()
  return text
    .split('\n')
    .filter(Boolean)
    .map((line) => JSON.parse(line) as LichessGame)
    .filter((g) => g.variant === 'standard' && g.pgn)
    .map((g) => ({
      id: g.id,
      pgn: g.pgn,
      white: g.players.white.user?.name ?? 'Anonym',
      black: g.players.black.user?.name ?? 'Anonym',
      whiteRating: g.players.white.rating,
      blackRating: g.players.black.rating,
      result: g.winner === 'white' ? '1-0' : g.winner === 'black' ? '0-1' : '½-½',
      date: new Date(g.createdAt),
      speed: g.speed,
      source: 'lichess' as const,
    }))
}

interface LichessPlayer {
  user?: { name: string }
  rating?: number
}

interface LichessGame {
  id: string
  pgn: string
  variant: string
  speed: string
  createdAt: number
  winner?: 'white' | 'black'
  players: { white: LichessPlayer; black: LichessPlayer }
}
