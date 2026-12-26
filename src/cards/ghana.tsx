import { P } from '../components/crew/paper/folds'
import type { Art } from './art'
import { Ball, Star } from './bits'

/* Home, on a postage stamp. The bitten edge takes 18 off every side. */

const Wheel = ({ x }: { x: number }) => <g transform={`translate(${x} 254)`}><circle r="38" fill="none" stroke="#2a2430" strokeWidth="7" /><circle r="33" fill="none" stroke="#fff" strokeOpacity=".5" strokeWidth="1.500" />{[0, 30, 60, 90, 120, 150].map((a) => <path key={a} d="M0 -34V34" stroke="#8d8794" strokeWidth="1.800" transform={`rotate(${a})`} />)}<circle r="6" fill="#d9d4cc" /></g>
export const ICE_BIKE: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#ffb59a" /><P d="M0 0H300L0 190Z" c="#ffc7b0" /><P d="M0 120H70V250H0Z" c="#f28a6e" /><P d="M70 90H164V250H70Z" c="#f7dfb0" /><P d="M130 90H164V250H124Z" c="#ecce96" /><P d="M164 134H300V250H164Z" c="#74bfae" /><P d="M60 90L78 70H156L174 90Z" c="#c65a40" />{[[86, 116], [118, 116], [190, 158], [226, 158], [258, 158]].map(([x, y]) => <P key={x} d={`M${x} ${y}h20v28h-20z`} c="#3f5870" />)}<P d="M0 246H300V320H0Z" c="#a65238" /><P d="M0 246H300L130 266H0Z" c="#ba6448" /></>,
  near: (
    <>
      <ellipse cx="154" cy="294" rx="126" ry="7" fill="#4a1c10" opacity=".4" />
      <Wheel x={82} /><Wheel x={226} />
      {/* the frame */}
      <path d="M82 254L118 196L190 196L226 254M118 196L152 254L190 196M82 254H152" fill="none" stroke="#2c55b8" strokeWidth="8" strokeLinejoin="round" /><path d="M118 196L112 178M190 196L184 160" stroke="#2c55b8" strokeWidth="8" /><P d="M94 170H132L126 181H100Z" c="#3a2416" /><path d="M184 162L166 152" stroke="#2a2430" strokeWidth="7" strokeLinecap="round" /><circle cx="152" cy="254" r="9" fill="#d9d4cc" /><path d="M152 254L164 270" stroke="#5b5561" strokeWidth="5" /><P d="M157 268H174V274H157Z" c="#2a2430" />
      {/* the cool box, and the horn */}
      <P d="M182 116H272V194H182Z" c="#fffaf0" /><P d="M232 116H272V194H224Z" c="#dfe6ea" /><P d="M178 102H276V120H178Z" c="#2c6fd6" /><P d="M232 102H276V120H230Z" c="#1f55ad" /><P d="M182 176H272V194H182Z" c="#2c6fd6" />
      <P d="M208 132H246L238 158H216Z" c="#ffd23c" /><P d="M227 132H246L238 158H227Z" c="#e8ac1c" /><P d="M212 158H242V166H212Z" c="#e2503a" />
      <P d="M150 146L170 152L166 160L148 156Z" c="#e8ac1c" /><P d="M130 136L150 146V157L128 162Z" c="#ffd257" /><circle cx="172" cy="157" r="7" fill="#c2392f" />
      {/* the first customer */}
      <path d="M-6 214L34 176L58 152" fill="none" stroke="#7b4a30" strokeWidth="19" strokeLinecap="round" strokeLinejoin="round" /><P d="M-6 194L20 176L36 196L6 226H-6Z" c="#2f9a5c" />
      <g transform="rotate(12 66 116)"><P d="M44 78H88V146H44Z" c="#fffaf0" /><P d="M68 78H88V146H68Z" c="#d9e4ea" /><P d="M44 98H88V126H44Z" c="#2c6fd6" /><P d="M44 78H88L84 72H48Z" c="#c9d6de" /><circle cx="66" cy="112" r="9" fill="#fffaf0" /></g>
      <path d="M50 146L66 137M54 156L71 146" stroke="#935c3c" strokeWidth="9" strokeLinecap="round" />
    </>
  ),
}

