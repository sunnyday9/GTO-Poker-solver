import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {FoldProfile} from './profiles';

const root=resolve('output/solver-accuracy-variance-baselines'),protocol=join(root,'quality-v1'),out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),m=read(join(protocol,'manifest.json')),cases=read(join(protocol,'cases.json')),checks=[];
for(const [p,h] of Object.entries(m.sourceHashes))assert.equal(sha(p),h);
for(const method of ['exact-fold-cv','context-fold-cv']){
 const c=cases.find((c:any)=>c.id==='broad-preflop-6way-20bb-chip-ev'&&c.method===method&&c.budgetKind==='cold-five-seconds');assert.ok(c);
 const run=()=>{const compiled=compileGeneralPosition(c.position),p=new FoldProfile(compiled,c.seed,performance.now()+120000,512,method.startsWith('exact')?'exact':'context',true,true);while(p.step()){}assert.equal(p.trainer.episodes,512);assert.equal(p.phase,'update-budget');return{trainer:p.trainer.checkpoint(),baselines:p.bank.checkpoint()};};
 const a=run(),b=run();assert.deepEqual(a,b);checks.push({method,seed:c.seed,completedUpdates:512,status:'passed',fingerprint:createHash('sha256').update(JSON.stringify(a)).digest('hex')});
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,boundary:'Fresh duplicated fixed-count candidate training from identical seeds. Completed numeric checkpoints and traversal RNG match exactly. This is a deterministic execution control, not reproduction of time-limited quality profiles or a strategy-quality grade.'},null,2));console.log(JSON.stringify({status:'passed',checks}));
