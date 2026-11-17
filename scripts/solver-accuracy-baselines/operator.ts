import type {GameState} from '../../src/solver/game';
import type {OutcomeCfr,OutcomeNode} from '../../src/solver/outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';

export class BaselineDeadline extends Error{}
export interface PredictionRow {actions:string[];values:number[];counts:number[]}
interface Observation {actions:readonly string[];totals:number[];counts:number[]}
export interface SamplingOptions {traversal:'external'|'outcome';importance:number;iterationWeight:number;ownExploration:number;opponentExploration:number;maxVisits:number;deadline:number}
const defaults:SamplingOptions={traversal:'external',importance:1,iterationWeight:1,ownExploration:.6,opponentExploration:.1,maxVisits:4096,deadline:Infinity};

/** Utility predictions only. A cache miss or full cache uses zero, leaving
 * the action game and the exact information-set strategy keys unchanged. */
export class BaselineTable {
 readonly rows=new Map<string,PredictionRow>();
 constructor(readonly maxEntries=8192,readonly alpha=.25,readonly clip=1000,readonly learn=true){
  if(!Number.isSafeInteger(maxEntries)||maxEntries<0||maxEntries>250000||!(alpha>0&&alpha<=1)||!Number.isFinite(clip)||clip<=0)throw Error('Invalid baseline table limits.');
 }
 read(key:string,actions:readonly string[]):readonly number[]{
  if(key.length>20000||actions.length>30)throw new ResourceLimitError('Baseline key/action limit.');
  const row=this.rows.get(key);if(row&&row.actions.join('|')!==actions.join('|'))throw Error('Baseline action mismatch.');
  return row?.values??actions.map(()=>0);
 }
 prepare(observations:Map<string,Observation>):Map<string,PredictionRow>{
  const changes=new Map<string,PredictionRow>();if(!this.learn||!this.maxEntries)return changes;let inserts=0;
  for(const [key,o]of observations){
   const old=this.rows.get(key);if(!old&&this.rows.size+inserts>=this.maxEntries)continue;
   const row:PredictionRow=old?{actions:[...old.actions],values:[...old.values],counts:[...old.counts]}:{actions:[...o.actions],values:o.actions.map(()=>0),counts:o.actions.map(()=>0)};
   for(let a=0;a<row.actions.length;a++)if(o.counts[a]){
    const prediction=Math.max(-this.clip,Math.min(this.clip,o.totals[a]/o.counts[a]));
    row.values[a]=(1-this.alpha)*row.values[a]+this.alpha*prediction;row.counts[a]+=o.counts[a];
    if(!Number.isFinite(row.values[a])||!Number.isSafeInteger(row.counts[a]))throw new ResourceLimitError('Baseline prediction numeric limit.');
   }
   if(!old)inserts++;changes.set(key,row);
  }return changes;
 }
 checkpoint(){return structuredClone([...this.rows]);}
}

/** Frozen baseline control variates on the uncut game. At a sampled node:
 * actionEstimate[a] = b[a] + 1[a=sample]*(child-b[a])/q[a].
 * Utility estimates, not policies, may share prediction keys. Prefix regret
 * and own-average importance weights still include every sampled action.
 * No production imports this experimental operator. */
