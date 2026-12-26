/** one panel of paper */
export const P = ({ d, c }: { d: string; c: string }) => <path d={d} fill={c} />

/** blocks of kente laid over a panel: every other square, `cols` across */
export const Weave = ({ x, y, w, cols, rows, h = 13, c }: { x: number; y: number; w: number; cols: number; rows: number; h?: number; c: string }) => (
  <path fill={c} d={Array.from({ length: cols * rows }, (_, i) => [i % cols, Math.floor(i / cols)]).filter(([a, b]) => (a + b) % 2 === 0).map(([a, b]) => `M${x + (a * w) / cols} ${y + b * h}h${w / cols}v${h}h${-w / cols}z`).join('')} />
)
