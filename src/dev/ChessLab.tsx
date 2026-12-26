import { useState } from 'react'
import { ChessBoard } from '../games/chess/Board'
import { fingerprint, freshLive, legalSteps, play, toPos, type Live } from '../games/chess/engine'
import '../styles/chess.css'

// Dev-only sandbox for the chess board (route: /dev/chess): play both sides, or jump to a tricky position.

const sq = (n: string) => 'abcdefgh'.indexOf(n[0]) + 8 * (8 - Number(n[1]))

/** Plays a line such as "e2e4 d7d5" from the start. */
export function playLine(line: string): Live {
  return line.split(' ').reduce<Live>((l, m) => play(l, l.turn, sq(m), sq(m.slice(2))) ?? l, freshLive(0))
}

const setup = (rows: string, castle = '-'): Live => {
  const live: Live = { ...freshLive(0), board: rows.replaceAll('/', '').replace(/\d/g, (d) => '.'.repeat(Number(d))), castle, seen: [] }
  return { ...live, seen: [fingerprint(toPos(live))] }
}

const TRAP = 'e2e4 d7d5 d2d4 d5e4 b1c3 b8c6 d4d5 c6e5 d1d4 e5g6 f1b5 c7c6 d5c6 d8d4 c6b7'

const SETUPS: Record<string, () => Live> = {
  castling: () => setup('r3k2r/pppppppp/8/8/8/8/PPPPPPPP/R3K2R', 'KQkq'),
  promotion: () => setup('3r3k/2P5/8/8/8/8/5PPP/6K1'),
  'en passant': () => playLine('e2e4 a7a6 e4e5 d7d5'),
  'discovered check': () => playLine(TRAP),
  'mate in one': () => playLine(`${TRAP} c8d7`),
}

export default function ChessLab() {
  const [live, setLive] = useState<Live>(() => freshLive(0))
  const [flipped, setFlipped] = useState(false)
  const btn = { fontSize: 14, padding: '8px 12px' }
  return (
    <main className="page">
      <div className="chm chm--room chm--lab" style={{ paddingTop: 24 }}>
        <p className="label">
          Board lab · turn {live.turn} · {legalSteps(live).length} moves · quiet {live.quiet}
          {live.result ? ` · ${live.result.how} ${live.result.winner}` : ''}
        </p>
        <div className="ch-stage">
          <ChessBoard live={live} myTurn={!live.result} flipped={flipped} onMove={(f, t, p) => setLive((l) => play(l, l.turn, f, t, p) ?? l)} />
        </div>
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10, justifyContent: 'center' }}>
          <button type="button" className="btn" style={btn} onClick={() => setLive(freshLive(0))}>New</button>
          {Object.entries(SETUPS).map(([k, make]) => (
            <button key={k} type="button" className="btn" style={btn} onClick={() => setLive(make())}>{k}</button>
          ))}
          <button type="button" className="btn" style={btn} onClick={() => setFlipped((f) => !f)}>Flip {flipped ? 'off' : 'on'}</button>
        </div>
      </div>
    </main>
  )
}
