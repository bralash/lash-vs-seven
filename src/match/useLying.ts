import { useEffect, useState } from 'react'

/** A long table or pitch lies across a wide screen and stands up a tall one: the bigger way round for either. */
const WIDE = '(orientation: landscape)'
export function useLying() {
  const [lying, setLying] = useState(() => matchMedia(WIDE).matches)
  useEffect(() => {
    const m = matchMedia(WIDE)
    const on = () => setLying(m.matches)
    on()
    m.addEventListener('change', on)
    return () => m.removeEventListener('change', on)
  }, [])
  return lying
}
