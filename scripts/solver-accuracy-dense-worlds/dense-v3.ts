import {createHash} from 'node:crypto';
import {root,legal,child,settlement} from '../solver-accuracy-root-index/reference-repair';
import type {Fixture,State} from '../solver-accuracy-root-index/reference-repair';
import {subsetPrizeEquity} from '../independent-multiway-evaluation/reference';
import {PopulationLimit} from '../solver-accuracy-policy-population/meta';
import {finiteTrace} from '../solver-accuracy-policy-population/finite-poker-adapter';
import {responseKey} from '../solver-accuracy-policy-population/finite-responses';
import type {ResponseRow} from '../solver-accuracy-policy-population/finite-responses';
import type {PublicObservation} from '../solver-accuracy-variance-baselines/evaluate';
import {cardText} from '../../src/solver/cards';

export interface DenseLimits {maximumNodes:number;maximumWorlds:number;maximumCells:number;maximumRows:number;maximumActionCells:number;maximumDepth:number;maximumDealAttempts:number;maximumUtilityCache:number;maximumPasses:number;deadline:number}
interface Node {state:State;actions:readonly string[];children:readonly number[];rowStart:number}
interface Row {player:number;own:readonly string[];history:readonly string[];actions:readonly string[];offset:number}
interface World {indices:number[];holes:string[][];mass:number}
const freezeDeep=<T>(v:T):T=>{if(v&&typeof v==='object'){Object.values(v).forEach(freezeDeep);Object.freeze(v);}return v;};

/** Exact declared river chance, fixed-policy simultaneous linear CFR.
 * No sampling RNG; one pass aggregates every compatible world before commit.
 * Dense traversal is a structural reference, not an N-player Nash theorem. */
