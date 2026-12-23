import { Fragment, memo, type ReactNode } from 'react'

/*
 * The places Ping Pong is played, drawn in the match's own units (100 wide, the ground from y = 44 down)
 * and running well past the edges for wide screens. Only looks: every place plays the same.
 * Things behind the table stay flat and mid-toned so the ink-line players and the white ball stand out.
 */

export interface Place {
  id: string
  name: string
  sky: string
  /** the top of the screen is dark: light text up there */
  dark?: boolean
  ground: string
  /** the low wall the crowd stands behind */
  wall: string
  shirts: string[]
  back: ReactNode
  /** the one thing back there that moves (a flag, a boat), and how */
  moving?: ReactNode
  floor: ReactNode
}

const SKIN = ['#7a4a2b', '#93603a', '#5e3720', '#84522f']
const FLAT = { stroke: 'none' }

const palm = (x: number, y: number, k = 1) => (
  <g transform={`translate(${x} ${y}) scale(${k})`}>
    <path d="M0 0 Q3 -16 1 -30" fill="none" stroke="#8a5a34" strokeWidth="2.6" />
    {[-150, -115, -80, -45, -15].map((a) => (
      <path key={a} d="M0 0 Q8 -5 16 2 Q8 1 0 0Z" transform={`translate(1 -30) rotate(${a + 40})`} fill="#1f9d55" stroke="var(--ink)" strokeWidth=".4" />
    ))}
  </g>
)

const awning = (x: number, y: number, w: number, a: string, b: string) => {
  const n = Math.round(w / 4)
  const step = w / n
  return (
    <g>
      {Array.from({ length: n }, (_, i) => (
        <path key={i} d={`M${x + i * step} ${y}h${step}v4a${step / 2} ${step / 2} 0 0 1 ${-step} 0z`} fill={i % 2 ? b : a} />
      ))}
    </g>
  )
}

const sign = (x: number, y: number, w: number, text: string, bg: string, ink = '#fff') => (
  <g>
    <rect x={x} y={y} width={w} height="6.4" fill={bg} />
    <text x={x + w / 2} y={y + 4.7} textAnchor="middle" className="pong-place__sign" fill={ink}>
      {text}
    </text>
  </g>
)

const street: Place = {
  id: 'street',
  name: 'The street',
  sky: '#ffe2a6',
  ground: '#eab072',
  wall: '#f6ead0',
  shirts: ['#e2574c', '#3f7fc9', '#2f9e6b', '#f0b429', '#8d5bb8'],
  back: (
    <>
      {/* a block of flats far off, then the shops */}
      <rect x="37" y="-14" width="24" height="58" fill="#f4c98a" {...FLAT} />
      {[-10, -2, 6, 14].map((y) => [40, 47, 54].map((x) => <rect key={`${x}${y}`} x={x} y={y} width="4" height="4.6" fill="#c98f55" {...FLAT} />))}
      <rect x="2" y="6" width="33" height="38" fill="#5b93d6" />
      {sign(5, 8.5, 27, 'CHOP BAR', '#1f4f93')}
      {awning(2, 17, 33, '#e2574c', '#fff4dc')}
      <rect x="64" y="9" width="21" height="35" fill="#ffc933" />
      {sign(66, 11, 17, 'MOMO', '#121016', '#ffd23f')}
      <rect x="67" y="20" width="15" height="10" fill="#7a5a1c" />
      {/* the light pole and its wires */}
      <rect x="91" y="-60" width="1.8" height="104" fill="#7c5638" />
      <path d="M86 -8h12M92 -8Q50 4 0 -6M92 -8Q97 -5 100 -5" fill="none" strokeWidth=".5" />
    </>
  ),
  floor: (
    <>
      <ellipse cx="50" cy="118" rx="60" ry="42" fill="#f1bf85" {...FLAT} />
      <path d="M-400 158H500" stroke="#b97a42" strokeWidth="1.2" />
      <rect x="-400" y="160" width="900" height="240" fill="#a9a094" {...FLAT} />
      <path d="M-400 160H500" />
      {[-140, -100, -60, -20, 20, 60, 100, 140, 180].map((x) => (
        <rect key={x} x={x} y="170" width="20" height="2.6" fill="#f6ead0" {...FLAT} />
      ))}
    </>
  ),
}

