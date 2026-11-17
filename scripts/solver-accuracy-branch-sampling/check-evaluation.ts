import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {card,cardText} from '../../src/solver/cards';
import {Random} from '../../src/solver/game';
import {evaluate} from '../solver-accuracy-deferred-allocation/evaluate';
import {evaluate as previous,MAX_STEPS,DEVIATIONS,deviationAction,type PolicyReader} from '../solver-accuracy-variance-baselines/evaluate';
import {proposePrivate,completeBoard} from '../solver-accuracy-variance-baselines/weighted-deals';
import {root,legal,child,settlement,type State} from '../solver-accuracy-contested-betting/reference';
import {subsetPrizeEquity} from '../independent-multiway-evaluation/reference';
import {allCases} from './cases';
import {bettingData} from './finite';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const checks=[];
const reader:PolicyReader={policyAt:(p,own,_board,history,actions)=>{const values=actions.map((_,i)=>1+(i+p+own[0]+history.length)%3),sum=values.reduce((a,b)=>a+b,0);return{frequencies:values.map(v=>v/sum),covered:false};}};
for(const[k,c]of allCases().entries()){
 const compiled=compileGeneralPosition(c.position),known=compiled.model.board.map(card),players=compiled.priors.length,n=16,stride=2*players+5-known.length,cards=Buffer.alloc(n*stride),tapes=Buffer.alloc(n*MAX_STEPS*8),rng=new Random(193901+k),choose=(upper:number)=>Math.floor(rng.next()*upper);
 for(let i=0;i<n;i++){let holes:number[][]|null=null;if(c.tickets){let attempts=0;while(!holes){assert.ok(++attempts<10000);holes=proposePrivate(c.tickets,known,choose);}}else{const available=Array.from({length:52},(_,i)=>i).filter(v=>!known.includes(v));for(let j=0;j<2*players;j++){const at=j+choose(available.length-j);[available[j],available[at]]=[available[at],available[j]];}holes=Array.from({length:players},(_,p)=>available.slice(2*p,2*p+2));}const row=[...holes.flat(),...completeBoard(holes,known,5-known.length,choose)];row.forEach((v,j)=>cards[i*stride+j]=v);for(let j=0;j<MAX_STEPS;j++)tapes.writeDoubleLE(rng.next(),(i*MAX_STEPS+j)*8);}
 const directory=join(out,String(k));mkdirSync(directory);writeFileSync(join(directory,'cards.u8'),cards);writeFileSync(join(directory,'actions.f64'),tapes);
 const a=evaluate(compiled,reader,cards,tapes,n,[],c.tickets??undefined),b=previous(compiled,reader,cards,tapes,n,c.tickets??undefined);assert.ok(a.raw.equals(b.raw));let maximumIndependentFinitePayoffError:number|null=null;
 if(c.fixture){const f=c.fixture,base=subsetPrizeEquity(f.stacks,f.payouts,f.stacks);maximumIndependentFinitePayoffError=0;
  for(let i=0;i<n;i++){const holes=Array.from({length:players},(_,p)=>[cards[i*stride+2*p],cards[i*stride+2*p+1]]),uniform=(step:number)=>tapes.readDoubleLE((i*MAX_STEPS+step)*8),roll=(target:number,d:number)=>{let s:State=root(f),step=0;while(s.actor>=0){assert.ok(step<MAX_STEPS);const actions=legal(f,s),p=s.actor,policy=target===p?actions.map(a=>Number(a===deviationAction(actions,DEVIATIONS[d]))):reader.policyAt(p,holes[p],known,s.history,actions).frequencies,u=uniform(step++);let cumulative=0,selected=actions.length-1;for(let a=0;a<actions.length;a++){cumulative+=policy[a];if(u<cumulative){selected=a;break;}}s=child(f,s,actions[selected]);}const final=settlement(f,s,holes.map(h=>h.map(cardText)));return f.objective==='chip-ev'?final.map((v,p)=>v-f.stacks[p]):subsetPrizeEquity(final,f.payouts,f.stacks).map((v,p)=>v-base[p]);};
   const baseline=roll(-1,0);for(let p=0;p<players;p++){const record=(actual:number,index:number)=>{const error=Math.abs(actual-a.raw.readDoubleLE(index*8));maximumIndependentFinitePayoffError=Math.max(maximumIndependentFinitePayoffError!,error);assert.ok(error<1e-8);};record(baseline[p],(i*players+p)*5);for(let d=0;d<4;d++)record(roll(p,d)[p],(i*players+p)*5+d+1);}
  }
  assert.deepEqual(bettingData(root(f)),compiled.model.data);
 }
 checks.push({id:c.id,status:'passed',deterministicQualificationRows:n,compositeMatchesPriorPayoffBytes:true,weighted:!!c.tickets,maximumIndependentFinitePayoffError});
}
assert.equal(checks.length,12);writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,boundary:'Deterministic mechanical qualification draws, not IID quality evidence or model selection. No trained policy is evaluated. Six finite regressions additionally match independent wager/settlement/subset-ICM rollouts; full public DTO matching is a separate control.'},null,2));console.log(JSON.stringify({status:'passed',roots:checks.length,finiteIndependentRoots:checks.filter(c=>c.maximumIndependentFinitePayoffError!==null).length}));
