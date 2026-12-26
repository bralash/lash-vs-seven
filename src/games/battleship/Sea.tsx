import { useLayoutEffect, useRef, useState, type MouseEvent } from 'react'
import { useSound } from '../../lib/sound'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import { WatersGrid } from './Board'
import type { Impact, Look, Noise, SeaState, Side } from './board3d/scene'

const load = () => import('./board3d/scene')
export const preloadSea = () => preload3D(load)

interface Props {
  /** the two players' waters, left and right */
  seas: [SeaState, SeaState]
  look: Look
  /** the sea that can be tapped */
  armed?: Side
  onTap?: (cell: number) => void
  /** a shot has come down (in 3D that's a moment after its answer is known) */
  onLand?: (how: Impact, cell: number, side: Side) => void
  labels: [string, string]
}

/** Both players' waters in 3D (board3d), with the flat grids underneath for phones that can't draw them. */
export function Sea({ seas, look, armed, onTap, onLand, labels }: Props) {
  const { play } = useSound()
  const say = useRef({ onLand, play })
  say.current = { onLand, play }
  const { scene, host, waiting } = useScene3D((el, onFail) =>
    load().then((m) => m.createSeaScene(el, onFail, (...a) => say.current.onLand?.(...a), (n: Noise) => say.current.play(n))),
  )
  const [over, setOver] = useState<number | null>(null)
  const state = JSON.stringify(seas)
  useLayoutEffect(() => scene?.look(look), [scene, look])
  useLayoutEffect(() => scene?.set(JSON.parse(state)), [scene, state])
  const placing = armed !== undefined && !!seas[armed].ships && !seas[armed].shots.length
  const free = (i: number | null) => i !== null && armed !== undefined && !seas[armed].shots.includes(i)
  useLayoutEffect(() => scene?.mark(armed ?? 0, free(over) && !placing ? over : null))

  // the flat grids have no flight: a shot lands as soon as it's answered
  const heard = useRef(seas)
  useLayoutEffect(() => {
    const was = heard.current
    heard.current = seas
    if (scene) return
    seas.forEach((s, k) => {
      if (was[k].key !== s.key || s.shots.length !== was[k].shots.length + 1) return
      const cell = s.shots[s.shots.length - 1]
      const how = s.sunk.some((x) => x.cells.includes(cell)) ? 'sunk' : s.hits.includes(cell) ? 'hit' : 'miss'
      play(how === 'miss' ? 'splash' : 'blast')
      onLand?.(how, cell, k as Side)
    })
  })

  const under = (e: MouseEvent) => {
    const at = scene?.pick(e.clientX, e.clientY)
    return at && at.side === armed ? at.cell : null
  }
  return (
    <div
      className={`ch-board${free(over) ? ' ch-board--live' : ''}${scene ? ' ch-board--3d' : waiting ? ' ch-board--wait' : ''}`}
      data-placing={placing || undefined}
      onClick={(e) => {
        const i = scene ? under(e) : null
        if (free(i)) onTap?.(i!)
      }}
      onPointerMove={(e) => e.pointerType === 'mouse' && setOver(under(e))}
      onPointerLeave={() => setOver(null)}
    >
      <div className={`ch-grid${look === 'both' ? ' ch-grid--two' : ''}`}>
        {seas.map((s, k) =>
          look === 'both' || look === k ? (
            <WatersGrid key={k} ships={s.ships} sunk={s.sunk} shots={s.shots} hits={s.hits} pending={s.pending} selected={s.held?.id} bad={s.bad} armed={armed === k && !placing} onTap={!scene && armed === k ? onTap : undefined} label={labels[k]} />
          ) : null,
        )}
      </div>
      <div ref={host} className="ch3d" />
    </div>
  )
}
