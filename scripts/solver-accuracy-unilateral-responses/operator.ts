import type {GameState} from '../../src/solver/game';
import type {OutcomeCfr,OutcomeNode} from '../../src/solver/outcome-cfr';
import {OutcomeDeadline,type SupportedOutcomeOptions} from '../../src/solver/supported-outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
/** Research-only one-player learning against a fixed external policy. Other
 * players have no numeric rows here; their reader validates legal lifting.
 * Positive opponent proposals preserve own-reach average contributions. */
export function responseIteration(t:OutcomeCfr,root:GameState,target:number,opponent:(s:GameState)=>readonly number[],options:SupportedOutcomeOptions={}){
 const {importance=1,iterationWeight=1,opponentExploration=.1,maxVisits=512,deadline=Infinity}=options;
 if(!Number.isSafeInteger(target)||target<0||!Number.isFinite(importance)||importance<=0||!Number.isFinite(iterationWeight)||iterationWeight<=0||!(t.exploration>0&&t.exploration<=1)||!(opponentExploration>0&&opponentExploration<=1)||!Number.isSafeInteger(maxVisits)||maxVisits<1||Number.isNaN(deadline))throw Error('Invalid research response options');
 const pending=new Map<string,OutcomeNode>(),changes=new Map<OutcomeNode,{r:number[];s:number[]}>(),rngBefore=t.rng.state;let visits=0;
 const time=()=>{if(performance.now()>=deadline)throw new OutcomeDeadline();};
 const walk=(state:GameState,own:number,others:number,sampled:number):number=>{
  if(++visits>maxVisits)throw new ResourceLimitError('Response visit limit');if((visits&63)===0)time();
  if(state.player<0){const value=state.returns()[target];if(!Number.isFinite(value))throw new ResourceLimitError('Invalid response utility');return value;}
  const actions=[...state.actions()],updating=state.player===target;let node:OutcomeNode|undefined;
  if(!actions.length||actions.length>30||new Set(actions).size!==actions.length)throw Error('Invalid response menu');
  if(updating){const key=state.informationKey();node=t.nodes.get(key)??pending.get(key);if(!node){if(t.nodes.size+pending.size>=t.maxNodes)throw new ResourceLimitError('Response target-row limit');node={actions,regrets:actions.map(()=>0),sums:actions.map(()=>0),visits:0};pending.set(key,node);}if(node.actions.join('|')!==actions.join('|'))throw Error('Response target menu mismatch');}
  const sigma=updating?t.policy(state,false):[...opponent(state)];if(sigma.length!==actions.length||sigma.some(v=>!Number.isFinite(v)||v<0)||Math.abs(sigma.reduce((a,b)=>a+b,0)-1)>1e-8)throw Error('Invalid response policy');
  const e=updating?t.exploration:opponentExploration,q=sigma.map(p=>(1-e)*p+e/sigma.length),a=t.rng.choose(q);if(!Number.isInteger(a)||a<0||a>=actions.length)throw Error('Invalid response draw');
  const child=walk(state.child(actions[a]),updating?own*sigma[a]:own,updating?others:others*sigma[a],sampled*q[a]);
  const estimate=child/q[a],value=sigma[a]*estimate;if(!Number.isFinite(value))throw new ResourceLimitError('Response value overflow');
  if(updating){const d=changes.get(node!)??{r:actions.map(()=>0),s:actions.map(()=>0)},rw=importance*others/sampled,sw=importance*own/sampled;for(let i=0;i<actions.length;i++){d.r[i]+=rw*((i===a?estimate:0)-value);d.s[i]+=sw*sigma[i];if(!Number.isFinite(d.r[i])||!Number.isFinite(d.s[i]))throw new ResourceLimitError('Response weight overflow');}changes.set(node!,d);}return value;
 };
 try{time();walk(root,1,1,1);time();for(const[n,d]of changes)for(let a=0;a<n.actions.length;a++)if(!Number.isFinite(n.regrets[a]+iterationWeight*d.r[a])||!Number.isFinite(n.sums[a]+iterationWeight*d.s[a]))throw new ResourceLimitError('Response weighted update overflow');for(const[k,n]of pending)t.nodes.set(k,n);for(const[n,d]of changes){n.visits++;for(let a=0;a<n.actions.length;a++){n.regrets[a]+=iterationWeight*d.r[a];n.sums[a]+=iterationWeight*d.s[a];}}t.episodes++;}catch(e){t.rng.state=rngBefore;throw e;}
}
