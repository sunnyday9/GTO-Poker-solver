// Independent finite-game rules/chance/settlement. No production imports.
import { canonicalHand, digest, rankSeven } from '../independent-evaluation/river-reference';
import { headsUpPrizeEquity } from '../independent-earlier-evaluation/reference';
import type { EarlierState, ProfileTree } from '../independent-earlier-evaluation/contract';
import type { CompiledProfile, InformationSet, ProfilePosition, PublicNode } from './contract';
import { ProfileResourceError } from './contract';

const deck = [...'23456789TJQKA'].flatMap(rank => [...'cdhs'].map(suit => rank + suit));
export function referencePlan(position: ProfilePosition) {
  if (position.facingBet && position.street !== 'turn') throw new Error('Facing-bet extension is bounded to turn roots.');
  return { chanceWorlds: position.street === 'preflop' ? 17296 * 45 * 44 : position.street === 'flop' ? 45 * 44 : 44,
    informationSets: position.street === 'preflop' ? 4 + 4 * (17296 + 17296 * 45 + 17296 * 45 * 44) : position.street === 'flop' ? 4 + 45 * 4 + 45 * 44 * 4 : (position.facingBet ? 2 : 4) + 44 * 4,
    worldLimit: 2500, informationSetLimit: 10000 };
}
export function profileRoot(position: ProfilePosition): PublicNode {
  if (!['flop', 'turn'].includes(position.street)) throw new Error('Preflop requires a separately bounded full-profile reference.');
  const behind = position.facingBet ? 3 : 1;
  const history = position.stack === 3 ? ['0:call', '1:check', '/'] : [`0:r:${position.stack - behind}`, '1:call', '/'];
  if (position.street === 'turn') history.push('1:check', '0:check', '/');
  const state: EarlierState = { street: position.street === 'flop' ? 1 : 2, actor: 1, remaining: [1, 1], committed: [position.stack - 1, position.stack - 1],
    roundBets: [0, 0], folded: [false, false], pending: [true, true], lastActedAt: [null, null], currentBet: 0, lastFullRaise: 2, aggressions: 0, history };
  if (position.facingBet) {
    state.actor = 0; state.remaining = [3, 1]; state.committed = [position.stack - 3, position.stack - 1];
    state.roundBets = [0, 2]; state.pending = [true, false]; state.lastActedAt = [null, 2]; state.currentBet = 2; state.aggressions = 1;
    history.push('1:r:2');
  }
  return { state, board: [...position.board], cursor: history.filter(event => event !== '/').length };
}
export function legalActions(node: PublicNode): string[] {
  const state = node.state, actor = state.actor;
  if (actor < 0) return [];
  const call = Math.min(state.remaining[actor], state.currentBet - state.roundBets[actor]);
  const actions = call ? ['fold', 'call'] : ['check'];
  if (state.remaining.filter((remaining, player) => remaining > 0 && !state.folded[player]).length === 2) {
    if (state.remaining[actor] === 3 && state.roundBets[actor] === 0 && state.currentBet === 2 && state.remaining[1 - actor] === 1) actions.push('r:3');
    else {
      if (state.remaining[actor] !== 1 || state.currentBet !== 0) throw new Error('Outside declared bounded complete betting tree.');
      actions.push('r:1');
    }
  }
  return actions;
}
export function childNode(node: PublicNode, action: string, fullBoard: string[]): PublicNode {
  if (!legalActions(node).includes(action)) throw new Error('Independent profile rejected illegal action.');
  const state = structuredClone(node.state), actor = state.actor, other = 1 - actor;
  state.history.push(`${actor}:${action}`); state.pending[actor] = false;
  if (action === 'fold') state.folded[actor] = true;
  else if (action === 'call' || action.startsWith('r:')) {
    const target = action.startsWith('r:') ? Number(action.slice(2)) : 0;
    const paid = action === 'call' ? Math.min(state.remaining[actor], state.currentBet - state.roundBets[actor]) : target - state.roundBets[actor];
    state.remaining[actor] -= paid; state.committed[actor] += paid; state.roundBets[actor] += paid;
    if (action.startsWith('r:')) { state.lastFullRaise = Math.max(state.lastFullRaise, target - state.currentBet); state.currentBet = target; state.aggressions++; state.pending[other] = state.remaining[other] > 0; }
  }
  state.lastActedAt[actor] = state.currentBet;
  const active = [0, 1].filter(player => !state.folded[player] && state.remaining[player] > 0);
  if (state.folded.some(Boolean) || !active.length) state.actor = -1;
  else if (active.length === 1) {
    const player = active[0]; state.currentBet = state.roundBets[1 - player];
    state.pending[player] = state.roundBets[player] < state.currentBet;
    state.actor = state.pending[player] ? player : -1;
  } else if (!state.pending.some(Boolean)) {
    if (state.street === 3) state.actor = -1;
    else { state.street++; state.roundBets = [0, 0]; state.pending = [true, true]; state.lastActedAt = [null, null];
      state.currentBet = 0; state.lastFullRaise = 2; state.aggressions = 0; state.history.push('/'); state.actor = 1; }
  } else state.actor = state.pending[other] ? other : actor;
  return { state, cursor: node.cursor + 1, board: fullBoard.slice(0, [0, 3, 4, 5][state.street]) };
}
export const infoKey = (position: ProfilePosition, node: PublicNode) => JSON.stringify([node.state.actor, canonicalHand(position.holes[node.state.actor]), node.board, node.state.history]);

