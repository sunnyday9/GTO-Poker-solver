import {describe,it,expect} from 'vitest';
import {compileGeneralPosition} from '../src/solver/general-position';
import type {GeneralPositionRequest} from '../src/solver/general-position';
import {GeneralSolver} from '../src/solver/general-solver';
import {RangeProfileCfr} from '../src/solver/range-profile';
import {HoldemState} from '../src/solver/holdem';
import {publicDeal} from '../src/analysis/session-model';
import {card,cardText} from '../src/solver/cards';
import {evaluate} from '../scripts/texas-benchmark/finite';

function request(street:GeneralPositionRequest['street'],ranges=['QcQd','AcAd'],stacks=[3,3]):GeneralPositionRequest{return{street,stacks,button:0,smallBlind:1,bigBlind:2,ante:0,board:['Kd','7c','2h','Ts','3d'].slice(0,{preflop:0,flop:3,turn:4,river:5}[street]),actions:[],ranges,objective:'chip-ev',payouts:[100,0]};}
function trained(position:GeneralPositionRequest,updates:number){const c=compileGeneralPosition(position),solver=new GeneralSolver(c.model,c.priors,{seed:41,maxUpdates:updates,maxMs:30000,maxInformationSets:250000});while(solver.step()){}return{c,solver};}
describe('range-vector discounted CFR',()=>{
 it('repairs the minimized flop through the public interface and independently measures the complete profile',()=>{
  const{c,solver}=trained(request('flop'),64),game={pot:4,behind:1,bigBlind:2,ranges:c.priors.map(r=>r.map(h=>({cards:h.cards.map(cardText),weight:h.weight}))),root:{board:c.model.board,actor:1,paid:[0,0],round:[0,0],pending:[true,true],lastRaise:2,history:c.model.data.history,folded:null,terminal:false}};
  const result=evaluate(game,(s,h,a)=>solver.policyAt(s.actor,h.cards.map(card),s.board.map(card),s.history,a).frequencies);
  expect(result.normalizedGains.every(v=>v<.01)).toBe(true);expect(solver.diagnostics().traversal).toBe('range-vector-full-chance');expect(solver.diagnostics().continuationFallbackRate).toBe(0);
 },15000);
 it('makes correct real preflop decisions against an exhaustive independent equity control',()=>{
  // All1,712,304 boards independently enumerated in preflop-reference.md:
  // AAequity2,792,667/3,424,608. Fold−1;call4*equity−2.
  const equity=2792667/3424608;
  for(const [ranges,eq]of [[['AsAd','QcQd'],equity],[['QcQd','AsAd'],1-equity]] as const){
   const{solver}=trained(request('preflop',[...ranges],[2,3]),10000),row=solver.rootPolicies()[0],call=row.frequencies[row.actions.indexOf('call')],ev=call*(4*eq-2)+(1-call)*-1;
   expect(Math.max(-1,4*eq-2)-ev).toBeLessThan(.01);expect(solver.diagnostics().traversal).toBe('range-vector-public-chance');
  }
 });
 it('trains a broad/deep preflop root with bounded public outcome sampling and all legal wager choices',()=>{
  const{solver}=trained(request('preflop',['QQ+,AKs','JJ+,AQs'],[200,200]),128),row=solver.rootPolicies()[0];
  expect(solver.diagnostics()).toMatchObject({traversal:'range-vector-public-outcome',updates:128,quality:'unmeasured'});
  expect(row.actions).toContain('r:200');expect(row.actions.filter(a=>a.startsWith('r:')).length).toBeGreaterThan(1);expect(row.covered).toBe(true);
 });
 it('bounds preflop card-cache growth independently of information-set count',()=>{
  const c=compileGeneralPosition(request('preflop',['AsAd','QcQd'],[2,3])),root=new HoldemState(c.model.config,publicDeal(2,[]),c.model.data),solver=new RangeProfileCfr(c.model,c.priors,{seed:41,maxUpdates:10000,maxMs:30000,maxInformationSets:100},root);
  while(solver.step()){}expect(solver.storage.informationSets).toBe(1);expect(solver.storage.cachedBoards).toBeLessThanOrEqual(8192);expect(solver.storage.cardCacheBytes).toBeLessThanOrEqual(16*1024*1024);
 });
 it('rejects impossible joint ranges and removes individually valid but impossible root hands',()=>{
  const bad=compileGeneralPosition(request('river',['AsAd','AsAd']));expect(()=>new GeneralSolver(bad.model,bad.priors)).toThrow('mutually compatible');
  const good=compileGeneralPosition(request('river',['AsAd,QcQd','AsAd'])),solver=new GeneralSolver(good.model,good.priors,{maxUpdates:8});while(solver.step()){}
  expect(solver.priors[0]).toHaveLength(1);expect(solver.priors[0][0].cards.map(cardText).sort()).toEqual(['Qc','Qd']);
 });
 it('does not commit a truncated range pass or claim a quality certificate',()=>{
  const c=compileGeneralPosition(request('flop',['QQ,JJ','AA,KK'])),solver=new GeneralSolver(c.model,c.priors,{maxUpdates:10,maxMs:30000,maxInformationSets:100});while(solver.step()){}
  expect(solver.diagnostics()).toMatchObject({phase:'resource-limit',quality:'unmeasured'});expect(solver.diagnostics().informationSets).toBeLessThanOrEqual(100);
 });
});
