/** Production imports are confined to this contestant-side adapter. */
import { computePolicy, preparePublicDecision, icmValues } from '../../src/practice/policy';
import { conditionBelief } from '../../src/practice/belief';
import { initialPriors } from '../../src/solver/session-solver';
import { Deal, HoldemState } from '../../src/solver/holdem';
import { card } from '../../src/solver/cards';
import type { ActorQuery, PolicyRecord } from '../../src/practice/session';
import type { EarlierPolicy } from '../independent-earlier-evaluation/contract';
import { digest } from '../independent-evaluation/river-reference';
import type { CompiledProfile, InformationSet } from './contract';
import { ProfileResourceError } from './contract';
import { childNode, legalActions } from './reference';

const orderedCards = initialPriors(2)[0].map(combo => [...combo.cards].sort((a, b) => a - b).join(','));
const weightsCache = new Map<string, number[][]>();
function weightsFor(game: CompiledProfile) {
  const key = game.position.holes.join('|');
  let weights = weightsCache.get(key);
  if (!weights) {
    weights = game.position.holes.map(hand => {
      const index = orderedCards.indexOf(hand.match(/../g)!.map(card).sort((a, b) => a - b).join(','));
      if (index < 0) throw new Error('Unknown singleton public range.');
      return orderedCards.map((_, i) => Number(i === index));
    });
    weightsCache.set(key, weights);
  }
  return weights;
}
export function queryForInfo(game: CompiledProfile, info: InformationSet, policySeed: number): ActorQuery {
  const position = game.position;
  const model: ActorQuery['model'] = { schema: 'riverlab.decision.v1', cursor: info.cursor,
    street: (['preflop', 'flop', 'turn', 'river'] as const)[info.state.street], actor: info.actor, actors: ['Seat 1', 'Seat 2'], board: [...info.board], data: structuredClone(info.state),
    config: { stacks: [position.stack, position.stack], button: 0, smallBlind: 1, bigBlind: 2, ante: 0, betSizes: [0.5, 1], maxAggressions: null },
    recordedAction: info.actions.includes('check') ? 'check' : 'call' };
  const belief: ActorQuery['belief'] = { schema: 'riverlab.practice-belief.v1', cursor: info.cursor, history: [...info.state.history], objective: position.objective, weights: weightsFor(game) };
  const publicInput = { model, belief, objective: position.objective, payouts: position.payouts, seed: (policySeed + info.cursor * 7919) >>> 0 };
  return { ...publicInput, identity: `independent-profile:${digest(publicInput)}`, own: info.own.match(/../g)!.map(card), pending: [] };
}
export interface ProfileRow { informationSet: string; actor: number; queryHash: string; record: PolicyRecord; publicPasses: number; posteriorHashes: string[]; actionLikelihoods?: number[] }
export function freezeProfile(game: CompiledProfile, seed: number, options: { deadline: number; maxQueries: number; auditPublicModels?: boolean; onRow?: (row: ProfileRow) => void }) {
  const distributions: EarlierPolicy['distributions'] = {};
  let queries = 0, publicBeliefChecks = 0;
  for (const [informationSet, info] of game.informationSets) {
    if (queries >= options.maxQueries) throw new ProfileResourceError('Actual policy query cap reached before a complete counterfactual profile.', { queries, required: game.informationSets.size });
    if (performance.now() > options.deadline) throw new ProfileResourceError('Actual policy deadline reached before profile completion.', { queries, required: game.informationSets.size });
    const query = queryForInfo(game, info, seed);
    // No override: actual shipped32 steps/1000ms, including every off-path actor.
    const reply = computePolicy(query), publicRootVisits = reply.record.rootVisits - reply.record.passes;
    if (reply.record.passes !== 32 || publicRootVisits !== 32) throw new ProfileResourceError('Default policy time limit prevented all32 declared updates.', { queries, passes: reply.record.passes, publicRootVisits, rootVisits: reply.record.rootVisits });
    const actions = reply.record.distribution.map(action => action.id);
    if (JSON.stringify(actions) !== JSON.stringify(info.actions) || JSON.stringify(actions) !== JSON.stringify(legalActions(info))) throw new Error('Actual/independent legal action mismatch.');
    if (reply.record.distribution.some(action => !(action.frequency > 0))) throw new Error('Fresh full-support public average invariant failed.');
    const audit = options.auditPublicModels ? preparePublicDecision(query) : undefined;
    if (audit && audit.solver.passes !== 32) throw new Error('Public audit hit a time limit.');
    const auditRow = audit?.solver.rootPolicy(query.own), ownKey = [...query.own].sort((a, b) => a - b).join(','), posteriorHashes: string[] = [];
    for (const action of info.actions) {
      // Fresh OutcomeCfr starts with a strictly positive initial policy (enforced
      // by production policy()). Its first averaged root update gives every
      // action positive public likelihood forever.32 public root visits prove
      // that update occurred. On singleton support, Bayes then leaves weight1
      // unchanged for EVERY action, without knowing or inventing its likelihood.
      const next = { schema: 'riverlab.practice-belief.v1', cursor: info.cursor + 1, history: childNode(info, action, info.board).state.history,
        objective: query.objective, weights: query.belief!.weights };
      if (audit && auditRow) {
        const index = auditRow.actions.indexOf(action), likelihood = auditRow.frequencies[index];
        if (index < 0 || !(likelihood > 0)) throw new Error('Counterfactual public likelihood is zero; no posterior invented.');
        const actual = conditionBelief(audit.priors, query.model, action, query.objective, cards => [...cards].sort((a, b) => a - b).join(',') === ownKey ? likelihood : 0);
        if (JSON.stringify(next) !== JSON.stringify(actual)) throw new Error('Singleton Bayes shortcut differs from actual public model.');
      }
      if (action === reply.action && JSON.stringify(next) !== JSON.stringify(reply.belief)) throw new Error('Counterfactual public Bayes transition differs from actual practice.');
      posteriorHashes.push(digest(next));
      publicBeliefChecks++;
    }
    distributions[informationSet] = Object.fromEntries(reply.record.distribution.map(action => [action.id, action.frequency]));
    options.onRow?.({ informationSet, actor: info.actor, queryHash: digest(query), record: reply.record, publicPasses: publicRootVisits, posteriorHashes, actionLikelihoods: auditRow?.frequencies });
    queries++;
  }
  const policy: EarlierPolicy = { gameHash: game.gameHash, complete: queries === game.informationSets.size, distributions,
    provenance: 'Actual computePolicy(query) defaults32/1000ms at every actor/information set, including all counterfactual histories; matched singleton public belief and full remaining-deck chance.' };
  return { policy, queries, publicBeliefChecks, policyHash: digest(policy) };
}

