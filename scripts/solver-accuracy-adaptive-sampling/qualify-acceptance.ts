import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {SelectiveSolver} from './selective';
const input=resolve(process.argv[2]),out=resolve(process.argv[3]);if(existsSync(out))throw Error('Never overwrite resource qualification');mkdirSync(out,{recursive:true});const layouts=JSON.parse(readFileSync(input,'utf8')),results=[];
for(const c of layouts){const compiled=compileGeneralPosition(c.position),profile=new SelectiveSolver(compiled.model,compiled.priors,{seed:1,maxMs:10000,maxUpdates:1,maxInformationSets:250000},compiled.valuation),d=profile.diagnostics();assert.equal(d.updates,0);results.push({scenario:c.scenario,layout:c.layout,resourceEligible:d.traversal==='adaptive-action-sampling'&&d.externalTargets.includes(c.wideActor),externalTargets:d.externalTargets,forecast:d.samplingForecast,traversal:d.traversal,supports:compiled.priors.map(r=>r.length),trainingUpdates:0});}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'qualified-layouts-only',inputSha256:createHash('sha256').update(readFileSync(input)).digest('hex'),results,boundary:'No step(), strategy frequencies, utility or best response evaluated. Select first publicly resource-qualified layout per scenario before freezing acceptance outcomes.'},null,2));
