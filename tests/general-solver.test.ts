import { describe,it,expect } from 'vitest';
import { compileGeneralPosition,parseGeneralRange } from '../src/solver/general-position';
import type { GeneralPositionRequest } from '../src/solver/general-position';
import { GeneralSolver } from '../src/solver/general-solver';
import { card,cardText } from '../src/solver/cards';
import { initialPriors } from '../src/solver/session-solver';
import { Deal,HoldemState } from '../src/solver/holdem';
import type { ActorQuery } from '../src/practice/session';
import { actorQuery,start,defaults,act,current,restore } from '../src/practice/session';
import { computeSharedPolicy } from '../src/practice/shared-policy';
import { beliefPriors } from '../src/practice/belief';
import { Random } from '../src/solver/game';
import { chanceCfrIteration } from '../src/solver/chance-cfr';
import { OutcomeCfr } from '../src/solver/outcome-cfr';
import { kuhnWorlds } from '../src/solver/kuhn';
import { exactMetrics } from '../src/solver/metrics';

function position(players=2,street:GeneralPositionRequest['street']='preflop'):GeneralPositionRequest{return{street,stacks:Array(players).fill(200),button:0,smallBlind:1,bigBlind:2,ante:0,board:['2c','5d','8h','Js','2d'].slice(0,({preflop:0,flop:3,turn:4,river:5})[street]),actions:[],ranges:Array(players).fill('ALL'),objective:'chip-ev',payouts:Array.from({length:players},(_,i)=>1000-i*50)};}
function finalQuery():ActorQuery{
 const cards=(text:string)=>text.match(/../g)!.map(card),holes=[cards('AdAh'),cards('KdKh')],board=cards('2c5d8hJs2d'),config={stacks:[3,3],button:0,smallBlind:1,bigBlind:2,ante:0,betSizes:[.5,1],maxAggressions:null};
 let state=HoldemState.initial(config,new Deal(holes,board,false));for(const a of ['call','check','check','check','check','check','check','r:1'])state=state.child(a);
 return{identity:'shared-final-choice',seed:64361,own:holes[1],objective:'chip-ev',payouts:[100,40],pending:[],model:{schema:'riverlab.decision.v1',cursor:8,street:'river',actor:1,actors:['Seat1','Seat2'],board:board.map(cardText),config,data:structuredClone(state.data),recordedAction:'call'},belief:{schema:'riverlab.practice-belief.v1',cursor:8,history:[...state.data.history],objective:'chip-ev',weights:initialPriors(2).map((range,p)=>range.map(h=>Number(h.cards.every(c=>holes[p].includes(c)))))}};
}
describe('shared all-position solver',()=>{
 it('expands common range notation exactly and rejects overlaps or blocked-only ranges',()=>{
  expect(parseGeneralRange('QQ+,AKs')).toHaveLength(22);
  expect(parseGeneralRange('JJ-77')).toHaveLength(30);
  expect(parseGeneralRange('AQs-A9s')).toHaveLength(16);
  expect(parseGeneralRange('AsKd:0.5')[0].weight).toBe(.5);
  expect(parseGeneralRange('ALL',['As','Kd','7c'])).toHaveLength(1176);
  expect(()=>parseGeneralRange('AA,QQ+')).toThrow('Overlapping');
  expect(()=>parseGeneralRange('AsKd',['As','Kd','7c'])).toThrow('no board-compatible');
 });
 it('compiles every street with legal public accounting for heads-up, six and nine players',()=>{
  for(const players of [2,6,9])for(const street of ['preflop','flop','turn','river'] as const)for(const objective of ['chip-ev','icm'] as const){
   const request={...position(players,street),objective},compiled=compileGeneralPosition(request),solver=new GeneralSolver(compiled.model,compiled.priors,{seed:7,maxUpdates:4,maxMs:10000,maxInformationSets:1000},compiled.valuation);
   while(solver.step()){}
   const d=solver.diagnostics(),rows=solver.rootPolicies();
   expect(d.quality).toBe('unmeasured');expect(d.updates).toBeGreaterThan(0);expect(d.rootTotal).toBe(rows.length);
   expect(compiled.model.board).toEqual(request.board);
   expect(compiled.pot+compiled.remaining.reduce((s,v)=>s+v,0)).toBe(players*200);
   expect(rows.every(r=>r.frequencies.every(Number.isFinite)&&Math.abs(r.frequencies.reduce((s,v)=>s+v,0)-1)<1e-9)).toBe(true);
   expect(d.phase).toBe('update-budget');
  }
 });
 it('can reconstruct a facing-bet position and any preflop seat without using private cards',()=>{
  const facing=compileGeneralPosition({...position(2,'flop'),actions:['call','check','r:4']});
  const solver=new GeneralSolver(facing.model,facing.priors,{maxUpdates:4,maxMs:10000});
  expect(solver.rootActions()).toContain('call');expect(solver.rootActions()).toContain('fold');
  for(let folds=0;folds<4;folds++){const p=compileGeneralPosition({...position(6),actions:Array(folds).fill('fold')});expect(p.model.actor).toBe((3+folds)%6);}
 });
 it('can place every seat to act at every street for each supported player count',()=>{
  for(let players=2;players<=9;players++)for(const street of ['preflop','flop','turn','river'] as const){
   const actors=new Set<number>();
   for(let button=0;button<players;button++){const p=compileGeneralPosition({...position(players,street),button});actors.add(p.model.actor);expect(p.pot+p.remaining.reduce((s,v)=>s+v,0)).toBe(players*200);}
   expect(actors.size).toBe(players);
  }
 });
 it('conditions weighted joint ranges on card collisions before learning terminal actions',()=>{
  const query=finalQuery(),solver=new GeneralSolver(query.model,[parseGeneralRange('AsAd:0.5,QcQd:0.5'),parseGeneralRange('KdKh:0.8,AsKh:0.2')],{seed:41,maxUpdates:10000,maxMs:10000,maxInformationSets:1000});while(solver.step()){}
  const kings=solver.rootPolicy(['Kd','Kh'].map(card)),blocked=solver.rootPolicy(['As','Kh'].map(card));
  // KK calls: half wins(+3), half loses(-3), versus folding(-2).
  // AsKh removes AsAd entirely; it always loses to QQ, so must fold.
  expect(kings.frequencies[kings.actions.indexOf('call')]).toBeGreaterThan(.9);
  expect(blocked.frequencies[blocked.actions.indexOf('fold')]).toBeGreaterThan(.99);
 });
 it('uses the very same public profile in practice, with a known dominated final call',()=>{
  const query=finalQuery(),shared=computeSharedPolicy(query,10000,128),solver=new GeneralSolver(query.model,beliefPriors(query.belief,2),{seed:query.seed,maxUpdates:128,maxMs:10000,maxInformationSets:60000});while(solver.step()){}
  expect(shared.record.distribution).toEqual(solver.rootPolicy(query.own).actions.map((id,i)=>({id,frequency:solver.rootPolicy(query.own).frequencies[i]})));
  // Independent accounting: folding returns-2; calling returns-3 chips.
  expect(shared.record.distribution.find(a=>a.id==='call')!.frequency).toBeLessThan(.01);
  expect(shared.record.engine).toBe('general-range-dcfr-v9');expect(shared.record.solver?.selectedRowSource).toBe('trained-average');
 });
 it('restores shared-engine metadata as supplied evidence and keeps the actor view isolated',()=>{
  let session=start({...defaults(),objective:'chip-ev'},new Random(17),91),query=actorQuery(session);
  const changed=structuredClone(session),hand=current(changed),actor=query.model.actor,available=Array.from({length:52},(_,i)=>i).filter(c=>!query.own.includes(c));let offset=0;
  hand.holes=hand.holes.map((cards,p)=>p===actor?cards:available.slice(offset,offset+=2));hand.board=available.slice(offset,offset+5);
  expect(actorQuery(changed)).toEqual(query);
  const reply=computeSharedPolicy(query,10000,16);session=act(session,reply.action,reply.record,query.identity,reply.belief);
  const restored=restore(JSON.stringify(session));expect(current(restored).moves[0].policy).toMatchObject({engine:'general-range-dcfr-v9',revision:'shared-general-profile-v9',supplied:true});
  const v8=structuredClone(session),v8record=current(v8).moves[0].policy!;v8record.engine='general-range-dcfr-v8';v8record.revision='shared-general-profile-v8';
  expect(current(restore(JSON.stringify(v8))).moves[0].policy).toMatchObject({engine:'general-range-dcfr-v8',revision:'shared-general-profile-v8',supplied:true});
  const v7=structuredClone(session),v7record=current(v7).moves[0].policy!;v7record.engine='general-range-dcfr-v7';v7record.revision='shared-general-profile-v7';
  expect(current(restore(JSON.stringify(v7))).moves[0].policy).toMatchObject({engine:'general-range-dcfr-v7',revision:'shared-general-profile-v7',supplied:true});
  v7record.solver!.traversal='adaptive-action-sampling';expect(()=>restore(JSON.stringify(v7))).toThrow('metadata');
  const v6=structuredClone(session),lastProfile=current(v6).moves[0].policy!;lastProfile.engine='general-range-dcfr-v6';lastProfile.revision='shared-general-profile-v6';
  expect(current(restore(JSON.stringify(v6))).moves[0].policy).toMatchObject({engine:'general-range-dcfr-v6',revision:'shared-general-profile-v6',supplied:true});
  const mixed=structuredClone(session);current(mixed).moves[0].policy!.revision='shared-general-profile-v6';expect(()=>restore(JSON.stringify(mixed))).toThrow('metadata');
  const v5=structuredClone(session),previousProfile=current(v5).moves[0].policy!;previousProfile.engine='general-range-dcfr-v5';previousProfile.revision='shared-general-profile-v5';
  expect(current(restore(JSON.stringify(v5))).moves[0].policy).toMatchObject({engine:'general-range-dcfr-v5',revision:'shared-general-profile-v5',supplied:true});
  const v4=structuredClone(session),cached=current(v4).moves[0].policy!;cached.engine='general-range-dcfr-v4';cached.revision='shared-general-profile-v4';
  expect(current(restore(JSON.stringify(v4))).moves[0].policy).toMatchObject({engine:'general-range-dcfr-v4',revision:'shared-general-profile-v4',supplied:true});
  const previous=structuredClone(session),old=current(previous).moves[0].policy!;old.engine='general-range-dcfr-v3';old.revision='shared-general-profile-v3';old.solver!.traversal='outcome-sampling';
  expect(current(restore(JSON.stringify(previous))).moves[0].policy).toMatchObject({engine:'general-range-dcfr-v3',revision:'shared-general-profile-v3',supplied:true});
  const legacy=structuredClone(session),record=current(legacy).moves[0].policy!;record.engine='general-profile-hybrid-cfr-v2';record.revision='shared-general-profile-v2';record.solver!.traversal='outcome-sampling';delete record.solver!.coverageBasis;
  expect(current(restore(JSON.stringify(legacy))).moves[0].policy).toMatchObject({engine:'general-profile-hybrid-cfr-v2',revision:'shared-general-profile-v2',supplied:true});
  const corrupt=structuredClone(session);current(corrupt).moves[0].policy!.solver!.rootTotal=0;expect(()=>restore(JSON.stringify(corrupt))).toThrow('metadata');
 });
 it('propagates a legal human off-menu wager through the same shared public solver',()=>{
  let session=start({...defaults(),hero:3,objective:'chip-ev'},new Random(17),91);session=act(session,'r:137');
  const query=actorQuery(session);expect(query.pending?.map(e=>e.action)).toEqual(['r:137']);
  const reply=computeSharedPolicy(query,10000,32);session=act(session,reply.action,reply.record,query.identity,reply.belief);
  expect(current(session).belief?.cursor).toBe(2);expect(actorQuery(session).pending).toEqual([]);
  expect(restore(JSON.stringify(session)).hands[0].belief).toEqual(current(session).belief);
 });
 it('checks the full-action estimator against Kuhn value with a skewed chance proposal',()=>{
  const worlds=kuhnWorlds(),proposal=[.5,.1,.1,.1,.1,.1],rng=new Random(41),trainer=new OutcomeCfr(41);
  for(let i=0;i<20000;i++){const index=rng.choose(proposal);chanceCfrIteration(trainer,worlds[index].state,2,worlds[index].probability/proposal[index]);}
  const quality=exactMetrics(worlds,state=>trainer.policy(state));
  expect(Math.abs(quality.value[0]+1/18)).toBeLessThan(.02);expect(quality.exploitability).toBeLessThan(.02);
  const before=trainer.checkpoint();expect(()=>chanceCfrIteration(trainer,worlds[0].state,2,1,1)).toThrow();expect(trainer.checkpoint()).toEqual(before);
 });
 it('reports bounded computation and unknown rows without turning them into a quality claim',()=>{
  const p=compileGeneralPosition(position()),solver=new GeneralSolver(p.model,p.priors,{maxUpdates:1,maxMs:10000,maxInformationSets:1000});while(solver.step()){}
  expect(solver.diagnostics()).toMatchObject({quality:'unmeasured',phase:'update-budget',updates:1});expect(solver.rootPolicies().some(r=>r.source==='uniform-untrained')).toBe(true);
  expect(()=>new GeneralSolver(p.model,p.priors,{maxMs:0})).toThrow('budget');
 });
});
