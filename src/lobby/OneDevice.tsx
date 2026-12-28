import { onValue, ref } from 'firebase/database'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { db, playerId } from '../lib/firebase'
import { useSound } from '../lib/sound'
import { handOver, keepLive, PAGE, takeSeat } from './device'
import { Note, Wait } from './parts'
import { roomPath, type Player } from './rooms'

/**
 * Shows a room only on the page that has your seat (device.ts). Anywhere else you're signed in says so, and offers to
 * move it. A seat whose page has gone is taken without asking.
 */
export function OneDevice({ game, code, cup, back, onBack, page, children }: { game: string; code: string; cup?: string; back: string; onBack: () => void; /** nothing round it draws the page */ page?: boolean; children: ReactNode }) {
  const [at, setAt] = useState<'looking' | 'here' | 'there' | 'moved' | 'moving'>('looking')
  const seat = useRef<Player | null>(null)
  const { play } = useSound()
  const alive = useRef(true)

  const move = () => {
    setAt('moving')
    const from = seat.current
    // whatever goes wrong, being let in matters more
    Promise.resolve(from && takeSeat(game, code, from))
      .catch(() => {})
      .then(() => alive.current && setAt('here'))
  }

  useEffect(() => {
    alive.current = true
    let had = false
    let first = true
    const stop = onValue(
      ref(db, `${roomPath(game, code)}/players/${playerId()}`),
      (snap) => {
        const p = snap.val() as Player | null
        seat.current = p
        const opening = first
        first = false
        // no seat: the room itself says why
        if (!p) return setAt('here')
        if (p.dev === PAGE) {
          had = true
          return setAt((s) => (s === 'moving' ? s : 'here'))
        }
        if (had) {
          had = false
          if (p.dev) handOver(code, p.dev)
          return setAt('moved')
        }
        if (opening && !p.dev) {
          // nobody's said yet (we've just sat down): no need to wait for it
          takeSeat(game, code, p).catch(() => {})
          return setAt('here')
        }
        if (opening) return p.online ? setAt('there') : move()
        // the page you'd gone to closed: still yours to take, but by a tap (it may only have locked)
      },
      () => setAt('here'),
    )
    return () => {
      alive.current = false
      stop()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game, code])

  useEffect(() => (at === 'here' && seat.current ? keepLive(game, code, cup) : undefined), [at, game, code, cup])

  if (at === 'here') return children
  const around = (screen: ReactNode) => (page ? <div className="page lobby home">{screen}</div> : screen)
  if (at === 'looking' || at === 'moving') return around(<Wait>{at === 'moving' ? 'One moment…' : `Opening room ${code}…`}</Wait>)
  return around(
    <Note
      title={at === 'moved' ? 'You’re on your other device now' : 'You’re playing this on another device'}
      mood="hello"
      actions={
        <>
          <button type="button" className="soft-go" onClick={() => (play('tap'), move())}>Play here instead</button>
          <button type="button" className="lb-soft lb-soft--big" onClick={() => (play('tap'), onBack())}>{back}</button>
        </>
      }
    >
      <p>{at === 'moved' ? 'The match carries on there. You can bring it back any time.' : 'You can move the match here, cards and all.'}</p>
    </Note>,
  )
}
