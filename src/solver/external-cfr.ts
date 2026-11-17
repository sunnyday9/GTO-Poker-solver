import type {GameState} from './game';
import type {OutcomeCfr,OutcomeNode} from './outcome-cfr';
import {ResourceLimitError} from './cfr';
export class ExternalDeadline extends Error{}

/** External action sampling: enumerate the updating player's actions and
 * sample opponents with positive-support proposals. Counterfactual regrets
 * use opponent policy reach / proposal reach; updater-only averages use own
 * reach / proposal reach. The proposal includes no enumerated own actions.
 * Structural references: TexasSolver's complete action vectors and OpenSpiel
 * external_sampling_mccfr; no vendor implementation/averaging is copied.
 */
export function externalCfrIteration(trainer:OutcomeCfr,root:GameState,target:number,importance=1,maxVisits=4096,iterationWeight=1,exploration=.1,deadline=Infinity):void{
 if(!Number.isFinite(importance)||importance<=0||!Number.isFinite(iterationWeight)||iterationWeight<=0||!(exploration>0&&exploration<=1))throw Error('Invalid external-sampling weights.');
 const changes=new Map<OutcomeNode,{regrets:number[];sums:number[]}>();let visits=0;
 const nodeAt=(state:GameState)=>{const key=state.informationKey(),actions=[...state.actions()];let node=trainer.nodes.get(key);
  if(!node){if(trainer.nodes.size>=trainer.maxNodes)throw new ResourceLimitError('External-sampling information-set budget reached.');node={actions,regrets:actions.map(()=>0),sums:actions.map(()=>0),visits:0};trainer.nodes.set(key,node);}
  if(node.actions.join('|')!==actions.join('|'))throw Error('External-sampling observation has inconsistent actions.');return node;
 };
 const walk=(state:GameState,ownReach:number,opponentReach:number,proposalReach:number):number=>{
  if(++visits>maxVisits)throw new ResourceLimitError('External-sampling traversal exceeded its visit budget.');
  if((visits&127)===0&&performance.now()>=deadline)throw new ExternalDeadline();
  if(state.player<0){const value=state.returns()[target];if(!Number.isFinite(value))throw new ResourceLimitError('Invalid external-sampling utility.');return value;}
  const node=nodeAt(state),policy=trainer.policy(state,false);
  if(state.player!==target){
   const proposal=policy.map(v=>(1-exploration)*v+exploration/policy.length),a=trainer.rng.choose(proposal);
   const value=walk(state.child(node.actions[a]),ownReach,opponentReach*policy[a],proposalReach*proposal[a]);return value*policy[a]/proposal[a];
  }
  const children=node.actions.map((a,i)=>walk(state.child(a),ownReach*policy[i],opponentReach,proposalReach));
  const value=children.reduce((sum,v,a)=>sum+policy[a]*v,0),regretWeight=importance*opponentReach/proposalReach,averageWeight=importance*ownReach/proposalReach;
  const delta=changes.get(node)??{regrets:policy.map(()=>0),sums:policy.map(()=>0)};
  for(let a=0;a<policy.length;a++){delta.regrets[a]+=regretWeight*(children[a]-value);delta.sums[a]+=averageWeight*policy[a];}
  if(![...delta.regrets,...delta.sums].every(Number.isFinite))throw new ResourceLimitError('External-sampling importance exceeded numeric limits.');
  changes.set(node,delta);return value;
 };
 walk(root,1,1,1);
 if(performance.now()>=deadline)throw new ExternalDeadline();
 for(const[node,delta]of changes)for(let a=0;a<node.actions.length;a++)if(!Number.isFinite(node.regrets[a]+iterationWeight*delta.regrets[a])||!Number.isFinite(node.sums[a]+iterationWeight*delta.sums[a]))throw new ResourceLimitError('External-sampling weighted update exceeded numeric limits.');
 for(const[node,delta]of changes){node.visits++;for(let a=0;a<node.actions.length;a++){node.regrets[a]+=iterationWeight*delta.regrets[a];node.sums[a]+=iterationWeight*delta.sums[a];}}
 trainer.episodes++;
}
