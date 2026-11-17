import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {Random,type GameState} from '../../src/solver/game';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {Baselines} from './baselines';
import {varianceIteration} from './operator';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
class T implements GameState{
 constructor(readonly world:number,readonly h:number[]=[]){ }get player(){return this.h.length===3||this.h[0]===0?-1:this.h.length===1?1:0;}actions(){return this.h.length===0?['0','1','2']:['0','1'];}child(a:string){return new T(this.world,[...this.h,Number(a)]);}informationKey(){return JSON.stringify([this.player,this.player===1?this.world:'private-world-hidden',this.h]);}returns(){const [a=0,b=0,c=0]=this.h,u=a===0?1-this.world:4*a-5*b+3*c+this.world*(b+1);return[u,-u];}
}
const policy=(s:T)=>s.h.length===0?[.2,.5,.3]:s.player===1?(s.world===0?[.7,.3]:[.2,.8]):[.4,.6];
const value=(s:T):number=>s.player<0?s.returns()[0]:policy(s).reduce((v,p,a)=>v+p*value(s.child(String(a))),0);
const makeTrainer=(seed:number)=>{const t=new OutcomeCfr(seed,1000);t.policy=s=>policy(s as T);return t;};
const qWorld=[.8,.2],pWorld=[.3,.7],bank=new Baselines(.1,20,1000),training=makeTrainer(173009),rng=new Random(173003);
for(let i=0;i<1024;i++){const world=rng.choose(qWorld);varianceIteration(training,bank,new T(world),0,{importance:pWorld[world]/qWorld[world],iterationWeight:i+1});}
const learned=bank.checkpoint(),summaries=[];
const roots=[new T(0),new T(1)],paths=(s:T):number[][]=>s.player<0?[s.h]:s.actions().flatMap(a=>paths(s.child(a))),q=(s:T)=>{const e=s.player===0?.6:.1;return policy(s).map(p=>(1-e)*p+e/policy(s).length);};
for(const mode of ['zero','learned']as const){let mass=0,mean=0,second=0;const regrets=[0,0,0],sums=[0,0,0];let trajectories=0;
 for(let w=0;w<2;w++)for(const path of paths(roots[w])){let state=roots[w],probability=qWorld[w];for(const a of path){probability*=q(state)[a];state=state.child(String(a));}const t=makeTrainer(173011),b=new Baselines(.1,20,1000);if(mode==='learned')b.restore(learned);let at=0;t.rng.choose=()=>path[at++];const estimate=varianceIteration(t,b,roots[w],0,{importance:pWorld[w]/qWorld[w],iterationWeight:3}),weighted=estimate*pWorld[w]/qWorld[w],node=t.nodes.get(roots[w].informationKey())!;for(let a=0;a<3;a++){regrets[a]+=probability*node.regrets[a];sums[a]+=probability*node.sums[a];}mass+=probability;mean+=probability*weighted;second+=probability*weighted*weighted;trajectories++;}
 const actionValues=roots[0].actions().map(a=>roots.reduce((v,r,w)=>v+pWorld[w]*value(r.child(a)),0)),expected=actionValues.reduce((s,v,a)=>s+policy(roots[0])[a]*v,0);assert.ok(Math.abs(mass-1)<1e-12);assert.ok(Math.abs(mean-expected)<1e-10);for(let a=0;a<3;a++){assert.ok(Math.abs(regrets[a]-3*(actionValues[a]-expected))<1e-10);assert.ok(Math.abs(sums[a]-3*policy(roots[0])[a])<1e-10);}summaries.push({mode,trajectories,expectedValue:expected,estimatedMean:mean,variance:second-mean*mean,expectedRegretsAndAveragesMatch:true});
}
const t=makeTrainer(173017),before=t.checkpoint(),beforeBank=bank.checkpoint(),prepare=bank.prepare.bind(bank);let checked=false;bank.prepare=observations=>{const now=t.checkpoint();assert.deepEqual(now.nodes,before.nodes);assert.equal(now.episodes,before.episodes);assert.deepEqual(bank.checkpoint(),beforeBank);checked=true;return prepare(observations);};varianceIteration(t,bank,new T(1),0);assert.ok(checked);
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',baselineLearningEpisodes:1024,freshEnumerationConditionalOnLearnedPast:summaries,learnedVarianceRatio:summaries[1].variance/summaries[0].variance,baselineAndTrainerCommitAfterValidation:true,boundary:'Fixed-strategy finite hidden-world conditional expectation/variance control. This measured learned baseline need not reduce variance in poker or establish strategy quality.'},null,2));console.log(JSON.stringify({status:'passed',varianceRatio:summaries[1].variance/summaries[0].variance,controls:summaries}));
