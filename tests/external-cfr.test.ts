import {describe,it,expect} from 'vitest';
import type {GameState} from '../src/solver/game';
import {Random} from '../src/solver/game';
import {OutcomeCfr} from '../src/solver/outcome-cfr';
import {externalCfrIteration,ExternalDeadline} from '../src/solver/external-cfr';
import {chanceCfrIteration} from '../src/solver/chance-cfr';
import {kuhnWorlds} from '../src/solver/kuhn';
import {exactMetrics} from '../src/solver/metrics';

class Tree implements GameState{
 constructor(readonly history:number[]=[]){ }
 get player(){return [0,1,2,0,-1][this.history.length];}
 actions(){return this.player<0?[]:['a','b'];}
 child(a:string){return new Tree([...this.history,a==='a'?0:1]);}
 informationKey(){return JSON.stringify([this.player,this.history]);}
 returns(){const[a,b,c,d]=this.history,u=4*a-3*b+2*c+6*d-5;return[u,-u/2+c,u/-2-c];}
}
function populated(){const t=new OutcomeCfr(41);const visit=(s:GameState)=>{if(s.player<0)return;const regrets=s.player===1?[0,1]:s.player===2?[.8,.2]:s instanceof Tree&&s.history.length===0?[.3,.7]:[.4,.6];t.nodes.set(s.informationKey(),{actions:[...s.actions()],regrets,sums:[0,0],visits:0});s.actions().forEach(a=>visit(s.child(a)));};visit(new Tree());return t;}
describe('importance-correct external action traversal',()=>{
 it('matches the exact full-action regret AND own-reach average operator in expectation across two sampled opponents, including zero-policy prefixes',()=>{
  const exact=populated(),before=exact.checkpoint();chanceCfrIteration(exact,new Tree(),3,1.7,100,2.5);
  const expected=new Map([...before.nodes].filter(([k])=>JSON.parse(k)[0]===0).map(([k,n])=>[k,{regrets:[0,0],sums:[0,0],prior:n.regrets}]));let mass=0;
  for(let bits=0;bits<16;bits++){
   const sampled=populated();let at=0,probability=1;
   sampled.rng.choose=(p:readonly number[])=>{const a=(bits>>at++)&1;probability*=p[a];return a;};
   externalCfrIteration(sampled,new Tree(),0,1.7,100,2.5,.1);expect(at).toBe(4);mass+=probability;
   for(const[k,row]of expected){const node=sampled.nodes.get(k)!;for(let a=0;a<2;a++){row.regrets[a]+=probability*(node.regrets[a]-row.prior[a]);row.sums[a]+=probability*node.sums[a];}}
  }
  expect(mass).toBeCloseTo(1,14);
  for(const[k,row]of expected){const n=exact.nodes.get(k)!;for(let a=0;a<2;a++){expect(row.regrets[a]).toBeCloseTo(n.regrets[a]-row.prior[a],12);expect(row.sums[a]).toBeCloseTo(n.sums[a],12);}}
 });
 it('commits no partial regret/average/visit updates when a complete updater traversal cannot fit',()=>{
  const t=populated(),before=t.checkpoint();expect(()=>externalCfrIteration(t,new Tree(),0,1,3)).toThrow('visit budget');
  expect([...t.nodes]).toEqual(before.nodes);expect(t.episodes).toBe(0);
  expect(()=>externalCfrIteration(t,new Tree(),0,1,100,1,.1,-1)).toThrow(ExternalDeadline);
  expect([...t.nodes]).toEqual(before.nodes);expect(t.episodes).toBe(0);
 });
 it('converges on independently evaluated Kuhn with a skewed private-world proposal',()=>{
  const worlds=kuhnWorlds(),proposal=[.5,.1,.1,.1,.1,.1],rng=new Random(479),t=new OutcomeCfr(811);
  for(let i=0;i<30000;i++){const index=rng.choose(proposal);externalCfrIteration(t,worlds[index].state,i%2,worlds[index].probability/proposal[index],100,i+1);}
  const result=exactMetrics(worlds,s=>t.policy(s));expect(Math.abs(result.value[0]+1/18)).toBeLessThan(.02);expect(result.exploitability).toBeLessThan(.02);
 });
});
