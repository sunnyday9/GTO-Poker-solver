import {describe,it,expect} from 'vitest';
import type {GameState} from '../src/solver/game';
import {OutcomeCfr} from '../src/solver/outcome-cfr';
import {supportedOutcomeIteration} from '../src/solver/supported-outcome-cfr';
import {OutcomeDeadline} from '../src/solver/supported-outcome-cfr';
import {chanceCfrIteration} from '../src/solver/chance-cfr';
import {kuhnWorlds} from '../src/solver/kuhn';
import {exactMetrics} from '../src/solver/metrics';
import {Random} from '../src/solver/game';

class ReplyGame implements GameState {
 constructor(readonly history:number[]=[]){ }
 get player(){return [1,0,-1][this.history.length];}
 actions(){return this.player<0?[]:['a','b'];}
 child(action:string){return new ReplyGame([...this.history,action==='a'?0:1]);}
 informationKey(){return this.history.length?'reply:'+this.history[0]:'opponent';}
 returns(){const v=this.history[0]===this.history[1]?3:-2;return[v,-v,0];}
}
const make=()=>{const t=new OutcomeCfr(71);for(const [key,regrets]of [['opponent',[0,1]],['reply:0',[.3,.7]],['reply:1',[.3,.7]]] as const)t.nodes.set(key,{actions:['a','b'],regrets:[...regrets],sums:[1,9],visits:10});return t;};
class NeedChoice extends Error {constructor(readonly probabilities:readonly number[]){super('Need exact proposal draw');}}
describe('supported outcome sampling',()=>{
 it('preserves own-reach averages after a zero-policy opponent action',()=>{
  const means=new Map([['reply:0',[0,0]],['reply:1',[0,0]]]);let mass=0;
  const enumerate=(tape:number[],probability:number)=>{
   const trainer=make();let cursor=0;trainer.rng.choose=p=>{if(cursor===tape.length)throw new NeedChoice(p);return tape[cursor++];};
   try{supportedOutcomeIteration(trainer,new ReplyGame(),0);mass+=probability;for(const [key,mean]of means){const row=trainer.nodes.get(key)!;mean[0]+=probability*(row.sums[0]-1);mean[1]+=probability*(row.sums[1]-9);}}
   catch(error){if(!(error instanceof NeedChoice))throw error;for(let a=0;a<error.probabilities.length;a++)if(error.probabilities[a]>0)enumerate([...tape,a],probability*error.probabilities[a]);}
  };enumerate([],1);expect(mass).toBeCloseTo(1,14);
  for(const mean of means.values()){expect(mean[0]).toBeCloseTo(.3,13);expect(mean[1]).toBeCloseTo(.7,13);}
 });
 it('matches complete three-action full-CFR regret and own-average means across two opponents',()=>{
  class ThreeActions implements GameState {
   constructor(readonly h:number[]=[]){ }
   get player(){return [0,1,2,0,-1][this.h.length];}
   actions(){return this.player<0?[]:['0','1','2'];}
   child(a:string){return new ThreeActions([...this.h,Number(a)]);}
   informationKey(){return JSON.stringify([this.player,this.h]);}
   returns(){const [a,b,c,d]=this.h,u=2*a-3*b+c+4*d-5;return[u,-u/2+c,-u/2-c];}
  }
  const root=new ThreeActions(),populated=()=>{const t=new OutcomeCfr(51),visit=(s:ThreeActions)=>{if(s.player<0)return;const regrets=s.player===1?[0,1,0]:s.player===2?[.7,.2,.1]:s.h.length?[.2,.5,.3]:[.1,.3,.6];t.nodes.set(s.informationKey(),{actions:[...s.actions()],regrets:[...regrets],sums:[1,9,2],visits:10});s.actions().forEach(a=>visit(s.child(a)));};visit(root);return t;};
  const exact=populated(),before=exact.checkpoint();chanceCfrIteration(exact,root,3,.37,1000,7);
  const means=new Map(before.nodes.map(([k])=>[k,{regrets:[0,0,0],sums:[0,0,0]}]));let mass=0;
  const enumerate=(tape:number[],probability:number)=>{
   const t=populated();let cursor=0;t.rng.choose=p=>{if(cursor===tape.length)throw new NeedChoice(p);return tape[cursor++];};
   try{supportedOutcomeIteration(t,root,0,{importance:.37,iterationWeight:7});mass+=probability;for(const [k,old]of before.nodes){const n=t.nodes.get(k)!,m=means.get(k)!;for(let a=0;a<3;a++){m.regrets[a]+=probability*(n.regrets[a]-old.regrets[a]);m.sums[a]+=probability*(n.sums[a]-old.sums[a]);}}}
   catch(error){if(!(error instanceof NeedChoice))throw error;for(let a=0;a<error.probabilities.length;a++)enumerate([...tape,a],probability*error.probabilities[a]);}
  };enumerate([],1);expect(mass).toBeCloseTo(1,13);
  for(const [k,old]of before.nodes){const n=exact.nodes.get(k)!,m=means.get(k)!,target=JSON.parse(k)[0]===0;for(let a=0;a<3;a++){expect(m.regrets[a]).toBeCloseTo(target?n.regrets[a]-old.regrets[a]:0,11);expect(m.sums[a]).toBeCloseTo(target?n.sums[a]-old.sums[a]:0,11);}}
 });
 it('rolls back allocations, numeric updates and RNG on traversal, utility, numeric and deadline failures',()=>{
  const root=new ReplyGame();
  for(const failure of ['visits','rows','utility','numeric','deadline'] as const){
   const t=new OutcomeCfr(321,failure==='rows'?1:100),before=t.checkpoint();
   const bad=(s:GameState):GameState=>({player:s.player,actions:()=>s.actions(),informationKey:()=>s.informationKey(),child:a=>bad(s.child(a)),returns:()=>[NaN,NaN,NaN]});
   expect(()=>supportedOutcomeIteration(t,failure==='utility'?bad(root):root,0,{maxVisits:failure==='visits'?2:512,importance:failure==='numeric'?Number.MAX_VALUE:1,deadline:failure==='deadline'?-1:Infinity})).toThrow();expect(t.checkpoint(),failure).toEqual(before);
  }
  expect(()=>supportedOutcomeIteration(new OutcomeCfr(),root,0,{deadline:-1})).toThrow(OutcomeDeadline);
 });
 it('converges in independently evaluated Kuhn under a skewed private-world proposal',()=>{
  const worlds=kuhnWorlds(),proposal=[.5,.1,.1,.1,.1,.1],rng=new Random(479),trainer=new OutcomeCfr(811);
  for(let i=0;i<60000;i++){const index=rng.choose(proposal);supportedOutcomeIteration(trainer,worlds[index].state,i%2,{importance:worlds[index].probability/proposal[index],iterationWeight:i+1});}
  const result=exactMetrics(worlds,s=>trainer.policy(s));expect(Math.abs(result.value[0]+1/18)).toBeLessThan(.02);expect(result.exploitability).toBeLessThan(.03);
 });
});
