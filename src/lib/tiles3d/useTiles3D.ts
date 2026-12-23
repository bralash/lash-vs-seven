import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { TileScene } from './scene'

const load = () => import('./scene')
/** this phone couldn't keep up, or has no 3D: flat boards until the app is opened again */
let givenUp = false

const wanted = () => !givenUp && !(navigator as { connection?: { saveData?: boolean } }).connection?.saveData

/** Fetches the 3D code while players are still in the lobby. */
export function preloadTiles3D() {
  if (wanted()) load().catch(() => {})
}

export interface Tiles3D {
  /** null: show the flat board (still loading, or this phone can't) */
  scene: TileScene | null
  /** ref for the element the tiles are drawn in; it can come and go between rounds */
  attach: (el: HTMLElement | null) => void
}

/**
 * One set of 3D tiles for a whole match. `letters` are dealt face down and turned over once `hidden` is
 * false. `busy` says when a finger is on the flat board, so it isn't swapped from under it.
 */
export function useTiles3D(kind: 'board' | 'rack', letters: string, dealId: string, hidden: boolean, busy?: () => boolean): Tiles3D {
  const [scene, setScene] = useState<TileScene | null>(null)
  const layer = useMemo(() => {
    const el = document.createElement('div')
    el.className = 't3d'
    return el
  }, [])
  const isBusy = useRef(busy)
  isBusy.current = busy

  useEffect(() => {
    if (!wanted()) return
    let alive = true
    let made: TileScene | null = null
    let wait: ReturnType<typeof setTimeout>
    const giveUp = () => {
      givenUp = true
      if (!alive) return
      setScene(null)
      made?.dispose()
      made = null
    }
    load()
      .then((m) => m.createTileScene(layer, kind, giveUp))
      .then(
        (s) => {
          if (!alive) return s.dispose()
          made = s
          if (import.meta.env.DEV) (window as { tiles3d?: TileScene }).tiles3d = s // for the browser tests
          const show = () => {
            if (made !== s) return
            if (isBusy.current?.()) wait = setTimeout(show, 150)
            else setScene(s)
          }
          show()
        },
        () => {}, // no connection or no WebGL: the flat board is already up
      )
    return () => {
      alive = false
      clearTimeout(wait)
      made?.dispose()
      made = null
      setScene(null)
    }
  }, [kind, layer])

  useLayoutEffect(() => {
    scene?.deal([...letters])
  }, [scene, letters, dealId])
  useLayoutEffect(() => {
    if (!hidden) scene?.reveal()
  }, [scene, letters, dealId, hidden])

  const attach = useCallback((el: HTMLElement | null) => (el ? el.append(layer) : layer.remove()), [layer])
  return useMemo(() => ({ scene, attach }), [scene, attach])
}
