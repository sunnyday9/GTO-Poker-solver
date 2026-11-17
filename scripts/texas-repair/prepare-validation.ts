import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,copyFileSync} from 'node:fs';
import {resolve,join,dirname,relative} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {cardText} from '../../src/solver/cards';
import type {GeneralPositionRequest} from '../../src/solver/general-position';
const out=resolve(process.argv[2]??'output/texas-repair/validation-v1');if(existsSync(out))throw Error('Never overwrite a validation protocol');mkdirSync(out,{recursive:true});
const sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
const save=(p:string,v:unknown)=>writeFileSync(join(out,p),JSON.stringify(v,null,2)+'\n');
const cases:any[]=[];
function add(id:string,position:GeneralPositionRequest,reference:any){const c=compileGeneralPosition(position);cases.push({id,position,model:c.model,priors:c.priors.map(r=>r.map(h=>({cards:h.cards.map(cardText),weight:h.weight}))),pot:c.pot,remaining:c.remaining,reference});}
const second=process.argv[3]==='second';
const textures=second?[['queen-dry',['Qd','8h','4c','7s','Ac']],['nine-draw',['9s','8s','5h','Jd','2c']]] as const:[['ace-dry',['Ac','8d','3s','6h','Jc']],['ten-draw',['Td','9d','6c','2s','Qh']]] as const;
const families=[['asymmetric','KK:0.6,QQ,A5s:0.4,87s','JJ:0.7,TT,AQs:0.5,KJs'],['symmetric','88,77,AJs,KQs,98s','88,77,AJs,KQs,98s']] as const;
for(const street of ['flop','turn','river'] as const)for(const[t,board]of textures)for(const[f,oop,ip]of families)add(`fresh-${street}-${t}-${f}`,{street,stacks:[3,3],button:0,smallBlind:1,bigBlind:2,ante:0,board:[...board].slice(0,{flop:3,turn:4,river:5}[street]),actions:[],ranges:[ip,oop],objective:'chip-ev',payouts:[100,0]},{kind:'native-texas-console',dumpRounds:{flop:3,turn:2,river:1}[street]});
for(const[pair,holes]of [['kk-jj',['KdKh','JcJs']],['aq-kk',['AsQs','KhKc']]] as const)for(const reverse of [false,true])for(const button of [0,1]){
 const ranges=['',''],first=reverse?holes[1]:holes[0],second=reverse?holes[0]:holes[1];ranges[button]=first;ranges[1-button]=second;
 add(`fresh-preflop-${pair}-${reverse?'reverse':'forward'}-button${button}`,{street:'preflop',stacks:[2,3],button,smallBlind:1,bigBlind:2,ante:0,board:[],actions:[],ranges,objective:'chip-ev',payouts:[100,0]},{kind:'independent-exhaustive-preflop',pair,reverse,actor:button,foldEv:-1,callEvFormula:'4*actorEquity-2'});
}
for(const players of [2,6,9])for(const objective of ['chip-ev','icm'] as const)add(`execution-preflop-${players}-${objective}`,{street:'preflop',stacks:Array(players).fill(100),button:0,smallBlind:1,bigBlind:2,ante:0,board:[],actions:[],ranges:Array(players).fill('22+,AKs,AQs'),objective,payouts:Array.from({length:players},(_,i)=>1000-i*100)},{kind:'execution-only',quality:'unverified'});
save('cases.json',cases);
const lines:string[]=[];
for(const c of cases.filter(c=>c.reference.kind==='native-texas-console')){
 lines.push('set_pot 4','set_effective_stack 1',`set_board ${c.position.board.join(',')}`,`set_range_oop ${c.position.ranges[1]}`,`set_range_ip ${c.position.ranges[0]}`);
 for(const street of ['flop','turn','river'])for(const p of ['oop','ip'])lines.push(`set_bet_sizes ${p},${street},allin`);
 lines.push('set_allin_threshold 1000000','build_tree','set_thread_num 1','set_accuracy -1','set_max_iteration 401','set_print_interval 100','set_use_isomorphism 0','start_solve',`set_dump_rounds ${c.reference.dumpRounds}`,`dump_result strategy-${c.id}.json`);
}
writeFileSync(join(out,'input.txt'),lines.join('\n')+'\n');
const sourceHashes:Record<string,string>={};
function freeze(dir:string){for(const e of readdirSync(dir,{withFileTypes:true})){const p=join(dir,e.name);if(e.isDirectory())freeze(p);else if(/\.(ts|tsx|css|json|py)$/.test(p)){const rel=relative(process.cwd(),p).replaceAll('\\','/'),target=join(out,'source',rel);mkdirSync(dirname(target),{recursive:true});copyFileSync(p,target);sourceHashes[rel]=sha(p);}}}
freeze(resolve('src'));freeze(resolve('scripts/texas-repair'));
const cached='output/texas-solver-benchmark/evaluator-cache-prototype/source/scripts/texas-benchmark/finite.ts',referenceSources:Record<string,string>={};
for(const [from,to]of [[cached,'scripts/texas-benchmark/finite.ts'],['scripts/independent-evaluation/river-reference.ts','scripts/independent-evaluation/river-reference.ts'],['scripts/independent-evaluation/contract.ts','scripts/independent-evaluation/contract.ts']]){const target=join(out,'reference',to);mkdirSync(dirname(target),{recursive:true});copyFileSync(from,target);referenceSources[to]=sha(from);}
const preflop='output/texas-repair/preflop-holdout/manifest.json',scope=second?'docs/validation/practice-candidate-scope-range-dcfr-2026-11-14-v2.json':'docs/validation/practice-candidate-scope-range-dcfr-2026-11-13.json';
save('manifest.json',{schema:'texas-repair-fresh-validation.v1',frozenAt:new Date().toISOString(),casesSha256:sha(join(out,'cases.json')),inputSha256:sha(join(out,'input.txt')),sourceHashes,referenceSources,preflopReferenceManifest:preflop,preflopReferenceManifestSha256:sha(preflop),scope,scopeSha256:sha(scope),baselineSource:'output/texas-solver-benchmark/battery-v2/source',baselineManifest:'output/texas-solver-benchmark/battery-v2/manifest.json',baselineManifestSha256:sha('output/texas-solver-benchmark/battery-v2/manifest.json'),engines:['baseline','candidate'],seeds:second?[7951,13007]:[1973,5903],budget:{maxMs:5000,maxUpdates:100000,maxInformationSets:250000},smokeBudget:{maxMs:1000,maxUpdates:128,maxInformationSets:250000},caseCount:cases.length,nativeCaseCount:12,preflopExactCases:8,executionOnlyCases:6,expectedMeasuredSlots:80,expectedExecutionSlots:12,reference:{iterations:401,accuracyTarget:-1,timeoutSeconds:900,isomorphism:false},gates:{candidateMaxGainFractionPot:.01,referenceMaxGainFractionPot:.001},evaluation:{maxWorlds:2000000,maxJsonBytes:268435456},boundary:(second?'Fresh postflop boards/seeds after exact-equity-kernel optimization; independently enumerated preflop controls are repeated regressions. ':'Fresh postflop inputs and preflop matchups after method selection; ')+ ' two seeds not a population guarantee. Baseline and candidate share250k cap and5s budget; historic published baseline used60k cap. Execution-only positions never count as accuracy passes.'});
console.log(JSON.stringify({out,manifestSha256:sha(join(out,'manifest.json')),cases:cases.length,measuredSlots:80,executionSlots:12}));
