import { useEffect, useLayoutEffect, useRef, useSyncExternalStore } from 'react'
import type { OpsStyle } from '../components/OpsFace'
import { Portal } from '../components/Portal'
import { useSound } from '../lib/sound'
import { load, save } from '../lib/storage'
import { SPLAT_ART, THROW_ART } from './throwArt'

/*
 * Tap someone's Ops on their score card and something flies at it: a tomato, a rock or a paper
 * ball, picked at random. It lands with a splat and the face winces for a moment. Online it goes
 * over the reactions channel so every phone sees it fly from the thrower's card; against Ops she
 * takes it personally. Word Hunt and Sudoku leave it out (no pelting someone mid-sprint); Anagram keeps it. Whoever wears the
 * Kratops look throws his axe instead, and it spins back to their card; Thanops snaps and throws
 * a stone from his gauntlet, and whoever it hits turns to dust for a moment; Spidops shoots a ball
 * of web that wraps whoever it hits; Opstimus throws a glowing Energon cube that zaps the face pink; Hulkops hurls a chunk of rubble that
 * squashes the face flat for a moment; Ghops lobs a flashbang that blinds the face white; Anansops flings a
 * ball of sticky gum that gums the face up and stretches it; Trotrops pelts it with small-small coins;
 * Batops' batarang spins in and sticks, quivering; Yaa Asantewops' stool lands on the head and sits there; Addo D's Free SHS textbook thwacks the face;
 * GOAT's golden ball clangs off it and leaves it seeing stars; Bot's spanner shakes its nuts loose; Cyclops'
 * spare eye sticks to it and looks round; Die's dice bounce off and come up snake eyes.
 *
 * The shop sells throwables (SHOP_THROWS) that anyone can throw instead: a chalewote slipper that
 * slaps the face round, a water balloon that soaks it, a custard pie that covers it, a Fan Ice that
 * freezes it, a kenkey ball that lands with a thud, a raw egg, a slap from a tilapia, a football to
 * the nose and a bowl of fufu (their pictures and splats are in throwArt.tsx). Which one you throw is picked on this device
 * (useThrowPick); the thrower's phone decides, so the others just see what comes flying.
 */

export type Item = keyof typeof THROW_ART
/** what anyone but the characters picks from */
const JUNK: Item[] = ['tomato', 'rock', 'paper']
export const isItem = (k: unknown): k is Item => typeof k === 'string' && Object.hasOwn(THROW_ART, k)

/* ── Throwables on sale, and which one this device throws ── */

export type ShopThrow = 'slipper' | 'balloon' | 'pie' | 'fanice' | 'kenkey' | 'egg' | 'tilapia' | 'ball' | 'fufu'
export const SHOP_THROWS: { id: ShopThrow; name: string; price: number; blurb: string }[] = [
  { id: 'slipper', name: 'Chalewote slipper', price: 250, blurb: 'Spins in flat and slaps the face round.' },
  { id: 'balloon', name: 'Water balloon', price: 250, blurb: 'Bursts on impact. Soaked, dripping, blue.' },
  { id: 'pie', name: 'Custard pie', price: 250, blurb: 'Straight in the face, then it slides off slowly.' },
  { id: 'fanice', name: 'Fan Ice', price: 250, blurb: 'A cold sachet of ice cream. Brain freeze included.' },
  { id: 'kenkey', name: 'Kenkey ball', price: 250, blurb: 'Wrapped in husk, heavy, lands with a thud.' },
  { id: 'egg', name: 'Raw egg', price: 250, blurb: 'Cracks on the forehead. The yolk takes its time.' },
  { id: 'tilapia', name: 'Tilapia', price: 250, blurb: 'A whole wet fish, straight across the cheek.' },
  { id: 'ball', name: 'Football', price: 250, blurb: 'Free kick to the nose. They’ll see stars.' },
  { id: 'fufu', name: 'Fufu and light soup', price: 250, blurb: 'The whole bowl. Soup everywhere.' },
]
const SHOP_IDS = new Set<string>(SHOP_THROWS.map((t) => t.id))
export const isShopThrow = (v: unknown): v is ShopThrow => typeof v === 'string' && SHOP_IDS.has(v)

/** each character's own throw (Ops herself grabs a tomato, a rock or a paper ball) */
const OWN: Partial<Record<OpsStyle, Item>> = { bot: 'spanner', cyclops: 'eyeball', die: 'dice', warrior: 'axe', titan: 'stone', spider: 'web', prime: 'cube', brute: 'rubble', ghost: 'flash', anansi: 'gum', trotro: 'coins', bat: 'batarang', queen: 'stool', addo: 'book', goat: 'goldball' }
export const ownThrow = (look: OpsStyle | null | undefined): Item | null => (look && OWN[look]) || null

