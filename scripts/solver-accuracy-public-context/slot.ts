import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {card} from '../../src/solver/cards';
import {ContextProfile,ContextPriorProfile} from './profile';
import {evaluate,confidence} from './evaluate';
const protocol=resolve(process.argv[2]),slot=Number(process.argv[3]),out=resolve(process.argv[4]);if(existsSync(out))throw Error('Never overwrite context strategy slot');mkdirSync(out,{recursive:true});
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),m=read(join(protocol,'manifest.json')),c=read(join(protocol,'cases.json'))[slot];for(const [p,h]of Object.entries(m.sourceHashes))if(sha(join(protocol,'source',p))!==h)throw Error('Frozen source drift '+p);for(const [p,h]of Object.entries(m.inputs))if(sha(join(protocol,p))!==h)throw Error('Frozen input drift '+p);
let result:any;
try{
 const started=performance.now(),deadline=started+c.maxMs,compiled=compileGeneralPosition(c.position),components:Record<string,any>={};let profile:any,blueprintBefore:string|null=null;
 if(c.method==='v9'){profile=new GeneralSolver(compiled.model,compiled.priors,{seed:c.seed,maxMs:Math.max(1,Math.floor(deadline-performance.now())),maxUpdates:c.maxUpdates,maxInformationSets:250000},compiled.valuation);components.exact=Reflect.get(profile,'trainer');}
 else{
  const bp=new ContextProfile(compiled,c.seed,c.method==='context'?deadline:started+Math.floor(m.priorFraction*c.maxMs),c.method==='context'?c.maxUpdates:Math.floor(m.priorFraction*c.maxUpdates));components.context=bp.trainer;
  if(c.method==='context')profile=bp;
  else{while(bp.step()){}blueprintBefore=createHash('sha256').update(JSON.stringify(bp.trainer.checkpoint())).digest('hex');profile=new ContextPriorProfile(compiled,bp,c.seed^0x3c6ef372,deadline,Math.max(1,c.maxUpdates-bp.trainer.episodes));components.exact=Reflect.get(profile.exact,'trainer');}
 }
 while(profile.step()){}const computeMs=performance.now()-started,diagnostics=structuredClone(profile.diagnostics()),fingerprint=()=>createHash('sha256').update(JSON.stringify(Object.fromEntries(Object.entries(components).map(([k,t])=>[k,t.checkpoint()])))).digest('hex'),before=fingerprint();
 if(blueprintBefore&&createHash('sha256').update(JSON.stringify(components.context.checkpoint())).digest('hex')!==blueprintBefore)throw Error('Exact phase mutated context blueprint');
 if(Object.values(components).reduce((n,t)=>n+t.episodes,0)>c.maxUpdates)throw Error('Combined update budget exceeded');
 for(const [name,t]of Object.entries(components))writeFileSync(join(out,name+'-checkpoint.json.gz'),gzipSync(JSON.stringify(t.checkpoint())));
 const ev=evaluate(compiled,profile,readFileSync(join(protocol,c.cardsFile)),readFileSync(join(protocol,c.tapeFile)),c.samples),span=c.position.objective==='chip-ev'?c.position.stacks.reduce((a:number,b:number)=>a+b,0):c.position.payouts[0],scale=c.position.objective==='chip-ev'?compiled.pot:c.position.payouts.reduce((a:number,b:number)=>a+b,0),attacks=[];
 for(let p=0;p<ev.gains.length;p++)for(let d=0;d<ev.deviations.length;d++)attacks.push({player:p,deviation:ev.deviations[d],...confidence(ev.gains[p][d],2*span,m.perBoundDelta)});
 if(fingerprint()!==before)throw Error('Evaluation mutated profile');writeFileSync(join(out,'held-out-payoffs.f64'),ev.raw);
 const actions=c.method==='v9'?profile.rootActions():c.method==='context'?profile.base.rootActions():profile.exact.rootActions(),rows=compiled.priors[compiled.model.actor].map(h=>{const o={player:compiled.model.actor,own:h.cards,board:compiled.model.board.map(card),history:compiled.model.data.history,actions,betting:compiled.model.data},r=profile.policyAtPublic?profile.policyAtPublic(o):profile.policyAt(o.player,o.own,o.board,o.history,o.actions);return{cards:h.cards,weight:h.weight,...r};});writeFileSync(join(out,'root.json'),JSON.stringify(rows));
 result={id:c.id,method:c.method,cohort:c.cohort,seed:c.seed,budgetKind:c.budgetKind,maxMs:c.maxMs,computeMs,status:'evaluated',grade:null,diagnostics,componentUpdates:Object.fromEntries(Object.entries(components).map(([k,t])=>[k,t.episodes])),profileFingerprint:before,frozenProfileVerified:true,frozenBlueprintAfterExactVerified:blueprintBefore!==null,scale,payoffSpan:span,heldOutSamples:c.samples,attacks,onPolicyCoverage:ev.coverage,continuationCoverage:ev.continuationCoverage,maxEvaluationDepth:ev.maxDepth,baselineValues:ev.values,boundary:'Frozen profile in original canonical game. Four fixed unilateral deviations give nominal lower bounds only. Context is approximate/imperfect recall; coverage is not quality. No pass or repeated-resolution certificate.'};
}catch(error){result={id:c.id,method:c.method,cohort:c.cohort,seed:c.seed,budgetKind:c.budgetKind,status:'execution-failure',grade:null,error:String(error),stack:(error as Error).stack};process.exitCode=1;}
result.manifestSha256=sha(join(protocol,'manifest.json'));writeFileSync(join(out,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify({slot,id:c.id,method:c.method,status:result.status,grade:null,error:result.error}));
