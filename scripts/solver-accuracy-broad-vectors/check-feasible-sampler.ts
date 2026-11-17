import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Random} from '../../src/solver/game';
import {FeasibleSampler} from './feasible-sampler';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite feasible sampler check');mkdirSync(out,{recursive:true});
const data=JSON.parse(readFileSync('output/solver-accuracy-broad-vectors/math-protocol-v1/input.json','utf8')),fraction=(s:string)=>{const[n,d='1']=s.split('/');return Number(n)/Number(d);},priors=data.ranges.map((r:any[])=>r.map(h=>({cards:h.cards,weight:fraction(h.weight)})));
class Tape extends Random{constructor(readonly draws:number[],readonly integers:number[]){super(1);}override next(){assert.ok(this.draws.length);return this.draws.shift()!;}override integer(n:number){assert.ok(this.integers.length);const v=this.integers.shift()!;assert.ok(v>=0&&v<n);return v;}}
const results=[];
for(const k of [1,2])for(const B of [1,2,3]){
 const boardChoices=k===1?[0,1,2,3].map(a=>[a]):[0,1,2,3].flatMap(a=>[0,1,2].map(b=>[a,b])),opponents=[{draws:[1/6,3/8],probability:1/4,holes:[[2,4],[1,7]],mass:1},{draws:[1/6,7/8],probability:1/12,holes:[[2,4],[3,6]],mass:1},{draws:[2/3,1/2],probability:2/3,holes:[[5,6],[1,7]],mass:3/4}],mass=[0,0,0];let probability=0,samples=0,zeros=0;
 for(const opponent of opponents)for(const boardChoice of boardChoices){
  // Independent physical exclusion and partial shuffle, before own selection.
  const used=opponent.holes.flat(),deck=Array.from({length:8},(_,i)=>i).filter(c=>!used.includes(c));for(let i=0;i<k;i++){const j=i+boardChoice[i];[deck[i],deck[j]]=[deck[j],deck[i]];}
  const blocked=[...used,...deck.slice(0,k)],valid=priors[0].flatMap((h:any,i:number)=>h.cards.every((c:number)=>!blocked.includes(c))?[i]:[]),K=valid.length,b=Math.min(B,K),ownChoices=K>B?valid.map((_:number,i:number)=>[i]):[[]];assert.ok(K<=2);
  for(const own of ownChoices){const rng=new Tape([...opponent.draws],[...boardChoice,...own]),plan=new FeasibleSampler(priors,[],rng,B,8,k).sample(0),q=opponent.probability/boardChoices.length/ownChoices.length;
   assert.equal(rng.draws.length,0);assert.equal(rng.integers.length,0);assert.equal(plan.feasibleCombos,K);assert.equal(plan.selectionProbability,K?b/K:0);assert.equal(plan.privateImportance,opponent.mass);assert.equal(plan.chanceCorrection,k===1?2:6);assert.deepEqual(plan.board,deck.slice(0,k));assert.equal(new Set(plan.indices).size,plan.indices.length);assert.equal(plan.indices.length,K?b:1);
   for(let i=0;i<plan.indices.length;i++){const h=plan.indices[i];if(K){assert.ok(valid.includes(h));assert.ok(Math.abs(plan.weights[i]-priors[0][h].weight*opponent.mass*(k===1?2:6)*K/b)<1e-14);}else assert.equal(plan.weights[i],0);mass[h]+=q*plan.weights[i];}
   probability+=q;samples++;zeros+=Number(!!plan.zeroReason);
  }
 }
 const expected=[1/30,1/5,3/20];assert.ok(Math.abs(probability-1)<1e-12);for(let h=0;h<3;h++)assert.ok(Math.abs(mass[h]-expected[h])<1e-12);results.push({futureCards:k,requestedBatch:B,status:'passed',enumeratedLatentSamples:samples,zeroSamples:zeros,proposalMass:probability,weightedPrivateMass:mass});
}
// All ordered two-of-four selections: nontrivial sparse shuffle, unequal weights.
const own=[.1,.2,.3,.4].map((weight,i)=>({cards:[2*i,2*i+1],weight})),four=[0,0,0,0];
for(let a=0;a<4;a++)for(let b=0;b<3;b++){const rng=new Tape([.5,.5],[a,b]),plan=new FeasibleSampler([own,[{cards:[8,9],weight:1}],[{cards:[10,11],weight:1}]],[],rng,2,12,0).sample(0);assert.equal(plan.feasibleCombos,4);assert.equal(plan.selectionProbability,.5);assert.equal(new Set(plan.indices).size,2);for(let i=0;i<2;i++)four[plan.indices[i]]+=plan.weights[i]/12;assert.equal(rng.integers.length,0);}
for(let i=0;i<4;i++)assert.ok(Math.abs(four[i]-own[i].weight)<1e-14);
const impossible=[priors[0],[{cards:[0,1],weight:1}],[{cards:[0,2],weight:1}]],failed=new FeasibleSampler(impossible,[],new Random(88),2,8,1).sample(0);assert.equal(failed.zeroReason,'opponent-support');assert.equal(failed.feasibleCombos,0);assert.ok(failed.weights.every(w=>w===0));
const full=new FeasibleSampler(Array.from({length:9},()=>Array.from({length:26},(_,i)=>({cards:[2*i,2*i+1],weight:1/26}))),[],new Random(719),8).sample(3);assert.ok(full.holes.every((h,p)=>p===3?h.length===0:h.length===2));assert.equal(new Set([...full.holes.flat(),...full.board]).size,21);assert.ok(full.weights.every(w=>w>0));
const sourceHashes=Object.fromEntries(['scripts/solver-accuracy-broad-vectors/conditional-sampler-v2.ts','scripts/solver-accuracy-broad-vectors/feasible-sampler.ts','scripts/solver-accuracy-broad-vectors/check-feasible-sampler.ts'].map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')]));
const report={status:'passed',results,orderedTwoOfFourInclusion:true,opponentSupportFailureExplicit:true,allConfiguredSeatsSampled:true,sourceHashes,boundary:'Complete weighted collision-support latent draws, varying compatible count, one/two future cards and conditional inclusion. Does not establish strategy quality.'};writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
