import type {GameState} from './game';
import type {OutcomeCfr,OutcomeNode} from './outcome-cfr';
import {ResourceLimitError} from './cfr';
export interface SupportedOutcomeOptions {importance?:number;iterationWeight?:number;opponentExploration?:number;maxVisits?:number;deadline?:number}
export class OutcomeDeadline extends Error{}

/** Single-path CFR with positive proposals for both players' actions. Own
 * averages need histories after zero-policy opponent actions as well. Keep
 * the legacy OutcomeCfr episode/checkpoint behavior separate; GeneralSolver
 * versions this corrected estimator. Allocations, numeric state and traversal
 * RNG commit only after a complete valid episode. No learned leaf values. */
export function supportedOutcomeIteration(trainer:OutcomeCfr,root:GameState,target:number,options:SupportedOutcomeOptions={}):void {
 const {importance=1,iterationWeight=1,opponentExploration=.1,maxVisits=512,deadline=Infinity}=options;
 if(!Number.isSafeInteger(target)||target<0||!Number.isFinite(importance)||importance<=0||!Number.isFinite(iterationWeight)||iterationWeight<=0||!(trainer.exploration>0&&trainer.exploration<=1)||!(opponentExploration>0&&opponentExploration<=1)||!Number.isSafeInteger(maxVisits)||maxVisits<1||Number.isNaN(deadline))throw new Error('Invalid supported outcome parameters.');
 const pending=new Map<string,OutcomeNode>(),changes=new Map<OutcomeNode,{regrets:number[];sums:number[]}>(),rngBefore=trainer.rng.state;let visits=0;
 const checkTime=()=>{if(performance.now()>=deadline)throw new OutcomeDeadline();};
 const walk=(state:GameState,own:number,opponents:number,sampled:number):number=>{
  if(++visits>maxVisits)throw new ResourceLimitError('Supported outcome traversal exceeded its visit budget.');
  if((visits&63)===0)checkTime();
  if(state.player<0){const value=state.returns()[target];if(!Number.isFinite(value))throw new ResourceLimitError('Invalid supported outcome terminal utility.');return value;}
  const key=state.informationKey(),actions=[...state.actions()];if(!actions.length)throw new Error('Empty supported outcome decision.');
  let node=trainer.nodes.get(key)??pending.get(key);
  if(!node){if(trainer.nodes.size+pending.size>=trainer.maxNodes)throw new ResourceLimitError('Supported outcome information-set budget reached.');node={actions,regrets:actions.map(()=>0),sums:actions.map(()=>0),visits:0};pending.set(key,node);}
  if(node.actions.join('|')!==actions.join('|'))throw new Error('Supported outcome information set has inconsistent actions.');
  const policy=trainer.policy(state,false),updating=state.player===target,epsilon=updating?trainer.exploration:opponentExploration,proposal=policy.map(v=>(1-epsilon)*v+epsilon/policy.length),action=trainer.rng.choose(proposal);
  if(!Number.isInteger(action)||action<0||action>=actions.length)throw new Error('Invalid supported outcome sample.');
  const child=walk(state.child(actions[action]),updating?own*policy[action]:own,updating?opponents:opponents*policy[action],sampled*proposal[action]);
  if(!updating){const value=child*policy[action]/proposal[action];if(!Number.isFinite(value))throw new ResourceLimitError('Supported outcome utility exceeded numeric limits.');return value;}
  const actionEstimate=child/proposal[action],value=policy[action]*actionEstimate,regretWeight=importance*opponents/sampled,averageWeight=importance*own/sampled,delta=changes.get(node)??{regrets:actions.map(()=>0),sums:actions.map(()=>0)};
  for(let a=0;a<actions.length;a++){delta.regrets[a]+=regretWeight*((a===action?actionEstimate:0)-value);delta.sums[a]+=averageWeight*policy[a];if(!Number.isFinite(delta.regrets[a])||!Number.isFinite(delta.sums[a]))throw new ResourceLimitError('Supported outcome importance exceeded numeric limits.');}
  changes.set(node,delta);return value;
 };
 try{
  checkTime();walk(root,1,1,1);checkTime();
  for(const [node,d]of changes)for(let a=0;a<node.actions.length;a++)if(!Number.isFinite(node.regrets[a]+iterationWeight*d.regrets[a])||!Number.isFinite(node.sums[a]+iterationWeight*d.sums[a]))throw new ResourceLimitError('Weighted supported outcome update exceeded numeric limits.');
  for(const [key,node]of pending)trainer.nodes.set(key,node);
  for(const [node,d]of changes){node.visits++;for(let a=0;a<node.actions.length;a++){node.regrets[a]+=iterationWeight*d.regrets[a];node.sums[a]+=iterationWeight*d.sums[a];}}
  trainer.episodes++;
 }catch(error){trainer.rng.state=rngBefore;throw error;}
}
