import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { useSound } from '../../lib/sound'
import type { Seat } from '../../lobby/rooms'
import type { Seated } from '../../match/types'
import { NumberPad, SudokuBoard, type Owner } from './Board'
import { BOXES, PEERS, TO_WIN, boxName, boxOf, colOf, rowOf } from './engine'

interface Props {
  puzzle: string
  solution: string
  grid: string
  by: Owner[]
  owner: Owner[]
  seats: [Seated | null, Seated | null]
  /** who's writing on this phone */
  me: Seat
  /** taking turns on one phone, rather than a race */
  turns?: boolean
  live: boolean
  winner: Owner
  rival?: { p: Seated | null; got: number[] }
  notes: number[]
  setNotes: (change: (n: number[]) => number[]) => void
  wait?: { from: number; until: number } | null
  /** taking turns: how much of this go is left, 0–1 */
  left?: number
  /** something that matters more than the game's own news (they've disconnected) */
  alert?: string | null
  /** the last go that ran out: which, and whose */
  timedOut?: { n: number; seat: Seat } | null
  hud: ReactNode
  onRight: (i: number, d: number) => void
  onWrong: (i: number, d: number) => void
}

/** The board, the numbers and the line of news over them: everything both ways of playing share. */
export function Table({ puzzle, solution, grid, by, owner, seats, me, turns, live, winner, rival, notes, setNotes, wait, left, alert, timedOut, hud, onRight, onWrong }: Props) {
  const { play: sound } = useSound()
  const [selected, setSelected] = useState(-1)
  const [held, setHeld] = useState(0)
  const [pencil, setPencil] = useState(false)
  const [said, setSaid] = useState<{ text: string; bad?: boolean } | null>(null)
  const [shake, setShake] = useState<{ at: number[]; digit: string; n: number }>({ at: [], digit: '', n: 0 })
  const waiting = !!wait && Date.now() < wait.until
  const name = (s: Seat) => seats[s]?.name ?? `Player ${s + 1}`

  useEffect(() => {
    if (!said) return
    const t = setTimeout(() => setSaid(null), 2600)
    return () => clearTimeout(t)
  }, [said])
  useEffect(() => {
    const t = setTimeout(() => setShake((s) => ({ ...s, at: [] })), 1200)
    return () => clearTimeout(t)
  }, [shake.n])

  // a box changes hands: say so, and rub out the notes its numbers settle
  const owners = useRef(owner)
  const key = owner.join()
  useEffect(() => {
    const fresh = owner.flatMap((o, b) => (o !== owners.current[b] && o !== -1 ? [b] : []))
    owners.current = owner
    if (!fresh.length) return
    const b = fresh[fresh.length - 1]
    const who = owner[b] as Seat
    sound(turns || who === me ? 'find' : 'splash')
    setSaid({ text: turns ? `${name(who)}’s box. Go again!` : who === me ? `The ${boxName(b)} is yours` : `${name(who)} takes the ${boxName(b)}` })
    setNotes((n) => n.map((m, i) => (fresh.includes(boxOf(i)) ? 0 : fresh.flatMap((f) => BOXES[f]).reduce((x, p) => (PEERS[i].includes(p) ? x & ~(1 << Number(solution[p])) : x), m))))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  useEffect(() => {
    if (!timedOut) return
    setHeld(0)
    setSaid({ text: `Time’s up for ${name(timedOut.seat)}` })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [timedOut?.n])

  const counts = useMemo(() => {
    const c = new Array(10).fill(0) as number[]
    for (const v of grid) if (v !== '.') c[Number(v)]++
    return c
  }, [grid])
  // the last of a number has gone down: nothing left in the hand
  const hand = held && counts[held] < 9 ? held : 0

  const write = useCallback((i: number, d: number) => {
    if (!live || waiting || grid[i] !== '.') return
    if (pencil) {
      setNotes((n) => n.map((m, k) => (k === i ? m ^ (1 << d) : m)))
      sound('deal')
      return
    }
    const inWay = PEERS[i].filter((p) => grid[p] === String(d))
    if (inWay.length) {
      // anyone can see this one can't be right, so it costs nothing
      const p = inWay[0]
      setShake((s) => ({ at: inWay, digit: String(d), n: s.n + 1 }))
      setSaid({ text: `There’s already a ${d} in that ${boxOf(p) === boxOf(i) ? 'box' : rowOf(p) === rowOf(i) ? 'row' : 'column'}`, bad: true })
      sound('buzz')
      return
    }
    if (solution[i] !== String(d)) {
      setShake((s) => ({ at: [i], digit: String(d), n: s.n + 1 }))
      setNotes((n) => n.map((m, k) => (k === i ? m & ~(1 << d) : m)))
      setHeld(0)
      if (turns) setSaid({ text: `Not a ${d}. ${name((1 - me) as Seat)}’s go`, bad: true })
      sound('error')
      onWrong(i, d)
      return
    }
    sound('slap')
    setSaid(null)
    setNotes((n) => n.map((m, k) => (k === i ? 0 : PEERS[i].includes(k) ? m & ~(1 << d) : m)))
    if (turns) setHeld(0)
    onRight(i, d)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live, waiting, grid, pencil, solution, turns, me, setNotes, sound, onRight, onWrong])

  const tapSquare = (i: number) => {
    if (!live) return
    setSelected(i)
    if (hand) write(i, hand)
  }
  const tapKey = useCallback((d: number) => {
    if (!live || waiting || counts[d] === 9) return
    if (hand) setHeld(hand === d ? 0 : d)
    else if (selected >= 0 && grid[selected] === '.') write(selected, d)
    else {
      setHeld(d)
      sound('deal')
    }
  }, [live, waiting, counts, hand, selected, grid, write, sound])

  // on a keyboard: the numbers, the arrows, N for notes, Esc to put a number down
  useEffect(() => {
    if (!live) return
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return
      const step = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] }[e.key]
      if (/^[1-9]$/.test(e.key)) tapKey(Number(e.key))
      else if (e.key === 'n' || e.key === 'N') setPencil((p) => !p)
      else if (e.key === 'Escape') setHeld(0)
      else if (step) {
        setHeld(0)
        setSelected((i) => (i < 0 ? 40 : Math.min(8, Math.max(0, rowOf(i) + step[0])) * 9 + Math.min(8, Math.max(0, colOf(i) + step[1]))))
      } else return
      e.preventDefault()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [live, tapKey])

  const near = rival ? owner.findIndex((o, b) => o === -1 && BOXES[b].filter((i) => puzzle[i] === '.').length - rival.got[b] === 1) : -1
  const [line, tone] = winner !== -1
    ? [`Five boxes. ${!turns && winner === me ? 'You win' : `${name(winner)} wins`}!`, 'dark']
    : alert ? [alert, 'bad']
    : waiting ? [`Wrong number. Wait ${Math.ceil((wait!.until - Date.now()) / 1000)}`, 'bad']
    : said ? [said.text, said.bad ? 'bad' : 'dark']
    : hand ? [pencil ? `Tap squares to note ${hand}` : turns ? `Tap a square that’s a ${hand}` : `Tap every square that’s a ${hand}`, '']
    : near >= 0 ? [`${rival!.p?.name ?? 'They'} needs one more: ${boxName(near)}`, `near${rival!.p?.seat ?? 1}`]
    : turns ? [`${name(me)}’s go: one number`, '']
    : ['Tap a square, then its number', '']

  return (
    <main className="su screen-in">
      <div className="mt-hud">
        {hud}
      </div>
      <p className={`su-say${tone ? ` su-say--${tone}` : ''}`} role="status">
        {line}
        {left !== undefined && live && <i style={{ '--left': left } as CSSProperties} className={left < 0.25 ? 'hot' : undefined} />}
      </p>
      <SudokuBoard puzzle={puzzle} grid={grid} by={by} owner={owner} seats={seats} rival={rival} notes={notes} selected={selected} held={hand} shake={shake} onTap={tapSquare} />
      <NumberPad counts={counts} held={hand} pencil={pencil} wait={waiting ? wait! : null} onDigit={tapKey} onPencil={() => setPencil((p) => !p)} />
    </main>
  )
}

/** between the two players: what they're playing to */
export const FirstTo = () => <div className="su-to"><span>first to</span><b>{TO_WIN}</b></div>
