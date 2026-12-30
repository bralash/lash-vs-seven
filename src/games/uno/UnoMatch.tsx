import { ref, runTransaction, set, update } from 'firebase/database'
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { db } from '../../lib/firebase'
import { useSound } from '../../lib/sound'
import { useBeforeUnload } from '../../lib/useBeforeUnload'
import { useScrollLock } from '../../lib/useScrollLock'
import type { MatchExit, Me } from '../../lobby/Lobby'
import { roomPath, seatedPlayers, stillIn, type Room } from '../../lobby/rooms'
import { AwayNote } from '../../match/AwayNote'
import { EndScene } from '../../match/EndScene'
import { MatchEnded } from '../../match/MatchEnded'
import { ResultActions } from '../../match/ResultActions'
import { ScoreCard } from '../../match/ScoreCard'
import { useSession, useVsOps } from '../../match/session'
import { shareLink, shareMessage } from '../../match/share'
import type { CardInput, SeatN } from '../../match/shareCard'
import type { Seated } from '../../match/types'
import { useHold } from '../../match/useHold'
import { useAwayPlayers } from '../../match/useOpponentAway'
import { useRivalryMulti } from '../../match/useRivalry'
import { unoMoments } from '../../match/moments'
import { ColourPick, UnoBack, UnoCard, UnoHand } from './Cards'
import { lockCards, newKey, openCard, readCard, relock, strip, verify } from './deal'
import { unoFeats } from './feats'
import {
  COLOUR_NAMES,
  DECK,
  callUno,
  cardLabel,
  catchUno,
  chainOf,
  countOf,
  dealOpen,
  draw,
  drop,
  fits,
  forfeit,
  freshLive,
  fullDeck,
  isWild,
  keep,
  kindOf,
  lockingPile,
  parseSlot,
  play,
  playable,
  playsOf,
  postLock,
  postStrip,
  reqDone,
  reqsOf,
  revealKeys,
  shuffled,
  sk,
  stockLeft,
  topOf,
  waitingOn,
  whyNot,
  type Live,
  type Pile,
} from './engine'
import type { Table } from './board3d/scene'
import { UnoTable } from './UnoTable'
import '../../styles/spar.css'
import '../../styles/uno.css'

const GAME = 'uno'
/** The last card stays up this long before the results. */
const RESULT_MS = 2600
/** how long the deck is shuffled on the table before the cards come out */
const SHUFFLE_MS = 1400
/** how many of the pile's cards the 3D table is told about */
const PILE_SHOWN = 14
/** a card drawn takes this long to reach your hand */
const LANDING_MS = 330

/** Online only: each pile as the phones lock it (`d`), and each request's cards as the phones unlock them (`r`). */
export interface Vault {
  d?: Record<string, Record<string, string[]>>
  r?: Record<string, Record<string, string[]>>
}
/**
 * The room's live state: the game itself (`g`, small, changed in transactions) and next to it the
 * vault of locked cards (`v`, by deal), written once per step and never sent with every move.
 */
export interface Wrap {
  g: Live
  v?: Record<string, Vault>
}
export interface UnoState {
  match: number
  live: Wrap
  ready?: Record<string, boolean>
}

/** `seats`: who's playing, in seat order. The first player moves one seat round the table each match. */
export function initialUnoState(match = 1, seats: number[] = [0, 1]): UnoState {
  return { match, live: { g: freshLive(seats, seats[(match - 1) % seats.length]) } }
}

/* ── This deal's keys (one per pile): only ever on this device ──────── */
const keySlot = (id: string) => `lvs_uno:${id}`
function loadKey(id: string): string | null {
  try {
    return sessionStorage.getItem(keySlot(id))
  } catch {
    return null
  }
}
function saveKey(id: string, k: string) {
  try {
    sessionStorage.setItem(keySlot(id), k)
  } catch {
    /* storage blocked: the key lives in memory for this page only */
  }
}

type Chore = { sig: string; kind: 'lock'; p: number; L: number } | { sig: string; kind: 'strip'; ids: number[] } | { sig: string; kind: 'reveal' }

