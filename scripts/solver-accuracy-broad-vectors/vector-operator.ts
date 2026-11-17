import type {OutcomeCfr,OutcomeNode} from '../../src/solver/outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';

export interface VectorState {
 readonly player:number;
 actions():readonly string[];
 child(action:string):VectorState;
 /** Updater's exact private row, using only currently visible information. */
 updaterKey(index:number):string;
 /** Acting opponent's sampled own cards and public observations only. */
 opponentKey():string;
 utilities():Readonly<ArrayLike<number>>;
}
export class VectorDeadline extends Error{}
export interface VectorWork {publicVisits:number;rowTouches:number;newRows:number;zeroSupport:boolean}

/** Isolated prototype. Not imported by production. Shared opponent/chance
 * samples correlate rows but each importance-correct row has the same mean
 * as full CFR. Only updater rows receive own-reach averages. */
export function vectorExternalIteration(trainer:OutcomeCfr,root:VectorState,target:number,weights:readonly number[],iterationWeight=1,exploration=.1,maxVisits=4096,deadline=Infinity):VectorWork{
 if(trainer.initialPolicy)throw Error('Prototype supports uniform initial rows only.');
 if(!weights.length||weights.some(w=>!Number.isFinite(w)||w<0)||!Number.isFinite(iterationWeight)||iterationWeight<=0||!Number.isSafeInteger(target)||target<0||!(exploration>0&&exploration<=1)||!Number.isSafeInteger(maxVisits)||maxVisits<1)throw Error('Invalid vector sampling parameters.');
 const work:VectorWork={publicVisits:0,rowTouches:0,newRows:0,zeroSupport:weights.every(w=>w===0)};
 if(performance.now()>=deadline)throw new VectorDeadline();
 // A null-support chance draw is a zero operator update, not a silently
 // conditioned proposal. It advances the declared attempted-iteration clock.
 if(work.zeroSupport){trainer.episodes++;return work;}
 const pending=new Map<string,OutcomeNode>(),changes=new Map<OutcomeNode,{regrets:number[];sums:number[]}>(),rngBefore=trainer.rng.state,width=weights.length,active=weights.flatMap((w,i)=>w>0?[i]:[]);
 const row=(key:string,actions:readonly string[])=>{
  let node=trainer.nodes.get(key)??pending.get(key);
  if(!node){if(trainer.nodes.size+pending.size>=trainer.maxNodes)throw new ResourceLimitError('Vector prototype information-set limit.');node={actions:[...actions],regrets:actions.map(()=>0),sums:actions.map(()=>0),visits:0};pending.set(key,node);}
  if(node.actions.length!==actions.length||node.actions.some((a,i)=>a!==actions[i]))throw Error('Vector observation has inconsistent actions.');
  return node;
 };
 const policy=(node:OutcomeNode)=>{let total=0;for(const r of node.regrets)total+=Math.max(0,r);return node.regrets.map(r=>total?Math.max(0,r)/total:1/node.actions.length);};
 const walk=(state:VectorState,own:Float64Array,opponents:number,proposal:number):Float64Array=>{
  if(++work.publicVisits>maxVisits)throw new ResourceLimitError('Vector prototype public-visit limit.');
  if((work.publicVisits&63)===0&&performance.now()>=deadline)throw new VectorDeadline();
  if(state.player<0){const values=state.utilities();if(values.length!==width)throw Error('Vector utility dimension mismatch.');const result=new Float64Array(width);for(const i of active){if(!Number.isFinite(values[i]))throw new ResourceLimitError('Invalid vector utility.');result[i]=values[i];}return result;}
  const actions=state.actions();if(!actions.length)throw Error('Empty decision actions.');
  if(state.player!==target){
   const node=row(state.opponentKey(),actions),sigma=policy(node),q=sigma.map(v=>(1-exploration)*v+exploration/sigma.length),a=trainer.rng.choose(q),value=walk(state.child(actions[a]),own,opponents*sigma[a],proposal*q[a]);
   for(const i of active)value[i]*=sigma[a]/q[a];return value;
  }
  const seen=new Set<string>(),nodes:(OutcomeNode|undefined)[]=Array(width),policies:(number[]|undefined)[]=Array(width);
  for(const i of active){const key=state.updaterKey(i);if(seen.has(key))throw Error('Duplicate combo in vector batch.');seen.add(key);nodes[i]=row(key,actions);policies[i]=policy(nodes[i]!);work.rowTouches++;}
  const children:Float64Array[]=[],value=new Float64Array(width),next=new Float64Array(width);
  for(let a=0;a<actions.length;a++){
   for(const i of active)next[i]=own[i]*policies[i]![a];
   const child=walk(state.child(actions[a]),next,opponents,proposal);children.push(child);
   for(const i of active)value[i]+=policies[i]![a]*child[i];
  }
  for(const i of active){
   const node=nodes[i]!,sigma=policies[i]!,delta=changes.get(node)??{regrets:actions.map(()=>0),sums:actions.map(()=>0)},regretWeight=weights[i]*opponents/proposal,averageWeight=weights[i]*own[i]/proposal;
   for(let a=0;a<actions.length;a++){delta.regrets[a]+=regretWeight*(children[a][i]-value[i]);delta.sums[a]+=averageWeight*sigma[a];if(!Number.isFinite(delta.regrets[a])||!Number.isFinite(delta.sums[a]))throw new ResourceLimitError('Vector importance exceeded numeric limits.');}
   changes.set(node,delta);
  }
  return value;
 };
 try{
  walk(root,new Float64Array(width).fill(1),1,1);if(performance.now()>=deadline)throw new VectorDeadline();
  for(const[node,d]of changes)for(let a=0;a<node.actions.length;a++)if(!Number.isFinite(node.regrets[a]+iterationWeight*d.regrets[a])||!Number.isFinite(node.sums[a]+iterationWeight*d.sums[a]))throw new ResourceLimitError('Weighted vector update exceeded numeric limits.');
  for(const[key,node]of pending)trainer.nodes.set(key,node);
  for(const[node,d]of changes){node.visits++;for(let a=0;a<node.actions.length;a++){node.regrets[a]+=iterationWeight*d.regrets[a];node.sums[a]+=iterationWeight*d.sums[a];}}
  trainer.episodes++;work.newRows=pending.size;return work;
 }catch(error){trainer.rng.state=rngBefore;throw error;}
}
