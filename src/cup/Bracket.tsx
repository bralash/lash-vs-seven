import type { CSSProperties } from 'react'
import { PAPER } from '../components/crew/paper'
import { PaperHead } from '../components/crew/paper/kit'
import { Trophy } from './art'
import { bracket, isOps, roundName, scoreOf, type Cup, type Pitch, type Place, type Who } from './logic'
import { faceOf } from './people'

/** The whole cup on one sheet: first matches on the left, the final and the trophy on the right. */
export function Bracket({ cup, me, pitches, shown = 99, onWatch }: { cup: Cup; me: string; pitches: Record<string, Pitch | null>; /** during the draw: how many names are out */ shown?: number; onWatch?: (p: Place) => void }) {
  const rounds = bracket(cup)
  return (
    <div className={`cup-tree cup-tree--${rounds.length}`} style={{ '--rounds': rounds.length } as CSSProperties}>
      {rounds.map((places, r) => (
        <section key={r} className="cup-round" aria-label={`${roundName(r, rounds.length)}s`}>
          <h2>{roundName(r, rounds.length)}{r < rounds.length - 1 ? 's' : ''}</h2>
          <div className="cup-round__ties">
            {r === rounds.length - 1 && <Trophy />}
            {places.map((p) => (
              <div key={p.id} className="cup-cell">
                <TieBox cup={cup} place={p} me={me} pitch={p.tie?.room ? pitches[p.tie.room] : undefined} shown={r === 0 ? shown - p.i * 2 : shown} onWatch={onWatch} />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  )
}

function TieBox({ cup, place, me, pitch, shown, onWatch }: { cup: Cup; place: Place; me: string; pitch?: Pitch | null; shown: number; onWatch?: (p: Place) => void }) {
  const { tie, pair } = place
  const live = !!tie && !tie.w && pitch?.status === 'playing'
  // through without a goal scored: a tick says more than 0–0
  const walked = !!tie?.w && !(tie.s?.[0] || tie.s?.[1])
  const score = walked ? undefined : tie?.w ? tie.s : live ? scoreOf(tie, pitch) : undefined
  const mine = !!tie && !tie.w && pair.includes(me) && shown > pair.indexOf(me)
  const canWatch = live && !mine && onWatch
  const body = pair.map((id, k) => <Name key={k} cup={cup} id={shown > k ? id : null} me={me} score={score?.[k]} won={tie?.w ? tie.w === id : undefined} tick={walked && tie?.w === id} />)
  const cls = `cup-tie${live ? ' cup-tie--live' : ''}${mine ? ' cup-tie--mine' : ''}`
  if (canWatch) {
    return (
      <button type="button" className={cls} onClick={() => onWatch(place)} aria-label={`Watch ${faceOf(cup, tie.a).name} against ${faceOf(cup, tie.b).name}, ${score?.join('–')}`}>
        {body}
        <em>Watch</em>
      </button>
    )
  }
  return (
    <div className={cls}>
      {body}
      {live && <em>live</em>}
    </div>
  )
}

function Name({ cup, id, me, score, won, tick }: { cup: Cup; id: Who | null; me: string; score?: number; won?: boolean; tick?: boolean }) {
  if (!id) return <span className="cup-name cup-name--empty"><i aria-hidden="true" /><b aria-label="Not known yet">?</b></span>
  const f = faceOf(cup, id)
  return (
    <span className={`cup-name${won === true ? ' cup-name--won' : won === false ? ' cup-name--out' : ''}${id === me ? ' cup-name--me' : ''}${!isOps(id) && !cup.players?.[id]?.online && won === undefined ? ' cup-name--away' : ''}`}>
      <PaperHead who={PAPER[f.look]} wear={f.wear} mood={won === false ? 'lose' : 'idle'} size={28} />
      <b>{id === me ? 'You' : f.name}</b>
      {score !== undefined && <u>{score}</u>}
      {tick && <svg className="cup-tick" viewBox="0 0 16 16" role="img" aria-label="went through without a match"><path d="M3 8.500l3.500 3.500L13 4.500" /></svg>}
    </span>
  )
}
