import { useRef, useState } from 'react'
import { FLEET, answer, encode, fire, randomLayout, shipName, type Layout, type Live } from '../games/battleship/engine'
import { Sea } from '../games/battleship/Sea'
import type { SeaState } from '../games/battleship/board3d/scene'
import '../styles/battleship.css'

// Dev-only: battleship's 3D sea (route: /dev/sea). Fire at a hidden fleet, or let shots fall on your own.

type Side = 'theirs' | 'yours'
const fresh = (): Live => ({ best: 1, game: 0, starter: 0, phase: 'firing', turn: 0, waters: [{}, {}], wins: [0, 0] })
const FIXED: Layout = [{ id: 'carrier', at: 32, down: false }, { id: 'battleship', at: 59, down: true }, { id: 'cruiser', at: 1, down: false }, { id: 'submarine', at: 70, down: false }, { id: 'destroyer', at: 7, down: true }]
const deal = () => ({ n: Math.random(), theirs: { fleet: FIXED, live: fresh() }, yours: { fleet: randomLayout(), live: fresh() } })

const pill = (on: boolean) => ({ minHeight: 44, padding: '0 18px', border: 0, borderRadius: 99, background: on ? '#1c1512' : '#fffaf0e6', color: on ? '#fffaf0' : '#1c1512', font: '700 16px "Bricolage Grotesque", sans-serif', cursor: 'pointer' })

export default function SeaLab() {
  const [lab, setLab] = useState(deal)
  const [side, setSide] = useState<Side>('theirs')
  const [said, setSaid] = useState('Tap a square to fire')
  const busy = useRef(false)
  const { fleet, live } = lab[side]
  const put = (l: Live) => setLab((v) => ({ ...v, [side]: { fleet, live: l } }))
  const shoot = (cell: number) => {
    const shot = !busy.current && live.phase === 'firing' && fire({ ...live, turn: 0 }, 0, cell)
    if (!shot) return
    busy.current = true
    setSaid('Firing…')
    put(shot)
    // the other phone takes a moment to answer
    setTimeout(() => put(answer(shot, 1, fleet, 'x')!), 180)
  }
  const tab = (s: Side, name: string) => (
    <button type="button" style={pill(side === s)} disabled={side === s} onClick={() => { busy.current = false; setSide(s); setSaid(s === 'theirs' ? 'Tap a square to fire' : 'Tap to drop a shot on your fleet') }}>{name}</button>
  )
  return (
    <main className="page" data-fleet={encode(fleet)}>
      <div className="chm chm--room chm--day bs-seaside chm--lab" style={{ paddingTop: 20, gridTemplateAreas: '"tabs" "status" "stage" "ends"' }}>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center' }}>{tab('theirs', 'Their waters')}{tab('yours', 'Your fleet')}</div>
        <p role="status" style={{ textAlign: 'center', margin: '6px 0 10px' }}>
          <span style={{ display: 'inline-block', padding: '7px 18px 9px', borderRadius: 99, background: '#1c1512', color: '#fffaf0', font: '700 17px "Bricolage Grotesque", sans-serif' }}>{said}</span>
        </p>
        <div className="ch-stage">
          <Sea
            seas={(['yours', 'theirs'] as Side[]).map((k) => {
              const x = lab[k].live.waters[1]
              return { key: `${k}${lab.n}`, ships: k === 'yours' ? lab[k].fleet : undefined, sunk: x.sunk ?? [], shots: x.shots ?? [], hits: x.hits ?? [], pending: x.pending }
            }) as [SeaState, SeaState]}
            look={side === 'yours' ? 0 : 1}
            armed={live.phase === 'firing' ? (side === 'yours' ? 0 : 1) : undefined}
            onTap={shoot}
            labels={['Your fleet', 'Their waters']}
            onLand={(how) => {
              busy.current = false
              const last = live.waters[1].sunk?.at(-1)
              setSaid(how === 'miss' ? 'Miss' : how === 'hit' ? 'Hit!' : (live.waters[1].sunk?.length ?? 0) === FLEET.length ? 'The whole fleet is down!' : `${shipName(last!.id)} sunk!`)
            }}
          />
        </div>
        <div style={{ display: 'flex', gap: 8, justifyContent: 'center', marginTop: 10 }}>
          <button type="button" style={pill(false)} onClick={() => { busy.current = false; setLab(deal()); setSaid('New fleets. Fire away') }}>New fleets</button>
        </div>
      </div>
    </main>
  )
}
