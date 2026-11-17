import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {Deal,HoldemState} from '../../src/solver/holdem';
import {card} from '../../src/solver/cards';
import {subsetPrizeEquity} from '../independent-multiway-evaluation/reference';
import {root,legal,child,settlement,type Fixture,type State} from './reference';
const out=process.argv[2];if(existsSync(out))throw Error('Never overwrite terminal audit');mkdirSync(out,{recursive:true});const target=out+'/report.json';
const cases:Fixture[]=JSON.parse(readFileSync('output/solver-accuracy-texas/acceptance-v1/cases.json','utf8')).concat(JSON.parse(readFileSync('output/solver-accuracy-rules-replay/acceptance-v6-v1/cases.json','utf8'))),results:any[]=[];
for(const f of cases){const c=compileGeneralPosition({street:'river',stacks:f.stacks,button:f.button,smallBlind:f.smallBlind,bigBlind:f.bigBlind,ante:f.ante,board:f.board,actions:f.prefix,ranges:f.ranges.map(r=>r.map(h=>h.cards.join('')+':'+h.weight).join(',')),objective:f.objective,payouts:f.payouts}),base=subsetPrizeEquity(f.stacks,f.payouts,f.stacks);let worlds=0,states=0,terminals=0,maxUtilityError=0;
 const deal=(holes:string[][])=>{if(holes.length<f.stacks.length){for(const h of f.ranges[holes.length])if(new Set([...f.board,...holes.flat(),...h.cards]).size===f.board.length+2*holes.length+2)deal([...holes,h.cards]);return;}
  worlds++;const actual=new HoldemState(c.model.config,new Deal(holes.map(h=>h.map(card)),f.board.map(card),false),c.model.data);
  const walk=(p:HoldemState,r:State)=>{states++;const d=p.data;
   if(JSON.stringify([p.player,d.remaining,d.committed,d.roundBets,d.folded,d.history])!==JSON.stringify([r.actor,r.left,r.paid,r.bets,r.folded,r.history]))throw Error('Independent public transition mismatch '+f.id+' '+r.history);
   // Once no player can act, current-bet/pending bookkeeping is inert. The
   // reference clears it eagerly; production can retain pre-terminal fields.
   // Compare actionable betting state before termination, then exact awards.
   if(p.player>=0&&JSON.stringify([d.currentBet,d.lastFullRaise,d.pending,d.lastActedAt])!==JSON.stringify([r.current,r.raise,r.pending,r.acted]))throw Error('Independent active betting state mismatch '+f.id+' '+r.history);
   if(p.player<0){terminals++;const stacks=settlement(f,r,holes);if(JSON.stringify(stacks)!==JSON.stringify(p.settle().stacks))throw Error('Independent integer settlement mismatch '+f.id+' '+r.history);
    const expected=f.objective==='chip-ev'?stacks.map((v,i)=>v-f.stacks[i]):subsetPrizeEquity(stacks,f.payouts,f.stacks).map((v,i)=>v-base[i]),value=c.valuation?c.valuation.returns(p):p.returns();expected.forEach((v,i)=>maxUtilityError=Math.max(maxUtilityError,Math.abs(v-value[i])));if(maxUtilityError>1e-10)throw Error('Independent objective mismatch');return;}
   const actions=legal(f,r);if(JSON.stringify(actions)!==JSON.stringify(p.actions()))throw Error('Independent legal actions mismatch');for(const a of actions)walk(p.child(a),child(f,r,a));
  };walk(actual,root(f));
 };deal([]);results.push({id:f.id,worlds,states,terminals,maxUtilityError,status:'passed'});
}
writeFileSync(target,JSON.stringify({status:'passed',results,boundary:'All reachable public action trees for each compatible authored private world, independent transition/integer settlement/objective comparison. No strategy/equilibrium certificate.'},null,2));console.log(JSON.stringify(results));
