import { useEffect, useRef, useState, type CSSProperties } from 'react'
import { colours, layout, squares, type Dir, type Live, type Puzzle } from './engine'

/**
 * The grid. `colours` says who claimed each square ('.' open, '#' blacked out); claimed squares show
 * their letter. The selected word is lit, with the draft being spelled pencilled into its open squares.
 * `reveal` (the end of a game cut short) shows the letters nobody claimed, greyed.
 * On phones the grid can be taller than its space, so it scrolls to keep the selected word in view.
 */
export function Grid({
  puzzle,
  colours,
  selected,
  draft,
  cursor = -1,
  fresh,
  reveal,
  onTap,
}: {
  puzzle: Puzzle
  colours: string
  selected: number
  draft: string
  /** the next letter to type, as a place in the selected word */
  cursor?: number
  /** squares of the word just claimed, for the stamp-in */
  fresh?: number[]
  reveal?: boolean
  onTap?: (i: number) => void
}) {
  const sqs = layout(puzzle)
  const lit = selected >= 0 ? squares(puzzle, selected) : []
  const ref = useRef<HTMLDivElement>(null)
  const mid = lit.length ? lit[Math.floor(lit.length / 2)] : -1
  useEffect(() => {
    const stage = ref.current?.parentElement
    const sq = ref.current?.children[mid] as HTMLElement | undefined
    if (!stage || !sq || stage.scrollHeight <= stage.clientHeight) return
    stage.scrollTo({ top: sq.offsetTop - (stage.clientHeight - sq.offsetHeight) / 2, behavior: 'smooth' })
  }, [mid])
  return (
    <div
      ref={ref}
      className="cw-grid"
      style={{ '--cols': puzzle.cols, '--rows': puzzle.rows } as CSSProperties}
      role="grid"
      aria-label={`Crossword, ${puzzle.words.length} words`}
    >
      {sqs.map((sq, i) => {
        if (!sq) return <span key={i} className="cw-sq cw-sq--block" aria-hidden="true" />
        const who = colours[i]
        const k = lit.indexOf(i)
        const pencil = k >= 0 && who === '.' ? draft[k]?.trim() : ''
        const landing = fresh?.indexOf(i) ?? -1
        const shown = who !== '.' ? sq.letter : pencil || (reveal ? sq.letter : '')
        return (
          <button
            key={i}
            type="button"
            className={[
              'cw-sq',
              who === '0' || who === '1' ? `cw-sq--${who}` : '',
              k >= 0 ? 'cw-sq--lit' : '',
              k >= 0 && k === cursor ? 'cw-sq--cursor' : '',
              pencil ? 'cw-sq--pencil' : '',
              reveal && who === '.' ? 'cw-sq--missed' : '',
              landing >= 0 ? 'cw-sq--new' : '',
            ].join(' ')}
            style={landing >= 0 ? ({ '--i': landing } as CSSProperties) : undefined}
            onClick={() => onTap?.(i)}
            tabIndex={-1}
            aria-label={`${sq.num ? `${sq.num}, ` : ''}${shown || 'blank'}`}
          >
            {sq.num > 0 && <span className="cw-sq__num">{sq.num}</span>}
            <span className="cw-sq__l">{shown}</span>
          </button>
        )
      })}
    </div>
  )
}

/**
 * The finished grid as a strip of cloth, in the manner of kente: words across are woven side to side and
 * words down top to bottom, each square in the colour of whoever claimed it. It comes off the loom a row
 * at a time, from alternate sides, once it's been scrolled into view.
 */
