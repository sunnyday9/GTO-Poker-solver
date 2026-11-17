import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {Deal,HoldemState,type HoldemConfig} from '../../src/solver/holdem';
import {card,cardText} from '../../src/solver/cards';
import {Random} from '../../src/solver/game';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite authored rules traces');mkdirSync(out,{recursive:true});
const sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
const prior='output/solver-accuracy-broad/progress-receipt-v1.json',previous=JSON.parse(readFileSync(prior,'utf8'));if(sha(prior)!=='d9a22a8ab8d08079b11ed685554df93693fc5e27db0ca8a68e1fac1f91aeb91d')throw Error('Prior receipt drift');
const candidate=JSON.parse(readFileSync('docs/validation/practice-candidate-scope-pot-eligibility-2026-11-14-v6-v1.json','utf8'));for(const[p,h]of Object.entries(candidate.policySources))if(sha(p)!==h)throw Error('Candidate source drift '+p);
const fixtures:any[]=[];
for(let n=2;n<=9;n++)for(let button=0;button<n;button++)for(const scale of [1,50])for(const mode of ['passive','mixed']){
 const seed=218511+n*1009+button*101+scale*7+(mode==='mixed'?1:0),rng=new Random(seed),cards=rng.deal(2*n+5);
 fixtures.push({id:`authored-${n}way-button${button}-scale${scale}-${mode}`,config:{stacks:Array.from({length:n},(_,p)=>(12+4*(p%3))*scale),button,smallBlind:scale,bigBlind:2*scale,ante:scale===1?0:10,betSizes:[.5,1],maxAggressions:null},holes:Array.from({length:n},(_,p)=>cards.slice(2*p,2*p+2).map(cardText)),board:cards.slice(2*n).map(cardText),mode,seed,excluded:[]});
}
const hands=['AsAd','KsKd','QsQd','JsJd','TsTd','9s9d'].map(h=>h.match(/../g)!);
function curated(id:string,stacks:number[],actions:string[],extra:any={}){fixtures.push({id,config:{stacks,button:stacks.length-1,smallBlind:50,bigBlind:100,ante:0,betSizes:[.5,1],maxAggressions:null},holes:hands.slice(0,stacks.length),board:['2c','3c','4c','5c','7h'],mode:'passive',seed:91817,actions,excluded:[],...extra});}
curated('full-allin-reopens',[500,2000,2000,2000],['r:300','call','r:500','call']);
curated('short-allin-does-not-reopen',[400,2000,2000,2000],['r:300','call','r:400','call']);
curated('cumulative-short-per-player',[2000,2000,2000,400,2000,500],['r:300','r:400','call','r:500','call','call','call']);
curated('short-small-blind',[30,2000,2000],[]);
curated('incomplete-big-blind-boundary',[2000,60,2000],[],{excluded:['incomplete-big-blind']});
curated('unequal-sidepots-refund',[100,200,300],['r:300','call','call']);
for(let button=0;button<4;button++){
 const rotate=(a:any[])=>a.map((_,local)=>a[(local-button+3+4)%4]);
 fixtures.push({id:`odd-chip-boundary-button${button}`,config:{stacks:rotate([3,100,3,3]),button,smallBlind:1,bigBlind:2,ante:0,betSizes:[.5,1],maxAggressions:null},holes:rotate([['As','Kd'],['2s','3s'],['Ah','Ks'],['Ad','Kh']]),board:['Qc','Jc','Tc','4h','5h'],mode:'passive',seed:118511,actions:['r:3','call','call','fold'],excluded:['odd-chip-allocation']});
}

for(let button=0;button<5;button++)for(const shortsFold of [true,false]){
 const shift=button-2,rotate=(a:any[])=>a.map((_,p)=>a[(p-shift+5)%5]);
 fixtures.push({id:`critical-folded-tier-button${button}-${shortsFold?'folded':'live'}`,config:{stacks:rotate([6,6,6,shortsFold?100:1,shortsFold?100:2]),button,smallBlind:1,bigBlind:2,ante:0,betSizes:[.5,1],maxAggressions:null},holes:rotate([['As','Kd'],['Ah','Ks'],['Ad','Kh'],['2s','3s'],['4s','5s']]),board:['Qc','Jc','Tc','4h','5h'],actions:['r:6','call','call',...(shortsFold?['fold','fold']:[])],mode:'passive',seed:91817,excluded:[],independentlyExpected:rotate(shortsFold?[7,7,7,99,98]:[8,7,6,0,0])});
}
for(let n=2;n<=9;n++)for(let button=0;button<n;button++){
 const rng=new Random(238511+n*1009+button*101),board=['Ts','Js','Qs','Ks','As'],deck=Array.from({length:52},(_,c)=>c).filter(c=>!board.includes(cardText(c)));
 for(let i=0;i<2*n;i++){const j=i+rng.integer(deck.length-i);[deck[i],deck[j]]=[deck[j],deck[i]];}
 fixtures.push({id:`fresh-board-tie-${n}way-button${button}`,config:{stacks:Array.from({length:n},(_,p)=>600+(p%3)*200),button,smallBlind:50,bigBlind:100,ante:10,betSizes:[.5,1],maxAggressions:null},holes:Array.from({length:n},(_,p)=>deck.slice(2*p,2*p+2).map(cardText)),board,mode:'passive',seed:91817,excluded:[]});
}