const school: Place = {
  id: 'school',
  name: 'The school yard',
  sky: '#bfe5fb',
  ground: '#f0d288',
  wall: '#d9b26a',
  shirts: ['#f3c64c', '#fff4dc', '#f3c64c', '#a8703c'],
  back: (
    <>
      <path d="M0 4h72l-4 -9H4z" fill="#b5533a" />
      <rect x="2" y="4" width="68" height="40" fill="#fbf0d3" />
      <rect x="2" y="27" width="68" height="17" fill="#b98a4e" {...FLAT} />
      {[7, 22, 52].map((x) => (
        <g key={x}>
          <rect x={x} y="9" width="11" height="12" fill="#4f9bd0" />
          <path d={`M${x} 13h11M${x} 17h11`} strokeWidth=".5" />
        </g>
      ))}
      <rect x="37" y="9" width="11" height="35" fill="#7c5638" />
      {/* the flag */}
      <path d="M78 44V-13" stroke="#6f6a7a" strokeWidth="1.2" />
      <rect x="88" y="16" width="3" height="28" fill="#8a5a34" />
      <circle cx="89.5" cy="12" r="9.5" fill="#3aa35f" />
    </>
  ),
  moving: (
    <>
      <rect x="78.6" y="-12" width="17" height="3.7" fill="#d5202a" {...FLAT} />
      <rect x="78.6" y="-8.3" width="17" height="3.7" fill="#fcd116" {...FLAT} />
      <rect x="78.6" y="-4.6" width="17" height="3.7" fill="#0b7a3e" {...FLAT} />
      <path d="M87.1 -8.3l.5 1.4h1.4l-1.1 .9 .4 1.4 -1.2 -.9 -1.2 .9 .4 -1.4 -1.1 -.9h1.4z" fill="var(--ink)" {...FLAT} />
    </>
  ),
  floor: (
    <>
      {/* the court marked out on the ground */}
      <path d="M8 66H92L108 150H-8Z" fill="#f6dfa4" stroke="#fff" strokeWidth="1.4" />
      <path d="M-120 176q8 -8 14 0M126 158q6 -7 12 0M-40 90q5 -6 10 0" fill="none" stroke="#b99a4a" />
      <path d="M-400 170H500" stroke="#d9b767" strokeWidth="1.4" strokeDasharray="7 5" />
    </>
  ),
}

const beach: Place = {
  id: 'beach',
  name: 'The beach',
  sky: '#d2f1f3',
  ground: '#f8dfa3',
  wall: '#fff4dc',
  shirts: ['#ff7d55', '#ffd23f', '#3f7fc9', '#fff4dc', '#e8609a'],
  back: (
    <>
      <circle cx="78" cy="-2" r="7" fill="#ffd23f" />
      <rect x="-1" y="10" width="102" height="34" fill="#35b0bd" {...FLAT} />
      <path d="M-1 10H101" strokeWidth=".5" />
      <g fill="none" stroke="#dff7f5" strokeWidth="1">
        <path d="M6 15q3 -2 6 0t6 0M44 14q3 -2 6 0t6 0M80 17q3 -2 6 0t6 0M26 21q3 -2 6 0t6 0M64 22q3 -2 6 0t6 0" />
      </g>
      {palm(8, 44, 1.15)}
      {palm(94, 44, 0.95)}
    </>
  ),
  // a painted fishing canoe
  moving: (
    <>
      <path d="M26 12Q42 19 62 11Q58 21 44 21Q31 21 26 12Z" fill="#e2574c" />
      <path d="M29.5 16Q44 20.5 59 15.2" fill="none" stroke="#ffd23f" strokeWidth="1.3" />
      <path d="M44 16V0" strokeWidth=".8" />
      <path d="M44.6 0L54 4L44.6 7Z" fill="#fff4dc" />
    </>
  ),
  floor: (
    <>
      <ellipse cx="50" cy="120" rx="66" ry="40" fill="#fde9ba" {...FLAT} />
      <path d="M-30 70q4 -3 8 0M112 84q4 -3 8 0M4 152q4 -3 8 0M84 160q4 -3 8 0M40 168q4 -3 8 0" fill="none" stroke="#d9b767" />
      <path d="M90 142l1.2 2.6 2.8 .3 -2.1 1.9 .6 2.8 -2.5 -1.4 -2.5 1.4 .6 -2.8 -2.1 -1.9 2.8 -.3z" fill="#ff7d55" strokeWidth=".4" />
    </>
  ),
}

