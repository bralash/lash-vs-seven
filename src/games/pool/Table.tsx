import { memo, useImperativeHandle, useRef, type Ref } from "react";
import {
  BALLS,
  CORNER_MOUTH,
  HEAD_Y,
  LENGTH,
  OFF,
  POCKETS,
  R,
  SIDE_MOUTH,
  WIDTH,
} from "./physics";
import { STICK_LEN, colourOf, standOff, type Sink, type Spot, type View } from "./ways";

/*
 * The table, drawn to look solid: blue cloth that darkens towards the cushions, the cushions, wooden
 * rails in a dark frame, chrome round the pockets, and glossy balls. 300 px to a table width; the
 * playing area sits inside RAIL px of cushion, wood and frame.
 */

const S = 300;
const RAIL = 26;
const VW = WIDTH * S + RAIL * 2;
const VH = LENGTH * S + RAIL * 2;
/** the whole drawing, frame and all, in table widths (howTo.tsx looks at parts of it) */
export const TABLE_BOX = { x: -RAIL / S, y: -RAIL / S, w: VW / S };
const X = (x: number) => RAIL + x * S;
const Y = (y: number) => RAIL + y * S;
const CUSHION = 7;
const FRAME = 5;

/** The defs every ball and the table share: the gloss, the shadows, the wood, the chrome. */
function Defs() {
  const r = R * S;
  return (
    <defs>
      <clipPath id="pool-ball">
        <circle r={r} />
      </clipPath>
      {/* light from the top left: a bright spot, then the colour, then a dark rim */}
      <radialGradient id="pool-gloss" cx="34%" cy="28%" r="78%">
        <stop offset="0" stopColor="#fff" stopOpacity=".85" />
        <stop offset=".16" stopColor="#fff" stopOpacity=".18" />
        <stop offset=".5" stopColor="#fff" stopOpacity="0" />
        <stop offset=".82" stopColor="#000" stopOpacity=".18" />
        <stop offset="1" stopColor="#000" stopOpacity=".5" />
      </radialGradient>
      <radialGradient id="pool-cloth" cx="50%" cy="45%" r="70%">
        <stop offset="0" stopColor="#2d7fd6" />
        <stop offset=".6" stopColor="#1f63b8" />
        <stop offset="1" stopColor="#123f82" />
      </radialGradient>
      <linearGradient id="pool-wood-v" x1="0" x2="1">
        <stop offset="0" stopColor="#4a1f0b" />
        <stop offset=".45" stopColor="#8f4a22" />
        <stop offset=".7" stopColor="#a65a2c" />
        <stop offset="1" stopColor="#5a2810" />
      </linearGradient>
      <linearGradient id="pool-wood-h" x1="0" x2="0" y1="0" y2="1">
        <stop offset="0" stopColor="#4a1f0b" />
        <stop offset=".45" stopColor="#8f4a22" />
        <stop offset=".7" stopColor="#a65a2c" />
        <stop offset="1" stopColor="#5a2810" />
      </linearGradient>
      <radialGradient id="pool-chrome" cx="40%" cy="35%" r="70%">
        <stop offset="0" stopColor="#f4f6f9" />
        <stop offset=".55" stopColor="#a9b0bb" />
        <stop offset="1" stopColor="#5c626d" />
      </radialGradient>
      {/* a hole lit from the top left: its near (top left) wall in shadow, deepest just off centre */}
      <radialGradient id="pool-hole" cx="44%" cy="42%" r="58%">
        <stop offset="0" stopColor="#000" />
        <stop offset=".7" stopColor="#060607" />
        <stop offset="1" stopColor="#2a2b31" />
      </radialGradient>
      {/* the cloth darkening into the cushions, one strip a side */}
      {(["t", "b", "l", "r"] as const).map((k) => (
        <linearGradient
          key={k}
          id={`pool-edge-${k}`}
          x1={k === "r" ? "1" : "0"}
          x2={k === "l" ? "1" : "0"}
          y1={k === "b" ? "1" : "0"}
          y2={k === "t" ? "1" : "0"}
        >
          <stop offset="0" stopColor="#000" stopOpacity=".38" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </linearGradient>
      ))}
      <linearGradient id="pool-cushion" x1="0" x2="1" y1="0" y2="1">
        <stop offset="0" stopColor="#2563b4" />
        <stop offset="1" stopColor="#123f80" />
      </linearGradient>
      <radialGradient id="pool-throat" cx="50%" cy="50%" r="60%">
        <stop offset="0" stopColor="#050506" />
        <stop offset="1" stopColor="#1e1f24" />
      </radialGradient>
      <linearGradient id="pool-cue" x1="0" x2="1">
        <stop offset="0" stopColor="#f2d9a6" />
        <stop offset=".5" stopColor="#e4bf7c" />
        <stop offset="1" stopColor="#b98a46" />
      </linearGradient>
    </defs>
  );
}

