import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {compileFixture} from '../solver-accuracy-continuations/finite-training';
import {GeneralSolver as V6} from '../../output/solver-accuracy-support-correction/prechange-v6-v1/source/src/solver/general-solver';
import {positiveGeneral} from '../../output/solver-accuracy-baselines/positive-development-v1/source/scripts/solver-accuracy-baselines/positive-general';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite integration control');mkdirSync(out,{recursive:true});
const old=JSON.parse(readFileSync('output/solver-accuracy-broad-vectors/development-v1/cases.json','utf8')),fixtures=JSON.parse(readFileSync('output/solver-accuracy-continuations/selector-expanded-protocol-v1/fixtures.json','utf8')),wide=JSON.parse(readFileSync('output/solver-accuracy-baselines/positive-development-v1/cases.json','utf8')).filter((c:any)=>c.method==='v6'&&c.maxMs===5000&&c.fixture),positions=[...fixtures.map((f:any)=>({id:f.id,compiled:compileFixture(f)})),...old.map((c:any)=>({id:c.id,compiled:compileGeneralPosition(c.position)})),...wide.map((c:any)=>({id:c.id,compiled:compileGeneralPosition(c.position)}))],results=[];
for(const c of positions){
 const budget={seed:711,maxMs:120000,maxUpdates:256,maxInformationSets:250000},current=new GeneralSolver(c.compiled.model,c.compiled.priors,budget,c.compiled.valuation),legacy=new V6(c.compiled.model,c.compiled.priors,budget,c.compiled.valuation),candidate=positiveGeneral(c.compiled,budget).profile;
 while(current.step()){}while(legacy.step()){}while(candidate.step()){}
 const traversal=current.diagnostics().traversal,reference=traversal==='outcome-sampling'?candidate:legacy;
 assert.equal(reference.diagnostics().updates,current.diagnostics().updates);assert.deepEqual(current.rootPolicies(),reference.rootPolicies());assert.deepEqual(Reflect.get(current,'trainer').checkpoint(),Reflect.get(reference,'trainer').checkpoint());assert.equal(current.diagnostics().engine,'general-range-dcfr-v7');
 results.push({id:c.id,traversal,updates:current.diagnostics().updates,reference:traversal==='outcome-sampling'?'frozen-positive-production-diagnostic':'frozen-v6',trainerAndRootBitwiseEqual:true});
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,boundary:'Fixed256updates across actual integrated v7 and frozen production v6/positive diagnostic. Old legacy OutcomeCfr and source snapshots unchanged. Does not grade strategy quality or compiled workers.'},null,2));
