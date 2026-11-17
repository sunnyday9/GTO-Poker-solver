import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
const protocol=resolve(process.argv[2]),output=resolve(process.argv[3]);
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8'));
const sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
const manifest=read(join(protocol,'manifest.json'));
for(const [p,h]of Object.entries(manifest.sourceHashes))if(sha(join(protocol,'source',p))!==h)throw Error('Source drift '+p);
for(const [p,h]of Object.entries(manifest.referenceHashes))if(sha(join(protocol,'reference',p))!==h)throw Error('Evaluator drift '+p);
if(sha(join(protocol,'cases.json'))!==manifest.casesSha256)throw Error('Case drift');
const {GeneralSolver}=await import(pathToFileURL(join(protocol,'source/src/solver/general-solver.ts')).href);
const {generalValuation}=await import(pathToFileURL(join(protocol,'source/src/solver/general-position.ts')).href);
const {card}=await import(pathToFileURL(join(protocol,'source/src/solver/cards.ts')).href);
const {evaluate,observation,combo}=await import(pathToFileURL(join(protocol,'reference/scripts/texas-benchmark/finite.ts')).href);
const cases=read(join(protocol,'cases.json')),results:any[]=[],games=new Map<string,any>();
mkdirSync(join(output,'rows'),{recursive:true});
const save=(p:string,v:unknown)=>{const path=join(output,p);if(existsSync(path))throw Error('Never overwrite '+path);writeFileSync(path,JSON.stringify(v,null,2)+'\n');};
for(const slot of manifest.slots){
 const c=cases.find((c:any)=>c.id===slot.caseId),identity=slot.id,start=performance.now();let result:any;
 try{
  const memoryBefore=process.memoryUsage(),cpuBefore=process.cpuUsage();
  const solver=new GeneralSolver(c.model,c.priors.map((r:any[])=>r.map(h=>({...h,cards:h.cards.map(card)}))),slot.budget,generalValuation(c.model,c.position.objective,c.position.payouts));
  const setupMs=performance.now()-start,trainingStart=performance.now();while(solver.step()){}
  const trainingMs=performance.now()-trainingStart,diagnostics=solver.diagnostics(),storage=(solver as any).vector?.storage,memoryAfterTraining=process.memoryUsage(),cpuTraining=process.cpuUsage(cpuBefore);
  let game=games.get(c.id);if(!game){game={pot:4,behind:1,bigBlind:2,ranges:c.priors,root:{board:c.position.board,actor:1,paid:[0,0],round:[0,0],pending:[true,true],lastRaise:2,history:c.model.data.history,folded:null,terminal:false}};games.set(c.id,game);}
  const observed=new Map<string,any>(),evaluationStart=performance.now();
  const evaluation=evaluate(game,(s:any,h:any,legal:string[])=>{const key=observation(s)+'|'+s.actor+'|'+combo(h.cards);let r=observed.get(key);if(!r){r={player:s.actor,cards:h.cards,board:s.board,history:s.history,...solver.policyAt(s.actor,h.cards.map(card),s.board.map(card),s.history,legal)};observed.set(key,r);}return r.frequencies;},{maxWorlds:manifest.maxWorlds});
  const evaluationMs=performance.now()-evaluationStart,profile=[...observed.values()],bytes=gzipSync(Buffer.from(JSON.stringify(profile)));
  const path=join(output,`rows/${identity}.policy.json.gz`);if(existsSync(path))throw Error('Never overwrite policy');writeFileSync(path,bytes);
  result={identity,slot,status:'evaluated',setupMs,trainingMs,evaluationMs,diagnostics,storage,evaluation,grade:evaluation.normalizedGains.every((v:number)=>v<=manifest.maxGainFractionPot),queriedInformationSets:profile.length,uniformUntrainedRows:profile.filter(r=>!r.covered).length,policySha256:sha(path),memoryBefore,memoryAfterTraining,memoryAfterEvaluation:process.memoryUsage(),maxRssKiB:process.resourceUsage().maxRSS,cpuTraining};
 }catch(error){result={identity,slot,status:'execution-failure',grade:null,error:String(error),stack:(error as Error).stack};}
 result.wallMs=performance.now()-start;results.push(result);save(`rows/${identity}.json`,result);
 console.log(JSON.stringify({identity,status:result.status,grade:result.grade,updates:result.diagnostics?.updates,traversal:result.diagnostics?.traversal,gains:result.evaluation?.normalizedGains,error:result.error}));
}
save('report.json',{manifestSha256:sha(join(protocol,'manifest.json')),expected:manifest.slots.length,results,boundary:manifest.boundary});
