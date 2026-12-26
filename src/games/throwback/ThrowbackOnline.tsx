import { ref as dbRef, update } from 'firebase/database'
import { useEffect, useMemo, useRef, useState } from 'react'
import { db } from '../../lib/firebase'
import { useServerOffset } from '../../lib/serverTime'
import { useSound } from '../../lib/sound'
import { useBeforeUnload } from '../../lib/useBeforeUnload'
import { useScrollLock } from '../../lib/useScrollLock'
import type { MatchExit, Me } from '../../lobby/Lobby'
import { roomPath, seatedPlayers, stillIn, type Room } from '../../lobby/rooms'
import { EndScene } from '../../match/EndScene'
import { MatchEnded } from '../../match/MatchEnded'
import { ResultActions } from '../../match/ResultActions'
import { ScoreCard } from '../../match/ScoreCard'
import { useSession } from '../../match/session'
import { shareLink, shareMessage } from '../../match/share'
import type { CardInput } from '../../match/shareCard'
import type { Seated } from '../../match/types'
import { useHold } from '../../match/useHold'
import { useAwayPlayers } from '../../match/useOpponentAway'
import { useRivalryMulti } from '../../match/useRivalry'
import { autoAim } from './bot'
import { useDeck } from './deck'
import { ARENAS, COLS, DT, ROWS, type Seat } from './engine'
import { AFTER, NetRound, SEND_MS, initialNetState, netArena, settleNet, type NetLive, type NetMsg } from './net'
import { ThrowbackMatch, draw, type Fx } from './ThrowbackMatch'
import '../../styles/throwback.css'
import '../../styles/spar.css'

const GAME = 'throwback'
const FIRST_MS = 3200
const NEXT_MS = 2600

interface NetState {
  need: number
  match: number
  live: NetLive
  ready?: Record<string, boolean>
  /** what each phone says, by player id (net.ts) */
  progress?: Record<string, NetMsg>
}

