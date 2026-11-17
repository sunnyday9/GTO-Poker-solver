import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {ExactMenu} from './exact';
import {DiagnosticFamily} from '../solver-accuracy-policy-continuations/policies';
import {WitnessFamily} from '../solver-accuracy-policy-continuations/witness-family';
import {evaluateRiver,type ContinuationRestriction} from '../solver-accuracy-policy-continuations/restricted-reference';
import {card} from '../../src/solver/cards';
import {ContinuationDeadline} from '../solver-accuracy-policy-continuations/continuation';
const protocol=resolve(process.argv[2]),slot=Number(process.argv[3]),out=resolve(process.argv[4]);if(existsSync(out))throw Error('Never overwrite exact feedback');mkdirSync(out,{recursive:true});
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),manifest=read(join(protocol,'manifest.json'));
for(const [p,h]of Object.entries(manifest.sourceHashes))if(sha(join(protocol,'source',p))!==h)throw Error('Frozen feedback source drift '+p);
if(sha(join(protocol,'cases.json'))!==manifest.casesSha256)throw Error('Feedback cases drift');const c=read(join(protocol,'cases.json'))[slot];if(!c)throw Error('Unknown feedback slot');
const started=performance.now(),deadline=started+c.maxMs,f=c.fixture,rounds:any[]=[];let result:any;
try{
 let family=new WitnessFamily(f,new DiagnosticFamily('stochastic',821)),last:ExactMenu|undefined;
 for(let round=0;round<manifest.rounds;round++){
  const begin=performance.now(),sliceDeadline=begin+(deadline-begin)/(manifest.rounds-round);let profile:ExactMenu;
  try{profile=new ExactMenu(f,family,1,{deadline:sliceDeadline});}catch(e){if(e instanceof ContinuationDeadline){rounds.push({round,status:'setup-time-budget',elapsedMs:performance.now()-begin});break;}throw e;}
  const setupMs=performance.now()-begin;
  try{while(profile.iterations<c.maxUpdates)profile.step();}catch(e){if(!(e instanceof ContinuationDeadline))throw e;}
  last=profile;const trainingMs=performance.now()-begin;
  const restriction:ContinuationRestriction={cutoff:1,options:()=>family.options,policy:(player,option,s,h,actions)=>family.probabilities(option,{player,own:h.cards.map(card),board:f.board.map(card),history:s.history,actions,remaining:s.left,committed:s.paid,roundBets:s.bets,folded:s.folded,currentBet:s.current,bigBlind:f.bigBlind,button:f.button})};
  const evaluation=evaluateRiver(f,(s,h,a)=>profile.policy(s.actor,h.cards.map(card),f.board.map(card),s.history,a),250000,restriction),scale=f.objective==='chip-ev'?evaluation.rootPot:f.payouts.reduce((a:number,b:number)=>a+b,0),{responses,...values}=evaluation;
  const row={round,status:'evaluated',options:family.options.length,familyId:family.id,setupMs,trainingMs,evaluation:values,scale,grade:values.gains.every(v=>v<=.01*scale),diagnostics:profile.diagnostics(),teacherMs:performance.now()-begin-trainingMs,elapsedFromStartMs:performance.now()-started};rounds.push(row);
  writeFileSync(join(out,'round-'+round+'-responses.json'),JSON.stringify(responses));writeFileSync(join(out,'round-'+round+'-checkpoint.json'),JSON.stringify(profile.checkpoint()));
  if(round+1<manifest.rounds){family=family.add(responses).family;if(performance.now()>=deadline)break;}
 }
 if(!last)throw Error('No completed feedback profile');const final=rounds.filter(r=>r.status==='evaluated').at(-1)!;
 result={id:c.id,method:'exact-feedback-three-rounds',library:'online-exact-response',maxMs:c.maxMs,status:'evaluated',grade:final.grade,scale:final.scale,evaluation:final.evaluation,rounds,memory:process.memoryUsage(),boundary:'Intermediate exact response evaluations and checkpoint writes count against the common cold deadline. Final grading/checkpoint I/O is outside training. Each round resets LCFR; multiplayer convergence and broad blueprint quality are not proved.'};
}catch(error){result={id:c.id,method:'exact-feedback-three-rounds',maxMs:c.maxMs,status:'execution-failure',grade:null,rounds,error:String(error),stack:(error as Error).stack};}
result.elapsedMs=performance.now()-started;result.manifestSha256=sha(join(protocol,'manifest.json'));writeFileSync(join(out,'result.json'),JSON.stringify(result,null,2));console.log(JSON.stringify(result));if(result.status==='execution-failure')process.exitCode=1;