export function UnoMatch({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as UnoState
  const g = st.live.g
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const local = session.local
  // watching someone else's match: no side, no hand, and this phone never touches the deal or the room
  const watching = !!session.watching
  const noYou = local || watching
  // against Ops there's no other phone to keep secrets from: deal on this device, like pass & play
  // (her brain only ever reads her own hand)
  const vsOps = useVsOps()
  const open = local || vsOps
  const players = seatedPlayers(room)
  const many = players.filter(Boolean).length > 2
  const name = (s: number) => players[s]?.name ?? `Player ${s + 1}`
  const mine = (s: number) => !noYou && s === me.seatN
  const nm = (s: number) => (mine(s) ? 'You' : name(s))
  // whose cards are on screen: online that's you; on one device it's whoever's turn it is (a watcher sees seat 0's side, face down)
  const view = local ? g.turn : me.seatN
  const seats = g.seats

  const over = g.phase === 'done'
  const showResults = useHold(over, RESULT_MS)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !over
  useBeforeUnload(inMatch)
  useScrollLock(inMatch)
  const others = open ? [] : stillIn(room).filter((p) => p.id !== me.id)
  const away = useAwayPlayers(GAME, room.code, others, inMatch)
  const carryOn = others.length >= 2

  /** change the game: in a transaction on live/g online (the vault isn't sent), in memory on one device */
  const base = `${roomPath(GAME, room.code)}/state/live`
  const moveG = useCallback(
    (m: (g: Live) => Live | undefined): Promise<boolean> =>
      watching
        ? Promise.resolve(false)
        : open
        ? session.move<Wrap>((w) => {
            const n = m(w.g)
            return n ? { ...w, g: n } : undefined
          })
        : runTransaction(ref(db, `${base}/g`), (cur: Live | null) => {
            if (cur === null) return cur
            // the database takes no undefined: drop those fields (an engine "not set" is the same as missing)
            const n = m(cur)
            return n === undefined ? undefined : (JSON.parse(JSON.stringify(n)) as Live)
          }).then((r) => r.committed),
    [open, watching, session, base],
  )

  // someone left the room (or dropped): deal again without them. Any phone can; it only lands once.
  const outKey = Object.keys(room.out ?? {}).join(',')
  useEffect(() => {
    for (const s of seats) {
      const p = players[s]
      if (p && room.out?.[p.id] && !watching) moveG((cur) => drop(cur, s)).catch(() => {})
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outKey, seats.join(','), moveG])

  /* ── keys and the vault ── */
  const roundId = `${room.code}:${room.createdAt}:${st.match}:${g.deal}`
  const memKeys = useRef<Record<string, string>>({})
  const getKey = (p: number, create: boolean) => {
    const id = `${roundId}:p${p}`
    let k = memKeys.current[id] ?? loadKey(id)
    if (!k && create) {
      k = newKey()
      saveKey(id, k)
    }
    if (k) memKeys.current[id] = k
    return k
  }
  const vault: Vault = st.live.v?.[`x${g.deal}`] ?? {}
  const chain = chainOf(g)
  const piles: Pile[] = g.piles ?? [{ size: DECK, locked: 0 }]
  const reqs = reqsOf(g)
  const deckAt = (p: number, L: number) => vault.d?.[`p${p}`]?.[`l${L}`]
  const finalDeck = (p: number) => deckAt(p, chain.length)
  /** a request's cards as they stand (after however many phones have unlocked them) */
  const stage = (id: number): string[] | undefined => {
    const r = reqs[id]
    const k = r.k ?? 0
    if (k > 0) return vault.r?.[`q${id}`]?.[`k${k}`]
    const out = r.slots.map((sl) => {
      const [p, i] = parseSlot(sl)
      return finalDeck(p)?.[i]
    })
    return out.every(Boolean) ? (out as string[]) : undefined
  }
  const myPos = chain.indexOf(view)
  // my lock is on a pile, but the key that takes it off isn't on this device
  const lost = !open && !watching && g.phase !== 'done' && myPos >= 0 && piles.some((pl, p) => myPos < (pl.locked ?? 0) && !getKey(p, false))

  /* ── this phone's part: lock a pile, unlock others' cards, show my keys at the end ── */
  const chore: Chore | null = (() => {
    if (open || watching || myPos < 0 || lost) return null
    if (g.phase !== 'done') {
      const lp = lockingPile({ ...g, piles })
      if (lp >= 0) {
        const L = piles[lp].locked ?? 0
        if (chain[L] === view && (L === 0 || deckAt(lp, L))) return { sig: `lock:${g.deal}:${lp}:${L}`, kind: 'lock', p: lp, L }
      }
      const ids = waitingOn(g, view).filter((id) => stage(id))
      if (ids.length) return { sig: `strip:${g.deal}:${ids.map((id) => `${id}.${reqs[id].k ?? 0}`).join(',')}`, kind: 'strip', ids }
      return null
    }
    if (!g.keys?.[sk(view)] && piles.every((_, p) => getKey(p, false))) return { sig: `reveal:${g.deal}`, kind: 'reveal' }
    return null
  })()
  const [retry, setRetry] = useState(0)
  useEffect(() => {
    if (!chore) return
    let alive = true
    const seat = view
    const run = async (): Promise<boolean> => {
      if (chore.kind === 'lock') {
        const k = getKey(chore.p, true)!
        const prev = deckAt(chore.p, chore.L)
        const deck = chore.L === 0 ? lockCards(chore.p === 0 ? fullDeck() : (piles[chore.p].cards ?? []), k) : relock(prev!, k)
        await set(ref(db, `${base}/v/x${g.deal}/d/p${chore.p}/l${chore.L + 1}`), deck)
        return moveG((cur) => postLock(cur, seat, chore.p))
      }
      if (chore.kind === 'strip') {
        const updates: Record<string, string[]> = {}
        let start: number | undefined
        for (const id of chore.ids) {
          const r = reqs[id]
          const before = stage(id)!
          const after = r.slots.map((sl, j) => strip([before[j]], getKey(parseSlot(sl)[0], false)!)[0])
          updates[`v/x${g.deal}/r/q${id}/k${(r.k ?? 0) + 1}`] = after
          if (r.to === -1 && (r.need ?? []).length === 1) start = openCard(after[0])
        }
        await update(ref(db, base), updates)
        return moveG((cur) => postStrip(cur, seat, chore.ids, start))
      }
      const keys = piles.map((_, p) => getKey(p, false)!)
      return moveG((cur) => revealKeys(cur, seat, keys))
    }
    // a beat first, so the screen paints before the number crunching
    const t = setTimeout(() => {
      run()
        .catch(() => false)
        .then((ok) => {
          if (!ok && alive) setTimeout(() => alive && setRetry((x) => x + 1), 1500)
        })
    }, 60)
    return () => {
      alive = false
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chore?.sig, retry])

  // one device: deal in the open
  useEffect(() => {
    if (!open || g.phase !== 'deal') return
    const deck = shuffled(fullDeck())
    moveG((cur) => dealOpen(cur, deck)).catch(() => {})
  }, [open, g.phase, g.deal, moveG])

  // every new deal opens with the deck being shuffled on the table (not when reopening a game already under way)
  const [shuffling, setShuffling] = useState(false)
  useEffect(() => {
    if (g.phase === 'done' || playsOf(g).length > 0) return
    setShuffling(true)
    const t = setTimeout(() => setShuffling(false), SHUFFLE_MS)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roundId])
  // online the shuffle carries on while the phones lock the deck
  const showShuffle = g.phase !== 'done' && (shuffling || (g.phase === 'deal' && !open))

  // waiting on another phone: say so if it's slow
  const progress = `${g.deal}:${piles.map((p) => p.locked ?? 0).join('.')}:${reqs.map((r) => r.k ?? 0).join('.')}`
  const blocking = (() => {
    if (open) return null
    const lp = lockingPile({ ...g, piles })
    if (lp >= 0) return chain[piles[lp].locked ?? 0]
    const r = reqs.find((x) => !reqDone(x))
    return r ? (r.need ?? [])[0] : null
  })()
  const [slow, setSlow] = useState(false)
  useEffect(() => {
    setSlow(false)
    if (blocking === null || blocking === undefined || g.phase === 'done') return
    const t = setTimeout(() => setSlow(true), 3000)
    return () => clearTimeout(t)
  }, [progress, blocking, g.phase])

  /* ── my cards ── */
  const decoded = useRef(new Map<string, number>())
  const slotReq = useMemo(() => {
    const m = new Map<string, number>()
    reqs.forEach((r, id) => r.slots.forEach((sl) => m.set(sl, id)))
    return m
  }, [reqs])
  let cards: { key: string; c: number }[] = []
  let pending = 0
  if (open) cards = (g.hands?.[view] ?? []).map((c) => ({ key: `c${c}`, c }))
  else if (!watching)
    for (const slot of g.held?.[sk(view)] ?? []) {
      const memo = decoded.current.get(`${roundId}:${slot}`)
      if (memo !== undefined) {
        cards.push({ key: slot, c: memo })
        continue
      }
      const id = slotReq.get(slot)
      const r = id === undefined ? undefined : reqs[id]
      const v = r && reqDone(r) ? vault.r?.[`q${id}`]?.[`k${r.k ?? 0}`]?.[r.slots.indexOf(slot)] : undefined
      const key = getKey(parseSlot(slot)[0], false)
      const c = v && key ? readCard(v, key) : undefined
      if (c === undefined) pending++
      else {
        decoded.current.set(`${roundId}:${slot}`, c)
        cards.push({ key: slot, c })
      }
    }
  cards = cards.sort((a, b) => a.c - b.c)
  const drawnKey = g.drew === view && g.drawn !== null && g.drawn !== undefined ? (open ? `c${g.drawn}` : String(g.drawn)) : null
  const drawnCard = drawnKey ? (cards.find((x) => x.key === drawnKey)?.c ?? null) : null
  const legalCards = playable(g, view, cards.map((x) => x.c), drawnCard)
  const legal = cards.filter((x) => legalCards.includes(x.c) && (!drawnKey || x.key === drawnKey)).map((x) => x.key)

  /* ── playing ── */
  const myTurn = !watching && g.phase === 'play' && g.turn === view && !lost
  const [picked, setPicked] = useState<string | null>(null)
  const [wildFor, setWildFor] = useState<{ key: string; c: number } | null>(null)
  const [stuck, setStuck] = useState(false)
  // a card that can't go was tapped: say why for a moment
  const [no, setNo] = useState<{ key: string; why: string } | null>(null)
  useEffect(() => {
    if (!no) return
    const t = setTimeout(() => setNo(null), 2800)
    return () => clearTimeout(t)
  }, [no])
  const plays = playsOf(g)
  useEffect(() => {
    setPicked(null)
    setWildFor(null)
    setStuck(false)
    setNo(null)
  }, [plays.length, g.turn, g.deal, g.drew])
  const doPlay = (key: string, c: number, col?: number) => {
    setPicked(null)
    setWildFor(null)
    moveG((cur) => play(cur, view, c, { slot: open ? undefined : key, col })).catch(() => {})
  }
  // where on the page the card was, so it flies to the table from there
  const from = useRef<{ x: number; y: number; w: number } | null>(null)
  const mineRef = useRef<HTMLDivElement>(null)
  const pick = (key: string, c: number, el: Element) => {
    sound('tap')
    setNo(null)
    if (picked !== key) return setPicked(key)
    const b = el.getBoundingClientRect()
    from.current = { x: b.left + b.width / 2, y: b.top + b.height / 2, w: el.querySelector<HTMLElement>('.uno-card')?.offsetWidth ?? 70 }
    if (isWild(c)) return setWildFor({ key, c })
    doPlay(key, c)
  }
  const refuse = (key: string, c: number) => {
    sound('tick')
    setPicked(null)
    setNo({ key, why: whyNot(g, view, c) })
  }
  const doDraw = () => {
    sound('tap')
    moveG((cur) => draw(cur, view))
      .then((ok) => setStuck(!ok && lockingPile({ ...g, piles }) >= 0))
      .catch(() => {})
  }
  const owe = g.owe ?? 0
  const canDraw = myTurn && g.drew !== view && (open || !pending)

  // online, a card drawn that can't go on the pile is kept after a moment
  useEffect(() => {
    if (open || watching || g.drew !== view || g.turn !== view || drawnCard === null || fits(g, drawnCard)) return
    const t = setTimeout(() => moveG((cur) => keep(cur, view)).catch(() => {}), 1100)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, watching, g.drew, g.turn, drawnCard, view])

  // sounds: what just happened
  const lastSig = `${roundId}:${plays.length}:${JSON.stringify(g.last ?? null)}`
  const seenRef = useRef(lastSig)
  useEffect(() => {
    if (seenRef.current === lastSig) return
    seenRef.current = lastSig
    const l = g.last
    if (g.phase === 'done') sound((noYou ? g.winner !== undefined : g.winner === me.seatN) ? 'findBig' : 'end')
    else if (!l) return
    else if (l.what === 'play') return // the table makes that noise, as the card lands
    else if (l.what === 'catch') sound('buzz')
    else if (l.what === 'uno') sound('horn')
    else if (l.what === 'owe' && (l.n ?? 0) >= 4) sound('splat')
    else sound('tick')
  }, [lastSig, g.last, g.phase, g.winner, me.seatN, noYou, sound])

  /* ── the end-of-round check, once every key is out ── */
  const [check, setCheck] = useState<{ ok: true } | { ok: false; msg: string } | null>(null)
  const allKeys = chain.every((s) => g.keys?.[sk(s)])
  const keyGone = over && !allKeys ? chain.find((s) => !g.keys?.[sk(s)] && players[s] && room.out?.[players[s]!.id]) : undefined
  useEffect(() => {
    setCheck(null)
    if (open || g.phase !== 'done' || !allKeys) return
    let alive = true
    const t = setTimeout(() => {
      const keys: Record<number, string[]> = {}
      for (const s of chain) keys[s] = g.keys![sk(s)]
      const bad = verify({
        piles,
        decks: piles.map((_, p) => finalDeck(p) ?? []),
        reqs: reqs.map((req, id) => ({ req, cards: reqDone(req) ? (vault.r?.[`q${id}`]?.[`k${req.k ?? 0}`] ?? null) : null })),
        plays,
        chain,
        keys,
      })
      if (!alive) return
      setCheck(bad ? { ok: false, msg: `${name(bad.s)}: ${bad.why}.` } : { ok: true })
    }, 150)
    return () => {
      alive = false
      clearTimeout(t)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, g.phase, allKeys, roundId])
  const checkLine = open
    ? null
    : keyGone !== undefined
      ? `${name(keyGone)} left before showing their keys, so this deal can’t be checked.`
      : check === null
        ? 'Checking the deal…'
        : check.ok
          ? `✓ Fair deal: every shuffle and every card played checked`
          : check.msg

  // pass & play: cover your hand whenever the phone changes hands
  const [holder, setHolder] = useState<string | null>(null)
  const holdKey = `${roundId}:${g.turn}`
  const cover = local && inMatch && g.phase === 'play' && holder !== holdKey

  /* ── the board ── */
  const card = (s: number) => {
    const p = players[s]
    if (!p) return null
    const gone = !seats.includes(s)
    const n = countOf(g, s)
    return (
      <ScoreCard
        key={s}
        p={p}
        you={mine(s)}
        active={local && inMatch && g.turn === s}
        turn={inMatch && g.phase === 'play' && g.turn === s}
        value={gone ? 0 : n}
        meta={gone ? 'left' : n === 1 ? 'card' : 'cards'}
      />
    )
  }
  const scoreboard = many ? (
    <div className="sp-hud-many">{players.map((_, s) => card(s))}</div>
  ) : (
    <>
      {card(0)}
      <span className="mt-ended__vs" aria-hidden="true">vs</span>
      {card(1)}
    </>
  )

  if (abandoned && !over) return <MatchEnded room={room} me={me} seats={players} exit={exit} scoreboard={scoreboard} />
  if (showResults) return <Results room={room} me={me} st={st} players={players} exit={exit} checkLine={checkLine} />

  const plate = (s: number) => <div className={`ch-strip${inMatch && g.phase === 'play' && g.turn === s ? ' ch-strip--turn' : ''}`}>{card(s)}</div>
  const hud = many ? <div className="sp-hud-many">{players.map((_, s) => card(s))}</div> : <div className="duo-cards">{plate(0)}{plate(1)}</div>

  const top = topOf(g)
  const under = (g.discard ?? []).at(-2)
  const catchable = !watching && g.phase === 'play' && g.uno !== null && g.uno !== undefined && g.uno !== view && seats.includes(view) ? g.uno : null
  const myCount = countOf(g, view)
  const unoNow = !watching && g.phase === 'play' && g.uno === view
  const unoAhead = myTurn && myCount === 2 && !(g.called ?? []).includes(view) && g.drew !== view
  const lastPlay = plays.at(-1)

  const status = (() => {
    if (g.phase === 'deal' || showShuffle) {
      const again = g.redeal ? `Dealing again · ${name(g.redeal.who)} ${g.redeal.why === 'left' ? 'left' : 'lost their cards'}` : null
      return again ?? 'Shuffling…'
    }
    if (g.phase === 'done') return g.winner === undefined ? '' : mine(g.winner) ? 'Uno — you’re out!' : `${name(g.winner)} is out!`
    if (!myTurn || local) {
      const who = `${name(g.turn)}’s turn`
      return owe ? `${who} · +${owe} on them` : who
    }
    if (owe) return `+${owe} on you`
    if (g.drew === view) return drawnCard === null ? 'Drawing…' : fits(g, drawnCard) ? 'Play it or keep it' : 'No luck — keeping it'
    return 'Your turn'
  })()

  const lastLine = (() => {
    const l = g.last
    if (!l || g.phase === 'deal') return null
    switch (l.what) {
      case 'play':
        return lastPlay ? `${nm(l.s)} played ${cardLabel(lastPlay.c)}${lastPlay.col !== undefined ? ` · ${COLOUR_NAMES[lastPlay.col]}` : ''}` : null
      case 'draw':
        return `${nm(l.s)} drew a card`
      case 'owe':
        return `${nm(l.s)} drew ${l.n}`
      case 'keep':
        return `${nm(l.s)} kept it`
      case 'catch':
        return `${nm(l.by ?? 0)} caught ${mine(l.s) ? 'you' : name(l.s)} without Uno · +2`
      case 'uno':
        return `${nm(l.s)}: Uno!`
      case 'dry':
        return `Nothing left to draw · ${nm(l.s)} passed`
    }
  })()

  const canKeep = g.drew === view && myTurn && drawnCard !== null && fits(g, drawnCard)
  // buttons take the hint's place: why a card can't go is said in the status line instead
  const busyRow = unoNow || unoAhead || catchable !== null || canKeep
  const says = no && busyRow ? no.why : status
  const hint = (() => {
    if (slow && blocking !== null && blocking !== undefined && (watching || blocking !== view)) return `Waiting for ${name(blocking)}’s phone…`
    if (stuck) return 'Shuffling the discards back in… try again in a moment'
    // someone else's go: what just happened
    if (!myTurn) return pending ? 'Your new cards are on their way…' : lastLine
    if (wildFor) return null
    if (no) return no.why
    if (picked) {
      const c = cards.find((x) => x.key === picked)?.c
      return c === undefined ? null : `Tap ${cardLabel(c)} again to play it`
    }
    if (g.drew === view) return canKeep ? 'Tap it twice to play it' : null
    if (owe) return legal.length ? `Add ${kindOf(top!) === 'draw2' ? 'a +2 or +4' : 'a +4'} to pass it on, or draw ${owe}` : `Nothing to add · tap the deck to draw ${owe}`
    return legal.length ? 'Tap a card to lift it' : 'Nothing fits · tap the deck to draw'
  })()

  // round the table from me, so the next to play sits first
  const ring = [...seats.slice(seats.indexOf(view) + 1), ...seats.slice(0, Math.max(0, seats.indexOf(view)))].filter((s) => s !== view)
  const opponents = g.dir === 1 ? ring : [...ring].reverse()

  /* ── the 3D table: the same cards, and what just happened to whom ── */
  const discard = showShuffle ? [] : (g.discard ?? [])
  const stamp = ((): Table['stamp'] => {
    const l = g.last
    if (!l || showShuffle || g.phase !== 'play') return null
    const id = `${plays.length}:${JSON.stringify(l)}`
    if (l.what === 'uno') return { id, s: l.s, says: 'Uno!' }
    if (l.what === 'catch') return { id, s: l.s, says: 'Caught!' }
    // with two, a Reverse is a Skip
    const kind = l.what === 'play' && lastPlay ? kindOf(lastPlay.c) : null
    if (kind !== 'skip' && !(kind === 'reverse' && seats.length === 2)) return null
    return { id, s: seats[(seats.indexOf(l.s) + g.dir + seats.length) % seats.length], says: 'Skipped' }
  })()
  const drawing = canDraw && !cover && !showShuffle
  const stock = stockLeft(g)
  const near = seats.includes(view) ? view : seats[0]
  const round = [...seats.slice(seats.indexOf(near)), ...seats.slice(0, seats.indexOf(near))]
  const table: Table = {
    key: roundId,
    phase: showShuffle ? 'deal' : g.phase,
    seats: round,
    names: round.map(name),
    turn: g.phase === 'play' ? g.turn : null,
    counts: players.map((_, s) => countOf(g, s)),
    // numbered since the start of the deal, even once older ones have gone back in the deck
    pile: discard
      .map((c, j) => {
        const i = plays.length - (discard.length - 1 - j)
        return { i, c, s: plays[i - 1]?.s ?? null }
      })
      .slice(-PILE_SHOWN),
    colour: g.colour ?? null,
    owe,
    stock,
    deck: drawing ? (owe ? `Draw ${owe}` : 'Draw') : `${stock} left`,
    go: drawing,
    dir: g.dir,
    stamp,
  }
  const catchBtn = catchable !== null && (
    <button type="button" className="btn uno-catch" onClick={() => (sound('tap'), moveG((cur) => catchUno(cur, view, catchable)).catch(() => {}))}>
      Catch {name(catchable)}!
    </button>
  )

  return (
    <main className={`chm chm--room chm--day duo sp-night uno-beach${many ? ' sp-night--many' : ''}`}>
      {hud}
      <p className={`ch-status duo-say${myTurn && !local ? ' ch-status--you' : ''}${g.phase === 'done' ? ' sp-say--done' : ''}`} role="status">
        {says && <span key={says}>{says}</span>}
      </p>

      <div className="ch-stage">
      <UnoTable table={table} from={from} hand={mineRef} onDraw={drawing ? doDraw : null}>
      <section className="sp-table uno-table" aria-label="Table" data-ult-board>
        {showShuffle ? (
          <ShuffleDeck />
        ) : (
          <>
            <div className="uno-opps">
              {opponents.map((s) => (
                <Backs key={s} g={g} s={s} name={name(s)} />
              ))}
            </div>
            <div className="uno-centre">
              <button type="button" className={`uno-deck${canDraw && !cover ? ' uno-deck--go' : ''}`} disabled={!canDraw || cover} onClick={doDraw} aria-label={owe ? `Draw ${owe}` : 'Draw a card'}>
                <UnoBack size="lg" />
                <span className="uno-deck__n">{stockLeft(g)}</span>
                <span className="uno-deck__label">{owe ? `Draw ${owe}` : 'Draw'}</span>
              </button>
              <div className="uno-pile" aria-label="Discard pile">
                {under !== undefined && <UnoCard k={under} size="lg" className="uno-pile__under" />}
                {top !== undefined && <UnoCard key={`${plays.length}`} k={top} size="lg" named={isWild(top) ? g.colour : undefined} className={plays.length ? 'uno-pile__top' : ''} />}
              </div>
              <div className="uno-info">
                <span className={`uno-colour${g.colour !== null && g.colour !== undefined ? ` uno-colour--${g.colour}` : ''}`}>{g.colour !== null && g.colour !== undefined ? COLOUR_NAMES[g.colour] : 'Any'}</span>
                <span className="uno-dir" aria-label={g.dir === 1 ? 'Clockwise' : 'Anticlockwise'}>
                  {g.dir === 1 ? '↻' : '↺'}
                </span>
                {owe > 0 && <span className="uno-owe">+{owe}</span>}
              </div>
            </div>
          </>
        )}
      </section>
      </UnoTable>
      </div>

      <div className="sp-mine uno-mine" ref={mineRef}>
        {g.phase === 'done' ? (
          <div className="sp-done">{checkLine && <p className={`sp-check${check && !check.ok ? ' sp-check--bad' : ''}`}>{checkLine}</p>}</div>
        ) : lost ? (
          <div className="sp-done">
            <p className="sp-check sp-check--bad">Your cards aren’t on this device any more (the page was opened somewhere else), so you can’t play this deal.</p>
            <button type="button" className="btn" onClick={() => moveG((cur) => forfeit(cur, me.seatN)).catch(() => {})}>
              Deal again
            </button>
          </div>
        ) : showShuffle ? (
          g.phase === 'deal' && !open ? <DealSteps g={g} piles={piles} name={name} slow={slow} blocking={blocking} /> : <div className="uno-hand" aria-hidden="true" />
        ) : cover ? (
          <div className="sp-pass">
            <p className="label">Pass the phone</p>
            <button type="button" className="btn btn--lg btn--primary" onClick={() => setHolder(holdKey)}>
              I’m {name(g.turn)} <span className="keycap">↵</span>
            </button>
            {catchBtn}
          </div>
        ) : g.phase === 'deal' ? (
          <div className="sp-hand sp-hand--waiting" aria-hidden="true" />
        ) : watching ? (
          // seat 0's cards stay face down: only their own phone can read them
          seats.includes(view) ? <Backs g={g} s={view} name={name(view)} /> : <div className="sp-hand sp-hand--waiting" aria-hidden="true" />
        ) : (
          <>
            <div className="uno-actions">
              {(unoNow || unoAhead) && (
                <button type="button" className={`btn uno-call${unoNow ? ' uno-call--now' : ''}`} onClick={() => (sound('tap'), moveG((cur) => callUno(cur, view)).catch(() => {}))}>
                  Uno!
                </button>
              )}
              {catchBtn}
              {canKeep && (
                <button type="button" className="btn" onClick={() => (sound('tap'), moveG((cur) => keep(cur, view)).catch(() => {}))}>
                  Keep it
                </button>
              )}
              {/* a button already says what there is to do, and the row has to stay one line high */}
              {hint && !busyRow && <p className="sp-hint uno-hint">{hint}</p>}
            </div>
            {/* on one device it's a new hand each time the phone changes hands; otherwise the same one all deal */}
            <UnoHand key={local ? holdKey : roundId} cards={cards} pending={pending} legal={myTurn ? legal : []} enabled={myTurn && !wildFor} selected={picked} dealt={plays.length || local ? 0 : 420} landing={open ? LANDING_MS : 0} onPick={pick} onNo={refuse} no={no?.key ?? null} />
            {wildFor && <ColourPick onPick={(col) => (sound('tap'), doPlay(wildFor.key, wildFor.c, col))} onCancel={() => setWildFor(null)} />}
          </>
        )}
      </div>

      {away.map((a) => (
        <AwayNote key={a.id} game={GAME} code={room.code} who={a} secs={a.secs} carryOn={carryOn && 'dealt out'} />
      ))}
    </main>
  )
}

/** The deck split in two and riffled back together, on a loop. */
function ShuffleDeck() {
  return (
    <div className="uno-shuffle" aria-hidden="true">
      {Array.from({ length: 8 }, (_, i) => (
        <UnoBack key={i} size="lg" className="uno-shuffle__card" style={{ '--i': i, '--side': i % 2 ? 1 : -1 } as CSSProperties} />
      ))}
    </div>
  )
}

function DealSteps({ g, piles, name, slow, blocking }: { g: Live; piles: Pile[]; name: (s: number) => string; slow: boolean; blocking: number | null | undefined }) {
  const chain = chainOf(g)
  const n = chain.length
  const locked = piles[0].locked ?? 0
  const reqs = reqsOf(g)
  const done = reqs.filter(reqDone).length
  const steps: [boolean, string][] = [
    [locked >= n, `Each phone locks and shuffles the deck · ${locked} of ${n}`],
    [!!reqs.length && done === reqs.length, `Each phone unlocks everyone else’s seven${reqs.length ? ` · ${done} of ${reqs.length}` : ''}`],
  ]
  const now = steps.findIndex(([d]) => !d)
  return (
    <div className="sp-deal">
      <ol className="sp-deal__steps">
        {steps.map(([d, text], i) => (
          <li key={i} className={d ? 'is-done' : i === now ? 'is-now' : ''}>
            <span className="sp-deal__mark" aria-hidden="true">{d ? '✓' : i + 1}</span>
            {text}
          </li>
        ))}
      </ol>
      <p className="sp-deal__note">{slow && blocking !== null && blocking !== undefined ? `Waiting for ${name(blocking)}’s phone…` : n === 2 ? 'Neither phone can see the other’s hand.' : 'No phone can see anyone else’s hand.'}</p>
    </div>
  )
}

/** Someone else's hand, face down (a watcher sees every hand like this, seat 0's too). */
function Backs({ g, s, name }: { g: Live; s: number; name: string }) {
  const n = countOf(g, s)
  // a fan of backs (up to 10, or 7 when three fans share the row; the count says the rest)
  const many = g.seats.length > 2
  const shown = Math.min(n, many ? 7 : 10)
  // the bigger the fan, the less each card turns, so it never curls round
  const fan = `${Math.min(many ? 3.5 : 7, (many ? 24 : 48) / shown)}deg`
  return (
    <div className={`uno-opp uno-opp--${s}${g.turn === s && g.phase === 'play' ? ' is-turn' : ''}`}>
      <span className="uno-opp__who">
        {name} <b className="uno-opp__n">{n}</b>
      </span>
      <div className="uno-opp__backs" aria-label={`${name}: ${n} card${n === 1 ? '' : 's'}`}>
        {Array.from({ length: shown }, (_, i) => (
          <UnoBack key={i} size="sm" className="uno-opp__back" style={{ '--t': i - (shown - 1) / 2, '--fan': fan } as CSSProperties} />
        ))}
      </div>
      {n === 1 && <span className={`uno-opp__uno${g.uno === s ? ' uno-opp__uno--open' : ''}`}>{g.uno === s ? 'No Uno!' : 'Uno'}</span>}
    </div>
  )
}

/* ── Results ─────────────────────────────────────────────────────────── */

function Results({ room, me, st, players, exit, checkLine }: { room: Room; me: Me; st: UnoState; players: (Seated | null)[]; exit: MatchExit; checkLine: string | null }) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const g = st.live.g
  const seats = g.seats
  const many = players.filter(Boolean).length > 2
  const winner = g.winner ?? -1
  // on one device (or watching) the winner is whoever won — there's no "you" to compare against
  const noYou = session.local || !!session.watching
  const iWon = noYou ? winner !== -1 : winner === me.seatN
  const name = (k: number) => players[k]?.name ?? `Player ${k + 1}`

  const cheered = useRef(false)
  useEffect(() => {
    if (iWon && !cheered.current) {
      cheered.current = true
      sound('findBig')
    }
  }, [iWon, sound])

  // a rematch is for everyone still in the room, and starts once they're all ready
  const ready = st.ready ?? {}
  const inRoom = stillIn(room)
  const others = inRoom.filter((p) => p.id !== me.id)
  const imReady = !!ready[me.id]
  const othersReady = others.length > 0 && others.every((p) => ready[p.id])
  const oppGone = room.status === 'abandoned' || !others.length || others.every((p) => !p.online)
  const dealtNext = useRef(false)
  useEffect(() => {
    if (!me.isHost || dealtNext.current || !imReady || !othersReady) return
    dealtNext.current = true
    session.start({ ...initialUnoState(st.match + 1, inRoom.map((p) => p.seat)) })
  }, [session, me.isHost, imReady, othersReady, st.match, inRoom])

  const scores = players.map((_, s) => (s === winner ? 1 : 0))
  const rivalry = useRivalryMulti(GAME, room, me, players, scores, seats, st.match, unoMoments(g), unoFeats(g))
  const left = (s: number) => countOf(g, s)
  const standing = [...seats].sort((a, b) => (a === winner ? -1 : b === winner ? 1 : left(a) - left(b)))
  const gone = players.flatMap((p, k) => (p && !seats.includes(k) ? [k] : []))
  const scoreLine = standing.map(left).join(' — ')
  const cardPlayers = players.flatMap((p, k) =>
    p ? [{ name: p.name, seat: k as SeatN, score: seats.includes(k) ? String(left(k)) : '–', meta: !seats.includes(k) ? 'left' : k === winner ? 'out first' : 'cards left' }] : [],
  )
  const card: CardInput = {
    game: 'Uno',
    winner: cardPlayers.findIndex((p) => p.seat === winner),
    scoreLine,
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: cardPlayers,
    detail: { kind: 'rounds', rows: standing.map((k) => ({ word: k === winner ? 'Out' : `${left(k)} left`, seat: k as SeatN, note: name(k) })) },
  }
  const message = many ? multiMessage(standing.map(name), winner === -1 ? null : name(winner)) : shareMessage('Uno', GAME, [name(0), name(1)], winner, scoreLine)

  return (
    <EndScene
      game={GAME}
      winner={winner}
      places={standing}
      party={iWon}
      note={<>Match {st.match} · Uno{many ? ` · ${players.filter(Boolean).length} players` : ''}</>}
      title={winner === -1 ? 'No winner' : iWon && !noYou ? 'You win' : `${name(winner)} wins`}
      cast={[...standing, ...gone].map((k) => <ScoreCard key={k} p={players[k]} you={!noYou && k === me.seatN} value={seats.includes(k) ? k === winner ? 'Out' : left(k) : '–'} meta={seats.includes(k) ? k === winner ? 'first' : left(k) === 1 ? 'card left' : 'cards left' : 'left'} />)}
      rivalry={rivalry}
      actions={
        <ResultActions
          card={card}
          message={message}
          oppName={others.map((p) => p.name).join(' & ') || undefined}
          imReady={imReady}
          oppReady={othersReady}
          oppGone={oppGone}
          onReady={() => (sound('tap'), session.ready(me.id))}
          onLeave={exit.now}
          watching={session.watching}
        />
      }
    >
      {checkLine && <p className="sp-check uno-results__check">{checkLine}</p>}
    </EndScene>
  )
}

/** The share text for a 3–4 player match, names in finishing order. */
function multiMessage(names: string[], winner: string | null) {
  const url = `${location.origin}/${GAME}`
  const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0])
  if (!winner) return `${list(names)} played Uno on Lash vs Seven. Your turn: ${url}`
  return `${winner} went out first at Uno against ${list(names.filter((x) => x !== winner))} on Lash vs Seven. Think you can do better? ${url}`
}