const night: Place = {
  id: 'night',
  name: 'The night market',
  sky: '#241d47',
  dark: true,
  ground: '#8d7bcb',
  wall: '#5a4a95',
  shirts: ['#f08a4b', '#58b6a6', '#e8609a', '#f0b429', '#6f9be8'],
  back: (
    <>
      {([
        [2, '#e2574c', '#fff4dc', 'WAAKYE'],
        [36, '#2f9e6b', '#ffe9a8', 'KELEWELE'],
        [70, '#3f7fc9', '#fff4dc', 'FRUIT'],
      ] as const).map(([x, a, b, text]) => (
        <g key={x}>
          <rect x={x} y="9" width="28" height="35" fill="#ffcf6b" />
          <rect x={x} y="24" width="28" height="20" fill="#e9a53f" {...FLAT} />
          {sign(x, 2.4, 28, text, '#121016', '#ffd23f')}
          {awning(x, 9, 28, a, b)}
        </g>
      ))}
      <path d="M0 -8Q25 3 50 -8T100 -8" fill="none" stroke="#0e0b20" strokeWidth=".7" />
      <g>
        {[4, 13, 22, 31, 40, 49, 58, 67, 76, 85, 94].map((x, i) => (
          <circle key={x} cx={x} cy={[-5.6, -3.4, -2.2, -2.6, -4.6, -7.2, -9.6, -12, -13.2, -12.4, -10.2][i] + 1.6} r="1.5" fill="#ffd23f" {...FLAT} />
        ))}
      </g>
    </>
  ),
  floor: (
    <>
      <ellipse cx="50" cy="104" rx="76" ry="62" fill="#a797e0" {...FLAT} />
      <ellipse cx="50" cy="104" rx="52" ry="44" fill="#bfb1ee" {...FLAT} />
    </>
  ),
}

export const PLACES: Place[] = [street, school, beach, night]

/** which place a game is in: the match starts somewhere and moves on one for each game */
export const placeOf = (start: number | undefined, game: number) => PLACES[((start ?? 0) + game - 1) % PLACES.length]
export const anyPlace = () => Math.floor(Math.random() * PLACES.length)

/** people along the wall behind the table: every third one of the ten in 100 units, so each lot bounces on its own beat */
function Fans({ place, lot }: { place: Place; lot: number }) {
  return (
    <>
      {Array.from({ length: 10 }, (_, i) => {
        if (i % 3 !== lot) return null
        const x = 5 + i * 10 + ((i * 7) % 3) - 1
        const y = 31 + ((i * 5) % 4) * 0.8
        const skin = SKIN[(i * 3) % SKIN.length]
        return (
          <g key={i}>
            {/* arms, only up when it's wild */}
            <path className="pong-fan__arms" d={`M${x - 3} ${y + 5}L${x - 4.6} ${y - 5}M${x + 3} ${y + 5}L${x + 4.6} ${y - 5}`} stroke={skin} strokeWidth="1.5" />
            <path d={`M${x - 4} ${y + 16}V${y + 6}Q${x - 4} ${y + 2.6} ${x} ${y + 2.6}T${x + 4} ${y + 6}V${y + 16}Z`} fill={place.shirts[i % place.shirts.length]} />
            <circle cx={x} cy={y} r="2.7" fill={skin} />
          </g>
        )
      })}
    </>
  )
}

/** 100 units of scenery, and the same again to either side for wider screens */
function Along({ id, children }: { id: string; children: ReactNode }) {
  return (
    <>
      <g id={id}>{children}</g>
      {[-200, -100, 100, 200].map((x) => (
        <use key={x} href={`#${id}`} x={x} className={Math.abs(x) > 100 ? 'pong-place__far' : undefined} />
      ))}
    </>
  )
}

/**
 * The place behind (and under) the table. What moves is on layers of its own, moved whole: animating
 * pieces inside one drawing would have a phone redraw all of it every frame.
 * The crowd follows data-mood on .pong-stage.
 */
export const Scene = memo(function Scene({ place }: { place: Place }) {
  const layer = (name: string, children: ReactNode) => (
    <svg className={`pong-place pong-place--${name}`} viewBox="0 0 100 178" aria-hidden="true">
      {children}
    </svg>
  )
  return (
    <>
      {layer(
        'back',
        <>
          <rect x="-400" y="-400" width="900" height="446" fill={place.sky} {...FLAT} />
          <Along id="pong-back">{place.back}</Along>
        </>,
      )}
      {place.moving && layer(`moving pong-place--${place.id}`, <Along id="pong-moving">{place.moving}</Along>)}
      {[0, 1, 2].map((lot) => (
        <Fragment key={lot}>
          {layer(
            `fans pong-place--fans${lot}`,
            <Along id={`pong-fans${lot}`}>
              <Fans place={place} lot={lot} />
            </Along>,
          )}
        </Fragment>
      ))}
      {layer(
        'floor',
        <>
          <rect x="-400" y="38.5" width="900" height="8" fill={place.wall} {...FLAT} />
          <rect x="-400" y="44.5" width="900" height="400" fill={place.ground} {...FLAT} />
          {place.floor}
          <path d="M-400 38.5H500M-400 44.5H500" />
        </>,
      )}
    </>
  )
})
