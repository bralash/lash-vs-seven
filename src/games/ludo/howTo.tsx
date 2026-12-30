import { memo, useMemo, type CSSProperties } from 'react'
import { place, useSteps, type Pictures } from '../../components/Pictures'
import { LudoBoard, Pips, spot } from './Board'
import type { Color } from './engine'
import { PAINT } from './ways'

/*
 * Ludo in six moving pictures. Each looks at part of the real board: you're yellow, Ama is blue. Tokens
 * are placed by their own position numbers (engine.ts: 0 the yard, 1 the way out … 57 home), and a step
 * can walk one along square by square, as in a match.
 */
interface Tok {
  c: Color
  i: number
  pos: number
  /** nudged this far off the middle, when it shares a square */
  off?: number
}
interface Step {
  ms: number
  /** tokens that go straight to a position */
  put?: Record<string, number>
  /** a token that counts its way to a position (forwards or back) */
  walk?: [key: string, to: number]
  /** ms a square, for `walk` */
  pace?: number
  dice?: number[]
  say?: string
  /** a rival you may kick: it's ringed */
  aim?: string
  /** the token under the thumb */
  tap?: string
  line?: number
}
interface Show {
  /** the part of the board on show: its left, top and width in squares */
  view: [number, number, number]
  toks: Record<string, Tok>
  /** where the dice and the words go, in squares */
  dice: [number, number]
  say: [number, number]
  who: [string, number, number][]
  /** the word You goes along beside this token */
  you?: string
  steps: Step[]
}
interface Frame extends Omit<Step, 'put' | 'walk'> {
  pos: Record<string, number>
  /** the token counting along, and the ms it takes for a square */
  stepping?: string
  /** how many of the dice have just been thrown */
  fresh: boolean
}

const BLUE_YARD = { a1: { c: 'blue', i: 1, pos: 0 }, a2: { c: 'blue', i: 2, pos: 0 } } satisfies Record<string, Tok>
/** the bottom left: your yard and the way out of it */
const YOURS = { view: [-0.25, 7.5, 12], dice: [9.6, 10.4], say: [9.6, 12.7], who: [['You', 3, 9.55]] } satisfies Partial<Show>
/** the top right: Ama's yard and the lanes beside it */
const THEIRS = { view: [3.2, -0.25, 12], dice: [4.6, 2.4], say: [4.6, 4.35], who: [['Ama', 12, 0.55]], you: 'me' } satisfies Partial<Show>

const OUT: Show = {
  ...YOURS,
  toks: { me: { c: 'yellow', i: 1, pos: 0 }, b: { c: 'yellow', i: 0, pos: 0 }, c: { c: 'yellow', i: 2, pos: 0 }, d: { c: 'yellow', i: 3, pos: 0 } },
  steps: [
    { ms: 700 },
    { ms: 1700, dice: [3], say: 'Not yet' },
    { ms: 900, dice: [6] },
    { ms: 1500, dice: [6], put: { me: 1 }, say: 'Out!' },
    { ms: 1000, dice: [4], line: 1 },
    { ms: 1500, dice: [4], walk: ['me', 5], line: 1 },
  ],
}

const ROUND: Show = {
  view: [-0.4, -0.1, 23.75],
  dice: [19, 5],
  say: [19, 9],
  who: [],
  toks: { b: { c: 'yellow', i: 0, pos: 57, off: -0.35 }, c: { c: 'yellow', i: 1, pos: 57 }, d: { c: 'yellow', i: 2, pos: 57, off: 0.35 }, me: { c: 'yellow', i: 3, pos: 1 } },
  steps: [
    { ms: 700 },
    { ms: 700, walk: ['me', 54], pace: 60 },
    { ms: 1900, dice: [5], say: 'Too far', line: 1 },
    { ms: 1000, dice: [3], line: 1 },
    { ms: 2300, dice: [3], walk: ['me', 57], pace: 260, say: 'You win!', line: 1 },
  ],
}

const KICK: Show = {
  ...THEIRS,
  toks: { ...BLUE_YARD, a3: { c: 'blue', i: 3, pos: 0 }, x: { c: 'blue', i: 0, pos: 50 }, me: { c: 'yellow', i: 0, pos: 21 } },
  steps: [
    { ms: 1000 },
    { ms: 1100, dice: [3] },
    { ms: 250, dice: [3], walk: ['me', 24] },
    { ms: 2300, dice: [3], put: { x: 0 }, say: 'Kicked!' },
  ],
}

const MORE: Show = {
  ...THEIRS,
  toks: { ...BLUE_YARD, x: { c: 'blue', i: 0, pos: 2 }, y: { c: 'blue', i: 3, pos: 50 }, me: { c: 'yellow', i: 0, pos: 19 } },
  steps: [
    { ms: 900 },
    { ms: 1100, dice: [3], aim: 'x' },
    { ms: 800, dice: [3], aim: 'x', tap: 'x' },
    { ms: 450, dice: [3], aim: 'x', walk: ['me', 22] },
    { ms: 2100, dice: [3], put: { x: 0, me: 28 }, say: 'Kicked!' },
    { ms: 1300, dice: [4], aim: 'y', line: 1 },
    { ms: 800, dice: [4], aim: 'y', tap: 'y', line: 1 },
    { ms: 250, dice: [4], aim: 'y', walk: ['me', 24], line: 1 },
    { ms: 2100, dice: [4], put: { y: 0 }, say: 'Kicked!', line: 1 },
  ],
}

