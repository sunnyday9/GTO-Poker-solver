import assert from 'node:assert/strict';
import {readFileSync,existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {CompactProfile} from './profile';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {CompactProfile as FrozenProfile} from '../../output/solver-accuracy-policy-continuations/development-v1/source/scripts/solver-accuracy-policy-continuations/profile';
import {compileGeneralPosition as frozenCompile} from '../../output/solver-accuracy-policy-continuations/development-v1/source/src/solver/general-position';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite default interface controls');mkdirSync(out,{recursive:true});const slots=JSON.parse(readFileSync('output/solver-accuracy-policy-continuations/development-v1/cases.json','utf8')),cases=[...new Map(slots.map((c:any)=>[c.id,c])).values()] as any[],results=[];
for(const c of cases)for(const method of ['uncut','stochastic','fixed-sampled'] as const){const budget={seed:6127,maxMs:120000,maxUpdates:64,maxInformationSets:250000},a=new CompactProfile(compileGeneralPosition(c.position),method,budget),b=new FrozenProfile(frozenCompile(c.position),method,budget);while(a.step()){}while(b.step()){}assert.equal(a.phase,b.phase);assert.deepEqual(a.checkpoint(),b.checkpoint());assert.deepEqual(a.rootPolicies(),b.rootPolicies());results.push({id:c.id,method,status:'passed',episodes:a.trainer.episodes});}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,boundary:'Default family injection reproduces frozen development-v1 trainer/RNG/root policies at64attempts for all4cases and3methods. Metadata engine revision intentionally changes; no broad quality claim.'},null,2));