export class DenseWorldCfrV3 {
 readonly fixture:Fixture;
 readonly limits:Readonly<DenseLimits>;
 readonly dimensions:Readonly<{players:number;nodes:number;worlds:number;rows:number;actionCells:number;worldNodePlayerCells:number}>;
 readonly setupStats:Readonly<{terminalWorlds:number;utilityComputations:number;utilityCacheHits:number;utilityCacheEntries:number}>;
 #nodes:Node[]=[];#rows:Row[]=[];#worlds:World[]=[];#rowKeys=new Map<string,number>();
 #regrets:Float64Array;#sums:Float64Array;#policy:Float64Array;#deltaRegrets:Float64Array;#deltaSums:Float64Array;#values:Float64Array;#reach:Float64Array;
 #passes=0;#fixtureHash:string;
 constructor(input:Fixture,limits:Partial<DenseLimits>={}) {
  this.limits=Object.freeze({maximumNodes:200000,maximumWorlds:4096,maximumCells:20000000,maximumRows:1000000,maximumActionCells:2000000,maximumDepth:256,maximumDealAttempts:1000000,maximumUtilityCache:20000,maximumPasses:1000000,deadline:Infinity,...limits});
  const l=this.limits;if(!Object.entries(l).every(([k,v])=>k==='deadline'?typeof v==='number'&&!Number.isNaN(v):Number.isSafeInteger(v)&&(k==='maximumUtilityCache'?v>=0:v>0)))throw Error('Invalid dense limits');
  const time=()=>{if(performance.now()>=l.deadline)throw new PopulationLimit('Dense construction deadline');};time();
  this.fixture=freezeDeep(structuredClone(input));const f=this.fixture,n=f.stacks.length;
  if(!Array.isArray(f.ranges)||f.ranges.length!==n||f.board.length!==5||!['chip-ev','icm'].includes(f.objective)||!Array.isArray(f.prefix)||f.prefix.length>l.maximumDepth)throw Error('Invalid dense finite fixture');
  // Cross-check standard root and public menu/rules through the qualified trace.
  finiteTrace(f);time();
  const card=/^[2-9TJQKA][cdhs]$/;
  for(const range of f.ranges){const seen=new Set<string>();if(!range.length)throw Error('Empty dense range');for(const h of range){const key=[...h.cards].sort().join(',');if(h.cards.length!==2||new Set(h.cards).size!==2||h.cards.some(c=>!card.test(c)||f.board.includes(c))||!Number.isFinite(h.weight)||h.weight<=0||seen.has(key))throw Error('Invalid/duplicate dense hand');seen.add(key);}}
  const logs:number[]=[];let attempts=0;
  const worlds=(indices:number[],holes:string[][],used:Set<string>,logMass:number)=>{
   time();const p=indices.length;if(p===n){if(this.#worlds.length>=l.maximumWorlds)throw new PopulationLimit('Dense world capacity exceeded');this.#worlds.push({indices,holes,mass:0});logs.push(logMass);return;}
   f.ranges[p].forEach((h,i)=>{if(++attempts>l.maximumDealAttempts)throw new PopulationLimit('Dense deal-attempt capacity exceeded');if(!h.cards.some(c=>used.has(c)))worlds([...indices,i],[...holes,[...h.cards]],new Set([...used,...h.cards]),logMass+Math.log(h.weight));});
  };worlds([],[],new Set(f.board),0);if(!logs.length)throw Error('No compatible dense worlds');
  const high=Math.max(...logs),scaled=logs.map(v=>Math.exp(v-high)),mass=scaled.reduce((s,v)=>s+v,0);if(!Number.isFinite(mass)||scaled.some(v=>v===0))throw new PopulationLimit('Dense chance numerical range');
  this.#worlds.forEach((w,i)=>{w.mass=scaled[i]/mass;if(w.mass===0)throw new PopulationLimit('Dense chance normalization underflow');});
  let actionCells=0;
  const build=(state:State,depth:number):number=>{
   time();if(depth>l.maximumDepth||this.#nodes.length>=l.maximumNodes)throw new PopulationLimit('Dense public tree capacity exceeded');
   const id=this.#nodes.length,actions=Object.freeze(legal(f,state)),rowStart=this.#rows.length,node:Node={state:freezeDeep(state),actions,children:[],rowStart};this.#nodes.push(node);
   if(state.actor>=0){
    for(const h of f.ranges[state.actor]){if(this.#rows.length>=l.maximumRows||actionCells+actions.length>l.maximumActionCells)throw new PopulationLimit('Dense information/action capacity exceeded');const row=freezeDeep({player:state.actor,own:[...h.cards],history:[...state.history],actions,offset:actionCells}),key=responseKey(state.history,h.cards);if(this.#rowKeys.has(key))throw Error('Dense information collision');this.#rowKeys.set(key,this.#rows.length);this.#rows.push(row);actionCells+=actions.length;}
    node.children=Object.freeze(actions.map(a=>build(child(f,state,a),depth+1)));
   }
   Object.freeze(node);return id;
  };build(root(f),0);
  const W=this.#worlds.length,cells=this.#nodes.length*W*n;if(!Number.isSafeInteger(cells)||cells>l.maximumCells)throw new PopulationLimit('Dense world/node/player capacity exceeded');
  this.dimensions=Object.freeze({players:n,nodes:this.#nodes.length,worlds:W,rows:this.#rows.length,actionCells,worldNodePlayerCells:cells});
  this.#regrets=new Float64Array(actionCells);this.#sums=new Float64Array(actionCells);this.#policy=new Float64Array(actionCells);this.#deltaRegrets=new Float64Array(actionCells);this.#deltaSums=new Float64Array(actionCells);this.#values=new Float64Array(cells);this.#reach=new Float64Array(cells);
  const base=f.objective==='icm'?subsetPrizeEquity(f.stacks,f.payouts,f.stacks):f.stacks.map(()=>0),cache=new Map<string,readonly number[]>();let terminalWorlds=0,utilityComputations=0,utilityCacheHits=0;
  this.#nodes.forEach((node,id)=>{if(node.state.actor>=0)return;this.#worlds.forEach((w,k)=>{
   time();terminalWorlds++;const final=settlement(f,node.state,w.holes),key=final.join(',');let utility=cache.get(key);
   if(utility)utilityCacheHits++;else{utilityComputations++;utility=Object.freeze(f.objective==='chip-ev'?final.map((v,p)=>v-f.stacks[p]):subsetPrizeEquity(final,f.payouts,f.stacks).map((v,p)=>v-base[p]));if(!utility.every(Number.isFinite))throw new PopulationLimit('Dense terminal utility overflow');if(cache.size<l.maximumUtilityCache)cache.set(key,utility);}
   this.#values.set(utility,(id*W+k)*n);
  });});
  this.setupStats=Object.freeze({terminalWorlds,utilityComputations,utilityCacheHits,utilityCacheEntries:cache.size});this.#fixtureHash=createHash('sha256').update(JSON.stringify(f)).digest('hex');time();Object.freeze(this);
 }
 get passes(){return this.#passes;}
 worldDescriptions(){return this.#worlds.map(w=>({indices:[...w.indices],holes:w.holes.map(h=>[...h]),mass:w.mass}));}
 numeric(){return {passes:this.#passes,regrets:[...this.#regrets],sums:[...this.#sums]};}
 rowDescriptions(){return this.#rows.map(r=>({...r,history:[...r.history],own:[...r.own],actions:[...r.actions]}));}
 fingerprint(){const h=createHash('sha256').update(JSON.stringify({schema:'dense-world-linear-cfr-v1',fixture:this.#fixtureHash,passes:this.#passes,dimensions:this.dimensions}));h.update(new Uint8Array(this.#regrets.buffer));h.update(new Uint8Array(this.#sums.buffer));return h.digest('hex');}
 iterate(deadline=Infinity) {
  if(typeof deadline!=='number'||Number.isNaN(deadline))throw Error('Invalid dense pass deadline');const stop=Math.min(deadline,this.limits.deadline),time=()=>{if(performance.now()>=stop)throw new PopulationLimit('Dense pass deadline');};time();
  if(this.#passes>=this.limits.maximumPasses)throw new PopulationLimit('Dense pass capacity exceeded');
  const n=this.dimensions.players,W=this.dimensions.worlds,weight=this.#passes+1;let work=0;const poll=()=>{if((work++&255)===0)time();};
  this.#deltaRegrets.fill(0);this.#deltaSums.fill(0);
  for(const row of this.#rows){poll();let sum=0;for(let a=0;a<row.actions.length;a++)sum+=Math.max(0,this.#regrets[row.offset+a]);if(!Number.isFinite(sum))throw new PopulationLimit('Dense policy normalization overflow');for(let a=0;a<row.actions.length;a++)this.#policy[row.offset+a]=sum?Math.max(0,this.#regrets[row.offset+a])/sum:1/row.actions.length;}
  this.#reach.fill(1,0,W*n);
  // Forward own reaches under one frozen policy, all compatible worlds.
  this.#nodes.forEach((node,id)=>{if(node.state.actor<0)return;const actor=node.state.actor;this.#worlds.forEach((w,k)=>{
   poll();const at=(id*W+k)*n,row=this.#rows[node.rowStart+w.indices[actor]];
   node.children.forEach((child,a)=>{if(this.#nodes[child].state.actor<0)return;const to=(child*W+k)*n;for(let p=0;p<n;p++)this.#reach[to+p]=this.#reach[at+p];const old=this.#reach[at+actor],prob=this.#policy[row.offset+a],next=old*prob;if(old>0&&prob>0&&next===0)throw new PopulationLimit('Dense own reach underflow');this.#reach[to+actor]=next;});
  });});
  // Backward all-player utilities. Terminal vectors are immutable precompute.
  for(let id=this.#nodes.length-1;id>=0;id--){const node=this.#nodes[id];if(node.state.actor<0)continue;const actor=node.state.actor;this.#worlds.forEach((w,k)=>{
   poll();const at=(id*W+k)*n,row=this.#rows[node.rowStart+w.indices[actor]];for(let p=0;p<n;p++){let value=0;node.children.forEach((child,a)=>{value+=this.#policy[row.offset+a]*this.#values[(child*W+k)*n+p];});if(!Number.isFinite(value))throw new PopulationLimit('Dense continuation value overflow');this.#values[at+p]=value;}
   let other=w.mass;for(let p=0;p<n;p++)if(p!==actor){const next=other*this.#reach[at+p];if(other>0&&this.#reach[at+p]>0&&next===0)throw new PopulationLimit('Dense counterfactual reach underflow');other=next;}
   const own=w.mass*this.#reach[at+actor];if(w.mass>0&&this.#reach[at+actor]>0&&own===0)throw new PopulationLimit('Dense averaging reach underflow');
   node.children.forEach((child,a)=>{this.#deltaRegrets[row.offset+a]+=other*(this.#values[(child*W+k)*n+actor]-this.#values[at+actor]);this.#deltaSums[row.offset+a]+=own*this.#policy[row.offset+a];});
  });}
  time();
  for(let a=0;a<this.#regrets.length;a++){poll();if(!Number.isFinite(this.#regrets[a]+weight*this.#deltaRegrets[a])||!Number.isFinite(this.#sums[a]+weight*this.#deltaSums[a]))throw new PopulationLimit('Dense weighted update overflow');}
  time(); // All numeric validation precedes the single synchronous commit.
  for(let a=0;a<this.#regrets.length;a++){this.#regrets[a]+=weight*this.#deltaRegrets[a];this.#sums[a]+=weight*this.#deltaSums[a];}
  this.#passes++;return {pass:this.#passes,worldTraversals:W,logicalPollWork:work};
 }
 exportRows(output:'average'|'current'='average'):ResponseRow[][] {
  if(output!=='average'&&output!=='current')throw Error('Invalid dense output');const result:ResponseRow[][]=this.fixture.stacks.map(()=>[]);
  for(const row of this.#rows){const values=row.actions.map((_,a)=>output==='average'?this.#sums[row.offset+a]:Math.max(0,this.#regrets[row.offset+a])),sum=values.reduce((s,v)=>s+v,0);if(!Number.isFinite(sum))throw new PopulationLimit('Dense export normalization overflow');result[row.player].push({history:[...row.history],own:[...row.own],actions:[...row.actions],frequencies:values.map(v=>sum?v/sum:1/values.length)});}
  return result;
 }
 /** Reuse compiled terminal utilities for complete original-menu responses.
  * The target's action is selected after summing hidden worlds per own hand.
  * Scratch-only evaluation; no training/average/iteration state is committed. */
 evaluate(output:'average'|'current'='average',deadline=Infinity,profile?:readonly(readonly ResponseRow[])[]) {
  if(!['average','current'].includes(output)||typeof deadline!=='number'||Number.isNaN(deadline))throw Error('Invalid dense evaluation request');
  const time=()=>{if(performance.now()>=deadline)throw new PopulationLimit('Dense evaluation deadline');};time();let work=0;const poll=()=>{if((work++&255)===0)time();};
  const n=this.dimensions.players,W=this.dimensions.worlds,N=this.#nodes.length;
  const supplied=new Map<string,{actions:readonly string[];frequencies:readonly number[]}>();
  if(profile){if(profile.length!==n)throw Error('Dense external profile player mismatch');profile.forEach((rs,p)=>rs.forEach(r=>{poll();const key=JSON.stringify([p,responseKey(r.history,r.own)]);if(supplied.has(key)||!r.actions.length||r.actions.length!==r.frequencies.length||r.frequencies.some(v=>!Number.isFinite(v)||v<0||v>1)||Math.abs(r.frequencies.reduce((s,v)=>s+v,0)-1)>1e-12)throw Error('Invalid/duplicate dense external profile row');supplied.set(key,{actions:[...r.actions],frequencies:[...r.frequencies]});}));if(supplied.size!==this.#rows.length)throw Error('Incomplete dense external profile');}
  for(const row of this.#rows){poll();const external=profile?supplied.get(JSON.stringify([row.player,responseKey(row.history,row.own)])):undefined;if(profile&&(!external||external.actions.length!==row.actions.length||external.actions.some((a,i)=>a!==row.actions[i])))throw Error('Dense external profile information/menu mismatch');let sum=0;for(let a=0;a<row.actions.length;a++)sum+=external?external.frequencies[a]:output==='average'?this.#sums[row.offset+a]:Math.max(0,this.#regrets[row.offset+a]);if(!Number.isFinite(sum))throw new PopulationLimit('Dense evaluation policy overflow');for(let a=0;a<row.actions.length;a++){const v=external?external.frequencies[a]:output==='average'?this.#sums[row.offset+a]:Math.max(0,this.#regrets[row.offset+a]);this.#policy[row.offset+a]=sum?v/sum:1/row.actions.length;}}
  for(let id=N-1;id>=0;id--){const node=this.#nodes[id];if(node.state.actor<0)continue;this.#worlds.forEach((w,k)=>{poll();const row=this.#rows[node.rowStart+w.indices[node.state.actor]],at=(id*W+k)*n;for(let p=0;p<n;p++){let value=0;node.children.forEach((child,a)=>{value+=this.#policy[row.offset+a]*this.#values[(child*W+k)*n+p];});if(!Number.isFinite(value))throw new PopulationLimit('Dense evaluation value overflow');this.#values[at+p]=value;}});}
  const values=Array.from({length:n},(_,p)=>this.#worlds.reduce((s,w,k)=>s+w.mass*this.#values[k*n+p],0)),cf=new Float64Array(N*W),br=new Float64Array(N*W),bestResponse:number[]=[];
  for(let target=0;target<n;target++){
   this.#worlds.forEach((w,k)=>{cf[k]=w.mass;});
   this.#nodes.forEach((node,id)=>{if(node.state.actor<0)return;const actor=node.state.actor;this.#worlds.forEach((w,k)=>{poll();const row=this.#rows[node.rowStart+w.indices[actor]],reach=cf[id*W+k];node.children.forEach((child,a)=>{const probability=actor===target?1:this.#policy[row.offset+a],next=reach*probability;if(reach>0&&probability>0&&next===0)throw new PopulationLimit('Dense evaluation counterfactual underflow');cf[child*W+k]=next;});});});
   for(let id=N-1;id>=0;id--){const node=this.#nodes[id],actor=node.state.actor;
    if(actor<0){for(let k=0;k<W;k++)br[id*W+k]=this.#values[(id*W+k)*n+target];continue;}
    if(actor===target){
     const A=node.actions.length,R=this.fixture.ranges[target].length,q=new Float64Array(R*A),chosen=new Int32Array(R);
     this.#worlds.forEach((w,k)=>{poll();const at=w.indices[target]*A;node.children.forEach((child,a)=>{q[at+a]+=cf[id*W+k]*br[child*W+k];});});
     for(let h=0;h<R;h++){let best=-Infinity;for(let a=0;a<A;a++){const v=q[h*A+a];if(!Number.isFinite(v))throw new PopulationLimit('Dense response action value overflow');if(v>best){best=v;chosen[h]=a;}}}
     this.#worlds.forEach((w,k)=>{br[id*W+k]=br[node.children[chosen[w.indices[target]]]*W+k];});
    }else this.#worlds.forEach((w,k)=>{poll();const row=this.#rows[node.rowStart+w.indices[actor]];let v=0;node.children.forEach((child,a)=>{v+=this.#policy[row.offset+a]*br[child*W+k];});if(!Number.isFinite(v))throw new PopulationLimit('Dense response continuation overflow');br[id*W+k]=v;});
   }
   bestResponse.push(this.#worlds.reduce((s,w,k)=>s+w.mass*br[k],0));
  }
  const gains=values.map((v,p)=>{const g=bestResponse[p]-v;if(!Number.isFinite(v)||!Number.isFinite(bestResponse[p])||!Number.isFinite(g)||g< -1e-9)throw new PopulationLimit('Dense response gain invalid/overflow');return Math.max(0,g);});time();
  return {values,bestResponse,gains,nodes:N,worlds:W,rootPot:this.#nodes[0].state.paid.reduce((s,v)=>s+v,0),scope:'complete-declared-finite-river-menu' as const,broadGrade:null,logicalPollWork:work};
 }
 reader(output:'average'|'current'='average') {
  const trace=finiteTrace(this.fixture),tables=this.exportRows(output),map=new Map(tables.flat().map(r=>[responseKey(r.history,r.own),r]));
  return {policyAt():never{throw Error('Dense lookup requires own/public observation');},policyAtPublic:(input:PublicObservation)=>{const o=trace.trace(input).current,row=map.get(responseKey(o.history,o.own.map(cardText)));if(!row||o.actions.length!==row.actions.length||row.actions.some((a,i)=>a!==o.actions[i]))throw Error('Dense lookup outside frozen information/menu');return {frequencies:[...row.frequencies],covered:false,abstractCovered:false,source:'frozen-dense-world-'+output};}};
 }
}