/** points in table units to a polygon in the drawing */
const poly = (pts: [number, number][]) =>
  pts.map(([x, y]) => `${X(x)},${Y(y)}`).join(" ");

/** The table itself: drawn once, it never changes. */
const TableArt = memo(function TableArt() {
  const L = X(0);
  const Rt = X(1);
  const T = Y(0);
  const c = CUSHION / S; // the cushion's depth, in table units
  const CM = CORNER_MOUTH;
  const SM = SIDE_MOUTH;
  // each cushion runs between two pockets and turns back along the jaws at its ends (45° at a corner, shallower by a side pocket)
  const cushions: [number, number][][] = [
    [
      [CM, 0],
      [1 - CM, 0],
      [1 - CM + c, -c],
      [CM - c, -c],
    ],
    [
      [CM, LENGTH],
      [1 - CM, LENGTH],
      [1 - CM + c, LENGTH + c],
      [CM - c, LENGTH + c],
    ],
    [
      [0, CM],
      [0, 1 - SM],
      [-c, 1 - SM + c * 0.35],
      [-c, CM - c],
    ],
    [
      [0, 1 + SM],
      [0, LENGTH - CM],
      [-c, LENGTH - CM + c],
      [-c, 1 + SM - c * 0.35],
    ],
    [
      [1, CM],
      [1, 1 - SM],
      [1 + c, 1 - SM + c * 0.35],
      [1 + c, CM - c],
    ],
    [
      [1, 1 + SM],
      [1, LENGTH - CM],
      [1 + c, LENGTH - CM + c],
      [1 + c, 1 + SM - c * 0.35],
    ],
  ];
  // the cushion's nose, where a ball meets it (a light edge)
  const noses: [number, number, number, number][] = [
    [CM, 0, 1 - CM, 0],
    [CM, LENGTH, 1 - CM, LENGTH],
    [0, CM, 0, 1 - SM],
    [0, 1 + SM, 0, LENGTH - CM],
    [1, CM, 1, 1 - SM],
    [1, 1 + SM, 1, LENGTH - CM],
  ];
  // the pockets' throats: from the jaws down into the hole, in dark leather
  const throats: [number, number][][] = [
    [
      [CM, 0],
      [CM - 0.045, -0.045],
      [-0.03, -0.03],
      [-0.045, CM - 0.045],
      [0, CM],
      [0, 0],
    ],
    [
      [1 - CM, 0],
      [1 - CM + 0.045, -0.045],
      [1.03, -0.03],
      [1.045, CM - 0.045],
      [1, CM],
      [1, 0],
    ],
    [
      [CM, LENGTH],
      [CM - 0.045, LENGTH + 0.045],
      [-0.03, LENGTH + 0.03],
      [-0.045, LENGTH - CM + 0.045],
      [0, LENGTH - CM],
      [0, LENGTH],
    ],
    [
      [1 - CM, LENGTH],
      [1 - CM + 0.045, LENGTH + 0.045],
      [1.03, LENGTH + 0.03],
      [1.045, LENGTH - CM + 0.045],
      [1, LENGTH - CM],
      [1, LENGTH],
    ],
    [
      [0, 1 - SM],
      [-0.04, 1 - SM + 0.014],
      [-0.06, 1],
      [-0.04, 1 + SM - 0.014],
      [0, 1 + SM],
    ],
    [
      [1, 1 - SM],
      [1.04, 1 - SM + 0.014],
      [1.06, 1],
      [1.04, 1 + SM - 0.014],
      [1, 1 + SM],
    ],
  ];
  const sights = [0.25, 0.5, 0.75];
  return (
    <>
      <Defs />
      {/* the frame, then the wooden rails, with a light edge along the inside */}
      <rect x="0" y="0" width={VW} height={VH} rx="16" fill="#15171c" />
      <rect
        x="1.5"
        y="1.5"
        width={VW - 3}
        height={VH - 3}
        rx="15"
        fill="none"
        stroke="#3a3e48"
        strokeWidth="1.5"
      />
      <rect
        x={FRAME}
        y={FRAME}
        width={VW - FRAME * 2}
        height={VH - FRAME * 2}
        rx="12"
        fill="url(#pool-wood-h)"
      />
      <rect
        x={FRAME}
        y={FRAME + 30}
        width={RAIL - FRAME}
        height={VH - FRAME * 2 - 60}
        fill="url(#pool-wood-v)"
      />
      <rect
        x={VW - RAIL}
        y={FRAME + 30}
        width={RAIL - FRAME}
        height={VH - FRAME * 2 - 60}
        fill="url(#pool-wood-v)"
      />
      <rect
        x={L - CUSHION - 1.5}
        y={T - CUSHION - 1.5}
        width={WIDTH * S + CUSHION * 2 + 3}
        height={LENGTH * S + CUSHION * 2 + 3}
        fill="none"
        stroke="#c9844c"
        strokeOpacity=".55"
        strokeWidth="1.2"
      />
      {/* the sights: mother-of-pearl diamonds along the rails */}
      <g fill="#efe4cc">
        {sights.map((d) => (
          <g key={d}>
            <circle cx={X(d)} cy={RAIL / 2 + 2} r="2" />
            <circle cx={X(d)} cy={VH - RAIL / 2 - 2} r="2" />
            <circle cx={RAIL / 2 + 2} cy={Y(d)} r="2" />
            <circle cx={RAIL / 2 + 2} cy={Y(1 + d)} r="2" />
            <circle cx={VW - RAIL / 2 - 2} cy={Y(d)} r="2" />
            <circle cx={VW - RAIL / 2 - 2} cy={Y(1 + d)} r="2" />
          </g>
        ))}
      </g>
      {/* chrome caps on the rail round each pocket, kept inside the frame */}
      <clipPath id="pool-frame">
        <rect x="1" y="1" width={VW - 2} height={VH - 2} rx="15" />
      </clipPath>
      <g clipPath="url(#pool-frame)">
        {POCKETS.map((q, i) => {
          const side = i === 2 || i === 3;
          const cx =
            X(q.x) + (side ? (q.x < 0.5 ? -4 : 4) : q.x < 0.5 ? -3 : 3);
          const cy = Y(q.y) + (side ? 0 : q.y < 1 ? -3 : 3);
          return side ? (
            <g key={i}>
              <ellipse
                cx={cx}
                cy={cy}
                rx="15"
                ry="24"
                fill="url(#pool-chrome)"
              />
              <ellipse
                cx={cx}
                cy={cy}
                rx="15"
                ry="24"
                fill="none"
                stroke="#2c3038"
                strokeWidth="1.2"
              />
            </g>
          ) : (
            <g key={i}>
              <circle cx={cx} cy={cy} r="27" fill="url(#pool-chrome)" />
              <circle
                cx={cx}
                cy={cy}
                r="27"
                fill="none"
                stroke="#2c3038"
                strokeWidth="1.2"
              />
            </g>
          );
        })}
      </g>
      {/* the cloth, darker under the cushions and along its edges */}
      <rect
        x={L - CUSHION}
        y={T - CUSHION}
        width={WIDTH * S + CUSHION * 2}
        height={LENGTH * S + CUSHION * 2}
        fill="#0e356d"
      />
      <rect
        x={L}
        y={T}
        width={WIDTH * S}
        height={LENGTH * S}
        fill="url(#pool-cloth)"
      />
      <rect
        x={L}
        y={T}
        width={WIDTH * S}
        height="12"
        fill="url(#pool-edge-t)"
      />
      <rect
        x={L}
        y={Y(LENGTH) - 12}
        width={WIDTH * S}
        height="12"
        fill="url(#pool-edge-b)"
      />
      <rect
        x={L}
        y={T}
        width="12"
        height={LENGTH * S}
        fill="url(#pool-edge-l)"
      />
      <rect
        x={Rt - 12}
        y={T}
        width="12"
        height={LENGTH * S}
        fill="url(#pool-edge-r)"
      />
      {/* the throats of the pockets */}
      {throats.map((t, i) => (
        <polygon key={i} points={poly(t)} fill="url(#pool-throat)" />
      ))}
      {/* the cushions, lit along the nose */}
      <g fill="url(#pool-cushion)">
        {cushions.map((p, i) => (
          <polygon key={i} points={poly(p)} />
        ))}
      </g>
      <g
        stroke="#5ea4f0"
        strokeOpacity=".8"
        strokeWidth="1.1"
        strokeLinecap="round"
      >
        {noses.map(([x1, y1, x2, y2], i) => (
          <line key={i} x1={X(x1)} y1={Y(y1)} x2={X(x2)} y2={Y(y2)} />
        ))}
      </g>
      {/* the holes: a leather lip, a deep black, and the far wall catching a little light */}
      {POCKETS.map((q, i) => {
        const cx = X(q.x);
        const cy = Y(q.y);
        const r = q.r * S * 0.74;
        return (
          <g key={i}>
            <circle cx={cx} cy={cy} r={r + 2.2} fill="#0c0c0f" />
            <circle cx={cx} cy={cy} r={r} fill="url(#pool-hole)" />
            <path
              d={`M${cx + r * 0.72 * Math.cos(-0.3)} ${cy + r * 0.72 * Math.sin(-0.3)} A${r * 0.72} ${r * 0.72} 0 0 1 ${cx + r * 0.72 * Math.cos(1.9)} ${cy + r * 0.72 * Math.sin(1.9)}`}
              fill="none"
              stroke="#fff"
              strokeOpacity=".09"
              strokeWidth={r * 0.3}
              strokeLinecap="round"
            />
            <circle
              cx={cx}
              cy={cy}
              r={r + 2.2}
              fill="none"
              stroke="#000"
              strokeOpacity=".6"
              strokeWidth="1"
            />
          </g>
        );
      })}
      {/* the head string and the foot spot, faint */}
      <line
        x1={L + 4}
        x2={Rt - 4}
        y1={Y(HEAD_Y)}
        y2={Y(HEAD_Y)}
        stroke="#cfe3ff"
        strokeOpacity=".22"
        strokeWidth="1.2"
      />
      <circle
        cx={X(0.5)}
        cy={Y(HEAD_Y)}
        r="1.8"
        fill="#cfe3ff"
        fillOpacity=".45"
      />
      <circle cx={X(0.5)} cy={Y(0.5)} r="1.8" fill="#cfe3ff" fillOpacity=".3" />
    </>
  );
});

