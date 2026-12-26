import { useEffect, useRef, useState } from 'react'
import '../styles/wires.css'

// Dev-only look-and-feel prototype for Crossed Wires (route: /dev/wires). Pass & play on one
// screen, no online, no Ops, no rivalry. Rules being tried:
// - Orange blocks start on the left heading right and score by leaving the RIGHT edge.
// - Blue blocks start at the top heading down and score by leaving the BOTTOM edge.
// - Take turns laying one arrow on any empty square. Every 3 arrows the board runs 4 ticks:
//   a block on an arrow turns that way, otherwise it keeps going. Bumping a wall, another block
//   or the wrong edge turns it round (two aiming at one square both turn). First to 3 home wins.

const N = 7
const RUN_EVERY = 3
const TICKS = 4
const WIN = 3
const TICK_MS = 420

type Side = 0 | 1
type Dir = 0 | 1 | 2 | 3 // up right down left
const DX = [0, 1, 0, -1]
const DY = [-1, 0, 1, 0]
const GLYPH = ['↑', '→', '↓', '←']

interface Block { id: number; side: Side; x: number; y: number; dir: Dir; home: boolean; bump: number }
interface Arrow { dir: Dir; side: Side }

const WALLS = new Set(['2,2', '4,4', '4,2', '2,4'])

function fresh(): Block[] {
  return [
    ...[1, 3, 5].map((y, i) => ({ id: i, side: 0 as Side, x: 0, y, dir: 1 as Dir, home: false, bump: 0 })),
    ...[1, 3, 5].map((x, i) => ({ id: 3 + i, side: 1 as Side, x, y: 0, dir: 2 as Dir, home: false, bump: 0 })),
  ]
}

// One tick. Blocks move one at a time, `first` side first (it swaps every run), so a head-on
// meeting is won by whoever has priority this run and the other turns round.
function step(blocks: Block[], arrows: Map<string, Arrow>, first: Side): { blocks: Block[]; scored: [number, number] } {
  const next = blocks.map((b) => ({ ...b }))
  const order = [...next.filter((b) => b.side === first), ...next.filter((b) => b.side !== first)]
  const scored: [number, number] = [0, 0]
  for (const b of order) {
    if (b.home) continue
    const tx = b.x + DX[b.dir], ty = b.y + DY[b.dir]
    const out = tx < 0 || ty < 0 || tx >= N || ty >= N
    const ownEdge = out && ((b.side === 0 && tx >= N) || (b.side === 1 && ty >= N))
    if (ownEdge) { scored[b.side]++; b.x = tx; b.y = ty; b.home = true; continue }
    const k = `${tx},${ty}`
    const blocked = out || WALLS.has(k) || next.some((o) => !o.home && o.x === tx && o.y === ty)
    // Bumping a wall, a block or the wrong edge turns you round.
    if (blocked) { b.dir = ((b.dir + 2) % 4) as Dir; b.bump++; continue }
    // Arrows turn a block as it rolls onto them.
    b.x = tx; b.y = ty; b.dir = arrows.get(k)?.dir ?? b.dir
  }
  return { blocks: next, scored }
}

