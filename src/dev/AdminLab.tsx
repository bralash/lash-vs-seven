import { goOffline } from 'firebase/database'
import { useState } from 'react'
import { ArrowLeft } from '../components/Icons'
import { TopBar } from '../components/TopBar'
import { CREW_STYLES } from '../components/OpsFace'
import { GAMES } from '../games/registry'
import { db } from '../lib/firebase'
import { missionsFor, weekOf } from '../match/missions'
import { THINGS } from '../match/things'
import { DAY, dayOf, type Raw } from '../pages/admin/data'
import type { Present } from '../pages/admin/db'
import { AdminView } from '../pages/admin/View'
import { seasonOf } from '../tower/floors'
import '../styles/homepage.css'
import '../styles/admin.css'

/*
 * Dev-only (route: /dev/admin): the admin page with made-up players. ?n=0 for an empty site, ?n=600
 * for a busy one, ?fail for gifts that don't all arrive. Off the live database.
 */
goOffline(db)

const NAMES = ['Ama', 'Kofi', 'Yaw Boateng', 'Efua', 'Kwame', 'Nana Akua Serwaa Bonsu', 'Selorm', 'Abena', 'Kojo', 'Esi', '=SUM(A1)', 'Fiifi', 'Adwoa', 'Mawuli', 'Zainab', 'Papa Kwesi']
function make(n: number): Raw {
  let seed = 7
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const now = Date.now()
  const games = GAMES.filter((g) => g.status === 'live').map((g) => g.slug)
  const wallets: Raw['wallets'] = {}
  const ids = Array.from({ length: n }, (_, i) => `${i.toString(36).padStart(2, '0')}x${Math.floor(rnd() * 1e6).toString(36)}Abcdefghijkl`)
  ids.forEach((id, i) => {
    const first = now - rnd() ** 1.6 * 60 * DAY
    const seen = first + rnd() ** 0.5 * (now - first)
    const visitor = i % 6 === 5
    wallets[id] = {
      chips: visitor ? 0 : Math.floor(rnd() ** 3 * 3000),
      ...(i % 7 === 4 ? {} : { name: NAMES[i % NAMES.length] + (i >= NAMES.length ? ` ${Math.floor(i / NAMES.length) + 1}` : '') }),
      first, seen,
      ...(!visitor && i % 3 === 0 ? { owned: Object.fromEntries(THINGS.filter(() => rnd() < 0.15).map((t) => [t.id, true as const])) } : {}),
      ...(!visitor && i % 4 === 0 ? { tower: { s: seasonOf(now), at: i === 0 ? 10 : 1 + Math.floor(rnd() * 9), hearts: Math.floor(rnd() * 4), best: 10, ...(i === 0 ? { champ: true } : {}) } } : {}),
      ...(!visitor && i % 2 === 0 ? { missions: { w: weekOf(now), got: Object.fromEntries(missionsFor(weekOf(now)).filter(() => rnd() < 0.4).map((m) => [m.id, true as const])) } } : {}),
      ...(i % 9 === 0 ? { gifts: { [`g${i}`]: { n: 100, msg: 'Well played on Paper Hills!', at: now - rnd() * 9 * DAY, ...(i % 2 ? { seen: true as const } : {}) }, ...(i ? {} : { 'i-crown-abc': { n: 50, msg: '', at: now - 1e6 } }) } } : {}),
      paid: {},
    }
  })
  const matches: Raw['matches'] = {}
  for (let i = 0; n > 1 && i < n * 1.5; i++) {
    const g = games[Math.floor(rnd() ** 2 * games.length)]
    const [a, b] = [ids[Math.floor(rnd() ** 2 * n)], ids[Math.floor(rnd() * n)]]
    const d = dayOf(now - Math.floor(rnd() * 3) * DAY)
    if (a === b || i % 4 === 0) wallets[a].paid![`${g}:ops:${i}:1`] = { d, t: 5, w: true }
    else {
      wallets[a].paid![`${g}:R${i}:1:1`] = { d, t: 25, r: b, w: true }
      wallets[b].paid![`${g}:R${i}:1:1`] = { d, t: 5, r: a }
      const at = now - rnd() * DAY
      const live = i % 11 === 1
      const p = (id: string, seat: number) => ({ name: wallets[id].name ?? 'Guest', seat, online: live, look: CREW_STYLES[(i + seat * 5) % CREW_STYLES.length].id, wear: seat ? 'crown' : '' })
      const status = live ? (i % 2 ? 'playing' : 'waiting') : rnd() < 0.4 ? 'abandoned' : 'playing'
      ;(matches[g] ??= {})[`R${i}`] = { status, createdAt: at, ...(status !== 'waiting' ? { startedAt: live ? now - 4e5 : at } : {}), players: { [a]: p(a, 0), ...(status === 'waiting' ? {} : { [b]: p(b, 1) }) } }
    }
  }
  // three devices that joined the second player: one is still in rooms and in other people's matches under its old id
  const joined: NonNullable<Raw['joined']> = {}
  if (n > 9) {
    const me = ids[1]
    for (const old of [ids[2], ids[3]]) {
      joined[old] = { to: me, at: now - 1e6, done: true }
      wallets[me] = { ...wallets[me], chips: (wallets[me].chips ?? 0) + (wallets[old].chips ?? 0), paid: { ...wallets[old].paid, ...wallets[me].paid } }
      delete wallets[old]
    }
    joined[ids[4]] = { to: me, at: now } // started, and stopped
    wallets[ids[6]].google = true
    for (const k of [7, 8]) wallets[ids[k]].name = wallets[me].name
  }
  return { wallets, matches, joined }
}

const q = new URLSearchParams(location.search)
const start = make(Number(q.get('n') ?? 60))
const fail = q.has('fail')

export default function AdminLab() {
  const [raw, setRaw] = useState(start)
  let sent = 0
  const give = async (uid: string, { n, msg, item }: Present) => {
    await new Promise((ok) => setTimeout(ok, 60))
    if (fail && ++sent % 3 === 0) throw new Error('No connection')
    setRaw((r) => {
      const w = r.wallets[uid]
      return { ...r, wallets: { ...r.wallets, [uid]: { ...w, chips: (w.chips ?? 0) + n, ...(item ? { owned: { ...w.owned, [item]: true } } : {}), gifts: { ...w.gifts, [item ? `i-${item}-${Date.now()}` : `g${Date.now()}`]: { n, msg, at: Date.now() } } } } }
    })
  }
  return (
    <div className="page home">
      <TopBar left={<><a href="/" className="icon-btn" aria-label="All games"><ArrowLeft /></a><h1 className="soft-title">Admin</h1></>} right={<span className="ad-live">Live</span>} />
      <div className="ad"><main><AdminView raw={raw} give={give} /></main></div>
    </div>
  )
}
