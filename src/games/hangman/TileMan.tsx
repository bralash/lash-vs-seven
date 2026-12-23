import { useEffect, useRef, useState, type CSSProperties } from 'react'
import type { Seat } from '../../lobby/rooms'
import { MAX_WRONG } from './engine'

type Outcome = 'escaped' | 'hanged' | 'forfeit'
type Face = 'smile' | 'flat' | 'scared' | 'dead' | 'happy' | 'ouch'
/** How he holds himself: his arms and legs (CSS) follow this. */
type Pose = 'calm' | 'uneasy' | 'panic' | 'limp' | 'free'

/** how long the wince or the grin after a guess stays on his face */
const REACT_MS = 850

/**
 * The hangman: one of the game's letter tiles come to life, threaded on the rope like a tag, in a shirt
 * of the guesser's colour. The frame draws itself in at the start of a round (remount per round). Each
 * wrong guess adds a part and makes him wince; each right one makes him hop. He waves with his first
 * arm, twiddles his thumbs with two, and grabs his face when one guess is left. Escaping snaps the rope
 * and he dances; losing leaves him limp, with a shoe on the floor.
 */
export function Gallows({ wrong, guessed, outcome, seat }: { wrong: number; guessed: number; outcome?: Outcome; seat: Seat }) {
  const hanged = outcome === 'hanged'
  const escaped = outcome === 'escaped' || outcome === 'forfeit'

  // the latest guess, for as long as he reacts to it
  const seen = useRef({ wrong, guessed })
  const [react, setReact] = useState<{ kind: 'hop' | 'wince'; n: number } | null>(null)
  useEffect(() => {
    const was = seen.current
    seen.current = { wrong, guessed }
    if (guessed <= was.guessed) return
    setReact({ kind: wrong > was.wrong ? 'wince' : 'hop', n: guessed })
    const t = setTimeout(() => setReact(null), REACT_MS)
    return () => clearTimeout(t)
  }, [wrong, guessed])

  // getting out means all of him: any parts not drawn yet join the celebration
  const parts = escaped || hanged ? MAX_WRONG : wrong
  const has = (n: number) => parts >= n
  const pose: Pose = hanged ? 'limp' : escaped ? 'free' : wrong >= 5 ? 'panic' : wrong >= 4 ? 'uneasy' : 'calm'
  const face: Face = hanged
    ? 'dead'
    : escaped
      ? 'happy'
      : react
        ? react.kind === 'wince' ? 'ouch' : 'happy'
        : wrong >= 5 ? 'scared' : wrong >= 4 ? 'flat' : 'smile'

  return (
    <svg
      className={`hm-gallows hm-gallows--${pose} hm-gallows--s${seat}`}
      viewBox="0 0 150 160"
      role="img"
      aria-label={escaped ? 'Escaped' : hanged ? 'Hanged' : `${wrong} of ${MAX_WRONG} wrong`}
    >
      <g className="hm-frame">
        {['M10 152h132', 'M30 152V9', 'M27 9h79', 'M30 36l27-27'].map((d, i) => (
          <path key={d} d={d} pathLength={1} style={{ '--i': i } as CSSProperties} />
        ))}
      </g>

      {/* rope and man hang from the beam as one, so they sway together */}
      <g className="hm-hang">
        <path className="hm-rope" d="M100 10V32" pathLength={1} />
        <g className="hm-drop">
          {/* a new name restarts the animation: one hop or wince per guess */}
          <g className={react && !outcome ? `hm-react-${react.kind}-${react.n % 2}` : undefined}>
            {has(5) && <Leg side="l" />}
            {has(6) && <Leg side="r" barefoot={hanged} />}
            {has(2) && (
              <g className="hm-part">
                <path className="hm-shirt" d="M85 62h30v34h-30z" />
                <path className="hm-shorts" d="M85 92h30v11h-12v-4h-6v4h-12z" />
              </g>
            )}
            {has(1) && (
              <g className="hm-part">
                <Head face={face} />
              </g>
            )}
            {/* in front of the head, so his hands can cover his cheeks */}
            {has(3) && <Arm side="l" />}
            {has(4) && <Arm side="r" />}
          </g>
        </g>
      </g>

      {hanged && <path className="hm-shoe hm-shoe--fallen" d="M104 140h8v4h6v6h-14z" />}
      {escaped && (
        <g className="hm-burst">
          {Array.from({ length: 10 }, (_, i) => (
            <rect key={i} x="97.5" y="77.5" width="5" height="5" style={{ '--a': `${i * 36}deg` } as CSSProperties} />
          ))}
        </g>
      )}
    </svg>
  )
}