export default function WiresLab() {
  const [blocks, setBlocks] = useState<Block[]>(fresh)
  const [arrows, setArrows] = useState<Map<string, Arrow>>(new Map())
  const [turn, setTurn] = useState<Side>(0)
  const [dir, setDir] = useState<Dir>(1)
  const [placed, setPlaced] = useState(0)
  const [score, setScore] = useState<[number, number]>([0, 0])
  const [running, setRunning] = useState(0) // ticks left
  const [last, setLast] = useState<string | null>(null)
  const arrowsRef = useRef(arrows)
  arrowsRef.current = arrows
  const placedRef = useRef(0)
  placedRef.current = placed

  const winner = score[0] >= WIN ? 0 : score[1] >= WIN ? 1 : null

  useEffect(() => {
    if (running <= 0) return
    const t = setTimeout(() => {
      const r = step(blocks, arrowsRef.current, (Math.floor(placedRef.current / RUN_EVERY) % 2) as Side)
      setBlocks(r.blocks)
      if (r.scored[0] || r.scored[1]) setScore((s) => [s[0] + r.scored[0], s[1] + r.scored[1]])
      setRunning((n) => n - 1)
    }, TICK_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running])

  const occupied = (x: number, y: number) =>
    WALLS.has(`${x},${y}`) || arrows.has(`${x},${y}`) || blocks.some((b) => !b.home && b.x === x && b.y === y)

  function place(x: number, y: number) {
    if (running || winner !== null || occupied(x, y)) return
    const m = new Map(arrows)
    m.set(`${x},${y}`, { dir, side: turn })
    setArrows(m)
    setLast(`${x},${y}`)
    const p = placed + 1
    setPlaced(p)
    setTurn((t) => (t === 0 ? 1 : 0))
    if (p % RUN_EVERY === 0) setTimeout(() => setRunning(TICKS), 250)
  }

  function reset() {
    setBlocks(fresh()); setArrows(new Map()); setTurn(0); setPlaced(0); setScore([0, 0]); setRunning(0); setLast(null)
  }

  const toRun = RUN_EVERY - (placed % RUN_EVERY)
  const seat = (s: Side) => (s === 0 ? 'Lash' : 'Seven')

  return (
    <main className="page wires-page">
      <div className="wires">
        <p className="label">Crossed Wires · dev lab · pass &amp; play on one screen</p>

        <div className="wires-score">
          <div className={`wires-seat wires-seat--0 ${turn === 0 && !running ? 'is-turn' : ''}`}>
            <span>Lash</span><b>{score[0]}</b>
          </div>
          <div className="wires-mid">
            {winner !== null ? <em>{seat(winner)} wins</em>
              : running ? <em className="wires-live">Running…</em>
              : <><small>runs in</small><b>{toRun}</b></>}
          </div>
          <div className={`wires-seat wires-seat--1 ${turn === 1 && !running ? 'is-turn' : ''}`}>
            <b>{score[1]}</b><span>Seven</span>
          </div>
        </div>

        <div className="wires-frame">
          <div className="wires-goal wires-goal--right" aria-hidden>{Array.from({ length: N }, (_, i) => <i key={i}>›</i>)}</div>
          <div className="wires-goal wires-goal--bottom" aria-hidden>{Array.from({ length: N }, (_, i) => <i key={i}>›</i>)}</div>
          <div className={`wires-board ${running ? 'is-running' : ''}`} style={{ ['--n' as string]: N }}>
            {Array.from({ length: N * N }, (_, i) => {
              const x = i % N, y = Math.floor(i / N)
              const k = `${x},${y}`
              const a = arrows.get(k)
              const wall = WALLS.has(k)
              const free = !occupied(x, y) && !running && winner === null
              return (
                <button
                  key={k}
                  className={`wires-cell ${wall ? 'is-wall' : ''} ${free ? `is-free is-free--${turn}` : ''}`}
                  onClick={() => place(x, y)}
                  aria-label={wall ? 'wall' : a ? `arrow ${GLYPH[a.dir]}` : `square ${x + 1},${y + 1}`}
                >
                  {a && <span className={`wires-arrow wires-arrow--${a.side} ${last === k ? 'is-new' : ''}`}>{GLYPH[a.dir]}</span>}
                  {free && <span className="wires-ghost">{GLYPH[dir]}</span>}
                </button>
              )
            })}
            {blocks.map((b) => (
              <div
                key={b.id}
                className={`wires-block wires-block--${b.side} ${b.home ? 'is-home' : ''}`}
                style={{ ['--x' as string]: b.x, ['--y' as string]: b.y }}
              >
                <span key={b.bump} className={b.bump ? 'wires-face is-bump' : 'wires-face'}>
                  <i /><i />
                  <em style={{ transform: `rotate(${b.dir * 90}deg)` }}>▲</em>
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="wires-tray">
          <p className="label">{winner !== null ? 'Game over' : running ? 'Watch the wires…' : `${seat(turn)} — pick an arrow, tap a square`}</p>
          <div className="wires-dirs">
            {([0, 1, 2, 3] as Dir[]).map((d) => (
              <button
                key={d}
                className={`wires-dir wires-dir--${turn} ${dir === d ? 'is-on' : ''}`}
                onClick={() => setDir(d)}
                disabled={!!running || winner !== null}
              >{GLYPH[d]}</button>
            ))}
          </div>
          <div className="wires-actions">
            <button className="btn" onClick={() => setRunning(TICKS)} disabled={!!running || winner !== null}>Run now</button>
            <button className="btn" onClick={reset}>Reset</button>
          </div>
        </div>
      </div>
    </main>
  )
}
