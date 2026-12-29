import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Chip, ChipStack } from '../components/Chip'
import { ArrowLeft } from '../components/Icons'
import { KeepCard, KeepNudge, tapTitle } from '../components/KeepStuff'
import { CREW_STYLES, priceOf, setCrewLook, useCrewLook, type OpsStyle } from '../components/OpsFace'
import { PlayerCode } from '../components/PlayerCode'
import { TopBar } from '../components/TopBar'
import { PAPER } from '../components/crew/paper'
import { faceFor, type Look } from '../components/crew/paper/faces'
import { PaperFigure, PaperHead, PaperTryOn, type PaperCharacter } from '../components/crew/paper/kit'
import { SoftFaces } from '../components/faces/parts'
import { ITEMS, SLOTS, itemOf, setWorn, useWear, type ItemId, type Wear } from '../components/faces/wardrobe'
import { usePageColour } from '../lib/pageColour'
import { useSound } from '../lib/sound'
import { KEYS, load } from '../lib/storage'
import { Confetti } from '../match/Confetti'
import { PACKS } from '../match/Reactions'
import { ACT_MS, StickerPic, StickerPlay } from '../match/stickers/Show'
import { ItemArt, launch, ownThrow, setThrowPick, SHOP_THROWS, Splat, ThrowLayer, useHit, useThrowPick, type Item } from '../match/Throws'
import { WinArt } from '../match/WinArt'
import { buyExtra, buyItem, buyLook, chipsFor, keepWornLook, ownsExtra, ownsItem, ownsLook, useWallet, type ChipValue } from '../match/chips'
import { asFlair, FLAIR, setFlairOn, setWinPick, useMyFlair, useWinPick, WINS, type WinId } from '../match/flair'
import { isNew } from '../match/shop'
import '../styles/homepage.css'
import '../styles/match.css'
import '../styles/shop.css'
import '../styles/dress.css'

/*
 * The dressing room: one page, two doors. Your character stands on a stage, and whatever you tap goes
 * straight onto them. In the Locker that's what you own, and tapping puts it on for real. In the Shop
 * it's everything, and tapping only tries it on: the stage then shows its price and the Buy button.
 */

type Shelf = 'crew' | 'clothes' | 'throws' | 'stickers' | 'wins' | 'flair'
type Mode = 'locker' | 'shop'

/* each shelf's little paper picture; Crew's is your own character's head */
const SHELVES: { id: Shelf; name: string; icon?: ReactNode }[] = [
  { id: 'crew', name: 'Crew' },
  { id: 'clothes', name: 'Clothes', icon: <><path d="M14 6L4 13L9 23L13 21V36H27V21L31 23L36 13L26 6L20 11Z" fill="#f3b83a" /><path d="M20 11L26 6L36 13L31 23L27 21V36H20Z" fill="#d99a20" /><path d="M13 28H27V32H13Z" fill="#2c7d4d" /><path d="M14 6H26L20 13Z" fill="#c2392f" /></> },
  { id: 'throws', name: 'Throws', icon: <><path d="M13 13H29L36 20V29L28 36H14L6 29V20Z" fill="#f0604a" /><path d="M21 13H29L36 20V29L28 36H21Z" fill="#c63f30" /><path d="M21 16L10 12L18 10L21 3L24 10L32 12Z" fill="#3f9a5a" /><path d="M21 3L24 10L32 12L21 16Z" fill="#2c7243" /></> },
  { id: 'stickers', name: 'Stickers', icon: <><path d="M11 5H29L35 11V24L24 35H11L5 29V11Z" fill="#ffd23f" /><path d="M35 24L24 35V24Z" fill="#fffaf0" /><path d="M24 24H35L24 35Z" fill="#dba81f" /><path d="M14 13v4M26 13v4M12 22q5 5 9 3" fill="none" stroke="#1c1512" strokeWidth="3" strokeLinecap="round" /></> },
  { id: 'wins', name: 'Wins', icon: <><path d="M5 9H35L32 20H8Z" fill="#d99a20" /><path d="M11 5H29L27 22L20 27L13 22Z" fill="#ffd76a" /><path d="M20 5H29L27 22L20 27Z" fill="#f3b83a" /><path d="M17 25H23V31H17Z" fill="#d99a20" /><path d="M11 31H29V36H11Z" fill="#5f6cc0" /><path d="M20 31H29V36H20Z" fill="#4450a0" /></> },
  { id: 'flair', name: 'Flair', icon: <><path d="M12 22L7 37L13 35L17 39L20 26L23 39L27 35L33 37L28 22Z" fill="#7a4fc4" /><path d="M20 3L25 8L32 8L32 15L37 20L32 25L20 31L8 25L3 20L8 15L8 8L15 8Z" fill="#c79bf2" /><path d="M20 3L25 8L32 8L32 15L37 20L32 25L20 31Z" fill="#a06fdc" /><path d="M20 11L26 18L20 25L14 18Z" fill="#fffaf0" /></> },
]
const SHELF_KEY = 'lvs_dress_shelf'