/** Ops plays on this phone (ThrowbackMatch); a room of people plays online */
export function ThrowbackScreen({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const session = useSession(GAME, room.code)
  return session.bot ? <ThrowbackMatch room={room} me={me} exit={exit} /> : <ThrowbackOnline room={room} me={me} exit={exit} />
}

function ThrowbackOnline({ room, me, exit }: { room: Room; me: Me; exit: MatchExit }) {
  const st = room.state as unknown as NetState
  const live = st.live
  const session = useSession(GAME, room.code)
  const watching = !!session.watching
  const { play: sound } = useSound()
  const seats = seatedPlayers(room)
  const slots = Math.max(seats.length, ...live.seats.map((s) => s + 1))
  const gone = (s: number) => !seats[s] || !!room.out?.[seats[s]!.id]
  const playing = live.seats.filter((s) => !gone(s))
  const mine = watching ? -1 : me.seatN
  const many = live.seats.length > 2
  const name = (s: number) => (s === mine ? 'You' : (seats[s]?.name ?? `Player ${s + 1}`))
  const arena = netArena(live)

  const over = !!live.result
  const showResults = useHold(over, 2400)
  const abandoned = room.status === 'abandoned'
  const inMatch = !abandoned && !over
  useBeforeUnload(inMatch && !watching)
  useScrollLock(inMatch)
  const others = watching ? [] : stillIn(room).filter((p) => p.id !== me.id)
  const away = useAwayPlayers(GAME, room.code, others, inMatch)

  const offset = useServerOffset()
  const offsetRef = useRef(offset)
  offsetRef.current = offset
  const liveRef = useRef(live)
  liveRef.current = live
  const hostRef = useRef(me.isHost && !watching)
  hostRef.current = me.isHost && !watching

  /** this round, as this phone has it */
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const net = useMemo(() => new NetRound(arena, live.g, playing, slots, mine), [arena, live.g, slots, mine])
  const fx = useMemo<Fx>(() => ({ trail: [[], [], [], []], ghost: [[], [], [], []] }), [live.g])
  // (for checking two tabs against each other while building)
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __tb: NetRound }).__tb = net
  }, [net])

  // what the other phones said
  const progress = st.progress
  useEffect(() => {
    net.hear(
      live.g,
      Array.from({ length: slots }, (_, k) => (seats[k] ? progress?.[seats[k]!.id] : undefined)),
    )
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [net, progress])
  // someone left: off the board, and the round goes on without them
  const outKey = Object.keys(room.out ?? {}).join(',')
  useEffect(() => {
    for (const s of live.seats) if (gone(s)) net.leave(s)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [net, outKey])
  // the host's settled this round
  useEffect(() => {
    if (live.result) net.settled = true
  }, [net, live.result])

  // the first round: the host starts the countdown
  useEffect(() => {
    if (live.start || over || !me.isHost || watching) return
    session.move<NetLive>((cur) => (cur.start || cur.result ? undefined : { ...cur, start: Date.now() + offsetRef.current + FIRST_MS })).catch(() => {})
  }, [live.start, over, me.isHost, watching, session])

  const deck = useDeck(() => net.me, over || watching, `${showResults}${abandoned}`)
  const { canvas, board, take, drop, show, aim } = deck

  // every frame: play the round to now, say what's new, settle it (host), draw
  const [hud, setHud] = useState({ count: null as number | null, go: false, status: '', empty: false })
  const sent = useRef(0)
  useEffect(() => {
    const c = canvas.current
    if (!c || showResults) return
    const ctx = c.getContext('2d')!
    const node = mine >= 0 ? dbRef(db, `${roomPath(GAME, room.code)}/state/progress/${me.id}`) : null
    let raf = 0
    let lastBounce = 0
    let lastPos = 0
    let lastMoved = { x: NaN, y: NaN }
    const base = Date.now() - performance.now()
    const clock = () => base + performance.now() + offsetRef.current
    const round = net.round
    const ents = () => [...net.players, ...net.rangs]
    let before = ents().map((e) => [e.x, e.y])
    const send = (parts: Record<string, unknown>) => {
      if (node) update(node, parts).catch(() => {})
    }
    const loop = () => {
      raf = requestAnimationFrame(loop)
      const l = liveRef.current
      const now = clock()
      const started = !!l.start && now >= l.start
      const want = started && !l.result ? (now - l.start!) / 1000 : round.t
      if (!started) drop()
      let budget = 30
      while (round.t < want && budget-- > 0) {
        before = ents().map((e) => [e.x, e.y])
        net.step(mine >= 0 ? take(() => {
          const v = net.aimView()
          return v ? autoAim(v, 0) : (net.me?.face ?? 0)
        }) : null)
      }
      if (started && round.t < want - 1) round.t = want // (the tab was asleep: don't play catch-up)

      // what this phone says: events at once, where you are ~15 times a second (not while still)
      const ob = net.outbox
      const parts: Record<string, unknown> = {}
      for (const [k, v] of Object.entries(ob)) if (v) parts[k] = { ...v, g: l.g }
      net.outbox = {}
      const me0 = net.me
      if (me0 && started && now - lastPos >= SEND_MS) {
        const moved = Math.hypot(me0.x - lastMoved.x, me0.y - lastMoved.y) > 0.002 || isNaN(lastMoved.x)
        if (moved || now - lastPos > 600 || parts.th || parts.rg) {
          const s = net.sample()
          if (s) parts.p = { ...s, g: l.g }
          lastPos = now
          lastMoved = { x: me0.x, y: me0.y }
        }
      }
      if (Object.keys(parts).length) send(parts)

      for (const ev of net.events) {
        if (ev.startsWith('throw')) sound('whoosh')
        else if (ev === 'bounce' && round.t - lastBounce > 0.08) {
          lastBounce = round.t
          sound('clack')
        } else if (ev === `catch${mine}`) sound('snap')
        else if (ev.startsWith('hit')) sound('splat')
        else if (ev.startsWith('crush')) sound('boom')
        else if (ev === 'swap') sound('clink')
        else if (ev === 'clash') sound('clack')
        else if (ev === 'bump') sound('post')
        else if (ev === `dash${mine}`) sound('thwip')
        if (ev === `hit${mine}` || ev === `crush${mine}`) navigator.vibrate?.(80)
      }
      net.events.length = 0

      // the host: down to one (or none) and played on a moment: settle it
      if (hostRef.current && net.decided !== null && round.t >= net.decided + AFTER && sent.current !== l.g && !l.result) {
        sent.current = l.g
        const g = l.g
        const left = net.standing()
        const w = left.length === 1 ? left[0] : -1
        const lo = net.lastOut
        const how = w === -1 ? (left.length > 1 ? 'time' : 'all') : (lo?.how ?? 'hit')
        const by = w === -1 ? undefined : lo?.by
        const need = (room.state as unknown as NetState).need
        session.move<NetLive>((cur) => settleNet(cur, g, w, how, by, need, Date.now() + offsetRef.current + NEXT_MS)).catch(() => {})
      }

      // size the canvas to the board, sharp on any screen
      const w = c.clientWidth
      const dpr = Math.min(3, window.devicePixelRatio || 1)
      const px = Math.round(w * dpr)
      const py = Math.round((px * ROWS) / COLS)
      if (c.width !== px || c.height !== py) {
        c.width = px
        c.height = py
      }
      // draw part way between the last two ticks, then put them back
      const a = Math.max(0, Math.min(1, 1 - (round.t - want) / DT))
      const es = ents()
      const after = es.map((e) => [e.x, e.y])
      es.forEach((e, i) => {
        const [bx, by] = before[i] ?? [e.x, e.y]
        if (Math.hypot(e.x - bx, e.y - by) < 0.5) {
          e.x = bx + (e.x - bx) * a
          e.y = by + (e.y - by) * a
        }
      })
      // (a watcher sees it the way the first player still in does)
      draw(ctx, px, round, (mine >= 0 ? mine : (playing[0] ?? 0)) as Seat, mine >= 0 ? aim.current : null, fx)
      es.forEach((e, i) => {
        e.x = after[i][0]
        e.y = after[i][1]
      })
      show(net.me)

      // the words over the board
      const t = l.start ? now - l.start : -FIRST_MS
      const p = net.me
      const gr = mine >= 0 ? net.rangs[mine] : null
      const count = t < 0 && !l.result ? Math.ceil(-t / 1000) : null
      const title = `Round ${l.g} · ${ARENAS[round.arena].name}`
      let status: string
      if (l.result) status = ''
      else if (count !== null) status = title
      else if (net.decided !== null) status = '…'
      else if (!p) status = title
      else if (!p.alive) status = 'You’re out · watch the rest'
      else if (!p.armed && gr?.state === 'down') status = 'Go and pick it up!'
      else if (!p.armed) status = 'Coming back · catch it'
      else status = title
      const next = { count, go: count === null && t >= 0 && t < 700 && !l.result, status, empty: !!p && p.alive && !p.armed && count === null && net.decided === null && !l.result }
      setHud((h) => (h.count === next.count && h.go === next.go && h.status === next.status && h.empty === next.empty ? h : next))
    }
    raf = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(raf)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [net, fx, mine, showResults, take, drop, show, aim, session, sound])

  // a round settled: the banner
  const [banner, setBanner] = useState<{ text: string; mine: boolean; n: number } | null>(null)
  const seenLast = useRef(live.last?.g ?? 0)
  useEffect(() => {
    const last = live.last
    if (!last || last.g === seenLast.current) return
    seenLast.current = last.g
    const iWon = last.winner === mine
    if (!live.result) sound(last.winner === -1 ? 'tick' : iWon ? 'findBig' : 'error')
    const w = last.winner
    const two = live.seats.length === 2
    const text =
      w === -1
        ? last.how === 'time'
          ? 'Time · nobody scores'
          : `${two ? 'Both' : 'All'} out · nobody scores`
        : iWon
          ? !two
            ? 'Last one standing!'
            : last.how === 'crush'
              ? `${name(1 - mine)} got crushed`
              : `You got ${name(1 - mine)}`
          : mine >= 0 && two
            ? last.how === 'crush'
              ? 'Crushed!'
              : `${name(w)} got you`
            : `${name(w)} takes the round`
    const n = Date.now()
    setBanner({ text, mine: iWon, n })
    setTimeout(() => setBanner((x) => (x?.n === n ? null : x)), 2300)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [live.last, live.result, mine, sound])

  /* ── screens ── */

  const card = (s: number) => (
    <ScoreCard key={s} p={seats[s]} you={s === mine} value={gone(s) ? '–' : live.wins[s] ?? 0} meta={gone(s) ? 'left' : `First to ${st.need}`} />
  )
  if (abandoned && !over) {
    return (
      <MatchEnded
        room={room}
        me={me}
        seats={seats as [Seated | null, Seated | null]}
        exit={exit}
        scoreboard={
          many ? (
            <div className="mt-ended-many">{live.seats.map(card)}</div>
          ) : (
            <>
              {card(live.seats[0])}
              <span className="mt-ended__vs" aria-hidden="true">vs</span>
              {card(live.seats[1])}
            </>
          )
        }
      />
    )
  }
  if (showResults) return <Results room={room} me={me} st={st} seats={seats} exit={exit} />

  const { count, go, status, empty } = hud
  const mid = (
    <div key="mid" className="tb-to">
      <span className="label">Round {live.g}</span>
      <span className="tb-to__arena">{ARENAS[arena].name}</span>
    </div>
  )

  return (
    <main className="tb">
      <div className={`mt-hud${many ? ` mt-hud--many mt-hud--${live.seats.length}` : ''}`}>
        {many ? [...live.seats.slice(0, 2).map(card), mid, ...live.seats.slice(2).map(card)] : [card(live.seats[0]), mid, card(live.seats[1])]}
      </div>
      <p className={`tb-status${empty ? ' tb-status--empty' : ''}`} role="status">
        {status || ' '}
      </p>
      <div className="tb-stage" {...deck.handlers} onContextMenu={(e) => e.preventDefault()}>
        {!watching && (
          <div ref={deck.pad} className="tb-pad" aria-hidden="true">
            <span>Move</span>
            <span>Dash</span>
            <span>Throw</span>
          </div>
        )}
        {watching && <div ref={deck.pad} className="tb-pad tb-pad--watch" aria-hidden="true" />}
      </div>
      {!watching && deck.sticks}
      <div ref={board} className="tb-board" data-ult-board>
        <canvas ref={canvas} className="tb-canvas" />
        {count !== null && !banner && (
          <div key={count} className="tb-count" aria-hidden="true">
            {count}
          </div>
        )}
        {go && (
          <div className="tb-count tb-count--go" aria-hidden="true">
            Go!
          </div>
        )}
        {banner && (
          <div key={banner.n} className={`tb-banner${banner.mine ? ' tb-banner--mine' : ''}`} aria-hidden="true">
            {banner.text}
          </div>
        )}
      </div>
      {away.map((a) => (
        <p key={a.id} className="mt-banner" role="status">
          {a.name} disconnected · {others.length >= 2 ? 'out of the match' : 'ending the match'} in {a.secs}s unless they’re back
        </p>
      ))}
    </main>
  )
}

/* ── Match results ──────────────────────────────────────────────────── */

function Results({ room, me, st, seats, exit }: { room: Room; me: Me; st: NetState; seats: (Seated | null)[]; exit: MatchExit }) {
  const { play: sound } = useSound()
  const session = useSession(GAME, room.code)
  const noYou = !!session.watching
  const l = st.live
  const many = l.seats.length > 2
  const winner = l.result?.winner ?? -1
  const iWon = !noYou && winner === me.seatN
  const name = (k: number) => seats[k]?.name ?? `Player ${k + 1}`
  const wins = (k: number) => l.wins[k] ?? 0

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
  const dealt = useRef(false)
  useEffect(() => {
    if (!me.isHost || noYou || dealt.current || !imReady || !othersReady) return
    dealt.current = true
    session.start({ ...initialNetState(st.need, st.match + 1, inRoom.map((p) => p.seat)) })
  }, [session, me.isHost, noYou, imReady, othersReady, st.need, st.match, inRoom])

  const finished = l.seats.filter((s) => seats[s] && !room.out?.[seats[s]!.id])
  const left = l.seats.filter((s) => !finished.includes(s))
  const standing = [...finished].sort((a, b) => (a === winner ? -1 : b === winner ? 1 : wins(b) - wins(a)))
  const scores = seats.map((_, s) => wins(s))
  const rivalry = useRivalryMulti(GAME, room, me, seats, scores, finished, st.match)
  const scoreLine = standing.map(wins).join(' — ')
  const cardPlayers = l.seats.flatMap((k) => (seats[k] ? [{ name: name(k), seat: k as CardInput['players'][0]['seat'], score: finished.includes(k) ? String(wins(k)) : '–', meta: finished.includes(k) ? 'rounds' : 'left' }] : []))
  const card: CardInput = {
    game: 'Throwback',
    winner: cardPlayers.findIndex((p) => p.seat === winner),
    scoreLine,
    link: shareLink(GAME),
    rivalry: rivalry?.card,
    players: cardPlayers,
    detail: { kind: 'rounds', rows: [] },
  }
  const message = many ? multiMessage(standing.map(name), winner === -1 ? null : name(winner)) : shareMessage('Throwback', GAME, [name(l.seats[0]), name(l.seats[1])], winner === l.seats[0] ? 0 : winner === l.seats[1] ? 1 : -1, `${wins(l.seats[0])} — ${wins(l.seats[1])}`)

  return (
    <EndScene
      game={GAME}
      winner={winner}
      places={standing}
      party={iWon}
      title={iWon ? 'You win' : winner === -1 ? 'Match over' : `${name(winner)} wins`}
      cast={many ? (
            [...standing, ...left].map((k) => <ScoreCard key={k} p={seats[k]} you={!noYou && k === me.seatN} value={finished.includes(k) ? wins(k) : '–'} meta={finished.includes(k) ? wins(k) === 1 ? 'round' : 'rounds' : 'left'} />)
          ) : (
            <>
              <ScoreCard p={seats[l.seats[0]]} you={!noYou && me.seatN === l.seats[0]} value={wins(l.seats[0])} meta="Rounds" />
              <ScoreCard p={seats[l.seats[1]]} you={!noYou && me.seatN === l.seats[1]} value={wins(l.seats[1])} meta="Rounds" />
            </>
          )}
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
    />
  )
}

/** the share text for a 3–4 player match, names in finishing order */
function multiMessage(names: string[], winner: string | null) {
  const url = `${location.origin}/${GAME}`
  const list = (xs: string[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0])
  if (!winner) return `${list(names)} played Throwback on Lash vs Seven. Your turn: ${url}`
  return `${winner} was last one standing at Throwback against ${list(names.filter((x) => x !== winner))} on Lash vs Seven. Think you can beat them? ${url}`
}
