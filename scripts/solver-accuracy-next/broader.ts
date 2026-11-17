// Frozen authored strata: independent finite river gains plus preflop execution.
import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {GeneralSolver} from '../../src/solver/general-solver';
import {card,cardText} from '../../src/solver/cards';
import {evaluateRiver,root as referenceRoot,type Fixture} from './river-reference';
const mode=process.argv[2],out=resolve(process.argv[3]);
const sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
if(mode==='prepare'){
 if(existsSync(out))throw Error('Never overwrite protocol');mkdirSync(out,{recursive:true});
 const cases:any[]=[],board=['9c','6h','2d','Qs','3c'],cards=['AsAd','KsKd','JhJd','TsTd','8s8d','7s7d','5s5d','4s4d','AcAh'];
 const hands=(s:string)=>[{cards:s.match(/../g)!,weight:1}];
 for(const stack of [10,20,40,80,200])for(const button of [0,1]){
  const f:Fixture={id:`river-${stack/2}bb-button${button}`,stacks:[stack,stack+4],button,smallBlind:1,bigBlind:2,ante:1,board,prefix:[],ranges:[hands('AsAd'),hands('KsKd')],objective:'chip-ev',payouts:[100,40]};
  f.ranges[0].push({cards:['Js','Jd'],weight:.4});f.ranges[1].push({cards:['7s','7d'],weight:.7});
  // Deep-stack all-in decisions bound independent reference work; shallow
  // games retain the complete opening / raise / re-raise action tree.
  if(stack>=40){const r=referenceRoot(f);f.prefix=r.history.filter(a=>a!=='/').map(a=>a.slice(a.indexOf(':')+1));f.prefix.push('r:'+(stack+(r.actor===1?4:0)-3));}
  cases.push({kind:'river',fixture:f});
 }
 for(const players of [3,6,9])for(const objective of ['chip-ev','icm'] as const){
  const f:Fixture={id:`river-${players}way-${objective}`,stacks:Array.from({length:players},(_,p)=>players===9?4:4+(p%3)),button:players-1,smallBlind:1,bigBlind:2,ante:0,board,prefix:[],ranges:cards.slice(0,players).map(hands),objective,payouts:Array.from({length:players},(_,p)=>100-10*p)};
  // These are exact but narrow-range multiplayer controls, not a broad
  // multiplayer equilibrium or ordinary-practice accuracy certificate.
  cases.push({kind:'river',fixture:f});
 }
 for(const players of [2,6,9])for(const bb of [5,10,20,40,100])for(const objective of ['chip-ev','icm'] as const){
  const stacks=Array.from({length:players},(_,p)=>bb*2+(p%3)*2),actions=bb===5?[]:bb===10?['call']:bb===20?['r:5']:bb===40?['r:5','r:14']:['r:5','r:14','r:32'];
  cases.push({kind:'preflop-execution',id:`preflop-${players}way-${bb}bb-${objective}`,position:{street:'preflop',stacks,button:players-1,smallBlind:1,bigBlind:2,ante:bb===5?0:1,board:[],actions,ranges:Array(players).fill('22+,A2s+,KTs+,QJs'),objective,payouts:Array.from({length:players},(_,p)=>100-10*p)}});
 }
 const text=JSON.stringify(cases,null,2)+'\n';writeFileSync(join(out,'cases.json'),text);writeFileSync(join(out,'input-receipt.json'),JSON.stringify({frozenAt:new Date().toISOString(),cases:cases.length,casesSha256:sha(join(out,'cases.json')),outcomesViewed:false,gates:{chip:'max unilateral gain <=1% root pot',icm:'max unilateral prize gain <=1% total payouts'},referenceNodeLimit:25000,boundary:'Small exact finite river controls; deeper preflop execution is ungraded.'},null,2));
 console.log(JSON.stringify({out,cases:cases.length}));
}else if(mode==='run'){
 const target=resolve(process.argv[4]);if(existsSync(join(target,'report.json')))throw Error('Never overwrite results');mkdirSync(target,{recursive:true});
 const manifest=JSON.parse(readFileSync(join(out,'manifest.json'),'utf8'));for(const [p,h]of Object.entries(manifest.sourceHashes))if(sha(join(out,'source',p))!==h)throw Error('Frozen source drift '+p);
 const receipt=JSON.parse(readFileSync(join(out,'input-receipt.json'),'utf8'));if(sha(join(out,'cases.json'))!==receipt.casesSha256)throw Error('Input drift');
 const cases=JSON.parse(readFileSync(join(out,'cases.json'),'utf8')),results:any[]=[];
 for(const c of cases){const id=c.fixture?.id??c.id,start=performance.now();let result:any;
  try{
   const f:Fixture=c.fixture,position=c.kind==='river'?{street:'river' as const,stacks:f.stacks,button:f.button,smallBlind:f.smallBlind,bigBlind:f.bigBlind,ante:f.ante,board:f.board,actions:f.prefix,ranges:f.ranges.map(r=>r.map(h=>h.cards.join('')+':'+h.weight).join(',')),objective:f.objective,payouts:f.payouts}:c.position;
   const compiled=compileGeneralPosition(position),solver=new GeneralSolver(compiled.model,compiled.priors,{seed:31019,maxMs:5000,maxUpdates:c.kind==='river'?100000:128,maxInformationSets:250000},compiled.valuation);while(solver.step()){}
   const diagnostics=solver.diagnostics();
   if(c.kind==='river'){
    const r=referenceRoot(f),d=compiled.model.data;if(JSON.stringify([r.actor,r.history,r.left,r.paid,r.bets,r.current,r.raise])!==JSON.stringify([d.actor,d.history,d.remaining,d.committed,d.roundBets,d.currentBet,d.lastFullRaise]))throw Error('Independent public state mismatch');
    const evaluation=evaluateRiver(f,(s,h,a)=>solver.policyAt(s.actor,h.cards.map(card),f.board.map(card),s.history,a).frequencies,receipt.referenceNodeLimit),scale=f.objective==='chip-ev'?evaluation.rootPot:f.payouts.reduce((a,b)=>a+b,0);
    result={id,kind:c.kind,status:'evaluated',diagnostics,evaluation,gateScale:scale,gateUnit:evaluation.unit,grade:evaluation.gains.every(v=>v<=.01*scale)};
   }else result={id,kind:c.kind,status:'execution-only',diagnostics,grade:null,quality:'unverified',root:solver.rootPolicies().map(r=>({...r,cards:r.cards.map(cardText)}))};
  }catch(error){result={id,kind:c.kind,status:'execution-failure',grade:null,error:String(error),stack:(error as Error).stack};}
  result.elapsedMs=performance.now()-start;results.push(result);const file=join(target,id+'.json');if(existsSync(file))throw Error('Never overwrite result row');writeFileSync(file,JSON.stringify(result,null,2));console.log(JSON.stringify({id,status:result.status,grade:result.grade,gains:result.evaluation?.gains,error:result.error}));
 }
 writeFileSync(join(target,'report.json'),JSON.stringify({inputReceiptSha256:sha(join(out,'input-receipt.json')),expected:cases.length,results,boundary:receipt.boundary},null,2));
}else throw Error('Expected prepare/run');
