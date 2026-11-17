import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {compileFixture} from '../solver-accuracy-continuations/finite-training';
import {SelectiveSolver} from '../../output/solver-accuracy-adaptive-sampling/final-source-v1/source/scripts/solver-accuracy-adaptive-sampling/selective';
import {GeneralSolver as V7} from '../../output/solver-accuracy-selective-integration/prechange-v7-v1/source/src/solver/general-solver';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite selective integration controls');mkdirSync(out,{recursive:true});
const read=(n:string)=>JSON.parse(readFileSync(n,'utf8')),fixtures=read('output/solver-accuracy-continuations/selector-expanded-protocol-v1/fixtures.json'),old=read('output/solver-accuracy-broad-vectors/development-v1/cases.json'),unique=new Map<string,any>();
for(const path of ['development-v1','acceptance-v1'])for(const c of read('output/solver-accuracy-adaptive-sampling/'+path+'/cases.json'))if(c.method==='v7'&&c.budgetKind==='cold-time')unique.set(c.id+':'+c.seed,c);
const positions=[...fixtures.map((f:any)=>({id:f.id,compiled:compileFixture(f),seed:711})),...old.map((c:any)=>({id:c.id,compiled:compileGeneralPosition(c.position),seed:711})),...[...unique.values()].map((c:any)=>({id:c.id,compiled:compileGeneralPosition(c.position),seed:c.seed}))],results=[];
for(const c of positions){
 const budget={seed:c.seed,maxMs:120000,maxUpdates:256,maxInformationSets:250000},current=new GeneralSolver(c.compiled.model,c.compiled.priors,budget,c.compiled.valuation),candidate=new SelectiveSolver(c.compiled.model,c.compiled.priors,budget,c.compiled.valuation),legacy=new V7(c.compiled.model,c.compiled.priors,budget,c.compiled.valuation);while(current.step()){}while(candidate.step()){}while(legacy.step()){}
 const d=current.diagnostics(),e=candidate.diagnostics();assert.equal(d.engine,'general-range-dcfr-v8');assert.deepEqual(current.rootPolicies(),candidate.rootPolicies());assert.deepEqual(Reflect.get(current,'trainer').checkpoint(),Reflect.get(candidate,'trainer').checkpoint());assert.equal(d.traversal,e.traversal);assert.deepEqual(d.samplingForecast,e.samplingForecast);assert.deepEqual(d.externalTargets,e.externalTargets);assert.deepEqual(d.samplingUpdates,e.samplingUpdates);
 if(d.traversal!=='adaptive-action-sampling'){assert.deepEqual(current.rootPolicies(),legacy.rootPolicies());assert.deepEqual(Reflect.get(current,'trainer').checkpoint(),Reflect.get(legacy,'trainer').checkpoint());}
 results.push({id:c.id,seed:c.seed,traversal:d.traversal,updates:d.updates,frozenCandidateTrainerAndRootBitwise:true,unaffectedV7Bitwise:d.traversal!=='adaptive-action-sampling',externalTargets:d.externalTargets,samplingUpdates:d.samplingUpdates});
}
const c=positions.find(c=>c.id==='support65-six-player-chip-ev')!,budget={seed:711,maxMs:120000,maxUpdates:256},fallback=new GeneralSolver(c.compiled.model,c.compiled.priors,budget,c.compiled.valuation,{maxPublicNodes:1}),legacy=new V7(c.compiled.model,c.compiled.priors,budget,c.compiled.valuation);while(fallback.step()){}while(legacy.step()){}assert.equal(fallback.diagnostics().samplingForecast?.complete,false);assert.deepEqual(fallback.rootPolicies(),legacy.rootPolicies());assert.deepEqual(Reflect.get(fallback,'trainer').checkpoint(),Reflect.get(legacy,'trainer').checkpoint());
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,unknownForecastFallbackBitwise:true,boundary:'Actual integrated v8 matches immutable selective prototype at fixed256updates; unaffected paths/fallback match frozenv7. No strategy-quality grade or worker claim.'},null,2));