writeFileSync(join(out,'fixtures.json'),JSON.stringify(fixtures,null,2));
const snapshot=(s:HoldemState)=>{
 const cap=s.player<0?0:s.data.remaining[s.player]+s.data.roundBets[s.player],accepted:number[]=[];
 if(s.player>=0)for(let amount=0;amount<=cap+1;amount++){try{s.child('r:'+amount);accepted.push(amount);}catch{}}
 const intervals:number[][]=[];for(const amount of accepted){const last=intervals.at(-1);if(last&&last[1]===amount-1)last[1]=amount;else intervals.push([amount,amount]);}
 return{actor:s.player,street:s.data.street,remaining:s.data.remaining,committed:s.data.committed,bets:s.data.roundBets,folded:s.data.folded,call:s.callCost,minimum:s.canRaise?Math.min(cap,s.minimumRaiseTo):null,maximum:s.canRaise?cap:null,canRaise:s.canRaise,queryMaximum:cap+1,legalRaiseIntervals:intervals,history:s.data.history,pot:s.pot};
};
const traces:any[]=[];
for(const f of fixtures){const rng=new Random(f.seed^0x519a2),deal=new Deal(f.holes.map((h:string[])=>h.map(card)),f.board.map(card),false),config=f.config as HoldemConfig,steps:any[]=[];let s=HoldemState.initial(config,deal);
 try{while(s.player>=0){if(steps.length>=128)throw Error('Authored action bound');const before=snapshot(s);let action=f.actions?.[steps.length];
  if(!action){action=s.callCost?'call':'check';if(f.mode==='mixed'){
   const draw=rng.next();if(s.callCost&&draw<.15)action='fold';else if(s.canRaise&&draw<.5){const cap=s.data.remaining[s.player]+s.data.roundBets[s.player],minimum=Math.min(cap,s.minimumRaiseTo);action='r:'+(rng.next()<.3?cap:minimum+rng.integer(cap-minimum+1));}
  }}
  const next=s.child(action);steps.push({before,action,paid:s.data.remaining[s.player]-next.data.remaining[s.player]});s=next;
 }
 const settlement=s.settle();traces.push({id:f.id,status:'exported',steps,terminal:snapshot(s),settlement,oddChipPots:settlement.pots.filter(p=>p.amount%p.winners.length!==0),integerRaiseQueries:steps.reduce((sum,p)=>sum+p.before.queryMaximum+1,0)});
 }catch(error){traces.push({id:f.id,status:'export-error',steps,error:String(error)});}
 console.log(JSON.stringify({id:f.id,status:traces.at(-1).status,steps:steps.length}));
}
writeFileSync(join(out,'traces.json'),JSON.stringify(traces));
const sources=Object.fromEntries(['src/solver/holdem.ts','src/solver/cards.ts','src/solver/game.ts','scripts/solver-accuracy-rules-replay/export-v6.ts','scripts/solver-accuracy-rules-replay/replay-v3.py'].map(p=>[p,sha(p)]));
writeFileSync(join(out,'manifest.json'),JSON.stringify({schema:'riverlab.independent-rules-replay.v1',frozenAt:new Date().toISOString(),fixtures:fixtures.length,traces:traces.length,sourceHashes:sources,fixturesSha256:sha(join(out,'fixtures.json')),tracesSha256:sha(join(out,'traces.json')),previousReceipt:{path:prior,sha256:sha(prior)},oracleInstallReceiptSha256:sha('output/solver-accuracy-broad/pokerkit-research-v1/install-receipt.json'),oracleWheelSha256:'4e946cc5c48558a9a4583f3a00f13960bd5b719144643104642031552c59ec76',oracleOutcomesViewed:false,candidateScope:'docs/validation/practice-candidate-scope-pot-eligibility-2026-11-14-v6-v1.json',candidateScopeSha256:sha('docs/validation/practice-candidate-scope-pot-eligibility-2026-11-14-v6-v1.json'),gates:{decisions:'exact actor/street/remaining/live bets/call and all integer raise queries; open folds intentionally excluded by local game',pots:'sum nonrefund amounts by original eligible sets, allowing tier merging',ranking:'PokerKit StandardHighHand winners equal local winners for all nonrefund multiway pots',settlement:'exact final stacks only when no odd tied-pot remainder and no declared semantic exclusion'},boundary:'Authored production traces versus independent PokerKit rules/ranking only. No strategy, ICM or broad GTO certificate. Short BB and odd-chip conventions are retained explicit boundaries; no prior artifact/source modified.'},null,2));
if(traces.some(r=>r.status!=='exported'))process.exitCode=1;
