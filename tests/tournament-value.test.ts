import { describe,expect,it } from 'vitest';
import { parseText } from '../src/domain/parser';
import { DEMO_TEXT } from '../src/demo';
import { validateObjective } from '../src/analysis/objective';
import type { AnalysisObjective } from '../src/analysis/objective';
import { FieldEquity,settleBounties,tournamentValuation } from '../src/solver/tournament-value';
import { icmEquities } from '../src/solver/icm';
import { card } from '../src/solver/cards';
import { Deal,HoldemState } from '../src/solver/holdem';
import type { Settlement } from '../src/solver/holdem';
import { compileDecisions } from '../src/analysis/session-model';
import { DEFAULT_SESSION_SETTINGS,initialPriors,MultiStreetDecisionSolver } from '../src/solver/session-solver';

const hands=parseText(DEMO_TEXT,'demo.txt','',true).hands;
const input=(hand=hands[3]):Extract<AnalysisObjective,{kind:'icm'}>=>({kind:'icm',version:1,currency:'USD',field:hand.players.map(p=>({player:p.name,stack:p.startingStack,bounty:0})),payouts:[10000],bounty:{kind:'none'},icmSamples:64});
describe('tournament objective interface',()=>{
  it('validates whole-field accounting and canonicalizes profiles without mutating the request',()=>{
    const raw=input(),before=JSON.stringify(raw),a=validateObjective(hands[3],raw);
    expect(JSON.stringify(raw)).toBe(before);expect(a.kind).toBe('icm');if(a.kind!=='icm')throw new Error();
    expect(a.payouts).toHaveLength(hands[3].players.length);
    expect(()=>validateObjective(hands[3],{...raw,field:raw.field.slice(1)})).toThrow('field');
    expect(()=>validateObjective(hands[3],{...raw,field:raw.field.map((p,i)=>({...p,stack:p.stack+(i===0?1:0)}))})).toThrow('match');
    expect(()=>validateObjective(hands[3],{...raw,payouts:[100,200]})).toThrow('descending');
    expect(()=>validateObjective(hands[3],{...raw,currency:'JPY'})).toThrow('currencies');
  });
  it('settles tied eliminations independently of surviving-field ICM',()=>{
    const hand={...hands[3],players:[{name:'A',seat:1,startingStack:100},{name:'B',seat:2,startingStack:50},{name:'C',seat:3,startingStack:50}],button:1};
    const config={stacks:[100,50,50],button:0,smallBlind:1,bigBlind:2,ante:0,betSizes:[1],maxAggressions:1};
    const deal=new Deal([['As','Ah'],['Ks','Kh'],['Qs','Qh']].map(h=>h.map(card)),['2c','3d','7h','8s','Tc'].map(card));
    const state=new HoldemState(config,deal,{actor:-1,street:3,remaining:[0,0,0],committed:[100,50,50],roundBets:[100,50,50],folded:[false,false,false],pending:[false,false,false],lastActedAt:[0,0,0],currentBet:100,lastFullRaise:50,aggressions:1,history:[]});
    const objective=validateObjective(hand,{...input(hand),payouts:[10000,6000,2000]});
    const valuation=tournamentValuation(hand,objective),baseline=icmEquities([100,50,50],[10000,6000,2000]);
    const values=valuation.returns(state);
    expect(state.settle().stacks).toEqual([200,0,0]);expect(values[0]).toBeCloseTo(10000-baseline[0],8);
    expect(values[1]).toBeCloseTo(4000-baseline[1],8);expect(values[2]).toBeCloseTo(4000-baseline[2],8);
    expect(values.reduce((s,v)=>s+v,0)).toBeCloseTo(0,8);
  });
  it('conserves KO/PKO money, splits odd cents, and handles final own-bounty collection',()=>{
    const settlement:Settlement={stacks:[100,100,0],awards:[100,100,0],pots:[],knockouts:[{victim:2,winners:[1,0]}]};
    const ko=settleBounties([0,0,101],settlement,{kind:'ko',winnerCollectsOwn:false});expect(ko.cash).toEqual([50,51,0]);expect(ko.balances).toEqual([0,0,0]);
    const pko=settleBounties([0,0,101],settlement,{kind:'pko',cashBasisPoints:5000,winnerCollectsOwn:false});expect(pko.cash).toEqual([25,25,0]);expect(pko.balances).toEqual([25,26,0]);
    const final=settleBounties([100,501],{stacks:[200,0],awards:[200,0],pots:[],knockouts:[{victim:1,winners:[0]}]},{kind:'pko',cashBasisPoints:5000,winnerCollectsOwn:true},0);
    expect(final.cash).toEqual([601,0]);expect(final.balances).toEqual([0,0]);
  });
  it('uses active mystery-pool expectation without inventing a revealed prize',()=>{
    const settlement:Settlement={stacks:[200,0],awards:[200,0],pots:[],knockouts:[{victim:1,winners:[0]}]};
    expect(settleBounties([0,0],settlement,{kind:'mystery',active:true,remainingPrizes:[100,1000]}).cash).toEqual([550,0]);
    expect(settleBounties([0,0],settlement,{kind:'mystery',active:false,remainingPrizes:[]}).cash).toEqual([0,0]);
    expect(()=>settleBounties([0,0],settlement,{kind:'mystery',active:true,remainingPrizes:[]})).toThrow('pool');
  });
  it('provides repeatable sampled field equities with complete payout allocation',()=>{
    const values=new FieldEquity([10000,5000,1000],11,64,8),stacks=Array(11).fill(100);
    const first=values.evaluate(stacks);expect(values.evaluate(stacks)).toEqual(first);expect(first.reduce((s,v)=>s+v,0)).toBeCloseTo(16000,8);
    expect(values.evaluate([100,...Array(10).fill(0)])).toEqual([10000,...Array(10).fill(0)]);
  });
  it('reuses outside-table rankings without changing the sampled table-player values',()=>{
    const n=100,initial=Array.from({length:n},(_,i)=>100+i),payouts=Array.from({length:40},(_,i)=>10000-i*100),queries=[0,2,5];
    const full=new FieldEquity(payouts,n,32,19),table=new FieldEquity(payouts,n,32,19,queries);
    table.evaluate(initial);
    for(const changes of [[50,180,200],[0,230,200],[200,130,100]]){const stacks=[...initial];queries.forEach((p,i)=>stacks[p]=changes[i]);const expected=full.evaluate(stacks),actual=table.evaluate(stacks);queries.forEach(p=>expect(actual[p]).toBeCloseTo(expected[p],9));}
    expect(()=>table.evaluate(initial.map((n,i)=>i===1?n+1:n))).toThrow('Outside-table');
  });
  it('trains and evaluates with the selected terminal objective and labels currency units',()=>{
    const hand=hands[3],model=compileDecisions(hand).decisions[0],objective=validateObjective(hand,input(hand)),valuation=tournamentValuation(hand,objective);
    const solver=new MultiStreetDecisionSolver(model,initialPriors(hand.players.length),{...DEFAULT_SESSION_SETTINGS,passes:1,evaluationSamples:2,raiseCap:1},valuation);
    for(let i=0;i<solver.groups.length;i++)solver.step();const result=solver.result('sample-budget');
    expect(result.utility?.unit).toBe('minor-currency');expect(result.utility?.currency).toBe('USD');expect(result.node.rows).toHaveLength(1326);
    expect(result.node.rows.every(r=>r.actions.every(a=>Number.isFinite(a.ev)&&Math.abs(a.ev)<=10000))).toBe(true);
  },30000);
});