/** Shoulder and elbow each turn on their own, so one arm can wave, fidget, clutch or flop. */
function Arm({ side }: { side: 'l' | 'r' }) {
  const x = side === 'l' ? 87 : 113
  return (
    <g className="hm-part">
      <g className={`hm-arm hm-arm--${side}`}>
        <path className="hm-limb" d={`M${x} 70v12`} />
        <path className="hm-sleeve" d={`M${x} 68v6`} />
        <g className={`hm-fore hm-fore--${side}`}>
          <path className="hm-limb" d={`M${x} 82v10`} />
          <rect className="hm-hand" x={x - 4} y="90" width="8" height="8" />
        </g>
      </g>
    </g>
  )
}

function Leg({ side, barefoot }: { side: 'l' | 'r'; barefoot?: boolean }) {
  const x = side === 'l' ? 91 : 109
  // both shoes point outwards
  const shoe = side === 'l' ? `M${x + 4} 119h-8v4h-6v6h14z` : `M${x - 4} 119h8v4h6v6h-14z`
  return (
    <g className="hm-part">
      <g className={`hm-leg hm-leg--${side}`}>
        <path className="hm-limb" d={`M${x} 100v10`} />
        <g className={`hm-shin hm-shin--${side}`}>
          <path className="hm-limb" d={`M${x} 110v11`} />
          {barefoot ? <rect className="hm-hand" x={x - 3.5} y="119" width="9" height="6" /> : <path className="hm-shoe" d={shoe} />}
        </g>
      </g>
    </g>
  )
}

function Head({ face }: { face: Face }) {
  return (
    <g className={`hm-head hm-head--${face}`}>
      <rect className="hm-head__edge" x="79" y="26" width="42" height="40" />
      <rect className="hm-head__tile" x="79" y="26" width="42" height="35" />
      {/* the hole the rope is threaded through */}
      <path className="hm-head__hole" d="M97.5 29.5h5v5h-5z" />
      <path className="hm-head__knot" d="M100 26v5" />
      {face === 'dead' ? (
        <>
          <path className="hm-line" d="M86.5 39l6 6M92.5 39l-6 6M107.5 39l6 6M113.5 39l-6 6" />
          <path className="hm-line" d="M93 53h14" />
          <path className="hm-tongue" d="M100 53h6v5h-6z" />
        </>
      ) : face === 'ouch' ? (
        <>
          <path className="hm-line" d="M87 38.5l6 3.5l-6 3.5M113 38.5l-6 3.5l6 3.5" />
          <path className="hm-line" d="M92 54l4-3l4 3l4-3l4 3" />
        </>
      ) : face === 'happy' ? (
        <>
          <path className="hm-line" d="M86 44l4-4l4 4M106 44l4-4l4 4" />
          <path className="hm-mouth" d="M91 49h18v3l-4 5h-10l-4-5z" />
        </>
      ) : face === 'scared' ? (
        <>
          <path className="hm-line" d="M85 36l7-3M115 36l-7-3" />
          <path className="hm-white" d="M85 39h9v9h-9zM106 39h9v9h-9z" />
          <g className="hm-pupils">
            <path className="hm-mouth" d="M88 42h3.5v3.5h-3.5zM108.5 42h3.5v3.5h-3.5z" />
          </g>
          <path className="hm-mouth hm-mouth--shake" d="M95 51.5h10v6h-10z" />
          <path className="hm-sweat" d="M117 30q-4 5.5-4 8a4 4 0 0 0 8 0q0-2.5-4-8z" />
        </>
      ) : (
        <>
          <g className="hm-eyes">
            <path className="hm-mouth" d="M87.5 38h5v8h-5zM107.5 38h5v8h-5z" />
          </g>
          <path className="hm-line" d={face === 'smile' ? 'M93 51l3 3h8l3-3' : 'M94 54h12'} />
        </>
      )}
    </g>
  )
}
