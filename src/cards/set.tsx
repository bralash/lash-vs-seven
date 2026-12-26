import { PAPER } from '../components/crew/paper'
import { PaperFigure } from '../components/crew/paper/kit'
import type { Look } from '../components/crew/paper/faces'
import type { OpsStyle } from '../components/OpsFace'
import type { Wear } from '../components/faces/wardrobe'
import { gameBySlug } from '../games/registry'
import type { CardState, First } from '../match/cards'
import type { Rival } from '../match/rivalry'
import { FORT, OWARE, QUICK_FOUR, rivalsBack, TROTRO, YAA_BACK, type Art } from './art'
import { BOT_BACK, CYCLOPS_BACK, DIE_BACK, PRIME_BACK } from './crew'
import { ICE_BIKE, LOOM, STAR_GATE } from './ghana'
import { BIG_HAUL, LAST_SHIP, LAST_SLOT, NAIL_BITER, QUEENLESS, QUICK_MATE, SHUTOUT, TRIPLE_JUMP, UNTOUCHED } from './moments'
import { KIOSK, LATE_TABLE, SHOP, TREE } from './places'
import { BOTTLE_KING, CARRIER, KNIGHT, RED_BAR } from './things'
import type { Kind, WinCardProps } from './WinCard'

/*
 * What's on every card: its picture, its name, the hint while it's missing, and the back, which tells how
 * you won it. When a card is won, and how many times, is decided in match/cards.ts (same ids).
 */

export type CardDef = Pick<WinCardProps, 'kind' | 'name' | 'from' | 'label' | 'art' | 'people' | 'hint' | 'count'> & {
  id: string
  /** the back, in lines of up to about 16 letters (longer ones are set smaller) */
  story: (f: First, n: number) => string[]
}
type Label = [paper: string, ink: string]

const moment = (id: string, name: string, label: Label, art: Art, hint: string[], story: CardDef['story']): CardDef => ({ id, kind: 'moment', name, from: gameBySlug(id.split(':')[0])?.name ?? '', label, art, hint, story, count: ['Done once', 'Done # times'] })
const place = (game: string, name: string, label: Label, art: Art, where: string, story: CardDef['story']): CardDef => ({ id: `place:${game}`, kind: 'place', name, from: gameBySlug(game)?.name ?? '', label, art, hint: ['Win three times', where], story, count: ['One win here', '# wins here'] })
const thing = (game: string, name: string, label: Label, art: Art, story: string[]): CardDef => ({ id: `thing:${game}`, kind: 'thing', name, from: gameBySlug(game)?.name ?? '', label, art, hint: ['Play it', 'ten times'], story: () => story, count: ['One game played', '# games played'] })
const ghana = (id: string, name: string, label: Label, art: Art, hint: string[], story: string[], count: [string, string]): CardDef => ({ id: `ghana:${id}`, kind: 'ghana', name, from: 'Ghana', label, art, hint, story: () => story, count })
const crew = (look: OpsStyle, from: string, label: Label, art: Art, mood: Look, story: string[]): CardDef => ({ id: `crew:${look}`, kind: 'crew', name: PAPER[look].name, from, label, art, people: <PaperFigure who={PAPER[look]} mood={mood} plain still />, hint: ['Win five times as', from.replace(/^T/, 't')], story: () => story, count: ['One win together', '# wins together'] })
/** who it was against, when that's known */
const them = (f: First) => f.who ?? 'them'

