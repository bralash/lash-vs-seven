import { P } from '../components/crew/paper/folds'
import type { Art } from './art'
import { Ball, Tea } from './bits'

/* Where the games are played, as you'd remember them. An arch cuts the top corners off every one. */

const Jar = ({ x, y, c }: { x: number; y: number; c: [string, string] }) => (
  <g transform={`translate(${x} ${y})`}>
    <P d="M-19 -44Q-19 -50 -12 -52H12Q19 -50 19 -44V0H-19Z" c="#8fc4b4" /><P d="M4 -52H12Q19 -50 19 -44V0H4Z" c="#6fa899" />
    {[[-10, -7], [3, -6], [12, -10], [-4, -17], [9, -21], [-11, -20], [0, -29]].map(([a, b]) => <Ball key={a} x={a} y={b} r={6.5} c={c} />)}
    <P d="M-15 -62H15V-51H-15Z" c="#e2503a" /><P d="M3 -62H15V-51H3Z" c="#b43523" />
  </g>
)
const Tin = ({ x, y, c, d }: { x: number; y: number; c: string; d: string }) => <g transform={`translate(${x} ${y})`}><P d="M-13 -40H13V0H-13Z" c={c} /><P d="M3 -40H13V0H3Z" c={d} /><P d="M-13 -28H13V-14H-13Z" c="#fff3da" /><P d="M-14 -43H14V-38H-14Z" c="#d9d4cc" /></g>
const Packet = ({ x, y, c, d }: { x: number; y: number; c: string; d: string }) => <g transform={`translate(${x} ${y})`}><P d="M-14 -48L-10 -52H10L14 -48V0H-14Z" c={c} /><P d="M2 -52H10L14 -48V0H2Z" c={d} /><circle cx="-1" cy="-28" r="7" fill="#fff3da" /></g>
export const SHOP: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#1f5a48" /><P d="M0 0H150L0 250Z" c="#286b57" /></>,
  near: (
    <>
      <Packet x={104} y={86} c="#e8b23a" d="#c48d1f" /><Packet x={136} y={86} c="#d2433a" d="#a8302a" /><Packet x={168} y={86} c="#4aa7a0" d="#358882" /><Packet x={200} y={86} c="#f3e5cf" d="#d8c6a6" />
      <P d="M0 86H300V96H0Z" c="#8a5430" /><P d="M0 96H300V101H0Z" c="#5d351d" />
      <Jar x={46} y={164} c={['#f07a5a', '#cc5438']} /><Jar x={92} y={164} c={['#ffd257', '#e0a92c']} /><Jar x={138} y={164} c={['#9ccf6a', '#73a845']} /><Tin x={180} y={164} c="#e2593a" d="#b43f27" /><Tin x={212} y={164} c="#3d62c9" d="#2c479c" /><Tin x={244} y={164} c="#e8b23a" d="#c48d1f" /><Tin x={276} y={164} c="#2f8a55" d="#216540" />
      <P d="M0 164H300V174H0Z" c="#8a5430" /><P d="M0 174H300V179H0Z" c="#5d351d" />
      {/* sachets on a string */}
      {[34, 60, 86].map((x, i) => <g key={x}><P d={`M${x - 11} 186h22v34h-22z`} c={['#4b66ea', '#ffd23c', '#ef8fae'][i]} /><P d={`M${x + 2} 186h9v34h-9z`} c={['#3248c4', '#e2a91b', '#d56c90'][i]} /></g>)}<P d="M12 184H110V188H12Z" c="#f3e5cf" />
      {/* the shop's cat, who is closed */}
      <P d="M190 246L182 228L196 212L230 206L258 216L268 236L262 248Z" c="#f0a04b" /><P d="M230 206L258 216L268 236L262 248H222Z" c="#cf7d2c" /><P d="M178 226L180 206L190 214H202L212 206L214 226L204 240H188Z" c="#f7b365" /><P d="M198 214H202L212 206L214 226L204 240H198Z" c="#e08f3a" /><path d="M184 225q4 4 8 0M201 225q4 4 8 0" fill="none" stroke="#5a2f12" strokeWidth="2.500" strokeLinecap="round" /><P d="M196 230h5l-2.500 3.500z" c="#5a2f12" /><path d="M262 244Q288 246 280 226" fill="none" stroke="#cf7d2c" strokeWidth="9" strokeLinecap="round" />
      <P d="M0 246H300V266H0Z" c="#d99a5b" /><P d="M0 246H300L0 258Z" c="#e8b074" /><P d="M0 266H300V330H0Z" c="#a7673a" /><P d="M0 266H300V271H0Z" c="#7a4526" />{[60, 150, 240].map((x) => <P key={x} d={`M${x - 1} 271h3v60h-3z`} c="#7a4526" />)}
      <P d="M88 236H164Q160 262 142 262H110Q92 262 88 236Z" c="#fffaf0" /><P d="M126 236H164Q160 262 142 262H126Z" c="#dccbb4" /><ellipse cx="126" cy="236" rx="38" ry="6" fill="#d2433a" /><ellipse cx="126" cy="236" rx="33" ry="4" fill="#8a2a22" />{[108, 122, 137].map((x, i) => <Ball key={x} x={x} y={229 - (i % 2) * 5} r={10} c={i === 1 ? ['#6f86ff', '#3f56d8'] : ['#ff9a5c', '#e0602a']} />)}
    </>
  ),
}