const WALL: Show = {
  ...THEIRS,
  toks: { ...BLUE_YARD, x: { c: 'blue', i: 0, pos: 48, off: -0.27 }, y: { c: 'blue', i: 3, pos: 48, off: 0.27 }, me: { c: 'yellow', i: 0, pos: 19 } },
  steps: [
    { ms: 1000 },
    { ms: 2200, dice: [4], say: 'Blocked' },
    { ms: 1000, dice: [2] },
    { ms: 1800, dice: [2], walk: ['me', 21] },
  ],
}

const SIXES: Show = {
  ...YOURS,
  toks: { me: { c: 'yellow', i: 1, pos: 1 }, b: { c: 'yellow', i: 0, pos: 0 }, c: { c: 'yellow', i: 2, pos: 0 }, d: { c: 'yellow', i: 3, pos: 0 } },
  steps: [
    { ms: 700 },
    { ms: 1500, dice: [6], say: 'Roll again' },
    { ms: 1500, dice: [6, 4] },
    { ms: 2200, dice: [6, 4], walk: ['me', 11], say: '10 squares', line: 1 },
  ],
}

/** every step played out: a walk becomes a frame for each square */
function framesOf({ toks, steps }: Show): Frame[] {
  let pos = Object.fromEntries(Object.entries(toks).map(([k, t]) => [k, t.pos]))
  let dice = ''
  return steps.flatMap(({ put, walk, ...s }) => {
    const fresh = !!s.dice && s.dice.join() !== dice
    dice = s.dice?.join() ?? ''
    if (!walk) return [{ ...s, fresh, pos: (pos = { ...pos, ...put }) }]
    const [key, to] = walk
    const out: Frame[] = []
    while (pos[key] !== to) {
      pos = { ...pos, [key]: pos[key] + Math.sign(to - pos[key]) }
      const there = pos[key] === to
      out.push({ ...s, fresh, pos, stepping: key, pace: s.pace ?? 200, ms: there ? s.ms : (s.pace ?? 200), say: there ? s.say : undefined })
    }
    return out
  })
}

const COLORS: Color[] = ['yellow', 'blue']
/** the board underneath never changes */
const Ground = memo(() => <LudoBoard colors={COLORS} bottom="yellow" tokens={[]} pickable={[]} rivals={[]} pulse={[]} onToken={() => {}} />)

function Scene({ show, playing, onLine }: { show: Show; playing: boolean; onLine: (line: number) => void }) {
  const frames = useMemo(() => framesOf(show), [show])
  const t = useSteps(frames, playing, onLine)
  const f = frames[t.i]
  const [vx, vy, w] = show.view
  /** squares to hundredths of the picture */
  const at = (x: number, y: number) => place(((x - vx) * 100) / w, ((y - vy) * 100) / w)
  const spotOf = (key: string): [number, number] => {
    const [x, y] = spot({ ...show.toks[key], pos: f.pos[key] })
    return [x + (show.toks[key].off ?? 0), y]
  }
  const pace = { '--pace': `${f.pace ?? 200}ms` } as CSSProperties
  return (
    <div className="pshow ld-show" key={t.run} style={{ '--vx': vx, '--vy': vy, '--w': w } as CSSProperties}>
      <Ground />
      {Object.entries(show.toks).map(([key, tok]) => (
        <span key={key} className={`ld-show__tok${f.stepping === key ? ' is-step' : ''}${f.aim === key ? ' is-aim' : ''}`} style={{ ...at(...spotOf(key)), ...pace, '--c': PAINT[tok.c] } as CSSProperties} />
      ))}
      {show.you && <span className={`pshow__tag ld-show__you${f.stepping === show.you ? ' is-step' : ''}`} style={{ ...at(spotOf(show.you)[0] - 1.25, spotOf(show.you)[1]), ...pace }}>You</span>}
      {show.who.map(([name, x, y]) => <span key={name} className="pshow__who" style={at(x, y)}>{name}</span>)}
      {f.dice && (
        <span className="ld-show__dice" style={at(...show.dice)}>
          {f.dice.map((v, k) => <span key={`${k}:${v}`} className={f.fresh ? 'is-new' : undefined}><Pips v={v} /></span>)}
        </span>
      )}
      {f.say && <span key={f.say} className="pshow__say" style={at(...show.say)}>{f.say}</span>}
      {f.tap && <span className="pshow__tap" style={at(...spotOf(f.tap))} />}
    </div>
  )
}

const scene = (show: Show) => (playing: boolean, onLine: (line: number) => void) => <Scene show={show} playing={playing} onLine={onLine} />

export const ludoPictures: Pictures = {
  goal: 'First to bring all their tokens home wins.',
  list: [
    { title: 'Roll a six to come out', lines: ['Nothing else gets a token out.', 'And every six gets you another roll.'], scene: scene(OUT) },
    { title: 'Go round, then home', lines: ['Clockwise, then up your own colour.', 'You need the exact number to get in.'], scene: scene(ROUND) },
    { title: 'Land on them to kick them', lines: ['They go back to their yard and need a six again.'], scene: scene(KICK) },
    { title: 'Two more ways to kick', lines: ['Straight across: tap them, and yours jumps over.', 'Behind you: tap them, and yours goes back.'], scene: scene(MORE) },
    { title: 'Two together make a wall', lines: ['Nobody can pass it, land on it or kick it.'], scene: scene(WALL) },
    { title: 'Save up your sixes', lines: ['After a six, you can roll again before moving.', 'Use the dice one by one, or all on one token.'], scene: scene(SIXES) },
  ],
}
