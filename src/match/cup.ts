import { createContext, useContext } from 'react'

/** A match that's part of a cup: it ends with the way back to the bracket, not a rematch or a new room. */
export interface CupMatch {
  /** "Semi-final" */
  round: string
  /** what the winner gets: "in the final" */
  prize: string
  back: () => void
}
export const CupContext = createContext<CupMatch | null>(null)
export const useCupMatch = () => useContext(CupContext)
