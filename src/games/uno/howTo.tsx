import { useEffect, useMemo, useState, type CSSProperties } from 'react'
import type { Pictures } from '../../components/Pictures'
import { UnoBack, UnoCard } from './Cards'

/*
 * Uno in five moving pictures. Each is a few cards on a small table and a list of steps; a step says
 * which cards move and where, and the cards slide there. Places are in hundredths of the picture's
 * width (it's 100 × 64), measured to the middle of a card.
 */
interface Put {
  x: number
  y: number
  /** face up */
  face?: boolean
  /** smaller, for a hand across the table */
  far?: boolean
  /** lifted, about to be played */
  up?: boolean
  dim?: boolean
}
interface Step {
  ms: number
  /** what changes for each card (by its key) */
  put?: Record<string, Partial<Put>>
  turn?: Who
  /** a few words on the table */
  say?: { text: string; x: number; y: number; big?: boolean }
  tap?: [number, number]
  /** the Uno! button is out */
  button?: boolean
  /** which of the lines under the picture this is */
  line?: number
}
type Who = 'You' | 'Ama' | 'Kofi'
interface Card extends Put {
  /** the card's number in the pack (engine.ts) */
  k: number
  named?: number
}
interface Show {
  cards: Record<string, Card>
  who: Partial<Record<Who, [number, number]>>
  deck?: [number, number]
  steps: Step[]
}

/** card numbers: colour (red, yellow, green, blue), then a number or 'skip' | 'reverse' | '+2' */
const card = (colour: 0 | 1 | 2 | 3, face: number | 'skip' | 'reverse' | '+2') =>
  colour * 25 + (typeof face === 'number' ? (face === 0 ? 0 : face * 2 - 1) : { skip: 19, reverse: 21, '+2': 23 }[face])
const RED = 0, YELLOW = 1, GREEN = 2, BLUE = 3
const WILD = 100

const HAND_Y = 52
const mine = (k: number, x: number): Card => ({ k, x, y: HAND_Y, face: true })
const theirs = (k: number, x: number): Card => ({ k, x, y: 9, far: true })
const down = (k: number, x: number): Card => ({ k, x, y: 28, face: true })
/** onto the pile at `x` */
const onto = (x: number): Partial<Put> => ({ x, y: 28, face: true, far: false, up: false, dim: false })

const MATCH: Show = {
  who: { You: [14, HAND_Y], Ama: [72, 9] },
  cards: {
    top: down(card(RED, 7), 50),
    a: mine(card(RED, 2), 36),
    b: mine(card(GREEN, 5), 52),
    c: mine(card(YELLOW, 9), 68),
    x: theirs(card(BLUE, 2), 46),
    y: theirs(card(GREEN, 8), 51),
    z: theirs(card(RED, 1), 56),
  },
  steps: [
    { ms: 1300, turn: 'You' },
    { ms: 900, turn: 'You', put: { a: { up: true } }, tap: [36, HAND_Y] },
    { ms: 1900, turn: 'You', put: { a: onto(50) }, say: { text: 'Same colour', x: 79, y: 28 } },
    { ms: 2200, turn: 'Ama', put: { x: onto(50) }, say: { text: 'Same number', x: 79, y: 28 } },
  ],
}

const DRAW: Show = {
  who: { You: [14, HAND_Y], Ama: [72, 9] },
  deck: [32, 28],
  cards: {
    top: down(card(BLUE, 6), 52),
    x: theirs(card(GREEN, 1), 46),
    y: theirs(card(GREEN, 8), 51),
    z: theirs(card(RED, 1), 56),
    a: mine(card(GREEN, 5), 34),
    b: mine(card(YELLOW, 9), 50),
    c: mine(card(RED, 3), 66),
    d: { k: card(BLUE, 2), x: 32, y: 28 },
  },
  steps: [
    { ms: 1700, turn: 'You', put: { a: { dim: true }, b: { dim: true }, c: { dim: true } }, say: { text: 'Nothing fits', x: 80, y: 28 } },
    { ms: 800, turn: 'You', tap: [32, 28] },
    { ms: 1700, turn: 'You', put: { d: { x: 82, y: HAND_Y, face: true, up: true } }, say: { text: 'This fits!', x: 80, y: 28 }, line: 1 },
    { ms: 2000, turn: 'Ama', put: { d: onto(52) }, line: 1 },
  ],
}

