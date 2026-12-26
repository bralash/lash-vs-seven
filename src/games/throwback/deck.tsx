import { useCallback, useEffect, useRef } from 'react'
import { COLS, ROWS, type Input } from './engine'

/*
 * The control deck under the arena, shared by the Ops match and the online one: a move stick on the
 * left, a throw stick on the right (tap = auto-aim, drag = aim), a dash button between; keys and a
 * mouse on a computer. It also sizes the arena to fit above the deck.
 */

/** how far a stick's knob travels from its centre (px) */
const STICK_R = 44

interface Touch {
  kind: 'move' | 'aim'
  ox: number
  oy: number
  x: number
  y: number
  t0: number
}

/** what the deck needs to know about your player, right now */
export interface DeckMe {
  x: number
  y: number
  face: number
  alive: boolean
  armed: boolean
  cd: number
}

export interface Deck {
  pad: React.RefObject<HTMLDivElement | null>
  board: React.RefObject<HTMLDivElement | null>
  canvas: React.RefObject<HTMLCanvasElement | null>
  /** the aim line's angle while you drag the throw stick (or point the mouse), else null */
  aim: React.RefObject<number | null>
  handlers: {
    onPointerDown: (e: React.PointerEvent) => void
    onPointerMove: (e: React.PointerEvent) => void
    onPointerUp: (e: React.PointerEvent) => void
    onPointerCancel: (e: React.PointerEvent) => void
  }
  /** this tick's input (it takes the pending throw / dash); `autoAim` is asked only for a tap */
  take: (autoAim: () => number) => Input
  /** forget a tap made too early (during the countdown) */
  drop: () => void
  /** grey the throw stick and dash button as your player stands */
  show: (me: DeckMe | undefined) => void
  /** the sticks and dash button (put it after the stage) */
  sticks: React.ReactNode
}

/**
 * `me` is read whenever a hand moves; `off` stops the deck taking anything (watching, results).
 * `fitKey` re-measures the arena when it changes.
 */