export function terminalStacks(position: ProfilePosition, state: EarlierState, strength: number[]) {
  if (state.actor !== -1) throw new Error('Cannot settle an active profile node.');
  const stacks = state.remaining.slice(), total = state.committed[0] + state.committed[1];
  if (state.folded.some(Boolean)) stacks[state.folded[0] ? 1 : 0] += total;
  else {
    const matched = Math.min(...state.committed), winners = strength[0] === strength[1] ? [1, 0] : [strength[0] > strength[1] ? 0 : 1];
    state.committed.forEach((paid, player) => { stacks[player] += paid - matched; });
    winners.forEach((player, index) => { stacks[player] += Math.floor(matched * 2 / winners.length) + Number(index < (matched * 2) % winners.length); });
  }
  if (stacks.some(stack => !Number.isSafeInteger(stack) || stack < 0) || stacks[0] + stacks[1] !== position.stack * 2) throw new Error('Independent full-profile integer conservation failed.');
  return stacks;
}
export function compileProfile(position: ProfilePosition): CompiledProfile {
  const plan = referencePlan(position);
  if (plan.chanceWorlds > plan.worldLimit || plan.informationSets > plan.informationSetLimit) throw new ProfileResourceError('Matched full-chance reference exceeds predeclared materialization limits.', plan);
  const cards = [...position.holes.flatMap(hand => hand.match(/../g) ?? []), ...position.board];
  if (!Number.isSafeInteger(position.stack) || position.stack < 3 || position.stack === 4 || (position.facingBet && position.stack < 7) || position.smallBlind !== 1 || position.bigBlind !== 2
    || position.board.length !== (position.street === 'flop' ? 3 : 4) || cards.length !== position.board.length + 4 || new Set(cards).size !== cards.length || cards.some(card => !deck.includes(card))) throw new Error('Unsupported complete-profile input.');
  const root = profileRoot(position), available = deck.filter(card => !cards.includes(card));
  const runouts = position.street === 'flop' ? available.flatMap(turn => available.filter(river => river !== turn).map(river => [turn, river])) : available.map(river => [river]);
  const initialEquity = headsUpPrizeEquity([position.stack, position.stack], position.payouts), informationSets = new Map<string, InformationSet>();
  let terminalStacksChecked = 0;
  const terminalStackMap = new Map<ProfileTree, number[]>();
  const worlds = runouts.map(runout => {
    const fullBoard = [...position.board, ...runout], strength = position.holes.map(hand => rankSeven([...hand.match(/../g)!, ...fullBoard]));
    const build = (node: PublicNode): ProfileTree => {
      if (node.state.actor < 0) {
        const stacks = terminalStacks(position, node.state, strength); terminalStacksChecked++;
        const utility = position.objective === 'chip-ev' ? stacks.map(stack => stack - position.stack)
          : headsUpPrizeEquity(stacks, position.payouts).map((value, player) => value - initialEquity[player]);
        const terminal: ProfileTree = { utility }; terminalStackMap.set(terminal, stacks); return terminal;
      }
      const key = infoKey(position, node), actions = legalActions(node), existing = informationSets.get(key);
      if (existing && JSON.stringify(existing.actions) !== JSON.stringify(actions)) throw new Error('Inconsistent independent observation.');
      informationSets.set(key, { ...node, actor: node.state.actor, own: canonicalHand(position.holes[node.state.actor]), actions });
      if (informationSets.size > plan.informationSetLimit) throw new ProfileResourceError('Independent information-set limit exceeded.', { informationSets: informationSets.size });
      return { actor: node.state.actor, informationSet: key, actions: Object.fromEntries(actions.map(action => [action, build(childNode(node, action, fullBoard))])) };
    };
    return { probability: 1 / runouts.length, root: build(root) };
  });
  if (new Set([...informationSets.values()].map(info => info.actor)).size !== 2 || ![0, 1].every(actor => [...informationSets.values()].some(info => info.actor === actor && info.actions.length >= 2))) throw new Error('A fixed single-actor response cannot be a two-actor complete-profile fixture.');
  if (worlds.length !== plan.chanceWorlds || informationSets.size !== plan.informationSets) throw new Error('Declared reference counts differ from independent enumeration.');
  const startingPot = root.state.committed.reduce((sum, paid) => sum + paid, 0);
  const game = { gameHash: digest(position), complete: true, objective: position.objective, units: position.objective === 'chip-ev' ? 'chips' as const : 'prize-units' as const,
    baseline: position.objective === 'chip-ev' ? 'final-stack-minus-original-hand-starting-stack' : 'final-one-hand-prize-equity-minus-initial-prize-equity',
    scales: position.objective === 'chip-ev' ? [startingPot, startingPot] : initialEquity, startingPot, players: 2,
    worlds, measurement: 'complete-finite-profile' as const };
  return { ...game, position, root, informationSets, terminalStacksChecked, chanceWorlds: worlds.length, terminalStacks: terminalStackMap,
    referenceHash: digest({ ...game, root, informationSets: Object.fromEntries(informationSets), terminalStacks: [...terminalStackMap.values()] }) };
}
