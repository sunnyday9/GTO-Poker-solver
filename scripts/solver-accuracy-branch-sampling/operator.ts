import type {GameState} from '../../src/solver/game';
import type {OutcomeCfr,OutcomeNode} from '../../src/solver/outcome-cfr';
import {OutcomeDeadline} from '../../src/solver/supported-outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
import {Menus} from '../solver-accuracy-deferred-allocation/operator';

export type Enumeration='none'|'first'|'all';
export interface BranchOptions{enumerate?:Enumeration;importance?:number;iterationWeight?:number;opponentExploration?:number;maxVisits?:number;maxDepth?:number;deadline?:number}
export interface BranchWork{calls:number;terminals:number;sampledDecisions:number;enumeratedNodes:number;enumeratedActions:number;maximumDepth:number;numericPending:number;menusPending:number}
export class BranchFailure extends Error{constructor(readonly reason:unknown,readonly work:Readonly<BranchWork>){super(String(reason));this.name='BranchFailure';}}
const validActions=(a:readonly string[])=>a.length>0&&a.length<=30&&new Set(a).size===a.length&&a.every(v=>typeof v==='string'&&v.length>0&&v.length<=128);

/** Mixed enumeration/outcome sampling on one fixed hidden world. Every policy
 * is frozen for the episode. Numeric and menu deltas commit only after all
 * siblings and preparation pass. Diagnostic work records failed calls; they
 * are separate from transactional trainer episode/node-visit counters. */
