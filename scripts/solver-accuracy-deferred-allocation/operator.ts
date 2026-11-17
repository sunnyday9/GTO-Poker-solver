import type {GameState} from '../../src/solver/game';
import {OutcomeCfr,type OutcomeNode} from '../../src/solver/outcome-cfr';
import {OutcomeDeadline,type SupportedOutcomeOptions} from '../../src/solver/supported-outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
const validActions=(a:readonly string[])=>a.length>0&&a.length<=30&&new Set(a).size===a.length&&a.every(v=>typeof v==='string'&&v.length>0&&v.length<=128);
export class Menus{
 readonly rows=new Map<string,string>();private readonly pool=new Map<string,string>();
 constructor(readonly maximum=1000000){if(!Number.isSafeInteger(maximum)||maximum<1||maximum>1000000)throw Error('Invalid research menu capacity');}
 checkpoint(){return{schema:'research.deferred-menus.v1' as const,maximum:this.maximum,rows:[...this.rows]};}
 restore(value:ReturnType<Menus['checkpoint']>){
  if(value?.schema!=='research.deferred-menus.v1'||value.maximum!==this.maximum||!Array.isArray(value.rows)||value.rows.length>this.maximum)throw Error('Invalid research menu checkpoint');const next=new Map<string,string>();
  for(const[key,sig]of value.rows){if(typeof key!=='string'||key.length>20000||next.has(key)||typeof sig!=='string')throw Error('Invalid research menu entry');const parsed=JSON.parse(sig);if(!Array.isArray(parsed)||parsed.length!==2||!Number.isSafeInteger(parsed[0])||parsed[0]<0||!Array.isArray(parsed[1])||!validActions(parsed[1])||JSON.stringify(parsed)!==sig)throw Error('Invalid research menu signature');next.set(key,sig);}
  this.rows.clear();this.pool.clear();this.commit(next);
 }
 commit(pending:Map<string,string>){for(const[key,value]of pending){let sig=this.pool.get(value);if(sig===undefined){this.pool.set(value,value);sig=value;}this.rows.set(key,sig);}}
}
export function deferredCheckpoint(t:OutcomeCfr,m:Menus){return{schema:'research.deferred-state.v1' as const,trainer:t.checkpoint(),menus:m.checkpoint()};}
export function restoreDeferred(t:OutcomeCfr,m:Menus,value:ReturnType<typeof deferredCheckpoint>){
 if(value?.schema!=='research.deferred-state.v1')throw Error('Invalid research deferred state');const next=new OutcomeCfr(1,t.maxNodes,t.exploration,t.initialPolicy),menus=new Menus(m.maximum);next.restore(value.trainer);menus.restore(value.menus);
 for(const[key,node]of next.nodes){const sig=menus.rows.get(key);if(!sig||node.visits<1||JSON.stringify(JSON.parse(sig)[1])!==JSON.stringify(node.actions))throw Error('Numeric row lacks a consistent validated menu');}
 t.restore(next.checkpoint());m.restore(menus.checkpoint());
}
/** Research allocation version: persistent actor/menu signatures for every
 * observed key, numeric rows only for completed updater visits. Arithmetic,
 * positive proposals and reach weights match the supported legacy operator. */
