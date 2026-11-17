import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {MAX_STEPS} from '../solver-accuracy-variance-baselines/evaluate';
import {TrainingProfile,type Output} from './profile';
import {strategyFingerprint} from './state-io';
import {loadAttacks} from './attacks';
import {evaluate} from './evaluate';

// One job per fresh process keeps checkpoint reconstruction within the frozen
// child heap limit. Readers are uncached and perform no training calls.
const protocol=resolve(process.argv[2]),slot=Number(process.argv[3]),out=resolve(process.argv[4]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),m=read(join(protocol,'manifest.json')),c=read(join(protocol,'cases.json'))[slot],root=resolve('output/solver-accuracy-deferred-allocation'),directory=join(root,c.phase+'-results-v1','artifacts',`slot-${String(slot).padStart(3,'0')}`),report=read(join(root,c.phase+'-results-v1','artifacts/report.json')),rows=report.results.filter((r:any)=>r.slot===slot),checks:any[]=[];
assert.equal(rows.length,2);assert.equal(report.manifestSha256,sha(join(protocol,'manifest.json')));
for(const[p,h]of Object.entries(m.sourceHashes)){assert.equal(sha(join(protocol,'source',p)),h);assert.equal(sha(p),h);}
for(const[p,h]of Object.entries(m.inputs))assert.equal(sha(join(protocol,p)),h);
const measured=rows.filter((r:any)=>r.status==='evaluated');
if(measured.length){
 const compiled=compileGeneralPosition(c.position),p=new TrainingProfile(compiled,c.seed,performance.now()+120000,c.maxUpdates,c.representation,c.allocation),checkpoint=join(directory,'trainer-state.json.gz');
 for(const r of measured)assert.equal(sha(checkpoint),r.checkpointSha256);
 // Menus are archived and compressed-file hash checked, but intentionally
 // not restored for read-only strategy lookup. No full menu digest claim.
 if(c.allocation==='deferred')for(const r of measured)assert.equal(sha(join(directory,'menu-state.json.gz')),r.menuStateSha256);
 p.trainer.restore(JSON.parse(gunzipSync(readFileSync(checkpoint)).toString()));p.freeze();
 const before=strategyFingerprint(p),historical=loadAttacks(protocol,c.id),attackBefore=historical.fingerprint(),n=256,stride=2*c.position.stacks.length+5-compiled.model.board.length,cards=readFileSync(join(protocol,c.cardsFile)).subarray(0,n*stride),tapes=readFileSync(join(protocol,c.tapeFile)).subarray(0,n*MAX_STEPS*8),tickets=c.ticketFile?read(join(protocol,c.ticketFile)):undefined;
 for(const output of ['average','current']as Output[]){const r=rows.find((r:any)=>r.output===output);assert.ok(r);if(r.status!=='evaluated'){checks.push({slot,output,status:'not-measured',originalStatus:r.status});continue;}assert.equal(before,r.checkpointFingerprint);assert.equal(attackBefore,r.historicalAttackFingerprint);const ev=evaluate(compiled,p.reader(output),cards,tapes,n,historical.attacks,tickets);assert.ok(readFileSync(join(directory,output,'held-out-payoffs.f64')).subarray(0,ev.raw.length).equals(ev.raw),'Uncached replay mismatch');assert.equal(strategyFingerprint(p),before);assert.equal(historical.fingerprint(),attackBefore);checks.push({slot,id:c.id,output,status:'passed',rows:n,payoffBytes:ev.raw.length,strategyFingerprint:before,uncached:true,zeroTrainingUpdates:true,menuArchiveShaChecked:c.allocation==='deferred',menuMapRestored:false});}
}else for(const r of rows)checks.push({slot,output:r.output,status:'not-measured',originalStatus:r.status});
writeFileSync(join(out,'report.json'),JSON.stringify({checks,boundary:'Numeric lookup reconstruction only. Menu compressed bytes verified separately; full menu fingerprint not reconstructed. Two output readers from one frozen state, no training or sampler resume and no policy-quality certificate.'},null,2));console.log(JSON.stringify({slot,checks:checks.map(c=>({output:c.output,status:c.status}))}));