export function baselineIteration(trainer:OutcomeCfr,root:GameState,target:number,table:BaselineTable,predictionKey:(s:GameState)=>string,options:Partial<SamplingOptions>={}) {
 const o={...defaults,...options};
 if(trainer.initialPolicy||!Number.isInteger(target)||target<0||!['external','outcome'].includes(o.traversal)||!Number.isFinite(o.importance)||o.importance<=0||!Number.isFinite(o.iterationWeight)||o.iterationWeight<=0||!(o.ownExploration>0&&o.ownExploration<=1)||!(o.opponentExploration>0&&o.opponentExploration<=1)||!Number.isSafeInteger(o.maxVisits)||o.maxVisits<1||Number.isNaN(o.deadline))throw Error('Invalid baseline traversal parameters.');
 const pending=new Map<string,OutcomeNode>(),deltas=new Map<OutcomeNode,{regrets:number[];sums:number[]}>(),observations=new Map<string,Observation>(),rng=trainer.rng.state;
 let visits=0,sampledNodes=0,predictionHits=0;
 const time=()=>{if(performance.now()>=o.deadline)throw new BaselineDeadline();};
 const nodeAt=(s:GameState,actions:readonly string[])=>{
  const key=s.informationKey();let node=trainer.nodes.get(key)??pending.get(key);
  if(!node){if(trainer.nodes.size+pending.size>=trainer.maxNodes)throw new ResourceLimitError('Baseline traversal information-set limit.');node={actions:[...actions],regrets:actions.map(()=>0),sums:actions.map(()=>0),visits:0};pending.set(key,node);}
  if(node.actions.join('|')!==actions.join('|'))throw Error('Baseline strategy action mismatch.');return node;
 };
 const update=(node:OutcomeNode,sigma:number[],children:number[],value:number,own:number,opponents:number,proposal:number)=>{
  const d=deltas.get(node)??{regrets:sigma.map(()=>0),sums:sigma.map(()=>0)},rw=o.importance*opponents/proposal,aw=o.importance*own/proposal;
  for(let a=0;a<sigma.length;a++){d.regrets[a]+=rw*(children[a]-value);d.sums[a]+=aw*sigma[a];if(!Number.isFinite(d.regrets[a])||!Number.isFinite(d.sums[a]))throw new ResourceLimitError('Baseline importance numeric limit.');}deltas.set(node,d);
 };
 const walk=(s:GameState,own:number,opponents:number,proposal:number):number=>{
  if(++visits>o.maxVisits)throw new ResourceLimitError('Baseline traversal visit limit.');if((visits&63)===0)time();
  if(s.player<0){const value=s.returns()[target];if(!Number.isFinite(value))throw new ResourceLimitError('Invalid baseline terminal utility.');return value;}
  const actions=s.actions();if(!actions.length)throw Error('Empty baseline decision.');const node=nodeAt(s,actions),positive=node.regrets.reduce((sum,r)=>sum+Math.max(0,r),0),sigma=node.regrets.map(r=>positive?Math.max(0,r)/positive:1/actions.length),updating=s.player===target;
  if(updating&&o.traversal==='external'){
   const children=actions.map((a,i)=>walk(s.child(a),own*sigma[i],opponents,proposal)),value=children.reduce((sum,v,a)=>sum+sigma[a]*v,0);update(node,sigma,children,value,own,opponents,proposal);return value;
  }
  sampledNodes++;const epsilon=updating?o.ownExploration:o.opponentExploration,q=sigma.map(v=>(1-epsilon)*v+epsilon/actions.length);
  // Read before drawing, and never mutate a prediction during this iteration.
  const key=table.maxEntries?predictionKey(s):'',baseline=table.maxEntries?table.read(key,actions):undefined;if(table.rows.has(key))predictionHits++;
  const a=trainer.rng.choose(q);if(!Number.isInteger(a)||a<0||a>=q.length)throw Error('Invalid baseline sampled action.');
  const child=walk(s.child(actions[a]),updating?own*sigma[a]:own,updating?opponents:opponents*sigma[a],proposal*q[a]);
  let estimates:number[]|undefined,value:number;
  if(baseline){estimates=[...baseline];estimates[a]+=(child-baseline[a])/q[a];value=estimates.reduce((sum,v,i)=>sum+sigma[i]*v,0);}
  else if(updating){estimates=actions.map(()=>0);estimates[a]=child/q[a];value=sigma[a]*estimates[a];}
  else value=child*sigma[a]/q[a]; // exact baseline-free production external arithmetic
  if(!Number.isFinite(value)||estimates?.some(v=>!Number.isFinite(v)))throw new ResourceLimitError('Corrected baseline utility numeric limit.');
  if(updating)update(node,sigma,estimates!,value,own,opponents,proposal);
  if(table.maxEntries&&table.learn){
   const observation=observations.get(key)??{actions,totals:actions.map(()=>0),counts:actions.map(()=>0)};
   if(observation.actions.join('|')!==actions.join('|'))throw Error('Shared prediction key has different actions.');observation.totals[a]+=child;observation.counts[a]++;
   if(!Number.isFinite(observation.totals[a]))throw new ResourceLimitError('Baseline observation numeric limit.');observations.set(key,observation);
  }return value;
 };
 try{
  time();const rootValue=walk(root,1,1,1);time();
  for(const [node,d]of deltas)for(let a=0;a<node.actions.length;a++)if(!Number.isFinite(node.regrets[a]+o.iterationWeight*d.regrets[a])||!Number.isFinite(node.sums[a]+o.iterationWeight*d.sums[a]))throw new ResourceLimitError('Weighted baseline update numeric limit.');
  const predictions=table.prepare(observations);time();
  for(const [key,node]of pending)trainer.nodes.set(key,node);
  for(const [node,d]of deltas){node.visits++;for(let a=0;a<node.actions.length;a++){node.regrets[a]+=o.iterationWeight*d.regrets[a];node.sums[a]+=o.iterationWeight*d.sums[a];}}
  for(const [key,row]of predictions)table.rows.set(key,row);trainer.episodes++;
  return{visits,sampledNodes,predictionHits,newRows:pending.size,rootValue};
 }catch(e){trainer.rng.state=rng;throw e;}
}
