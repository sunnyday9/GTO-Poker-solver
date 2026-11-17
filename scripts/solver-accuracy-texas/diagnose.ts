import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {card} from '../../src/solver/cards';
import {evaluateRiver,type Fixture} from '../solver-accuracy-next/river-reference';
import {externalCfrIteration} from '../../src/solver/external-cfr';
const out=resolve(process.argv[2]),maxUpdates=Number(process.argv[3]??10000),maxMs=Number(process.argv[4]??120000),variant=process.argv[5]??'current';
if(existsSync(out))throw Error('Never overwrite diagnosis');mkdirSync(out,{recursive:true});
const sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
const cases=JSON.parse(readFileSync('output/solver-accuracy-next/broader-v2/cases.json','utf8')).filter((c:any)=>['river-6way-chip-ev','river-6way-icm','river-9way-chip-ev'].includes(c.fixture?.id));
const baselinePath=resolve('output/solver-accuracy-texas/baseline-v1'),usesBaseline=['baseline','balanced','external'].includes(variant),Solver=usesBaseline?(await import(pathToFileURL(join(baselinePath,'source/src/solver/general-solver.ts')).href)).GeneralSolver:GeneralSolver;
writeFileSync(join(out,'protocol.json'),JSON.stringify({frozenAt:new Date().toISOString(),variant,maxUpdates,maxMs,cases,seed:31019,baselineManifestSha256:usesBaseline?sha(join(baselinePath,'manifest.json')):null,gates:{chip:'1% root pot',icm:'1% total payout'},sourceHashes:Object.fromEntries(['scripts/solver-accuracy-texas/diagnose.ts','src/solver/general-solver.ts','src/solver/outcome-cfr.ts','src/solver/chance-cfr.ts','src/solver/external-cfr.ts','src/solver/holdem.ts','scripts/solver-accuracy-next/river-reference.ts','scripts/independent-multiway-evaluation/reference.ts'].map(p=>[p,sha(p)]))},null,2));
const results=[];
for(const c of cases){const f:Fixture=c.fixture,start=performance.now();let result:any;
try{const position={street:'river' as const,stacks:f.stacks,button:f.button,smallBlind:f.smallBlind,bigBlind:f.bigBlind,ante:f.ante,board:f.board,actions:f.prefix,ranges:f.ranges.map(r=>r.map(h=>h.cards.join('')+':'+h.weight).join(',')),objective:f.objective,payouts:f.payouts},compiled=compileGeneralPosition(position),solver=new Solver(compiled.model,compiled.priors,{seed:31019,maxMs,maxUpdates,maxInformationSets:250000},compiled.valuation);
if(variant==='external'){const t=(solver as any).trainer;t.episode=(root:any,target:number,importance:number,_opponent:any,_integrate:any,weight:number)=>externalCfrIteration(t,root,target,importance,4096,weight);}
const balancedReplay=['balanced','external'].includes(variant);if(balancedReplay&&compiled.priors.some(r=>r.length!==1))throw Error('Scheduling ablation replay requires the frozen singleton controls');
while(true){if(balancedReplay){const s=solver as any,others=s.targets.filter((p:number)=>p!==compiled.model.actor),slot=s.trainer.episodes%(others.length+1);s.attempts=slot===0?0:1;if(slot)s.otherTurns=slot-1;}if(!solver.step())break;}
const trainingMs=performance.now()-start,diagnostics=solver.diagnostics(),evaluation=evaluateRiver(f,(s,h,a)=>solver.policyAt(s.actor,h.cards.map(card),f.board.map(card),s.history,a).frequencies,25000),scale=f.objective==='chip-ev'?evaluation.rootPot:f.payouts.reduce((a,b)=>a+b,0);
const trainer=(solver as any).trainer;result={id:f.id,variant,status:'evaluated',diagnostics,trainingMs,evaluation,grade:evaluation.gains.every(v=>v<=.01*scale),gateScale:scale,visitsByPlayer:f.stacks.map((_,p)=>[...trainer.nodes.entries()].filter(([k]:any)=>JSON.parse(k)[0]===p).reduce((s:number,[,n]:any)=>s+n.visits,0)),memory:process.memoryUsage()};
}catch(error){result={id:f.id,status:'execution-failure',error:String(error),stack:(error as Error).stack,grade:null};}
results.push(result);writeFileSync(join(out,f.id+'.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));}
writeFileSync(join(out,'report.json'),JSON.stringify({variant,results,boundary:'Exposed development games; independent exact finite-game gains, not broad multiplayer certification.'},null,2));
if(results.some(r=>r.grade===false||r.status==='execution-failure'))process.exitCode=2;
