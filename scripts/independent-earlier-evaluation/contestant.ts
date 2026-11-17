/** Only this adapter imports production policy, card/rule and ICM implementations. */
import { computePolicy, icmValues } from '../../src/practice/policy';
import { initialPriors } from '../../src/solver/session-solver';
import { Deal, HoldemState } from '../../src/solver/holdem';
import { card } from '../../src/solver/cards';
import type { ActorQuery, PolicyRecord } from '../../src/practice/session';
import type { EarlierPolicy, EarlierPosition, EarlierReference } from './contract';
import { publicPrefix, responseInformationSet } from './reference';
import { canonicalHand, digest, expandRange } from '../independent-evaluation/river-reference';

export function queryFor(position: EarlierPosition, hand: string, seed: number): ActorQuery {
  const { state, cursor } = publicPrefix(position);
  const model: ActorQuery['model'] = { schema: 'riverlab.decision.v1', cursor, street: position.street, actor: state.actor,
    actors: ['Seat 1', 'Seat 2'], board: [...position.board], recordedAction: 'call', data: structuredClone(state),
    config: { stacks: [...position.stacks], button: 0, smallBlind: position.smallBlind, bigBlind: position.bigBlind, ante: 0, betSizes: [0.5, 1], maxAggressions: null } };
  const ranges = position.ranges.map(range => new Map(expandRange(range, position.board).map(combo => [combo.hand, combo.weight])));
  const weights = initialPriors(2).map((range, player) => {
    const row = range.map(combo => {
      const target = [...ranges[player]].find(([key]) => key.match(/../g)!.map(card).sort((a, b) => a - b).join(',') === [...combo.cards].sort((a, b) => a - b).join(','));
      return target?.[1] ?? 0;
    });
    const total = row.reduce((sum, weight) => sum + weight, 0);
    return row.map(weight => weight / total);
  });
  const belief: ActorQuery['belief'] = { schema: 'riverlab.practice-belief.v1', cursor, history: [...state.history], objective: position.objective, weights };
  const publicInput = { model, belief, objective: position.objective, payouts: position.payouts, seed };
  return { ...publicInput, identity: `independent-earlier:${digest(publicInput)}`, own: hand.match(/../g)!.map(card), pending: [] };
}

export function freezePracticePolicy(position: EarlierPosition, reference: EarlierReference, seed: number) {
  const distributions: EarlierPolicy['distributions'] = {}, records: { hand: string; queryHash: string; record: PolicyRecord }[] = [];
  const supportedHands = [...new Set(reference.worlds.map(world => world.holes[0]))];
  for (const hand of supportedHands) {
    const query = queryFor(position, hand, seed);
    // Intentionally no override: actual shipped defaults are 32 steps and 1000 ms.
    const result = computePolicy(query);
    if (JSON.stringify(result.record.distribution.map(action => action.id).sort()) !== JSON.stringify(['call', 'fold'])) throw new Error('Actual practice action abstraction does not match independent fold/call subgame.');
    distributions[responseInformationSet(position, hand, reference.state)] = Object.fromEntries(result.record.distribution.map(action => [action.id, action.frequency]));
    records.push({ hand, queryHash: digest(query), record: result.record });
  }
  // Validate ranking, transition, terminal chip stacks and ICM separately for every
  // evaluation world. Production is a contestant-side oracle, never the reference.
  const baseline = icmValues(position.stacks, position.stacks, position.payouts);
  let checkedTerminals = 0;
  for (const world of reference.worlds) {
    const query = queryFor(position, world.holes[0], seed);
    const deal = new Deal(world.holes.map(hand => hand.match(/../g)!.map(card)), world.board.map(card), false);
    let replayed = HoldemState.initial(query.model.config, deal);
    for (const event of reference.state.history) {
      if (event === '/') continue;
      const split = event.indexOf(':'), actor = Number(event.slice(0, split)), action = event.slice(split + 1);
      if (replayed.player !== actor) throw new Error('Independent public prefix has an illegal actor order.');
      replayed = replayed.child(action);
    }
    if (Object.entries(query.model.data).some(([key, value]) => JSON.stringify(replayed.data[key as keyof typeof replayed.data]) !== JSON.stringify(value))) throw new Error('Independent public prefix differs from legal production replay.');
    const state = new HoldemState(query.model.config, deal, query.model.data);
    if (JSON.stringify(state.actions()) !== JSON.stringify(['fold', 'call']) || JSON.stringify(state.observation(0).board) !== JSON.stringify(position.board.map(card))) throw new Error('Actor-view or legal betting mismatch.');
    for (const action of ['fold', 'call'] as const) {
      const terminal = state.child(action);
      if (terminal.player !== -1) throw new Error('Independent all-in subgame has an unmodeled continuation.');
      const stacks = terminal.settle().stacks;
      if (JSON.stringify(stacks) !== JSON.stringify(world.actions[action].stacks)) throw new Error('Independent/production integer settlement mismatch.');
      const utility = position.objective === 'chip-ev' ? terminal.returns() : icmValues(stacks, position.stacks, position.payouts).map((value, player) => value - baseline[player]);
      if (utility.some((value, player) => Math.abs(value - world.actions[action].utility[player]) > 1e-9)) throw new Error('Independent/production utility baseline mismatch.');
      checkedTerminals++;
    }
  }
  const policy: EarlierPolicy = { gameHash: reference.gameHash, complete: true, distributions,
    provenance: 'Actual computePolicy(query) return distributions, untouched default 32-step/1000ms budget. Fixed public all-in prefix; complete response subgame, not a complete practice-hand profile.' };
  return { policy, records, checkedTerminals, correctnessGate: true, policyHash: digest(policy), supportedHands: supportedHands.map(canonicalHand) };
}
