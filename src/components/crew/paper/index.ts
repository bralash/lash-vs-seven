import type { OpsStyle } from '../../OpsFace'
import type { PaperCharacter } from './kit'
import { ADDO, ANANSOPS, TROTROPS, YAA } from './ghana'
import { BATOPS, GHOPS, SPIDOPS, THANOPS } from './heroes'
import { OPS } from './ops'
import { GOAT } from './pitch'
import { BOT, CYCLOPS, DIE, OPSTIMUS } from './robots'
import { HULKOPS, KRATOPS } from './warriors'

/** everyone, by the look the rest of the game knows them by */
export const PAPER: Record<OpsStyle, PaperCharacter> = {
  screen: OPS, bot: BOT, cyclops: CYCLOPS, die: DIE, prime: OPSTIMUS, warrior: KRATOPS, titan: THANOPS, spider: SPIDOPS,
  brute: HULKOPS, ghost: GHOPS, anansi: ANANSOPS, trotro: TROTROPS, bat: BATOPS, queen: YAA, addo: ADDO, goat: GOAT,
}
/** the ones players can wear, in the order the shop shows them */
export const PAPER_CREW: PaperCharacter[] = [BOT, CYCLOPS, DIE, OPSTIMUS, KRATOPS, THANOPS, SPIDOPS, HULKOPS, GHOPS, ANANSOPS, TROTROPS, BATOPS, YAA, ADDO, GOAT]
