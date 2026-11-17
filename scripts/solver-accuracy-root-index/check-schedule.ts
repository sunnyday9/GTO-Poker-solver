import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import type {GameState} from '../../src/solver/game';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {CURRENT_BETTING_RULES} from '../../src/solver/holdem';
import {TrainingProfile} from './profile';
class Toy implements GameState{
 constructor(readonly world:number,readonly h:string[]=[]){ }
 get player(){return this.h.length>=3?-1:this.h.length;}
 actions(){return this.player===1?['A','B']:['pass'];}
 informationKey(){return this.player===0?'root-own-'+this.world:this.player===1?'shared-other-player':JSON.stringify([2,this.h]);}
 child(a:string){assert.ok(this.actions().includes(a));return new Toy(this.world,[...this.h,a]);}
 returns(){const v=this.world===0?(this.h[1]==='A'?2:0):(this.h[1]==='A'?0:1);return[-v,v,0];}
}
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const compiled=compileGeneralPosition({street:'river',stacks:[20,20,20],button:2,smallBlind:1,bigBlind:2,ante:0,board:['Ah','Kd','7c','5s','2h'],actions:[],ranges:['QcQd,JcJd','8c8d','3c3d'],objective:'chip-ev',payouts:[],bettingRules:CURRENT_BETTING_RULES}),cases:any[]=[];
for(const rootMode of ['cycle','uniform']as const){const mean=[0,0];for(const a of [0,1])for(const b of [0,1]){
 const p=new TrainingProfile(compiled,194101,performance.now()+120000,6,'exact','first',rootMode),script=[0,a,0,0,b,0];let draw=0;p.rootIndex.rng.next=()=>{assert.ok(draw<script.length);return script[draw++]/2**32;};const original=Reflect.get(p.base,'sample'),trace:number[]=[];
 Reflect.set(p.base,'sample',function(this:unknown,index:number){const sample=original.call(this,index);assert.ok(sample);assert.equal(sample.importance,1);trace.push(index);return{state:new Toy(index),importance:sample.importance};});p.trainer.policy=s=>s.player===1?[.5,.5]:[1];while(p.step()){}assert.equal(p.trainer.episodes,6);
 const regrets=p.trainer.nodes.get('shared-other-player')!.regrets;for(let i=0;i<2;i++)mean[i]+=regrets[i]/4;cases.push({rootMode,a,b,draws:draw,indices:trace,regrets});
 }cases.push({rootMode,mean,fullChance:[1.75,-1.75]});}
const cycle=cases.find(c=>c.rootMode==='cycle'&&c.mean),uniform=cases.find(c=>c.rootMode==='uniform'&&c.mean),passed=uniform.mean.every((v:number,i:number)=>v===[1.75,-1.75][i]);
writeFileSync(join(out,'report.json'),JSON.stringify({status:passed?'passed':'failed',cases,boundary:'Exhaustive idealized selector words at the actual wrapper seam; real private proposals precede controlled toy transitions. Frozen policy throughout both target updates. No poker quality result or fixed-seed randomness theorem.'},null,2));
assert.deepEqual(cycle.mean,[-.5,.5]);assert.deepEqual(uniform.mean,[1.75,-1.75]);console.log(JSON.stringify({status:'passed',cycle:cycle.mean,uniform:uniform.mean}));