export const TREE: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#ffd28a" /><P d="M0 0H300L0 220Z" c="#ffdea3" /><P d="M0 196H300V320H0Z" c="#cf7747" /><P d="M0 196H300L120 226H0Z" c="#de8d5d" /><P d="M210 200V158L246 126L286 158V200Z" c="#b8683f" /><P d="M246 126L286 158V200H246Z" c="#96502e" /><P d="M200 164L246 112L296 164Z" c="#e0b35a" /><P d="M246 112L296 164H246Z" c="#c0913b" /><P d="M236 200V172H254V200Z" c="#5a2f1b" /></>,
  near: (
    <>
      {/* trunk and roots */}
      <P d="M112 226Q136 190 130 118H178Q174 190 204 226L230 236L186 236L158 228L126 238L82 234Z" c="#8a5636" /><P d="M158 118H178Q174 190 204 226L230 236L186 236L158 228Z" c="#653b23" /><P d="M130 130L96 96L104 90L140 112ZM176 132L216 98L208 90L168 112Z" c="#653b23" />
      {/* leaves */}
      <P d="M18 112L34 66L80 28L150 12L222 28L268 66L284 112L250 138L196 128L150 142L104 128L52 140Z" c="#4a9a5a" /><P d="M150 12L222 28L268 66L284 112L250 138L196 128L150 142Z" c="#357a46" /><P d="M34 66L80 28L150 12L118 60L70 92L18 112Z" c="#69b872" /><P d="M150 12L118 60L160 96L222 28Z" c="#57a866" />
      {[[78, 122], [120, 114], [206, 112], [244, 124]].map(([x, y]) => <Ball key={x} x={x} y={y} r={8} c={['#ffb648', '#e8842a']} />)}
      {/* the mat, the board, two stools */}
      <P d="M62 268L238 268L268 306H32Z" c="#f3e3b8" /><P d="M150 268H238L268 306H150Z" c="#e2cc97" /><P d="M62 268H74L46 306H32ZM226 268H238L268 306H254Z" c="#c2392f" />
      <P d="M96 270H204L212 288H88Z" c="#c98350" /><P d="M88 288H212V296H88Z" c="#6d3b20" />{[0, 1, 2, 3, 4, 5].map((i) => <g key={i}><ellipse cx={105 + i * 18} cy="275" rx="6.500" ry="2.800" fill="#5b321c" /><ellipse cx={103 + i * 18.800} cy="283.500" rx="7" ry="3" fill="#5b321c" /></g>)}
      <P d="M20 236H76L70 246H26Z" c="#e0a162" /><P d="M48 236H76L70 246H48Z" c="#b97a40" /><P d="M34 246H62L68 268H28Z" c="#a9683a" /><P d="M48 246H62L68 268H48Z" c="#7f4a27" />
      <Ball x={256} y={250} r={11} c={['#ffd257', '#eda62c']} /><Ball x={274} y={256} r={11} c={['#ff9a5c', '#e0602a']} /><Ball x={262} y={262} r={10} c={['#a9d46a', '#7cae42']} />
    </>
  ),
}

