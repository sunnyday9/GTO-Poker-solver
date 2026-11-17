import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {GeneralSolver as Candidate} from '../../src/solver/general-solver';
import {generalValuation} from '../../src/solver/general-position';
import {card} from '../../src/solver/cards';
const protocol=resolve(process.argv[2]),output=resolve(process.argv[3]);if(existsSync(join(output,'report.json')))throw Error('Never overwrite results');mkdirSync(output,{recursive:true});mkdirSync(join(output,'rows'),{recursive:true});
const sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),manifest=JSON.parse(readFileSync(join(protocol,'manifest.json'),'utf8'));
for(const[p,h]of Object.entries(manifest.sourceHashes))if(sha(join(protocol,'source',p))!==h)throw Error('Frozen source drift '+p);
for(const[p,h]of Object.entries(manifest.referenceSources))if(sha(join(protocol,'reference',p))!==h)throw Error('Frozen evaluator drift '+p);
if(sha(join(protocol,'cases.json'))!==manifest.casesSha256||sha(join(protocol,'input.txt'))!==manifest.inputSha256||sha(manifest.baselineManifest)!==manifest.baselineManifestSha256||sha(manifest.preflopReferenceManifest)!==manifest.preflopReferenceManifestSha256)throw Error('Protocol identity drift');
const baselineManifest=JSON.parse(readFileSync(manifest.baselineManifest,'utf8'));for(const[p,h]of Object.entries(baselineManifest.sourceHashes))if(sha(join(manifest.baselineSource,p))!==h)throw Error('Baseline snapshot drift '+p);
const {GeneralSolver:Baseline}=await import(pathToFileURL(resolve(manifest.baselineSource,'src/solver/general-solver.ts')).href),{evaluate,importNative,observation,combo}=await import(pathToFileURL(join(protocol,'reference/scripts/texas-benchmark/finite.ts')).href);
const preflopPath=resolve('output/texas-repair/preflop-holdout/results.json'),preflop=JSON.parse(readFileSync(preflopPath,'utf8'));
if(preflop.frozenManifestSha256!==manifest.preflopReferenceManifestSha256)throw Error('Preflop reference mismatch');
const nativeReceipt=JSON.parse(readFileSync(join(protocol,'receipt.json'),'utf8'));if(nativeReceipt.exitCode!==0||nativeReceipt.inputSha256!==manifest.inputSha256)throw Error('Native reference run incomplete');
const cases=JSON.parse(readFileSync(join(protocol,'cases.json'),'utf8')),results:any[]=[],started=performance.now();
function save(p:string,v:unknown){writeFileSync(join(output,p),JSON.stringify(v,null,2)+'\n');}
for(let index=0;index<cases.length;index++){
 const c=cases[index],smoke=c.reference.kind==='execution-only';let game:any,native:any,referenceEvaluation:any,referenceError:string|undefined,referenceHash:string|undefined;
 if(c.reference.kind==='native-texas-console')try{
  const path=join(protocol,`strategy-${c.id}.json`);referenceHash=sha(path);if(referenceHash!==nativeReceipt[`strategy-${c.id}.json`]?.sha256)throw Error('Native dump hash mismatch');
  game={pot:4,behind:1,bigBlind:2,ranges:c.priors,root:{board:c.position.board,actor:1,paid:[0,0],round:[0,0],pending:[true,true],lastRaise:2,history:c.model.data.history,folded:null,terminal:false}};
  native=importNative(game,JSON.parse(readFileSync(path,'utf8')));if(native.incompatible.length)throw Error('Reference action-tree mismatch');referenceEvaluation=evaluate(game,native.policy,{maxWorlds:manifest.evaluation.maxWorlds});
 }catch(error){referenceError=String(error);}
 for(let si=0;si<manifest.seeds.length;si++){
  const seed=manifest.seeds[si],order=smoke?['candidate']:((index+si)%2?['candidate','baseline']:['baseline','candidate']);
  for(const engine of order){
   const identity=`${c.id}-${engine}-${seed}`,file=`rows/${identity}.json`;if(existsSync(join(output,file)))throw Error('Never overwrite a validation row');let result:any;
   try{
    if(referenceError)throw Error(referenceError);
    const Solver=engine==='candidate'?Candidate:Baseline,budget=smoke?manifest.smokeBudget:manifest.budget;
    const solver=new Solver(c.model,c.priors.map((r:any[])=>r.map(h=>({...h,cards:h.cards.map(card)}))),{...budget,seed},generalValuation(c.model,c.position.objective,c.position.payouts));while(solver.step()){}
    const diagnostics=solver.diagnostics(),rootRows=solver.rootPolicies();
    if(smoke){result={identity,caseId:c.id,engine,seed,status:'execution-only',diagnostics,rootRows,quality:'unverified',grade:null};}
    else if(c.reference.kind==='independent-exhaustive-preflop'){
     const ref=preflop.expectedControls.find((r:any)=>r.caseId===c.reference.pair&&isDeepStrictEqual(r.position,c.position));if(!ref)throw Error('Preflop public position mismatch');
     const row=rootRows[0];if(JSON.stringify(row.actions)!==JSON.stringify(ref.legalActions))throw Error('Preflop legal actions differ');
     const actor=c.model.actor,value=row.actions.reduce((sum:number,a:string,i:number)=>sum+row.frequencies[i]*ref.actionEvSmallBlind[a],0),best=Math.max(...Object.values(ref.actionEvSmallBlind) as number[]),gain=Math.max(0,best-value);
     result={identity,caseId:c.id,engine,seed,status:'evaluated-preflop',diagnostics,rootRows,referenceHash:sha(preflopPath),referenceQualified:true,independentBoards:1712304,actor,actorEquity:ref.smallBlindEquity,actionEv:ref.actionEvSmallBlind,value,bestResponse:best,gain,normalizedGain:gain/c.pot,grade:gain/c.pot<=manifest.gates.candidateMaxGainFractionPot};
    }else{
     const observed=new Map<string,any>();
     const evaluation=evaluate(game,(s:any,h:any,legal:string[])=>{const key=observation(s)+'|'+s.actor+'|'+combo(h.cards);let r=observed.get(key);if(!r){r={player:s.actor,cards:h.cards,board:s.board,history:s.history,...solver.policyAt(s.actor,h.cards.map(card),s.board.map(card),s.history,legal)};observed.set(key,r);}return r.frequencies;},{maxWorlds:manifest.evaluation.maxWorlds});
     const profile=[...observed.values()],bytes=gzipSync(Buffer.from(JSON.stringify(profile)));writeFileSync(join(output,`rows/${identity}.policy.json.gz`),bytes);
     result={identity,caseId:c.id,engine,seed,status:'evaluated-postflop',diagnostics,rootRows,referenceHash,referenceEvaluation,referenceQualified:referenceEvaluation.normalizedGains.every((v:number)=>v<=manifest.gates.referenceMaxGainFractionPot),evaluation,grade:evaluation.normalizedGains.every((v:number)=>v<=manifest.gates.candidateMaxGainFractionPot),queriedInformationSets:profile.length,uniformUntrainedRows:profile.filter(r=>!r.covered).length,policySha256:createHash('sha256').update(bytes).digest('hex')};
    }
   }catch(error){result={identity,caseId:c.id,engine,seed,status:'execution-failure',error:String(error),stack:(error as Error).stack,grade:null};}
   results.push(result);save(file,result);save('progress.json',{expected:manifest.expectedMeasuredSlots+manifest.expectedExecutionSlots,completed:results.length,counts:Object.fromEntries([...new Set(results.map(r=>r.status))].map(s=>[s,results.filter(r=>r.status===s).length]))});console.log(JSON.stringify({identity,status:result.status,grade:result.grade,gain:result.normalizedGain??result.evaluation?.normalizedGains,error:result.error}));
  }
 }
}
const sourceDrift=Object.entries(manifest.sourceHashes).filter(([p,h])=>sha(resolve(p))!==h).map(([p])=>p);
const summaries=manifest.engines.map((engine:string)=>{const rows=results.filter(r=>r.engine===engine&&r.grade!==null);return{engine,measured:rows.length,passed:rows.filter(r=>r.grade).length,failed:rows.filter(r=>r.grade===false).length,postflop:rows.filter(r=>r.status==='evaluated-postflop').length,preflop:rows.filter(r=>r.status==='evaluated-preflop').length,qualified:rows.filter(r=>r.referenceQualified).length,qualifiedFailures:rows.filter(r=>r.referenceQualified&&r.grade===false).length};});
save('report.json',{schema:'texas-repair-validation-report.v1',manifestSha256:sha(join(protocol,'manifest.json')),nativeReceiptSha256:sha(join(protocol,'receipt.json')),preflopReferenceSha256:sha(preflopPath),expectedRows:92,results,summaries,executionFailures:results.filter(r=>r.status==='execution-failure').length,executionOnlyRows:results.filter(r=>r.status==='execution-only').length,sourceDrift,elapsedMs:performance.now()-started,boundary:manifest.boundary,ordinaryPracticeCertification:false});console.log(JSON.stringify({report:join(output,'report.json'),summaries,sourceDrift}));
