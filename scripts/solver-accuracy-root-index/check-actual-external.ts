import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {allCases} from './cases';
import {IndexedActualProfile} from './actual-profile';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const original=allCases().find(c=>c.id==='support65-six-player-chip-ev')!,position={...original.position,ranges:original.position.ranges!.map(r=>r.split(',').slice(0,2).join(','))},checks=[];
for(const rootMode of ['cycle','uniform']as const){const compiled=compileGeneralPosition(position),seed=196103,a=new GeneralSolver(compiled.model,compiled.priors,{seed,maxMs:120000,maxUpdates:128,maxInformationSets:250000},compiled.valuation),b=new IndexedActualProfile(compiled,seed,performance.now()+120000,128,rootMode),cycle=Reflect.get(a,'targets').length,L=a.priors[compiled.model.actor].length;let at=0;assert.equal(a.diagnostics().traversal,'external-action-sampling');if(rootMode==='uniform')b.rootIndex.rng.next=()=>Math.floor(at++/cycle)%L/2**32;
 for(let i=0;i<128;i++){assert.equal(a.step(),b.step());assert.deepEqual(Reflect.get(a,'trainer').checkpoint(),b.trainer.checkpoint());assert.equal(Reflect.get(a,'rng').state,Reflect.get(b.base,'rng').state);}assert.deepEqual(a.rootPolicies(),b.base.rootPolicies());assert.equal(b.proposals,128);assert.equal(a.diagnostics().updates,b.diagnostics().updates);assert.equal(b.diagnostics().traversal,'external-action-sampling');checks.push({rootMode,steps:128,status:'passed',dispatch:'external-action-sampling',sameNumericWorldActionPolicy:true});
}
const paths=['scripts/solver-accuracy-root-index/actual-profile.ts','scripts/solver-accuracy-root-index/check-actual-external.ts'],sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,position,sourceHashes:Object.fromEntries(paths.map(p=>[p,sha(p)])),boundary:'Additional all-narrow pure external-dispatch mechanical control on the same public2577node tree, complementing the adaptive external/full-action/vector controls. No strategy quality, timing or adoption claim; uniform words scripted to match old cyclic indices.'},null,2));console.log(JSON.stringify({status:'passed',checks:2,dispatch:'external-action-sampling'}));
