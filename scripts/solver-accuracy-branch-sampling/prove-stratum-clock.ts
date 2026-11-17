import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import type {GameState} from '../../src/solver/game';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {CURRENT_BETTING_RULES} from '../../src/solver/holdem';
import {TrainingProfile} from './profile';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const root='output/solver-accuracy-branch-sampling/matrix-v1',manifest=JSON.parse(readFileSync(root+'/manifest.json','utf8'));
for(const f of ['scripts/solver-accuracy-branch-sampling/profile.ts','scripts/solver-accuracy-branch-sampling/operator.ts','src/solver/general-solver.ts'])assert.equal(createHash('sha256').update(readFileSync(f)).digest('hex'),manifest.sourceHashes[f]);
class ClockGame implements GameState{
 constructor(readonly world:number,readonly h:string[]=[]){ }
 get player(){return this.h.length>=3?-1:this.h.length;}
 actions(){return this.player===1?['A','B']:['pass'];}
 informationKey(){return this.player===0?'root-own-'+this.world:this.player===1?'shared-other-player':JSON.stringify([2,this.h]);}
 child(a:string){assert.ok(this.actions().includes(a));return new ClockGame(this.world,[...this.h,a]);}
 returns(){const value=this.world===0?(this.h[1]==='A'?2:0):(this.h[1]==='A'?0:1);return[-value,value,0];}
}
const compiled=compileGeneralPosition({street:'river',stacks:[20,20,20],button:2,smallBlind:1,bigBlind:2,ante:0,board:['Ah','Kd','7c','5s','2h'],actions:[],ranges:['QcQd,JcJd','8c8d','3c3d'],objective:'chip-ev',payouts:[],bettingRules:CURRENT_BETTING_RULES});assert.equal(compiled.model.actor,0);
const scenarios=[];
for(const frozen of [true,false]){
 const p=new TrainingProfile(compiled,194001,performance.now()+120000,6,'exact','first'),targets:number[]=Reflect.get(p.base,'targets'),original=Reflect.get(p.base,'sample'),trace:any[]=[];assert.deepEqual(targets,[0,1,2]);assert.equal(p.base.priors[0].length,2);
 Reflect.set(p.base,'sample',function(this:unknown,index:number){const draw=original.call(this,index);assert.ok(draw);assert.equal(draw.importance,1);assert.deepEqual(draw.state.state.deal.holes[0],p.base.priors[0][index].cards);trace.push({index,target:targets[(p.attempts-1)%targets.length],weight:p.trainer.episodes+1});return{state:new ClockGame(index),importance:draw.importance};});
 if(frozen)p.trainer.policy=s=>s.player===1?[.5,.5]:[1];while(p.step()){}assert.equal(p.trainer.episodes,6);assert.deepEqual(trace.map(s=>s.index),[0,0,0,1,1,1]);assert.deepEqual(trace.filter(s=>s.target===1).map(s=>s.weight),[2,5]);
 const shared=p.trainer.nodes.get('shared-other-player')!;assert.ok(shared);const current=OutcomeCfr.prototype.policy.call(p.trainer,new ClockGame(0,['pass']),false),average=OutcomeCfr.prototype.policy.call(p.trainer,new ClockGame(0,['pass']),true);
 if(frozen)assert.deepEqual(shared.regrets,[-.5,.5]);else assert.deepEqual(shared.regrets,[2,3]);
 const dense=[0,0];for(const weight of [2,5]){const positive=dense.map(v=>Math.max(0,v)),sum=positive[0]+positive[1],sigma=frozen?[.5,.5]:sum?positive.map(v=>v/sum):[.5,.5],values=[1,.5],value=sigma[0]*values[0]+sigma[1]*values[1];for(let a=0;a<2;a++)dense[a]+=weight*(values[a]-value);}
 assert.deepEqual(dense,frozen?[1.75,-1.75]:[.5,-3]);const value=current[0]+.5*current[1],best=1,gain=best-value;assert.ok(gain>0);
 scenarios.push({frozenPolicy:frozen,trace,actualSharedRegrets:shared.regrets,denseFullChanceRegrets:dense,currentFromActualScores:current,averageFromActualSums:average,trueCurrentValue:value,trueBestResponseValue:best,trueCurrentGain:gain,boundary:frozen?'Scores after controlled frozen-policy updates; the frozen update policy itself stayed uniform.':'Actual regret-matched policy adapts between the deterministic weighted strata.'});
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',scenarios,worldUtilities:[[2,0],[0,1]],truePrior:[.5,.5],rootImportance:1,boundary:'Controlled three-player zero-sum toy payoffs replace poker transitions after the real sampler proposal. Exercises the actual research wrapper target/index/weight schedule, not a poker-quality result. Each root actor knows its own stratum; the other actor shares one infoset. Deterministic weighted-block discrepancy sharpens a documented limitation; no claim a random-index ablation repairs poker or yields generic multiplayer Nash convergence.'},null,2));console.log(JSON.stringify({status:'passed',actualFrozenRegrets:scenarios[0].actualSharedRegrets,fullChanceFrozenRegrets:scenarios[0].denseFullChanceRegrets,adaptiveCurrentGain:scenarios[1].trueCurrentGain}));
