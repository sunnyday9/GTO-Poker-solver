import type {GameState} from '../../src/solver/game';
export interface Descriptor{key:string;labels:readonly string[];indices:readonly number[]}
export interface BaselineRow{actions:string[];values:number[];visits:number[]}
export interface Snapshot extends Descriptor{values:number[]}
export interface Observation{snapshot:Snapshot;action:number;child:number}
/** Research-only values. No current episode mutates this table until the
 * complete regret/average/baseline transaction has been validated. */
export class Baselines{
 readonly rows=new Map<string,BaselineRow>();
 constructor(readonly alpha=.1,readonly bound=1,readonly maxRows=250000,readonly describe?:(s:GameState,key:string,actions:readonly string[])=>Descriptor){if(!Number.isFinite(alpha)||alpha<0||alpha>1||!Number.isFinite(bound)||bound<=0||!Number.isSafeInteger(maxRows)||maxRows<1)throw Error('Invalid research baseline settings');}
 snapshot(target:number,state:GameState,key:string,actions:readonly string[]):Snapshot{
  const d=this.describe?this.describe(state,key,actions):{key,labels:actions,indices:actions.map((_,i)=>i)},k=JSON.stringify([target,d.key]);
  if(typeof d.key!=='string'||d.key.length>20000||d.labels.length!==actions.length||new Set(d.labels).size!==actions.length||d.labels.some(v=>typeof v!=='string'||!v.length)||d.indices.length!==actions.length||new Set(d.indices).size!==actions.length||d.indices.some(i=>!Number.isInteger(i)||i<0||i>=actions.length))throw Error('Invalid baseline action descriptor');
  const r=this.rows.get(k);if(r&&r.actions.join('|')!==d.labels.join('|'))throw Error('Baseline actions disagree');const values=d.indices.map(i=>r?.values[i]??0);if(values.some(v=>!Number.isFinite(v)||Math.abs(v)>this.bound))throw Error('Invalid baseline value');return{key:k,labels:d.labels,indices:d.indices,values};
 }
 prepare(observations:readonly Observation[]):Map<string,BaselineRow>{
  const pending=new Map<string,BaselineRow>();if(this.alpha===0)return pending;let newRows=0;
  for(const o of observations){const s=o.snapshot;if(!Number.isFinite(o.child)||!Number.isInteger(o.action)||o.action<0||o.action>=s.indices.length)throw Error('Invalid baseline learning observation');let r=pending.get(s.key);if(!r){const old=this.rows.get(s.key);if(!old&&this.rows.size+newRows>=this.maxRows)continue;r=old?structuredClone(old):{actions:[...s.labels],values:s.labels.map(()=>0),visits:s.labels.map(()=>0)};pending.set(s.key,r);if(!old)newRows++;}const a=s.indices[o.action],value=Math.max(-this.bound,Math.min(this.bound,o.child));r.values[a]=(1-this.alpha)*r.values[a]+this.alpha*value;r.visits[a]++;if(!Number.isFinite(r.values[a])||Math.abs(r.values[a])>this.bound+1e-12||!Number.isSafeInteger(r.visits[a]))throw Error('Baseline update exceeds limits');}
  return pending;
 }
 commit(pending:Map<string,BaselineRow>){for(const [k,v]of pending)this.rows.set(k,v);}
 checkpoint(){return{schema:'riverlab.research-baselines.v1',alpha:this.alpha,bound:this.bound,maxRows:this.maxRows,rows:structuredClone([...this.rows])};}
 restore(value:ReturnType<Baselines['checkpoint']>){if(value?.schema!=='riverlab.research-baselines.v1'||value.alpha!==this.alpha||value.bound!==this.bound||value.maxRows!==this.maxRows||!Array.isArray(value.rows)||value.rows.length>this.maxRows)throw Error('Incompatible research baseline checkpoint');const rows=new Map<string,BaselineRow>();for(const [key,r]of value.rows){if(typeof key!=='string'||rows.has(key)||!r||!Array.isArray(r.actions)||!r.actions.length||r.actions.length>30||new Set(r.actions).size!==r.actions.length||r.actions.some(a=>typeof a!=='string'||!a.length)||!Array.isArray(r.values)||!Array.isArray(r.visits)||r.values.length!==r.actions.length||r.visits.length!==r.actions.length||r.values.some(v=>!Number.isFinite(v)||Math.abs(v)>this.bound+1e-12)||r.visits.some(v=>!Number.isSafeInteger(v)||v<0))throw Error('Invalid research baseline checkpoint');rows.set(key,structuredClone(r));}this.rows.clear();for(const [k,r]of rows)this.rows.set(k,r);}
}
