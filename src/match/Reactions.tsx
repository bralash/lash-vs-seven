import { onValue, ref, set } from 'firebase/database'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Smile } from '../components/Icons'
import { PAPER } from '../components/crew/paper'
import { PaperHead } from '../components/crew/paper/kit'
import { pickedCrewLook, type OpsMood, type OpsStyle } from '../components/OpsFace'
import { myWear, type Wear } from '../components/faces/wardrobe'
import { Portal } from '../components/Portal'
import { db } from '../lib/firebase'
import { load, save } from '../lib/storage'
import { roomPath } from '../lobby/rooms'
import { useWallet } from './chips'
import { TauntLayer, visit } from './Taunts'
import { mission } from './missions'
import { isItem, launch, ThrowLayer, throwsIn } from './Throws'
import { UltLayer, unleash } from './Ultimates'
import { StickerAct, StickerPic, PropPic, whoOn } from './stickers/Show'
import { useRoomFaces } from './useRoomFaces'

export interface Sticker {
  k: string
  label: string
}

/**
 * The six stickers everyone has. Like a pack's, the sender's own character acts them out (stickers/acts.tsx).
 * Keys are what goes over the wire; these are the keys of the emoji they replaced, so a phone that hasn't
 * updated yet still shows something, and what it sends still arrives.
 */
export const REACTIONS = [
  { k: 'fire', label: 'On fire' },
  { k: 'lol', label: 'I’m dead' },
  { k: 'wow', label: 'No way' },
  { k: 'grr', label: 'Grr!' },
  { k: 'gg', label: 'Good game' },
  { k: 'hurry', label: 'Hurry up' },
] as const

/**
 * Sticker packs from the shop: six more in the tray each, on a tab of their own, with one's prop for its
 * picture (`icon`). The sender's own character acts each of them out: every key here needs its act in
 * stickers/acts.tsx. Every phone knows them all, so anyone can receive one. Keys go over the wire: 12
 * characters at most.
 */
export const PACKS = [
  {
    id: 'ghana',
    name: 'Ghana pack',
    icon: 'chale',
    price: 200,
    stickers: [
      { k: 'chale', label: 'Chale' },
      { k: 'herh', label: 'Herh!' },
      { k: 'ei', label: 'Ei!' },
      { k: 'ayekoo', label: 'Ayekoo' },
      { k: 'sharp', label: 'Sharp' },
      { k: 'smallsmall', label: 'Small small' },
    ],
  },
  {
    id: 'football',
    name: 'Football pack',
    icon: 'redcard',
    price: 200,
    stickers: [
      { k: 'goal', label: 'Goal!' },
      { k: 'offside', label: 'Offside!' },
      { k: 'redcard', label: 'Red card' },
      { k: 'var', label: 'VAR' },
      { k: 'owngoal', label: 'Own goal' },
      { k: 'fulltime', label: 'Full time' },
    ],
  },
  {
    id: 'trash',
    name: 'Trash talk pack',
    icon: 'sitdown',
    price: 200,
    stickers: [
      { k: 'tooeasy', label: 'Too easy' },
      { k: 'sitdown', label: 'Sit down' },
      { k: 'isthatall', label: 'Is that all?' },
      { k: 'lucky', label: 'Lucky!' },
      { k: 'calculated', label: 'Calculated' },
      { k: 'rematch', label: 'Rematch?' },
    ],
  },
  {
    id: 'chopbar',
    name: 'Chop bar pack',
    icon: 'jollof',
    price: 200,
    stickers: [
      { k: 'jollof', label: 'Jollof' },
      { k: 'kelewele', label: 'Kelewele' },
      { k: 'waakye', label: 'Waakye' },
      { k: 'banku', label: 'Banku & tilapia' },
      { k: 'hungry', label: 'I’m hungry' },
      { k: 'chopmoney', label: 'Chop money' },
    ],
  },
  {
    id: 'pidgin',
    name: 'Pidgin pack',
    icon: 'ideycome',
    price: 200,
    stickers: [
      { k: 'wahala', label: 'Wahala' },
      { k: 'abeg', label: 'Abeg' },
      { k: 'charley', label: 'Charley!' },
      { k: 'ebiyou', label: 'Ebi you?' },
      { k: 'makeisee', label: 'Make I see' },
      { k: 'ideycome', label: 'I dey come' },
    ],
  },
  {
    id: 'church',
    name: 'Church pack',
    icon: 'testimony',
    price: 200,
    stickers: [
      { k: 'amen', label: 'Amen' },
      { k: 'hallelujah', label: 'Hallelujah' },
      { k: 'bloodjesus', label: 'Blood of Jesus!' },
      { k: 'testimony', label: 'Testimony' },
      { k: 'godwhen', label: 'God when?' },
      { k: 'jesus', label: 'Jesus!' },
    ],
  },
  {
    id: 'gamenight',
    name: 'Game night pack',
    icon: 'thinking',
    price: 200,
    stickers: [
      { k: 'thinking', label: 'Thinking…' },
      { k: 'sweating', label: 'Sweating' },
      { k: 'bigbrain', label: 'Big brain' },
      { k: 'oops', label: 'Oops' },
      { k: 'onemore', label: 'One more' },
      { k: 'niceone', label: 'Nice one' },
    ],
  },
  {
    id: 'faces',
    name: 'Face pack',
    icon: 'f_love',
    price: 200,
    stickers: [
      { k: 'f_smug', label: 'Hehe' },
      { k: 'f_gotcha', label: 'Gotcha' },
      { k: 'f_love', label: 'Love it' },
      { k: 'f_panic', label: 'Help!' },
      { k: 'f_salty', label: 'Salty' },
      { k: 'f_sleep', label: 'Boring' },
    ],
  },
] as const
export type PackId = (typeof PACKS)[number]['id']
export const isPack = (v: unknown): v is PackId => PACKS.some((p) => p.id === v)
export type ReactionKey = (typeof REACTIONS)[number]['k'] | (typeof PACKS)[number]['stickers'][number]['k']
const ALL: readonly Sticker[] = [...REACTIONS, ...PACKS.flatMap((p): readonly Sticker[] => p.stickers)]
const BY_KEY: Record<string, Sticker> = Object.fromEntries(ALL.map((r) => [r.k, r]))
const PACK_OF: Record<string, PackId> = Object.fromEntries(PACKS.flatMap((p) => p.stickers.map((s) => [s.k, p.id])))
/** a reaction by its key (any pack), if it's one we know */
export const reactionOf = (k: string): Sticker | undefined => BY_KEY[k]

