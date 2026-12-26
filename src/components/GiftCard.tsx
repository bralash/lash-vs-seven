import type { Ref } from 'react'
import { ThingArt, thingOf } from '../match/things'
import { Chip } from './Chip'
import '../styles/gift.css'

/** The card a gift arrives on. The admin page shows the same one before sending. */
export function GiftCard({ n, msg, item, thanks, button }: { n: number; msg: string; item?: string; thanks?: () => void; button?: Ref<HTMLButtonElement> }) {
  const thing = item ? thingOf(item) : undefined
  return (
    <>
      <p className="gift__from">From Lash vs Seven</p>
      {thing && (
        <div className="gift__thing">
          <span><ThingArt id={thing.id} size={74} /></span>
          <h2>{thing.name}</h2>
          <small>It’s yours. Find it in your Locker.</small>
        </div>
      )}
      <p className={thing ? 'gift__chips gift__chips--also' : 'gift__chips'}>
        <Chip v={n >= 100 ? 100 : n >= 25 ? 25 : 5} size={thing ? 30 : 58} />+{n.toLocaleString('en-GB')} chips
      </p>
      {msg && <p className="gift__msg">{msg}</p>}
      {thanks && <button ref={button} type="button" className="soft-go" onClick={thanks}>Thanks!</button>}
    </>
  )
}

/** A gift's id says what came with the chips from the shop, if anything did: i-<item>-<time>. */
export const giftItem = (id: string) => (id.startsWith('i-') ? id.split('-')[1] : undefined)
