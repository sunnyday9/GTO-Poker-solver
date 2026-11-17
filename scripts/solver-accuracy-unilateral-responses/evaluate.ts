import type {compileGeneralPosition} from '../../src/solver/general-position';
import {Deal,HoldemState} from '../../src/solver/holdem';
import {card} from '../../src/solver/cards';
import {walkGame,observation,MAX_STEPS,moment,add,type PolicyReader} from '../solver-accuracy-variance-baselines/evaluate';
import {publicRead} from './profile';
/** Two actual-game trajectories per IID row: original profile and a fixed
 * responder replacing exactly one player. No updates during evaluation. */
export function evaluateResponse(compiled:ReturnType<typeof compileGeneralPosition>,fixed:PolicyReader,response:PolicyReader,target:number,cards:Buffer,tapes:Buffer,n:number){
 const players=compiled.priors.length,known=compiled.model.board.map(card),stride=2*players+5-known.length,full=(52-known.length)*(51-known.length)/2;
 if(!Number.isInteger(target)||target<0||target>=players||!Number.isInteger(n)||n<2)throw Error('Invalid response evaluation dimensions');
 for(const range of compiled.priors){const total=range.reduce((s,h)=>s+h.weight,0);if(range.length!==full||range.some(h=>h.cards.some(c=>known.includes(c))||Math.abs(h.weight/total-1/full)>1e-12))throw Error('Response evaluator requires declared ALL uniform ranges');}
 if(cards.length!==n*stride||tapes.length!==n*MAX_STEPS*8)throw Error('Wrong response held-out dimensions');
 const raw=Buffer.alloc(n*players*2*8),gains=moment(),baseline=moment(),trial=moment(),coverage={visits:0,trained:0,fallback:0},memo=new Map<string,readonly number[]>();let maximumDepth=0;
 const value=(s:HoldemState)=>{if(!compiled.valuation)return s.returns();const key=s.settle().stacks.join(',');let u=memo.get(key);if(!u){u=compiled.valuation.returns(s);if(memo.size<50000)memo.set(key,u);}return u;};
 for(let i=0;i<n;i++){
  const row=[...cards.subarray(i*stride,(i+1)*stride)],deal=new Deal(Array.from({length:players},(_,p)=>row.slice(2*p,2*p+2)),[...known,...row.slice(2*players)],false),root=new HoldemState(compiled.model.config,deal,compiled.model.data),uniform=(step:number)=>tapes.readDoubleLE((i*MAX_STEPS+step)*8);
  const run=(replace:boolean)=>walkGame(root,s=>{const h=s as HoldemState,o={...observation(h),betting:h.data},r=publicRead(replace&&s.player===target?response:fixed,o);if(replace&&s.player===target){coverage.visits++;if(r.covered||r.abstractCovered)coverage.trained++;else coverage.fallback++;}return r.frequencies;},uniform);
  const a=run(false),b=run(true),u=value(a.terminal as HoldemState),v=value(b.terminal as HoldemState);maximumDepth=Math.max(maximumDepth,a.steps,b.steps);add(baseline,u[target]);add(trial,v[target]);add(gains,v[target]-u[target]);
  for(let p=0;p<players;p++){raw.writeDoubleLE(u[p],(i*2*players+p)*8);raw.writeDoubleLE(v[p],(i*2*players+players+p)*8);}
 }
 return{raw,gains,baseline,trial,coverage,maximumDepth};
}
