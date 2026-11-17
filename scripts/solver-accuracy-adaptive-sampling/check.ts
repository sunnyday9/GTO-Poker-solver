import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import type {GameState} from '../../src/solver/game';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {externalCfrIteration} from '../../src/solver/external-cfr';
import {supportedOutcomeIteration} from '../../src/solver/supported-outcome-cfr';
import {chanceCfrIteration} from '../../src/solver/chance-cfr';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {compileFixture} from '../solver-accuracy-continuations/finite-training';
import {forecastExternalWork} from './forecast';
import {AdaptiveSolver} from './adaptive';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite adaptive checks');mkdirSync(out,{recursive:true});
class Tree implements GameState {
 constructor(readonly h:number[]=[]){ }
 get player(){return [0,1,2,0,-1][this.h.length];}actions(){return this.player<0?[]:['0','1','2'];}
 child(a:string){return new Tree([...this.h,Number(a)]);}informationKey(){return JSON.stringify([this.player,this.h]);}
 returns(){const [a,b,c,d]=this.h,u=2*a-3*b+c+4*d-5;return[u,-u/2+c,-u/2-c,0];}
}
// Forecast-only wrapper makes any utility/observation access an actual error.
const publicOnly=(s:GameState):GameState=>({player:s.player,actions:()=>s.actions(),child:a=>publicOnly(s.child(a)),informationKey(){throw Error('Forecast read information key');},returns(){throw Error('Forecast read payoff');}});
const root=new Tree(),forecast=forecastExternalWork(publicOnly(root),[0,1,2,3]),expectedCosts:Record<number,number>={0:19,1:11,2:9,3:5};assert.equal(forecast.publicNodes,121);assert.deepEqual(forecast.playerWork,expectedCosts);
for(const [limits,reason]of [[{maxPublicNodes:1},'public-limit'],[{maxDepth:1},'depth-limit'],[{deadline:-1},'deadline']] as const){const f=forecastExternalWork(publicOnly(root),[0,1,2],limits);assert.equal(f.complete,false);assert.deepEqual(f.externalEligible,[]);assert.equal(f.reason,reason);}
const clipped=forecastExternalWork(publicOnly(root),[0,1,2,3],{maxExternalVisits:10});assert.deepEqual(clipped.playerWork,{0:11,1:11,2:9,3:5});assert.deepEqual(clipped.externalEligible,[2,3]);
const populated=(start:Tree=root)=>{const t=new OutcomeCfr(51);const visit=(s:Tree)=>{if(s.player<0)return;const regrets=s.player===1?[0,1,0]:s.player===2?[.7,.2,.1]:s.h.length?[.2,.5,.3]:[.1,.3,.6];t.nodes.set(s.informationKey(),{actions:[...s.actions()],regrets:[...regrets],sums:[0,0,0],visits:0});s.actions().forEach(a=>visit(s.child(a)));};visit(start);return t;};
class Need extends Error {constructor(readonly q:readonly number[]){super('Need finite draw');}}
const operatorResults=[];
for(let target=0;target<3;target++){
 const exact=populated(),before=exact.checkpoint();chanceCfrIteration(exact,root,4,.37,1000,7);const useExternal=target!==1,means=new Map(before.nodes.map(([k])=>[k,{regrets:[0,0,0],sums:[0,0,0]}]));let mass=0,paths=0,maxVisits=0;
 const enumerate=(tape:number[],probability:number)=>{
  const t=populated();let cursor=0,visits=1;const count=(s:GameState):GameState=>({player:s.player,actions:()=>s.actions(),informationKey:()=>s.informationKey(),returns:()=>s.returns(),child:a=>{visits++;return count(s.child(a));}});t.rng.choose=q=>{if(cursor===tape.length)throw new Need(q);return tape[cursor++];};
  try{if(useExternal)externalCfrIteration(t,count(root),target,.37,4096,7,.1);else supportedOutcomeIteration(t,count(root),target,{importance:.37,iterationWeight:7});mass+=probability;paths++;maxVisits=Math.max(maxVisits,visits);for(const [k,n]of before.nodes){const actual=t.nodes.get(k)!,m=means.get(k)!;for(let a=0;a<3;a++){m.regrets[a]+=probability*(actual.regrets[a]-n.regrets[a]);m.sums[a]+=probability*actual.sums[a];}}}
  catch(e){if(!(e instanceof Need))throw e;for(let a=0;a<e.q.length;a++)enumerate([...tape,a],probability*e.q[a]);}
 };enumerate([],1);let error=0;for(const [k,n]of before.nodes){const x=exact.nodes.get(k)!,m=means.get(k)!,updating=JSON.parse(k)[0]===target;for(let a=0;a<3;a++){error=Math.max(error,Math.abs(m.regrets[a]-(updating?x.regrets[a]-n.regrets[a]:0)),Math.abs(m.sums[a]-(updating?x.sums[a]:0)));}}
 assert.ok(Math.abs(mass-1)<1e-12);assert.ok(error<1e-10);assert.equal(maxVisits,useExternal?forecast.playerWork[target]:5);operatorResults.push({target,operator:useExternal?'external':'outcome',paths,maxVisits,maxMeanError:error});
}
// Separately enumerate external proposals for every updater to verify exact
// worst-case costs, including the updater using outcome in the mixed test.
const worstCosts=[];
for(let target=0;target<3;target++){
 let max=0,paths=0;
 const enumerate=(tape:number[])=>{const t=populated();let at=0,visits=1;const count=(s:GameState):GameState=>({player:s.player,actions:()=>s.actions(),informationKey:()=>s.informationKey(),returns:()=>s.returns(),child:a=>{visits++;return count(s.child(a));}});t.rng.choose=q=>{if(at===tape.length)throw new Need(q);return tape[at++];};try{externalCfrIteration(t,count(root),target);max=Math.max(max,visits);paths++;}catch(e){if(!(e instanceof Need))throw e;for(let a=0;a<e.q.length;a++)enumerate([...tape,a]);}};enumerate([]);assert.equal(max,forecast.playerWork[target]);worstCosts.push({target,paths,max,forecast:max});
}
class UnevenTree extends Tree {
 override get player(){return this.h[0]===0||(this.h.length>=2&&this.h[1]===2)?-1:super.player;}
 override child(a:string){return new UnevenTree([...this.h,Number(a)]);}
 override returns(){return new Tree([...this.h,...Array(4-this.h.length).fill(0)]).returns();}
}
const uneven=new UnevenTree(),unevenForecast=forecastExternalWork(publicOnly(uneven),[0,1,2]),unevenCosts=[];
for(let target=0;target<3;target++){
 let max=0,min=Infinity,paths=0;
 const enumerate=(tape:number[])=>{const t=populated(uneven);let at=0,visits=1;const count=(s:GameState):GameState=>({player:s.player,actions:()=>s.actions(),informationKey:()=>s.informationKey(),returns:()=>s.returns(),child:a=>{visits++;return count(s.child(a));}});t.rng.choose=q=>{if(at===tape.length)throw new Need(q);return tape[at++];};try{externalCfrIteration(t,count(uneven),target);max=Math.max(max,visits);min=Math.min(min,visits);paths++;}catch(e){if(!(e instanceof Need))throw e;for(let a=0;a<e.q.length;a++)enumerate([...tape,a]);}};enumerate([]);assert.equal(max,unevenForecast.playerWork[target]);assert.ok(min<max);unevenCosts.push({target,paths,min,max});
}
const fixtures=JSON.parse(readFileSync('output/solver-accuracy-continuations/selector-expanded-protocol-v1/fixtures.json','utf8')),old=JSON.parse(readFileSync('output/solver-accuracy-broad-vectors/development-v1/cases.json','utf8')),wide=JSON.parse(readFileSync('output/solver-accuracy-support-correction/validation-v1/cases.json','utf8')).filter((c:any)=>c.method==='v7'&&c.maxMs===5000&&c.fixture&&(c.seed===89173||c.seed===72211)),positions=[...fixtures.map((f:any)=>({id:f.id,compiled:compileFixture(f)})),...old.map((c:any)=>({id:c.id,compiled:compileGeneralPosition(c.position)})),...wide.map((c:any)=>({id:c.id,compiled:compileGeneralPosition(c.position)}))],profiles=[];
for(const c of positions){
 const budget={seed:711,maxMs:120000,maxUpdates:128,maxInformationSets:250000},base=new GeneralSolver(c.compiled.model,c.compiled.priors,budget,c.compiled.valuation),candidate=new AdaptiveSolver(c.compiled.model,c.compiled.priors,budget,c.compiled.valuation);while(base.step()){}while(candidate.step()){}const d=candidate.diagnostics();
 if(d.traversal!=='adaptive-action-sampling'){assert.deepEqual(candidate.rootPolicies(),base.rootPolicies());assert.deepEqual(Reflect.get(candidate,'trainer').checkpoint(),Reflect.get(base,'trainer').checkpoint());}
 else{assert.ok(d.samplingForecast?.complete);assert.ok(d.externalTargets.length);assert.equal(d.samplingUpdates.external+d.samplingUpdates.outcome,d.updates);assert.ok(d.samplingUpdates.external>0&&d.samplingUpdates.outcome>0);for(const p of d.externalTargets){assert.ok(candidate.priors[p].length<=64);assert.ok(d.samplingForecast!.playerWork[p]<=4096);}}
 profiles.push({id:c.id,traversal:d.traversal,unchangedBitwise:d.traversal!=='adaptive-action-sampling',externalTargets:d.externalTargets,forecast:d.samplingForecast,updates:d.samplingUpdates});
}
const c=positions.at(-1)!,budget={seed:711,maxMs:120000,maxUpdates:128,maxInformationSets:250000},fallback=new AdaptiveSolver(c.compiled.model,c.compiled.priors,budget,c.compiled.valuation,{maxPublicNodes:1}),base=new GeneralSolver(c.compiled.model,c.compiled.priors,budget,c.compiled.valuation);while(fallback.step()){}while(base.step()){}assert.equal(fallback.diagnostics().samplingForecast?.complete,false);assert.deepEqual(fallback.rootPolicies(),base.rootPolicies());assert.deepEqual(Reflect.get(fallback,'trainer').checkpoint(),Reflect.get(base,'trainer').checkpoint());
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',forecast,operatorResults,worstCosts,unevenCosts,profiles,unknownForecastFallbackBitwise:true,resourceAndSaturationControls:4,boundary:'Public visit prediction, exact proposal expectation for mixed updater methods, bounded unknown fallback and unchanged v7paths. No utility/card/strategy chooses dispatch. Does not prove strategy convergence, broad coverage or worker integration.'},null,2));