/** Exhaustive contestant/reference transition, actor-view, settlement and ICM accounting. */
export function verifyContestantGame(game: CompiledProfile) {
  const holes = game.position.holes.map(hand => hand.match(/../g)!.map(card)), known = [...holes.flat(), ...game.position.board.map(card)];
  const available = Array.from({ length: 52 }, (_, index) => index).filter(index => !known.includes(index));
  const runouts = game.position.street === 'flop' ? available.flatMap(turn => available.filter(river => river !== turn).map(river => [turn, river])) : available.map(river => [river]);
  // Independent and production decks both have c,d,h,s in increasing rank order.
  if (runouts.length !== game.worlds.length) throw new Error('Full chance support count mismatch.');
  let terminals = 0;
  for (let index = 0; index < game.worlds.length; index++) {
    const board = [...game.position.board.map(card), ...runouts[index]], query = queryForInfo(game, game.informationSets.values().next().value!, 1009);
    let state = HoldemState.initial(query.model.config, new Deal(holes, board, false));
    for (const event of game.root.state.history) if (event !== '/') {
      const split = event.indexOf(':');
      if (state.player !== Number(event.slice(0, split))) throw new Error('Independent public-prefix actor mismatch.');
      state = state.child(event.slice(split + 1));
    }
    if (Object.entries(game.root.state).some(([key, value]) => JSON.stringify(state.data[key as keyof typeof state.data]) !== JSON.stringify(value))) throw new Error('Independent root differs from legal public replay.');
    const baseline = icmValues([game.position.stack, game.position.stack], [game.position.stack, game.position.stack], game.position.payouts);
    const walk = (tree: CompiledProfile['worlds'][number]['root'], contestant: HoldemState) => {
      if ('utility' in tree) {
        if (contestant.player >= 0) throw new Error('Independent/contestant termination mismatch.');
        const stacks = contestant.settle().stacks;
        if (JSON.stringify(stacks) !== JSON.stringify(game.terminalStacks.get(tree))) throw new Error('Independent/contestant integer stacks differ.');
        const utility = game.objective === 'chip-ev' ? contestant.returns() : icmValues(stacks, [game.position.stack, game.position.stack], game.position.payouts).map((value, player) => value - baseline[player]);
        if (utility.some((value, player) => Math.abs(value - tree.utility[player]) > 1e-9)) throw new Error('Independent/contestant integer-chip or ICM accounting mismatch.');
        terminals++; return;
      }
      const info = game.informationSets.get(tree.informationSet)!;
      if (contestant.player !== tree.actor || JSON.stringify(contestant.actions()) !== JSON.stringify(Object.keys(tree.actions))
        || JSON.stringify(contestant.deal.visibleBoard(contestant.data.street)) !== JSON.stringify(info.board.map(card))) throw new Error('Independent/contestant action or visible-board mismatch.');
      Object.entries(tree.actions).forEach(([action, child]) => walk(child, contestant.child(action)));
    };
    walk(game.worlds[index].root, state);
  }
  return { terminals, correctnessGate: true };
}
