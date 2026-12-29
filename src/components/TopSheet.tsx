import { useEffect, useRef, type MouseEvent, type ReactNode } from 'react'
import { Portal } from './Portal'

/** Where a sheet hangs: just under the top bar button that opened it, against the bar's right end. */
export interface Hang {
  top: number
  right: number
}
export function hangFrom(e: MouseEvent<HTMLElement>): Hang {
  const button = e.currentTarget.getBoundingClientRect()
  const bar = (e.currentTarget.closest('.topbar') ?? e.currentTarget).getBoundingClientRect()
  return { top: button.bottom + 10, right: Math.max(12, document.documentElement.clientWidth - bar.right) }
}

/** A small sheet under the top bar (the game's menu, who's watching). A tap outside or Escape closes it. */
export function TopSheet({ at, label, onClose, children }: { at: Hang; label: string; onClose: () => void; children: ReactNode }) {
  const sheet = useRef<HTMLDivElement>(null)
  const close = useRef(onClose)
  close.current = onClose
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    sheet.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close.current()
    window.addEventListener('keydown', onKey)
    return () => {
      window.removeEventListener('keydown', onKey)
      before?.focus?.({ preventScroll: true })
    }
  }, [])
  return (
    <Portal>
      <button type="button" className="react__scrim" aria-label="Close" onClick={onClose} />
      <div className="tsheet" role="dialog" aria-label={label} tabIndex={-1} ref={sheet} style={{ top: at.top, right: at.right, maxHeight: `calc(100svh - ${at.top + 12}px)` }}>
        {children}
      </div>
    </Portal>
  )
}