const Bottle = ({ x, y, s = 1, c, d }: { x: number; y: number; s?: number; c: string; d: string }) => <g transform={`translate(${x} ${y}) scale(${s})`}><P d="M-10 0V-38Q-10 -48 -5 -54V-72H5V-54Q10 -48 10 -38V0Z" c={c} /><P d="M1 -72H5V-54Q10 -48 10 -38V0H1Z" c={d} /><P d="M-10 -32H10V-14H-10Z" c="#fff3da" /><P d="M-6 -77H6V-71H-6Z" c="#d9d4cc" /></g>
export const KIOSK: Art = {
  far: <><P d="M0 0H300V320H0Z" c="#7fc9e6" /><P d="M0 0H300L0 200Z" c="#9ad7ee" /><P d="M0 236H300V320H0Z" c="#d9b48a" /><P d="M0 236H300L90 256H0Z" c="#e7c8a2" /></>,
  near: (
    <>
      <P d="M44 78H256V246H44Z" c="#f7bf33" /><P d="M186 78H256V246H170Z" c="#dd9f1c" /><P d="M44 172H256V246H44Z" c="#2c55b8" /><P d="M178 172H256V246H170Z" c="#1f3f90" />
      <P d="M28 84L52 50H248L272 84Z" c="#b9bdc4" /><P d="M150 50H248L272 84H150Z" c="#93989f" />{[70, 94, 118, 142, 166, 190, 214].map((x) => <P key={x} d={`M${x + 4} 50h3l${(x - 146) * 0.18} 34h-4z`} c="#7d828a" />)}
      {/* the hatch, propped open */}
      <P d="M76 106H224V170H76Z" c="#3a2416" /><P d="M76 150H224V170H76Z" c="#54351f" />{[92, 110, 128].map((x, i) => <Bottle key={x} x={x} y={158} s={0.5} c={['#e2593a', '#ff9a3c', '#3f9a62'][i]} d={['#b43f27', '#dd7a1f', '#2d7a4c'][i]} />)}{[158, 180, 202].map((x, i) => <P key={x} d={`M${x - 9} 136h18v24h-18z`} c={['#ef8fae', '#fff3da', '#4aa7a0'][i]} />)}
      <P d="M70 106H230L250 80H50Z" c="#e2503a" />{[0, 1, 2, 3].map((i) => <P key={i} d={`M${70 + i * 40 + 20} 106h20l${(i - 1) * 5 + 2.500} -26h-25z`} c="#fff3da" />)}
      <P d="M68 168H232V178H68Z" c="#fff3da" /><P d="M68 178H232V182H68Z" c="#c8ab7d" />
      {/* the painted table */}
      <P d="M70 250H78L74 316H64ZM222 250H230L236 316H226Z" c="#1d6b67" />
      <P d="M56 232H244L272 270H28Z" c="#3fb0a6" /><P d="M150 232H244L272 270H150Z" c="#2f968d" /><P d="M28 270H272V279H28Z" c="#1d6b67" />
      <P d="M104 236H196L208 264H92Z" c="#c9472f" /><P d="M110 239H190L199 261H101Z" c="#fbeed3" />{[0, 1, 2, 3].map((r) => [0, 1, 2].map((q) => { const y = 239 + r * 5.5, l = 110 - r * 2.25, w = (80 + r * 4.5) / 6, x = l + (q * 2 + (r % 2)) * w; return <P key={`${r}${q}`} d={`M${x} ${y}h${w}v5.500h${-w}z`} c="#54433a" /> }))}
      {[[118, 242], [146, 242], [172, 242]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="5.500" ry="2.600" fill="#4b66ea" />)}{[[114, 257.500], [142, 257.500], [170, 257.500], [156, 252]].map(([x, y]) => <ellipse key={x} cx={x} cy={y} rx="6" ry="2.800" fill="#ff7a3d" />)}
      <Bottle x={74} y={256} s={0.86} c="#ff9a3c" d="#dd7a1f" /><Bottle x={232} y={258} s={0.86} c="#3f9a62" d="#2d7a4c" />
    </>
  ),
}