export function deferredIteration(t:OutcomeCfr,menus:Menus,root:GameState,target:number,options:SupportedOutcomeOptions={}){
 const{importance=1,iterationWeight=1,opponentExploration=.1,maxVisits=512,deadline=Infinity}=options;
 if(!Number.isSafeInteger(target)||target<0||!Number.isFinite(importance)||importance<=0||!Number.isFinite(iterationWeight)||iterationWeight<=0||!(t.exploration>0&&t.exploration<=1)||!(opponentExploration>0&&opponentExploration<=1)||!Number.isSafeInteger(maxVisits)||maxVisits<1||Number.isNaN(deadline))throw Error('Invalid deferred outcome options');
 const pending=new Map<string,OutcomeNode>(),signatures=new Map<string,string>(),changes=new Map<OutcomeNode,{regrets:number[];sums:number[]}>(),rngBefore=t.rng.state;let visits=0;
 const time=()=>{if(performance.now()>=deadline)throw new OutcomeDeadline();};
 const walk=(state:GameState,own:number,others:number,sampled:number):number=>{
  if(++visits>maxVisits)throw new ResourceLimitError('Deferred outcome visit limit');if((visits&63)===0)time();
  if(state.player<0){const value=state.returns()[target];if(!Number.isFinite(value))throw new ResourceLimitError('Invalid deferred utility');return value;}
  const key=state.informationKey(),actions=[...state.actions()];if(typeof key!=='string'||key.length>20000||!validActions(actions)||!Number.isSafeInteger(state.player))throw Error('Invalid deferred observation');const sig=JSON.stringify([state.player,actions]),known=menus.rows.get(key)??signatures.get(key);
  if(known!==undefined&&known!==sig)throw Error('Deferred actor/menu mismatch');if(known===undefined){if(menus.rows.size+signatures.size>=menus.maximum)throw new ResourceLimitError('Deferred validated-menu limit');signatures.set(key,sig);}
  let node=t.nodes.get(key)??pending.get(key);if(node&&JSON.stringify(node.actions)!==JSON.stringify(actions))throw Error('Deferred numeric menu mismatch');const updating=state.player===target;
  if(updating&&!node){if(t.nodes.size+pending.size>=t.maxNodes)throw new ResourceLimitError('Deferred numeric-row limit');node={actions,regrets:actions.map(()=>0),sums:actions.map(()=>0),visits:0};pending.set(key,node);}
  const policy=t.policy(state,false),epsilon=updating?t.exploration:opponentExploration,proposal=policy.map(v=>(1-epsilon)*v+epsilon/policy.length),action=t.rng.choose(proposal);if(policy.length!==actions.length||policy.some(v=>!Number.isFinite(v)||v<0)||Math.abs(policy.reduce((a,b)=>a+b,0)-1)>1e-8||!Number.isInteger(action)||action<0||action>=actions.length)throw Error('Invalid deferred policy/sample');
  const child=walk(state.child(actions[action]),updating?own*policy[action]:own,updating?others:others*policy[action],sampled*proposal[action]);
  if(!updating){const value=child*policy[action]/proposal[action];if(!Number.isFinite(value))throw new ResourceLimitError('Deferred utility overflow');return value;}
  const actionEstimate=child/proposal[action],value=policy[action]*actionEstimate,rw=importance*others/sampled,sw=importance*own/sampled,d=changes.get(node!)??{regrets:actions.map(()=>0),sums:actions.map(()=>0)};
  for(let a=0;a<actions.length;a++){d.regrets[a]+=rw*((a===action?actionEstimate:0)-value);d.sums[a]+=sw*policy[a];if(!Number.isFinite(d.regrets[a])||!Number.isFinite(d.sums[a]))throw new ResourceLimitError('Deferred weight overflow');}changes.set(node!,d);return value;
 };
 try{time();walk(root,1,1,1);time();for(const[n,d]of changes)for(let a=0;a<n.actions.length;a++)if(!Number.isFinite(n.regrets[a]+iterationWeight*d.regrets[a])||!Number.isFinite(n.sums[a]+iterationWeight*d.sums[a]))throw new ResourceLimitError('Deferred weighted update overflow');for(const[k,n]of pending)t.nodes.set(k,n);for(const[n,d]of changes){n.visits++;for(let a=0;a<n.actions.length;a++){n.regrets[a]+=iterationWeight*d.regrets[a];n.sums[a]+=iterationWeight*d.sums[a];}}menus.commit(signatures);t.episodes++;}catch(e){t.rng.state=rngBefore;throw e;}
}
