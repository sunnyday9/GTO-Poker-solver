import type { GameState } from './game';
import type { OutcomeCfr,OutcomeNode } from './outcome-cfr';
import { ResourceLimitError } from './cfr';

/** Simultaneous full-action CFR for one importance-weighted chance sample.
 * The caller proves the PUBLIC betting tree fits the visit budget before
 * selecting this estimator. Every action is traversed, including zero-reach
 * branches; no private cards or observed utility select the traversal method.
 * Deltas commit only after the complete tree has been evaluated successfully.
 */
export function chanceCfrIteration(trainer:OutcomeCfr,root:GameState,players:number,importance:number,maxVisits=512,iterationWeight=1):void{
  if(!Number.isFinite(iterationWeight)||iterationWeight<=0)throw new Error('Iteration weight must be positive and finite.');
  const changes=new Map<OutcomeNode,{regrets:number[];sums:number[]}>();let visits=0;
  const walk=(state:GameState,reach:number[]):number[]=>{
    if(++visits>maxVisits)throw new ResourceLimitError('Full-action chance traversal exceeded its declared visit budget.');
    if(state.player<0){const values=[...state.returns()];if(values.length!==players||!values.every(Number.isFinite))throw new ResourceLimitError('Invalid terminal utilities.');return values;}
    const key=state.informationKey(),actions=[...state.actions()];let node=trainer.nodes.get(key);
    if(!node){if(trainer.nodes.size>=trainer.maxNodes)throw new ResourceLimitError('General solver information-set budget reached.');node={actions,regrets:actions.map(()=>0),sums:actions.map(()=>0),visits:0};trainer.nodes.set(key,node);}
    if(node.actions.join('|')!==actions.join('|'))throw new Error('Inconsistent full-action information set.');
    const policy=trainer.policy(state,false),actor=state.player;
    const children=actions.map((action,i)=>{const next=[...reach];next[actor]*=policy[i];return walk(state.child(action),next);});
    const value=Array.from({length:players},(_,p)=>children.reduce((sum,child,i)=>sum+policy[i]*child[p],0));
    const counterfactual=importance*reach.reduce((product,r,p)=>p===actor?product:product*r,1);
    const change=changes.get(node)??{regrets:actions.map(()=>0),sums:actions.map(()=>0)};
    actions.forEach((_,i)=>{change.regrets[i]+=counterfactual*(children[i][actor]-value[actor]);change.sums[i]+=importance*reach[actor]*policy[i];});
    if(![...change.regrets,...change.sums].every(Number.isFinite))throw new ResourceLimitError('Chance traversal importance weights exceeded numeric limits.');
    changes.set(node,change);return value;
  };
  walk(root,Array(players).fill(1));
  for(const[node,change]of changes)for(let i=0;i<node.actions.length;i++)if(!Number.isFinite(node.regrets[i]+iterationWeight*change.regrets[i])||!Number.isFinite(node.sums[i]+iterationWeight*change.sums[i]))throw new ResourceLimitError('Weighted chance update exceeded numeric limits.');
  for(const[node,change]of changes){node.visits++;node.actions.forEach((_,i)=>{node.regrets[i]+=iterationWeight*change.regrets[i];node.sums[i]+=iterationWeight*change.sums[i];});}
  trainer.episodes++;
}
