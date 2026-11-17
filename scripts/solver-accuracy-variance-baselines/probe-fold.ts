import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import type {GameState} from '../../src/solver/game';
import type {HoldemState} from '../../src/solver/holdem';
import {GeneralSolver} from '../../src/solver/general-solver';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {restoreReader} from '../solver-accuracy-public-context/restore';
import {publicObservation} from '../solver-accuracy-public-context/profile';
import {Baselines} from './baselines';
import {integrateFold,FoldBaselines} from './fold';
import {varianceIteration} from './operator';
const protocol=resolve(process.argv[2]),out=resolve(process.argv[3]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),m=read(join(protocol,'manifest.json')),cases=read(join(protocol,'cases.json'));for(const [p,h]of Object.entries(m.sourceHashes))assert.equal(sha(join(protocol,'source',p)),h);for(const [p,h]of Object.entries(m.inputs))assert.equal(sha(p),h);const results=[];
for(const c of cases){
 const started=performance.now(),fixed=restoreReader(c,resolve(c.directory)),fingerprint=fixed.fingerprint(),compiled=fixed.compiled,target=compiled.model.actor,chip=c.position.objective==='chip-ev',bound=chip?c.position.stacks.reduce((a:number,b:number)=>a+b,0):c.position.payouts[0],sampler=new GeneralSolver(compiled.model,compiled.priors,{seed:m.evaluationSeed^0x51ac,maxMs:120000,maxUpdates:100000,maxInformationSets:250000},compiled.valuation),indices=[0,Math.floor(compiled.priors[target].length/2),compiled.priors[target].length-1],names=['zero','cut','cut-and-fold-baseline','fold-baseline']as const,trainers=names.map(()=>new OutcomeCfr(1,250000)),banks=names.map((_,i)=>i<2?new Baselines(0,bound,25000):new FoldBaselines(chip,0,bound,25000)),raw=Buffer.alloc(m.samplesPerHand*indices.length*8*8),groups=[];
 const fixedPolicy=(s:GameState)=>{const h=Reflect.get(s,'state')as HoldemState,o=publicObservation(h,s.actions());return(fixed.reader.policyAtPublic?fixed.reader.policyAtPublic(o):fixed.reader.policyAt(o.player,o.own,o.board,o.history,o.actions)).frequencies;};for(const t of trainers)t.policy=fixedPolicy;
 for(let h=0;h<indices.length;h++){const values:number[][]=[];let originalTransitions=0,cutTransitions=0,originalTerminalCalls=0,cutTerminalCalls=0;
  for(let i=0;i<m.samplesPerHand;i++){
   if(performance.now()-started>m.maximumWallMs)throw Error('Fold variance probe wall limit');const sample=Reflect.get(sampler,'sample').call(sampler,indices[h]);assert.ok(sample);const outputs=[],counts=[];const seed=((m.evaluationSeed+Math.imul(h*m.samplesPerHand+i+1,0x9e3779b1))>>>0)||1;
   for(let method=0;method<4;method++){
    let transitions=0,terminalCalls=0;const observe=(s:GameState):GameState=>({player:s.player,state:Reflect.get(s,'state'),actions:()=>s.actions(),informationKey:()=>s.informationKey(),child:a=>{transitions++;return observe(s.child(a));},returns:()=>{terminalCalls++;return s.returns();}}as GameState),original=observe(sample.state),root=method===1||method===2?integrateFold(original,target,chip):original;trainers[method].rng.state=seed;const v=varianceIteration(trainers[method],banks[method],root,target,{importance:sample.importance});outputs.push(v);counts.push({transitions,terminalCalls});
   }
   if(!chip)for(let method=1;method<4;method++){assert.ok(Object.is(outputs[method],outputs[0]),'Inactive ICM fold path differs');assert.deepEqual(counts[method],counts[0]);}assert.deepEqual(counts[0],counts[3]);assert.deepEqual(counts[1],counts[2]);values.push(outputs);originalTransitions+=counts[0].transitions;cutTransitions+=counts[1].transitions;originalTerminalCalls+=counts[0].terminalCalls;cutTerminalCalls+=counts[1].terminalCalls;const at=(h*m.samplesPerHand+i)*64;raw.writeDoubleLE(indices[h],at);for(let method=0;method<4;method++)raw.writeDoubleLE(outputs[method],at+8*(method+1));raw.writeDoubleLE(sample.importance,at+40);raw.writeDoubleLE(counts[0].transitions,at+48);raw.writeDoubleLE(counts[1].transitions,at+56);
  }
  const moments=names.map((name,column)=>{const mean=values.reduce((s,v)=>s+v[column],0)/values.length,variance=values.reduce((s,v)=>s+(v[column]-mean)**2,0)/(values.length-1);return{name,mean,sampleVariance:variance,maximumAbsolute:Math.max(...values.map(v=>Math.abs(v[column])))};});groups.push({rangeIndex:indices[h],cards:compiled.priors[target][indices[h]].cards,samples:values.length,methods:moments,varianceRatios:moments.map(v=>v.sampleVariance/moments[0].sampleVariance),originalTransitions,cutTransitions,transitionRatio:cutTransitions/originalTransitions,originalTerminalCalls,cutTerminalCalls});
 }
 assert.equal(fixed.fingerprint(),fingerprint);writeFileSync(join(out,c.id+'-estimates.f64'),raw);results.push({id:c.id,target,chip,profileFingerprint:fingerprint,fixedProfileUnchanged:true,groups,elapsedMs:performance.now()-started});writeFileSync(join(out,'partial-report.json'),JSON.stringify({results},null,2));
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,boundary:'Fixed-policy empirical estimator variance and traversed work only, three own-card strata. Per-row paired seeds and identical worlds. Chip-only fold integration/known-value control variates; ICM must remain bitwise identical. No strategic accuracy or formal variance-confidence claim.'},null,2));console.log(JSON.stringify({status:'passed',results:results.map(r=>({id:r.id,varianceRatios:r.groups.map(g=>g.varianceRatios),transitionRatios:r.groups.map(g=>g.transitionRatio)}))}));
