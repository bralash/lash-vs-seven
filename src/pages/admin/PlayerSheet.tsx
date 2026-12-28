import { useState } from 'react'
import { PAPER } from '../../components/crew/paper'
import { PaperFigure } from '../../components/crew/paper/kit'
import { giftItem } from '../../components/GiftCard'
import { ThingArt, thingOf } from '../../match/things'
import { floorsFor, TOP } from '../../tower/floors'
import { Hearts } from '../../tower/TowerSheet'
import { GameIcon } from '../home/icons'
import { ago, dayOf, gameName, many, midnight, namesakes, num, worthOf, type Facts, type Player } from './data'
import { backdrop, Face, Sheet } from './parts'

const date = (t?: number) => (t ? new Date(t).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : 'Not known')

/** Everything about one player. */
export function PlayerSheet({ p, f, onOpen, onClose, onGift }: { p: Player; f: Facts; onOpen: (p: Player) => void; onClose: () => void; onGift: () => void }) {
  const [copied, setCopied] = useState(false)
  const today = dayOf(f.now)
  const yesterday = dayOf(midnight(f.now, 1))
  const byGame = Object.values(p.matches.reduce<Record<string, { game: string; n: number; won: number; ops: number }>>((all, m) => {
    const g = (all[m.game] ??= { game: m.game, n: 0, won: 0, ops: 0 })
    g.n++
    if (m.won) g.won++
    if (m.ops) g.ops++
    return all
  }, {})).sort((a, b) => b.n - a.n)
  const rivals = Object.entries(p.matches.reduce<Record<string, number>>((all, m) => {
    // a room of three or four is written as everybody in it
    for (const id of m.rival?.startsWith('group:') ? m.rival.slice(6).split('|') : m.rival ? [m.rival] : []) if (id !== p.uid) all[id] = (all[id] ?? 0) + 1
    return all
  }, {})).sort((a, b) => b[1] - a[1]).slice(0, 5)
  const gifts = f.gifts.filter((g) => g.player.uid === p.uid)
  const floor = p.climb && floorsFor(f.season)[p.climb.at - 1]
  const room = f.live.find((r) => r.who.some((x) => x.uid === p.uid && x.online))
  const alike = namesakes(f, p)
  const count = (day: string) => p.matches.filter((m) => m.day === day).length

  return (
    <Sheet title={p.label} onClose={onClose}>
      <header className="ad-who" style={{ background: backdrop(p.look) }}>
        <div>
          <h2>{p.label}</h2>
          <p>{room ? `${room.room.status === 'playing' ? 'Playing' : 'Waiting in'} ${gameName(room.game)} now` : `Here ${ago(p.w.seen, f.now)}`}</p>
          <button type="button" className="ad-code" onClick={() => navigator.clipboard?.writeText(p.code).then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500) }, () => {})}>{copied ? 'Copied' : p.code}</button>
        </div>
        <span aria-hidden="true"><PaperFigure who={PAPER[p.look]} wear={p.wear} plain still /></span>
      </header>
      <button type="button" className="soft-go ad-wide" onClick={onGift}>Send a gift</button>
      <dl className="ad-facts">
        <div><dt>Chips</dt><dd>{num(p.chips)}</dd></div>
        <div><dt>Matches today</dt><dd>{count(today)}</dd></div>
        <div><dt>Yesterday</dt><dd>{count(yesterday)}</dd></div>
        <div><dt>First here</dt><dd className="ad-facts__small">{date(p.w.first)}</dd></div>
      </dl>
      <section><h3>Devices</h3>
        {p.google
          ? <p>Signed in with Google. {p.was.length ? <>{p.was.length === 1 ? 'One more device has' : `${p.was.length} more devices have`} joined, and used to be {p.was.map((w, i) => <span key={w.code}>{i > 0 && (i === p.was.length - 1 ? ' and ' : ', ')}<b>{w.code}</b></span>)}.</> : 'No other device has joined yet.'}</p>
          : <p>Not signed in, so this is one browser on one device.</p>}
      </section>
      {alike.length > 0 && (
        <section><h3>Also called {p.label}</h3>
          <p>Could be the same person in a browser where they haven’t signed in, or somebody else. Signing in there with the same Google account makes them one.</p>
          <ul className="ad-rows ad-alike">{alike.slice(0, 6).map((q) => <li key={q.uid}><button type="button" className="ad-row" onClick={() => onOpen(q)}><Face look={q.look} wear={q.wear} /><span className="ad-row__text"><b>{q.code}</b><small>Here {ago(q.w.seen, f.now)}{q.google && ', signed in'}</small></span><span className="ad-row__end">{num(q.chips)}</span></button></li>)}</ul>
          {alike.length > 6 && <p>And {alike.length - 6} more: search the name in Players.</p>}
        </section>
      )}
      {byGame.length > 0 && (
        <section><h3>Played in the last three days</h3>
          <ul className="ad-mini">{byGame.map((g) => <li key={g.game}><GameIcon slug={g.game} /><span><b>{gameName(g.game)}</b><small>Won {g.won} of {g.n}{g.ops > 0 && `, ${g.ops} against Ops`}</small></span></li>)}</ul>
        </section>
      )}
      {rivals.length > 0 && <section><h3>Plays with</h3><p>{rivals.map(([id, n]) => `${f.nameOf(id)} (${n})`).join(', ')}</p></section>}
      {p.climb && floor && (
        <section><h3>Paper Hills</h3><p className="ad-line">{p.climb.champ ? 'Champion this season' : <>Hill {floor.n}, against {floor.n === TOP ? 'Ops' : floor.guardianName} <Hearts n={p.climb.hearts} size={15} /></>}</p></section>
      )}
      <section><h3>Owns{p.owned.length > 0 && ` ${many(p.owned.length, 'thing')}, worth ${num(worthOf(p.owned))} chips`}</h3>
        {p.owned.length ? <ul className="ad-things">{p.owned.map((id) => <li key={id}><span><ThingArt id={id} size={38} /></span>{thingOf(id)?.name ?? id}</li>)}</ul> : <p>Nothing from the shop yet.</p>}
      </section>
      {gifts.length > 0 && (
        <section><h3>Gifts from you</h3>
          <ul className="ad-notes">{gifts.map((g) => <li key={g.id}><b>{num(g.n)} chips{giftItem(g.id) && ` and ${thingOf(giftItem(g.id)!)?.name}`}</b> {g.msg && `“${g.msg}”`}<small>{ago(g.at, f.now)}, {g.seen ? 'opened' : 'not opened yet'}</small></li>)}</ul>
        </section>
      )}
    </Sheet>
  )
}
