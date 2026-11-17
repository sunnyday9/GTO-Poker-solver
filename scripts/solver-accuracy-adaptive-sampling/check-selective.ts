import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition,parseGeneralRange} from '../../src/solver/general-position';
import {compileFixture} from '../solver-accuracy-continuations/finite-training';
import {SelectiveSolver} from './selective';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite selective checks');mkdirSync(out,{recursive:true});
const fixtures=JSON.parse(readFileSync('output/solver-accuracy-continuations/selector-expanded-protocol-v1/fixtures.json','utf8')),old=JSON.parse(readFileSync('output/solver-accuracy-broad-vectors/development-v1/cases.json','utf8')),dev=JSON.parse(readFileSync('output/solver-accuracy-adaptive-sampling/development-v1/cases.json','utf8')),unique=new Map<string,any>();for(const c of dev)if(c.method==='v7'&&c.budgetKind==='cold-time')unique.set(c.id,c);
const positions=[...fixtures.map((f:any)=>({id:f.id,compiled:compileFixture(f)})),...old.map((c:any)=>({id:c.id,compiled:compileGeneralPosition(c.position)})),...[...unique.values()].map((c:any)=>({id:c.id,compiled:compileGeneralPosition(c.position)}))],results=[];
for(const c of positions){
 const budget={seed:711,maxMs:120000,maxUpdates:128,maxInformationSets:250000},base=new GeneralSolver(c.compiled.model,c.compiled.priors,budget,c.compiled.valuation),candidate=new SelectiveSolver(c.compiled.model,c.compiled.priors,budget,c.compiled.valuation);while(base.step()){}while(candidate.step()){}const d=candidate.diagnostics();
 if(d.traversal!=='adaptive-action-sampling'){assert.deepEqual(candidate.rootPolicies(),base.rootPolicies());assert.deepEqual(Reflect.get(candidate,'trainer').checkpoint(),Reflect.get(base,'trainer').checkpoint());}
 else{assert.ok(d.samplingForecast?.complete);for(const p of d.externalTargets){const n=candidate.priors[p].length;assert.ok(n>64&&n<=256);assert.ok(d.samplingForecast!.playerWork[p]*n<=8192);}assert.equal(d.samplingUpdates.external+d.samplingUpdates.outcome,d.updates);assert.ok(d.samplingUpdates.external<d.samplingUpdates.outcome);}
 results.push({id:c.id,traversal:d.traversal,unchangedBitwise:d.traversal!=='adaptive-action-sampling',externalTargets:d.externalTargets,forecast:d.samplingForecast,updates:d.samplingUpdates});
}
const wide=unique.get('support65-six-player-chip-ev'),c=compileGeneralPosition(wide.position);c.priors[4]=parseGeneralRange('ALL',wide.position.board).slice(0,256);const blocked=new SelectiveSolver(c.model,c.priors,{seed:711,maxMs:120000,maxUpdates:128},c.valuation),d=blocked.diagnostics();assert.ok(d.samplingForecast?.complete);assert.equal(blocked.priors[4].length,256);assert.ok(d.samplingForecast!.playerWork[4]*256>8192);assert.ok(!d.externalTargets.includes(4));
const fallback=new SelectiveSolver(c.model,c.priors,{seed:711,maxMs:120000,maxUpdates:128},c.valuation,{maxPublicNodes:1}),base=new GeneralSolver(c.model,c.priors,{seed:711,maxMs:120000,maxUpdates:128},c.valuation);while(fallback.step()){}while(base.step()){}assert.deepEqual(fallback.rootPolicies(),base.rootPolicies());assert.deepEqual(Reflect.get(fallback,'trainer').checkpoint(),Reflect.get(base,'trainer').checkpoint());
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,rangeWorkProductBlocksEnumeration:true,unknownForecastFallbackBitwise:true,boundary:'Public selection refinement, inherited forecast/operator proof, fixed128update path equivalence and resource guards. No timed strategy outcome, fresh acceptance or production integration.'},null,2));
