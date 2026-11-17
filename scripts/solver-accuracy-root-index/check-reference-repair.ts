import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {allCases} from './cases';
import {evaluateRiver as oldEvaluate} from '../solver-accuracy-contested-betting/reference';
import {evaluateRiver as repairedEvaluate} from './reference-repair';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const checks:any[]=[];
const c=allCases().find(c=>c.id==='fresh-root65-three-river-chip-ev')!,f=c.fixture!;assert.deepEqual(f.payouts,[]);const uniform=(_s:unknown,_h:unknown,a:string[])=>a.map(()=>1/a.length);
assert.throws(()=>oldEvaluate(f,uniform),/Invalid ICM inputs/);
// Minimize to one private world: the defect occurs before any policy lookup.
const tiny={...f,ranges:f.ranges.map(r=>[r[0]])},expected=oldEvaluate({...tiny,payouts:[0,0,0]},uniform),actual=repairedEvaluate(tiny,uniform);assert.deepEqual(actual,expected);checks.push({id:f.id,emptyPayoutChipEv:true,oneWorld:true,oldError:'Invalid ICM inputs',sameAsOldWithUnusedZeroPayouts:true});
if(process.argv.includes('--full'))for(const c of allCases().filter(c=>c.fixture)){
 const f=c.fixture!,a=repairedEvaluate(f,uniform),b=oldEvaluate(f.objective==='chip-ev'&&f.payouts.length===0?{...f,payouts:f.stacks.map(()=>0)}:f,uniform);assert.deepEqual(a,b);checks.push({id:c.id,fullWorlds:a.worlds,publicNodes:a.nodes,oldNumericsUnchanged:true});
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,boundary:'Independent-oracle repair only: initialize ICM baseline for ICM, use zero vector for chip-EV where the baseline is not consumed. Exact same public tree, private worlds, terminal chip returns and best-response operator. No training or frozen checkpoint changed.'},null,2));console.log(JSON.stringify({status:'passed',checks:checks.length}));
