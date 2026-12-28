import { useMemo } from 'react'
import { useKept } from '../lib/kept'
import { useSound } from '../lib/sound'
import { Chip } from '../components/Chip'
import { PAPER } from '../components/crew/paper'
import { PaperHead } from '../components/crew/paper/kit'
import { useWear } from '../components/faces/wardrobe'
import { useCrewLook } from '../components/OpsFace'
import { Packet } from '../match/CardFound'
import { CARDS_IN_ALL, foundCount, isWaiting, useCards } from '../match/cards'
import { useChips } from '../match/chips'
import { useDebts } from '../match/stakes'
import { MissionsTile } from './Missions'
import { HillsTile } from './Hills'
import { Slip, Tile } from './home/Tile'
import { rivalsSummary } from './Rivals'
import { stakesSummary } from './Stakes'
import '../styles/home.css'

/*
 * Your rivals and your stakes each get a page of their own; the homepage only shows a tile for each
 * (and only once there's something in it), so the games stay near the top.
 */

/** The homepage tiles: rivals (count + the latest score) and stakes (what's open, a badge when it's your tick). */
export function CornerTiles() {
  const kept = useKept()
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const rivals = useMemo(rivalsSummary, [kept])
  const { me, debts } = useDebts()
  const { play } = useSound()
  const chips = useChips()
  const stakes = me && debts.length ? stakesSummary(me, debts) : null
  const look = useCrewLook()
  const wear = useWear()
  const cards = useCards()
  const found = foundCount(cards)
  const waiting = cards.filter(isWaiting).length
  const tap = () => play('tap')
  return (
    <nav className="corner" aria-label="Your chips, missions, cards, Paper Hills, rivals and stakes">
      {chips !== null && (
        <Tile to="/shop" kind="chips" title={chips.toLocaleString()} line={chips ? 'Chips' : 'Win chips'} label={`${chips} chips. Open the shop`} onTap={tap}
          art={<><Chip v={5} size={34} /><Chip v={100} size={34} /><Chip v={25} size={34} /></>} />
      )}
      <MissionsTile onTap={tap} />
      <Tile to="/cards" kind="cards" title="Cards" line={waiting ? 'Open!' : `${found} of ${CARDS_IN_ALL}`} call={waiting} label={`Cards: ${found} of ${CARDS_IN_ALL} found${waiting ? `. ${waiting} to open` : ''}`} onTap={tap} art={<><Packet /><Packet /></>} />
      {rivals && (
        <Tile to="/rivals" kind="rivals" title="Rivals" line={rivals.latest} label={`Rivals: ${rivals.count}. Latest: ${rivals.latest}`} onTap={tap}
          art={<><PaperHead who={PAPER[look === 'warrior' ? 'brute' : 'warrior']} mood="angry" size={44} /><PaperHead who={PAPER[look ?? 'bot']} wear={look ? wear : undefined} mood="smug" size={50} /></>} />
      )}
      {stakes && <Tile to="/stakes" kind="stakes" title="Stakes" line={stakes.line} call={stakes.waiting} label={`Stakes: ${stakes.line}${stakes.waiting ? `. ${stakes.waiting} waiting on you` : ''}`} onTap={tap} art={<Slip />} />}
      <HillsTile onTap={tap} />
    </nav>
  )
}