/** Who's acting a sticker out: the sender's character and what they have on. */
export interface FaceOf {
  look: OpsStyle
  wear?: Wear
}
/** your own face, when nothing better is known (a match against Ops): the Locker pick */
const myFace = (): FaceOf => ({ look: pickedCrewLook() ?? 'bot', wear: pickedCrewLook() ? myWear() : undefined })

/* ── Recently sent: the tray's first tab, so the usual few are always one tap away ── */
const RECENT_KEY = 'lvs_recent_stickers'
const RECENT_MAX = 6
const readRecent = () => (load(RECENT_KEY) ?? '').split(',').filter((k) => k in BY_KEY)
function noteRecent(k: string) {
  save(RECENT_KEY, [k, ...readRecent().filter((x) => x !== k)].slice(0, RECENT_MAX).join(','))
}

type Tab = 'recent' | 'base' | PackId
/** the tray's last tab, kept for the page */
let lastTab: Tab | null = null

/** a reaction stays on screen this long */
const SHOW_MS = 2400
/** one reaction per this long, so nobody can spam the other screen */
const COOLDOWN_MS = 1200

/** One sticker on screen: acted out, or Ops' face with a word. */
export interface Pop {
  id: number
  mine: boolean
  said: string
  face?: OpsMood
  /** the sticker's key, acted out by the character on `from`'s score card */
  act?: string
  from?: string
  /** whose face pulls it (Ops's own when left out) */
  look?: OpsStyle
  wear?: Wear
  /** who sent it, when more than one other player could have */
  who?: string
}

/** The stickers currently showing, and a way to add one (it removes itself after SHOW_MS). */
export function usePops() {
  const [pops, setPops] = useState<Pop[]>([])
  const nextId = useRef(0)
  const pop = useCallback((p: Omit<Pop, 'id'>) => {
    const id = nextId.current++
    // a new act takes over from the same player's last one
    setPops((all) => [...all.filter((x) => !p.act || !x.act || x.from !== p.from).slice(-2), { ...p, id }])
    setTimeout(() => setPops((all) => all.filter((x) => x.id !== id)), SHOW_MS)
  }, [])
  return { pops, pop }
}

/** A sticker as a pop: acted out by `from`, who is `who`. */
const popOf = (s: Sticker, from: string, who?: FaceOf | null): Omit<Pop, 'id' | 'mine' | 'who'> =>
  ({ act: s.k, from, look: who?.look, wear: who?.wear, said: s.label })

/** Shows your own pick at once, then hands it on — at most one per COOLDOWN_MS. `pid`, `me`: your id on the score cards and your face. */
export function useSend(pop: (p: Omit<Pop, 'id'>) => void, deliver: (k: ReactionKey) => void, pid: string, me?: FaceOf | null) {
  const sentAt = useRef(0)
  return (k: ReactionKey) => {
    const now = Date.now()
    if (now - sentAt.current < COOLDOWN_MS) return
    sentAt.current = now
    noteRecent(k)
    pop({ mine: true, ...popOf(BY_KEY[k], pid, me ?? myFace()) })
    deliver(k)
  }
}

