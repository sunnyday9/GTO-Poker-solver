/** Outcome-sampling MCCFR; mathematical reference: OpenSpiel (DeepMind, Apache-2.0).
 * See docs/research/multistreet-method.md. Samples and average-policy weights are importance corrected.
 */
import type { GameState } from './game';
import { Random } from './game';
import { ResourceLimitError } from './cfr';

export interface OutcomeNode { actions: string[]; regrets: number[]; sums: number[]; visits: number }
export interface OutcomeCheckpoint {schema:'riverlab.outcome-checkpoint.v1';maxNodes:number;exploration:number;rngState:number;episodes:number;nodes:[string,OutcomeNode][]}
export class OutcomeCfr {
  readonly nodes = new Map<string, OutcomeNode>();
  readonly rng: Random;
  episodes = 0;
  constructor(seed = 1, readonly maxNodes = 300_000, readonly exploration = .6,readonly initialPolicy?:(state:GameState)=>readonly number[]) { this.rng = new Random(seed); }
  checkpoint():OutcomeCheckpoint{return {schema:'riverlab.outcome-checkpoint.v1',maxNodes:this.maxNodes,exploration:this.exploration,rngState:this.rng.state,episodes:this.episodes,nodes:structuredClone([...this.nodes])};}
  restore(value:OutcomeCheckpoint):void{
    if(value?.schema!=='riverlab.outcome-checkpoint.v1'||value.maxNodes!==this.maxNodes||value.exploration!==this.exploration||!Number.isSafeInteger(value.rngState)||value.rngState<0||value.rngState>0xffffffff||!Number.isSafeInteger(value.episodes)||value.episodes<0||!Array.isArray(value.nodes)||value.nodes.length>this.maxNodes)throw new Error('Incompatible sampled trainer checkpoint.');
    const nodes=new Map<string,OutcomeNode>();
    for(const [key,n]of value.nodes){if(typeof key!=='string'||key.length>20000||nodes.has(key)||!n||!Array.isArray(n.actions)||!n.actions.length||n.actions.length>30||new Set(n.actions).size!==n.actions.length||n.actions.some(a=>typeof a!=='string'||!a.length||a.length>128)||!Array.isArray(n.regrets)||!Array.isArray(n.sums)||n.regrets.length!==n.actions.length||n.sums.length!==n.actions.length||!n.regrets.every(Number.isFinite)||!n.sums.every(v=>Number.isFinite(v)&&v>=0)||!Number.isSafeInteger(n.visits)||n.visits<0)throw new Error('Invalid sampled trainer checkpoint state.');nodes.set(key,structuredClone(n));}
    this.nodes.clear();for(const [key,n]of nodes)this.nodes.set(key,n);this.rng.state=value.rngState;this.episodes=value.episodes;
  }
  private node(state: GameState): OutcomeNode {
    const key = state.informationKey(), actions = [...state.actions()];
    let node = this.nodes.get(key);
    if (node && node.actions.join('|') !== actions.join('|')) throw new Error('Abstract information set has inconsistent legal actions.');
    if (!node) {
      if (this.nodes.size >= this.maxNodes) throw new ResourceLimitError('Multi-street information-set budget reached.');
      node = { actions, regrets: actions.map(() => 0), sums: actions.map(() => 0), visits: 0 }; this.nodes.set(key, node);
    }
    return node;
  }
  policy(state: GameState, average = true): number[] {
    const node = this.nodes.get(state.informationKey());
    const initial=()=>{const p=this.initialPolicy?[...this.initialPolicy(state)]:state.actions().map(()=>1/state.actions().length);if(p.length!==state.actions().length||p.some(v=>!Number.isFinite(v)||v<=0)||Math.abs(p.reduce((s,v)=>s+v,0)-1)>1e-8)throw new Error('Invalid initial policy.');return p;};
    if (!node) return initial();
    const values = average ? node.sums : node.regrets, total = values.reduce((s, v) => s + Math.max(0, v), 0);
    return total>0?values.map(v=>Math.max(0,v)/total):initial();
  }
  hasCoverage(state: GameState): boolean { return !!this.nodes.get(state.informationKey())?.sums.some(v => v > 0); }
  /** A whole sampled episode commits atomically; chanceImportance is unnormalized p(deal)/q(deal). */
  episode(root: GameState, target: number, chanceImportance = 1, opponentPolicy?: (state:GameState)=>readonly number[], integrateTerminalRoot = false, iterationWeight = 1): void {
    if(!Number.isFinite(iterationWeight)||iterationWeight<=0)throw new Error('Iteration weight must be positive and finite.');
    const changes: { node: OutcomeNode; regrets: number[]; sums: number[] }[] = [];
    let visits = 0;
    const walk = (state: GameState, own: number, opponents: number, sampled: number): number => {
      if (++visits > 512) throw new ResourceLimitError('Multi-street episode exceeded 512 actions.');
      if (state.player < 0) return state.returns()[target];
      const node = this.node(state), updating = state.player === target;
      const policy = !updating && opponentPolicy ? [...opponentPolicy(state)] : this.policy(state, false);
      if(policy.length!==node.actions.length||policy.some(p=>!Number.isFinite(p)||p<0)||Math.abs(policy.reduce((s,p)=>s+p,0)-1)>1e-8)throw new Error('Invalid fixed opponent policy.');
      // Practice can integrate the last betting choice for this sampled deal.
      // Root reach is one: only the existing chance importance remains. Keeping
      // this at the root leaves internal sampled-prefix estimators unchanged.
      const rootChildren = integrateTerminalRoot && state === root ? node.actions.map(action => state.child(action)) : undefined;
      if (rootChildren?.every(child => child.player < 0)) {
        const utilities = rootChildren.map(child => child.returns()[target]);
        const value = utilities.reduce((sum, utility, action) => sum + policy[action] * utility, 0);
        if (!utilities.every(Number.isFinite) || !Number.isFinite(value)) throw new ResourceLimitError('Terminal root utilities exceeded numeric limits.');
        if (updating) {
          const regrets = utilities.map(utility => chanceImportance * (utility - value));
          const sums = policy.map(probability => chanceImportance * probability);
          if (![...regrets, ...sums].every(Number.isFinite)) throw new ResourceLimitError('Sampling importance weights exceeded numeric limits.');
          changes.push({ node, regrets, sums });
        }
        return value;
      }
      const proposal = updating ? policy.map(v => (1 - this.exploration) * v + this.exploration / policy.length) : policy;
      const action = this.rng.choose(proposal);
      const child = walk(rootChildren?.[action] ?? state.child(node.actions[action]), updating ? own * policy[action] : own, updating ? opponents : opponents * policy[action], sampled * proposal[action]);
      const actionEstimate = child / proposal[action], value = policy[action] * actionEstimate;
      if (updating) {
        const weight = chanceImportance * opponents / sampled;
        const regrets = policy.map((_, a) => weight * ((a === action ? actionEstimate : 0) - value));
        const sums = policy.map(v => chanceImportance * own * v / sampled);
        if (![...regrets, ...sums].every(Number.isFinite)) throw new ResourceLimitError('Sampling importance weights exceeded numeric limits.');
        changes.push({ node, regrets, sums });
      }
      return value;
    };
    walk(root, 1, 1, 1);
    for(const change of changes)for(let a=0;a<change.node.actions.length;a++)if(!Number.isFinite(change.node.regrets[a]+iterationWeight*change.regrets[a])||!Number.isFinite(change.node.sums[a]+iterationWeight*change.sums[a]))throw new ResourceLimitError('Weighted sampled update exceeded numeric limits.');
    for (const change of changes) {
      change.node.visits++;
      change.node.actions.forEach((_, a) => { change.node.regrets[a] += iterationWeight*change.regrets[a]; change.node.sums[a] += iterationWeight*change.sums[a]; });
    }
    this.episodes++;
  }
}
