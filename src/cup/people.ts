import { asWear, type Wear } from '../components/faces/wardrobe'
import { asCrew, OPS_LOOK, type OpsStyle } from '../components/OpsFace'
import { isOps, type Cup, type Who } from './logic'

export interface Face {
  name: string
  look: OpsStyle
  wear?: Wear
}
const ROBOTS: OpsStyle[] = ['bot', 'cyclops', 'die']

/** Who this is, the same on every phone and in every round. */
export function faceOf(cup: Cup, id: Who): Face {
  if (isOps(id)) return { name: cup.slots?.includes('ops2') ? `Ops ${id.slice(3)}` : 'Ops', look: OPS_LOOK }
  const p = cup.players?.[id]
  const look = asCrew(p?.look)
  return { name: p?.name ?? 'Someone', look: look ?? ROBOTS[(p?.seat ?? 0) % ROBOTS.length], wear: look && p?.wear ? asWear(p.wear) : undefined }
}