export const SET: { kind: Kind; title: string; how: string; cards: CardDef[] }[] = [
  {
    kind: 'moment', title: 'Moments', how: 'Something great you did against a real person',
    cards: [
      moment('connect4:quick', 'Quick four', ['#ffe3bd', '#4a230c'], QUICK_FOUR, ['Win with five discs', 'or fewer'], (f) => [`You beat ${them(f)}`, 'with five discs', 'or fewer.']),
      moment('connect4:lastslot', 'Last slot', ['#d9ddff', '#1b2358'], LAST_SLOT, ['Win with the board', 'one disc from full'], (f) => ['The board was full,', 'near enough.', `${f.who ?? 'They'} left you`, 'the last gap.']),
      moment('chess:quick', 'Quick mate', ['#ead9f5', '#3a1f52'], QUICK_MATE, ['Checkmate within', '15 moves'], (f) => [`You beat ${them(f)}`, f.n ? `in ${f.n} moves.` : 'in no time.', 'The tea was', 'still hot.']),
      moment('chess:queenless', 'Who needs a queen', ['#ffe7a1', '#1d4a44'], QUEENLESS, ['Checkmate a queen', 'without your own'], (f) => ['Yours was gone.', f.who ? `${f.who}’s wasn’t.` : 'Theirs wasn’t.', 'It didn’t help.']),
      moment('oware:haul', 'Big haul', ['#ffe0a3', '#4d2410'], BIG_HAUL, ['Take 12 seeds or more', 'in one sowing'], (f) => [f.n ? `${f.n} seeds` : 'A dozen or more', `from ${them(f)}`, 'in one go.']),
      moment('oware:nailbiter', 'Nail-biter', ['#cfeaf0', '#0f3d50'], NAIL_BITER, ['Win by two seeds', 'or fewer'], (f) => [f.score ? `${f.score[0]} to ${f.score[1]}.` : 'By a seed or two.', `${f.who ?? 'They'} would like`, 'a recount.']),
      moment('checkers:shutout', 'Shutout', ['#d8f0d2', '#1f4a2b'], SHUTOUT, ['Win without', 'losing a piece'], (f) => [`${f.who ?? 'They'} took`, 'nothing.', 'Not one.']),
      moment('checkers:triple', 'Triple jump', ['#ffd9e4', '#5a1232'], TRIPLE_JUMP, ['Capture three', 'in one move'], (f) => ['Hop, hop, hop.', 'Three of', f.who ? `${f.who}’s, gone.` : 'theirs, gone.']),
      moment('battleship:untouched', 'Untouched', ['#d3eefb', '#123f57'], UNTOUCHED, ['Win without losing', 'a single ship'], (f) => ['Five ships out.', 'Five ships home.', `Sorry, ${f.who ?? 'whoever'}.`]),
      moment('battleship:wire', 'Down to the wire', ['#ffd0b0', '#3a1a2e'], LAST_SHIP, ['Win with one ship', 'still afloat'], (f) => ['One ship left.', 'One was enough', `for ${them(f)}.`]),
    ],
  },
  {
    kind: 'place', title: 'Places', how: 'Somewhere you’ve won three times',
    cards: [
      place('battleship', 'The old fort', ['#cfeaf0', '#0f3d50'], FORT, 'at sea', () => ['It has seen', 'better days.', 'You’re having', 'yours.']),
      place('connect4', 'The provisions shop', ['#d6eed8', '#17402f'], SHOP, 'at the counter', (_, n) => ['The cat has', 'watched you win', `${n === 3 ? 'three' : n} times.`, 'It’s unmoved.']),
      place('oware', 'Under the big tree', ['#ffe6b8', '#4d2410'], TREE, 'in the yard', () => ['Best shade', 'in town.', 'Mind the', 'mangoes.']),
      place('checkers', 'The kiosk', ['#d5e2ff', '#16295e'], KIOSK, 'outside it', () => ['Loser buys', 'the drinks.', 'You haven’t', 'paid yet.']),
      place('chess', 'The late table', ['#ffdca6', '#3a2030'], LATE_TABLE, 'by lamplight', () => ['One more game,', 'you said.', 'That was', 'at nine.']),
    ],
  },
  {
    kind: 'thing', title: 'Things', how: 'Found by playing that game ten times',
    cards: [
      thing('oware', 'Oware board', ['#ffd9b3', '#4d2410'], OWARE, ['Carved in Ahwiaa.', 'Polished by', 'your elbows.']),
      thing('battleship', 'The carrier', ['#d5f0f2', '#143f4c'], CARRIER, ['Five squares long', 'and somehow', 'always found', 'first.']),
      thing('chess', 'The black knight', ['#cfe8dd', '#17352d'], KNIGHT, ['Two and one.', 'Nobody ever', 'sees it coming.']),
      thing('connect4', 'The red bar', ['#ffe9ad', '#5a1d0c'], RED_BAR, ['Pull it, and', 'everything', 'starts again.']),
      thing('checkers', 'Bottle-top king', ['#d5e2ff', '#16295e'], BOTTLE_KING, ['Any two tops', 'make a king.', 'Orange tastes', 'best.']),
    ],
  },
  {
    kind: 'ghana', title: 'Ghana', how: 'From weekly missions and special days',
    cards: [
      ghana('trotro', 'Trotro', ['#fff0b8', '#432a04'], TROTRO, ['Finish a week', 'of missions'], ['“Yes, last two!”', 'There are never', 'only two.'], ['One week finished', '# weeks finished']),
      ghana('fanice', 'Fan Ice', ['#d9e8ff', '#173a75'], ICE_BIKE, ['Finish four weeks', 'of missions'], ['You heard', 'the horn before', 'you saw him.'], ['One week finished', '# weeks finished']),
      ghana('loom', 'Kente loom', ['#ffe3a6', '#4a1c14'], LOOM, ['Play all five', 'of these games'], ['Every strip', 'says something.', 'Yours says:', 'one more game.'], ['All five played', 'All five, # times']),
      ghana('gate', 'Black Star Gate', ['#ffe9bf', '#1c2558'], STAR_GATE, ['Play on', '6 March'], ['Freedom', 'and justice,', 'and a quick game.'], ['One Independence Day', '# Independence Days']),
    ],
  },
  {
    kind: 'crew', title: 'Characters', how: 'Win five times wearing them',
    cards: [
      crew('queen', 'The Queen Mother', ['#ffdfa0', '#4b1420'], YAA_BACK, 'win', ['“If you won’t', 'go forward,', 'I will.”']),
      crew('bot', 'The Welcomer', ['#ffe6b5', '#4d2a08'], BOT_BACK, 'idle', ['“Good morning!', 'You’re about', 'to lose.”']),
      crew('cyclops', 'The Watcher', ['#d5efe2', '#123f3b'], CYCLOPS_BACK, 'smug', ['“I saw that.', 'I see all', 'of it.”']),
      crew('die', 'The Chancer', ['#dcd6f7', '#2a2350'], DIE_BACK, 'win', ['“Six.', 'I said six.', 'Roll again.”']),
      crew('prime', 'The Leader', ['#ffdcc2', '#4a1f2e'], PRIME_BACK, 'idle', ['“Today we play', 'not for chips,', 'but for honour.”']),
    ],
  },
]
const BY_ID = Object.fromEntries(SET.flatMap((g) => g.cards.map((c) => [c.id, c])))

