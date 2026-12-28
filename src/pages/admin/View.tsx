import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { PAPER } from '../../components/crew/paper'
import { PaperFigure } from '../../components/crew/paper/kit'
import { Chip } from '../../components/Chip'
import { ArrowLeft } from '../../components/Icons'
import { giftItem } from '../../components/GiftCard'
import { load, save } from '../../lib/storage'
import { ThingArt, thingOf, type Shelf } from '../../match/things'
import { floorsFor, HEARTS, seasonDaysLeft, seasonName, TOP } from '../../tower/floors'
import { Hearts } from '../../tower/TowerSheet'
import { GameIcon } from '../home/icons'
import { ago, csv, dayOf, FILTERS, gameName, hints, many, num, search, SORTS, work, type Facts, type FilterId, type LiveRoom, type Player, type Raw, type SortId } from './data'
import type { Present } from './db'
import { GiftBox } from './GiftBox'
import { Bars, Days, Face, Pick, Sec, Tile } from './parts'
import { PlayerSheet } from './PlayerSheet'

const TABS = [{ id: 'today', name: 'Today' }, { id: 'players', name: 'Players' }, { id: 'games', name: 'Games' }, { id: 'shop', name: 'Shop' }, { id: 'gifts', name: 'Gifts' }] as const
type Tab = (typeof TABS)[number]['id']
const LAST = 'lvs_admin_last'
const PAGE = 24

interface TabProps { f: Facts; open: (p: Player) => void; go: (tab: Tab, filter?: FilterId) => void; gift: (to: Player[]) => void }

/**
 * The admin page once you're in. It's handed the wallets and rooms, and a way to give; it never talks
 * to the database itself, so /dev/admin can show it with made-up players.
 */
export function AdminView({ raw, give }: { raw: Raw; give: (uid: string, p: Present) => Promise<void> }) {
  // "5 min ago" moves on even when nothing new comes in
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    setNow(Date.now())
    const t = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(t)
  }, [raw])
  const f = useMemo(() => work(raw, now), [raw, now])
  // the visit before this one, kept on this device: what's happened since
  const [last] = useState(() => Number(load(LAST)) || 0)
  useEffect(() => save(LAST, String(Date.now())), [])

  const [params, setParams] = useSearchParams()
  const tab = TABS.find((t) => t.id === params.get('tab'))?.id ?? 'today'
  const [filter, setFilter] = useState<FilterId>('played')
  const go = (to: Tab, want?: FilterId) => {
    if (want) setFilter(want)
    setParams(to === 'today' ? {} : { tab: to }, { replace: true })
    scrollTo({ top: 0 })
  }
  const [who, setWho] = useState<string | null>(null)
  const [to, setTo] = useState<Player[] | null>(null)
  const [said, setSaid] = useState('')
  useEffect(() => {
    if (!said) return
    const t = setTimeout(() => setSaid(''), 5000)
    return () => clearTimeout(t)
  }, [said])
  const open = who ? f.byId.get(who) : undefined
  const all: TabProps = { f, open: (p) => setWho(p.uid), go, gift: setTo }

  return (
    <>
      <nav className="ad-tabs" aria-label="Admin pages">
        {TABS.map((t) => <button key={t.id} type="button" aria-current={t.id === tab ? 'page' : undefined} onClick={() => go(t.id)}>{t.name}</button>)}
      </nav>
      <div className="ad-tab" key={tab}>
        {tab === 'today' && <Today {...all} last={last} />}
        {tab === 'players' && <Players {...all} filter={filter} setFilter={setFilter} />}
        {tab === 'games' && <Games {...all} />}
        {tab === 'shop' && <ShopTab {...all} />}
        {tab === 'gifts' && <Gifts {...all} />}
      </div>
      {open && !to && <PlayerSheet key={open.uid} p={open} f={f} onOpen={(p) => setWho(p.uid)} onClose={() => setWho(null)} onGift={() => setTo([open])} />}
      {to && <GiftBox to={to} give={give} onClose={() => setTo(null)} onSent={setSaid} />}
      <p className="ad-said" role="status">{said && <span>{said}</span>}</p>
    </>
  )
}

function PlayerRow({ p, note, value, onClick }: { p: Player; note: ReactNode; value?: ReactNode; onClick: () => void }) {
  return (
    <li>
      <button type="button" className="ad-row" onClick={onClick}>
        <Face look={p.look} wear={p.wear} />
        <span className="ad-row__text"><b>{p.label}</b><small>{note}{p.google && <i className="ad-in">Signed in{p.was.length > 0 && `, ${p.was.length} joined`}</i>}</small></span>
        {value !== undefined && <span className="ad-row__end">{value}</span>}
      </button>
    </li>
  )
}
const ChipsOf = ({ n }: { n: number }) => <><Chip v={25} size={20} />{num(n)}</>

