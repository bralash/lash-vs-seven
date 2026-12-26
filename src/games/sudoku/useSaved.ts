import { useCallback, useEffect, useState } from 'react'

function read<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

/** State kept in this tab's storage under `key`, so a refresh mid-match picks up where you were. A new key starts from `fallback`. */
export function useSaved<T>(key: string, fallback: T): [T, (change: (cur: T) => T) => void] {
  const [held, setHeld] = useState(() => ({ key, value: read(key, fallback) }))
  // a rematch: never show, or save, the last puzzle's work under the new key
  const cur = held.key === key ? held : { key, value: read(key, fallback) }
  if (cur !== held) setHeld(cur)
  useEffect(() => {
    try {
      sessionStorage.setItem(cur.key, JSON.stringify(cur.value))
    } catch {
      /* no storage: still playable */
    }
  }, [cur.key, cur.value])
  const change = useCallback((f: (v: T) => T) => setHeld((h) => ({ ...h, value: f(h.value) })), [])
  return [cur.value, change]
}