export function branchIteration(t:OutcomeCfr,menus:Menus,root:GameState,target:number,options:BranchOptions={}):Readonly<BranchWork>{
 const{enumerate='none',importance=1,iterationWeight=1,opponentExploration=.1,maxVisits=enumerate==='none'?512:8192,maxDepth=512,deadline=Infinity}=options;
 if(!['none','first','all'].includes(enumerate)||!Number.isSafeInteger(target)||target<0||!Number.isFinite(importance)||importance<=0||!Number.isFinite(iterationWeight)||iterationWeight<=0||!(t.exploration>0&&t.exploration<=1)||!(opponentExploration>0&&opponentExploration<=1)||!Number.isSafeInteger(maxVisits)||maxVisits<1||!Number.isSafeInteger(maxDepth)||maxDepth<0||Number.isNaN(deadline))throw Error('Invalid branch-sampling options');
 const work:BranchWork={calls:0,terminals:0,sampledDecisions:0,enumeratedNodes:0,enumeratedActions:0,maximumDepth:0,numericPending:0,menusPending:0},pending=new Map<string,OutcomeNode>(),signatures=new Map<string,string>(),policies=new Map<string,number[]>(),changes=new Map<OutcomeNode,{regrets:number[];sums:number[]}>(),rngBefore=t.rng.state;
 const time=()=>{if(performance.now()>=deadline)throw new OutcomeDeadline();};
 const walk=(state:GameState,own:number,others:number,sampled:number,ownDepth:number,depth:number):number=>{
  work.calls++;work.maximumDepth=Math.max(work.maximumDepth,depth);if(work.calls>maxVisits||depth>maxDepth)throw new ResourceLimitError('Branch traversal work/depth limit');if((work.calls&63)===1)time();
  if(state.player<0){work.terminals++;const value=state.returns()[target];if(!Number.isFinite(value))throw new ResourceLimitError('Invalid branch utility');return value;}
  const key=state.informationKey(),actions=[...state.actions()];if(typeof key!=='string'||key.length>20000||!validActions(actions)||!Number.isSafeInteger(state.player))throw Error('Invalid branch observation');
  const sig=JSON.stringify([state.player,actions]),known=menus.rows.get(key)??signatures.get(key);if(known!==undefined&&known!==sig)throw Error('Branch actor/menu mismatch');if(known===undefined){if(menus.rows.size+signatures.size>=menus.maximum)throw new ResourceLimitError('Branch validated-menu limit');signatures.set(key,sig);work.menusPending=signatures.size;}
  let node=t.nodes.get(key)??pending.get(key);if(node&&JSON.stringify(node.actions)!==JSON.stringify(actions))throw Error('Branch numeric menu mismatch');const updating=state.player===target;
  if(updating&&!node){if(t.nodes.size+pending.size>=t.maxNodes)throw new ResourceLimitError('Branch numeric-row limit');node={actions,regrets:actions.map(()=>0),sums:actions.map(()=>0),visits:0};pending.set(key,node);work.numericPending=pending.size;}
  let policy=policies.get(key);if(!policy){policy=[...t.policy(state,false)];if(policy.length!==actions.length||policy.some(v=>!Number.isFinite(v)||v<0)||Math.abs(policy.reduce((a,b)=>a+b,0)-1)>1e-8)throw Error('Invalid branch policy');policies.set(key,policy);}
  const expand=updating&&(enumerate==='all'||enumerate==='first'&&ownDepth===0);let value:number,estimates:number[];
  if(expand){
   work.enumeratedNodes++;work.enumeratedActions+=actions.length;
   // Enumerated own edges have no proposal factor, including zero-policy
   // actions. Own reach still changes for their downstream average deltas.
   estimates=actions.map((a,i)=>walk(state.child(a),own*policy[i],others,sampled,ownDepth+1,depth+1));value=estimates.reduce((sum,v,i)=>sum+policy[i]*v,0);
  }else{
   const epsilon=updating?t.exploration:opponentExploration,proposal=policy.map(v=>(1-epsilon)*v+epsilon/policy.length),action=t.rng.choose(proposal);if(!Number.isInteger(action)||action<0||action>=actions.length)throw Error('Invalid branch sample');work.sampledDecisions++;
   const child=walk(state.child(actions[action]),updating?own*policy[action]:own,updating?others:others*policy[action],sampled*proposal[action],ownDepth+Number(updating),depth+1);
   if(!updating){value=child*policy[action]/proposal[action];if(!Number.isFinite(value))throw new ResourceLimitError('Branch utility overflow');return value;}
   const actionEstimate=child/proposal[action];value=policy[action]*actionEstimate;estimates=actions.map((_,a)=>a===action?actionEstimate:0);
  }
  const rw=importance*others/sampled,sw=importance*own/sampled,d=changes.get(node!)??{regrets:actions.map(()=>0),sums:actions.map(()=>0)};
  for(let a=0;a<actions.length;a++){d.regrets[a]+=rw*(estimates[a]-value);d.sums[a]+=sw*policy[a];if(!Number.isFinite(d.regrets[a])||!Number.isFinite(d.sums[a]))throw new ResourceLimitError('Branch weight overflow');}changes.set(node!,d);return value;
 };
 try{
  time();walk(root,1,1,1,0,0);time();if(!Number.isSafeInteger(t.episodes+1))throw new ResourceLimitError('Branch episode counter overflow');
  const prepared=new Map<OutcomeNode,{regrets:number[];sums:number[];visits:number}>();
  for(const[n,d]of changes){const regrets=n.regrets.map((v,a)=>v+iterationWeight*d.regrets[a]),sums=n.sums.map((v,a)=>v+iterationWeight*d.sums[a]),visits=n.visits+1;if(!Number.isSafeInteger(visits)||!regrets.every(Number.isFinite)||!sums.every(v=>Number.isFinite(v)&&v>=0))throw new ResourceLimitError('Branch weighted update/counter overflow');prepared.set(n,{regrets,sums,visits});}
  time();
  // No callbacks, policy reads or fallible validation after this boundary.
  // Catastrophic allocator/process failure is not a rollback guarantee.
  menus.commit(signatures);for(const[k,n]of pending)t.nodes.set(k,n);for(const[n,next]of prepared){n.regrets=next.regrets;n.sums=next.sums;n.visits=next.visits;}t.episodes++;return Object.freeze(work);
 }catch(e){t.rng.state=rngBefore;throw new BranchFailure(e,Object.freeze({...work}));}
}

/** At most one updater branching event; no cards, policies or values used.
 * D counts action edges; A*(D+1) also bounds all terminal calls. */
export function firstWorkBound(maximumPathEdges:number,maximumActions=30){if(!Number.isSafeInteger(maximumPathEdges)||maximumPathEdges<0||!Number.isSafeInteger(maximumActions)||maximumActions<1||maximumActions>30)throw Error('Invalid public branch bound');const visits=maximumActions*(maximumPathEdges+1);if(!Number.isSafeInteger(visits))throw Error('Unsafe public branch bound');return visits;}