/* ── Today ── */

function Room({ r, f, open }: { r: LiveRoom; f: Facts; open: (p: Player) => void }) {
  const on = r.room.status === 'playing'
  const watching = Object.keys(r.room.watchers ?? {}).length
  return (
    <li className="ad-room">
      <GameIcon slug={r.game} />
      <span className="ad-row__text">
        <b>{r.who.map((p, i) => <span key={p.uid + i}>{i > 0 && (on ? ' v ' : ', ')}{f.byId.has(p.uid) ? <button type="button" onClick={() => open(f.byId.get(p.uid)!)}>{p.name}</button> : p.name}</span>)}</b>
        <small>{gameName(r.game)}, {on ? `started ${ago(r.since, f.now)}` : `waiting, opened ${ago(r.since, f.now)}`}{watching > 0 && `, ${watching} watching`}</small>
      </span>
      {r.watch && <a className="lb-soft" href={`/${r.game}?room=${r.code}`} target="_blank" rel="noreferrer" aria-label={`Watch room ${r.code}`}>Watch</a>}
    </li>
  )
}

/** a phone shows fewer rooms before the button: the rest of the page matters more */
const PHONE = matchMedia('(width <= 760px)')
function useFew() {
  const [phone, setPhone] = useState(PHONE.matches)
  useEffect(() => {
    const on = () => setPhone(PHONE.matches)
    PHONE.addEventListener('change', on)
    return () => PHONE.removeEventListener('change', on)
  }, [])
  return phone ? 3 : 6
}

function Today({ f, open, go, last }: TabProps & { last: number }) {
  const [every, setEvery] = useState(false)
  const few = useFew()
  const online = f.playing.reduce((s, r) => s + r.who.filter((p) => p.online).length, 0)
  const waiting = f.live.length - f.playing.length
  const [today, yesterday] = [f.matches.today.length, f.matches.yesterday.length]
  const since = last ? {
    people: f.players.filter((p) => (p.w.first ?? 0) > last).length,
    here: f.players.filter((p) => (p.w.seen ?? 0) > last).length,
  } : null
  const notes = hints(f)
  return (
    <>
      <section className="ad-top">
        <div>
          <h2>{online ? `${many(online, 'person', 'people')} playing now` : 'Nobody’s playing right now'}</h2>
          <p>{since ? since.here ? `${many(since.here, 'player')} came by since you last looked (${ago(last, f.now)}). ${since.people ? `${num(since.people)} of them new.` : 'Nobody new.'}` : `Nobody has come by since you last looked (${ago(last, f.now)}).` : 'Next time, this will say what happened while you were away.'}</p>
        </div>
        <span aria-hidden="true"><PaperFigure who={PAPER.queen} mood={online ? 'win' : 'wait'} plain /></span>
      </section>
      <div className="ad-tiles">
        <Tile tone="yellow" label="Matches today" value={num(today)} note={`${num(yesterday)} yesterday`} onClick={() => go('games')} />
        <Tile tone="blue" label="Here today" value={num(f.activeToday.length)} note="in the last 24 hours" onClick={() => go('players', 'today')} />
        <Tile tone="green" label="Here this week" value={num(f.activeWeek.length)} note={`of ${num(f.players.filter((p) => p.played).length)} who’ve played`} onClick={() => go('players', 'week')} />
        <Tile tone="pink" label="New this week" value={num(f.newWeek.length)} note={`${num(f.newWeek.filter((p) => p.played).length)} finished a match`} onClick={() => go('players', 'new')} />
      </div>
      <Sec title="Worth a look">
        {notes.length ? <ul className="ad-hints">{notes.map((h) => <li key={h.id}><button type="button" onClick={() => go(h.tab as Tab, h.filter)}><span><b>{h.text}</b><small>{h.why}</small></span><ArrowLeft /></button></li>)}</ul> : <p className="ad-none">Nothing needs you today.</p>}
      </Sec>
      <Sec title={f.live.length && !f.playing.length ? 'Waiting to start' : 'Playing now'} note={f.playing.length && waiting > 0 ? `${many(waiting, 'more room is', 'more rooms are')} waiting for somebody to join.` : undefined}>
        {f.live.length ? <ul className="ad-rows">{(every ? f.live : f.live.slice(0, few)).map((r) => <Room key={r.game + r.code} r={r} f={f} open={open} />)}</ul> : <p className="ad-none">Online rooms show up here the moment they start. Matches against Ops don’t use a room.</p>}
        {f.live.length > few && <button type="button" className="lb-soft ad-wide" onClick={() => setEvery(!every)}>{every ? 'Show fewer' : `Show all ${f.live.length}`}</button>}
      </Sec>
      <Sec title="New players"><Days days={f.newDays} what={(n) => many(n, 'new player')} /></Sec>
    </>
  )
}

