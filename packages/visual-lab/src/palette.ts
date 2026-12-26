/**
 * Concrete Midnight palette, semantic tone colours and pointer colours for renderers that cannot
 * read CSS custom properties (native GPU canvases such as Skia). Kept equal to `css/tokens.css`
 * and `src/pointers.ts` by `test/palette.test.js`.
 */

/** Midnight's colour palette, mirroring the defaults in `css/tokens.css` and `lab-player/css/themes.css`. */
export const MIDNIGHT_PALETTE = {
  bg: '#060a18',
  bgElevated: '#0b1228',
  surface: '#0f1833',
  surface2: '#142045',
  border: 'rgba(125, 165, 255, 0.14)',
  borderStrong: 'rgba(125, 165, 255, 0.28)',
  text: '#e8edfb',
  textMuted: '#9aa6c7',
  textDim: '#6a769a',
  cyan: '#22d3ee',
  green: '#34d399',
  amber: '#fbbf24',
  pink: '#f472b6',
  violet: '#a78bfa',
  red: '#f87171',
  indigo: '#818cf8',
  orange: '#fb923c',
  onAccent: '#04121a',
  node: '#142045',
  nodeStroke: 'rgba(125, 165, 255, 0.28)',
  nodeText: '#e8edfb',
  edge: 'rgba(125, 165, 255, 0.34)',
} as const;

/** Concrete hex colour for each semantic tone in `css/tokens.css` (including aliases). */
export const TONE_HEX: Readonly<Record<string, string>> = {
  current: MIDNIGHT_PALETTE.amber,
  active: MIDNIGHT_PALETTE.amber,
  compare: MIDNIGHT_PALETTE.violet,
  discovered: MIDNIGHT_PALETTE.cyan,
  new: MIDNIGHT_PALETTE.cyan,
  done: MIDNIGHT_PALETTE.green,
  found: MIDNIGHT_PALETTE.green,
  path: MIDNIGHT_PALETTE.green,
  target: MIDNIGHT_PALETTE.pink,
  error: MIDNIGHT_PALETTE.red,
  removed: MIDNIGHT_PALETTE.red,
  muted: MIDNIGHT_PALETTE.textDim,
  unreviewed: MIDNIGHT_PALETTE.violet,
  waiting: MIDNIGHT_PALETTE.violet,
  existing: MIDNIGHT_PALETTE.indigo,
  pressure: MIDNIGHT_PALETTE.orange,
  warning: MIDNIGHT_PALETTE.orange,
};

/** Default concrete hex colours for common pointer names, matching `src/pointers.ts`. */
export const POINTER_HEX: Readonly<Record<string, string>> = {
  i: MIDNIGHT_PALETTE.cyan,
  j: MIDNIGHT_PALETTE.pink,
  k: MIDNIGHT_PALETTE.violet,
  left: MIDNIGHT_PALETTE.cyan,
  low: MIDNIGHT_PALETTE.cyan,
  lo: MIDNIGHT_PALETTE.cyan,
  l: MIDNIGHT_PALETTE.cyan,
  right: MIDNIGHT_PALETTE.pink,
  high: MIDNIGHT_PALETTE.pink,
  hi: MIDNIGHT_PALETTE.pink,
  r: MIDNIGHT_PALETTE.pink,
  start: MIDNIGHT_PALETTE.cyan,
  end: MIDNIGHT_PALETTE.pink,
  mid: MIDNIGHT_PALETTE.amber,
  slow: MIDNIGHT_PALETTE.green,
  fast: MIDNIGHT_PALETTE.pink,
  head: MIDNIGHT_PALETTE.green,
  tail: MIDNIGHT_PALETTE.violet,
  curr: MIDNIGHT_PALETTE.amber,
  cur: MIDNIGHT_PALETTE.amber,
  prev: MIDNIGHT_PALETTE.violet,
  next: MIDNIGHT_PALETTE.cyan,
  top: MIDNIGHT_PALETTE.amber,
  front: MIDNIGHT_PALETTE.green,
  rear: MIDNIGHT_PALETTE.violet,
  root: MIDNIGHT_PALETTE.green,
};

/** Resolves a semantic tone name to its Midnight hex colour, or undefined if unset. */
export function resolveToneColor(tone?: string | null): string | undefined {
  if (!tone) return undefined;
  return TONE_HEX[tone] ?? tone;
}

/** Resolves a pointer's Midnight hex colour: its tone's, else its name's, else cyan. */
export function resolvePointerColor(name: string, tone?: string | null): string {
  if (tone) return TONE_HEX[tone] ?? tone;
  return POINTER_HEX[name] ?? MIDNIGHT_PALETTE.cyan;
}
