import { cardText, rankHand } from './cards';
import { ResourceLimitError } from './cfr';
import { Deal, HoldemState } from './holdem';
import { expandRiver } from './river';
import type { RiverSpec } from './river';
import type { QualityMetrics } from './metrics';
import { actionDisplay } from './node-strategy';
import type { NodeStrategy } from './node-strategy';
import { handClassFor } from '../domain/range';

export interface RangeCombo { cards: number[]; hand: string; handClass: string; weight: number; rank: number }
export interface RangeNode {
  state: HoldemState; actions: string[]; children: RangeNode[];
  regrets: Float64Array; sums: Float64Array; policy: Float64Array;
  childReach: Float64Array[]; values: [Float64Array, Float64Array];
  /** Centered OOP utility for loss/tie/win, including refunds and odd chips. */
  payoff: number[];
}
export interface RangeTrainingCheckpoint {schema:'riverlab.range-training.v1';context:string;iterations:number;nodes:{actions:string[];regrets:Float64Array;sums:Float64Array}[]}

/** Exact simultaneous CFR on a shared public river tree, without enumerating joint deals. */
export class RangeRiverSolver {
  readonly ranges: [RangeCombo[], RangeCombo[]];
  readonly weights: [Float64Array, Float64Array];
  readonly same: [Int32Array, Int32Array];
  readonly root: RangeNode;
  readonly normalization: number;
  readonly worlds: number;
  informationSets = 0;
  iterations = 0;
  private nodeCount = 0;
  private scalarCount = 0;
  private readonly nodes: RangeNode[] = [];
  private readonly cardMass = new Float64Array(52);
  private readonly lowCards = new Float64Array(52);
  private readonly highCards = new Float64Array(52);

  constructor(readonly specification: RiverSpec) {
    if (specification.maxAggressions === null || specification.maxAggressions > 3) throw new Error('The range engine requires a finite bet/raise cap of at most three.');
    const { config, board, ranges } = expandRiver(specification, 1081);
    this.ranges = ranges.map(range => range.map(entry => ({ ...entry, hand: entry.cards.map(cardText).join(''), handClass: handClassFor(entry.cards.map(cardText))!, rank: rankHand([...entry.cards, ...board]) }))
      .sort((a, b) => a.rank - b.rank || a.hand.localeCompare(b.hand))) as [RangeCombo[], RangeCombo[]];
    this.weights = this.ranges.map(range => {
      const total = range.reduce((sum, r) => sum + r.weight, 0);
      return Float64Array.from(range, r => r.weight / total);
    }) as [Float64Array, Float64Array];
    const comboKey = (cards: number[]) => Math.min(...cards) * 52 + Math.max(...cards);
    const lookup = this.ranges.map(range => new Map(range.map((r, i) => [comboKey(r.cards), i])));
    this.same = this.ranges.map((range, p) => Int32Array.from(range, r => lookup[1 - p].get(comboKey(r.cards)) ?? -1)) as [Int32Array, Int32Array];
    let mass = 0, worlds = 0, representative: number[][] | null = null;
    for (let i = 0; i < this.ranges[0].length; i++) for (let j = 0; j < this.ranges[1].length; j++) {
      const a = this.ranges[0][i].cards, b = this.ranges[1][j].cards;
      if (a.some(c => b.includes(c))) continue;
      mass += this.weights[0][i] * this.weights[1][j]; worlds++; representative ??= [a, b];
    }
    if (!representative || mass <= 0) throw new Error('The ranges have no mutually compatible deals.');
    this.normalization = mass; this.worlds = worlds;
    const initial = HoldemState.river(config, new Deal(representative, board, false), specification.pot);
    // Settlement owns the rules. Only showdown ordering differs between these three utility oracles.
    class OutcomeDeal extends Deal {
      constructor(readonly outcome: number) { super(representative!, board, false); }
      override rank(player: number): number { return player === 0 ? 2 + this.outcome : 2; }
    }
    const outcomeDeals = [-1, 0, 1].map(o => new OutcomeDeal(o));
    const allocate = (n: number) => {
      this.scalarCount += n;
      if (this.scalarCount > 8_000_000) throw new ResourceLimitError('The betting tree exceeds the 64 MB numeric-buffer budget. Reduce bet sizes or the bet/raise cap.');
      return new Float64Array(n);
    };
    const build = (state: HoldemState): RangeNode => {
      if (++this.nodeCount > 4096) throw new ResourceLimitError('Public betting-tree limit reached. Reduce the bet/raise cap.');
      const actions = [...state.actions()], count = state.player < 0 ? 0 : this.ranges[state.player].length;
      this.informationSets += count;
      const node: RangeNode = { state, actions, children: [], regrets: allocate(count * actions.length), sums: allocate(count * actions.length), policy: allocate(count * actions.length),
        childReach: actions.map(() => allocate(count)), values: [allocate(this.ranges[0].length), allocate(this.ranges[1].length)],
        payoff: state.player < 0 ? outcomeDeals.map(deal => new HoldemState(state.config, deal, state.data, state.initialPot).returns()[0]) : [] };
      this.nodes.push(node); node.children = actions.map(a => build(state.child(a))); return node;
    };
    this.root = build(initial);
  }

