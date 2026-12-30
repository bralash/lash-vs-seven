import { CardShow, type CardStep, type CardTable, type Put, type ShowCard } from '../../components/CardShow'
import type { Pictures } from '../../components/Pictures'
import { Back, Card } from './Cards'

/* Spar in six moving pictures (components/CardShow.tsx). Every card played follows the real rules. */

const RANKS = ['6', '7', '8', '9', '10', 'J', 'Q', 'K', 'A']
/** a card by name, e.g. '10♥', as its number in the pack (engine.ts) */
const card = (name: string) => '♠♥♦♣'.indexOf(name.slice(-1)) * 9 + RANKS.indexOf(name.slice(0, -1))

const HAND_Y = 52
const TABLE_Y = 29
const mine = (name: string, x: number): ShowCard => ({ k: card(name), x, y: HAND_Y, face: true })
const theirs = (name: string, x: number): ShowCard => ({ k: card(name), x, y: 9, far: true })
/** onto the player's own pile, as on the real table */
const onto = (x: number): Partial<Put> => ({ x, y: TABLE_Y, face: true, far: false, up: false, dim: false })
const HERS = onto(41)
const YOURS = onto(57)
const who: CardTable['who'] = { You: [12, HAND_Y], Ama: [76, 9] }
const say = (text: string, big = false) => ({ text, x: big ? 57 : 82, y: big ? HAND_Y : TABLE_Y, big })

const FOLLOW: CardTable = {
  who,
  cards: {
    x: theirs('9♥', 45), y: theirs('J♣', 50), z: theirs('8♠', 55),
    a: mine('7♥', 30), b: mine('K♥', 45), c: mine('A♣', 60), d: mine('10♦', 75),
  },
  steps: [
    { ms: 800, turn: 'Ama' },
    { ms: 1000, turn: 'You', put: { x: HERS } },
    { ms: 1300, turn: 'You', put: { c: { dim: true }, d: { dim: true } } },
    { ms: 800, turn: 'You', put: { b: { up: true } }, tap: [45, HAND_Y] },
    { ms: 2400, turn: 'You', put: { b: YOURS }, say: say('You win it'), line: 1 },
  ],
}

const NONE: CardTable = {
  who,
  cards: {
    x: theirs('8♦', 45), y: theirs('J♣', 50), z: theirs('10♣', 55),
    a: mine('A♣', 36), b: mine('Q♥', 52), c: mine('9♠', 68),
  },
  steps: [
    { ms: 800, turn: 'Ama' },
    { ms: 1500, turn: 'You', put: { x: HERS } },
    { ms: 800, turn: 'You', put: { a: { up: true } }, tap: [36, HAND_Y] },
    { ms: 2100, turn: 'Ama', put: { a: YOURS }, say: say('Ama wins it') },
    { ms: 1900, turn: 'You', put: { y: HERS }, line: 1 },
  ],
}

/** Ama leads and wins four in a row; you take the fifth */
const ROUND: [string, string][] = [['K♥', '7♥'], ['Q♦', '8♦'], ['K♣', '9♣'], ['J♥', '10♥'], ['9♠', 'Q♠']]
const LAST: CardTable = {
  who,
  cards: Object.fromEntries(ROUND.flatMap(([hers, yours], i) => [[`x${i}`, theirs(hers, 40 + i * 5)], [`a${i}`, mine(yours, 30 + i * 13.5)]])),
  steps: [
    { ms: 800, turn: 'Ama' },
    ...ROUND.flatMap((_, i): CardStep[] => {
      const last = i === 4
      return [
        { ms: last ? 1100 : 450, turn: last ? 'You' : 'Ama', put: { [`x${i}`]: HERS }, line: last ? 1 : 0, say: i && !last ? say(`Ama: ${i}`) : undefined },
        { ms: last ? 2500 : 550, turn: last ? 'You' : 'Ama', put: { [`a${i}`]: YOURS }, line: last ? 1 : 0, say: last ? say('+1 to you', true) : say(`Ama: ${i + 1}`) },
      ]
    }),
  ],
}

const SMALL: CardTable = {
  who,
  cards: { x: theirs('Q♦', 47), y: theirs('K♥', 53), a: mine('7♠', 44), b: mine('6♣', 60) },
  steps: [
    { ms: 1000, turn: 'You' },
    { ms: 800, turn: 'You', put: { a: { up: true } }, tap: [44, HAND_Y], line: 1 },
    { ms: 900, turn: 'Ama', put: { a: YOURS }, line: 1 },
    { ms: 1500, turn: 'You', put: { x: HERS }, say: say('Yours: 2'), line: 1 },
    { ms: 900, turn: 'Ama', put: { b: YOURS } },
    { ms: 1700, turn: 'You', put: { y: HERS }, say: say('Yours: 3') },
    { ms: 2200, turn: 'You', say: say('5 points!', true), line: 1 },
  ],
}

