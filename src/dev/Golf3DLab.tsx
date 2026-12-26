import { useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react'
import { simulate, type Ev, type Pt } from '../games/golf/physics'
import { useScrollLock } from '../lib/useScrollLock'
import { useSound } from '../lib/sound'
import { Confetti } from '../match/Confetti'
import { HOLES_3D } from './golf3d/holes'
import { createGolfScene, type GolfScene, type View } from './golf3d/scene'
import { THEMES } from './golf3d/themes'
import './golf3d/golf3d.css'

// Dev-only trial of Mini Golf in 3D: eight places, each with a hole of its own (route: /dev/golf3d, or ?place=station to open one). Not included in production builds,
// and the live game doesn't use any of it; the shots are worked out by the live game's physics.

/** let go this close (px) to where you started and nothing happens */
const CANCEL = 12
const rnd = (v: number) => Math.round(v * 1e4) / 1e4

export default function Golf3DLab() {
  const { play: sound } = useSound()
  useScrollLock(true)
  const canvas = useRef<HTMLCanvasElement>(null)
  const game = useRef<GolfScene | null>(null)
  const [place, setPlace] = useState(() => Math.max(0, THEMES.findIndex((t) => t.id === new URLSearchParams(location.search).get('place'))))
  const theme = THEMES[place]
  const hole = HOLES_3D[theme.id]
  const ball = useRef<Pt>([...hole.tee])
  const start = useRef<{ x: number; y: number; id: number } | null>(null)
  const [failed, setFailed] = useState(false)
  const [view, setView] = useState<View>('whole')
  const viewRef = useRef<View>('whole')
  const [shots, setShots] = useState(0)
  const [rolling, setRolling] = useState(false)
  const [holed, setHoled] = useState(false)
  const [splash, setSplash] = useState(0)
  const [pull, setPull] = useState<'off' | 'on' | null>(null)

  useEffect(() => {
    ball.current = [...hole.tee]
    try {
      game.current = createGolfScene(canvas.current!, hole, theme)
      game.current.setView(viewRef.current)
    } catch {
      setFailed(true) // no WebGL on this phone
    }
    return () => {
      game.current?.dispose()
      game.current = null
    }
  }, [hole, theme])

  useEffect(() => {
    if (!splash) return
    const t = setTimeout(() => setSplash(0), 1300)
    return () => clearTimeout(t)
  }, [splash])

  const read = (e: ReactPointerEvent) => {
    const s = start.current
    const g = game.current
    if (!s || !g || s.id !== e.pointerId) return null
    const dx = s.x - e.clientX
    const dy = s.y - e.clientY
    const d = Math.hypot(dx, dy)
    if (d < CANCEL) return { off: true as const }
    // a full-strength pull is the same share of the screen as in the flat game
    const full = Math.min(150, Math.min(innerWidth, innerHeight) * 0.4)
    return { off: false as const, angle: rnd(g.angleOf(dx, dy)), power: rnd(Math.min(1, (d - CANCEL) / full)) }
  }
  const onDown = (e: ReactPointerEvent) => {
    if (rolling || holed || start.current) return
    e.currentTarget.setPointerCapture(e.pointerId)
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
    setPull('off')
  }
  const onMove = (e: ReactPointerEvent) => {
    const p = read(e)
    if (!p) return
    game.current?.setAim(p.off ? null : p)
    setPull(p.off ? 'off' : 'on')
  }
  const cancel = () => {
    start.current = null
    setPull(null)
    game.current?.setAim(null)
  }
  const onUp = (e: ReactPointerEvent) => {
    const p = read(e)
    const g = game.current
    if (!p || !g) return
    cancel()
    if (p.off) return
    const from = ball.current
    const phase = rnd(g.phase())
    const out = simulate(hole, from, { angle: p.angle, power: p.power, phase })
    ball.current = out.end
    setRolling(true)
    setShots((n) => n + 1)
    sound('cue')
    let lastSound = 0
    g.play(out, from, phase, {
      event(ev: Ev) {
        if (ev.k === 'in') return sound('pot')
        if (ev.k === 'pipe') return sound('clack')
        if (ev.k === 'splash') {
          setShots((n) => n + 1)
          setSplash(Date.now())
          return sound('splat')
        }
        const now = performance.now()
        if (now - lastSound < 45) return
        lastSound = now
        if (ev.k === 'bump') sound('clink')
        else if (ev.k === 'lip') sound('tick')
        else if (ev.k === 'wall' && ev.speed > 0.15) sound('clack')
      },
      done() {
        setRolling(false)
        if (out.holed) {
          setHoled(true)
          sound('findBig')
        }
      },
    })
  }

  const again = () => {
    ball.current = [...hole.tee]
    game.current?.place(ball.current)
    setShots(0)
    setHoled(false)
  }
  const swap = () => {
    const v = view === 'whole' ? 'ball' : 'whole'
    setView(v)
    viewRef.current = v
    game.current?.setView(v)
  }

  /** on to the next place, with its own hole */
  const nextPlace = () => {
    cancel()
    setShots(0)
    setHoled(false)
    setRolling(false)
    setSplash(0)
    setPlace((p) => (p + 1) % THEMES.length)
  }

  const diff = shots - hole.par
  const score = shots === 1 ? 'Hole in one' : diff === 0 ? 'Par' : diff < 0 ? `${-diff} under par` : `${diff} over par`
  const hint = pull === 'off' ? 'Let go here to cancel' : pull === 'on' ? 'Back to where you started to cancel' : shots === 0 ? theme.tip : 'Drag back anywhere, let go'

  return (
    <main className="g3" style={{ background: theme.sky }}>
      <canvas
        ref={canvas}
        className="g3-canvas"
        aria-label={`${hole.name}, par ${hole.par}`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={cancel}
      />
      <div className="g3-top">
        <p className="g3-card">
          <b>{hole.name}</b>
          <span>
            Par {hole.par} · {shots} shot{shots === 1 ? '' : 's'}
          </span>
        </p>
        <div className="g3-buttons">
          <button type="button" className="g3-view" onClick={swap} disabled={!!pull}>
            {view === 'whole' ? 'Behind ball' : 'Whole hole'}
          </button>
          <button type="button" className="g3-view g3-place" onClick={nextPlace} disabled={!!pull} aria-label={`${theme.name}. Go to the next place`}>
            {theme.name} <small>{place + 1}/{THEMES.length}</small> <span aria-hidden="true">›</span>
          </button>
        </div>
      </div>
      {splash > 0 && <p key={splash} className="g3-stamp" role="status">Splash! +1</p>}
      {failed && <p className="g3-stamp" role="alert">3D won’t run here</p>}
      {!rolling && !holed && !failed && <p className="g3-hint" role="status">{hint}</p>}
      {holed && (
        <>
          <Confetti />
          <div className="g3-done">
            <p className="g3-stamp g3-stamp--done" role="status">
              In! {shots}
              <small>{score}</small>
            </p>
            <div className="g3-next">
              <button type="button" className="btn" onClick={again}>
                Again
              </button>
              <button type="button" className="btn btn--primary" onClick={nextPlace}>
                Next place
              </button>
            </div>
          </div>
        </>
      )}
    </main>
  )
}