  private marginalReach(player: number, reach: Float64Array): number {
    this.cardMass.fill(0); let total = 0;
    for (let j = 0; j < this.ranges[player].length; j++) {
      const hand = this.ranges[player][j], w = reach[j];
      total += w; this.cardMass[hand.cards[0]] += w; this.cardMass[hand.cards[1]] += w;
    }
    return total;
  }
  private compatibleReach(player: number, opponentReach: Float64Array, output: Float64Array): void {
    const total = this.marginalReach(1 - player, opponentReach);
    for (let i = 0; i < this.ranges[player].length; i++) {
      const [a, b] = this.ranges[player][i].cards, same = this.same[player][i];
      output[i] = Math.max(0, total - this.cardMass[a] - this.cardMass[b] + (same < 0 ? 0 : opponentReach[same]));
    }
  }

  /** O(n+m) showdown/range operator: sorted strengths plus exact two-card inclusion-exclusion. */
  private terminal(node: RangeNode, player: number, opponentReach: Float64Array, output: Float64Array): void {
    const own = this.ranges[player], other = this.ranges[1 - player], marginal = this.cardMass, lowCards = this.lowCards, highCards = this.highCards;
    lowCards.fill(0); highCards.fill(0);
    const total = this.marginalReach(1 - player, opponentReach);
    let lower = 0, inclusive = 0, lo = 0, hi = 0;
    const fold = node.state.data.folded.some(Boolean);
    const lose = player === 0 ? node.payoff[0] : -node.payoff[2], tie = player === 0 ? node.payoff[1] : -node.payoff[1], win = player === 0 ? node.payoff[2] : -node.payoff[0];
    for (let i = 0; i < own.length; i++) {
      const { cards: [a, b], rank } = own[i], same = this.same[player][i];
      const overlap = same < 0 ? 0 : opponentReach[same];
      const compatible = Math.max(0, total - marginal[a] - marginal[b] + overlap);
      if (fold) { output[i] = compatible * tie; continue; }
      while (lo < other.length && other[lo].rank < rank) {
        const r = other[lo], w = opponentReach[lo++]; lower += w; lowCards[r.cards[0]] += w; lowCards[r.cards[1]] += w;
      }
      while (hi < other.length && other[hi].rank <= rank) {
        const r = other[hi], w = opponentReach[hi++]; inclusive += w; highCards[r.cards[0]] += w; highCards[r.cards[1]] += w;
      }
      const below = Math.max(0, lower - lowCards[a] - lowCards[b]);
      const equalOrBelow = Math.max(below, inclusive - highCards[a] - highCards[b] + overlap);
      output[i] = win * below + tie * Math.max(0, equalOrBelow - below) + lose * Math.max(0, compatible - equalOrBelow);
    }
  }
  private normalize(node: RangeNode, average: boolean): void {
    const source = average ? node.sums : node.regrets, n = node.actions.length;
    for (let i = 0; i < source.length; i += n) {
      let total = 0; for (let a = 0; a < n; a++) total += Math.max(0, source[i + a]);
      for (let a = 0; a < n; a++) node.policy[i + a] = total > 0 ? Math.max(0, source[i + a]) / total : 1 / n;
    }
  }
  private evaluate(node: RangeNode, reach: [Float64Array, Float64Array], train: boolean): void {
    const p = node.state.player;
    if (p < 0) { this.terminal(node, 0, reach[1], node.values[0]); this.terminal(node, 1, reach[0], node.values[1]); return; }
    const n = node.actions.length, other = 1 - p;
    this.normalize(node, !train); node.values[0].fill(0); node.values[1].fill(0);
    for (let a = 0; a < n; a++) {
      const next = node.childReach[a];
      for (let i = 0; i < next.length; i++) next[i] = reach[p][i] * node.policy[i * n + a];
      const child = node.children[a];
      this.evaluate(child, p === 0 ? [next, reach[1]] : [reach[0], next], train);
      for (let i = 0; i < node.values[p].length; i++) node.values[p][i] += node.policy[i * n + a] * child.values[p][i];
      for (let i = 0; i < node.values[other].length; i++) node.values[other][i] += child.values[other][i];
    }
    if (train) for (let i = 0; i < this.ranges[p].length; i++) for (let a = 0; a < n; a++) {
      const index = i * n + a;
      node.regrets[index] += node.children[a].values[p][i] - node.values[p][i];
      node.sums[index] += reach[p][i] * node.policy[index];
    }
  }
  step(): void { this.evaluate(this.root, this.weights, true); this.iterations++; }
  checkpoint():RangeTrainingCheckpoint{return {schema:'riverlab.range-training.v1',context:JSON.stringify(this.specification),iterations:this.iterations,nodes:this.nodes.map(n=>({actions:[...n.actions],regrets:n.regrets.slice(),sums:n.sums.slice()}))};}
  restore(value:RangeTrainingCheckpoint):void{
    if(value?.schema!=='riverlab.range-training.v1'||value.context!==JSON.stringify(this.specification)||!Number.isSafeInteger(value.iterations)||value.iterations<0||!Array.isArray(value.nodes)||value.nodes.length!==this.nodes.length)throw new Error('Incompatible exact river checkpoint.');
    for(let i=0;i<this.nodes.length;i++){const n=this.nodes[i],saved=value.nodes[i];if(!saved||JSON.stringify(saved.actions)!==JSON.stringify(n.actions)||!(saved.regrets instanceof Float64Array)||!(saved.sums instanceof Float64Array)||saved.regrets.length!==n.regrets.length||saved.sums.length!==n.sums.length||!saved.regrets.every(Number.isFinite)||!saved.sums.every(v=>Number.isFinite(v)&&v>=0))throw new Error('Invalid exact river checkpoint buffers.');}
    this.nodes.forEach((n,i)=>{n.regrets.set(value.nodes[i].regrets);n.sums.set(value.nodes[i].sums);});this.iterations=value.iterations;
  }

