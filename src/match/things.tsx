import { PAPER } from '../components/crew/paper'
import { PaperHead, PaperTryOn } from '../components/crew/paper/kit'
import { ITEMS } from '../components/faces/wardrobe'
import { CREW_STYLES, type OpsStyle } from '../components/OpsFace'
import { FLAIR, WINS } from './flair'
import { PACKS } from './Reactions'
import { ItemArt, SHOP_THROWS } from './Throws'

/* Everything a wallet can own, in one list, for the pages that only need a name, a price and a picture. */

export type Shelf = 'Characters' | 'Clothes' | 'Throws' | 'Stickers' | 'Wins' | 'Flair'
export interface ShopThing {
  id: string
  name: string
  price: number
  shelf: Shelf
  /** won, never sold */
  prize?: boolean
}

export const THINGS: ShopThing[] = [
  ...CREW_STYLES.filter((s) => s.price).map((s) => ({ id: s.id, name: s.name, price: s.price!, shelf: 'Characters' as const })),
  ...ITEMS.filter((i) => i.price || i.prize).map((i) => ({ id: i.id, name: i.name, price: i.price, shelf: 'Clothes' as const, prize: i.prize })),
  ...SHOP_THROWS.map((t) => ({ id: t.id, name: t.name, price: t.price, shelf: 'Throws' as const })),
  ...PACKS.map((p) => ({ id: p.id, name: p.name, price: p.price, shelf: 'Stickers' as const })),
  ...WINS.map((w) => ({ id: w.id, name: w.name, price: w.price, shelf: 'Wins' as const })),
  ...FLAIR.map((f) => ({ id: f.id, name: f.name, price: f.price, shelf: 'Flair' as const })),
]
const BY_ID = new Map(THINGS.map((t) => [t.id, t]))
export const thingOf = (id: string) => BY_ID.get(id)

export function ThingArt({ id, size = 40 }: { id: string; size?: number }) {
  const thing = thingOf(id)
  if (thing?.shelf === 'Characters') return <PaperHead who={PAPER[id as OpsStyle]} size={size} />
  const wear = ITEMS.find((i) => i.id === id)
  if (wear) return <PaperTryOn who={PAPER.bot} wear={[wear.id]} size={size} />
  const thrown = SHOP_THROWS.find((t) => t.id === id)
  if (thrown) return <ItemArt item={thrown.id} size={size} />
  const pack = PACKS.find((p) => p.id === id)
  if (pack) return <span style={{ fontSize: size * 0.72, lineHeight: 1 }} aria-hidden="true">{pack.icon}</span>
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} aria-hidden="true">
      <path d="M20 3L25 14L37 15L28 23L31 35L20 29L9 35L12 23L3 15L15 14Z" fill="#ffd23f" />
      <path d="M20 3L25 14L37 15L28 23L31 35L20 29Z" fill="#e0a51c" />
    </svg>
  )
}
