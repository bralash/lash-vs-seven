import { createContext, useLayoutEffect, useSyncExternalStore } from 'react'
import type { Look } from '../components/crew/paper/faces'
import type { Wear } from '../components/faces/wardrobe'
import type { OpsStyle } from '../components/OpsFace'

/*
 * The end of a match (EndScene, MatchEnded) is a stage: everybody stands on a paper block with their
 * score on it. Inside it a ScoreCard draws itself as one of those (Stander) instead of a card, so the
 * games hand over the same cards they show while playing.
 */
export interface StageInfo {
  /** the winning seat, or -1 when nobody is */
  winner: number
  /** with three or four: the seats in finishing order, for how tall the blocks are */
  places?: number[]
  /** still counting up: nobody's happy or sad yet */
  waiting?: boolean
  /** the match was cut short: who's gone (by id), and whether they walked off or lost connection */
  cut?: { gone: string[]; how: 'left' | 'dropped' }
}
/** who's standing on the stage, by seat: for the picture of the result */
export const castOf = new Map<number, { look: OpsStyle; wear: Wear; mood: Look; tall: number }>()
export const OnStage = createContext<StageInfo | null>(null)

/* While an end scene is up the whole page wears the soft look, top bar included (Lobby asks). */
let up = 0
const listeners = new Set<() => void>()
const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => listeners.delete(f)
}
const add = (n: number) => {
  up += n
  listeners.forEach((f) => f())
}
export const useEndUp = () => useSyncExternalStore(subscribe, () => up > 0)
export function useSoftPage() {
  useLayoutEffect(() => {
    add(1)
    // the board may have been scrolled: the result is read from the top
    window.scrollTo(0, 0)
    return () => add(-1)
  }, [])
}
