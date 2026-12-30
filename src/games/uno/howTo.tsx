import { CardShow, type CardTable, type Put, type ShowCard } from '../../components/CardShow'
import type { Pictures } from '../../components/Pictures'
import { UnoBack, UnoCard } from './Cards'

/* Uno in five moving pictures (components/CardShow.tsx). */
interface Card extends ShowCard {
  /** the colour called with a Wild */
  named?: number
}
type Show = CardTable<Card>

/** card numbers: colour (red, yellow, green, blue), then a number or 'skip' | 'reverse' | '+2' */
const card = (colour: 0 | 1 | 2 | 3, face: number | 'skip' | 'reverse' | '+2') =>
  colour * 25 + (typeof face === 'number' ? (face === 0 ? 0 : face * 2 - 1) : { skip: 19, reverse: 21, '+2': 23 }[face])
const RED = 0, YELLOW = 1, GREEN = 2, BLUE = 3
const WILD = 100

const HAND_Y = 52
const CALL = { text: 'Uno!', x: 82, y: HAND_Y }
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
    { ms: 1000, turn: 'You', put: { a: onto(50) }, button: CALL },
    { ms: 700, turn: 'You', button: CALL, tap: [82, HAND_Y] },
    { ms: 1500, turn: 'You', say: { text: 'Uno!', x: 78, y: 28, big: true } },
    { ms: 1400, turn: 'Ama', put: { x: onto(50) } },
    { ms: 2300, turn: 'You', put: { b: onto(50) }, say: { text: 'You win!', x: 79, y: 28, big: true } },
  ],
}

const scene = (show: Show) => (playing: boolean, onLine: (line: number) => void) => (
  <CardShow show={show} className="uno-show" back={<UnoBack />} face={(c) => <UnoCard k={c.k} named={c.named} />} playing={playing} onLine={onLine} />
)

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
