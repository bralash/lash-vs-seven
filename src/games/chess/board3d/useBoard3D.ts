import { useRef } from 'react'
import { preload3D, useScene3D } from '../../../match/board3d/useScene3D'
import type { Landing } from './scene'

const load = () => import('./scene')

/** Fetches the 3D code while players are still in the lobby. */
export const preloadBoard3D = () => preload3D(load)

/** The chess board in its room (see useScene3D). `onLand`: a piece touches down. */
export function useBoard3D(busy: () => boolean, onLand: (how: Landing) => void) {
  const land = useRef(onLand)
  land.current = onLand
  return useScene3D((host, onFail) => load().then((m) => m.createBoardScene(host, onFail, (how) => land.current(how))), busy)
}
