import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {ExactMenu} from './exact';
import {DiagnosticFamily,type PolicyFamily} from '../solver-accuracy-policy-continuations/policies';
import {WitnessFamily} from '../solver-accuracy-policy-continuations/witness-family';
import {CompactProfile} from '../solver-accuracy-policy-continuations/profile';
import {compileFixture} from '../solver-accuracy-continuations/finite-training';
import {evaluateRiver,type ContinuationRestriction} from '../solver-accuracy-policy-continuations/restricted-reference';
import {GeneralSolver} from '../../src/solver/general-solver';
import {card} from '../../src/solver/cards';
import {ContinuationDeadline} from '../solver-accuracy-policy-continuations/continuation';
import {ResourceLimitError} from '../../src/solver/cfr';
const protocol=resolve(process.argv[2]),slot=Number(process.argv[3]),out=resolve(process.argv[4]);if(existsSync(out))throw Error('Never overwrite exact benchmark');mkdirSync(out,{recursive:true});
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),manifest=read(join(protocol,'manifest.json'));
for(const [p,h]of Object.entries(manifest.sourceHashes))if(sha(join(protocol,'source',p))!==h)throw Error('Frozen exact source drift '+p);
if(sha(join(protocol,'cases.json'))!==manifest.casesSha256)throw Error('Frozen exact cases drift');
const c=read(join(protocol,'cases.json'))[slot];if(!c)throw Error('Unknown exact benchmark slot');
let family:PolicyFamily=new DiagnosticFamily('stochastic',821);
if(c.library==='saved-six'){
 const tables=c.witnesses.map((w:{path:string;sha256:string})=>{if(sha(join(protocol,w.path))!==w.sha256)throw Error('Saved witness drift');return read(join(protocol,w.path));});
 family=new WitnessFamily(c.fixture,family,tables);if(family.id!==c.familyId)throw Error('Reconstructed library identity mismatch');
}
const f=c.fixture,started=performance.now(),deadline=started+c.maxMs;let result:any;
try{
 let policy:(player:number,own:readonly number[],board:readonly number[],history:readonly string[],actions:readonly string[])=>readonly number[],diagnostics:any,setupMs:number,phase='update-budget';
 if(c.method==='exact'){
  const profile=new ExactMenu(f,family,1,{deadline});setupMs=performance.now()-started;
  try{while(profile.iterations<c.maxUpdates)profile.step();}catch(e){if(e instanceof ContinuationDeadline)phase='time-budget';else if(e instanceof ResourceLimitError)phase='resource-limit';else throw e;}
  diagnostics={...profile.diagnostics(),phase};policy=(p,h,b,t,a)=>profile.policy(p,h,b,t,a);
  writeFileSync(join(out,'checkpoint.json'),JSON.stringify(profile.checkpoint()));
 }else{
  const compiled=compileFixture(f),budget={seed:c.seed,maxMs:Math.max(1,Math.floor(deadline-performance.now())),maxUpdates:c.maxUpdates,maxInformationSets:250000};
  const profile=c.method==='v6'?new GeneralSolver(compiled.model,compiled.priors,budget,compiled.valuation):new CompactProfile(compiled,c.method==='sampled'?'stochastic':'uncut',budget,1,family);setupMs=performance.now()-started;
  while(performance.now()<deadline&&profile.step()){}diagnostics=profile.diagnostics();if(performance.now()>=deadline)diagnostics={...diagnostics,phase:'time-budget'};
  policy=(p,h,b,t,a)=>profile.policyAt(p,h,b,t,a).frequencies;
 }
 const trainingMs=performance.now()-started;
 const restriction:ContinuationRestriction|undefined=['exact','sampled'].includes(c.method)?{cutoff:1,options:()=>family.options,policy:(player,option,s,h,actions)=>family.probabilities(option,{player,own:h.cards.map(card),board:f.board.map(card),history:s.history,actions,remaining:s.left,committed:s.paid,roundBets:s.bets,folded:s.folded,currentBet:s.current,bigBlind:f.bigBlind,button:f.button})}:undefined;
 const evaluation=evaluateRiver(f,(s,h,a)=>[...policy(s.actor,h.cards.map(card),f.board.map(card),s.history,a)],250000,restriction),scale=f.objective==='chip-ev'?evaluation.rootPot:f.payouts.reduce((a:number,b:number)=>a+b,0);
 const {responses,...values}=evaluation;writeFileSync(join(out,'responses.json'),JSON.stringify(responses));
 result={id:c.id,method:c.method,library:c.library,maxMs:c.maxMs,status:'evaluated',grade:evaluation.gains.every(v=>v<=.01*scale),scale,setupMs,trainingMs,evaluation:values,diagnostics,memory:process.memoryUsage()};
}catch(error){result={id:c.id,method:c.method,library:c.library,maxMs:c.maxMs,status:'execution-failure',grade:null,error:String(error),stack:(error as Error).stack};}
result.elapsedMs=performance.now()-started;result.manifestSha256=sha(join(protocol,'manifest.json'));writeFileSync(join(out,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));if(result.status==='execution-failure')process.exitCode=1;
