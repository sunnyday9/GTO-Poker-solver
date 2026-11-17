import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {card} from '../../src/solver/cards';
import {evaluateRiver,root as referenceRoot,type Fixture} from './reference';
const protocol=resolve(process.argv[2]),out=resolve(process.argv[3]);mkdirSync(out,{recursive:true});if(existsSync(join(out,'report.json')))throw Error('Never overwrite results');
const sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),manifest=read(join(protocol,'manifest.json'));
for(const[p,h]of Object.entries(manifest.sourceHashes))if(sha(join(protocol,'source',p))!==h)throw Error('Candidate source drift '+p);
if(sha(join(protocol,'cases.json'))!==manifest.casesSha256)throw Error('Case drift');
const old=read(join(manifest.baseline,'manifest.json'));if(sha(join(manifest.baseline,'manifest.json'))!==manifest.baselineManifestSha256)throw Error('Baseline manifest drift');
for(const[p,h]of Object.entries(old.sourceHashes))if(sha(join(manifest.baseline,'source',p))!==h)throw Error('Baseline source drift');
const {GeneralSolver:Baseline}=await import(pathToFileURL(join(manifest.baseline,'source/src/solver/general-solver.ts')).href),cases:Fixture[]=read(join(protocol,'cases.json')),results:any[]=[];
for(let index=0;index<cases.length;index++)for(let si=0;si<manifest.seeds.length;si++)for(const engine of ((index+si)%2?['candidate','baseline']:['baseline','candidate'])){
 const f=cases[index],seed=manifest.seeds[si],id=`${f.id}-${engine}-${seed}`,start=performance.now();let result:any;
 try{
  const position={street:'river' as const,stacks:f.stacks,button:f.button,smallBlind:f.smallBlind,bigBlind:f.bigBlind,ante:f.ante,board:f.board,actions:f.prefix,ranges:f.ranges.map(r=>r.map(h=>h.cards.join('')+':'+h.weight).join(',')),objective:f.objective,payouts:f.payouts},c=compileGeneralPosition(position),r=referenceRoot(f),d=c.model.data;
  if(JSON.stringify([r.actor,r.history,r.left,r.paid,r.bets,r.current,r.raise])!==JSON.stringify([d.actor,d.history,d.remaining,d.committed,d.roundBets,d.currentBet,d.lastFullRaise]))throw Error('Independent public state mismatch');
  const Solver=engine==='candidate'?GeneralSolver:Baseline,solver=new Solver(c.model,c.priors,{seed,maxMs:manifest.maxMs,maxUpdates:manifest.maxUpdates,maxInformationSets:manifest.maxInformationSets},c.valuation);
  while(solver.step()){}const trainingMs=performance.now()-start,diagnostics=solver.diagnostics(),evaluating=performance.now(),profile=new Map<string,any>();
  const evaluation=evaluateRiver(f,(state,hand,actions)=>{const key=JSON.stringify([state.actor,hand.cards,state.history]);let row=profile.get(key);if(!row){row={actor:state.actor,cards:hand.cards,board:f.board,history:state.history,...solver.policyAt(state.actor,hand.cards.map(card),f.board.map(card),state.history,actions)};profile.set(key,row);}return row.frequencies;},manifest.referenceMaximumNodes),gateScale=f.objective==='chip-ev'?evaluation.rootPot:f.payouts.reduce((a,b)=>a+b,0);
  result={id,caseId:f.id,engine,seed,status:'evaluated',diagnostics,trainingMs,evaluationMs:performance.now()-evaluating,evaluation,gateScale,grade:evaluation.gains.every(v=>v<=.01*gateScale),queriedRows:profile.size,untrainedRows:[...profile.values()].filter(r=>!r.covered).length,memory:process.memoryUsage(),profile:[...profile.values()]};
 }catch(error){result={id,caseId:f.id,engine,seed,status:'execution-failure',grade:null,error:String(error),stack:(error as Error).stack};}
 result.elapsedMs=performance.now()-start;results.push(result);const p=join(out,id+'.json');if(existsSync(p))throw Error('Never overwrite row');writeFileSync(p,JSON.stringify(result,null,2));console.log(JSON.stringify({id,status:result.status,grade:result.grade,gains:result.evaluation?.gains,updates:result.diagnostics?.updates,error:result.error}));
}
writeFileSync(join(out,'report.json'),JSON.stringify({manifestSha256:sha(join(protocol,'manifest.json')),expected:cases.length*manifest.seeds.length*2,results:results.map(({profile,...r})=>r),boundary:manifest.boundary},null,2));
