import { useLayoutEffect, useState, type FocusEvent, type MouseEvent } from 'react'
import type { Seat } from '../../lobby/rooms'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import { OwareBoard, type Sowing } from './Board'
import { legalMoves, type Live } from './engine'

const load = () => import('./board3d/scene')
export const preloadYard = () => preload3D(load)

interface Props {
  live: Live
  view: Sowing
  bottom: Seat
  /** the seat allowed to sow now, or null */
  active: Seat | null
  onSow: (pit: number) => void
  /** tapped one that can't be sown now */
  onNo: (pit: number) => void
}

/**
 * The board you play on: the 3D one (board3d), with the flat one kept underneath, unseen. That one holds the
 * buttons for keyboards and screen readers, and shows itself while the 3D loads or on a phone that can't draw it.
 */
export function OwareTable({ live, view, bottom, active, onSow, onNo }: Props) {
  const { scene, host, waiting } = useScene3D((el, onFail) => load().then((m) => m.createOwareScene(el, onFail)))
  const [hover, setHover] = useState<number | null>(null)
  const [focus, setFocus] = useState<number | null>(null)
  const legal = active !== null && !view.busy ? legalMoves(live.pits, active) : []

  const pits = view.pits.join()
  const taking = view.taking.join()
  useLayoutEffect(() => {
    scene?.set({ pits: view.pits, stores: [view.stores[0], view.stores[1]], from: view.from, lit: view.lit, taking: view.taking, taker: view.last?.seat ?? 0, bottom })
    // the lists are compared by what's in them
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, pits, view.stores[0], view.stores[1], view.from, view.lit, taking, bottom])
  const legalKey = legal.join()
  const last = !view.busy ? (view.last?.pit ?? null) : null
  useLayoutEffect(() => {
    scene?.mark({ legal: legalKey ? legalKey.split(',').map(Number) : [], hover, last, focus })
  }, [scene, legalKey, hover, last, focus, bottom])

  const over = (e: MouseEvent) => scene?.pick(e.clientX, e.clientY) ?? null
  const tap = (e: MouseEvent) => {
    // the hidden buttons (a keyboard's) look after themselves
    if (!scene || (e.target as Element).closest('button')) return
    const pit = over(e)
    if (pit !== null) (legal.includes(pit) ? onSow : onNo)(pit)
  }
  const focused = (e: FocusEvent) => {
    const el = e.target as HTMLElement
    setFocus(el.dataset.pit && el.matches(':focus-visible') ? Number(el.dataset.pit) : null)
  }

  return (
    <div
      className={`ch-board ow-table${hover !== null && legal.includes(hover) ? ' ch-board--live' : ''}${scene ? ' ch-board--3d' : waiting ? ' ch-board--wait' : ''}`}
      onClick={tap}
      onPointerMove={(e) => e.pointerType === 'mouse' && setHover(over(e))}
      onPointerLeave={() => setHover(null)}
      onFocus={focused}
      onBlur={() => setFocus(null)}
    >
      <div className="ch-grid">
        <OwareBoard live={live} view={view} bottom={bottom} active={active} onSow={onSow} onNo={onNo} />
      </div>
      <div ref={host} className="ch3d" />
    </div>
  )
}
