import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {card} from '../../src/solver/cards';
import {SuitSolver} from './fast-scalar-profile';
import {finalCoverage} from '../solver-accuracy-broad-vectors/final-coverage';
import {evaluateRiver,type Fixture} from '../solver-accuracy-rules-replay/reference';
const protocol=resolve(process.argv[2]),slot=Number(process.argv[3]),out=resolve(process.argv[4]);if(existsSync(out))throw Error('Never overwrite suit benchmark');mkdirSync(out,{recursive:true});
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),manifest=read(join(protocol,'manifest.json'));
for(const[p,h]of Object.entries(manifest.sourceHashes))if(sha(join(protocol,'source',p))!==h)throw Error('Frozen source drift '+p);if(sha(join(protocol,'cases.json'))!==manifest.casesSha256)throw Error('Frozen cases drift');
const c=read(join(protocol,'cases.json'))[slot];if(!c)throw Error('Invalid slot');const {engine}=c;let row:any;const started=performance.now();try{
 const compiled=compileGeneralPosition(c.position),budget={seed:c.seed,maxMs:c.budget?.maxMs??manifest.maxMs,maxUpdates:c.budget?.maxUpdates??manifest.maxUpdates,maxInformationSets:c.budget?.maxInformationSets??manifest.maxInformationSets},solver=engine==='v6'?new GeneralSolver(compiled.model,compiled.priors,budget,compiled.valuation):new SuitSolver(compiled.model,compiled.priors,budget,compiled.valuation,true);while(solver.step()){}
 const trainingMs=performance.now()-started,diagnostics=solver.diagnostics(),root=solver.rootPolicies(),group=solver instanceof SuitSolver?solver.suits.maps.length:1;
 if(c.fixture){const f=c.fixture as Fixture,evaluation=evaluateRiver(f,(s,h,a)=>solver.policyAt(s.actor,h.cards.map(card),f.board.map(card),s.history,a).frequencies,250000),gateScale=f.objective==='chip-ev'?evaluation.rootPot:f.payouts.reduce((a,b)=>a+b,0);row={id:c.id,engine,status:'evaluated',group,diagnostics,trainingMs,evaluation,gateScale,grade:evaluation.gains.every(v=>v<=.01*gateScale),root};}
 else row={id:c.id,engine,status:'execution-only',group,diagnostics,trainingMs,grade:null,root,finalCoverage:finalCoverage(compiled,solver,manifest.coverageSamples,manifest.coverageSeed)};row.memory=process.memoryUsage();
}catch(error){row={id:c.id,engine,status:'execution-failure',grade:null,error:String(error),stack:(error as Error).stack};}
row.elapsedMs=performance.now()-started;row.manifestSha256=sha(join(protocol,'manifest.json'));writeFileSync(join(out,'result.json'),JSON.stringify(row,null,2));console.log(JSON.stringify({...row,root:undefined}));if(row.status==='execution-failure')process.exitCode=1;