  private response(node: RangeNode, target: number, opponentReach: Float64Array): Float64Array {
    const output = node.values[target], p = node.state.player;
    if (p < 0) { this.terminal(node, target, opponentReach, output); return output; }
    const n = node.actions.length;
    output.fill(p === target ? -Infinity : 0);
    this.normalize(node, true);
    for (let a = 0; a < n; a++) {
      let next = opponentReach;
      if (p !== target) {
        next = node.childReach[a];
        for (let j = 0; j < next.length; j++) next[j] = opponentReach[j] * node.policy[j * n + a];
      }
      const child = this.response(node.children[a], target, next);
      for (let i = 0; i < output.length; i++) output[i] = p === target ? Math.max(output[i], child[i]) : output[i] + child[i];
    }
    return output;
  }
  quality(): QualityMetrics {
    this.evaluate(this.root, this.weights, false);
    const dot = (a: Float64Array, b: Float64Array) => a.reduce((sum, v, i) => sum + v * b[i], 0) / this.normalization;
    const value = [dot(this.weights[0], this.root.values[0]), dot(this.weights[1], this.root.values[1])];
    const bestResponse = [0, 1].map(p => dot(this.weights[p], this.response(this.root, p, this.weights[1 - p])));
    const nashConv = bestResponse.reduce((sum, v, p) => sum + Math.max(0, v - value[p]), 0);
    return { value, bestResponse, nashConv, exploitability: nashConv / 2, evaluatedStates: this.nodeCount * 3 };
  }

  strategy(path: readonly string[]): NodeStrategy {
    let node = this.root;
    const reach: [Float64Array, Float64Array] = [this.weights[0].slice(), this.weights[1].slice()];
    for (const action of path) {
      const a = node.actions.indexOf(action), p = node.state.player;
      if (a < 0 || p < 0) throw new Error('This action path is not legal in the current solve.');
      this.normalize(node, true);
      for (let i = 0; i < reach[p].length; i++) reach[p][i] *= node.policy[i * node.actions.length + a];
      node = node.children[a];
    }
    const state = node.state, p = state.player;
    const compatibility = new Float64Array(this.ranges[0].length);
    this.compatibleReach(0, reach[1], compatibility);
    const mass = compatibility.reduce((sum, v, i) => sum + v * reach[0][i], 0);
    const result: NodeStrategy = { path: [...path], player: p, status: p < 0 ? 'terminal' : mass > 0 ? 'decision' : 'unreachable', reachProbability: mass / this.normalization,
      pot: state.pot, remaining: [...state.data.remaining], roundBets: [...state.data.roundBets], actions: node.actions.map((a, i) => actionDisplay(state, a, i)), rows: [],
      rangeCombos: p < 0 ? [] : this.ranges[p].map(r => ({ hand: r.hand, handClass: r.handClass })) };
    if (result.status !== 'decision') return result;
    this.evaluate(node, reach, false);
    const compatible = new Float64Array(this.ranges[p].length);
    this.compatibleReach(p, reach[1 - p], compatible);
    for (let i = 0; i < this.ranges[p].length; i++) {
      const likelihood = compatible[i], probability = reach[p][i] * likelihood / mass;
      if (likelihood <= 0 || probability <= 0) continue;
      const n = node.actions.length, hand = this.ranges[p][i];
      result.rows.push({ hand: hand.hand, handClass: hand.handClass, probability, trained: node.sums.subarray(i * n, (i + 1) * n).some(v => v > 0),
        actions: node.actions.map((id, a) => ({ id, frequency: node.policy[i * n + a], ev: node.children[a].values[p][i] / likelihood })) });
    }
    return result;
  }
}