/** what each character throws, in their own words */
const JUNK: Item[] = ['tomato', 'rock', 'paper']
/** what tapping your character runs through, and what to call it */
const MOODS: { id: Look; say: string }[] = [
  { id: 'idle', say: 'Waiting' }, { id: 'hello', say: 'Saying hello' }, { id: 'think', say: 'Thinking' }, { id: 'win', say: 'Winning' }, { id: 'lose', say: 'Losing' },
  { id: 'love', say: 'In love' }, { id: 'angry', say: 'Cross' }, { id: 'sleep', say: 'Asleep' },
]

/** where their head is on the stage, for things to be thrown at (Spidops' is upside down until he falls) */
function headAt(who: PaperCharacter, look: Look): CSSProperties {
  const [x, y, w, h] = who.headBox.split(' ').map(Number)
  const top = who.id !== 'spidops' ? y : ['shock', 'sulk', 'ouch'].includes(faceFor(look).body) ? y + 26 : 356 - y - h
  return { left: `${x / 3}%`, top: `${top / 3.6}%`, width: `${w / 3}%`, height: `${h / 3.6}%` }
}

const short = (s: string) => s.split(/(?<=\.)\s/)[0]

interface Thing {
  id: string
  name: string
  blurb: string
  price: number
  mine: boolean
  on: boolean
  /** a won prize: never on sale */
  prize?: boolean
  group?: string
  art: ReactNode
  /** put it on for real */
  use: () => void
  /** take it off, where that's a thing */
  off?: () => void
  /** what the button says to put it on */
  verb: string
  onSay: string
  pay?: () => Promise<'ok' | 'short' | 'error'>
}

interface Flight { id: number; v: ChipValue; x: number; y: number; dx: number; dy: number; delay: number }

