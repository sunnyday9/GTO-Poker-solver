import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {GeneralSolver} from '../../src/solver/general-solver';
import {card} from '../../src/solver/cards';
import {evaluateRiver} from '../solver-accuracy-rules-replay/reference';
import {positiveGeneral} from './positive-general';
const protocol=resolve(process.argv[2]),slot=Number(process.argv[3]),out=resolve(process.argv[4]);if(existsSync(out))throw Error('Never overwrite positive-proposal slot');mkdirSync(out,{recursive:true});
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),m=read(join(protocol,'manifest.json'));for(const [p,h]of Object.entries(m.sourceHashes))if(sha(join(protocol,'source',p))!==h)throw Error('Frozen positive source drift '+p);if(sha(join(protocol,'cases.json'))!==m.casesSha256||sha(join(protocol,'probes.json'))!==m.probesSha256)throw Error('Frozen positive input drift');const c=read(join(protocol,'cases.json'))[slot],probes=read(join(protocol,'probes.json')).find((p:any)=>p.id===c.id);let result:any;const started=performance.now(),deadline=started+c.maxMs;
try{
 const compiled=compileGeneralPosition(c.position),budget={seed:c.seed,maxMs:Math.max(1,Math.floor(deadline-performance.now())),maxUpdates:c.maxUpdates,maxInformationSets:250000},patched=c.method==='positive'?positiveGeneral(compiled,budget):undefined,profile=patched?.profile??new GeneralSolver(compiled.model,compiled.priors,budget,compiled.valuation),setupMs=performance.now()-started;
 while(performance.now()<deadline&&profile.step()){}const computeMs=performance.now()-started,diagnostics={...profile.diagnostics(),engine:patched?'isolated-v6-positive-outcome-v1':'general-range-dcfr-v6',positiveOutcomeEpisodes:patched?.replacement.calls??0};if(diagnostics.traversal!=='outcome-sampling')throw Error('Intended outcome path was not exercised');
 if(c.fixture){const f=c.fixture,evaluation=evaluateRiver(f,(s,h,a)=>profile.policyAt(s.actor,h.cards.map(card),f.board.map(card),s.history,a).frequencies,250000),scale=f.objective==='chip-ev'?evaluation.rootPot:f.payouts.reduce((a:number,b:number)=>a+b,0);result={id:c.id,method:c.method,maxMs:c.maxMs,status:'evaluated',grade:evaluation.gains.every(v=>v<=.01*scale),scale,evaluation,setupMs,computeMs,diagnostics};}
 else{const counts:Record<string,{total:number;covered:number}>={};for(const o of probes.observations){const key=o.path+':board'+o.board.length,r=counts[key]??{total:0,covered:0};r.total++;r.covered+=Number(profile.policyAt(o.player,o.own,o.board,o.history,o.actions).covered);counts[key]=r;}result={id:c.id,method:c.method,maxMs:c.maxMs,status:'execution-only',grade:null,setupMs,computeMs,diagnostics,probeCoverage:counts};}
 writeFileSync(join(out,'root.json'),JSON.stringify(profile.rootPolicies()));result.memory=process.memoryUsage();
}catch(error){result={id:c.id,method:c.method,maxMs:c.maxMs,status:'execution-failure',grade:null,error:String(error),stack:(error as Error).stack};}
result.elapsedMs=performance.now()-started;result.manifestSha256=sha(join(protocol,'manifest.json'));writeFileSync(join(out,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));if(result.status==='execution-failure')process.exitCode=1;
