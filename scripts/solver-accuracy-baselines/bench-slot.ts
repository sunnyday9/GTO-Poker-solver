import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {GeneralSolver} from '../../src/solver/general-solver';
import {card} from '../../src/solver/cards';
import {evaluateRiver} from '../solver-accuracy-rules-replay/reference';
import {BaselineProfile} from './profile';
const protocol=resolve(process.argv[2]),slot=Number(process.argv[3]),out=resolve(process.argv[4]);if(existsSync(out))throw Error('Never overwrite baseline slot');mkdirSync(out,{recursive:true});
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),manifest=read(join(protocol,'manifest.json'));
for(const [p,h]of Object.entries(manifest.sourceHashes))if(sha(join(protocol,'source',p))!==h)throw Error('Frozen baseline source drift '+p);
if(sha(join(protocol,'cases.json'))!==manifest.casesSha256||sha(join(protocol,'probes.json'))!==manifest.probesSha256)throw Error('Frozen baseline inputs drift');
const c=read(join(protocol,'cases.json'))[slot],probes=read(join(protocol,'probes.json')).find((p:any)=>p.id===c.id);let result:any;const started=performance.now(),deadline=started+c.maxMs;
try{
 const compiled=compileGeneralPosition(c.position),budget={seed:c.seed,maxMs:Math.max(1,Math.floor(deadline-performance.now())),maxUpdates:c.maxUpdates,maxInformationSets:250000};
 const profile=c.method==='v6'?new GeneralSolver(compiled.model,compiled.priors,budget,compiled.valuation):new BaselineProfile(compiled,c.method,{...budget,maxPredictions:8192,predictionClip:c.position.objective==='chip-ev'?c.position.stacks.reduce((a:number,b:number)=>a+b,0):c.position.payouts.reduce((a:number,b:number)=>a+b,0)}),setupMs=performance.now()-started;
 while(performance.now()<deadline&&profile.step()){}const computeMs=performance.now()-started,diagnostics=structuredClone(profile.diagnostics());
 if(c.fixture){const f=c.fixture,evaluation=evaluateRiver(f,(s,h,a)=>profile.policyAt(s.actor,h.cards.map(card),f.board.map(card),s.history,a).frequencies,250000),scale=f.objective==='chip-ev'?evaluation.rootPot:f.payouts.reduce((a:number,b:number)=>a+b,0);result={id:c.id,method:c.method,budgetKind:c.budgetKind,maxMs:c.maxMs,maxUpdates:c.maxUpdates,status:'evaluated',grade:evaluation.gains.every(v=>v<=.01*scale),scale,evaluation,setupMs,computeMs,diagnostics};}
 else{
  const counts:Record<string,{total:number;covered:number}>={};for(const o of probes.observations){const key=o.path+':board'+o.board.length,r=counts[key]??{total:0,covered:0};r.total++;r.covered+=Number(profile.policyAt(o.player,o.own,o.board,o.history,o.actions).covered);counts[key]=r;}
  result={id:c.id,method:c.method,budgetKind:c.budgetKind,maxMs:c.maxMs,maxUpdates:c.maxUpdates,status:'execution-only',grade:null,setupMs,computeMs,diagnostics,probeCoverage:counts,probeBoundary:probes.boundary};
 }
 writeFileSync(join(out,'root.json'),JSON.stringify(profile.rootPolicies()));if(profile instanceof BaselineProfile)writeFileSync(join(out,'checkpoint.json'),JSON.stringify(profile.checkpoint()));result.memory=process.memoryUsage();
}catch(error){result={id:c.id,method:c.method,budgetKind:c.budgetKind,maxMs:c.maxMs,status:'execution-failure',grade:null,error:String(error),stack:(error as Error).stack};}
result.elapsedMs=performance.now()-started;result.manifestSha256=sha(join(protocol,'manifest.json'));writeFileSync(join(out,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));if(result.status==='execution-failure')process.exitCode=1;
