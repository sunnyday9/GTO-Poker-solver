import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {CURRENT_BETTING_RULES} from '../../src/solver/holdem';
import {allCases} from './cases';
import {IndexedActualProfile} from './actual-profile';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const checks:any[]=[],roots=allCases(),hu={id:'heads-up-vector-conformance',position:{street:'river' as const,stacks:[8,10],button:1,smallBlind:1,bigBlind:2,ante:0,board:['Ah','Kd','7c','5s','2h'],actions:[],ranges:['QcQd,JcJd','8c8d,9c9d'],objective:'chip-ev' as const,payouts:[],bettingRules:CURRENT_BETTING_RULES}};
for(const c of [...roots,hu])for(const rootMode of ['cycle','uniform']as const){
 const compiled=compileGeneralPosition(c.position),seed=196101,a=new GeneralSolver(compiled.model,compiled.priors,{seed,maxMs:120000,maxUpdates:128,maxInformationSets:250000},compiled.valuation),b=new IndexedActualProfile(compiled,seed,performance.now()+120000,128,rootMode),aTrainer=Reflect.get(a,'trainer'),vector=!!Reflect.get(a,'vector'),cycle=Reflect.get(a,'fullAction')?1:Reflect.get(a,'targets').length,L=a.priors[compiled.model.actor].length;let scripted=0;
 if(rootMode==='uniform')b.rootIndex.rng.next=()=>Math.floor(scripted++/cycle)%L/2**32;
 for(let i=0;i<128;i++){
  assert.equal(a.step(),b.step());assert.deepEqual(aTrainer.checkpoint(),b.trainer.checkpoint());assert.equal(Reflect.get(a,'rng').state,Reflect.get(b.base,'rng').state);assert.deepEqual(a.rootPolicies(),b.base.rootPolicies());
 }
 const ad=a.diagnostics(),bd=b.diagnostics();assert.equal(ad.traversal,bd.traversal);assert.equal(ad.updates,bd.updates);assert.equal(ad.phase,bd.phase);assert.deepEqual(ad.samplingUpdates,bd.samplingUpdates);assert.equal(Reflect.get(a,'attempts'),Reflect.get(b.base,'attempts'));
 if(vector){assert.equal(b.proposals,0);assert.equal(b.rootIndex.calls,0);}else{assert.equal(b.proposals,128);assert.equal(b.rootIndex.calls,128);if(rootMode==='uniform')assert.equal(scripted,128);}
 if(c.id.startsWith('fresh-root65-three-river-'))assert.equal(ad.traversal,'full-action-chance-sampling');
 checks.push({id:c.id,rootMode,status:'passed',steps:128,actualDispatch:ad.traversal,actualUpdates:ad.updates,proposals:b.proposals,numericWorldAndPolicyEqual:true,scriptedUniformMatchesCyclicIndices:rootMode==='uniform',headsUpVectorUnchanged:vector});
}
assert.equal(checks.length,30);const paths=['scripts/solver-accuracy-root-index/actual-profile.ts','scripts/solver-accuracy-root-index/check-actual-dispatch.ts'],sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,sourceHashes:Object.fromEntries(paths.map(p=>[p,sha(p)])),boundary:'Actual-dispatch mechanical conformance only. Uniform-selector ideal words are scripted to match the old cyclic indices, isolating every other update and RNG stream. Does not measure random-index strategy quality, production throughput, save/worker compatibility or resolve pre-existing transaction limitations. All15roots include both new finite fixtures and a heads-up vector control; no gains inspected.'},null,2));console.log(JSON.stringify({status:'passed',checks:checks.length,dispatches:[...new Set(checks.map(c=>c.actualDispatch))]}));
