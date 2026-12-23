import { useCallback, useEffect, useState } from 'react'
import type { Cue } from '../../lib/sound'

/** the whole count takes about this long, however many words there are */
const TOTAL_MS = 3400
const MIN_MS = 70
const MAX_MS = 320
/** a beat before the first word, and another before the result */
const PAUSE_MS = 500

/**
 * Counts from 0 to `total` words, one step at a time, then says it's done. Tapping skips to the end,
 * and with reduced motion (or no words) it's done from the start. `follow` keeps the word that has just
 * landed in view when a list is long enough to scroll.
 */
export function usePlayback(total: number, play: (cue: Cue) => void) {
  const [step, setStep] = useState(0)
  const [done, setDone] = useState(() => total === 0 || matchMedia('(prefers-reduced-motion: reduce)').matches)

  useEffect(() => {
    if (done) return
    const gap = Math.min(MAX_MS, Math.max(MIN_MS, TOTAL_MS / total))
    const t = setTimeout(
      () => {
        if (step >= total) return setDone(true)
        setStep(step + 1)
        play('tick')
      },
      step === 0 || step >= total ? PAUSE_MS : gap,
    )
    return () => clearTimeout(t)
  }, [step, total, done, play])

  const skip = useCallback(() => setDone(true), [])
  const follow = useCallback(
    (ul: HTMLUListElement | null) => {
      if (!ul || ul.scrollHeight <= ul.clientHeight) return
      const now = ul.querySelector<HTMLElement>('[data-now]')
      if (now) ul.scrollTop += now.getBoundingClientRect().top - ul.getBoundingClientRect().top - ul.clientHeight / 2
      else if (done) ul.scrollTop = 0
    },
    [step, done], // a new function each step, so React calls it again
  )
  return { step, done, skip, follow }
}