/** A watcher sends a reaction to the watchers' channel (see Spectators), where it shows when the room echoes it back. */
export function useCheer(game: string, code: string, pid: string) {
  const sentAt = useRef(0)
  return (k: ReactionKey) => {
    const now = Date.now()
    if (now - sentAt.current < COOLDOWN_MS) return
    sentAt.current = now
    noteRecent(k)
    set(ref(db, `${roomPath(game, code)}/wreact/${pid}`), { k, n: now }).catch(() => {})
  }
}

/**
 * The top-bar button and its tray of reactions. With no packs it's everyone's six. With packs, a
 * strip of tabs that scrolls sideways (one icon each, the open one named) sits on top: Recent (your
 * last six, from anywhere), Basics, then each pack you own. `me`: your face, which
 * acts them out; `pid`: your id on the score cards, whose face goes first when it's there.
 */
export function ReactionButton({ onPick, me, pid }: { onPick: (k: ReactionKey) => void; me?: FaceOf | null; pid?: string }) {
  const [open, setOpen] = useState(false)
  const [top, setTop] = useState(80)
  const wallet = useWallet()
  const packs = PACKS.filter((p) => wallet?.owned?.[p.id])
  const owned = new Set<string>(packs.map((p) => p.id))
  const canSend = (k: string) => !PACK_OF[k] || owned.has(PACK_OF[k])
  const [recent, setRecent] = useState(readRecent)
  const recents = recent.filter(canSend).map((k) => BY_KEY[k])
  const [tab, setTab] = useState<Tab>(() => lastTab ?? (recents.length ? 'recent' : 'base'))
  const [card, setCard] = useState<FaceOf | null>(null)
  const face = card ?? me ?? myFace()
  // Recent only with the strip of tabs to leave it by: without packs (or before the wallet has loaded)
  // the tray is everyone's six, never a stray one or two recent ones and nothing else
  const tabs: { id: Tab; name: string; icon: React.ReactNode }[] = [
    ...(recents.length && packs.length ? [{ id: 'recent' as const, name: 'Recent', icon: <PropPic k="fulltime" size={26} /> }] : []),
    { id: 'base', name: 'Basics', icon: <PropPic k="fire" size={26} /> },
    ...packs.map((p) => ({ id: p.id, name: p.name.replace(' pack', ''), icon: <PropPic k={p.icon} look={face.look} size={26} /> })),
  ]
  const current = tabs.some((t) => t.id === tab) ? tab : 'base'
  const shown: readonly Sticker[] = current === 'recent' ? recents : (packs.find((p) => p.id === current)?.stickers ?? REACTIONS)
  const pickTab = (t: Tab) => {
    lastTab = t
    setTab(t)
  }
  const stripRef = useRef<HTMLDivElement>(null)

  // Escape closes the tray
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open])
  // opening: the open tab scrolled into view
  useEffect(() => {
    if (open) stripRef.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' })
  }, [open, current])

  return (
    <>
      <button
        type="button"
        className="icon-btn"
        onClick={(e) => {
          setTop(e.currentTarget.getBoundingClientRect().bottom + 12)
          setRecent(readRecent())
          setCard(pid === undefined ? null : whoOn(pid))
          setOpen((o) => !o)
        }}
        aria-label="Send a reaction"
        aria-expanded={open}
      >
        <Smile />
      </button>
      {open && (
        <Portal>
          <button type="button" className="react__scrim" aria-label="Close reactions" onClick={() => setOpen(false)} />
          <div className="react__tray" role="menu" aria-label="Reactions" style={{ top }}>
            {packs.length > 0 && (
              <div className="react__tabs" role="group" aria-label="Sticker packs" ref={stripRef}>
                {tabs.map((t) => (
                  <button key={t.id} type="button" aria-pressed={t.id === current} aria-label={t.name} title={t.name} className="react__tab" onClick={() => pickTab(t.id)}>
                    <span className="react__tab-icon" aria-hidden="true">{t.icon}</span>
                    {t.id === current && <span className="react__tab-name">{t.name}</span>}
                  </button>
                ))}
              </div>
            )}
            {shown.map((r) => (
              <button
                key={r.k}
                type="button"
                role="menuitem"
                className="react__pick"
                onClick={() => {
                  setOpen(false)
                  onPick(r.k as ReactionKey)
                }}
              >
                <StickerPic k={r.k} look={face.look} wear={face.wear} />
                <span className="react__label">{r.label}</span>
              </button>
            ))}
          </div>
        </Portal>
      )}
    </>
  )
}