export const LATE_TABLE: Art = {
  far: (
    <>
      <P d="M0 0H300V320H0Z" c="#2a1d33" /><P d="M0 0H150V320H0Z" c="#32243d" />
      <P d="M40 66H120V170H40Z" c="#4c3a2e" /><P d="M47 73H113V163H47Z" c="#24406e" /><circle cx="92" cy="98" r="13" fill="#fff3cf" /><circle cx="98" cy="94" r="11.500" fill="#24406e" />{[[60, 90], [68, 126], [98, 138], [58, 148]].map(([x, y]) => <circle key={y} cx={x} cy={y} r="1.800" fill="#fff3cf" />)}<P d="M77 73H82V163H77ZM47 116H113V121H47Z" c="#4c3a2e" />
      <path d="M184 92L82 330H330L246 92Z" fill="#ffcf73" opacity=".3" />
    </>
  ),
  near: (
    <>
      {/* the empty chair */}
      <P d="M118 236V132L128 118H176L186 132V236H174V140H130V236Z" c="#7a4a2b" /><P d="M152 118H176L186 132V236H174V140H152Z" c="#55301a" />{[142, 158].map((x) => <P key={x} d={`M${x - 3} 140h7v90h-7z`} c="#6a3e23" />)}<P d="M128 168H176V178H128Z" c="#7a4a2b" />
      {/* the lamp */}
      <P d="M210 214V150Q210 116 214 98H220Q216 120 216 214Z" c="#e3b04a" /><P d="M178 104L198 58H234L254 104Z" c="#2f9a72" /><P d="M216 58H234L254 104H216Z" c="#1f7454" /><P d="M178 104H254L250 110H182Z" c="#fff0b8" /><P d="M192 222L200 212H228L236 222Z" c="#e3b04a" /><P d="M214 212H228L236 222H214Z" c="#b5832a" />
      {/* the table, and a game nobody finished */}
      <P d="M20 216H280L320 290H-20Z" c="#a5633a" /><P d="M150 216H280L320 290H150Z" c="#7f4727" /><P d="M-20 290H320V330H-20Z" c="#54301b" />
      <P d="M104 226H196L222 278H78Z" c="#2a3d3a" />{[0, 1, 2, 3, 4, 5].map((r) => { const y0 = 230 + r * 7.4, y1 = y0 + 7.4, w0 = 84 + r * 7, w1 = w0 + 7; return [0, 1, 2].map((q) => { const i = q * 2 + (r % 2); return <P key={`${r}${q}`} d={`M${150 - w0 / 2 + (i * w0) / 6} ${y0}h${w0 / 6}L${150 - w1 / 2 + ((i + 1) * w1) / 6} ${y1}h${-w1 / 6}Z`} c="#efe4cd" /> }) })}
      {[[122, 244, 0], [156, 238, 0], [178, 250, 0], [106, 270, 1], [142, 262, 1], [186, 272, 1]].map(([x, y, w]) => <g key={x}><P d={`M${x - 6} ${y}q5 -8 3 -15h6q-2 7 3 15z`} c={w ? '#fffaf0' : '#17131c'} /><circle cx={x} cy={y - 18} r="5" fill={w ? '#fffaf0' : '#17131c'} /></g>)}
      <Tea x={52} y={262} s={0.62} />
      <P d="M232 262L282 256L292 272L240 280Z" c="#c2473a" /><P d="M240 280L292 272V279L240 288Z" c="#fff3da" />
    </>
  ),
  shade: <><P d="M118 236V132L128 118H176L186 132V236H174V140H130V236ZM178 104L198 58H234L254 104H217V214L236 222H192L210 214V104ZM20 216H280L320 290V330H-20V290Z" c="#000" /></>,
}
