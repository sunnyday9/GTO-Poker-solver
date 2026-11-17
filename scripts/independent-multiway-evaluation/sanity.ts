import { createHash } from 'node:crypto';
import { compileMultiway } from './reference';
import { positions } from './fixtures';
import { freezePracticePolicy, queryFor } from './contestant';
import { digest } from '../independent-evaluation/river-reference';

/** Separately generated full-deck deals. This is a correctness check only:
 * no independent ordinary-support strategic reference is established. */
export function ordinarySupportSanity(players: 6 | 9) {
  const rows = positions(players, true).filter(p => p.objective === 'chip-ev' && p.stackRegime === 'deep').map((p, index) => {
    const deck = [...'23456789TJQKA'].flatMap(r => [...'cdhs'].map(s => r + s));
    let counter = 0;
    for (let i = 51; i > 0; i--) { const hash = createHash('sha256').update(`ordinary-deal-v1:${players}:${index}:${counter++}`).digest(); const j = hash.readUInt32LE() % (i + 1); [deck[i], deck[j]] = [deck[j], deck[i]]; }
    const position = { ...p, id: `ordinary-sanity-${players}-${p.street}`, holes: [Array.from({ length: players }, (_, i) => deck.slice(2 * i, 2 * i + 2).join(''))], boards: [{ cards: deck.slice(2 * players, 2 * players + 5), weight: 1 }] };
    try {
      const reference = compileMultiway(position), frozen = freezePracticePolicy(reference, 4321), view = Object.values(reference.observations)[0];
      const query = queryFor(position, view, 4321), changedFuture = [...position.boards[0].cards];
      if (view.state.street < 3) changedFuture[4] = deck[2 * players + 5];
      const altered = { ...position, boards: [{ cards: changedFuture, weight: 1 }] };
      if (digest(query) !== digest(queryFor(altered, view, 4321))) throw new Error('Future cards entered actor query.');
      return { id: position.id, fixtureHash: digest(position), correctnessGate: frozen.correctnessGate, terminalComparisons: frozen.checkedTerminals, actorViewInvariant: true, completeDeckDeal: position.holes[0].flatMap(h => h.match(/../g)!).concat(position.boards[0].cards) };
    } catch (error) { return { id: position.id, fixtureHash: digest(position), correctnessGate: false, error: String(error) }; }
  });
  return { purpose: 'correctness-only', method: 'Separately generated full-deck shuffled deals, independent accounting vs production contestant replay/settlement and future-card query invariance.', rows, correctnessGate: rows.every(x => x.correctnessGate), ordinaryStrategicReference: 'unavailable', strategyGradingSupported: false };
}
