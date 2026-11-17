import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {MAX_STEPS} from '../solver-accuracy-variance-baselines/evaluate';
import {evaluate} from '../solver-accuracy-deferred-allocation/evaluate';
import {loadAttacks} from '../solver-accuracy-deferred-allocation/attacks';
import {TrainingProfile,type Output} from './profile';
import {strategyFingerprint} from './state-io';
import {evaluateFinite} from '../solver-accuracy-branch-sampling/finite';
const protocol=resolve(process.argv[2]),slot=Number(process.argv[3]),out=resolve(process.argv[4]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),m=read(join(protocol,'manifest.json')),c=read(join(protocol,'cases.json'))[slot],root=resolve('output/solver-accuracy-root-index'),directory=join(root,c.phase+'-results-v1','artifacts',`slot-${String(slot).padStart(3,'0')}`),report=read(join(root,c.phase+'-results-v1','artifacts/report.json')),rows=report.results.filter((r:any)=>r.slot===slot),checks:any[]=[];
assert.equal(rows.length,2);assert.equal(report.manifestSha256,sha(join(protocol,'manifest.json')));for(const[p,h]of Object.entries(m.sourceHashes)){assert.equal(sha(join(protocol,'source',p)),h);assert.equal(sha(p),h);}for(const[p,h]of Object.entries(m.inputs))assert.equal(sha(join(protocol,p)),h);
const measured=rows.filter((r:any)=>r.status==='evaluated');if(measured.length){
 const compiled=compileGeneralPosition(c.position),p=new TrainingProfile(compiled,c.seed,performance.now()+120000,c.maxUpdates,c.representation,c.enumerate,c.rootMode),checkpoint=join(directory,'trainer-state.json.gz');for(const r of measured)assert.equal(sha(checkpoint),r.checkpointSha256);if(c.allocation==='deferred')for(const r of measured)assert.equal(sha(join(directory,'menu-state.json.gz')),r.menuStateSha256);
 for(const r of measured)assert.equal(sha(join(directory,'root-index.json')),r.rootIndexStateSha256);
 p.trainer.restore(JSON.parse(gunzipSync(readFileSync(checkpoint)).toString()));p.freeze();const before=strategyFingerprint(p),historical=loadAttacks(protocol,c.id),attackBefore=historical.fingerprint();
 for(const output of ['average','current']as Output[]){const r=rows.find((r:any)=>r.output===output);assert.ok(r);if(r.status!=='evaluated'){checks.push({slot,output,status:'not-measured',originalStatus:r.status});continue;}assert.equal(before,r.checkpointFingerprint);assert.equal(attackBefore,r.historicalAttackFingerprint);let detail:any;
  if(c.evaluationKind==='finite'){const ev=evaluateFinite(c.fixture,p.reader(output));assert.deepEqual(ev,r.evaluation);assert.deepEqual(ev,read(join(directory,output,'finite-evaluation.json')));detail={completeFiniteOracleReplay:true,worlds:ev.worlds,publicNodes:ev.nodes};}
  else{const n=256,stride=2*c.position.stacks.length+5-compiled.model.board.length,cards=readFileSync(join(protocol,c.cardsFile)).subarray(0,n*stride),tapes=readFileSync(join(protocol,c.tapeFile)).subarray(0,n*MAX_STEPS*8),tickets=c.ticketFile?read(join(protocol,c.ticketFile)):undefined,ev=evaluate(compiled,p.reader(output),cards,tapes,n,historical.attacks,tickets);assert.ok(readFileSync(join(directory,output,'held-out-payoffs.f64')).subarray(0,ev.raw.length).equals(ev.raw),'Uncached payoff mismatch');detail={rows:n,payoffBytes:ev.raw.length};}
  assert.equal(strategyFingerprint(p),before);assert.equal(historical.fingerprint(),attackBefore);checks.push({slot,id:c.id,enumerate:c.enumerate,rootMode:c.rootMode,representation:c.representation,output,status:'passed',...detail,strategyFingerprint:before,uncached:true,zeroTrainingUpdates:true,menuArchiveShaChecked:c.allocation==='deferred',menuMapRestored:false});
 }
}else for(const r of rows)checks.push({slot,output:r.output,status:'not-measured',originalStatus:r.status});
writeFileSync(join(out,'report.json'),JSON.stringify({checks,boundary:'Numeric frozen lookup only, no training or sampler resume. Menu compressed bytes hash checked separately, full menu fingerprint not reconstructed. Sampled256row byte replay or complete finite oracle re-evaluation; neither is a broad equilibrium certificate.'},null,2));console.log(JSON.stringify({slot,checks:checks.map(c=>({output:c.output,status:c.status}))}));
