import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,resolve} from 'node:path';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {Deal,HoldemState} from '../../src/solver/holdem';
import {solverFingerprint} from '../solver-accuracy-dense-worlds/observe';
const protocol=resolve(process.argv[2]),index=Number(process.argv[3]),out=resolve(process.argv[4]);
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const m=read(join(protocol,'manifest.json')),cases=read(join(protocol,'cases.json')),c=cases[index];assert.ok(c);
for(const[p,h]of Object.entries(m.sourceHashes)){assert.equal(sha(p),h);assert.equal(sha(join(protocol,'source',p)),h);}for(const[p,h]of Object.entries(m.inputs))assert.equal(sha(join(protocol,p)),h);
const settle=HoldemState.prototype.settle,chipReturns=HoldemState.prototype.returns,rank=Deal.prototype.rank;
function run(instrumented:boolean){
 const request=structuredClone(c.position),context=JSON.stringify(request),compiled=compileGeneralPosition(request),budget={seed:m.seed,maxMs:m.maxMs,maxUpdates:m.maxUpdates,maxInformationSets:m.maxInformationSets};
 const solver=new GeneralSolver(compiled.model,compiled.priors,budget,compiled.valuation);assert.ok(!Reflect.get(solver,'vector'));
 const stats={settleCalls:0,settleInstanceHits:0,settleInclusiveMs:0,settleTrackingMs:0,rankCalls:0,rankInstanceHits:0,rankInclusiveMs:0,rankTrackingMs:0,rankSignatureHits:0,rankSignatureCapMisses:0,rankSignatureBytes:0,returnCalls:0,returnInclusiveMs:0,terminalSignatureQueries:0,terminalSignatureHits:0,terminalSignatureCapMisses:0,terminalSignatureBytes:0,stackQueries:0,stackHits:0,stackCapMisses:0,stackSignatureBytes:0};
 const terminalKeys=new Set<string>(),stackKeys=new Set<string>(),rankKeys=new Set<string>();
 const observe=(set:Set<string>,key:string,kind:'terminal'|'stack')=>{
  if(kind==='terminal')stats.terminalSignatureQueries++;else stats.stackQueries++;
  if(set.has(key)){if(kind==='terminal')stats.terminalSignatureHits++;else stats.stackHits++;return;}
  if(set.size>=m.signatureCap){if(kind==='terminal')stats.terminalSignatureCapMisses++;else stats.stackCapMisses++;return;}
  set.add(key);if(kind==='terminal')stats.terminalSignatureBytes+=Buffer.byteLength(key);else stats.stackSignatureBytes+=Buffer.byteLength(key);
 };
 const timedReturn=(call:()=>readonly number[])=>{const start=performance.now();stats.returnCalls++;try{return call();}finally{stats.returnInclusiveMs+=performance.now()-start;}};
 if(instrumented){
  HoldemState.prototype.settle=function(){
   stats.settleCalls++;if(Reflect.get(this,'settlementCache'))stats.settleInstanceHits++;
   // Full physical world and all terminal public data, scoped to this run's
   // immutable request. This is observation only, never a payoff lookup.
   let tracking=performance.now();observe(terminalKeys,JSON.stringify([this.initialPot,this.deal.holes,this.deal.board,this.data]),'terminal');stats.settleTrackingMs+=performance.now()-tracking;
   const start=performance.now();let result:ReturnType<typeof settle>;
   try{result=settle.call(this);}finally{stats.settleInclusiveMs+=performance.now()-start;}
   tracking=performance.now();observe(stackKeys,JSON.stringify([result.stacks,result.knockouts]),'stack');stats.settleTrackingMs+=performance.now()-tracking;return result;
  };
  Deal.prototype.rank=function(player:number){
   stats.rankCalls++;if((Reflect.get(this,'ranks')as Map<number,number>).has(player))stats.rankInstanceHits++;
   const tracking=performance.now(),key=JSON.stringify([...this.holes[player],...this.board].sort((a,b)=>a-b));
   if(rankKeys.has(key))stats.rankSignatureHits++;else if(rankKeys.size>=m.signatureCap)stats.rankSignatureCapMisses++;else{rankKeys.add(key);stats.rankSignatureBytes+=Buffer.byteLength(key);}
   stats.rankTrackingMs+=performance.now()-tracking;
   const start=performance.now();try{return rank.call(this,player);}finally{stats.rankInclusiveMs+=performance.now()-start;}
  };
  if(compiled.valuation){const original=compiled.valuation.returns;compiled.valuation.returns=state=>timedReturn(()=>original(state));}
  else HoldemState.prototype.returns=function(){return timedReturn(()=>chipReturns.call(this));};
 }
 const start=performance.now();let calls=0,status='running',error:string|undefined;
 try{
  while(Reflect.get(solver,'trainer').episodes<m.successfulEpisodes&&calls<m.maximumStepCalls){calls++;if(!solver.step()){status='stopped';break;}}
  if(status==='running')status=Reflect.get(solver,'trainer').episodes>=m.successfulEpisodes?'target-complete':'step-call-limit';
 }catch(e){status='error';error=String(e);}
 finally{HoldemState.prototype.settle=settle;HoldemState.prototype.returns=chipReturns;Deal.prototype.rank=rank;}
 const elapsedMs=performance.now()-start,fingerprint=solverFingerprint(solver),trainer=Reflect.get(solver,'trainer'),root=solver.rootPolicies(),diagnostics=solver.diagnostics();assert.equal(solverFingerprint(solver),fingerprint);assert.equal(JSON.stringify(request),context);
 return {instrumented,status,error,stepCalls:calls,successfulEpisodes:trainer.episodes,elapsedMs,fingerprint,root,diagnostics,continuationSeen:Reflect.get(solver,'continuationSeen'),continuationUnknown:Reflect.get(solver,'continuationUnknown'),stats:instrumented?{...stats,trackedTerminalSignatures:terminalKeys.size,trackedStackSignatures:stackKeys.size,trackedRankSignatures:rankKeys.size}:null};
}
const control=run(false),profile=run(true);let status='passed',error:string|undefined;
try{assert.equal(profile.status,control.status);assert.equal(profile.stepCalls,control.stepCalls);assert.equal(profile.successfulEpisodes,control.successfulEpisodes);assert.equal(profile.fingerprint,control.fingerprint);assert.deepEqual(profile.root,control.root);assert.equal(profile.continuationSeen,control.continuationSeen);assert.equal(profile.continuationUnknown,control.continuationUnknown);assert.equal(profile.diagnostics.traversal,control.diagnostics.traversal);assert.equal(profile.status,'target-complete');}catch(e){status='failed';error=String(e);}
writeFileSync(join(out,'report.json'),JSON.stringify({status,error,case:index,id:c.id,players:c.position.stacks.length,objective:c.position.objective,protocolSha256:sha(join(protocol,'manifest.json')),control,profile,qualityCasesAdded:0,broadGrade:null,ordinaryPracticeCellsUngraded:64,boundary:'Fixed-work instrumentation only. Nested original-call times overlap and include nested wrapper overhead. Signature counts are capacity-limited observations, never cached payoff use. Elapsed times include instrumentation overhead; no speedup, cold latency, fresh acceptance or strategy-quality claim.'},null,2));console.log(JSON.stringify({case:index,status,controlMs:control.elapsedMs,profileMs:profile.elapsedMs,settleCalls:profile.stats?.settleCalls,returnMs:profile.stats?.returnInclusiveMs,settleMs:profile.stats?.settleInclusiveMs}));if(status!=='passed')process.exitCode=1;