const PICK_KEY = 'lvs_throw'
const pickers = new Set<() => void>()
const readPick = (): ShopThrow | null => {
  const v = load(PICK_KEY)
  return isShopThrow(v) ? v : null
}
const subscribePick = (f: () => void) => {
  pickers.add(f)
  window.addEventListener('storage', f)
  return () => {
    pickers.delete(f)
    window.removeEventListener('storage', f)
  }
}
/** What this device throws: a bought throwable, or null for your character's own throw. */
export const useThrowPick = () => useSyncExternalStore(subscribePick, readPick, () => null)
export function setThrowPick(id: ShopThrow | null) {
  save(PICK_KEY, id)
  pickers.forEach((f) => f())
}

/** games played as a race against the clock: nothing to throw */
// Anagram is in: the user wants rivals pelted mid-round (2026-10-10); Ring Dash is out: nobody looks away from the ring (2026-10-13)
const RACES = new Set(['wordhunt', 'sudoku', 'ring', 'dotrush', 'hoops'])
export const throwsIn = (game: string) => !RACES.has(game)

/** one throw per this long */
const COOLDOWN_MS = 2000
const FLY_MS = 520
/** the face winces and the splat stays this long */
const HIT_MS = 1400

interface Flight {
  id: number
  item: Item
  from: string | null
  to: string
  /** thrown on this phone (only those answer to `onHit`) */
  mine: boolean
  /** an axe on its way home: no hit when it lands */
  back?: boolean
}
interface Hit {
  n: number
  item: Item
}
interface Layer {
  /** whose card throws from this phone (null in pass & play: whoever's go it is) */
  me: string | null
  throwAt: (to: string) => void
  /** a watcher's phone: shows what's thrown, throws nothing */
  view?: boolean
}

/* ── one store for the page: the mounted layer, flights in the air, faces just hit ── */

let layer: Layer | null = null
let flights: Flight[] = []
const hits = new Map<string, Hit>()
let nextId = 0
let version = 0
const listeners = new Set<() => void>()
const notify = () => {
  version++
  listeners.forEach((f) => f())
}
const subscribe = (f: () => void) => {
  listeners.add(f)
  return () => listeners.delete(f)
}
const useVersion = () => useSyncExternalStore(subscribe, () => version)
const landers = new Set<(f: Flight) => void>()

/** Send something flying from one card's Ops to another's (from null: the card whose go it is). */
export function launch(from: string | null, to: string, item: Item, mine = false, back = false) {
  // pass & play: pin down whose go it is now, so an axe knows whose card to fly back to
  from ??= (faceEl(null) as HTMLElement | null)?.dataset.opsFace ?? null
  const f: Flight = { id: nextId++, item, from, to, mine, back }
  if (!faceRect(to) || matchMedia('(prefers-reduced-motion: reduce)').matches) land(f)
  else {
    flights = [...flights, f]
    notify()
  }
}

function land(f: Flight) {
  flights = flights.filter((x) => x.id !== f.id)
  if (f.back) return notify()
  // the axe comes back to whoever threw it
  if (f.item === 'axe' && faceRect(f.from)) setTimeout(() => launch(f.to, f.from!, 'axe', false, true), 250)
  const n = nextId++
  hits.set(f.to, { n, item: f.item })
  notify()
  setTimeout(() => {
    if (hits.get(f.to)?.n === n) hits.delete(f.to)
    notify()
  }, HIT_MS)
  landers.forEach((l) => l(f))
}

/** What this card throws: Kratops his axe, Thanops a stone, Spidops a web, Opstimus a cube, Hulkops rubble, Ghops a flashbang, Anansops gum, Trotrops coins, Batops a batarang, Yaa Asantewops a stool, Addo D a textbook, GOAT a golden ball, Bot a spanner, Cyclops a spare eye, Die a pair of dice, anyone else whatever comes to hand. */
export function itemFrom(id: string | null): Item {
  const el = faceEl(id)
  const own = el instanceof HTMLElement ? ownThrow(el.dataset.opsLook as OpsStyle) : null
  return own ?? JUNK[Math.floor(Math.random() * JUNK.length)]
}

function faceEl(id: string | null): Element | null {
  const sel = id === null ? '[data-ops-face][data-ops-turn]' : `[data-ops-face="${CSS.escape(id)}"]`
  for (const el of document.querySelectorAll(sel)) if (el.getBoundingClientRect().width > 0) return el
  return null
}

/** the face on a visible score card (a match can draw its scoreboard twice: HUD and results) */
function faceRect(id: string | null): DOMRect | null {
  return faceEl(id)?.getBoundingClientRect() ?? null
}

/** For a score card: a way to throw at this player, if there's a layer and they aren't you. */
export function useThrowAt(id: string | undefined, theirGo: boolean) {
  useVersion()
  if (!layer || layer.view || !id || id === layer.me || (layer.me === null && theirGo)) return null
  const l = layer
  return () => l.throwAt(id)
}

