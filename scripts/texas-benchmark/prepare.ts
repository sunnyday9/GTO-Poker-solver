import {readFileSync,writeFileSync,mkdirSync,existsSync,readdirSync,copyFileSync} from 'node:fs';
import {resolve,dirname,relative,join} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGeneralPosition} from '../../src/solver/general-position';
import type {GeneralPositionRequest} from '../../src/solver/general-position';
import {cardText} from '../../src/solver/cards';
import {HoldemState} from '../../src/solver/holdem';
import {publicDeal} from '../../src/analysis/session-model';
const out=resolve(process.argv[2]??'output/texas-solver-benchmark/battery-v1'),challenge=process.argv[3]==='challenge';if(existsSync(out))throw Error('Never overwrite a frozen battery');mkdirSync(out,{recursive:true});
const hash=(b:Buffer|string)=>createHash('sha256').update(b).digest('hex');
const save=(p:string,v:unknown)=>{mkdirSync(dirname(p),{recursive:true});writeFileSync(p,JSON.stringify(v,null,2)+'\n');};
const textures=[
 ['dry',['Kd','7c','2h','Ts','3d']],['connected',['Js','Th','9h','8c','2d']],['monotone',['As','9s','4s','2d','Kh']],['paired',['Qc','Qd','7h','2s','Ac']],
 ['trips',['8c','8d','8h','3s','Kc']],['wheel',['2c','3d','4h','5s','9c']],['flush-board',['Kc','Tc','5c','2c','Qc']],['royal-board',['Ah','Kh','Qh','Jh','Th']]
] as const;
const families=challenge?[
 {id:'polarized-draws',oop:'AA:0.5,76s,A5s:0.25',ip:'KK:0.75,QQ:0.25,KQs'},
 {id:'symmetric-mixed',oop:'JJ,TT,98s,87s,A5s',ip:'JJ,TT,98s,87s,A5s'}
]:[
 {id:'single-class',oop:'AA',ip:'QQ'},
 {id:'weighted-mixed',oop:'AA:0.25,KK:0.75',ip:'QQ:0.5,JJ'},
 {id:'ordinary-range',oop:'22,33,44,55,66,77,88,99,TT,JJ,QQ,KK,AA,AKs,AQs,AJs,ATs,KQs,KJs,QJs,JTs,T9s,98s,87s,76s,65s,54s,AKo,AQo,KQo',ip:'22,33,44,55,66,77,88,99,TT,JJ,QQ,KK,AA,AKs,AQs,AJs,ATs,KQs,KJs,QJs,JTs,T9s,98s,87s,76s,65s,54s,AKo,AQo,KQo'}
];
const cases:any[]=[];
function add(street:'flop'|'turn'|'river',texture:typeof textures[number],family:typeof families[number],behind:number,reverse=false){
 const board=[...texture[1]].slice(0,{flop:3,turn:4,river:5}[street]),ip=reverse?family.oop:family.ip,oop=reverse?family.ip:family.oop;
 const position:GeneralPositionRequest={street,stacks:[behind+2,behind+2],button:0,smallBlind:1,bigBlind:2,ante:0,board,actions:[],ranges:[ip,oop],objective:'chip-ev',payouts:[100,0]};
 const c=compileGeneralPosition(position),id=[street,texture[0],family.id,'behind'+behind,reverse?'reversed':'original'].join('-');
 if(c.pot!==4||c.remaining.some(s=>s!==behind)||c.model.actor!==1)throw Error('Unexpected reference root');
 const decoded=c.priors.map(hands=>hands.map(h=>({cards:h.cards.map(cardText),weight:h.weight})));
 const item={id,street,texture:texture[0],rangeFamily:family.id,behind,reverse,position,positionHash:hash(JSON.stringify(position)),model:c.model,decodedRanges:decoded,expectedReference:'not-run',expectedMatching:behind===1?'all-in-only intersection; requires decoded-tree audit':'tree conformance required before any strategy claim'};cases.push(item);
}
for(const street of ['flop','turn','river'] as const)for(const texture of textures)for(const family of families)add(street,texture,family,1);
// Both asymmetric seat assignments; broad-range/deeper trees test additional
// bet/raise/check-raise continuations rather than silently assuming equivalence.
if(!challenge){
 for(const street of ['flop','turn','river'] as const)for(const texture of textures)add(street,texture,families[1],1,true);
 for(const behind of [4,20,100])for(const texture of textures)add('river',texture,families[1],behind);
}
const inputBlocks=cases.map(c=>{
 const lines=[`set_pot 4`,`set_effective_stack ${c.behind}`,`set_board ${c.position.board.join(',')}`,`set_range_oop ${c.position.ranges[1]}`,`set_range_ip ${c.position.ranges[0]}`];
 for(const street of ['flop','turn','river'])for(const player of ['oop','ip']){
  // Empty menus for short-stack fixtures: minimum legal wager equals all-in.
  if(c.behind>1){lines.push(`set_bet_sizes ${player},${street},bet,50,100`,`set_bet_sizes ${player},${street},raise,50,100`);if(player==='oop')lines.push(`set_bet_sizes oop,${street},donk,50,100`);}
  else{lines.push(`set_bet_sizes ${player},${street},bet`,`set_bet_sizes ${player},${street},raise`);if(player==='oop')lines.push(`set_bet_sizes oop,${street},donk`);}
  lines.push(`set_bet_sizes ${player},${street},allin`);
 }
 lines.push('set_allin_threshold 1000000','build_tree','set_thread_num 1','set_accuracy 0.01','set_max_iteration 501','set_print_interval 10','set_use_isomorphism 0','start_solve',`set_dump_rounds ${({flop:3,turn:2,river:1} as Record<string,number>)[c.street]}`,`dump_result strategy-${c.id}.json`);return lines.join('\n');
});
writeFileSync(join(out,'input.txt'),inputBlocks.join('\n')+'\n');save(join(out,'cases.json'),cases);
// Full requested input grid is separate from external reference coverage.
const requested:any[]=challenge?JSON.parse(readFileSync('output/texas-solver-benchmark/battery-v1/requested-scope.json','utf8')):[];
if(!challenge)for(let players=2;players<=9;players++)for(const street of ['preflop','flop','turn','river'] as const)for(const objective of ['chip-ev','icm'] as const)for(let button=0;button<players;button++)for(let actor=0;actor<players;actor++){
 let p:GeneralPositionRequest={street,stacks:Array(players).fill(200),button,smallBlind:1,bigBlind:2,ante:0,board:[...textures[0][1]].slice(0,{preflop:0,flop:3,turn:4,river:5}[street]),actions:[],ranges:Array(players).fill('ALL'),objective,payouts:Array.from({length:players},(_,i)=>1000-i*100)};
 let c=compileGeneralPosition(p),state=new HoldemState(c.model.config,publicDeal(players,p.board),c.model.data);p={...p,actions:[...c.generatedActions]};
 for(let guard=0;state.player!==actor;guard++){if(guard>=players||state.player<0)throw Error('Seat coverage construction failed');const a=state.callCost?'call':'check';p.actions.push(a);state=state.child(a);}
 c=compileGeneralPosition(p);if(c.model.actor!==actor)throw Error('Seat coverage mismatch');
 requested.push({players,street,objective,button,actor,position:p,referenceStatus:players===2&&street!=='preflop'&&objective==='chip-ev'?'requires-exact-tree-match':'unsupported-by-TexasSolver-console'});
}
save(join(out,'requested-scope.json'),requested);
const sources:Record<string,string>={};
function freeze(dir:string){for(const entry of readdirSync(dir,{withFileTypes:true})){const path=join(dir,entry.name);if(entry.isDirectory())freeze(path);else if(/\.(ts|tsx|json)$/.test(path)){const rel=relative(process.cwd(),path).replaceAll('\\','/'),target=join(out,'source',rel);mkdirSync(dirname(target),{recursive:true});copyFileSync(path,target);sources[rel]=hash(readFileSync(path));}}}
freeze(resolve('src'));freeze(resolve('scripts/texas-benchmark'));freeze(resolve('scripts/independent-evaluation'));
for(const file of ['scripts/texas-reference-run.py','package-lock.json']){const target=join(out,'source',file);mkdirSync(dirname(target),{recursive:true});copyFileSync(file,target);sources[file]=hash(readFileSync(file));}
const scope=Array.from({length:8},(_,i)=>i+2).flatMap(players=>['preflop','flop','turn','river'].flatMap(street=>['chip-ev','icm'].map(objective=>({players,street,objective,externalCapability:players===2&&street!=='preflop'&&objective==='chip-ev'?'conditional-heads-up-postflop-reference':'unsupported',grade:'unverified'}))));
const manifest={schema:'riverlab.texas-battery.v1',frozenAt:new Date().toISOString(),sourceHashes:sources,inputSha256:hash(readFileSync(join(out,'input.txt'))),casesSha256:hash(readFileSync(join(out,'cases.json'))),requestedSha256:hash(readFileSync(join(out,'requested-scope.json'))),caseCount:cases.length,requestedPositions:requested.length,scopeCells:scope,seeds:[41,1009],candidateBudget:{maxMs:5000,maxUpdates:100000,maxInformationSets:60000},referenceBudget:{maxIterations:501,accuracyPercentPot:.01,timeoutSeconds:1200,threads:1,dumpAllFutureStreets:true,isomorphism:false},gates:{referenceMaxUnilateralGainFractionPot:.001,candidateMaxUnilateralGainFractionPot:.01},evaluation:{maximumPrivateDealRunouts:2_000_000,maximumJsonBytes:256*1024*1024,maximumPublicVisits:2_000_000},admission:JSON.parse(readFileSync('output/texas-solver-benchmark/bootstrap/console-admission.json','utf8')),disposition:'Frozen before battery strategic outcomes; empirical finite-game tests, not universal GTO certification. Two seeds per matched evaluable case; no seed-population confidence claim.'};save(join(out,'manifest.json'),manifest);
console.log(JSON.stringify({out,cases:cases.length,requested:requested.length,sourceFiles:Object.keys(sources).length,manifestSha256:hash(readFileSync(join(out,'manifest.json')))}));
