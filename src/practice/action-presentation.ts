import { stateOf } from './session';
import type { PracticeHand } from './session';

export type ActionKind = 'fold' | 'check' | 'call' | 'bet' | 'raise' | 'all-in';
export interface ActionPresentation {
  actor: number;
  kind: ActionKind;
  paid: number;
  to: number;
  cursor: number;
}

/** Public action facts only. Raise-to totals and chips moved are different quantities. */
export function presentAction(hand: PracticeHand, cursor = hand.moves.length - 1): ActionPresentation {
  const move = hand.moves[cursor];
  if (!move) throw new Error('No practice action to present.');
  const before = stateOf(hand, cursor), after = before.child(move.action), actor = before.player;
  const paid = before.data.remaining[actor] - after.data.remaining[actor];
  const to = before.data.roundBets[actor] + paid;
  let kind: ActionKind = move.action === 'fold' ? 'fold' : move.action === 'check' ? 'check' : move.action === 'call' ? 'call' : before.data.currentBet === 0 ? 'bet' : 'raise';
  if (paid > 0 && after.data.remaining[actor] === 0) kind = 'all-in';
  return { actor, kind, paid, to, cursor };
}
