import { useCallback, useEffect, useRef, useState } from 'react'
import { GolfBoard, type BoardHandle, type Pull, type View } from '../games/golf/Board'
import { HOLES, holeById } from '../games/golf/holes'
import '../styles/golf.css'

// Dev-only: every Mini Golf hole on its own, to look at (route: /dev/golf3d?hole=rush, &view=ball for behind the ball,
// &aim=1 with a shot being lined up). The holes, the board and everything on it are the real match's.

export default function Golf3DLab() {
  const q = new URLSearchParams(location.search)
  const [id, setId] = useState(q.get('hole') ?? HOLES[0].id)
  const hole = holeById(id)
  const board = useRef<BoardHandle>(null)
  const born = useRef(performance.now())
  const phase = useCallback(() => (performance.now() - born.current) / 1000, [])
  const [up, setUp] = useState(false)
  const [pull] = useState<Pull | null>(q.get('aim') ? { angle: -Math.PI / 2 + 0.3, power: 0.8 } : null)
  useEffect(() => {
    board.current?.put(0, hole.tee[0], hole.tee[1], true)
    board.current?.put(1, (hole.tee[0] + hole.cup[0]) / 2 + 0.12, hole.tee[1] - 0.12, true)
  }, [hole, up])
  const i = HOLES.indexOf(hole)
  const none = () => {}
  return (
    <div className="lobby play" style={{ ['--gutter' as string]: '14px' }}>
      <main className="golf" data-up={up || undefined}>
        <div className="mt-hud" style={{ minHeight: 60 }}>
          <button type="button" className="btn" onClick={() => setId(HOLES[(i + 1) % HOLES.length].id)}>
            {hole.name} {i + 1}/{HOLES.length} ›
          </button>
        </div>
        <div className="golf-stage">
          <GolfBoard ref={board} hole={hole} active={0} mine rolling={false} pull={pull} view={(q.get('view') as View) ?? 'whole'} phase={phase} busy={() => false} onScene={setUp} onPointerDown={none} onPointerMove={none} onPointerUp={none} onPointerCancel={none} />
        </div>
      </main>
    </div>
  )
}