export function Cloth({ puzzle, live, names }: { puzzle: Puzzle; live: Live; names: [string, string] }) {
  const ref = useRef<HTMLElement>(null)
  const [seen, setSeen] = useState(false)
  useEffect(() => {
    const io = new IntersectionObserver(([e]) => e.isIntersecting && (setSeen(true), io.disconnect()), { threshold: 0.25 })
    io.observe(ref.current!)
    return () => io.disconnect()
  }, [])
  const dir: Dir[] = []
  for (const w of live.order ?? []) for (const i of squares(puzzle, w)) dir[i] ??= puzzle.words[w].dir
  const colour = colours(puzzle, live)
  return (
    <figure ref={ref} className={`cw-cloth${seen ? ' cw-cloth--on' : ''}`} style={{ '--cols': puzzle.cols } as CSSProperties}>
      <div className="cw-cloth__loom" role="img" aria-label={`The finished grid as cloth, ${names[0]} in orange and ${names[1]} in blue`}>
        {Array.from({ length: puzzle.rows }, (_, r) => (
          <div key={r} className="cw-cloth__row" style={{ '--r': r } as CSSProperties}>
            {Array.from({ length: puzzle.cols }, (_, c) => {
              const i = r * puzzle.cols + c
              const who = colour[i]
              return <span key={c} className={who === '0' || who === '1' ? `cw-thread cw-thread--${who} cw-thread--${dir[i]}` : who === '.' ? 'cw-thread cw-thread--open' : 'cw-thread'} />
            })}
          </div>
        ))}
      </div>
      <figcaption>Woven from the words you two claimed</figcaption>
    </figure>
  )
}

/** The answer being spelled: fixed letters (from words already claimed across it) and the draft. */
export function AnswerTiles({ known, draft, cursor, shake }: { known: string; draft: string; cursor: number; shake?: number }) {
  return (
    <div key={shake} className={`cw-answer${shake ? ' cw-answer--wrong' : ''}`} aria-label={`Answer: ${Array.from(known, (c, i) => (c !== ' ' ? c : draft[i]?.trim() || 'blank')).join(' ')}`}>
      {Array.from(known, (c, i) => {
        const fixed = c !== ' '
        const l = fixed ? c : draft[i]?.trim()
        return (
          <span key={i} className={`cw-tile${fixed ? ' cw-tile--fixed' : l ? ' cw-tile--set' : ''}${i === cursor ? ' cw-tile--cursor' : ''}`}>
            {l}
          </span>
        )
      })}
    </div>
  )
}

const ROWS = ['QWERTYUIOP', 'ASDFGHJKL', 'ZXCVBNM']

/** Tap to spell; ⌫ takes the last letter back. Submit ends the middle row and Pass starts the bottom one, like a phone keyboard. */
export function Keys({
  canType,
  canAct,
  full,
  onKey,
  onBack,
  onPass,
  onSubmit,
}: {
  canType: boolean
  canAct: boolean
  full: boolean
  onKey: (l: string) => void
  onBack: () => void
  onPass: () => void
  onSubmit: () => void
}) {
  return (
    <div className="cw-keys" role="group" aria-label="Letters">
      {ROWS.map((row, r) => (
        <div key={row} className="cw-keys__row">
          {r === 2 && (
            <button type="button" className="cw-key cw-key--act" disabled={!canAct} onClick={onPass}>
              Pass
            </button>
          )}
          {row.split('').map((l) => (
            <button key={l} type="button" className="cw-key" disabled={!canType} onClick={() => onKey(l)}>
              {l}
            </button>
          ))}
          {r === 1 && (
            <button type="button" className="cw-key cw-key--act cw-key--go" disabled={!canAct || !full} onClick={onSubmit}>
              Submit
            </button>
          )}
          {r === 2 && (
            <button type="button" className="cw-key cw-key--back" disabled={!canType} onClick={onBack} aria-label="Delete letter">
              ⌫
            </button>
          )}
        </div>
      ))}
    </div>
  )
}

/** Across and Down, claimed clues struck through in the claimer's colour. Wide screens only. */
export function ClueLists({ puzzle, owners, selected, onPick }: { puzzle: Puzzle; owners: string; selected: number; onPick: (w: number) => void }) {
  return (
    <div className="cw-lists">
      {(['A', 'D'] as const).map((dir) => (
        <section key={dir} className="cw-list">
          <h2 className="label">{dir === 'A' ? 'Across' : 'Down'}</h2>
          <ol>
            {puzzle.words.map((x, w) =>
              x.dir !== dir ? null : (
                <li key={w}>
                  <button
                    type="button"
                    className={`cw-clue${owners[w] !== '.' ? ` cw-clue--${owners[w]}` : ''}${w === selected ? ' cw-clue--on' : ''}`}
                    onClick={() => onPick(w)}
                  >
                    <b>{x.num}</b> {x.clue} <span className="cw-clue__len">({x.word.length})</span>
                  </button>
                </li>
              ),
            )}
          </ol>
        </section>
      ))}
    </div>
  )
}
