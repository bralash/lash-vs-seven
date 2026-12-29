import { get, onValue, ref, remove } from 'firebase/database'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { gameBySlug, type GameMeta } from '../../games/registry'
import { db, playerId, signIn } from '../../lib/firebase'
import { useSound } from '../../lib/sound'
import type { LiveMatch } from '../../lobby/device'
import { roomPath, seatedPlayers, type Room } from '../../lobby/rooms'
import { GameIcon } from './icons'

interface Going {
  game: GameMeta
  to: string
  who: string
  cup: boolean
}
const DAY = 86_400_000

/** The match, if it's still on and still has me in it. 'gone' once it never will be again. */
async function check(code: string, m: LiveMatch): Promise<Going | 'gone' | null> {
  const game = gameBySlug(m.g)
  const room = (await get(ref(db, roomPath(m.g, code)))).val() as Room | null
  const me = playerId()
  if (game?.status !== 'live' || !room?.players?.[me] || room.out?.[me] || (room.status !== 'playing' && room.status !== 'waiting') || Date.now() - m.at > DAY) return 'gone'
  const others = seatedPlayers(room).filter((p) => p && p.id !== me)
  // everybody's closed it: nothing to go back to, unless they come back
  if (others.length && !others.some((p) => p!.online)) return null
  return { game, to: m.c ? `/pekacup?room=${m.c}` : `/${m.g}?room=${code}`, who: others.map((p) => p!.name).join(' & '), cup: !!m.c }
}

/** A match of yours that's on now, here or on your other device: one tap back into it. */
export function CarryOn() {
  const [going, setGoing] = useState<Going | null>(null)
  const { play } = useSound()
  useEffect(() => {
    let alive = true
    let list: [string, LiveMatch][] = []
    let run = 0
    const look = async () => {
      const mine = ++run
      let found: Going | null = null
      for (const [code, m] of list) {
        const is = await check(code, m).catch(() => null)
        if (is === 'gone') remove(ref(db, `kept/${playerId()}/live/${code}`)).catch(() => {})
        else if (is) {
          found = is
          break
        }
      }
      if (alive && mine === run) setGoing(found)
    }
    let stop = () => {}
    signIn()
      .then((id) => {
        if (!alive) return
        stop = onValue(ref(db, `kept/${id}/live`), (s) => {
          list = Object.entries((s.val() as Record<string, LiveMatch> | null) ?? {}).sort((a, b) => b[1].at - a[1].at)
          look()
        }, () => {})
      })
      .catch(() => {})
    const t = setInterval(() => list.length && document.visibilityState === 'visible' && look(), 15_000)
    return () => {
      alive = false
      stop()
      clearInterval(t)
    }
  }, [])
  if (!going) return null
  return (
    <Link to={going.to} className="home-carry" onClick={() => play('tap')}>
      <GameIcon slug={going.game.slug} />
      <span>
        <b>Carry on</b>
        <small>{going.cup ? 'Your Peka Cup match' : going.game.name}{going.who && ` with ${going.who}`}</small>
      </span>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" /></svg>
    </Link>
  )
}