const BLOCKS = ['#2c7d4d', '#f3b83a', '#c2392f', '#221a14']
export const LOOM: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#6fae7c" /><P d="M0 0H300L0 240Z" c="#83bf8f" /><P d="M0 232H300V320H0Z" c="#c98a55" /><P d="M0 232H300L110 256H0Z" c="#d99e6a" /><circle cx="244" cy="70" r="24" fill="#ffe08a" /></>,
  near: (
    <>
      {/* four posts and their beams */}
      <P d="M52 70H66V282H52ZM234 70H248V282H234Z" c="#8a5636" /><P d="M60 70H66V282H60ZM242 70H248V282H242Z" c="#653b23" /><P d="M84 52H94V210H84ZM206 52H216V210H206Z" c="#6f4329" />
      <P d="M36 78H264V92H36Z" c="#a4693f" /><P d="M36 87H264V92H36Z" c="#7a4828" /><P d="M76 54H224V62H76Z" c="#8a5636" />
      {/* threads going up to the back beam */}
      {Array.from({ length: 15 }, (_, i) => <path key={i} d={`M${120 + i * 4.3} 62L${109 + i * 5.9} 152`} stroke={i % 3 ? '#fff3da' : '#f3b83a'} strokeWidth="2" />)}
      <P d="M94 140H206V154H94Z" c="#c98a55" /><P d="M94 149H206V154H94Z" c="#96572f" /><P d="M98 118H202V124H98Z" c="#96572f" />
      {/* the cloth, coming at you */}
      {[0, 1, 2, 3, 4, 5].map((r) => {
        const y = 154 + r * 13 + r * r * 2.7, y1 = 154 + (r + 1) * 13 + (r + 1) ** 2 * 2.7, w = 84 + r * 14, w1 = w + 14
        return [0, 1, 2, 3].map((q) => { const x = 150 - w / 2 + (q * w) / 4, x1 = 150 - w1 / 2 + (q * w1) / 4, a = BLOCKS[(q + r * 3) % 4], b = BLOCKS[(q + r * 3 + 1) % 4], h = y1 - y; return <g key={`${r}${q}`}><P d={`M${x} ${y}h${w / 4 + 0.4}L${x1 + w1 / 4 + 0.4} ${y1 + 0.4}h${-w1 / 4 - 0.4}Z`} c={a} />{(q + r) % 2 ? [0.2, 0.6].map((k) => <P key={k} d={`M${x} ${y + h * k}h${w / 4}v${h * 0.2}h${-w / 4}z`} c={b} />) : <P d={`M${x + w / 8} ${y + h * 0.15}L${x + w / 4 - 3} ${y + h / 2}L${x + w / 8} ${y + h * 0.85}L${x + 3} ${y + h / 2}Z`} c={b} />}</g> })
      })}
      {/* the shuttle */}
      <g transform="rotate(-10 226 196)"><P d="M190 196L214 186H246L270 196L246 206H214Z" c="#fbd9a0" /><P d="M190 196H270L246 206H214Z" c="#d8a45f" /><P d="M216 191H244V201H216Z" c="#c2392f" /></g>
      <Ball x={46} y={270} r={17} c={['#f3b83a', '#d0912a']} /><Ball x={72} y={284} r={14} c={['#c2392f', '#962a22']} /><Ball x={258} y={276} r={17} c={['#2c7d4d', '#1f6039']} />
    </>
  ),
}

const burst = (x: number, y: number, r: number, c: string) => Array.from({ length: 12 }, (_, i) => <path key={`${x}${i}`} d={`M0 ${-r * 0.35}L-2.500 ${-r}L0 ${-r * 1.12}L2.500 ${-r}Z`} fill={c} transform={`translate(${x} ${y}) rotate(${i * 30})`} />)
export const STAR_GATE: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#1c2c66" /><P d="M0 0H300L0 240Z" c="#26397c" />{burst(66, 82, 38, '#ffd23c')}{burst(236, 70, 32, '#ff7a6b')}{burst(252, 150, 20, '#7fe0a4')}<P d="M0 252H300V320H0Z" c="#c9a77e" /><P d="M0 252H300L120 276H0Z" c="#dcbf9a" /></>,
  near: (
    <>
      <P d="M56 156H244V262H56Z" c="#fffaf0" /><P d="M178 156H244V262H170Z" c="#dccfb8" />
      <P d="M48 262H252V272H48Z" c="#cbbb9d" /><P d="M48 148H252V160H48Z" c="#fffdf8" /><P d="M176 148H252V160H176Z" c="#e8dcc6" />
      <P d="M96 106H204V148H96Z" c="#fffaf0" /><P d="M168 106H204V148H164Z" c="#dccfb8" /><P d="M88 98H212V108H88Z" c="#fffdf8" /><P d="M168 98H212V108H168Z" c="#e8dcc6" />
      {/* the three ways through */}
      <P d="M126 262V200Q150 168 174 200V262Z" c="#26397c" /><P d="M150 184Q164 186 174 200V262H164V206Z" c="#1a2958" /><P d="M74 262V214Q90 192 106 214V262Z" c="#26397c" /><P d="M194 262V214Q210 192 226 214V262Z" c="#1a2958" />
      <circle cx="150" cy="54" r="42" fill="#ffd861" /><path d="M150 12A42 42 0 0 1 150 96Z" fill="#f5bf3c" /><P d="M126 98L134 84H166L174 98Z" c="#cbbb9d" /><Star x={150} y={56} r={31} c={['#3a3344', '#17131c']} />
      <text x="150" y="134" textAnchor="middle" fontSize="20" fontWeight="800" fill="#3a2c1c">6 March</text>
      {/* flags all the way across */}
      <path d="M10 168Q50 196 60 172M240 172Q256 196 292 164" fill="none" stroke="#fff3da" strokeWidth="2" />
      {[[22, 178], [40, 184], [254, 185], [272, 179]].map(([x, y], i) => <P key={x} d={`M${x - 8} ${y - 3}h16l-8 18z`} c={['#d2433a', '#ffd23c', '#2f9a5c', '#d2433a'][i]} />)}
      {/* people who came to see it */}
      {[[40, '#d2433a', '#7b4a30'], [64, '#ffd23c', '#613824'], [90, '#2f9a5c', '#935c3c'], [116, '#fffaf0', '#7b4a30'], [142, '#d2433a', '#613824'], [168, '#ffd23c', '#7b4a30'], [194, '#2f9a5c', '#613824'], [220, '#fffaf0', '#935c3c'], [246, '#d2433a', '#7b4a30'], [268, '#ffd23c', '#613824']].map(([x, c, s], i) => <g key={x as number} transform={`translate(${x} ${304 + (i % 3) * 5})`}><P d="M-14 24Q-14 -4 0 -4T14 24Z" c={c as string} /><circle cy="-13" r="9" fill={s as string} />{i % 3 === 1 && <><P d="M11 4L18 -34H21L15 8Z" c={s as string} /><P d="M20 -36L40 -30L21 -22Z" c="#2f9a5c" /></>}</g>)}
    </>
  ),
}
