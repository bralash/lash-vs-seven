import { Fragment, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { PAPER } from '../components/crew/paper'
import { PaperFigure, PaperHead } from '../components/crew/paper/kit'
import { useWear, type Wear } from '../components/faces/wardrobe'
import { ArrowLeft } from '../components/Icons'
import { CREW_STYLES, useCrewLook, type OpsStyle } from '../components/OpsFace'
import { TopBar } from '../components/TopBar'
import { gameBySlug } from '../games/registry'
import { usePageColour } from '../lib/pageColour'
import { useSound } from '../lib/sound'
import { featById } from '../match/feats'
import { groupLead, lastGame, listGroups, listRivals, standingLine, standings, type Group, type Rival, type Tally } from '../match/rivalry'
import '../styles/homepage.css'
import '../styles/rivals.css'
import { GameIcon } from './home/icons'

const gameName = (slug: string) => gameBySlug(slug)?.name ?? slug
/** a rematch in a game that's been retired is played in the one that took its place */
const playNow = (slug: string | undefined) => (slug && gameBySlug(slug)?.replacedBy) || slug
const playable = (slug: string | undefined) => !!slug && gameBySlug(slug)?.status === 'live'

export function ago(t: number) {
  const mins = Math.round((Date.now() - t) / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.round(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  const days = Math.round(hrs / 24)
  if (days === 1) return 'yesterday'
  if (days < 7) return new Date(t).toLocaleDateString(undefined, { weekday: 'short' })
  return new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })
}

/** Who's on which side of the score. Pass & play records are kept from the side of the name that sorts first. */
function sides(r: Rival & { key: string }): { local: boolean; me: string; them: string } {
  if (!r.key.startsWith('local:')) return { local: false, me: 'You', them: r.name }
  const [a, b] = r.name.split(' & ')
  const aFirst = (a ?? '').trim().toLowerCase() <= (b ?? '').trim().toLowerCase()
  return { local: true, me: aFirst ? a : b, them: aFirst ? b : a }
}

function leadLine({ w, l }: Tally, me: string, them: string) {
  if (w === l) return 'All square'
  const you = me === 'You'
  return w > l ? `${me} ${you ? 'lead' : 'leads'}` : `${them} leads`
}

type Entry = { kind: 'rival'; r: Rival & { key: string } } | { kind: 'group'; g: Group & { key: string } }
const updated = (e: Entry) => (e.kind === 'rival' ? e.r.updatedAt : e.g.updatedAt)

/** "You, Seven & Esi" — you first, then the others */
function groupName(g: Group) {
  const names = Object.entries(g.members)
    .sort(([a], [b]) => (a === g.you ? -1 : b === g.you ? 1 : 0))
    .map(([k, n]) => (k === g.you ? 'You' : n))
  return `${names.slice(0, -1).join(', ')} & ${names.at(-1)}`
}

const allEntries = () =>
  [...listRivals().map((r): Entry => ({ kind: 'rival', r })), ...listGroups().map((g): Entry => ({ kind: 'group', g }))].sort((a, b) => updated(b) - updated(a))

/** For the homepage tile: how many rivals, and the latest one's score ("Kofi 4–2"). Null with none yet. */
export function rivalsSummary(): { count: number; latest: string } | null {
  const [e, ...rest] = allEntries()
  if (!e) return null
  if (e.kind === 'group') {
    const g = e.g
    const local = g.key.startsWith('localgroup:')
    return { count: rest.length + 1, latest: local ? `${Object.keys(g.members).length} players` : groupName(g) }
  }
  const { me, them } = sides(e.r)
  const { w, l } = e.r.total
  return { count: rest.length + 1, latest: `${me === 'You' ? them : `${me} vs ${them}`} ${w}–${l}` }
}

/* ── who's who, in paper ── */

interface Person { name: string; look: OpsStyle; wear?: Wear; /** matches won against the others here */ won: number; you?: boolean }

const ROBOTS = CREW_STYLES.filter((s) => !s.price).map((s) => s.id)
/** someone whose character we haven't seen gets a free robot, always the same one, that nobody beside them is */
export function stand(key: string, taken: OpsStyle[]): OpsStyle {
  const free = ROBOTS.filter((l) => !taken.includes(l))
  const from = free.length ? free : ROBOTS
  let h = 0
  for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0
  return from[h % from.length]
}

/** An entry, whoever's in it, as one shape the page can draw. */
interface Card {
  key: string
  people: Person[]
  name: string
  lead: string
  /** the same, where their name is right beside it */
  short: string
  streak: string | null
  last?: string
  at: number
  local: boolean
  /** each game's record, most played first */
  games: { slug: string; score: string; note: string | null }[]
  feats: { id: string; line: string }[]
  /** who a challenge is for (null in pass & play) */
  who: string | null
}

function cardOf(e: Entry, my: { look: OpsStyle; wear?: Wear }): Card {
  if (e.kind === 'rival') {
    const { r } = e
    const { local, me, them } = sides(r)
    const mine = local ? stand(me, []) : my.look
    const theirs = r.look ?? stand(local ? them : r.key, [mine])
    const s = r.streak && r.streak.n >= 2 ? r.streak : null
    return {
      key: r.key,
      people: [
        { name: me, look: mine, wear: local ? undefined : my.wear, won: r.total.w, you: !local },
        { name: them, look: theirs, wear: r.look && r.wear, won: r.total.l },
      ],
      name: local ? `${me} vs ${them}` : them,
      lead: leadLine(r.total, me, them),
      short: !local && r.total.l > r.total.w ? 'They lead' : leadLine(r.total, me, them),
      streak: s && `${s.who === 'me' ? me : them} won ${s.n} in a row`,
      last: lastGame(r),
      at: r.updatedAt,
      local,
      games: Object.entries(r.byGame)
        .sort(([, x], [, y]) => y.w + y.l + y.d - (x.w + x.l + x.d))
        .map(([slug, t]) => ({ slug, score: `${t.w}–${t.l}`, note: t.d ? `${t.d} drawn` : null })),
      feats: Object.entries(r.feats ?? {})
        .filter(([id]) => featById(id))
        .map(([id, t]) => ({ id, line: [t.me && `${me} ×${t.me}`, t.them && `${them} ×${t.them}`].filter(Boolean).join(', ') })),
      who: local ? null : r.name,
    }
  }
  const { g } = e
  const local = g.key.startsWith('localgroup:')
  const table = standings(g.wins, g.members, g.you)
  const taken: OpsStyle[] = local ? [] : [my.look]
  const people = table.map(([k, name, won]): Person => {
    if (!local && k === g.you) return { name, won, look: my.look, wear: my.wear, you: true }
    const look = g.looks?.[k] ?? stand(k, taken)
    taken.push(look)
    return { name, won, look }
  })
  const s = g.streak && g.streak.n >= 2 ? g.streak : null
  const others = Object.entries(g.members).filter(([k]) => k !== g.you).map(([, n]) => n)
  return {
    key: g.key,
    people,
    // most wins first, like the score beside it
    name: `${people.slice(0, -1).map((p) => p.name).join(', ')} & ${people.at(-1)!.name}`,
    lead: groupLead(table),
    short: groupLead(table).replace(' the group', ''),
    streak: s && `${s.who === g.you ? 'You' : g.members[s.who]} won ${s.n} in a row`,
    last: lastGroupGame(g),
    at: g.updatedAt,
    local,
    games: Object.entries(g.byGame)
      .sort(([, x], [, y]) => y.played - x.played)
      .map(([slug, t]) => ({ slug, score: `${t.played} played`, note: standingLine(standings(t.wins, g.members, g.you)) })),
    feats: [],
    who: local ? null : `${others.slice(0, -1).join(', ')} & ${others.at(-1)}`,
  }
}

/**
 * Rivals (/rivals): everyone you've finished a match against, with a one-tap rematch. The latest stand
 * at the top; the rest are a row each that opens to show the record in every game. People you play in a
 * three or four are one entry for the group, not one each.
 */
export function RivalsPage() {
  const [entries] = useState<Entry[]>(allEntries)
  const [open, setOpen] = useState<string | null>(null)
  const navigate = useNavigate()
  const { play } = useSound()
  const picked = useCrewLook()
  const wear = useWear()
  usePageColour('#fffaec')
  const [top, ...rest] = entries.map((e) => cardOf(e, { look: picked ?? 'bot', wear: picked ? wear : undefined }))

  // online: the lobby opens a room straight away and names who it's for; pass & play: just the game
  const go = (slug: string, who: string | null) => {
    play('tap')
    navigate(`/${slug}`, who ? { state: { challenge: who } } : undefined)
  }

  return (
    <div className="page home">
      <TopBar left={<><Link to="/" className="icon-btn" aria-label="All games"><ArrowLeft /></Link><h1 className="soft-title">Rivals</h1></>} />
      <main className="rv">
        {!top && (
          <section className="rv-none">
            <div>
              <h2>Nobody yet</h2>
              <p>Finish a match with a friend and they’ll be here for a rematch.</p>
              <Link to="/" className="soft-go" onClick={() => play('tap')}>Pick a game</Link>
            </div>
            <span aria-hidden="true"><PaperFigure who={PAPER[picked ?? 'bot']} wear={picked ? wear : undefined} mood="wait" plain /></span>
          </section>
        )}
        {top && <Latest c={top} onGo={go} />}
        {top && <More c={top} onGo={go} />}
        {rest.length > 0 && (
          <ul className="rv-list" aria-label="Your other rivals" style={{ marginTop: 12 }}>
            {rest.map((c) => <Row key={c.key} c={c} open={open === c.key} onToggle={() => setOpen(open === c.key ? null : c.key)} onGo={go} />)}
          </ul>
        )}
      </main>
    </div>
  )
}

type Go = (slug: string, who: string | null) => void

/** how somebody takes the score */
const feeling = (p: Person, all: Person[]) => {
  const best = Math.max(...all.map((x) => x.won)), least = Math.min(...all.map((x) => x.won))
  return best === least ? 'idle' : p.won === best ? 'win' : p.won === least ? 'salty' : 'idle'
}

function Latest({ c, onGo }: { c: Card; onGo: Go }) {
  const next = playNow(c.last)
  const pair = c.people.length === 2
  return (
    <section className="rv-top" aria-label={`Latest: ${c.name}`}>
      <div className={`rv-stand${pair ? '' : ' rv-stand--many'}`}>
        {c.people.map((p, i) => (
          <Fragment key={i}>
            {pair && i === 1 && <div className="rv-top__score" aria-label={`${c.people[0].won} to ${p.won}`}>{c.people[0].won}–{p.won}</div>}
            <div className="rv-who">
              <PaperFigure who={PAPER[p.look]} wear={p.wear} mood={feeling(p, c.people)} plain />
              <b>{p.name}</b>
              {!pair && <span>{p.won}</span>}
            </div>
          </Fragment>
        ))}
      </div>
      <h2>{c.lead}</h2>
      <p>{[c.streak, c.last && `${gameName(c.last)}, ${ago(c.at)}`, c.local && 'Pass & play'].filter(Boolean).join(' · ')}</p>
      {playable(next) && <button type="button" className="soft-go" onClick={() => onGo(next!, c.who)}>{c.local ? 'Play again' : 'Rematch'}{next === c.last ? '' : ` in ${gameName(next!)}`}</button>}
    </section>
  )
}

function Row({ c, open, onToggle, onGo }: { c: Card; open: boolean; onToggle: () => void; onGo: Go }) {
  const next = playNow(c.last)
  const faces = c.people.filter((p) => !p.you).slice(0, 2)
  return (
    <li className="rv-row">
      <div className="rv-row__line">
        <button type="button" className="rv-row__open" aria-expanded={open} onClick={onToggle}>
          <span className="rv-faces" style={{ background: PAPER[faces[0].look].bg }}>
            {faces.map((p, i) => <PaperHead key={i} who={PAPER[p.look]} wear={p.wear} mood={feeling(p, c.people) === 'win' ? 'smug' : feeling(p, c.people)} size={faces.length > 1 ? 36 : 50} />)}
          </span>
          <span className="rv-row__text">
            <b>{c.name}</b>
            <small>{c.short} · {ago(c.at)}</small>
          </span>
          <span className="rv-row__score">{c.people.map((p) => p.won).join('–')}</span>
        </button>
        {playable(next) && <button type="button" className="soft-go" aria-label={`${c.local ? 'Play' : 'Challenge'} ${c.name} in ${gameName(next!)}`} onClick={() => onGo(next!, c.who)}>Play</button>}
      </div>
      {open && <More c={c} onGo={onGo} />}
    </li>
  )
}

/** The record in every game (tap one to play it), and the feats they've done to each other. */
function More({ c, onGo }: { c: Card; onGo: Go }) {
  return (
    <div className="rv-more">
      <ul className="rv-games" aria-label={`Record with ${c.name}, by game`}>
        {c.games.map((g) => (
          <li key={g.slug}>
            <button type="button" className="rv-game" disabled={!playable(g.slug)} onClick={() => onGo(g.slug, c.who)} aria-label={`${gameName(g.slug)}: ${g.score}${g.note ? `, ${g.note}` : ''}.${playable(g.slug) ? ' Play it' : ''}`}>
              <GameIcon slug={g.slug} />
              <span>{gameName(g.slug)}{g.note && <small>{g.note}</small>}</span>
              <b>{g.score}</b>
            </button>
          </li>
        ))}
      </ul>
      {c.feats.length > 0 && (
        <ul className="rv-feats" aria-label="Feats against each other">
          {c.feats.map((f) => <li key={f.id} title={featById(f.id)!.blurb}><b>{featById(f.id)!.name}</b> {f.line}</li>)}
        </ul>
      )}
    </div>
  )
}

const lastGroupGame = (g: Group) => g.last ?? Object.entries(g.byGame).sort((a, b) => b[1].played - a[1].played)[0]?.[0]