/** The stickers that pop over the game. */
export function Pops({ pops, other }: { pops: Pop[]; other: string | null }) {
  return (
    <Portal>
      <div className="react__pops" aria-live="polite">
        {pops.map((p) => p.face && (
          <div key={p.id} className={`react__pop react__pop--${p.mine ? 'mine' : 'theirs'} react__pop--ops`}>
            <span className="react__face" aria-hidden="true">
              <PaperHead who={PAPER[p.look ?? 'screen']} mood={p.face} size={56} wear={p.wear} />
            </span>
            <span className="react__who">{p.mine ? 'You' : (p.who ?? other ?? 'Opponent')}</span>
            <span className="react__said">{p.said}</span>
          </div>
        ))}
        <span className="watch__says">{pops.map((p) => p.act && `${p.mine ? 'You' : (p.who ?? other ?? 'Opponent')}: ${p.said}`)}</span>
      </div>
      {pops.map((p) => p.act && <StickerAct key={p.id} k={p.act} word={p.said} from={p.from} mine={p.mine} look={p.look} wear={p.wear} />)}
    </Portal>
  )
}

/**
 * Reactions in an online match. Each player writes only their latest reaction to
 * matches/{game}/{code}/react/{uid}; the other screen shows it when it changes. Something thrown at
 * a score card goes the same way, with `at` saying whose face it's for. A watcher (`watching`) sees all of
 * it, but sends only to the watchers' channel (see Spectators) and throws nothing.
 */
export function Reactions({ game, code, pid, other, names, watching }: { game: string; code: string; pid: string; other: string | null; names?: Record<string, string>; watching?: boolean }) {
  const { pops, pop } = usePops()
  const namesRef = useRef(names)
  namesRef.current = names
  const seen = useRef<Record<string, number> | null>(null)

  // everyone's character, as on their score cards: a sticker is acted out by its sender's
  const faces = useRoomFaces(game, code)
  const facesRef = useRef(faces)
  facesRef.current = faces

  useEffect(
    () =>
      onValue(ref(db, `${roomPath(game, code)}/react`), (snap) => {
        const all = (snap.val() ?? {}) as Record<string, { k: string; n: number; at?: string }>
        const before = seen.current
        seen.current = Object.fromEntries(Object.entries(all).map(([u, r]) => [u, r.n]))
        if (!before) return // what was already there when we arrived isn't news
        for (const [u, r] of Object.entries(all)) {
          if (u === pid || r.n === before[u]) continue
          if (r.k === 'taunt' && r.at) {
            if (throwsIn(game)) visit(u, r.at, r.n) // someone's Ops off to taunt a card
            continue
          }
          if (r.k === 'ult' || r.k === 'ult2') {
            if (throwsIn(game)) unleash(u, false, r.k === 'ult2') // someone fired their ultimate
            continue
          }
          if (isItem(r.k) && r.at) {
            if (throwsIn(game)) launch(u, r.at, r.k) // something thrown at someone's Ops
            continue
          }
          const known = BY_KEY[r.k]
          if (!known) continue
          pop({ mine: false, ...popOf(known, u, facesRef.current[u]), who: namesRef.current?.[u] })
          navigator.vibrate?.(40)
        }
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [game, code, pid],
  )

  const send = useSend(
    pop,
    (k) => {
      set(ref(db, `${roomPath(game, code)}/react/${pid}`), { k, n: Date.now() }).catch(() => {})
      mission({ k: 'sticker' })
    },
    pid,
    faces[pid],
  )

  const cheer = useCheer(game, code, pid)

  if (watching) {
    return (
      <div className="react">
        <ReactionButton onPick={cheer} me={{ look: pickedCrewLook() ?? 'screen', wear: myFace().wear }} />
        <Pops pops={pops} other={other} />
        {throwsIn(game) && (
          <>
            <ThrowLayer me={pid} view />
            <TauntLayer me={pid} />
            <UltLayer me={pid} />
          </>
        )}
      </div>
    )
  }

  return (
    <div className="react">
      <ReactionButton onPick={send} me={faces[pid]} pid={pid} />
      <Pops pops={pops} other={other} />
      {throwsIn(game) && (
        <>
          <ThrowLayer
            me={pid}
            deliver={(at, k) => {
              set(ref(db, `${roomPath(game, code)}/react/${pid}`), { k, n: Date.now(), at }).catch(() => {})
              mission({ k: 'throw' })
            }}
          />
          <TauntLayer me={pid} deliver={(at, n) => {
              set(ref(db, `${roomPath(game, code)}/react/${pid}`), { k: 'taunt', n, at }).catch(() => {})
              mission({ k: 'taunt' })
            }}
          />
          <UltLayer me={pid} deliver={(second) => {
              set(ref(db, `${roomPath(game, code)}/react/${pid}`), { k: second ? 'ult2' : 'ult', n: Date.now() }).catch(() => {})
              mission({ k: 'ult' })
            }}
          />
        </>
      )}
    </div>
  )
}