const SPECIAL: Show = {
  who: { You: [14, HAND_Y], Ama: [20, 19], Kofi: [80, 19] },
  cards: {
    top: down(card(RED, 4), 50),
    a: mine(card(RED, 'skip'), 36),
    b: mine(card(YELLOW, 5), 52),
    c: mine(card(BLUE, 8), 68),
    x: theirs(card(GREEN, 1), 15),
    y: theirs(card(GREEN, 8), 20),
    z: { ...theirs(WILD, 25), named: BLUE },
    p: theirs(card(YELLOW, 1), 75),
    q: theirs(card(RED, 'reverse'), 80),
    r: theirs(card(GREEN, 2), 85),
  },
  steps: [
    { ms: 1300, turn: 'You' },
    { ms: 2300, turn: 'Kofi', put: { a: onto(50) }, say: { text: 'Skipped!', x: 20, y: 30 } },
    { ms: 2300, turn: 'Ama', put: { q: onto(50) }, say: { text: 'Back to Ama', x: 80, y: 30 }, line: 1 },
    { ms: 2000, turn: 'Ama', put: { z: onto(50) }, say: { text: '“Blue!”', x: 20, y: 30 }, line: 2 },
    { ms: 1700, turn: 'You', put: { c: { up: true }, b: { dim: true } }, line: 2 },
  ],
}

const STACK: Show = {
  who: { You: [14, HAND_Y], Ama: [20, 19], Kofi: [80, 19] },
  deck: [37, 30],
  cards: {
    top: down(card(YELLOW, 6), 55),
    d1: { k: 60, x: 37, y: 30 },
    d2: { k: 61, x: 37, y: 30 },
    d3: { k: 62, x: 37, y: 30 },
    d4: { k: 63, x: 37, y: 30 },
    a: mine(card(BLUE, '+2'), 36),
    b: mine(card(GREEN, 5), 52),
    c: mine(card(RED, 8), 68),
    x: theirs(card(GREEN, 1), 8),
    y: theirs(card(GREEN, 8), 13),
    p: theirs(card(GREEN, 3), 75),
    q: theirs(card(YELLOW, '+2'), 80),
    r: theirs(card(GREEN, 2), 85),
  },
  steps: [
    { ms: 1000, turn: 'Kofi' },
    { ms: 1700, turn: 'You', put: { q: onto(55) }, say: { text: '+2', x: 73, y: 30, big: true } },
    { ms: 900, turn: 'You', put: { a: { up: true } }, tap: [36, HAND_Y], say: { text: '+2', x: 73, y: 30, big: true } },
    { ms: 1700, turn: 'Ama', put: { a: onto(55) }, say: { text: '+4', x: 73, y: 30, big: true } },
    {
      ms: 2600,
      turn: 'Ama',
      put: { d1: { x: 18, y: 9, far: true }, d2: { x: 23, y: 9, far: true }, d3: { x: 28, y: 9, far: true }, d4: { x: 33, y: 9, far: true } },
      say: { text: 'Draws 4', x: 16, y: 30 },
      line: 1,
    },
  ],
}

const LAST: Show = {
  who: { You: [14, HAND_Y], Ama: [72, 9] },
  cards: {
    top: down(card(GREEN, 3), 50),
    a: mine(card(GREEN, 9), 42),
    b: mine(card(RED, 1), 58),
    x: theirs(card(GREEN, 1), 46),
    y: theirs(card(BLUE, 8), 51),
    z: theirs(card(YELLOW, 1), 56),
  },
  steps: [
    { ms: 1000, turn: 'You' },
    { ms: 800, turn: 'You', put: { a: { up: true } }, tap: [42, HAND_Y] },
    { ms: 1000, turn: 'You', put: { a: onto(50) }, button: true },
    { ms: 700, turn: 'You', button: true, tap: [82, HAND_Y] },
    { ms: 1500, turn: 'You', say: { text: 'Uno!', x: 78, y: 28, big: true } },
    { ms: 1400, turn: 'Ama', put: { x: onto(50) } },
    { ms: 2300, turn: 'You', put: { b: onto(50) }, say: { text: 'You win!', x: 79, y: 28, big: true } },
  ],
}