function Dresser({ mode }: { mode: Mode }) {
  const { play } = useSound()
  const wallet = useWallet()
  const look = useCrewLook()
  const wear = useWear()
  const throwPick = useThrowPick()
  const winPick = useWinPick()
  const myFlair = useMyFlair()
  const [shelf, setShelf] = useState<Shelf>(() => {
    try {
      const s = sessionStorage.getItem(SHELF_KEY)
      return SHELVES.some((x) => x.id === s) ? (s as Shelf) : 'crew'
    } catch {
      return 'crew'
    }
  })
  /** the thing being tried on (shop), by id */
  const [tryId, setTryId] = useState<string | null>(null)
  const [mood, setMood] = useState(0)
  const [asking, setAsking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [bought, setBought] = useState(0)
  const [, letIn] = useState(false)
  const [cheer, setCheer] = useState<{ win: WinId | null; n: number } | null>(null)
  /** the sticker being acted out on the stage; `auto`: it came on by itself, so quietly */
  const [acting, setActing] = useState<{ i: number; n: number; auto: boolean } | null>(null)
  const [flights, setFlights] = useState<Flight[]>([])
  const pile = useRef<HTMLSpanElement>(null)
  const figure = useRef<HTMLSpanElement>(null)
  const hit = useHit('stage')
  usePageColour('#fffaec')

  // anyone already wearing a character when they went on sale keeps it
  useEffect(() => {
    if (wallet && look && !ownsLook(wallet.owned, look)) keepWornLook()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [!!wallet])

  // a cheer plays out, then goes
  useEffect(() => {
    if (!cheer) return
    const id = setTimeout(() => setCheer(null), 4500)
    return () => clearTimeout(id)
  }, [cheer])

  // a pack plays through its six, then rests
  useEffect(() => {
    if (!acting) return
    const id = setTimeout(() => setActing((a) => a && (a.i < 5 ? { i: a.i + 1, n: a.n + 1, auto: true } : null)), ACT_MS + 250)
    return () => clearTimeout(id)
  }, [acting])

  const owned = wallet?.owned
  // nothing picked yet: clothes go on Bot, and putting something on picks him
  const model: OpsStyle = look ?? 'bot'
  const face = { look: model, wear: look ? wear : undefined }
  const myName = load(KEYS.name) || 'You'

  const things = (s: Shelf): Thing[] => {
    switch (s) {
      case 'crew':
        return CREW_STYLES.map((c) => ({
          id: c.id, name: c.name, blurb: short(c.blurb), price: priceOf(c.id),
          mine: ownsLook(owned, c.id) || c.id === look, on: c.id === look,
          art: <PaperFigure who={PAPER[c.id]} wear={c.id === look ? wear : undefined} still={c.id !== look} />,
          use: () => setCrewLook(c.id), verb: 'Wear', onSay: 'You’re wearing this', pay: () => buyLook(c.id),
        }))
      case 'clothes':
        return ITEMS.map((it) => ({
          id: it.id, name: it.name, blurb: it.blurb, price: it.price, prize: it.prize, group: SLOTS.find((x) => x.id === it.slot)?.name,
          mine: ownsItem(owned, it.id) || wear.includes(it.id), on: wear.includes(it.id),
          art: <PaperTryOn who={PAPER[model]} wear={[it.id]} size={92} />,
          use: () => {
            if (!look) setCrewLook(model)
            setWorn(it.id, true)
          },
          off: () => setWorn(it.id, false), verb: 'Put it on', onSay: '', pay: () => buyItem(it.id),
        }))
      case 'throws':
        return [
          {
            id: 'own', name: ownThrow(look) ? 'Your own' : 'Whatever’s to hand', blurb: 'What your character throws by themselves.', price: 0, mine: true, on: throwPick === null,
            art: <ItemArt item={ownThrow(look) ?? 'tomato'} size={56} />, use: () => setThrowPick(null), verb: 'Throw this', onSay: 'You’re throwing this',
          },
          ...SHOP_THROWS.map((t) => ({
            id: t.id, name: t.name, blurb: t.blurb, price: t.price, mine: ownsExtra(owned, t.id) || throwPick === t.id, on: throwPick === t.id,
            art: <ItemArt item={t.id} size={56} />, use: () => setThrowPick(t.id), verb: 'Throw this', onSay: 'You’re throwing this', pay: () => buyExtra(t.id, t.price),
          })),
        ]
      case 'stickers':
        return PACKS.map((p) => ({
          id: p.id, name: p.name, price: p.price, mine: ownsExtra(owned, p.id), on: ownsExtra(owned, p.id),
          blurb: 'Your own character acts them out.',
          art: <span className="dress-pack">{p.stickers.slice(0, 4).map((x) => <StickerPic key={x.k} k={x.k} {...face} size={38} />)}</span>,
          use: () => {}, verb: '', onSay: 'In your reactions tray', pay: () => buyExtra(p.id, p.price),
        }))
      case 'wins':
        return [{ id: null, name: 'Confetti', price: 0, blurb: 'The burst of paper everyone gets.' }, ...WINS].map((w) => ({
          id: w.id ?? 'confetti', name: w.name, blurb: w.blurb, price: w.price, mine: w.id === null || ownsExtra(owned, w.id) || winPick === w.id, on: winPick === w.id,
          art: <WinArt id={w.id} size={56} />, use: () => setWinPick(w.id), verb: 'Use this', onSay: 'Plays when you win', pay: () => buyExtra(w.id ?? '', w.price),
        }))
      case 'flair':
        return FLAIR.map((f) => ({
          id: f.id, name: f.name, blurb: f.blurb, price: f.price, group: f.kind === 'frame' ? 'Frames' : f.kind === 'title' ? 'Titles' : 'Your name',
          mine: ownsExtra(owned, f.id) || myFlair.includes(f.id), on: myFlair.includes(f.id),
          art: <FlairCard id={f.id} name={myName} />,
          use: () => setFlairOn(f.id, true), off: () => setFlairOn(f.id, false), verb: 'Put it on', onSay: '', pay: () => buyExtra(f.id, f.price),
        }))
    }
  }

  const all = things(shelf)
  /** something on this shelf is new and not yours yet */
  const fresh = (s: Shelf) => things(s).some((t) => !t.mine && !t.prize && isNew(t.id))
  const shown = all.filter((t) => (mode === 'locker' ? t.mine : !t.prize && t.id !== 'own'))
  const more = mode === 'locker' ? all.filter((t) => !t.mine && !t.prize).length : 0
  // (a pack you own can be played through in the locker too)
  const trying = mode === 'shop' || shelf === 'stickers' ? all.find((t) => t.id === tryId) : undefined

  /* ── the stage: your character, with whatever's being tried on ── */
  const pack = shelf === 'stickers' ? PACKS.find((p) => p.id === trying?.id) : undefined
  const onStage: OpsStyle = shelf === 'crew' && trying ? (trying.id as OpsStyle) : model
  const slot = shelf === 'clothes' && trying ? itemOf(trying.id)?.slot : undefined
  const base: Wear = onStage === look || !look ? wear : []
  const stageWear: Wear = slot ? [...base.filter((w) => itemOf(w)?.slot !== slot), trying!.id as ItemId] : base
  const stageMood: Look = hit ? 'ouch' : cheer ? 'win' : MOODS[mood].id
  const thrown = (): Item =>
    shelf === 'throws' && trying ? (trying.id as Item) : (throwPick ?? ownThrow(look) ?? JUNK[Math.floor(Math.random() * JUNK.length)])

  const throwOne = (item: Item) => {
    play('whoosh')
    launch(null, 'stage', item)
  }

  const reset = () => {
    setActing(null)
    setCheer(null)
    setAsking(false)
    setError(null)
    setMood(0)
  }

  const pickShelf = (id: Shelf) => {
    if (id === shelf) return
    play('tap')
    reset()
    setTryId(null)
    setShelf(id)
    try {
      sessionStorage.setItem(SHELF_KEY, id)
    } catch {
      /* fine: it just won't be remembered */
    }
    // a new shelf starts at its top
    if (scrollY > 0) scrollTo({ top: 0 })
  }

  const tap = (t: Thing) => {
    play('tap')
    reset()
    if (mode === 'shop' || shelf === 'stickers') setTryId(t.id)
    else if (t.on) t.off?.()
    else t.use()
    if (shelf === 'throws') throwOne(t.id === 'own' ? (ownThrow(look) ?? 'tomato') : (t.id as Item))
    if (shelf === 'stickers') setActing({ i: 0, n: Date.now(), auto: false })
    if (shelf === 'wins') setCheer({ win: t.id === 'confetti' ? null : (t.id as WinId), n: Date.now() })
  }

  const poke = () => {
    if (shelf === 'throws') return throwOne(thrown())
    if (pack) return setActing({ i: ((acting?.i ?? -1) + 1) % pack.stickers.length, n: Date.now(), auto: false })
    if (shelf === 'wins') return setCheer({ win: trying ? (trying.id as WinId) : winPick, n: Date.now() })
    play('tap')
    setMood((mood + 1) % MOODS.length)
  }

  /** chips leave the pile and land on your character */
  const fly = (price: number) => {
    const from = pile.current?.getBoundingClientRect()
    const to = figure.current?.getBoundingClientRect()
    if (!from || !to || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const vs = chipsFor(price, 6)
    const x = from.left + from.width / 2 - 14
    const y = from.top + from.height / 2 - 14
    const stamp = Date.now()
    setFlights(vs.map((v, i) => ({ id: stamp + i, v, x, y, dx: to.left + to.width / 2 - 14 - x + (i - vs.length / 2) * 8, dy: to.top + to.height * 0.4 - 14 - y, delay: i * 70 })))
    vs.forEach((_, i) => setTimeout(() => play('clack'), 420 + i * 70))
    setTimeout(() => setFlights([]), 700 + vs.length * 70)
  }

  const buy = async (t: Thing) => {
    if (!t.pay) return
    setAsking(false)
    setError(null)
    setBusy(true)
    const res = await t.pay()
    setBusy(false)
    if (res === 'ok') {
      setBought((n) => n + 1)
      fly(t.price)
      t.use()
      setMood(3)
      setTimeout(() => play('findBig'), 650)
    } else {
      play('error')
      setError(res === 'short' ? 'Not enough chips yet.' : 'Couldn’t buy right now. Check your connection and try again.')
    }
  }

  const crew = CREW_STYLES.find((c) => c.id === model)!
  const title = trying ? trying.name : mode === 'shop' ? 'Try it on' : look ? crew.name : 'Pick someone'
  const say = trying
    ? trying.blurb
    : mode === 'shop'
      ? 'Tap anything and it goes straight on. Trying is free.'
      : !look
        ? 'Until you do, each match hands you a character.'
        : wear.length
          ? `Wearing the ${wear.map((w) => itemOf(w)!.name).join(' and the ')}.`
          : short(crew.blurb)

  const action = () => {
    if (!trying) return null
    if (trying.on)
      return trying.off ? (
        <button type="button" className="home-pill" onClick={() => (play('tap'), trying.off!())}>Take it off</button>
      ) : (
        <span className="dress-note">{trying.onSay}</span>
      )
    if (trying.mine) return <button type="button" className="dress-go" onClick={() => (play('tap'), trying.use())}>{trying.verb}</button>
    if (!wallet) return <span className="dress-note">Counting your chips…</span>
    const need = trying.price - wallet.chips
    if (need > 0)
      return (
        <span className="dress-short">
          <span className="dress-price"><Chip v={25} size={20} />{trying.price.toLocaleString()}</span>
          <span className="dress-note">{need.toLocaleString()} to go</span>
        </span>
      )
    if (asking)
      return (
        <span className="dress-ask">
          <button type="button" className="dress-go" onClick={() => buy(trying)}>Spend {trying.price.toLocaleString()}</button>
          <button type="button" className="home-pill" onClick={() => setAsking(false)}>Not now</button>
        </span>
      )
    return (
      <button type="button" className="dress-go" disabled={busy} onClick={() => (play('tap'), setError(null), setAsking(true))}>
        {busy ? 'Buying…' : <>Buy <Chip v={25} size={20} /> {trying.price.toLocaleString()}</>}
      </button>
    )
  }

  const groups = [...new Set(shown.map((t) => t.group))]
  const chips = (
    <>
      <span ref={pile} className="dress-pile"><ChipStack size={24} /></span>
      <b>{wallet ? wallet.chips.toLocaleString() : '…'}</b>
    </>
  )

  return (
    <div className="page home dress">
      <TopBar
        left={
          <>
            <Link to="/" className="icon-btn" aria-label="All games"><ArrowLeft /></Link>
            <h1 className="dress-title" onClick={() => tapTitle() && (play('findBig'), letIn(true))}>{mode === 'shop' ? 'Shop' : 'Locker'}</h1>
          </>
        }
        right={
          <Link to={mode === 'shop' ? '/locker' : '/shop'} className="dress-chips" onClick={() => play('tap')} aria-label={`${wallet?.chips ?? 0} chips. Go to the ${mode === 'shop' ? 'locker' : 'shop'}`}>
            {chips}
            <span className="dress-chips__to">{mode === 'shop' ? 'Locker' : 'Shop'}</span>
          </Link>
        }
      />

      <main className="dress-room">
        <div className="dress-top">
          <section className="dress-stage" style={{ '--stage': PAPER[onStage].bg } as CSSProperties} aria-live="polite">
            <button type="button" className="dress-star" onClick={poke} aria-label={pack ? 'Play the next sticker' : shelf === 'throws' ? 'Throw one at them' : shelf === 'wins' ? 'Play it again' : 'See another mood'}>
              <span ref={figure} className="dress-fig" key={onStage}>
                {pack && acting ? <StickerPlay key={acting.n} k={pack.stickers[acting.i].k} word={pack.stickers[acting.i].label} quiet={acting.auto} {...face} /> : <PaperFigure who={PAPER[onStage]} mood={stageMood} wear={stageWear} />}
                <span className="dress-face" data-ops-face="stage" style={headAt(PAPER[onStage], stageMood)}>{hit && <Splat key={hit.n} hit={hit} />}</span>
              </span>
            </button>
            <div className={`dress-say dress-say--${shelf}${trying ? ' dress-say--try' : ''}`}>
              <h2>{title}</h2>
              {!asking && <p>{say}</p>}
              {pack && <span className="dress-six">{pack.stickers.map((x, i) => <button key={x.k} type="button" aria-label={`Play ${x.label}`} aria-pressed={acting?.i === i} onClick={() => setActing({ i, n: Date.now(), auto: false })}><StickerPic k={x.k} {...face} size={30} /></button>)}</span>}
              {shelf === 'flair' && <FlairCard id={trying?.id} worn={myFlair} name={myName} />}
              {action()}
              {error && <span className="error-text">{error}</span>}
              {!trying && <small>{shelf === 'throws' ? 'Tap them to throw one' : shelf === 'wins' ? 'Tap them to celebrate' : mood ? MOODS[mood].say : 'Tap them for a face'}</small>}
            </div>
          </section>

          <div className="home-bar dress-bar" role="tablist" aria-label="Shelves" style={{ '--at': SHELVES.findIndex((s) => s.id === shelf) } as CSSProperties}>
            {SHELVES.map((s) => (
              <button key={s.id} type="button" role="tab" aria-selected={s.id === shelf} onClick={() => pickShelf(s.id)}>
                <span className="dress-tab" aria-hidden="true">{s.icon ? <svg viewBox="0 0 40 40">{s.icon}</svg> : <PaperHead who={PAPER[face.look]} wear={face.wear} size={40} />}</span>
                {s.name}
                {mode === 'shop' && fresh(s.id) && <i className="dress-dot" aria-label="something new" />}
              </button>
            ))}
          </div>
        </div>

        <section className="dress-shelf" role="tabpanel" aria-label={SHELVES.find((s) => s.id === shelf)?.name}>
          {groups.map((g) => (
            <div key={g ?? 'all'}>
              {g && <h3>{g}</h3>}
              <ul className={`dress-grid dress-grid--${shelf}`}>
                {shown.filter((t) => t.group === g).map((t) => {
                  const picked = mode === 'shop' ? t.id === tryId : t.on
                  return (
                    <li key={t.id}>
                      <button type="button" className="dress-tile" aria-pressed={picked} onClick={() => tap(t)} style={shelf === 'crew' ? { background: PAPER[t.id as OpsStyle].bg } : undefined}>
                        <span className="dress-art" aria-hidden="true"><SoftFaces.Provider value>{t.art}</SoftFaces.Provider></span>
                        <b>{t.name}</b>
                        <Tag t={t} mode={mode} />
                      </button>
                    </li>
                  )
                })}
              </ul>
            </div>
          ))}
          {!shown.length && <p className="dress-none">{shelf === 'stickers' ? 'No extra packs yet. The six classic reactions are everyone’s.' : 'Nothing here yet.'}</p>}
          {more > 0 && (
            <Link to="/shop" className="dress-more" onClick={() => play('tap')}>
              {more} more in the shop
              <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
            </Link>
          )}
          <KeepCard />
          {mode === 'shop' && (
            <footer className="dress-foot">
              <p>Looks only. Nothing here helps anyone win.</p>
              <PlayerCode />
            </footer>
          )}
        </section>
      </main>

      <ThrowLayer me="shop" view />
      <KeepNudge bought={bought} />
      {cheer && <Confetti key={cheer.n} win={cheer.win} />}
      {flights.map((f) => (
        <span key={f.id} className="shop__fly" aria-hidden="true" style={{ left: f.x, top: f.y, '--dx': `${f.dx}px`, '--dy': `${f.dy}px`, animationDelay: `${f.delay}ms` } as CSSProperties}>
          <Chip v={f.v} size={28} />
        </span>
      ))}
    </div>
  )
}

/** what a tile says in its corner: on, owned, new or its price */
function Tag({ t, mode }: { t: Thing; mode: Mode }) {
  if (t.on) return <span className="dress-tag dress-tag--on">On</span>
  if (mode === 'locker') return null
  if (t.mine) return <span className="dress-tag">{t.price ? 'Yours' : 'Free'}</span>
  return (
    <span className="dress-tag">
      {isNew(t.id) ? 'New · ' : ''}<Chip v={25} size={15} />{t.price.toLocaleString()}
    </span>
  )
}

/** your score card with a piece of flair on it (and what else you have on, on the stage) */
function FlairCard({ id, worn = [], name }: { id?: string; worn?: string[]; name: string }) {
  const kind = FLAIR.find((f) => f.id === id)?.kind
  const on = [...worn.filter((w) => FLAIR.find((f) => f.id === w)?.kind !== kind), ...(id ? [id] : [])]
  const fl = asFlair(on.join(','))
  return (
    <span className="shop__flair dress-flair" aria-hidden="true">
      <span className={`mt-score mt-score--0 mt-score--you${fl.frame ? ` mt-score--frame mt-score--${fl.frame}` : ''}`}>
        {fl.title && <span className="mt-score__title">{fl.title}</span>}
        <span className={`mt-score__name${fl.gold ? ' mt-score__name--gold' : ''}`}>{name}</span>
        <span className="mt-score__n">3</span>
      </span>
    </span>
  )
}

export const Locker = () => <Dresser key="locker" mode="locker" />
export const Shop = () => <Dresser key="shop" mode="shop" />