/* ── a rival's card is drawn from your record with them ── */

const gameName = (slug: string) => gameBySlug(slug)?.name ?? slug
/** the game this side has won the most */
const bestAt = (r: Rival, side: 'w' | 'l') => Object.entries(r.byGame).filter(([, t]) => t[side]).sort((a, b) => b[1][side] - a[1][side])[0]?.[0]
function rivalStory(r: Rival) {
  const mine = bestAt(r, 'w'), theirs = bestAt(r, 'l')
  if (!mine && !theirs) return ['Nobody has', 'won yet.', 'It’s getting', 'tense.']
  if (mine && mine === theirs) return ['You both think', 'you’re the best at', `${gameName(mine)}.`]
  return [...(theirs ? [`${r.name}’s best game`, `is ${gameName(theirs)}.`] : [`${r.name} hasn’t`, 'beaten you yet.']), ...(mine ? ['Yours is', `${gameName(mine)}.`] : ['You haven’t won.', 'Yet.'])]
}
/** `me`: what I'm wearing now */
export function rivalDef(r: Rival, me: { look: OpsStyle; wear?: Wear }): CardDef {
  const { w, l } = r.total
  const them = PAPER[r.look ?? (me.look === 'die' ? 'cyclops' : 'die')]
  return {
    id: '', kind: 'rival', name: `You and ${r.name}`, from: w === l ? `Level at ${w}–${l}` : w > l ? `You lead ${w}–${l}` : `${r.name} leads ${l}–${w}`, label: ['#fffaf0', '#1c1512'], art: rivalsBack(w, l),
    people: <><PaperFigure who={PAPER[me.look]} wear={me.wear} mood={w >= l ? 'smug' : 'sulk'} plain still /><PaperFigure who={them} wear={r.look ? r.wear : undefined} mood={l >= w ? 'smug' : 'sulk'} plain still /></>,
    hint: ['Play a friend', 'to start this one'], story: () => rivalStory(r), count: ['One game together', '# games together'],
  }
}
/** the empty place for your first rival */
export const NO_RIVAL = rivalDef({ name: 'a friend', total: { w: 0, l: 0, d: 0 }, byGame: {}, streak: null, updatedAt: 0 }, { look: 'bot' })

/** Everything WinCard needs for this card as it stands. */
export function cardProps(c: CardState, me: { look: OpsStyle; wear?: Wear }): WinCardProps | null {
  const def = c.rival ? rivalDef(c.rival, me) : BY_ID[c.id]
  if (!def) return null
  const f = c.first ?? { at: 0 }
  const day = f.at ? new Date(f.at).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' }) : ''
  const { story, ...rest } = def
  return { ...rest, story: story(f, c.n), when: day ? (c.rival ? `Rivals since ${day}` : day) : 'From before the album', steps: c.steps, n: c.n, need: c.need, level: c.level }
}
