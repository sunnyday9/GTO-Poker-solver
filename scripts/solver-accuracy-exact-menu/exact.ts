import {HoldemState} from '../../src/solver/holdem';
import {Random} from '../../src/solver/game';
import {ResourceLimitError} from '../../src/solver/cfr';
import {compileFixture,enumerateWorlds} from '../solver-accuracy-continuations/finite-training';
import type {Fixture} from '../solver-accuracy-rules-replay/reference';
import {PolicyContinuation,ContinuationDeadline} from '../solver-accuracy-policy-continuations/continuation';
import {observe,checked,type PolicyFamily} from '../solver-accuracy-policy-continuations/policies';

export interface ExactLimits {maxWorldProduct:number;maxPublicNodes:number;maxCells:number;maxRows:number;deadline:number}
const defaults:ExactLimits={maxWorldProduct:4096,maxPublicNodes:20000,maxCells:16000000,maxRows:250000,deadline:Infinity};
export interface ExactRow {
 key:string;actions:readonly string[];regrets:Float64Array;sums:Float64Array;
 current:Float64Array;dr:Float64Array;ds:Float64Array;visits:number;
}
interface PublicNode {
 state:HoldemState;depth:number;parent:number;incoming:number;cut:number;end:number;children:number[];
 options:Float64Array[];logs:Float64Array[];behavior:Float64Array[];
 work:Float64Array;utility:Float64Array[];rows:Map<number,ExactRow[]>;
}
const handKey=(h:readonly number[])=>[...h].sort((a,b)=>a-b).join(',');

/** Experimental exact chance/full-action LCFR for a bounded river menu game.
 * Opponent commitments are integrated through their realization-equivalent
 * behavioral policies. No Cartesian product of private menu selections.
 * Production dispatch and strategy coverage are deliberately unaffected. */