/** A ball, lit from the top left, with its number on a white disc and a shadow on the cloth. */
function Ball({ n }: { n: number }) {
  const r = R * S;
  return (
    <>
      <ellipse
        cx={r * 0.28}
        cy={r * 0.38}
        rx={r * 1.02}
        ry={r * 0.9}
        fill="#000"
        opacity=".32"
      />
      {n > 8 ? (
        <g clipPath="url(#pool-ball)">
          <circle r={r} fill="#f4f1ea" />
          <rect
            x={-r}
            y={-r * 0.52}
            width={r * 2}
            height={r * 1.04}
            fill={colourOf(n)}
          />
        </g>
      ) : (
        <circle r={r} fill={colourOf(n)} />
      )}
      {n > 0 && (
        <>
          <circle r={r * 0.46} fill="#f8f6f0" />
          <text y={r * 0.2} textAnchor="middle" className="pool-num">
            {n}
          </text>
        </>
      )}
      <circle r={r} fill="url(#pool-gloss)" />
      <circle
        r={r - 0.3}
        fill="none"
        stroke="#000"
        strokeOpacity=".35"
        strokeWidth=".6"
      />
    </>
  );
}

/** The cue, from just behind the ball back along `dir`: tip, ferrule, maple shaft, a red wrapped butt. */
function Cue({
  x,
  y,
  dx,
  dy,
  back,
  len,
}: {
  x: number;
  y: number;
  dx: number;
  dy: number;
  back: number;
  len: number;
}) {
  const at = (d: number) => ({ x: X(x - dx * d), y: Y(y - dy * d) });
  const a = at(back);
  const b = at(back + len);
  const ang = (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  const L = Math.hypot(b.x - a.x, b.y - a.y);
  return (
    <g transform={`translate(${a.x} ${a.y}) rotate(${ang})`}>
      {/* its shadow on the cloth */}
      <rect
        x="6"
        y="7"
        width={L}
        height="7"
        rx="3.5"
        fill="#000"
        opacity=".28"
      />
      <rect x="0" y="-2.2" width="4" height="4.4" rx="1.2" fill="#5b8fd8" />
      <rect x="4" y="-2.4" width="5" height="4.8" fill="#f7f4ec" />
      <path
        d={`M9 -2.6 L${L * 0.62} -3.6 L${L * 0.62} 3.6 L9 2.6 Z`}
        fill="url(#pool-cue)"
      />
      <path
        d={`M${L * 0.62} -3.6 L${L} -5 L${L} 5 L${L * 0.62} 3.6 Z`}
        fill="#b3202a"
      />
      {[0.7, 0.78, 0.86].map((k) => (
        <rect
          key={k}
          x={L * k}
          y={-4.6}
          width={L * 0.03}
          height={9.2}
          fill="#f2ede2"
        />
      ))}
      <rect x={L - 8} y="-5" width="8" height="10" rx="2" fill="#2a1a12" />
      <path
        d={`M9 -2.2 L${L} -4.2`}
        stroke="#fff"
        strokeOpacity=".35"
        strokeWidth="1"
      />
    </g>
  );
}

export interface FlatHandle {
  balls(p: ArrayLike<number>, sinks?: Sink[]): void;
  at(x: number, y: number): Spot | null;
}

/** The table drawn flat, for a phone that can't draw the 3D one. `lying`: across the screen, the head end on the left. */
export function FlatTable({ view, pos, lying, ref }: { view: View; pos: ArrayLike<number>; lying: boolean; ref: Ref<FlatHandle> }) {
  const sheet = useRef<SVGGElement>(null);
  const els = useRef<(SVGGElement | null)[]>([]);
  useImperativeHandle(ref, () => ({
    balls(p, sinks = []) {
      for (let i = 0; i < BALLS; i++) {
        const el = els.current[i];
        if (!el) continue;
        const sink = sinks.find((s) => s.ball === i && s.u < 1);
        const u = sink ? sink.u * sink.u : 0;
        el.style.display = sink || p[i * 2] !== OFF ? "" : "none";
        el.style.opacity = sink ? String(1 - u * 0.85) : "";
        const x = sink ? sink.from.x + (sink.to.x - sink.from.x) * u : p[i * 2];
        const y = sink ? sink.from.y + (sink.to.y - sink.from.y) * u : p[i * 2 + 1];
        el.setAttribute("transform", `translate(${X(x)} ${Y(y)}) scale(${1 - 0.45 * u})`);
      }
    },
    at(x, y) {
      const m = sheet.current?.getScreenCTM();
      if (!m) return null;
      const p = new DOMPoint(x, y).matrixTransform(m.inverse());
      return { x: (p.x - RAIL) / S, y: (p.y - RAIL) / S };
    },
  }));
  const { aim, inHand, calling, call } = view;
  const g = aim?.guide;
  return (
    <svg className="poolm-flat" viewBox={lying ? `0 0 ${VH} ${VW}` : `0 0 ${VW} ${VH}`} aria-hidden="true">
      <g ref={sheet} transform={lying ? `translate(${VH} 0) rotate(90)` : undefined}>
        <TableArt />
        {inHand === "kitchen" && <rect x={X(0)} y={Y(HEAD_Y)} width={S} height={Y(2) - Y(HEAD_Y)} className="poolm-kitchen" />}
        {calling &&
          POCKETS.map((q, k) => (
            <circle key={k} cx={X(q.x)} cy={Y(q.y)} r={q.r * S * 0.9} className={`poolm-pocket${k === call ? " poolm-pocket--called" : ""}`} />
          ))}
        {g && (
          <g className="poolm-guide">
            <line x1={X(g.from.x)} y1={Y(g.from.y)} x2={X(g.to.x)} y2={Y(g.to.y)} />
            <circle cx={X(g.to.x)} cy={Y(g.to.y)} r={R * S} className="poolm-ghost" />
            {g.hit && (
              <>
                <line x1={X(pos[g.hit.ball * 2])} y1={Y(pos[g.hit.ball * 2 + 1])} x2={X(g.hit.object.x)} y2={Y(g.hit.object.y)} />
                <line x1={X(g.hit.ghost.x)} y1={Y(g.hit.ghost.y)} x2={X(g.hit.cue.x)} y2={Y(g.hit.cue.y)} className="poolm-guide__cue" />
              </>
            )}
            {g.bounce && <line x1={X(g.to.x)} y1={Y(g.to.y)} x2={X(g.bounce.x)} y2={Y(g.bounce.y)} className="poolm-guide__cue" />}
          </g>
        )}
        {Array.from({ length: BALLS }, (_, n) => (
          <g key={n} ref={(el) => void (els.current[n] = el)}>
            <g transform={lying ? "rotate(-90)" : undefined}>
              <Ball n={n} />
            </g>
          </g>
        ))}
        {inHand && aim && <circle cx={X(aim.cue.x)} cy={Y(aim.cue.y)} r={R * S * 1.9} className="poolm-inhand" />}
        {aim && <Cue x={aim.cue.x} y={aim.cue.y} dx={Math.cos(aim.angle)} dy={Math.sin(aim.angle)} back={standOff(aim.power)} len={STICK_LEN} />}
      </g>
    </svg>
  );
}
