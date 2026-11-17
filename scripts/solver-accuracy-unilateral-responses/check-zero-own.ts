import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import type {GameState} from '../../src/solver/game';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {responseIteration} from './operator';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
class Tree implements GameState{constructor(readonly world:number,readonly ownZero:boolean,readonly oppZero:boolean,readonly h:number[]=[]){}get player(){return this.h.length===3?-1:this.h.length===1?1:0;}actions(){return['0','1'];}informationKey(){assert.equal(this.player,0);return JSON.stringify(this.h);}child(a:string){return new Tree(this.world,this.ownZero,this.oppZero,[...this.h,Number(a)]);}returns(){const[a,b,c]=this.h,u=this.world+2*a-3*b+4*c*(b+1+this.world);return[u,-u];}}
const policy=(s:GameState)=>{const t=s as Tree;return t.h.length===0?(t.ownZero?[1,0]:[.4,.6]):t.h.length===1?(t.oppZero?[0,1]:[.7,.3]):[.25,.75];};
const value=(s:GameState):number=>s.player<0?s.returns()[0]:s.actions().reduce((v,a,i)=>v+policy(s)[i]*value(s.child(a)),0),controls=[];
for(const ownZero of [false,true])for(const oppZero of [false,true]){
 const expected=new Map<string,{r:number[];s:number[]}>(),actual=new Map<string,{r:number[];s:number[]}>();
 for(const world of [0,1]){const root=new Tree(world,ownZero,oppZero),p=[.4,.6][world],q=[.7,.3][world];
  const ref=(s:GameState,own:number,other:number)=>{if(s.player<0)return;const sigma=policy(s),v=value(s);if(s.player===0){const key=s.informationKey(),d=expected.get(key)??{r:[0,0],s:[0,0]};for(let a=0;a<2;a++){d.r[a]+=p*2*other*(value(s.child(String(a)))-v);d.s[a]+=p*2*own*sigma[a];}expected.set(key,d);}for(let a=0;a<2;a++)ref(s.child(String(a)),s.player===0?own*sigma[a]:own,s.player===0?other:other*sigma[a]);};ref(root,1,1);
  const walk=(s:GameState,choices:number[],mass:number)=>{if(s.player<0){const t=new OutcomeCfr(189301,100);t.policy=policy;let at=0;t.rng.choose=()=>choices[at++];responseIteration(t,root,0,policy,{importance:p/q,iterationWeight:2});assert.equal(at,choices.length);for(const[key,n]of t.nodes){const d=actual.get(key)??{r:[0,0],s:[0,0]};for(let a=0;a<2;a++){d.r[a]+=mass*n.regrets[a];d.s[a]+=mass*n.sums[a];}actual.set(key,d);}return;}const sigma=policy(s),e=s.player===0?.6:.1;for(let a=0;a<2;a++)walk(s.child(String(a)),[...choices,a],mass*((1-e)*sigma[a]+e/2));};walk(root,[],q);
 }
 for(const[key,d]of expected){const a=actual.get(key)!;for(let i=0;i<2;i++)for(const field of ['r','s']as const)assert.ok(Math.abs(a[field][i]-d[field][i])<1e-10);}
 if(ownZero){const d=actual.get('[1,1]')!;assert.ok(d.s.every(v=>Math.abs(v)<1e-12));assert.ok(d.r.some(v=>Math.abs(v)>1));}
 if(oppZero){const d=actual.get('[0,0]')!;assert.ok(d.r.every(v=>Math.abs(v)<1e-12));assert.ok(d.s.some(v=>v>0));}
 controls.push({ownZero,oppZero,status:'passed',expectedRegretsAndOwnReachAveragesMatch:true});
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',controls,boundary:'Additional finite zero-own-prefix and zero-opponent-prefix expectation controls. Added after the poker protocol freeze without changing any algorithm or target/seed selection; no poker-quality claim.'},null,2));console.log(JSON.stringify({status:'passed',controls:controls.length}));