/** What just hit this player's face, if anything. */
export function useHit(id: string | undefined) {
  useVersion()
  return id ? hits.get(id) : undefined
}

/**
 * Turns throwing on for the match it's mounted in. `deliver` hands your throw to the others
 * (online); `onHit` hears every landing, `mine` when it was thrown on this phone.
 */
export function ThrowLayer({ me, deliver, onHit, view }: { me: string | null; deliver?: (to: string, item: Item) => void; onHit?: (f: Flight) => void; view?: boolean }) {
  useVersion()
  const { play } = useSound()
  const thrownAt = useRef(0)
  const props = useRef({ me, deliver, onHit, play })
  props.current = { me, deliver, onHit, play }

  useEffect(() => {
    const mine: Layer = {
      me,
      view,
      throwAt: (to) => {
        const now = Date.now()
        if (now - thrownAt.current < COOLDOWN_MS) return
        thrownAt.current = now
        // a throwable picked in the shop, thrown from your own card (pass & play: what each card has)
        const item = (props.current.me !== null && readPick()) || itemFrom(props.current.me)
        props.current.play('whoosh')
        launch(props.current.me, to, item, true)
        props.current.deliver?.(to, item)
      },
    }
    layer = mine
    const onLand = (f: Flight) => {
      if (f.back) return
      props.current.play(f.item === 'ball' ? 'kick' : f.item === 'goldball' || f.item === 'spanner' ? 'clink' : f.item === 'dice' ? 'woodTake' : 'splat')
      if (f.to === props.current.me && !f.mine) navigator.vibrate?.(60)
      props.current.onHit?.(f)
    }
    landers.add(onLand)
    notify()
    return () => {
      if (layer === mine) layer = null
      landers.delete(onLand)
      flights = []
      hits.clear()
      notify()
    }
  }, [me, view])

  return (
    <Portal>
      <div className="throw" aria-hidden="true">
        {flights.map((f) => (
          <Flying key={f.id} f={f} />
        ))}
      </div>
    </Portal>
  )
}

function Flying({ f }: { f: Flight }) {
  const el = useRef<HTMLSpanElement>(null)
  useLayoutEffect(() => {
    const to = faceRect(f.to)
    if (!el.current || !to) return land(f)
    const from = faceRect(f.from)
    const x0 = from ? from.left + from.width / 2 : innerWidth / 2
    const y0 = from ? from.top + from.height / 2 : innerHeight - 40
    const x1 = to.left + to.width / 2
    const y1 = to.top + to.height / 2
    // a lob: up over the straight line, higher the further it goes
    // …but never off the top of the screen (the cards sit near it)
    const lift = Math.min(160, 50 + Math.hypot(x1 - x0, y1 - y0) * 0.35, Math.max(16, Math.min(y0, y1) - 20))
    const spin = (SPIN[f.item] ?? 200) * (f.back ? -1 : 1)
    const frames = Array.from({ length: 11 }, (_, i) => {
      const t = i / 10
      const x = x0 + (x1 - x0) * t
      const y = y0 + (y1 - y0) * t - lift * 4 * t * (1 - t)
      const s = 1.25 - 0.45 * t
      return { transform: `translate(${x}px, ${y}px) translate(-50%, -50%) rotate(${spin * t}deg) scale(${s})` }
    })
    const a = el.current.animate(frames, { duration: FLY_MS, easing: 'linear', fill: 'forwards' })
    let done = false
    a.onfinish = () => {
      done = true
      land(f)
    }
    return () => {
      if (!done) a.cancel()
    }
  }, [f])
  return (
    <span ref={el} className="throw__item">
      <ItemArt item={f.item} id={f.id} />
    </span>
  )
}

/** how far each thing turns on its way (degrees) */
const SPIN: Partial<Record<Item, number>> = { spanner: 900, eyeball: 420, dice: 760, axe: 1080, stone: 720, web: 160, cube: 450, rubble: 380, flash: 600, gum: 260, coins: 700, batarang: 1440, stool: 500, book: 620, goldball: 540, paper: 300, rock: 540, slipper: 900, balloon: 40, pie: 0, fanice: 420, kenkey: 300, egg: 480, tilapia: 760, ball: 720, fufu: 40 }

export function ItemArt({ item, size = 34, id = 0 }: { item: Item; size?: number; id?: number }) {
  return <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">{THROW_ART[item](id)}</svg>
}

/** What's left on a face for a moment. */
export function Splat({ hit }: { hit: Hit }) {
  return (
    <span className={`throw__splat throw__splat--${hit.item}`} aria-hidden="true">
      <svg viewBox="0 0 40 40">{SPLAT_ART[hit.item]()}</svg>
    </span>
  )
}
