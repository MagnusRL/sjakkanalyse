import { useState } from 'react'
import { fetchChessComGames, fetchLichessGames, type GameSummary } from '../import/games'

type Tab = 'pgn' | 'chess.com' | 'lichess'

const SAMPLE_PGN = `[Event "Paris"]
[White "Paul Morphy"]
[Black "Duke Karl / Count Isouard"]
[Result "1-0"]

1. e4 e5 2. Nf3 d6 3. d4 Bg4 4. dxe5 Bxf3 5. Qxf3 dxe5 6. Bc4 Nf6 7. Qb3 Qe7
8. Nc3 c6 9. Bg5 b5 10. Nxb5 cxb5 11. Bxb5+ Nbd7 12. O-O-O Rd8 13. Rxd7 Rxd7
14. Rd1 Qe6 15. Bxd7+ Nxd7 16. Qb8+ Nxb8 17. Rd8# 1-0`

export function ImportPanel({ onLoad }: { onLoad: (pgn: string, myName?: string) => void }) {
  const [tab, setTab] = useState<Tab>(() => (localStorageGet('sjakk:tab') as Tab) ?? 'pgn')
  const [pgn, setPgn] = useState('')
  const [username, setUsername] = useState(() => localStorageGet(`sjakk:user:${tab}`) ?? '')
  const [games, setGames] = useState<GameSummary[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const switchTab = (t: Tab) => {
    setTab(t)
    setGames(null)
    setError(null)
    setUsername(localStorageGet(`sjakk:user:${t}`) ?? '')
    localStorageSet('sjakk:tab', t)
  }

  const search = async () => {
    if (!username.trim()) return
    setLoading(true)
    setError(null)
    setGames(null)
    try {
      const list = tab === 'chess.com' ? await fetchChessComGames(username) : await fetchLichessGames(username)
      if (list.length === 0) setError('Fant ingen partier.')
      setGames(list)
      localStorageSet(`sjakk:user:${tab}`, username.trim())
    } catch (e) {
      setError((e as Error).message || 'Noe gikk galt.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="panel import-panel">
      <h2>Importer parti</h2>
      <div className="tabs">
        {(['pgn', 'chess.com', 'lichess'] as Tab[]).map((t) => (
          <button key={t} className={t === tab ? 'tab active' : 'tab'} onClick={() => switchTab(t)}>
            {t === 'pgn' ? 'PGN' : t === 'chess.com' ? 'Chess.com' : 'Lichess'}
          </button>
        ))}
      </div>

      {tab === 'pgn' ? (
        <>
          <textarea
            className="pgn-input"
            placeholder="Lim inn PGN her…"
            value={pgn}
            onChange={(e) => setPgn(e.target.value)}
            spellCheck={false}
          />
          <div className="row">
            <button className="primary" disabled={!pgn.trim()} onClick={() => onLoad(pgn)}>
              Last inn
            </button>
            <button className="ghost" onClick={() => setPgn(SAMPLE_PGN)}>
              Prøv et eksempelparti
            </button>
          </div>
        </>
      ) : (
        <>
          <form
            className="row"
            onSubmit={(e) => {
              e.preventDefault()
              search()
            }}
          >
            <input
              className="text-input"
              placeholder={`Brukernavn på ${tab === 'chess.com' ? 'Chess.com' : 'Lichess'}`}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
            <button className="primary" disabled={loading || !username.trim()}>
              {loading ? 'Henter…' : 'Hent partier'}
            </button>
          </form>
          {games && games.length > 0 && (
            <ul className="game-list">
              {games.map((g) => (
                <li key={g.id}>
                  <button onClick={() => onLoad(g.pgn, username.trim())}>
                    <span className="gl-players">
                      <span className="dot white" /> {g.white} {g.whiteRating ? `(${g.whiteRating})` : ''}
                      <br />
                      <span className="dot black" /> {g.black} {g.blackRating ? `(${g.blackRating})` : ''}
                    </span>
                    <span className="gl-meta">
                      <strong>{g.result}</strong>
                      <span>
                        {g.speed} · {g.date.toLocaleDateString('nb-NO')}
                      </span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      {error && <p className="error">{error}</p>}
    </div>
  )
}

function localStorageGet(key: string): string | null {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function localStorageSet(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* storage unavailable – ignore */
  }
}