export function useDeck(me: () => DeckMe | undefined, off: boolean, fitKey: unknown): Deck {
  const stick = useRef({ mx: 0, my: 0 })
  const keys = useRef(new Set<string>())
  const pending = useRef<{ throwA?: number; dash?: boolean; auto?: boolean }>({})
  const dashBtn = useRef<HTMLDivElement>(null)
  const aim = useRef<number | null>(null)
  const touches = useRef(new Map<number, Touch>())
  const pad = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const board = useRef<HTMLDivElement>(null)
  const moveBase = useRef<HTMLDivElement>(null)
  const moveKnob = useRef<HTMLDivElement>(null)
  const aimBase = useRef<HTMLDivElement>(null)
  const aimKnob = useRef<HTMLDivElement>(null)
  const meRef = useRef(me)
  meRef.current = me
  const offRef = useRef(off)
  offRef.current = off

  /**
   * The arena takes all the room between the words above it and the deck under it, measured on
   * this phone (browser bars, notches and all), so the deck never sits on it.
   */
  useEffect(() => {
    let last = 0
    const fit = () => {
      const b = board.current
      const pr = pad.current?.getBoundingClientRect()
      if (!b || !pr || !b.parentElement) return
      const top = b.getBoundingClientRect().top
      const w = Math.floor(Math.max(150, Math.min(b.parentElement.clientWidth, ((pr.top - top - 12) * COLS) / ROWS)))
      if (w !== last) {
        last = w
        b.style.width = `${w}px`
      }
    }
    fit()
    // and again when the bars come and go or the phone turns
    window.addEventListener('resize', fit)
    window.visualViewport?.addEventListener('resize', fit)
    const id = setInterval(fit, 700)
    return () => {
      window.removeEventListener('resize', fit)
      window.visualViewport?.removeEventListener('resize', fit)
      clearInterval(id)
    }
  }, [fitKey])

  /**
   * The two sticks stay put in the control deck under the arena, so nothing ever covers it. Your
   * thumb can land anywhere on its side of the deck: the pull is from where it landed, and the knob
   * shows it.
   */
  const showStick = useCallback((kind: Touch['kind'], tc: Touch | null) => {
    const b = (kind === 'move' ? moveBase : aimBase).current
    const k = (kind === 'move' ? moveKnob : aimKnob).current
    const pr = pad.current?.getBoundingClientRect()
    if (!b || !k || !pr) return
    const ox = pr.left + pr.width * (kind === 'move' ? 0.24 : 0.76)
    const oy = pr.top + pr.height * 0.46
    const dx = tc ? tc.x - tc.ox : 0
    const dy = tc ? tc.y - tc.oy : 0
    const d = Math.hypot(dx, dy)
    const m = Math.min(1, d / STICK_R) * STICK_R
    b.classList.toggle('is-live', !!tc)
    k.classList.toggle('is-live', !!tc)
    b.style.transform = `translate(${ox}px, ${oy}px)`
    k.style.transform = `translate(${ox + (d ? (dx / d) * m : 0)}px, ${oy + (d ? (dy / d) * m : 0)}px)`
  }, [])
  // put them home once the strip's laid out, and again when the screen turns
  useEffect(() => {
    const home = () => {
      showStick('move', null)
      showStick('aim', null)
    }
    home()
    window.addEventListener('resize', home)
    return () => window.removeEventListener('resize', home)
  }, [showStick, fitKey])

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault()
    if (offRef.current) return
    if (e.pointerType === 'mouse') {
      // a click throws toward where you clicked on the board
      const c = canvas.current
      const p = meRef.current()
      if (!c || !p?.alive) return
      const r = c.getBoundingClientRect()
      const x = ((e.clientX - r.left) / r.width) * COLS
      const y = ((e.clientY - r.top) / r.height) * ROWS
      pending.current.throwA = Math.atan2(y - p.y, x - p.x)
      return
    }
    try {
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
    } catch {
      // (a finger the browser doesn't know: carry on without it)
    }
    // only the deck under the arena takes thumbs (a little above its edge still counts)
    const pr = pad.current?.getBoundingClientRect()
    if (!pr || e.clientY < pr.top - 20) return
    // the dash button
    const db = dashBtn.current?.getBoundingClientRect()
    if (db && e.clientX >= db.left - 8 && e.clientX <= db.right + 8 && e.clientY >= db.top - 8 && e.clientY <= db.bottom + 8) {
      pending.current.dash = true
      dashBtn.current?.classList.add('is-down')
      setTimeout(() => dashBtn.current?.classList.remove('is-down'), 120)
      return
    }
    const kind = e.clientX < window.innerWidth / 2 ? 'move' : 'aim'
    // one stick at a time
    for (const tc of touches.current.values()) if (tc.kind === kind) return
    const tc: Touch = { kind, ox: e.clientX, oy: e.clientY, x: e.clientX, y: e.clientY, t0: performance.now() }
    touches.current.set(e.pointerId, tc)
    showStick(kind, tc)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    if (e.pointerType === 'mouse') {
      // the aim line follows the mouse
      const c = canvas.current
      const p = meRef.current()
      if (!c || !p || offRef.current) return
      const r = c.getBoundingClientRect()
      const inside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom
      aim.current = inside ? Math.atan2(((e.clientY - r.top) / r.height) * ROWS - p.y, ((e.clientX - r.left) / r.width) * COLS - p.x) : null
      return
    }
    const tc = touches.current.get(e.pointerId)
    if (!tc) return
    tc.x = e.clientX
    tc.y = e.clientY
    const dx = tc.x - tc.ox
    const dy = tc.y - tc.oy
    const d = Math.hypot(dx, dy)
    if (tc.kind === 'move') {
      // a small dead zone, then speed grows with the pull and is full well before the edge
      const m = d < 5 ? 0 : Math.min(1, (d - 5) / (STICK_R * 0.7))
      stick.current = { mx: d ? (dx / d) * m : 0, my: d ? (dy / d) * m : 0 }
    } else aim.current = d > 14 ? Math.atan2(dy, dx) : null
    showStick(tc.kind, tc)
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const tc = touches.current.get(e.pointerId)
    if (!tc) return
    touches.current.delete(e.pointerId)
    showStick(tc.kind, null)
    if (tc.kind === 'move') {
      stick.current = { mx: 0, my: 0 }
      return
    }
    const d = Math.hypot(tc.x - tc.ox, tc.y - tc.oy)
    if (e.type === 'pointerup') {
      // a drag throws that way; a tap throws at the nearest foe (round a wall if there's no straight line)
      if (d > 14) pending.current.throwA = Math.atan2(tc.y - tc.oy, tc.x - tc.ox)
      else if (performance.now() - tc.t0 < 350) pending.current.auto = true
    }
    aim.current = null
  }

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (offRef.current) return
      const k = e.key.toLowerCase()
      if ([' ', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].includes(k)) e.preventDefault()
      if (e.repeat) return
      const p = meRef.current()
      if ((k === ' ' || k === 'j') && p) pending.current.throwA = p.face
      else if (k === 'shift' || k === 'k') pending.current.dash = true
      else keys.current.add(k)
    }
    const up = (e: KeyboardEvent) => keys.current.delete(e.key.toLowerCase())
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [])

  const take = useCallback((autoAim: () => number): Input => {
    const k = keys.current
    const kx = (k.has('d') || k.has('arrowright') ? 1 : 0) - (k.has('a') || k.has('arrowleft') ? 1 : 0)
    const ky = (k.has('s') || k.has('arrowdown') ? 1 : 0) - (k.has('w') || k.has('arrowup') ? 1 : 0)
    const inp: Input = kx || ky ? { mx: kx, my: ky } : { ...stick.current }
    if (pending.current.throwA !== undefined) inp.throwA = pending.current.throwA
    else if (pending.current.auto && meRef.current()?.armed) inp.throwA = autoAim()
    if (pending.current.dash) inp.dash = true
    pending.current = {}
    return inp
  }, [])
  const drop = useCallback(() => {
    pending.current = {}
  }, [])
  const show = useCallback((p: DeckMe | undefined) => {
    const off = !p?.alive || !p.armed
    aimBase.current?.classList.toggle('is-off', off)
    aimKnob.current?.classList.toggle('is-off', off)
    dashBtn.current?.classList.toggle('is-off', !p?.alive || p.cd > 0)
  }, [])

  const sticks = (
    <div className="tb-sticks" aria-hidden="true">
      <div ref={dashBtn} className="tb-dash" aria-hidden="true">
        <svg viewBox="-12 -12 24 24" width="22" height="22">
          <path d="M-7 -6 L0 0 L-7 6 M1 -6 L8 0 L1 6" fill="none" stroke="#121016" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <div ref={moveBase} className="tb-stick" aria-hidden="true" />
      <div ref={moveKnob} className="tb-knob" aria-hidden="true" />
      <div ref={aimBase} className="tb-stick tb-stick--aim" aria-hidden="true" />
      <div ref={aimKnob} className="tb-knob tb-knob--aim" aria-hidden="true">
        <svg viewBox="-12 -12 24 24" width="26" height="26">
          <path d="M-8 5 L0 -4 L8 5" fill="none" stroke="#121016" strokeWidth="5.5" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M-8 5 L0 -4 L8 5" fill="none" stroke="#ffd23f" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
    </div>
  )

  return { pad, board, canvas, aim, handlers: { onPointerDown, onPointerMove, onPointerUp, onPointerCancel: onPointerUp }, take, drop, show, sticks }
}
