import { BANKS } from '../games/crossword/words'

/** Initials: fine as crossword answers, but nobody would call them words. */
const INITIALS = new Set('CPP NDC NPP UGCC GTP ECG GBC GTV UCC UDS JHS SHS AFCFTA KNUST NSMQ BECE WASSCE'.split(' '))
/** Two words the crossword writes as one. */
const RUN_TOGETHER = new Set('FREESHS GYENYAME TUOZAAFI REDRED TOMBROWN FRUITBAT CHOPBAR'.split(' '))

/** The Ghanaian words (places, food, names, everyday Twi, Ga and Ewe) from the crossword that count as real words in the other word games. */
export const GHANA_WORDS = BANKS.ghana
  .filter(({ word, clue }) => word.length >= 3 && word.length <= 8 && !/\(\d+(,\d+)+\)/.test(clue) && !INITIALS.has(word) && !RUN_TOGETHER.has(word))
  .map((e) => e.word)
