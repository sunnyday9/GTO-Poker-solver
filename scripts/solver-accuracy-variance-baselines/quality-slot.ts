import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {GeneralSolver} from '../../src/solver/general-solver';
import {card} from '../../src/solver/cards';
import {ContextProfile} from '../solver-accuracy-public-context/profile';
import {restoreReader} from '../solver-accuracy-public-context/restore';
import {CachedReader} from '../solver-accuracy-public-context/cached-reader';
import {FoldProfile} from './profiles';
import {evaluate,confidence} from './evaluate';
const protocol=resolve(process.argv[2]),slot=Number(process.argv[3]),out=resolve(process.argv[4]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),m=read(join(protocol,'manifest.json')),c=read(join(protocol,'cases.json'))[slot];for(const [p,h]of Object.entries(m.sourceHashes))assert.equal(sha(join(protocol,'source',p)),h);for(const [p,h]of Object.entries(m.inputs))assert.equal(sha(join(protocol,p)),h);let result:any;
try{
 let compiled:any,profile:any,diagnostics:any,computeMs:number|null=null,historicalComputeMs:number|null=null,fingerprint:()=>string,fingerprintSchema:string;const components:Record<string,any>={};
 if(c.trainingKind==='frozen-reference'){
  assert.deepEqual(c.position,c.referenceCase.position);const loaded=restoreReader(c.referenceCase,join(protocol,c.profileDirectory));compiled=loaded.compiled;profile=loaded.reader;diagnostics=loaded.result.diagnostics;historicalComputeMs=loaded.result.computeMs;fingerprint=loaded.fingerprint;fingerprintSchema='parent-components';
 }else{
  const started=performance.now(),deadline=started+c.maxMs;compiled=compileGeneralPosition(c.position);
  if(c.method==='reference-v9')profile=new GeneralSolver(compiled.model,compiled.priors,{seed:c.seed,maxMs:Math.max(1,Math.floor(deadline-performance.now())),maxUpdates:c.maxUpdates,maxInformationSets:250000},compiled.valuation);
  else if(c.method==='reference-context')profile=new ContextProfile(compiled,c.seed,deadline,c.maxUpdates);
  else profile=new FoldProfile(compiled,c.seed,deadline,c.maxUpdates,c.method.startsWith('exact')?'exact':'context',true,c.method.endsWith('cv'));
  while(profile.step()){}computeMs=performance.now()-started;diagnostics=structuredClone(profile.diagnostics());components.trainer=Reflect.get(profile,'trainer');if(profile instanceof FoldProfile)components.baselines=profile.bank;fingerprint=()=>createHash('sha256').update(JSON.stringify(Object.fromEntries(Object.entries(components).map(([k,t])=>[k,t.checkpoint()])))).digest('hex');fingerprintSchema='quality-components';for(const [name,t]of Object.entries(components))writeFileSync(join(out,name+'-checkpoint.json.gz'),gzipSync(JSON.stringify(t.checkpoint())));
 }
 const before=fingerprint!(),cache=new CachedReader(profile),tickets=c.ticketFile?read(join(protocol,c.ticketFile)):undefined,ev=evaluate(compiled,cache,readFileSync(join(protocol,c.cardsFile)),readFileSync(join(protocol,c.tapeFile)),c.samples,tickets),span=c.position.objective==='chip-ev'?c.position.stacks.reduce((a:number,b:number)=>a+b,0):c.position.payouts[0],scale=c.position.objective==='chip-ev'?compiled.pot:c.position.payouts.reduce((a:number,b:number)=>a+b,0),attacks=[];
 for(let p=0;p<ev.gains.length;p++)for(let d=0;d<ev.deviations.length;d++)attacks.push({player:p,deviation:ev.deviations[d],...confidence(ev.gains[p][d],2*span,m.families[c.phase].perBoundDelta)});assert.equal(fingerprint!(),before);writeFileSync(join(out,'held-out-payoffs.f64'),ev.raw);const actions=typeof profile.rootActions==='function'?profile.rootActions():profile.base.rootActions(),rows=compiled.priors[compiled.model.actor].map((h:any)=>{const o={player:compiled.model.actor,own:h.cards,board:compiled.model.board.map(card),history:compiled.model.data.history,actions,betting:compiled.model.data},r=profile.policyAtPublic?profile.policyAtPublic(o):profile.policyAt(o.player,o.own,o.board,o.history,o.actions);return{cards:h.cards,weight:h.weight,...r};});writeFileSync(join(out,'root.json'),JSON.stringify(rows));
 result={id:c.id,method:c.method,phase:c.phase,seed:c.seed,budgetKind:c.budgetKind,trainingKind:c.trainingKind,status:'evaluated',grade:null,diagnostics,computeMs,historicalComputeMs,profileFingerprint:before,fingerprintSchema,frozenProfileVerified:true,attacks,scale,payoffSpan:span,heldOutSamples:c.samples,onPolicyCoverage:ev.coverage,continuationCoverage:ev.continuationCoverage,maxEvaluationDepth:ev.maxDepth,baselineValues:ev.values,cache:{hits:cache.hits,misses:cache.misses,clears:cache.clears},weightedJoint:!!tickets,boundary:'Actual full canonical game evaluation; chip-fold integration occurs only during target training. Historical references explicitly separate from fresh cold training. Four fixed deviations give nominal lower bounds only; no undetected-attack or repeated-resolution pass.'};
}catch(e){result={id:c.id,method:c.method,phase:c.phase,seed:c.seed,budgetKind:c.budgetKind,trainingKind:c.trainingKind,status:'execution-failure',grade:null,error:String(e),stack:(e as Error).stack};process.exitCode=1;}
result.manifestSha256=sha(join(protocol,'manifest.json'));writeFileSync(join(out,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({slot,id:c.id,method:c.method,phase:c.phase,status:result.status,error:result.error}));
