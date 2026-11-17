import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import type {GameState} from '../../src/solver/game';
import type {HoldemState} from '../../src/solver/holdem';
import {GeneralSolver} from '../../src/solver/general-solver';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {restoreReader} from '../solver-accuracy-public-context/restore';
import {publicObservation} from '../solver-accuracy-public-context/profile';
import {Baselines} from './baselines';
import {publicValueDescriptor} from './descriptor';
import {publicTargetDescriptor} from './target-descriptor';
import {integrateFold,FoldBaselines} from './fold';
import {varianceIteration} from './operator';
const protocol=resolve(process.argv[2]),out=resolve(process.argv[3]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),m=read(join(protocol,'manifest.json')),cases=read(join(protocol,'cases.json'));for(const [p,h]of Object.entries(m.sourceHashes))assert.equal(sha(join(protocol,'source',p)),h);for(const [p,h]of Object.entries(m.inputs))assert.equal(sha(p),h);const results=[];
for(const c of cases){
 const started=performance.now(),fixed=restoreReader(c,resolve(c.directory)),fingerprint=fixed.fingerprint(),compiled=fixed.compiled,target=compiled.model.actor,chip=c.position.objective==='chip-ev',bound=chip?c.position.stacks.reduce((a:number,b:number)=>a+b,0):c.position.payouts[0],sampler=new GeneralSolver(compiled.model,compiled.priors,{seed:m.evaluationSeed^0x51ac,maxMs:120000,maxUpdates:100000,maxInformationSets:250000},compiled.valuation),indices=[0,Math.floor(compiled.priors[target].length/2),compiled.priors[target].length-1],names=['zero','acting-critic','updater-critic','cut','cut-and-fold-baseline']as const,banks:Baselines[]=[new Baselines(0,bound,25000),new Baselines(0,bound,25000,publicValueDescriptor(compiled.model.config)),new Baselines(0,bound,25000,publicTargetDescriptor(compiled.model.config,target)),new Baselines(0,bound,25000),new FoldBaselines(chip,0,bound,25000)];
 for(const [index,folder]of [[1,'probe-results-v1'],[2,'probe-target-results-v1']]as const)banks[index].restore(JSON.parse(gunzipSync(readFileSync(join('output/solver-accuracy-variance-baselines',folder,'artifacts',c.id+'-baseline.json.gz'))).toString()));const baselineBefore=banks.map(b=>JSON.stringify(b.checkpoint())),fixedPolicy=(s:GameState)=>{const h=Reflect.get(s,'state')as HoldemState,o=publicObservation(h,s.actions());return(fixed.reader.policyAtPublic?fixed.reader.policyAtPublic(o):fixed.reader.policyAt(o.player,o.own,o.board,o.history,o.actions)).frequencies;},actions=sampler.rootActions(),width=2+names.length*(1+actions.length),raw=Buffer.alloc(m.samplesPerHand*indices.length*width*8),groups=[];
 for(let h=0;h<indices.length;h++){const estimates:{value:number;regrets:number[]}[][]=[];
  for(let i=0;i<m.samplesPerHand;i++){
   if(performance.now()-started>m.maximumWallMs)throw Error('Root-regret probe wall limit');const sample=Reflect.get(sampler,'sample').call(sampler,indices[h]);assert.ok(sample);assert.deepEqual([...sample.state.actions()],actions);const key=sample.state.informationKey(),seed=((m.evaluationSeed+Math.imul(h*m.samplesPerHand+i+1,0x9e3779b1))>>>0)||1,row=[],averages=[];
   for(let method=0;method<names.length;method++){
    const t=new OutcomeCfr(seed,250000);t.policy=fixedPolicy;const root=method>=3?integrateFold(sample.state,target,chip):sample.state,value=varianceIteration(t,banks[method],root,target,{importance:sample.importance}),node=t.nodes.get(key)!;assert.ok(node);assert.deepEqual(node.actions,actions);row.push({value,regrets:[...node.regrets]});averages.push(node.sums);if(method>0)assert.deepEqual(node.sums,averages[0],'Root average changed');
   }
   if(!chip)for(const method of [3,4])assert.deepEqual(row[method],row[0],'Inactive ICM path changed');estimates.push(row);const at=(h*m.samplesPerHand+i)*width*8;raw.writeDoubleLE(indices[h],at);raw.writeDoubleLE(sample.importance,at+8);for(let method=0;method<names.length;method++){const offset=at+(2+method*(1+actions.length))*8;raw.writeDoubleLE(row[method].value,offset);for(let a=0;a<actions.length;a++)raw.writeDoubleLE(row[method].regrets[a],offset+(a+1)*8);}
  }
  const moment=(xs:number[])=>{const mean=xs.reduce((a,b)=>a+b,0)/xs.length;return{mean,sampleVariance:xs.reduce((s,v)=>s+(v-mean)**2,0)/(xs.length-1),maximumAbsolute:Math.max(...xs.map(Math.abs))};},methods=names.map((name,column)=>{const rootValue=moment(estimates.map(r=>r[column].value)),regrets=actions.map((action,a)=>({action,...moment(estimates.map(r=>r[column].regrets[a]))}));return{name,rootValue,regrets,regretVarianceTrace:regrets.reduce((s,r)=>s+r.sampleVariance,0),maximumRegretVariance:Math.max(...regrets.map(r=>r.sampleVariance))};});groups.push({rangeIndex:indices[h],cards:compiled.priors[target][indices[h]].cards,samples:estimates.length,methods,regretTraceRatios:methods.map(r=>r.regretVarianceTrace/methods[0].regretVarianceTrace),maximumRegretVarianceRatios:methods.map(r=>r.maximumRegretVariance/methods[0].maximumRegretVariance)});
 }
 assert.equal(fixed.fingerprint(),fingerprint);banks.forEach((b,i)=>assert.equal(JSON.stringify(b.checkpoint()),baselineBefore[i]));writeFileSync(join(out,c.id+'-estimates.f64'),raw);results.push({id:c.id,target,chip,profileFingerprint:fingerprint,actions,rawWidth:width,groups,profileAndCriticsUnchanged:true,rootAveragePointwiseUnchanged:true,elapsedMs:performance.now()-started});writeFileSync(join(out,'partial-report.json'),JSON.stringify({results},null,2));
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,boundary:'Fresh fixed-policy empirical root action-regret and root-value variance, all three own-card strata retained. Root averages must remain pointwise identical. No policy-quality, normalized EV, formal variance-confidence or Nash claim.'},null,2));console.log(JSON.stringify({status:'passed',results:results.map(r=>({id:r.id,traceRatios:r.groups.map(g=>g.regretTraceRatios),maximumRatios:r.groups.map(g=>g.maximumRegretVarianceRatios)}))}));
