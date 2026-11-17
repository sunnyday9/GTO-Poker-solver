import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {Random} from '../../src/solver/game';
import {ConditionalSampler} from './conditional-sampler-v2';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite sampler check');mkdirSync(out,{recursive:true});
const data=JSON.parse(readFileSync('output/solver-accuracy-broad-vectors/math-protocol-v1/input.json','utf8')),fraction=(s:string)=>{const[n,d='1']=s.split('/');return Number(n)/Number(d);},priors=data.ranges.map((r:any[])=>r.map(h=>({cards:h.cards,weight:fraction(h.weight)})));
class Tape extends Random{constructor(readonly draws:number[],readonly integers:number[]){super(1);}override next(){assert.ok(this.draws.length);return this.draws.shift()!;}override integer(n:number){assert.ok(this.integers.length);const v=this.integers.shift()!;assert.ok(v>=0&&v<n);return v;}}
const results=[];
for(const k of [1,2])for(const B of [1,2,3]){
 const ownChoices=B===3?[[]]:B===1?[[0],[1],[2]]:[0,1,2].flatMap(a=>[0,1].map(b=>[a,b])),boardChoices=k===1?[0,1,2,3].map(a=>[a]):[0,1,2,3].flatMap(a=>[0,1,2].map(b=>[a,b])),opponents=[{draws:[1/6,3/8],probability:1/4,expected:[0,0],mass:1},{draws:[1/6,7/8],probability:1/12,expected:[0,1],mass:1},{draws:[2/3,1/2],probability:2/3,expected:[1,0],mass:3/4}],mass=[0,0,0];let probability=0,samples=0,zeros=0;
 for(const own of ownChoices)for(const opponent of opponents)for(const board of boardChoices){
  const rng=new Tape([...opponent.draws],[...own,...board]),sampler=new ConditionalSampler(priors,[],rng,B,8,k),plan=sampler.sample(0),q=opponent.probability/ownChoices.length/boardChoices.length;assert.equal(rng.draws.length,0);assert.equal(rng.integers.length,0);assert.equal(new Set(plan.indices).size,B);assert.equal(plan.board.length,k);assert.equal(new Set(plan.board).size,k);assert.equal(plan.privateImportance,opponent.mass);assert.equal(plan.chanceCorrection,k===1?2:6);
  for(let i=0;i<B;i++){const h=plan.indices[i],cards=plan.own[i].cards,blocked=[...plan.board,...plan.holes[1],...plan.holes[2]],valid=cards.every(c=>!blocked.includes(c));assert.equal(plan.weights[i]>0,valid);if(valid)assert.ok(Math.abs(plan.weights[i]-priors[0][h].weight*opponent.mass*(k===1?2:6)*3/B)<1e-14);mass[h]+=q*plan.weights[i];}
  probability+=q;samples++;zeros+=Number(!!plan.zeroReason);
 }
 assert.ok(Math.abs(probability-1)<1e-12);const expected=[1/30,1/5,3/20];for(let h=0;h<3;h++)assert.ok(Math.abs(mass[h]-expected[h])<1e-12,`${k}/${B}/${h}`);results.push({futureCards:k,batch:B,status:'passed',enumeratedLatentSamples:samples,zeroSamples:zeros,proposalMass:probability,weightedPrivateMass:mass,maxError:Math.max(...mass.map((v,h)=>Math.abs(v-expected[h])))});
}
// A failed opponent proposal is retained as an explicit zero draw.
const impossible=[priors[0],[{cards:[0,1],weight:1}],[{cards:[0,2],weight:1}]],failed=new ConditionalSampler(impossible,[],new Random(88),2,8,1).sample(0);assert.equal(failed.zeroReason,'opponent-support');assert.ok(failed.weights.every(w=>w===0));
// Folded seats are ordinary entries of the proposal; they are not omitted.
const full=new ConditionalSampler(Array.from({length:9},()=>Array.from({length:26},(_,i)=>({cards:[2*i,2*i+1],weight:1/26}))),[],new Random(719),8).sample(3);assert.ok(full.holes.every((h,p)=>p===3?h.length===0:h.length===2));assert.equal(new Set([...full.holes.flat(),...full.board]).size,21);
const sourceHashes=Object.fromEntries(['scripts/solver-accuracy-broad-vectors/conditional-sampler-v2.ts','scripts/solver-accuracy-broad-vectors/check-sampler-v2.ts'].map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')]));
const report={status:'passed',results,opponentSupportFailureExplicit:true,allConfiguredSeatsSampled:true,sourceHashes,boundary:'Isolated proposal tested by complete latent-draw enumeration on weighted colliding card supports with one/two future cards. Does not verify holdem traversal or strategy quality.'};writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
