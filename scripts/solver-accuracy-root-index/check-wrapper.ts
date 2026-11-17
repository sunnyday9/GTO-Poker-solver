import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import type {GameState} from '../../src/solver/game';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {CURRENT_BETTING_RULES} from '../../src/solver/holdem';
import {deferredCheckpoint} from '../solver-accuracy-deferred-allocation/operator';
import {TrainingProfile} from './profile';
class Toy implements GameState{
 constructor(readonly world:number,readonly h:string[]=[],readonly bad=false){ }
 get player(){return this.h.length>=3?-1:this.h.length;}
 actions(){return this.player===1?['A','B']:['pass'];}
 informationKey(){return this.player===0?'root-own-'+this.world:this.player===1?'shared-other-player':JSON.stringify([2,this.h]);}
 child(a:string){return new Toy(this.world,[...this.h,a],this.bad);}
 returns(){const v=this.bad?NaN:this.world===0?(this.h[1]==='A'?2:0):(this.h[1]==='A'?0:1);return[-v,v,0];}
}
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const checks:any[]=[];
function compiled(root='QcQd,JcJd',other='8c8d'){return compileGeneralPosition({street:'river',stacks:[20,20,20],button:2,smallBlind:1,bigBlind:2,ante:0,board:['Ah','Kd','7c','5s','2h'],actions:[],ranges:[root,other,'3c3d'],objective:'chip-ev',payouts:[],bettingRules:CURRENT_BETTING_RULES});}
function profile(root='QcQd,JcJd',other='8c8d'){return new TrainingProfile(compiled(root,other),194301,performance.now()+120000,6,'exact','first','uniform');}
function script(p:TrainingProfile,indices:number[]){let at=0;p.rootIndex.rng.next=()=>{assert.ok(at<indices.length);return indices[at++]/2**32;};return()=>at;}
function toySampler(p:TrainingProfile,bad=false){const original=Reflect.get(p.base,'sample');Reflect.set(p.base,'sample',function(this:unknown,index:number){const s=original.call(this,index);return s?{state:new Toy(index,[],bad),importance:s.importance}:null;});}
// Conditional second-update expectation given each possible adaptive first update.
for(const first of [0,1]){
 let expected:number[]|undefined;const mean=[0,0];
 for(const second of [0,1]){const p=profile();script(p,[0,first,0,0,second,0]);toySampler(p);for(let k=0;k<4;k++)assert.equal(p.step(),true);const before=[...p.trainer.nodes.get('shared-other-player')!.regrets],positive=before.map(v=>Math.max(0,v)),sum=positive[0]+positive[1],sigma=sum?positive.map(v=>v/sum):[.5,.5],value=sigma[0]+.5*sigma[1];expected=[5*(1-value),5*(.5-value)];while(p.step()){}const after=p.trainer.nodes.get('shared-other-player')!.regrets;for(let a=0;a<2;a++)mean[a]+=(after[a]-before[a])/2;}
 assert.deepEqual(mean,expected);checks.push({kind:'adaptiveConditional',first,mean,expected});
}
// Nonuniform actual sampler importance under uniform root-index proposal.
const weighted=[0,0];for(const world of [0,1]){const p=profile('QcQd:0.25,JcJd:0.75');script(p,[0,world,0,0,world,0]);toySampler(p);p.trainer.policy=s=>s.player===1?[.5,.5]:[1];while(p.step()){}const r=p.trainer.nodes.get('shared-other-player')!.regrets;for(let a=0;a<2;a++)weighted[a]+=r[a]/2;}assert.deepEqual(weighted,[-.875,.875]);checks.push({kind:'nonuniformPrior',regrets:weighted});
// A real incompatible proposal is retained; target follows attempts, clock follows completed episodes.
const nulls=profile('QcQd,JcJd','Qc8d'),nullTrace:any[]=[],nullOriginal=Reflect.get(nulls.base,'sample');script(nulls,[0,1,1,1,1,1,1]);Reflect.set(nulls.base,'sample',function(this:unknown,index:number){const s=nullOriginal.call(this,index);nullTrace.push({index,attempt:nulls.attempts,target:Reflect.get(nulls.base,'targets')[(nulls.attempts-1)%3],weight:nulls.trainer.episodes+1,accepted:!!s});return s?{state:new Toy(index),importance:s.importance}:null;});assert.equal(nulls.step(),true);assert.equal(nulls.trainer.episodes,0);assert.equal(nulls.rejectedWorlds,1);assert.equal(nulls.attempts,1);assert.equal(nulls.step(),true);assert.equal(nulls.trainer.episodes,1);assert.equal(nulls.attempts,2);assert.deepEqual(nullTrace.map(t=>[t.target,t.weight,t.accepted]),[[0,1,false],[1,1,true]]);checks.push({kind:'realNullProposal',trace:nullTrace});
// Abort after real world generation: numeric/menu/action and world/root streams all roll back; diagnostic attempts remain.
const fail=profile(),before=deferredCheckpoint(fail.trainer,fail.menus),rootBefore=fail.rootIndex.snapshot(),worldBefore=Reflect.get(fail.base,'rng').state;toySampler(fail,true);assert.equal(fail.step(),false);assert.equal(fail.phase,'resource-limit');assert.equal(fail.attempts,1);assert.equal(fail.abortedWorlds,1);assert.deepEqual(deferredCheckpoint(fail.trainer,fail.menus),before);assert.deepEqual(fail.rootIndex.snapshot(),rootBefore);assert.equal(Reflect.get(fail.base,'rng').state,worldBefore);assert.equal(fail.step(),false);checks.push({kind:'proposalAndEpisodeRollback',attempts:fail.attempts,aborted:fail.abortedWorlds});
// Root stream is separate: consuming it alone cannot advance world/action randomness.
const isolated=profile(),world=Reflect.get(isolated.base,'rng').state,action=isolated.trainer.rng.state;for(let i=0;i<100;i++)isolated.rootIndex.next(0,2);assert.equal(Reflect.get(isolated.base,'rng').state,world);assert.equal(isolated.trainer.rng.state,action);checks.push({kind:'streamIsolation',draws:100});
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,boundary:'Actual private-proposal and wrapper schedule controls with explicitly substituted toy transitions. Null-world law and fatal rollback are mechanical, not poker strategy evidence. Attempt counters retain rejected/aborted proposals; completed weight does not advance on a null or failed episode. Frozen snapshots never resume training.'},null,2));console.log(JSON.stringify({status:'passed',checks:checks.length}));
