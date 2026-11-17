import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {Deal,HoldemState} from '../../src/solver/holdem';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {chanceCfrIteration} from '../../src/solver/chance-cfr';
import {generalInformationKey} from '../../src/solver/general-solver';
import {card} from '../../src/solver/cards';
import type {GameState} from '../../src/solver/game';
import {SuitGroup} from './suit-group';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite quotient operator check');mkdirSync(out,{recursive:true});const results=[];
for(const objective of ['chip-ev','icm'] as const){
 const c=compileGeneralPosition({street:'river',board:['2c','3c','4c','5c','7c'],stacks:[4,4,4],button:2,smallBlind:1,bigBlind:2,ante:0,actions:[],ranges:['AA','KK','QQ'],objective,payouts:[100,60,0]}),g=new SuitGroup(c.priors,c.model.board.map(card));assert.equal(g.maps.length,6);
 const key=(s:HoldemState,quotient:boolean)=>quotient?g.key(s.player,s.deal.holes[s.player],s.deal.visibleBoard(s.data.street),s.data.history):generalInformationKey(s.player,s.deal.holes[s.player],s.deal.visibleBoard(s.data.street),s.data.history);
 // Independent closed-form orbit label for this club-board fixture: ranks
 // belong to fixed seats; free d/h/s permutations distinguish only a club.
 const label=(s:HoldemState)=>JSON.stringify([s.player,s.deal.holes[s.player].some(v=>v%4===0)?'club':'no-club',s.data.history]);
 const policy=(s:HoldemState)=>{const actions=s.actions(),tag=s.data.history.length+s.player+Number(s.deal.holes[s.player].some(v=>v%4===0));const w=actions.map((_,i)=>((i+tag)%4));if(!w.some(Boolean))w[0]=1;return w.map(v=>v/w.reduce((a,b)=>a+b,0));};
 class Adapter implements GameState{
  readonly player:number;constructor(readonly state:HoldemState,readonly quotient:boolean){this.player=state.player;}actions(){return this.state.actions();}child(a:string){return new Adapter(this.state.child(a),this.quotient);}informationKey(){return key(this.state,this.quotient);}returns(){return c.valuation?c.valuation.returns(this.state):this.state.returns();}
 }
 const aggregate=new Map<string,{regrets:number[];sums:number[]}>(),actual=new Map<string,{regrets:number[];sums:number[]}>(),physical=new Map<string,{orbit:string;regrets:number[];sums:number[]}>();let worlds=0,visits=0;
 for(const a of c.priors[0])for(const b of c.priors[1])for(const d of c.priors[2]){
  const state=new HoldemState(c.model.config,new Deal([a.cards,b.cards,d.cards],c.model.board.map(card),false),c.model.data);worlds++;
  for(const quotient of [false,true]){const trainer=new OutcomeCfr(719,10000),meta=new Map<string,{label:string;initial:number[];canonical:string}>();
   const preload=(s:HoldemState)=>{if(s.player<0)return;visits++;const k=key(s,quotient),actions=[...s.actions()],initial=policy(s),canonical=g.key(s.player,s.deal.holes[s.player],s.deal.visibleBoard(s.data.street),s.data.history);trainer.nodes.set(k,{actions,regrets:initial,sums:actions.map(()=>0),visits:0});meta.set(k,{label:label(s),initial,canonical});for(const action of actions)preload(s.child(action));};preload(state);
   chanceCfrIteration(trainer,new Adapter(state,quotient),3,1/216,2000);
   for(const[k,n]of trainer.nodes){const m=meta.get(k)!,dest=quotient?actual:aggregate,entry=dest.get(m.label)??{regrets:n.actions.map(()=>0),sums:n.actions.map(()=>0)};for(let i=0;i<n.actions.length;i++){entry.regrets[i]+=n.regrets[i]-m.initial[i];entry.sums[i]+=n.sums[i];}dest.set(m.label,entry);
    if(!quotient){const own=physical.get(k)??{orbit:m.label,regrets:n.actions.map(()=>0),sums:n.actions.map(()=>0)};for(let i=0;i<n.actions.length;i++){own.regrets[i]+=n.regrets[i]-m.initial[i];own.sums[i]+=n.sums[i];}physical.set(k,own);}
   }
  }
 }
 assert.equal(worlds,216);assert.equal(actual.size,aggregate.size);let maxError=0,orbitScaleError=0;
 for(const[k,a]of aggregate){const b=actual.get(k)!;for(const field of ['regrets','sums'] as const)for(let i=0;i<a[field].length;i++)maxError=Math.max(maxError,Math.abs(a[field][i]-b[field][i]));}
 for(const row of physical.values()){const sum=actual.get(row.orbit)!;for(const field of ['regrets','sums'] as const)for(let i=0;i<row[field].length;i++)orbitScaleError=Math.max(orbitScaleError,Math.abs(3*row[field][i]-sum[field][i]));}
 assert.ok(maxError<1e-12);assert.ok(orbitScaleError<1e-12);assert.equal(physical.size,3*actual.size);results.push({objective,status:'passed',worlds,decisionVisits:visits,physicalRows:physical.size,quotientRows:actual.size,maxError,orbitScaleError});
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,boundary:'Actual production full-action CFR under frozen nonuniform/zero-action symmetric policies, complete216physical river worlds, original-row sum equals quotient-row update and each orbit has factor3. Built-in chip/ICM, no convergence or broad strategy claim.'},null,2));