export class ExactMenu {
 readonly started=performance.now();readonly limits:ExactLimits;readonly compiled;
 readonly worlds;readonly context:PolicyContinuation;readonly nodes:PublicNode[]=[];
 readonly rows=new Map<string,ExactRow>();readonly hands:number[][][]=[];
 readonly handIndex:number[][]=[];readonly marginal:number[][]=[];
 cells=0;iterations=0;optionPasses=0;
 constructor(readonly fixture:Fixture,readonly family:PolicyFamily,readonly cutoff:0|1=1,limits:Partial<ExactLimits>={}) {
  this.limits={...defaults,...limits};
  for(const k of ['maxWorldProduct','maxPublicNodes','maxCells','maxRows'] as const)
   if(!Number.isSafeInteger(this.limits[k])||this.limits[k]<1)throw Error('Invalid exact resource limit.');
  if(Number.isNaN(this.limits.deadline)||![0,1].includes(cutoff)||fixture.board.length!==5)throw Error('Exact menu requires river cutoff zero or one.');
  this.checkTime();
  // Bound the raw support BEFORE calling the historical world enumerator.
  let product=1;for(const range of fixture.ranges){product*=range.length;if(product>this.limits.maxWorldProduct)throw new ResourceLimitError('Exact private support product limit.');}
  this.compiled=compileFixture(fixture);this.worlds=enumerateWorlds(fixture).filter(w=>w.probability>0);
  this.context=new PolicyContinuation(this.compiled,family,cutoff,'exact',new Random(1));
  for(let p=0;p<fixture.stacks.length;p++){
   const lookup=new Map<string,number>();this.hands[p]=[];this.handIndex[p]=[];this.marginal[p]=[];
   for(const [w,world]of this.worlds.entries()){
    const own=world.deal.holes[p],key=handKey(own);let h=lookup.get(key);
    if(h===undefined){h=this.hands[p].length;lookup.set(key,h);this.hands[p].push([...own]);this.marginal[p].push(0);}
    this.handIndex[p][w]=h;this.marginal[p][h]+=world.probability;
   }
  }
  const root=new HoldemState(this.compiled.model.config,this.worlds[0].deal,this.compiled.model.data);
  const build=(state:HoldemState,depth:number,parent:number,incoming:number,cut:number):number=>{
   this.checkTime();if(depth>256||this.nodes.length>=this.limits.maxPublicNodes)throw new ResourceLimitError('Exact public tree limit.');
   const index=this.nodes.length;if(depth===cutoff)cut=index;
   const node:PublicNode={state,depth,parent,incoming,cut,end:0,children:[],options:[],logs:[],behavior:[],work:this.alloc(this.worlds.length),utility:[],rows:new Map()};this.nodes.push(node);
   if(state.player<0){
    node.utility=fixture.stacks.map(()=>this.alloc(this.worlds.length));
    for(const [w,world]of this.worlds.entries()){
     this.checkTime();const terminal=new HoldemState(this.compiled.model.config,world.deal,state.data);
     const values=this.compiled.valuation?this.compiled.valuation.returns(terminal):terminal.returns();
     if(values.length!==fixture.stacks.length||values.some(v=>!Number.isFinite(v)))throw Error('Invalid exact terminal utility.');
     values.forEach((v,p)=>node.utility[p][w]=v);
    }
   }else{
    if(depth<cutoff)this.addRows(node,state.player,state.actions(),false);
    if(depth===cutoff)for(const p of this.active(node))this.addRows(node,p,family.options,true);
    if(depth>=cutoff){
     const p=state.player,K=family.options.length,A=state.actions().length;
     for(const [h,own]of this.hands[p].entries()){
      const o=Object.freeze({...observe(state),own:Object.freeze([...own])});
      const pi=this.alloc(K*A),logs=this.alloc(K);node.options[h]=pi;node.logs[h]=logs;node.behavior[h]=this.alloc(A);
      for(let k=0;k<K;k++){
       const prob=checked(family.probabilities(family.options[k],o),o.actions);pi.set(prob,k*A);
       let prev=index,log=0;
       while(prev!==cut){const child=this.nodes[prev],ancestor=this.nodes[child.parent];if(ancestor.state.player===p){const q=ancestor.options[h][k*ancestor.children.length+child.incoming];log+=q>0?Math.log(q):-Infinity;}prev=child.parent;}
       logs[k]=log;
      }
     }
    }
    // Reserve child slots first: option indexing on an ancestor uses its full
    // action count even while this DFS is constructing the first branch.
    const actions=state.actions();node.children=Array(actions.length).fill(-1);
    actions.forEach((a,i)=>node.children[i]=build(state.child(a),depth+1,index,i,cut));
   }
   node.end=this.nodes.length;return index;
  };
  build(root,0,-1,-1,-1);this.checkTime();
 }
 private alloc(n:number){if(this.cells+n>this.limits.maxCells)throw new ResourceLimitError('Exact numeric cell limit.');this.cells+=n;return new Float64Array(n);}
 private checkTime(){if(performance.now()>=this.limits.deadline)throw new ContinuationDeadline('Exact menu deadline.');}
 private active(n:PublicNode){return n.state.data.remaining.flatMap((v,p)=>v>0&&!n.state.data.folded[p]?[p]:[]);}
 private addRows(n:PublicNode,p:number,actions:readonly string[],menu:boolean){
  const rows=this.hands[p].map(own=>{
   if(this.rows.size>=this.limits.maxRows)throw new ResourceLimitError('Exact information-set limit.');
   const board=n.state.deal.visibleBoard(n.state.data.street),key=menu?this.context.menuKey(p,own,board,n.state.data.history):this.context.key(p,own,board,n.state.data.history);
   if(this.rows.has(key))throw Error('Duplicate exact information set.');
   const row:ExactRow={key,actions:[...actions],regrets:this.alloc(actions.length),sums:this.alloc(actions.length),current:this.alloc(actions.length),dr:this.alloc(actions.length),ds:this.alloc(actions.length),visits:0};this.rows.set(key,row);return row;
  });n.rows.set(p,rows);
 }
 read=(key:string,actions:readonly string[],average=true):number[]=>{
  const row=this.rows.get(key);if(!row||row.actions.join('|')!==actions.join('|'))throw Error('Unknown exact row/action query.');
  const values=average?row.sums:row.regrets,total=values.reduce((s,v)=>s+Math.max(0,v),0);
  return Array.from(values,v=>total>0?Math.max(0,v)/total:1/actions.length);
 };
 private freeze(){
  for(const row of this.rows.values()){row.current.set(this.read(row.key,row.actions,false));row.dr.fill(0);row.ds.fill(0);}
  for(const n of this.nodes)if(n.state.player>=0&&n.depth>=this.cutoff){
   this.checkTime();const p=n.state.player,K=this.family.options.length,A=n.children.length,menu=this.nodes[n.cut].rows.get(p)!;
   for(let h=0;h<this.hands[p].length;h++){
    const logs=n.logs[h],sigma=menu[h].current,pi=n.options[h],out=n.behavior[h];out.fill(0);
    let max=-Infinity;for(let k=0;k<K;k++)if(sigma[k]>0)max=Math.max(max,Math.log(sigma[k])+logs[k]);
    if(max===-Infinity){out.fill(1/A);continue;}
    let total=0;for(let k=0;k<K;k++)if(sigma[k]>0){const mass=Math.exp(Math.log(sigma[k])+logs[k]-max);total+=mass;for(let a=0;a<A;a++)out[a]+=mass*pi[k*A+a];}
    for(let a=0;a<A;a++)out[a]/=total;
   }
  }
 }
 /** Overwrites subtree work buffers, returning one value per physical world. */
 private values(cut:number,target:number,option:number):Float64Array{
  this.optionPasses++;
  for(let j=this.nodes[cut].end-1;j>=cut;j--){
   if((j&31)===0)this.checkTime();const n=this.nodes[j];if(n.state.player<0)continue;
   const actor=n.state.player,A=n.children.length;
   for(let w=0;w<this.worlds.length;w++){
    const h=this.handIndex[actor][w],pi=actor===target?n.options[h]:n.behavior[h],offset=actor===target?option*A:0;let value=0;
    for(let a=0;a<A;a++){const child=this.nodes[n.children[a]],u=child.state.player<0?child.utility[target][w]:child.work[w];value+=pi[offset+a]*u;}n.work[w]=value;
   }
  }
  return this.nodes[cut].work;
 }
 /** All rows use the same frozen profile; aborts leave numeric strategy state
  * and iteration count intact. Derived buffers/counters are diagnostic only. */
 step(deadline=this.limits.deadline):void{
  const oldDeadline=this.limits.deadline;this.limits.deadline=Math.min(oldDeadline,deadline);
  try{
   this.checkTime();this.freeze();const root=this.nodes[0],r=root.state.player,K=this.family.options.length;
   const rootRows=this.cutoff===1&&r>=0?root.rows.get(r)!:[];
   if(r>=0)for(const [ci,C]of this.nodes.entries())if(C.depth===this.cutoff&&C.state.player>=0){
    const active=this.active(C);
    for(const p of active){
     const rows=C.rows.get(p)!;
     for(let k=0;k<K;k++){
      const values=this.values(ci,p,k);
      for(let w=0;w<this.worlds.length;w++){
       const h=this.handIndex[p][w],rootH=this.handIndex[r][w];
       const prefix=this.cutoff===1&&p!==r?root.rows.get(r)![rootH].current[C.incoming]:1;
       rows[h].dr[k]+=this.worlds[w].probability*prefix*values[w];
       if(this.cutoff===1&&p===r)rootRows[h].dr[C.incoming]+=this.worlds[w].probability*rows[h].current[k]*values[w];
      }
     }
     const multiplicity=K**active.indexOf(p);
     for(const [h,row]of rows.entries()){
      const value=row.dr.reduce((s,v,k)=>s+row.current[k]*v,0),ownPrefix=this.cutoff===1&&p===r?root.rows.get(r)![h].current[C.incoming]:1;
      for(let k=0;k<K;k++){row.dr[k]-=value;row.ds[k]=this.marginal[p][h]*ownPrefix*multiplicity*row.current[k];}
     }
    }
    if(this.cutoff===1&&!active.includes(r)){
     const values=this.values(ci,r,0);for(let w=0;w<this.worlds.length;w++)rootRows[this.handIndex[r][w]].dr[C.incoming]+=this.worlds[w].probability*values[w];
    }
   }
   if(this.cutoff===1&&r>=0){
    for(const [a,childIndex]of root.children.entries()){
     const C=this.nodes[childIndex];if(C.state.player<0)for(let w=0;w<this.worlds.length;w++)rootRows[this.handIndex[r][w]].dr[a]+=this.worlds[w].probability*C.utility[r][w];
    }
    for(const [h,row]of root.rows.get(r)!.entries()){
     const value=row.dr.reduce((s,v,a)=>s+row.current[a]*v,0);for(let a=0;a<row.actions.length;a++){row.dr[a]-=value;row.ds[a]=this.marginal[r][h]*row.current[a];}
    }
   }
   this.checkTime();const weight=this.iterations+1;
   for(const row of this.rows.values())for(let a=0;a<row.actions.length;a++)if(!Number.isFinite(row.regrets[a]+weight*row.dr[a])||!Number.isFinite(row.sums[a]+weight*row.ds[a]))throw new ResourceLimitError('Exact weighted update numeric limit.');
   // No deadline throws during this final bounded commit.
   for(const row of this.rows.values()){for(let a=0;a<row.actions.length;a++){row.regrets[a]+=weight*row.dr[a];row.sums[a]+=weight*row.ds[a];}row.visits++;}this.iterations++;
  }finally{this.limits.deadline=oldDeadline;}
 }
 policy(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[],average=true){return this.context.lift(player,own,board,history,actions,(key,a)=>this.read(key,a,average));}
 checkpoint(){return{iterations:this.iterations,rows:[...this.rows].map(([key,r])=>({key,actions:r.actions,regrets:[...r.regrets],sums:[...r.sums],visits:r.visits}))};}
 diagnostics(){return{engine:'isolated-exact-river-menu-lcfr-v1',iterations:this.iterations,worlds:this.worlds.length,publicNodes:this.nodes.length,informationSets:this.rows.size,numericCells:this.cells,numericBytes:this.cells*8,optionPasses:this.optionPasses,elapsedMs:performance.now()-this.started};}
}