type Placed = Card & { z: number }
/** where every card is at each step: a card stays put until a step moves it, and the last moved is on top */
function layOut({ cards, steps }: Show): Record<string, Placed>[] {
  let now = Object.fromEntries(Object.entries(cards).map(([key, c]) => [key, { ...c, z: 0 }]))
  return steps.map((s, i) => {
    now = { ...now }
    for (const [key, p] of Object.entries(s.put ?? {})) now[key] = { ...now[key], ...p, z: i + 1 }
    return now
  })
}

const at = (x: number, y: number) => ({ '--x': x, '--y': y }) as CSSProperties

function Scene({ show, playing, onLine }: { show: Show; playing: boolean; onLine: (line: number) => void }) {
  const [t, setT] = useState({ run: 0, i: 0 })
  const spots = useMemo(() => layOut(show), [show])
  const step = show.steps[t.i]
  const line = step.line ?? 0
  // swiped away: back to the start, ready for next time
  useEffect(() => {
    if (!playing) setT((x) => ({ run: x.run + 1, i: 0 }))
  }, [playing])
  useEffect(() => onLine(line), [line, onLine])
  useEffect(() => {
    if (!playing) return
    const id = setTimeout(() => setT((x) => (x.i + 1 < show.steps.length ? { ...x, i: x.i + 1 } : { run: x.run + 1, i: 0 })), show.steps[t.i].ms)
    return () => clearTimeout(id)
  }, [playing, t, show])
  return (
    // a new run is a new table, so the cards fade in afresh rather than all sliding back
    <div className="uno-show" key={t.run}>
      {show.deck && <span className="uno-show__card" style={at(...show.deck)}><UnoBack /></span>}
      {Object.entries(spots[t.i]).map(([key, c]) => (
        <span
          key={key}
          className={`uno-show__card${c.face ? ' is-face' : ''}${c.far ? ' is-far' : ''}${c.up ? ' is-up' : ''}${c.dim ? ' is-dim' : ''}`}
          style={{ ...at(c.x, c.y), zIndex: c.z }}
        >
          <UnoBack />
          <UnoCard k={c.k} named={c.named} />
        </span>
      ))}
      {Object.entries(show.who).map(([who, [x, y]]) => (
        <span key={who} className={`uno-show__who${step.turn === who ? ' is-turn' : ''}`} style={at(x, y)}>{who}</span>
      ))}
      {step.button && <span className="uno-show__uno" style={at(82, HAND_Y)}>Uno!</span>}
      {step.say && <span key={step.say.text} className={`uno-show__say${step.say.big ? ' uno-show__say--big' : ''}`} style={at(step.say.x, step.say.y)}>{step.say.text}</span>}
      {step.tap && <span key={`tap${t.i}`} className="uno-show__tap" style={at(...step.tap)} />}
    </div>
  )
}

const scene = (show: Show) => (playing: boolean, onLine: (line: number) => void) => <Scene show={show} playing={playing} onLine={onLine} />

export const unoPictures: Pictures = {
  goal: 'First to finish their cards wins.',
  list: [
    { title: 'Match the colour or the number', lines: ['Tap a card twice to play it.'], scene: scene(MATCH) },
    { title: 'Nothing fits? Draw one', lines: ['Tap the deck.', 'If the new card fits, you can play it.'], scene: scene(DRAW) },
    {
      title: 'Special cards',
      lines: ['Skip: the next player misses a go.', 'Reverse: back the other way. With two players, it’s a Skip.', 'Wild: goes on anything. You pick the colour.'],
      scene: scene(SPECIAL),
    },
    {
      title: 'Got a +2? Pass it on',
      lines: ['Add your own +2 or +4, and the next player gets the lot.', 'Nothing to add? Draw them all, and your turn is over.'],
      scene: scene(STACK),
    },
    { title: 'One card left? Tap Uno!', lines: ['Forget, and if someone catches you, you draw 2.'], scene: scene(LAST) },
  ],
}
