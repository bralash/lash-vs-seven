import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type PointerEvent } from 'react'
import { PAPER } from '../../components/crew/paper'
import { PaperHead } from '../../components/crew/paper/kit'
import { useSound } from '../../lib/sound'
import { imageOf } from '../../lib/svgImage'
import { preload3D, useScene3D } from '../../match/board3d/useScene3D'
import { usePlayerLook, usePlayerWear } from '../../match/looks'
import { ScoreCard } from '../../match/ScoreCard'
import type { Seated } from '../../match/types'
import { Die3D, LudoBoard, Pips, type TokenView } from './Board'
import type { LudoScene, Noise } from './board3d/scene'
import { HOME, YARD, allColors, canRoll as rollable, colorsOf, exitBlocked, handOf, homeCount, move, orderOf, progress, roll, spend, whyNot, type Color, type Live, type Seat } from './engine'
import { PAINT, cornerOf, doing, homeOf, isTok, keyOf, kicksOn, oneWay, onward, turnFor, waysOf, type Tok, type Way } from './ways'

const load = () => import('./board3d/scene')
export const preloadBarber = () => preload3D(load)

const SOUND: Record<Noise, Parameters<ReturnType<typeof useSound>['play']>[0]> = { rattle: 'seed', throw: 'whoosh', knock: 'woodMove', pass: 'seed', step: 'seed', out: 'woodMove', kick: 'slam', land: 'woodTake', home: 'find' }
/** when there's only one move, it's made on its own after this long */
const ALONE_MS = 260
/** a tap this many squares away still counts: a square is ~22px on a phone */
const REACH = 1.35
/** with a six in hand, a tap this close to the die (in the middle of the yard) rolls it again */
const DIE_REACH = 1.15
/** on the flat board: how long the die tumbles, and a token takes per square */
const SHAKE_MS = 650
const STEP_MS = 110

interface Props {
  live: Live
  match: number
  seats: (Seated | null)[]
  /** the seat this phone plays; null when it's shared, or only watching */
  me: Seat | null
  /** may someone at this phone act for whoever's go it is? */
  hands: boolean
  /** the match is still on */
  on: boolean
  change: (f: (l: Live) => Live | undefined) => void
  /** the winning move has been played out */
  onEnd: () => void
}

/**
 * The match itself: the board, a plate beside each yard, and one bar that says what's going on and is the roll
 * button. What you see is the 3D board (board3d); the flat one stays underneath and shows itself while that loads,
 * or on a phone that can't draw it. Both show turns one after another: `shown` is the last one played out, and
 * nothing can be done until it has caught up with `live`.
 */
