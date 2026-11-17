import type {GameState} from '../../src/solver/game';
import type {OutcomeCfr,OutcomeNode} from '../../src/solver/outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
import {OutcomeDeadline,type SupportedOutcomeOptions} from '../../src/solver/supported-outcome-cfr';
import {Baselines,type Observation} from './baselines';
/** Research control variates: Qhat(a)=b(a)+1[A=a]*(child-b(a))/q(a).
 * Values are read from past committed baseline state. Prefix/world weights
 * and own-reach averages stay unchanged; original terminal returns remain.
 * A literal zero-vector path retains the old arithmetic bit for bit. */
export function varianceIteration(trainer:OutcomeCfr,bank:Baselines,root:GameState,target:number,options:SupportedOutcomeOptions={}):number{
 const {importance=1,iterationWeight=1,opponentExploration=.1,maxVisits=512,deadline=Infinity}=options;
 if(!Number.isSafeInteger(target)||target<0||!Number.isFinite(importance)||importance<=0||!Number.isFinite(iterationWeight)||iterationWeight<=0||!(trainer.exploration>0&&trainer.exploration<=1)||!(opponentExploration>0&&opponentExploration<=1)||!Number.isSafeInteger(maxVisits)||maxVisits<1||Number.isNaN(deadline))throw Error('Invalid research outcome parameters');
 const pending=new Map<string,OutcomeNode>(),changes=new Map<OutcomeNode,{regrets:number[];sums:number[]}>(),observations:Observation[]=[],rngBefore=trainer.rng.state;let visits=0;
 const checkTime=()=>{if(performance.now()>=deadline)throw new OutcomeDeadline();};
 const walk=(state:GameState,own:number,opponents:number,sampled:number):number=>{
  if(++visits>maxVisits)throw new ResourceLimitError('Research outcome visit limit');if((visits&63)===0)checkTime();
  if(state.player<0){const u=state.returns()[target];if(!Number.isFinite(u))throw new ResourceLimitError('Invalid research terminal utility');return u;}
  const key=state.informationKey(),actions=[...state.actions()];if(!actions.length)throw Error('Empty research decision');let node=trainer.nodes.get(key)??pending.get(key);
  if(!node){if(trainer.nodes.size+pending.size>=trainer.maxNodes)throw new ResourceLimitError('Research outcome node limit');node={actions,regrets:actions.map(()=>0),sums:actions.map(()=>0),visits:0};pending.set(key,node);}if(node.actions.join('|')!==actions.join('|'))throw Error('Research outcome actions disagree');
  const policy=trainer.policy(state,false),updating=state.player===target,epsilon=updating?trainer.exploration:opponentExploration,proposal=policy.map(v=>(1-epsilon)*v+epsilon/policy.length),baseline=bank.snapshot(target,state,key,actions),action=trainer.rng.choose(proposal);if(!Number.isInteger(action)||action<0||action>=actions.length)throw Error('Invalid research sample');
  const child=walk(state.child(actions[action]),updating?own*policy[action]:own,updating?opponents:opponents*policy[action],sampled*proposal[action]);observations.push({snapshot:baseline,action,child});
  const corrected=baseline.values.some(v=>v!==0)?baseline.values.map((v,a)=>a===action?v+(child-v)/proposal[action]:v):null;
  if(corrected?.some(v=>!Number.isFinite(v)))throw new ResourceLimitError('Research control-variate overflow');
  if(!updating){const value=corrected?corrected.reduce((sum,v,a)=>sum+policy[a]*v,0):child*policy[action]/proposal[action];if(!Number.isFinite(value))throw new ResourceLimitError('Research utility overflow');return value;}
  const actionEstimate=child/proposal[action],value=corrected?corrected.reduce((sum,v,a)=>sum+policy[a]*v,0):policy[action]*actionEstimate,regretWeight=importance*opponents/sampled,averageWeight=importance*own/sampled,delta=changes.get(node)??{regrets:actions.map(()=>0),sums:actions.map(()=>0)};
  for(let a=0;a<actions.length;a++){delta.regrets[a]+=regretWeight*((corrected?corrected[a]:a===action?actionEstimate:0)-value);delta.sums[a]+=averageWeight*policy[a];if(!Number.isFinite(delta.regrets[a])||!Number.isFinite(delta.sums[a]))throw new ResourceLimitError('Research importance overflow');}changes.set(node,delta);return value;
 };
 try{checkTime();const value=walk(root,1,1,1);checkTime();for(const [n,d]of changes)for(let a=0;a<n.actions.length;a++)if(!Number.isFinite(n.regrets[a]+iterationWeight*d.regrets[a])||!Number.isFinite(n.sums[a]+iterationWeight*d.sums[a]))throw new ResourceLimitError('Research weighted update overflow');const prepared=bank.prepare(observations);for(const [k,n]of pending)trainer.nodes.set(k,n);for(const [n,d]of changes){n.visits++;for(let a=0;a<n.actions.length;a++){n.regrets[a]+=iterationWeight*d.regrets[a];n.sums[a]+=iterationWeight*d.sums[a];}}bank.commit(prepared);trainer.episodes++;return value;}catch(e){trainer.rng.state=rngBefore;throw e;}
}
