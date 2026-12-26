import { PAPER } from '../../components/crew/paper'
import { PaperHead } from '../../components/crew/paper/kit'
import type { Seat } from '../../lobby/rooms'
import { useCardFace } from '../../match/useCardFace'
import type { Seated } from '../../match/types'
import { BOXES, PEERS, colOf, rowOf } from './engine'

export type Owner = Seat | -1

export interface BoardProps {
  /** the clues ('.' where a number goes) */
  puzzle: string
  /** everything on the board: clues, right numbers, finished boxes */
  grid: string
  /** who wrote each square, for its colour (-1: a clue, or nobody yet) */
  by: Owner[]
  /** who finished each box */
  owner: Owner[]
  seats: [Seated | null, Seated | null]
  /** a race: how many squares the other player has right in each box */
  rival?: { p: Seated | null; got: number[] }
  /** pencil marks per square, as bitmasks (bit d = digit d) */
  notes?: number[]
  selected?: number
  /** the number picked up, 0 for none */
  held?: number
  /** squares to shake: a wrong number, or the one already there that's in its way */
  shake?: { at: number[]; digit: string; n: number }
  /** only to look at, on the results */
  small?: boolean
  onTap?: (i: number) => void
}

/** Nine sheets of paper, one a box. A finished one turns over in the colour of whoever finished it. */
export function SudokuBoard({ puzzle, grid, by, owner, seats, rival, notes, selected = -1, held = 0, shake, small, onTap }: BoardProps) {
  const lit = held ? String(held) : selected >= 0 && grid[selected] !== '.' ? grid[selected] : ''
  const near = new Set(selected >= 0 && !held ? PEERS[selected] : [])
  return (
    <div className={`su-board${small ? ' su-board--small' : ''}`} role={small ? 'img' : 'grid'} aria-label={small ? 'The finished boxes' : 'Sudoku grid'}>
      {BOXES.map((cells, b) => {
        const who = owner[b]
        const need = cells.filter((i) => puzzle[i] === '.').length
        const got = rival?.got[b] ?? 0
        return (
          <div key={b} className={`su-box${who !== -1 ? ` su-box--${who}` : ''}`}>
            <div className="su-sheet">
              {cells.map((i) => {
                const v = grid[i]
                const wrong = !!shake?.at.includes(i)
                const cls = [
                  'su-cell',
                  puzzle[i] !== '.' ? 'su-cell--clue' : v !== '.' ? `su-cell--by${by[i]}` : '',
                  i === selected ? 'su-cell--sel' : near.has(i) ? 'su-cell--near' : '',
                  v !== '.' && v === lit && i !== selected ? 'su-cell--same' : '',
                ].filter(Boolean).join(' ')
                return (
                  <button key={i} type="button" className={cls} data-i={i} disabled={small} onClick={() => onTap?.(i)} aria-label={`Row ${rowOf(i) + 1}, column ${colOf(i) + 1}: ${v === '.' ? 'empty' : v}${puzzle[i] !== '.' ? ', clue' : ''}`}>
                    {v !== '.' ? <b key={wrong ? `s${shake!.n}` : 'v'} className={wrong ? 'su-no' : undefined}>{v}</b> : wrong && <b key={shake!.n} className="su-no su-no--gone">{shake!.digit}</b>}
                    {v === '.' && !!notes?.[i] && (
                      <span className="su-notes" aria-hidden="true">
                        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => <i key={d} className={held === d ? 'on' : undefined}>{notes[i] & (1 << d) ? d : ''}</i>)}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
            {who !== -1 && !small && <Stamp key={who} p={seats[who]} />}
            {rival && !small && (
              <span className={`su-pips su-pips--${rival.p?.seat ?? 1}${who === -1 && need - got === 1 ? ' su-pips--near' : ''}`} role="img" aria-label={who === -1 ? `${rival.p?.name ?? 'They'} has ${got} of ${need} here` : ''}>
                {who === -1 && Array.from({ length: need }, (_, k) => <i key={k} className={k < got ? 'on' : undefined} />)}
              </span>
            )}
          </div>
        )
      })}
    </div>
  )
}

/** whoever finished the box pops up over it for a moment */
function Stamp({ p }: { p: Seated | null }) {
  const { look = 'bot', wear } = useCardFace(p, false)
  return <span className="su-stamp" aria-hidden="true"><PaperHead who={PAPER[look]} wear={wear} mood="win" size={74} /></span>
}

interface PadProps {
  /** how many of each digit (1–9) are on the board */
  counts: number[]
  held: number
  pencil: boolean
  /** a wrong number: the keys rest until the bar runs out */
  wait: { from: number; until: number } | null
  onDigit: (d: number) => void
  onPencil: () => void
}

/** The numbers in two rows a thumb can hit, and the pencil. */
export function NumberPad({ counts, held, pencil, wait, onDigit, onPencil }: PadProps) {
  return (
    <div className={`su-pad${pencil ? ' su-pad--pencil' : ''}${wait ? ' su-pad--wait' : ''}`}>
      {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
        const left = 9 - counts[d]
        return (
          <button key={d} type="button" className={`su-key${held === d ? ' su-key--held' : ''}`} disabled={!left} onClick={() => onDigit(d)} aria-pressed={held === d} aria-label={`${d}, ${left ? `${left} left` : 'all placed'}`}>
            <b>{d}</b><small>{left ? `${left} left` : 'done'}</small>
          </button>
        )
      })}
      <button type="button" className="su-key su-key--pencil" onClick={onPencil} aria-pressed={pencil}>
        <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true">
          <path d="M4 20l1.200-5.200L15.500 4.500l4 4L9.200 18.800z" fill="#ffc531" />
          <path d="M15.500 4.500l4 4 1-1a2.100 2.100 0 0 0 0-3l-1-1a2.100 2.100 0 0 0-3 0z" fill="#ff7a4d" />
          <path d="M4 20l1.200-5.200 4 4z" fill="currentColor" />
        </svg>
        <small>Notes{pencil ? ' on' : ''}</small>
      </button>
      {/* drawn from how much is left, so a refresh doesn't start it again */}
      {wait && <span className="su-wait" style={{ transform: `scaleX(${Math.max(0, (wait.until - Date.now()) / (wait.until - wait.from))})` }} />}
    </div>
  )
}