export function LudoTable({ live, match, seats, me, hands, on, change, onEnd }: Props) {
  const { play: sound } = useSound()
  const bottom = colorsOf(live, me ?? 0)[0] ?? allColors(live)[0]
  const key = keyOf(live, match)
  const [shown, setShown] = useState({ key, live })
  const [beat, setBeat] = useState<Noise | null>(null)
  /** a rival that more than one token could kick, waiting to hear which */
  const [aim, setAim] = useState<Tok | null>(null)
  /** which of the dice in hand are being used (places in the hand), once they've chosen */
  const [using, setUsing] = useState<number[] | null>(null)
  /** they tapped a token that can't do anything: why, for a moment */
  const [no, setNo] = useState<string | null>(null)
  useEffect(() => {
    if (!no) return
    const t = setTimeout(() => setNo(null), 2600)
    return () => clearTimeout(t)
  }, [no])
  const now = useRef({ sound, match })
  now.current = { sound, match }

  const { scene, host, waiting } = useScene3D<LudoScene>((el, onFail) =>
    load().then((m) =>
      m.createLudoScene(el, onFail, turnFor(bottom), (k) => {
        now.current.sound(SOUND[k])
        if (k === 'knock' || k === 'kick') setBeat(k)
      }, (l) => setShown({ key: keyOf(l, now.current.match), live: l })),
    ),
  )
  useLayoutEffect(() => {
    setBeat(null)
    setAim(null)
    setUsing(null)
    setNo(null)
    scene?.set(live, match)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, key])

  /* ── the same, on the flat board ── */
  const [flat, setFlat] = useState<{ shaking: boolean; step: number | null }>({ shaking: false, step: null })
  useEffect(() => {
    if (scene || shown.key === key) return
    const timers: ReturnType<typeof setTimeout>[] = []
    let at = 0
    const after = (ms: number, f: () => void) => timers.push(setTimeout(f, (at += ms)))
    const rolled = live.die?.n !== shown.live.die?.n
    const moved = live.last?.n !== shown.live.last?.n
    if (rolled && live.die) {
      setFlat({ shaking: true, step: null })
      sound('tick')
      after(SHAKE_MS, () => {
        setFlat({ shaking: false, step: null })
        setBeat('knock')
      })
      if (live.die.none) after(500, () => {})
    }
    const last = live.last
    if (moved && last) {
      last.path.forEach((_, k) => after(k ? STEP_MS : 0, () => {
        setFlat({ shaking: false, step: k })
        sound('tap')
      }))
      after(STEP_MS, () => {
        if (last.kicks) setBeat('kick')
        sound(last.kicks ? 'slam' : live.tokens[last.c]?.[last.i] === HOME ? 'find' : 'tap')
      })
      if (last.kicks) after(450, () => {})
    }
    after(0, () => {
      setFlat({ shaking: false, step: null })
      setShown({ key, live })
    })
    return () => timers.forEach(clearTimeout)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, key])
  const flatFrom = !scene && flat.step === null && shown.key !== key && live.last?.n !== shown.live.last?.n && beat !== 'kick' ? shown.live : live
  const flatTokens: TokenView[] = allColors(flatFrom).flatMap((c) => (flatFrom.tokens[c] ?? []).map((pos, i) => ({ c, i, pos })))
  if (flat.step !== null && live.last && beat !== 'kick') {
    for (const t of flatTokens) {
      if (t.c === live.last.c && t.i === live.last.i) t.pos = live.last.path[flat.step] ?? t.pos
      const kick = live.last.kicks?.find((k) => k.c === t.c && k.i === t.i)
      if (kick) t.pos = kick.from
    }
  }

  /* ── whose go, and what they can do ── */
  const settled = shown.key === key
  const who = live.turn
  const over = live.winner !== undefined
  const free = settled && on && !over && hands && (me === null || who === me)
  const canRoll = free && rollable(live)
  const ways = useMemo(() => (free && live.rolled ? waysOf(live) : []), [free, key]) // eslint-disable-line react-hooks/exhaustive-deps
  /** a six in hand and its roll not taken: moving now and rolling first are both open */
  const both = canRoll && ways.length > 0
  const lone = !both && ways.length > 0 && oneWay(ways, live)

  // the dice in hand: with more than one, they say which to use; to begin with, whatever kicks, or a six for the yard, or the lot
  const hand = handOf(settled ? live : shown.live)
  const chosen = useMemo(() => {
    if (using) return using
    const all = hand.map((_, k) => k)
    const sum = hand.reduce((a, b) => a + b, 0)
    const n = ways.find((w) => w.kicks.length)?.n ?? ways.find((w) => live.tokens[w.c]?.[w.i] === 0)?.n ?? (ways.some((w) => w.n === sum) ? sum : ways[0]?.n)
    if (n === undefined) return []
    const left = spend(hand, n) ?? []
    return all.filter((k) => {
      const at = left.indexOf(hand[k])
      if (at >= 0) left.splice(at, 1)
      return at < 0
    })
  }, [using, ways]) // eslint-disable-line react-hooks/exhaustive-deps
  const total = chosen.reduce((t, k) => t + hand[k], 0)
  // a token waiting in the yard can always be tapped out while there's a six in hand, whichever dice are chosen
  const usable = useMemo(() => ways.filter((w) => w.n === total || live.tokens[w.c]?.[w.i] === 0), [ways, total]) // eslint-disable-line react-hooks/exhaustive-deps
  const offered = useMemo(() => (lone ? [] : aim ? kicksOn(usable, aim, live) : usable), [lone, aim, usable]) // eslint-disable-line react-hooks/exhaustive-deps
  // again whenever a position has been played out: the board drops its marks for each new one, the first after a refresh too
  useLayoutEffect(() => scene?.mark({ ways: offered, roll: canRoll }), [scene, offered, canRoll, shown])

  const end = useRef(onEnd)
  end.current = onEnd
  useEffect(() => {
    if (over && settled) end.current()
  }, [over, settled])

  const throwIt = () => {
    if (!canRoll) return
    // an even chance of each: 252 is the last multiple of six in a byte
    let r = 255
    while (r >= 252) r = crypto.getRandomValues(new Uint8Array(1))[0]
    change((l) => (same(l) ? roll(l, who, 1 + (r % 6)) : undefined))
  }
  /** nothing has happened since what's on the screen: after a six, a second quick tap would roll or move again */
  const same = (l: Live) => (l.die?.n ?? 0) === (live.die?.n ?? 0) && (l.last?.n ?? 0) === (live.last?.n ?? 0)
  const play = (w: Way) => {
    setAim(null)
    change((l) => (same(l) ? move(l, who, w) : undefined))
  }
  const toggle = (k: number) => {
    const next = chosen.includes(k) ? chosen.filter((x) => x !== k) : [...chosen, k]
    sound('tap')
    setAim(null)
    setNo(null)
    setUsing(next.length ? next : [k])
  }
  // only one thing to do: it's done after a beat
  useEffect(() => {
    if (!lone) return
    const t = setTimeout(() => play(ways[0]), ALONE_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lone, ways])
  // Enter / Space rolls
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && canRoll && !(e.target instanceof HTMLElement && e.target.closest('button, input, textarea'))) {
        e.preventDefault()
        throwIt()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  /* ── fingers on the 3D board (the flat one has its own) ── */
  /** your own token moves on; a rival's is kicked, once it's clear which of yours does it */
  const pick = (c: Color, i: number) => {
    const w = onward(offered.filter((x) => isTok(x, { c, i })))
    if (w) return play(w)
    const by = kicksOn(offered, { c, i }, live)
    if (by.length === 1) return play(by[0])
    sound('tap')
    setAim(aim || !by.length ? null : { c, i })
  }
  const explain = (c: Color, i: number) => {
    if (!free || !live.rolled || lone) return
    sound('tick')
    setAim(null)
    setNo(whyNot(live, c, i, total))
  }
  /** is this tap for the die? With a move open too, only right on it */
  const onDie = (p: [number, number] | null) => {
    const [x, y] = YARD[colorsOf(live, who)[0] ?? 'yellow']
    return !both || (!!p && Math.hypot(p[0] - x - 3, p[1] - y - 3) < DIE_REACH)
  }
  const down = (e: PointerEvent) => {
    if (e.button || !scene || !canRoll || !onDie(scene.at(e.clientX, e.clientY))) return
    e.currentTarget.setPointerCapture(e.pointerId)
    scene.shake(true)
  }
  const up = (e: PointerEvent) => {
    if (e.button || !scene) return
    scene.shake(false)
    const p = scene.at(e.clientX, e.clientY)
    if (canRoll && onDie(p)) return throwIt()
    if (!p || !free || !live.rolled || lone) return
    let hit: (() => void) | undefined
    let far = REACH
    const near = ([x, y]: [number, number], act: () => void) => {
      const d = Math.hypot(p[0] - x, p[1] - y)
      if (d < far) [hit, far] = [act, d]
    }
    for (const w of offered) {
      const pos = live.tokens[w.c]![w.i]
      const own = () => pick(w.c, w.i)
      // a token waiting in its yard: anywhere in the yard will do
      const [yx, yy] = YARD[w.c]
      if (pos === 0 && p[0] > yx && p[0] < yx + 6 && p[1] > yy && p[1] < yy + 6) return own()
      near(scene.spot(w.c, w.i, pos), own)
      for (const a of w.aims) near(scene.spot(a.c, a.i, live.tokens[a.c]![a.i]), () => pick(a.c, a.i))
      if (!w.aims.length) near(scene.spot(w.c, w.i, w.end), () => play(w))
    }
    if (hit) return (hit as () => void)()
    // nothing to do there: if it's a token, say why
    for (const c of allColors(live)) live.tokens[c]?.forEach((pos, i) => near(scene.spot(c, i, pos), () => explain(c, i)))
    if (hit) (hit as () => void)()
    else setAim(null)
  }

  /* ── what to say ── */
  const name = (s: Seat) => (s === me ? 'You' : (seats[s]?.name ?? `Player ${s + 1}`))
  const d = live.die
  const throwing = !settled && !!d && d.n !== shown.live.die?.n
  const roller = doing(live, shown.live)
  const line = (() => {
    if (over && settled) return `${name(live.winner!)} ${live.winner === me ? 'bring' : 'brings'} them all home!`
    if (throwing) return !beat ? `${name(d.s)} rolled…` : d.none ? (stuck(shown.live, d.s) ? `${d.v}. Needs a six to come out` : `${d.v}, no move`) : `${name(d.s)} rolled ${d.v}`
    if (!settled) return beat === 'kick' ? 'Kicked!' : `${name(roller)} rolled ${d?.v ?? ''}`
    if (no) return no
    const bonus = d?.v === 6 && d.s === who && !d.none
    if (both && !aim) return usable.length ? 'Roll again, or move' : `No move with ${total}. Roll again`
    if (canRoll && !aim) return bonus ? 'Six! Roll again' : who === me ? 'Roll' : `${name(who)}, roll`
    if (live.rolled && free && !lone) {
      if (aim) return 'Kick with which token?'
      if (!usable.length) return `No move with ${total}`
      const mine = usable.filter((w) => w.n === total)
      const out = total !== 6 && mine.length < usable.length ? ', or bring one out' : ''
      if (!mine.length) return `No move with ${total}${out}`
      if (mine.some((w) => w.back || w.kick === 'line')) return `${total}: tap their token to kick${out}`
      if (mine.some((w) => w.kicks.length)) return `${total}: you can kick${out || '!'}`
      if (out) return `${total}: pick a token${out}`
      return `${total}: pick a token${total === 6 && exitBlocked(live, who) ? ' · way out blocked' : ''}`
    }
    return live.rolled ? `${name(who)} rolled ${d!.v}` : `${name(who)} ${who === me ? 'are' : 'is'} rolling…`
  })()

  /* ── the players' faces, painted in their yards ── */
  const heads = useRef(new Map<Seat, HTMLElement>())
  const inPlay = allColors(live).join()
  const [drawn, setDrawn] = useState(0)
  const redraw = useCallback(() => setDrawn((n) => n + 1), [])
  useEffect(() => {
    if (!scene) return
    let alive = true
    const list = orderOf(live).map(async (s) => {
      const svg = heads.current.get(s)?.querySelector('svg')
      const im = svg && (await imageOf(svg).catch(() => null))
      return im ? colorsOf(live, s).map((c) => [c, im] as const) : []
    })
    Promise.all(list).then((all) => alive && scene.faces(Object.fromEntries(all.flat())))
    return () => void (alive = false)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [scene, inPlay, drawn])

  const playing = orderOf(live)
  const colours = (cs: Color[]) => ({ '--yard': PAINT[cs[0]], '--yard2': PAINT[cs.at(-1)!], '--on': cs[0] === 'yellow' ? '#1c1512' : '#fff' }) as CSSProperties
  const busy = colorsOf(live, roller)
  const flatUp = !scene && !waiting

  return (
    <main className={`chm chm--room chm--day ldt${flatUp ? ' ldt--flat' : ''}`} data-settled={settled}>
      {seats.map((p, s) => {
        const cs = colorsOf(live, s)
        if (!p || !playing.includes(s) || !cs.length) return null
        const turn = on && roller === s && !(over && settled)
        const home = homeOf(shown.live, s)
        return (
          <div key={s} className={`ch-strip ldt-plate ldt-plate--${cornerOf(cs[0], bottom)}${turn ? ' ldt-plate--turn' : ''}`} style={colours(cs)}>
            <ScoreCard
              p={p}
              you={s === me}
              active={me === null && hands && turn}
              turn={turn}
              score={Math.round(progress(shown.live, s) * 100)}
              value={
                <span className="ldt-home" role="img" aria-label={`${homeCount(shown.live, s)} home`}>
                  {home.map(({ c, n }) => <span key={c}>{[0, 1, 2, 3].map((k) => <i key={k} className={k < n ? 'in' : undefined} />)}</span>)}
                </span>
              }
            />
          </div>
        )
      })}

      <div className="ch-stage">
        <div
          className={`ch-board${canRoll || offered.length ? ' ch-board--live' : ''}${scene ? ' ch-board--3d' : waiting ? ' ch-board--wait' : ''}`}
          onPointerDown={down}
          onPointerUp={up}
          onPointerCancel={() => scene?.shake(false)}
        >
          <div className="ch-grid">
            <LudoBoard
              colors={allColors(live)}
              bottom={bottom}
              tokens={flatTokens}
              pickable={offered}
              rivals={offered.flatMap((w) => w.aims)}
              pulse={[...new Set(offered.filter((w) => live.tokens[w.c]?.[w.i] === 0).map((w) => w.c))]}
              onToken={pick}
              onOther={explain}
            />
          </div>
          <div ref={host} className="ch3d" />
        </div>
      </div>

      <div className="ldt-foot">
        {hand.length > 1 && !over && (
          <div className="ldt-hand" role="group" aria-label={free ? 'Your dice: tap to choose which to use' : 'Dice in hand'}>
            {hand.map((v, k) => (
              <button key={k} type="button" className="ldt-pip" aria-pressed={free && chosen.includes(k)} aria-label={String(v)} disabled={!free || !ways.length} onClick={() => toggle(k)}>
                <Pips v={v} />
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          className={`ldt-bar${canRoll ? ' ldt-bar--go' : ''}`}
          style={busy.length ? colours(busy) : undefined}
          disabled={!canRoll}
          onPointerDown={() => scene?.shake(true)}
          onPointerLeave={() => scene?.shake(false)}
          onPointerCancel={() => scene?.shake(false)}
          onClick={throwIt}
        >
          <span role="status">{line}</span>
        </button>
        {flatUp && (
          <span className={`ld-die${flat.shaking ? ' ld-die--shake' : ''}`} style={{ '--die-tint': PAINT[busy[0] ?? 'yellow'] } as CSSProperties}>
            <Die3D v={d?.v ?? 6} n={d?.n ?? 0} />
          </span>
        )}
      </div>

      <div className="ldt-heads" aria-hidden="true">
        {seats.map((p, s) => p && (
          <span key={p.id} ref={(el) => void (el ? heads.current.set(s, el) : heads.current.delete(s))}>
            <Portrait id={p.id} onChange={redraw} />
          </span>
        ))}
      </div>
    </main>
  )
}

/** nobody out on the board: only a six will do */
const stuck = (live: Live, s: Seat) => colorsOf(live, s).every((c) => (live.tokens[c] ?? []).every((p) => p === 0 || p === HOME))

/** a player's head, off the page, for the paint in their yard */
function Portrait({ id, onChange }: { id: string; onChange: () => void }) {
  const look = usePlayerLook(id) ?? 'bot'
  const wear = usePlayerWear(id)
  useEffect(onChange, [look, wear.join(), onChange]) // eslint-disable-line react-hooks/exhaustive-deps
  return <PaperHead who={PAPER[look]} wear={wear} size={200} mood="smug" />
}