const away = (name: string, x: number): ShowCard => ({ ...mine(name, x), y: 80 })
const DROP: CardTable = {
  who,
  cards: {
    x: theirs('J♥', 47), y: theirs('8♦', 53),
    a: mine('A♥', 44), b: mine('K♥', 60),
    // the second go: these come up once the first are gone
    c: away('A♦', 44), d: away('8♣', 60),
    p: { ...theirs('7♥', 47), y: -20 }, q: { ...theirs('J♣', 53), y: -20 },
  },
  steps: [
    { ms: 900, turn: 'You', button: { text: 'Drop all', x: 82, y: HAND_Y } },
    { ms: 700, turn: 'You', button: { text: 'Drop all', x: 82, y: HAND_Y }, tap: [82, HAND_Y] },
    { ms: 1200, turn: 'You', put: { a: onto(50), b: onto(60) } },
    { ms: 1900, turn: 'You', put: { x: { x: 34, y: 16, face: true, far: true }, y: { x: 24, y: 16, face: true, far: true } }, say: say('All yours') },
    { ms: 600, put: { a: { y: 90 }, b: { y: 90 }, x: { y: -20 }, y: { y: -20 } }, line: 1 },
    { ms: 900, turn: 'You', put: { c: { y: HAND_Y }, d: { y: HAND_Y }, p: { y: 9 }, q: { y: 9 } }, button: { text: 'Drop all', x: 82, y: HAND_Y }, line: 1 },
    { ms: 700, turn: 'You', button: { text: 'Drop all', x: 82, y: HAND_Y }, tap: [82, HAND_Y], line: 1 },
    { ms: 1000, turn: 'You', put: { c: onto(50), d: onto(60) }, line: 1 },
    { ms: 2500, turn: 'Ama', put: { q: onto(36) }, say: say('Gba! −3', true), line: 1 },
  ],
}

const LOW = ['6♠', '7♥', '9♥', '8♦', '9♣']
const FRESH = ['K♠', '10♥', 'A♥', 'J♦', '7♣']
const NO10_BUTTON = { text: 'No 10', x: 84, y: TABLE_Y }
const NO10: CardTable = {
  who: { You: [12, HAND_Y], Ama: [76, 9] },
  deck: [16, 27],
  cards: {
    ...Object.fromEntries([45, 48, 51, 54, 57].map((x, i) => [`x${i}`, theirs('8♠', x)])),
    ...Object.fromEntries(FRESH.map((n, i) => [`n${i}`, { k: card(n), x: 16, y: 27 }])),
    ...Object.fromEntries(LOW.map((n, i) => [`a${i}`, mine(n, 30 + i * 13.5)])),
  },
  steps: [
    { ms: 1500, turn: 'You', button: NO10_BUTTON },
    { ms: 700, turn: 'You', button: NO10_BUTTON, tap: [84, TABLE_Y] },
    { ms: 2000, turn: 'You', put: Object.fromEntries(LOW.map((_, i) => [`a${i}`, { x: 34 + i * 9, y: 26, far: true }])), line: 1 },
    { ms: 2300, turn: 'You', put: { ...Object.fromEntries(LOW.map((_, i) => [`a${i}`, { x: 120 }])), ...Object.fromEntries(FRESH.map((_, i) => [`n${i}`, { x: 30 + i * 13.5, y: HAND_Y, face: true }])) }, say: { text: 'Five new ones', x: 56, y: TABLE_Y } },
  ],
}

const scene = (show: CardTable) => (playing: boolean, onLine: (line: number) => void) => (
  <CardShow show={show} className="sp-show" back={<Back />} face={(c) => <Card k={c.k} />} playing={playing} onLine={onLine} />
)

export const sparPictures: Pictures = {
  goal: 'Win the last card of the round to score.',
  list: [
    { title: 'Play the same suit', lines: ['If you have the suit, you must play it.', 'The highest card of that suit wins.'], scene: scene(FOLLOW) },
    { title: 'Don’t have the suit?', lines: ['Play any card, but it can’t win.', 'Whoever wins plays first next time.'], scene: scene(NONE) },
    { title: 'Only the last card counts', lines: ['Five cards each. Losing the first four is fine.', 'Win the fifth and you get the point.'], scene: scene(LAST) },
    { title: 'Finish with a 6 or a 7', lines: ['Win the last one with a 7 for 2, or a 6 for 3.', 'Win the last two like that and both count.'], scene: scene(SMALL) },
    { title: 'Sure you’ll win? Drop all', lines: ['On your turn to start, lay them all down.', 'If anyone can beat one, it’s Gba: you lose 3.'], scene: scene(DROP) },
    { title: 'Nothing above a 9? Swap', lines: ['Before you play, tap No 10 to swap all.', 'Everyone gets to see the old ones.'], scene: scene(NO10) },
  ],
}
