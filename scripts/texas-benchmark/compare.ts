import {readFileSync,writeFileSync,existsSync,mkdirSync,statSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {GeneralSolver,GENERAL_ENGINE} from '../../src/solver/general-solver';
import {card} from '../../src/solver/cards';
import {HoldemState,Deal} from '../../src/solver/holdem';
import {deck,actions,child,importNative,evaluate,observation,combo,row} from './finite';
import type {Game,State,Policy} from './finite';
const out=resolve(process.argv[2]??'output/texas-solver-benchmark/battery-v1'),manifest=JSON.parse(readFileSync(join(out,'manifest.json'),'utf8'));
const sha=(bytes:Buffer|string)=>createHash('sha256').update(bytes).digest('hex');
const hash=(p:string)=>sha(readFileSync(p));
for(const[path,expected]of Object.entries(manifest.sourceHashes))if(hash(join(out,'source',path))!==expected)throw Error('Frozen source drift '+path);
for(const[file,key]of [['input.txt','inputSha256'],['cases.json','casesSha256'],['requested-scope.json','requestedSha256']])if(hash(join(out,file))!==manifest[key])throw Error('Frozen experiment drift '+file);
if(!existsSync(join(out,'receipt.json')))throw Error('Native batch receipt required');
const receipt=JSON.parse(readFileSync(join(out,'receipt.json'),'utf8'));
if(receipt.binarySha256!==manifest.admission.sha256||receipt.inputSha256!==manifest.inputSha256)throw Error('Reference identity mismatch');
if(existsSync(join(out,'report.json')))throw Error('Do not overwrite a completed report');
mkdirSync(join(out,'comparisons'),{recursive:true});const cases=JSON.parse(readFileSync(join(out,'cases.json'),'utf8'));
const results:any[]=[],started=performance.now();
function save(name:string,value:unknown){writeFileSync(join(out,name),JSON.stringify(value,null,2)+'\n');}
function independentGame(c:any):Game{return{pot:4,behind:c.behind,bigBlind:2,ranges:c.decodedRanges,root:{board:[...c.position.board],actor:1,paid:[0,0],round:[0,0],pending:[true,true],lastRaise:2,history:[...c.model.data.history],folded:null,terminal:false}};}
// Betting transitions are compared at every imported legal public node. The
// separate evaluator above does not call these production rules for payoffs/BR.
function checkRules(c:any,g:Game,nodes:ReturnType<typeof importNative>['nodes']){
 let checks=0;for(const entry of nodes.values()){
  const s=entry.state,used=new Set(s.board),holes:number[][]=[];for(let p=0;p<2;p++){const available=deck.filter(v=>!used.has(v)).slice(0,2);available.forEach(v=>used.add(v));holes.push(available.map(card));}
  const full=[...s.board,...deck.filter(v=>!used.has(v)).slice(0,5-s.board.length)].map(card);
  const data={...c.model.data,street:({3:1,4:2,5:3} as Record<number,number>)[s.board.length],actor:s.actor,remaining:s.paid.map(v=>c.behind-v),committed:s.paid.map(v=>v+2),roundBets:[...s.round],pending:[...s.pending],currentBet:Math.max(...s.round),lastFullRaise:s.lastRaise,aggressions:s.history.slice(s.history.lastIndexOf('/')+1).filter(v=>v.includes(':r:')).length,history:[...s.history]};
  // None of these cases has a short raise before another legal raise. Restore
  // the most recent action level for production's reopening condition.
  data.lastActedAt=[0,1].map(p=>{for(let i=s.history.length-1;i>=0&&s.history[i]!=='/';i--){const token=s.history[i];if(token.startsWith(p+':'))return token.includes(':r:')?Number(token.split(':').at(-1)):token.endsWith(':check')?0:Math.max(...s.round);}return null;});
  const production=new HoldemState(c.model.config,new Deal(holes,full,false),data);
  if(JSON.stringify(production.actions())!==JSON.stringify(actions(g,s)))throw Error('Independent/production action mismatch');
  for(const a of actions(g,s)){
   const next=child(g,s,a),actual=production.child(a);checks++;
   if(actual.player<0!==next.terminal||JSON.stringify(actual.data.history)!==JSON.stringify(next.history)||actual.data.remaining.some((v,p)=>v!==c.behind-next.paid[p]))throw Error('Independent/production transition mismatch');
   if(next.terminal&&next.folded!==null){const expected=next.folded===0?-2-next.paid[0]:2+next.paid[1];if(Math.abs(actual.returns()[0]-expected)>1e-9)throw Error('Independent fold payoff mismatch');}
  }
 }return checks;
}
for(const c of cases){
 const referencePath=join(out,`strategy-${c.id}.json`),caseRows:any[]=[];let imported:ReturnType<typeof importNative>|undefined,referenceEvaluation:any,game:Game|undefined,correctness:any,error:any;
 try{
  if(!existsSync(referencePath))throw Error('REFERENCE_UNAVAILABLE: batch did not produce this case');
  if(!receipt[`strategy-${c.id}.json`]||hash(referencePath)!==receipt[`strategy-${c.id}.json`].sha256)throw Error('Reference dump provenance mismatch');
  if(statSync(referencePath).size>manifest.evaluation.maximumJsonBytes)throw Error('REFERENCE_RESOURCE: JSON byte limit');
  game=independentGame(c);imported=importNative(game,JSON.parse(readFileSync(referencePath,'utf8')));
  if(imported.incompatible.length)throw Error('TREE_MISMATCH: '+JSON.stringify(imported.incompatible.slice(0,3)));
  correctness={nativeActionNodes:imported.actionNodes,nativeChanceNodes:imported.chanceNodes,nativePolicyRows:imported.rows,transitionChecks:checkRules(c,game,imported.nodes)};
  referenceEvaluation=evaluate(game,imported.policy,{maxWorlds:manifest.evaluation.maximumPrivateDealRunouts});
 }catch(e){error=String(e);}
 for(const seed of manifest.seeds){
  const path=`comparisons/${c.id}-${seed}.json`;if(existsSync(join(out,path)))throw Error('Never overwrite a measured row');let result:any;
  if(error){result={caseId:c.id,seed,status:error.includes('TREE_MISMATCH')?'tree-mismatch':error.includes('REFERENCE_RESOURCE')?'reference-evaluation-resource-exit':error.includes('REFERENCE_UNAVAILABLE')?'reference-unavailable':'evaluation-failure',error,correctness,accuracyGrade:'unverified'};}
  else{
   try{
    const g=game!,native=imported!,solver=new GeneralSolver(c.model,c.decodedRanges.map((hands:any[])=>hands.map(h=>({...h,cards:h.cards.map(card)}))),{...manifest.candidateBudget,seed});while(solver.step()){}
    const diagnostics=solver.diagnostics(),trainingMs=diagnostics.elapsedMs,observed=new Map<string,any>();
    const policy:Policy=(s,h,legal)=>{const key=observation(s)+'|'+s.actor+'|'+combo(h.cards);let prior=observed.get(key);if(!prior){const r=solver.policyAt(s.actor,h.cards.map(card),s.board.map(card),s.history,legal);const reference=row(native.policy(s,h,legal),legal.length);prior={player:s.actor,cards:h.cards,weight:h.weight,board:s.board,history:s.history,...r,reference,frequencyDistance:r.frequencies.reduce((sum,p,i)=>sum+Math.abs(p-reference[i]),0)/2};observed.set(key,prior);}return prior.frequencies;};
    const evaluation=evaluate(g,policy,{maxWorlds:manifest.evaluation.maximumPrivateDealRunouts}),profile=[...observed.values()];
    const weighted=profile.reduce((sum,r)=>sum+r.weight*r.frequencyDistance,0)/profile.reduce((sum,r)=>sum+r.weight,0);
    const profileBytes=gzipSync(Buffer.from(JSON.stringify(profile)));writeFileSync(join(out,`comparisons/${c.id}-${seed}.policy.json.gz`),profileBytes);
    const qualified=referenceEvaluation.normalizedGains.every((v:number)=>v<=manifest.gates.referenceMaxUnilateralGainFractionPot);
    result={caseId:c.id,seed,status:'evaluated',engine:GENERAL_ENGINE,diagnostics,trainingMs,correctness,referenceHash:hash(referencePath),referenceEvaluation,referenceQualified:qualified,evaluation,candidateFiniteGameGate:evaluation.normalizedGains.every(v=>v<=manifest.gates.candidateMaxUnilateralGainFractionPot),accuracyGrade:'finite-game-measurement-only',queriedInformationSets:profile.length,uniformUntrainedRows:profile.filter(r=>!r.covered).length,policySha256:sha(profileBytes),rootRows:solver.rootPolicies(),diagnosticRangeWeightedMeanTotalVariation:weighted,diagnosticFrequencyBoundary:'Agreement is not the pass criterion; equilibria may have different frequencies.',evDifferenceChips:evaluation.value[0]-referenceEvaluation.value[0]};
   }catch(e){result={caseId:c.id,seed,status:String(e).includes('REFERENCE_RESOURCE')?'candidate-evaluation-resource-exit':'evaluation-failure',error:String(e),stack:(e as Error).stack,correctness,referenceEvaluation,accuracyGrade:'unverified'};}
  }
  save(path,result);caseRows.push(result);results.push(result);console.log(JSON.stringify({case:c.id,seed,status:result.status,qualified:result.referenceQualified,gate:result.candidateFiniteGameGate,gains:result.evaluation?.normalizedGains,error:result.error?.slice(0,200)}));
 }
 save('progress.json',{manifestSha256:hash(join(out,'manifest.json')),completed:results.length,expected:cases.length*manifest.seeds.length,results:results.map(r=>({caseId:r.caseId,seed:r.seed,status:r.status,gate:r.candidateFiniteGameGate}))});
}
const sourceDrift=Object.entries(manifest.sourceHashes).filter(([path,h])=>!existsSync(resolve(path))||hash(resolve(path))!==h).map(([p])=>p);
const report={schema:'riverlab.texas-battery-report.v1',manifestSha256:hash(join(out,'manifest.json')),referenceReceiptSha256:hash(join(out,'receipt.json')),expectedRows:cases.length*manifest.seeds.length,results,statusCounts:Object.fromEntries([...new Set(results.map(r=>r.status))].map(s=>[s,results.filter(r=>r.status===s).length])),referenceQualifiedRows:results.filter(r=>r.referenceQualified).length,candidateFiniteGameGatePass:results.filter(r=>r.candidateFiniteGameGate===true).length,candidateFiniteGameGateFail:results.filter(r=>r.candidateFiniteGameGate===false).length,sourceDrift,elapsedMs:performance.now()-started,ordinaryPracticeCertification:false,scopeCells:manifest.scopeCells,evidenceBoundary:'Independent exact finite-game measurements for matched evaluable cases only. TexasSolver does not supply preflop/multiplayer/ICM references; all 64 ordinary-practice cells remain ungraded. No production parameters were tuned.'};save('report.json',report);console.log(JSON.stringify({report:join(out,'report.json'),counts:report.statusCounts,passed:report.candidateFiniteGameGatePass,failed:report.candidateFiniteGameGateFail,sourceDrift}));