/* ── Players ── */

function Players({ f, open, gift, filter, setFilter }: TabProps & { filter: FilterId; setFilter: (v: FilterId) => void }) {
  const [q, setQ] = useState('')
  const [sort, setSort] = useState<SortId>('seen')
  const [upTo, setUpTo] = useState(PAGE)
  useEffect(() => setUpTo(PAGE), [q, sort, filter])
  // looking somebody up looks through everyone, whatever the list is showing
  const list = useMemo(() => (q.trim() ? search(f.players, q) : f.players.filter((p) => FILTERS[filter].keep(p, f.now))).sort(SORTS[sort].by), [f, q, filter, sort])
  const saveList = () => {
    const url = URL.createObjectURL(new Blob(['\ufeff', csv(list)], { type: 'text/csv' }))
    Object.assign(document.createElement('a'), { href: url, download: `lash-vs-seven-players-${dayOf(f.now)}.csv` }).click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  const note = (p: Player) => {
    const here = `Here ${ago(p.w.seen, f.now)}`
    if (sort === 'matches') return `${many(p.matches.length, 'match', 'matches')} in three days`
    if (sort === 'owned') return `Owns ${many(p.owned.length, 'thing')}`
    if (sort === 'hills') return p.climb ? (p.climb.champ ? 'Paper Hills champion' : `Hill ${p.climb.at}`) : 'Not on Paper Hills'
    if (sort === 'newest') return `First here ${ago(p.w.first, f.now)}`
    return here
  }
  return (
    <>
      <div className="ad-find">
        <input type="search" aria-label="Find a player" placeholder="Name or code" value={q} onChange={(e) => setQ(e.target.value)} />
        <label><span>Show</span><select value={filter} disabled={!!q.trim()} onChange={(e) => setFilter(e.target.value as FilterId)}>{Object.entries(FILTERS).map(([id, x]) => <option key={id} value={id}>{x.label}</option>)}</select></label>
        <label><span>Sort</span><select value={sort} onChange={(e) => setSort(e.target.value as SortId)}>{Object.entries(SORTS).map(([id, x]) => <option key={id} value={id}>{x.label}</option>)}</select></label>
      </div>
      <div className="ad-list">
        <header>
          <h2>{many(list.length, 'player')}</h2>
          {list.length > 0 && <span><button type="button" className="lb-soft" onClick={saveList}>Save list</button><button type="button" className="lb-soft" onClick={() => gift(list)}>{list.length === 1 ? 'Send a gift' : 'Gift them all'}</button></span>}
        </header>
        {list.length ? <ul className="ad-rows">{list.slice(0, upTo).map((p) => <PlayerRow key={p.uid} p={p} note={note(p)} value={<ChipsOf n={p.chips} />} onClick={() => open(p)} />)}</ul> : <p className="ad-none">{q ? 'Nobody by that name or code. The code is under a player’s chips on their Shop page.' : 'Nobody here right now.'}</p>}
        {list.length > upTo && <button type="button" className="lb-soft ad-wide" onClick={() => setUpTo(upTo + PAGE)}>Show {Math.min(PAGE, list.length - upTo)} more</button>}
      </div>
      <Sec title="Do they come back?" note="Everyone new in each week, and how many were here again at least a day later.">
        <ul className="ad-back-again">
          {f.cohorts.map((c) => (
            <li key={c.back}>
              <span>{c.back === 0 ? 'This week' : c.back === 1 ? 'Last week' : `${c.back} weeks ago`}</span>
              <span className="ad-bars__track"><i style={{ width: `${c.came ? (c.again / c.came) * 100 : 0}%` }} /></span>
              <b>{c.came ? `${c.again} of ${c.came}` : 'Nobody new'}</b>
            </li>
          ))}
        </ul>
        <p className="ad-fine">This week’s will still grow: some only came today.</p>
      </Sec>
    </>
  )
}

/* ── Games ── */

function Games({ f, open }: TabProps) {
  const [day, setDay] = useState<'today' | 'yesterday'>(f.matches.today.length ? 'today' : 'yesterday')
  const [every, setEvery] = useState(false)
  const rows = [...f.games].sort((a, b) => b[day] - a[day] || a.name.localeCompare(b.name))
  const played = rows.filter((g) => g[day] > 0)
  const quiet = f.games.filter((g) => !g.today && !g.yesterday).map((g) => g.name)
  const friends = f.matches[day].filter((m) => !m.ops).length
  const early = f.games.filter((g) => g.early > 0).sort((a, b) => b.early / b.rooms - a.early / a.rooms || b.rooms - a.rooms)
  const floors = floorsFor(f.season)
  const champs = f.climbers.filter((p) => p.climb!.champ).length
  const hills = [
    ...floors.map((x) => ({ key: String(x.n), n: f.climbers.filter((p) => p.climb!.at === x.n && !p.climb!.champ).length, label: `Hill ${x.n}`, note: `${x.n === TOP ? 'Ops' : x.guardianName}, ${x.gameName}`, art: <Face look={x.guardian} size={36} /> })),
  ].reverse()
  const climbers = every ? f.climbers : f.climbers.slice(0, 6)
  return (
    <>
      <Sec title="What they play" side={<Pick label="Day" value={day} all={[{ id: 'today', name: 'Today' }, { id: 'yesterday', name: 'Yesterday' }]} onPick={setDay} />} note={`${many(f.matches[day].length, 'match', 'matches')}: ${num(friends)} with friends, ${num(f.matches[day].length - friends)} won against Ops. Losing to Ops and playing on one phone aren’t counted.`}>
        <Bars rows={played.map((g) => ({ key: g.slug, label: g.name, n: g[day], note: g.live ? `${g.live} on now` : undefined, art: <GameIcon slug={g.slug} /> }))} empty="No matches yet." />
        {quiet.length > 0 && <p className="ad-fine">Nobody finished a match today or yesterday in {quiet.join(', ')}.</p>}
      </Sec>
      <div className="ad-two">
        <Sec title="Left early" note="Rooms in the last day where somebody left or lost connection.">
          {early.length ? <ul className="ad-pairs">{early.slice(0, 6).map((g) => <li key={g.slug}><GameIcon slug={g.slug} /><span>{g.name}</span><b>{g.early} of {g.rooms}</b></li>)}</ul> : <p className="ad-none">Nobody walked out in the last day.</p>}
        </Sec>
        <Sec title="Busiest rivals" note="Most matches together, today and yesterday.">
          {f.pairs.length ? <ul className="ad-pairs">{f.pairs.slice(0, 6).map((p) => <li key={p.a + p.b}><span>{f.nameOf(p.a)} and {f.nameOf(p.b)}<small>{[...p.games].map(gameName).join(', ')}</small></span><b>{p.n}</b></li>)}</ul> : <p className="ad-none">No matches between friends yet.</p>}
        </Sec>
      </div>
      <Sec title="This week’s missions" note={`${many(f.onMissions, 'player')} on them. The bars are how many collected each one.`}>
        <Bars rows={f.missions.map((m) => ({ key: m.id, label: m.name, note: `${m.blurb}, ${m.pays} chips`, n: m.got }))} />
      </Sec>
      <Sec title={`Paper Hills in ${seasonName(f.season)}`} note={`${many(f.climbers.length, 'climber')}, ${many(champs, 'champion')}, ${f.climbers.filter((p) => p.climb!.hearts < HEARTS).length} missing a heart. ${many(seasonDaysLeft(f.season, f.now), 'day')} left.`}>
        <Bars rows={hills} />
        {f.climbers.length > 0 && <ul className="ad-rows ad-gap">{climbers.map((p) => <PlayerRow key={p.uid} p={p} note={p.climb!.champ ? 'Champion' : `Hill ${p.climb!.at}, highest ${p.climb!.best}`} value={<Hearts n={p.climb!.hearts} size={15} />} onClick={() => open(p)} />)}</ul>}
        {f.climbers.length > 6 && <button type="button" className="lb-soft ad-wide" onClick={() => setEvery(!every)}>{every ? 'Show fewer' : `Show all ${f.climbers.length}`}</button>}
      </Sec>
    </>
  )
}

/* ── Shop ── */

const SHELVES: { id: Shelf; name: string }[] = [{ id: 'Characters', name: 'Crew' }, { id: 'Clothes', name: 'Clothes' }, { id: 'Throws', name: 'Throws' }, { id: 'Stickers', name: 'Stickers' }, { id: 'Wins', name: 'Wins' }, { id: 'Flair', name: 'Flair' }]

function ShopTab({ f, open, go }: TabProps) {
  const [shelf, setShelf] = useState<Shelf>('Characters')
  const things = f.things.filter((t) => t.shelf === shelf).sort((a, b) => b.owners - a.owners || a.price - b.price)
  const buyers = f.players.filter((p) => p.owned.length).length
  const played = f.players.filter((p) => p.played)
  const best = [...f.things].filter((t) => !t.prize).sort((a, b) => b.owners - a.owners)[0]
  const rich = [...f.players].filter((p) => p.chips > 0).sort(SORTS.chips.by).slice(0, 8)
  return (
    <>
      <div className="ad-tiles">
        <Tile tone="yellow" label="Chips in pockets" value={num(f.chips)} note={`about ${num(played.length ? Math.round(f.chips / played.length) : 0)} each`} />
        <Tile tone="green" label="Worth of what they own" value={num(f.worth)} note="in chips, gifts included" />
        <Tile tone="blue" label="Own something" value={num(buyers)} note={`of ${num(played.length)} who’ve played`} />
        <Tile tone="pink" label="Favourite" value={<span className="ad-tile__name">{best?.owners ? best.name : 'None yet'}</span>} note={best?.owners ? `${many(best.owners, 'player')} own it` : undefined} />
      </div>
      <Sec title="What sells">
        <Pick label="Shelf" value={shelf} all={SHELVES} onPick={setShelf} />
        <Bars rows={things.map((t) => ({ key: t.id, n: t.owners, label: t.name, note: t.prize ? 'Won, never sold' : `${t.price} chips`, art: <ThingArt id={t.id} size={34} /> }))} />
      </Sec>
      <Sec title="Most chips" side={<button type="button" className="lb-soft" onClick={() => go('players', 'savers')}>Never bought</button>}>
        <ul className="ad-rows">{rich.map((p) => <PlayerRow key={p.uid} p={p} note={p.owned.length ? `Owns ${many(p.owned.length, 'thing')}` : 'Owns nothing yet'} value={<ChipsOf n={p.chips} />} onClick={() => open(p)} />)}</ul>
      </Sec>
    </>
  )
}

/* ── Gifts ── */

function Gifts({ f, open, gift }: TabProps) {
  const [q, setQ] = useState('')
  const [upTo, setUpTo] = useState(20)
  const found = q.trim() ? search(f.players, q).sort(SORTS.seen.by).slice(0, 5) : []
  const opened = f.gifts.filter((g) => g.seen).length
  return (
    <>
      <section className="ad-top ad-top--gift">
        <div>
          <h2>Send a gift</h2>
          <p>Ask for the code under their chips on the Shop page, or search by name.</p>
          <input type="search" aria-label="Who is it for?" placeholder="Name or code" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <span aria-hidden="true"><PaperFigure who={PAPER.trotro} mood="hello" plain /></span>
      </section>
      {q.trim() && (found.length ? <ul className="ad-rows">{found.map((p) => <PlayerRow key={p.uid} p={p} note={`Code ${p.code}, here ${ago(p.w.seen, f.now)}`} value="Send" onClick={() => gift([p])} />)}</ul> : <p className="ad-none">Nobody by that name or code.</p>)}
      <Sec title="Sent" note={f.gifts.length ? `${many(f.gifts.length, 'gift')}, ${num(f.gifts.reduce((s, g) => s + g.n, 0))} chips in all. ${num(opened)} opened.` : undefined}>
        {f.gifts.length ? (
          <ul className="ad-rows">
            {f.gifts.slice(0, upTo).map((g) => {
              const item = giftItem(g.id)
              return (
                <li key={g.player.uid + g.id}>
                  <button type="button" className="ad-row ad-row--tall" onClick={() => open(g.player)}>
                    <Face look={g.player.look} wear={g.player.wear} />
                    <span className="ad-row__text"><b>{g.player.label}</b>{g.msg && <span>{g.msg}</span>}<small>{ago(g.at, f.now)}, {g.seen ? 'opened' : 'not opened yet'}</small></span>
                    <span className="ad-row__end"><ChipsOf n={g.n} />{item && <small>{thingOf(item)?.name}</small>}</span>
                  </button>
                </li>
              )
            })}
          </ul>
        ) : <p className="ad-none">You haven’t sent any yet.</p>}
        {f.gifts.length > upTo && <button type="button" className="lb-soft ad-wide" onClick={() => setUpTo(upTo + 20)}>Show more</button>}
      </Sec>
    </>
  )
}
