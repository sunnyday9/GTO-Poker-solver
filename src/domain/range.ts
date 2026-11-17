export const RANKS = 'AKQJT98765432';
const SUITS = 'cdhs';
export interface HandClass {
  label: string;
  row: number;
  column: number;
  kind: 'pair' | 'suited' | 'offsuit';
  combos: readonly (readonly [string, string])[];
  available: readonly (readonly [string, string])[];
}

function validCard(card: string): boolean { return /^[2-9TJQKA][cdhs]$/.test(card); }

/** 169 classes partition all 1,326 unordered private-card combinations. Block only public board cards. */
export function rangeMatrix(board: readonly string[] = []): HandClass[] {
  if (board.length > 5 || new Set(board).size !== board.length || board.some(c => !validCard(c))) throw new Error('Invalid board for range matrix.');
  const blocked = new Set(board);
  return Array.from({ length: 169 }, (_, index) => {
    const row = Math.floor(index / 13), column = index % 13;
    const kind = row === column ? 'pair' : row < column ? 'suited' : 'offsuit';
    const high = RANKS[Math.min(row, column)], low = RANKS[Math.max(row, column)];
    const label = `${high}${low}${kind === 'pair' ? '' : kind === 'suited' ? 's' : 'o'}`;
    const combos: [string, string][] = [];
    for (let a = 0; a < 4; a++) for (let b = 0; b < 4; b++) {
      if (kind === 'pair' ? a >= b : kind === 'suited' ? a !== b : a === b) continue;
      combos.push([`${high}${SUITS[a]}`, `${low}${SUITS[b]}`]);
    }
    return { label, row, column, kind, combos, available: combos.filter(combo => combo.every(c => !blocked.has(c))) };
  });
}

export function handClassFor(cards: readonly string[]): string | null {
  if (cards.length !== 2 || cards[0] === cards[1] || cards.some(c => !validCard(c))) return null;
  const [a, b] = [...cards].sort((x, y) => RANKS.indexOf(x[0]) - RANKS.indexOf(y[0]));
  return `${a[0]}${b[0]}${a[0] === b[0] ? '' : a[1] === b[1] ? 's' : 'o'}`;
}

export const ACTIONS = [
  { id: 'fold', label: 'Fold', color: '#34465c' },
  { id: 'call', label: 'Check / call', color: '#35634b' },
  { id: 'raise', label: 'Bet / raise', color: '#a94f3a' },
  { id: 'jam', label: 'All-in', color: '#785089' },
] as const;
export type ActionMix = Readonly<Record<typeof ACTIONS[number]['id'], number>>;

/** Authored UI examples only: these are neither solved strategies nor recommendations for the selected hand. */
export const ILLUSTRATIVE_MIXES: Readonly<Record<string, ActionMix>> = {
  AA: { fold: 0, call: 0, raise: .8, jam: .2 },
  KK: { fold: 0, call: .1, raise: .7, jam: .2 },
  QQ: { fold: 0, call: .3, raise: .65, jam: .05 },
  AKs: { fold: 0, call: .35, raise: .5, jam: .15 },
  AKo: { fold: .2, call: .35, raise: .45, jam: 0 },
  '77': { fold: .35, call: .65, raise: 0, jam: 0 },
};

export function mixGradient(mix: ActionMix | null): string | undefined {
  if (!mix) return undefined;
  const values = ACTIONS.map(a => mix[a.id]);
  if (values.some(v => !Number.isFinite(v) || v < 0 || v > 1) || Math.abs(values.reduce((s, v) => s + v, 0) - 1) > 1e-8) throw new Error('Action frequencies must be finite, nonnegative, and sum to 100%.');
  let position = 0;
  const stops = ACTIONS.flatMap(action => {
    const start = position; position += mix[action.id] * 100;
    return mix[action.id] === 0 ? [] : [`${action.color} ${start}%`, `${action.color} ${position}%`];
  });
  return `linear-gradient(to right, ${stops.join(', ')})`;
}
