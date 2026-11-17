import {describe,it,expect} from 'vitest';
import {GeneralSolver} from '../src/solver/general-solver';
import {compileGeneralPosition,type GeneralPositionRequest} from '../src/solver/general-position';

function request(street:GeneralPositionRequest['street'],players=3):GeneralPositionRequest{return{street,stacks:Array.from({length:players},(_,p)=>4+p%3),button:players-1,smallBlind:1,bigBlind:2,ante:0,board:['9c','6h','2d','Qs','3c'].slice(0,{preflop:0,flop:3,turn:4,river:5}[street]),actions:[],ranges:['AsAd:0.7,8c8d:0.3','KsKd:0.4,AsKh:0.6','JsJd:0.6,7c7d:0.4','TsTd','5c5d','4c4d'].slice(0,players),objective:'chip-ev',payouts:Array.from({length:players},(_,p)=>100-10*p)};}
function solve(r:GeneralPositionRequest,cache:boolean,updates=128){const c=compileGeneralPosition(r),s=new GeneralSolver(c.model,c.priors,{seed:881,maxUpdates:updates,maxMs:30000,maxInformationSets:250000},c.valuation),internals=s as unknown as {publicCache:{nodes:number;keys:number;maxKeys:number};trainer:{checkpoint():unknown}};
 if(!cache){internals.publicCache.nodes=8192;internals.publicCache.maxKeys=0;}while(s.step()){}return{s,internals};}

describe('shared public betting-state acceleration',()=>{
 it('preserves all committed private-world strategy/RNG state when shared transitions and keys are enabled',()=>{
  for(const [street,players,objective]of [['river',3,'chip-ev'],['river',6,'icm'],['preflop',6,'chip-ev']] as const){
   const r={...request(street,players),objective},cached=solve(r,true),uncached=solve(r,false);
   expect(cached.s.diagnostics().phase).toBe('update-budget');expect(uncached.s.diagnostics().phase).toBe('update-budget');
   expect(cached.internals.trainer.checkpoint()).toEqual(uncached.internals.trainer.checkpoint());expect(cached.s.rootPolicies()).toEqual(uncached.s.rootPolicies());
   expect(cached.internals.publicCache.keys).toBeLessThanOrEqual(cached.internals.publicCache.maxKeys);
   expect(cached.internals.publicCache.nodes).toBeLessThanOrEqual(8192);
  }
 });
 it('retains sampled future-board and private-card distinctions across public-state reuse',()=>{
  const r={...request('preflop'),stacks:[10,12,14]},cached=solve(r,true,256),uncached=solve(r,false,256);
  expect(cached.internals.trainer.checkpoint()).toEqual(uncached.internals.trainer.checkpoint());
  expect(cached.s.diagnostics().informationSets).toBeGreaterThan(20);
 });
 it('keeps off-menu root wagers legal and computed under the original shared operator',()=>{
  const r={...request('preflop'),stacks:[20,24,28]},c=compileGeneralPosition(r);c.model.recordedAction='r:7';
  const run=(disable:boolean)=>{const s=new GeneralSolver(c.model,c.priors,{seed:611,maxUpdates:64,maxMs:30000});if(disable){const cache=(s as unknown as {publicCache:{nodes:number;maxKeys:number}}).publicCache;cache.nodes=8192;cache.maxKeys=0;}while(s.step()){}return s;};
  const a=run(false),b=run(true);expect(a.rootActions()).toContain('r:7');expect(a.rootPolicies()).toEqual(b.rootPolicies());
 });
});
