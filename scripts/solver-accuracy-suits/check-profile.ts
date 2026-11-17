import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {Random} from '../../src/solver/game';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {card} from '../../src/solver/cards';
import {SuitSolver} from './scalar-profile';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite suit profile checks');mkdirSync(out,{recursive:true});
const old=JSON.parse(readFileSync('output/solver-accuracy-broad-vectors/development-v1/cases.json','utf8')),results=[];
for(const c of old){const compiled=compileGeneralPosition(c.position),budget={seed:67111,maxMs:120000,maxUpdates:512,maxInformationSets:250000},base=new GeneralSolver(compiled.model,compiled.priors,budget,compiled.valuation),copy=new SuitSolver(compiled.model,compiled.priors,budget,compiled.valuation,false);while(base.step()){}while(copy.step()){}
 const checkpoint=copy.checkpoint(),trainer=Reflect.get(base,'trainer') as OutcomeCfr,rng=Reflect.get(base,'rng') as Random;assert.deepEqual(checkpoint.trainer,trainer.checkpoint());assert.equal(checkpoint.samplerRng,rng.state);assert.equal(checkpoint.attempts,Reflect.get(base,'attempts'));assert.deepEqual(copy.rootPolicies(),base.rootPolicies());results.push({id:c.id,status:'passed',fixedUpdates:checkpoint.trainer.episodes,identityBitwiseEqual:true});}
const c=compileGeneralPosition(old[3].position),s=new SuitSolver(c.model,c.priors,{seed:719,maxMs:120000,maxUpdates:512,maxInformationSets:250000},c.valuation,true);while(s.step()){}assert.equal(s.suits.maps.length,24);const actions=s.rootActions(),h=['As','Ah'].map(card),reference=s.policyAt(c.model.actor,h,[],c.model.data.history,actions);for(const m of s.suits.maps)assert.deepEqual(reference,s.policyAt(c.model.actor,h.map(v=>m[v]),[],c.model.data.history,actions));
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,fullSuitPolicyLiftIdentical:true,prototype:s.diagnostics(),boundary:'Fixed512update identity controls reproduce v6 trainer,RNG and policy exactly across five exposed river/broad preflop cases. Full-group root policy invariant. Not strategy accuracy or quotient expectation proof.'},null,2));
