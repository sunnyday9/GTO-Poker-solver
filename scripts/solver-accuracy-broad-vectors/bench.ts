import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {card} from '../../src/solver/cards';
import {ConditionalProfile} from './holdem-profile';
import {evaluateRiver,type Fixture} from '../solver-accuracy-rules-replay/reference';
const protocol=resolve(process.argv[2]),out=resolve(process.argv[3]);if(existsSync(out))throw Error('Never overwrite development benchmark');mkdirSync(out,{recursive:true});const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),manifest=read(join(protocol,'manifest.json'));
for(const[p,h]of Object.entries(manifest.sourceHashes))if(sha(join(protocol,'source',p))!==h)throw Error('Frozen source drift '+p);if(sha(join(protocol,'cases.json'))!==manifest.casesSha256)throw Error('Frozen cases drift');
const results=[];
for(const c of read(join(protocol,'cases.json'))){const engines=c.engines as string[];for(const engine of engines){let row:any;const started=performance.now();try{
 const compiled=compileGeneralPosition(c.position),solver=engine==='v6'?new GeneralSolver(compiled.model,compiled.priors,{seed:c.seed,maxMs:5000,maxUpdates:100000,maxInformationSets:250000},compiled.valuation):new ConditionalProfile(compiled,{seed:c.seed,maxMs:5000,maxUpdates:100000,maxInformationSets:250000,batch:Number(engine.slice(5)),kernel:true});while(solver.step()){}
 const trainingMs=performance.now()-started,diagnostics=solver.diagnostics(),root=solver.rootPolicies();
 if(c.fixture){const f=c.fixture as Fixture,evaluation=evaluateRiver(f,(s,h,a)=>solver.policyAt(s.actor,h.cards.map(card),f.board.map(card),s.history,a).frequencies,250000),gateScale=f.objective==='chip-ev'?evaluation.rootPot:f.payouts.reduce((a,b)=>a+b,0);row={id:c.id,engine,status:'evaluated',diagnostics,trainingMs,evaluation,gateScale,grade:evaluation.gains.every(v=>v<=.01*gateScale),root};}
 else row={id:c.id,engine,status:'execution-only',diagnostics,trainingMs,grade:null,root};
 row.memory=process.memoryUsage();
 }catch(error){row={id:c.id,engine,status:'execution-failure',grade:null,error:String(error),stack:(error as Error).stack};}
 row.elapsedMs=performance.now()-started;results.push(row);writeFileSync(join(out,c.id+'-'+engine+'.json'),JSON.stringify(row,null,2));console.log(JSON.stringify({id:c.id,engine,status:row.status,phase:row.diagnostics?.phase,updates:row.diagnostics?.updates,infosets:row.diagnostics?.informationSets,rootCovered:row.diagnostics?.rootCovered,rootTotal:row.diagnostics?.rootTotal,grade:row.grade,gains:row.evaluation?.gains,error:row.error}));
}}
writeFileSync(join(out,'report.json'),JSON.stringify({manifestSha256:sha(join(protocol,'manifest.json')),expected:read(join(protocol,'cases.json')).reduce((s:number,c:any)=>s+c.engines.length,0),results:results.map(({root,...r})=>r),boundary:manifest.boundary},null,2));if(results.some(r=>r.status==='execution-failure'))process.exitCode=1;
