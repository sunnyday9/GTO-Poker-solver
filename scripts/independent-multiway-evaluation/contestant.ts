import { computePolicy, icmValues } from '../../src/practice/policy';
import { initialPriors } from '../../src/solver/session-solver';
import { Deal, HoldemState } from '../../src/solver/holdem';
import { card } from '../../src/solver/cards';
import type { ActorQuery, PolicyRecord } from '../../src/practice/session';
import type { EarlierPolicy } from '../independent-earlier-evaluation/contract';
import { digest } from '../independent-evaluation/river-reference';
import { informationSet, legalActions, type Observation, type Position, type Reference } from './reference';

/** The sole production-dependent contestant adapter. No oracle imports it. */
export function queryFor(position: Position, observation: Observation, seed: number): ActorQuery {
  const s = observation.state, cursor = s.history.filter(x => x !== '/').length;
  const model: ActorQuery['model'] = { schema: 'riverlab.decision.v1', cursor, street: ['preflop', 'flop', 'turn', 'river'][s.street] as ActorQuery['model']['street'], actor: s.actor,
    actors: Array.from({ length: position.players }, (_, i) => `Seat ${i + 1}`), board: observation.board, recordedAction: legalActions(position, s)[0], data: structuredClone(s),
    config: { stacks: position.stacks, button: position.button, smallBlind: position.smallBlind, bigBlind: position.bigBlind, ante: 0, betSizes: [0.5, 1], maxAggressions: null } };
  const weights = initialPriors(position.players).map((range, player) => {
    const allowed = position.holes.map(world => world[player].match(/../g)!.map(card).sort((a, b) => a - b).join(','));
    const raw = range.map(combo => allowed.filter(key => key === [...combo.cards].sort((a, b) => a - b).join(',')).length), total = raw.reduce((a, b) => a + b, 0);
    return raw.map(x => x / total);
  });
  const belief: ActorQuery['belief'] = { schema: 'riverlab.practice-belief.v1', cursor, history: s.history, objective: position.objective, weights };
  const input = { model, belief, objective: position.objective, payouts: position.payouts, seed };
  return { ...input, identity: `independent-multiway:${digest(input)}`, own: observation.hand.match(/../g)!.map(card), pending: [] };
}
export function freezePracticePolicy(reference: Reference, seed: number) {
  const position = reference.position, distributions: EarlierPolicy['distributions'] = {}, records: { informationSet: string; queryHash: string; record: PolicyRecord }[] = [];
  const config = { stacks: position.stacks, button: position.button, smallBlind: position.smallBlind, bigBlind: position.bigBlind, ante: 0, betSizes: [0.5, 1], maxAggressions: null };
  // Independent public state must be reachable by actual legal replay in each world.
  for (const world of reference.worlds) {
    const deal = new Deal(world.holes.map(h => h.match(/../g)!.map(card)), world.board.map(card), false);
    let state = HoldemState.initial(config, deal);
    for (const event of reference.state.history) { if (event === '/') continue; const split = event.indexOf(':'), actor = Number(event.slice(0, split)); if (state.player !== actor) throw new Error('Actor order mismatch.'); state = state.child(event.slice(split + 1)); }
    if (JSON.stringify(state.data) !== JSON.stringify(reference.state)) {
      if (Object.entries(reference.state).some(([k, v]) => JSON.stringify(state.data[k as keyof typeof state.data]) !== JSON.stringify(v))) throw new Error('Public betting replay mismatch.');
    }
  }
  for (const observation of Object.values(reference.observations)) {
    const query = queryFor(position, observation, seed), expected = legalActions(position, observation.state);
    const result = computePolicy(query); // Unchanged shipped32steps/1000ms.
    if (JSON.stringify(result.record.distribution.map(x => x.id).sort()) !== JSON.stringify(expected.sort())) throw new Error('Actual practice legal action abstraction mismatch.');
    distributions[observation.informationSet] = Object.fromEntries(result.record.distribution.map(x => [x.id, x.frequency]));
    records.push({ informationSet: observation.informationSet, queryHash: digest(query), record: result.record });
  }
  const initial = icmValues(position.stacks, position.stacks, position.payouts);
  for (const terminal of reference.terminals) {
    const deal = new Deal(terminal.holes.map(h => h.match(/../g)!.map(card)), terminal.board.map(card), false), state = new HoldemState(config, deal, terminal.state), stacks = state.settle().stacks;
    if (JSON.stringify(stacks) !== JSON.stringify(terminal.stacks)) throw new Error('Integer settlement mismatch.');
    const utility = position.objective === 'chip-ev' ? state.returns() : icmValues(stacks, position.stacks, position.payouts).map((x, i) => x - initial[i]);
    if (utility.some((x, i) => Math.abs(x - terminal.utility[i]) > 1e-9)) throw new Error('Objective baseline mismatch.');
  }
  // Same actor view cannot acquire future runout or other private cards.
  for (const world of reference.worlds) {
    const key = informationSet(position, reference.state, world.holes[reference.state.actor], world.board);
    if (!reference.observations[key]) throw new Error('Actor-view information set missing.');
  }
  const policy: EarlierPolicy = { gameHash: reference.gameHash, complete: true, distributions, provenance: 'Actual computePolicy unchanged32step/1000ms; all counterfactual information sets in the declared finite public subgame are frozen. All live seats are evaluated in complete river profiles; fixed earlier public prefix actions are excluded from whole-hand claims.' };
  return { policy, policyHash: digest(policy), records, correctnessGate: true, checkedTerminals: reference.terminals.length };
}

