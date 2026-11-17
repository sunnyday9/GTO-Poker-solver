import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {vectorExternalIteration,VectorDeadline,type VectorState} from './vector-operator';
const input=resolve(process.argv[2]),out=resolve(process.argv[3]);if(existsSync(out))throw Error('Never overwrite operator check');mkdirSync(out,{recursive:true});
const read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex'),m=read(join(input,'manifest.json'));assert.equal(sha(join(input,'fixture.json')),m.fixtureSha256);assert.equal(sha('scripts/solver-accuracy-broad-vectors/vector-operator.ts'),m.operatorSourceSha256);
const f=read(join(input,'fixture.json')),number=(s:string)=>{const[n,d='1']=s.split('/');return Number(n)/Number(d);},seeded=Object.entries(f.policies).map(([key,p]:any)=>[key,{actions:['0','1'],regrets:p.map(number),sums:[0,0],visits:0}] as const);
class Toy implements VectorState{
 readonly player:number;
 constructor(readonly sample:any,readonly phase=0,readonly history:number[]=[]){this.player=[0,1,2,0,-1][phase];}
 actions(){return this.player<0?[]:['0','1'];}
 child(a:string){return new Toy(this.sample,this.phase+1,[...this.history,Number(a)]);}
 updaterKey(index:number){const h=this.sample.batch[index];return JSON.stringify(this.phase===0?['root',h]:['leaf',h,this.sample.board,...this.history]);}
 opponentKey(){const[j,k]=this.sample.opponents;return JSON.stringify(this.phase===1?['opponent1',j,this.sample.board,this.history[0]]:['opponent2',k,this.sample.board,...this.history]);}
 utilities(){const[h0,h1]=this.sample.opponents,[a,b,d,z]=this.history,c=this.sample.board;return this.sample.batch.map((h:number)=>3*(h-1)+c-3+2*b-3*d+a*(h0===0?-9:4)+z*((-1)**(c+d)*(2+h)+a-b));}
}
const trainer=()=>{const t=new OutcomeCfr(51,10000);for(const[k,n]of seeded)t.nodes.set(k,{actions:[...n.actions],regrets:[...n.regrets],sums:[0,0],visits:0});return t;};
const groups=new Map<string,{probability:number;regrets:Map<string,number[]>;sums:Map<string,number[]>;samples:number;zeroSamples:number}>();
for(const sample of f.samples){
 const t=trainer(),sequence=[...sample.choices];t.rng.choose=()=>sequence.shift()!;
 const weights=sample.weights.map(number),work=vectorExternalIteration(t,new Toy(sample),0,weights,1,number(sample.exploration));assert.equal(t.episodes,1);assert.equal(sequence.length,weights.some((w:number)=>w>0)?0:4);
 const key=sample.exploration+'-batch'+(sample.requestedBatch??sample.batch.length),g=groups.get(key)??{probability:0,regrets:new Map(),sums:new Map(),samples:0,zeroSamples:0},p=number(sample.probability);g.probability+=p;g.samples++;g.zeroSamples+=Number(work.zeroSupport);
 for(const[k,n]of t.nodes){if(!k.startsWith('["root"')&&!k.startsWith('["leaf"'))continue;const original=f.policies[k].map(number),r=g.regrets.get(k)??[0,0],s=g.sums.get(k)??[0,0];for(let a=0;a<2;a++){r[a]+=p*(n.regrets[a]-original[a]);s[a]+=p*n.sums[a];}g.regrets.set(k,r);g.sums.set(k,s);}
 groups.set(key,g);
}
const expected=new Map<string,number>(f.fullEnumeration.entries.map((e:any)=>[e.key+'|'+e.kind+'|'+e.action,number(e.value)])),results=[];
for(const[key,g]of groups){let maxError=0;assert.ok(Math.abs(g.probability-1)<1e-12);for(const[k,n]of g.regrets)for(let a=0;a<2;a++)maxError=Math.max(maxError,Math.abs(n[a]-(expected.get(k+'|regret|'+a)??0)));for(const[k,n]of g.sums)for(let a=0;a<2;a++)maxError=Math.max(maxError,Math.abs(n[a]-(expected.get(k+'|average|'+a)??0)));assert.ok(maxError<1e-10,key+' '+maxError);results.push({id:key,status:'passed',samples:g.samples,zeroSamples:g.zeroSamples,maxError});}
// Abort/resource/deadline handling must leave the WHOLE trainer unchanged.
const sample=f.samples.find((s:any)=>s.weights.some((w:string)=>number(w)>0)),root=new Toy(sample);
for(const failure of ['visit-limit','row-limit','deadline','utility'] as const){const t=failure==='row-limit'?new OutcomeCfr(881,1):trainer(),before=t.checkpoint();let state:VectorState=root;
 if(failure==='utility'){const replace=(s:VectorState):VectorState=>({player:s.player,actions:()=>s.actions(),child:a=>replace(s.child(a)),updaterKey:i=>s.updaterKey(i),opponentKey:()=>s.opponentKey(),utilities:()=>sample.batch.map(()=>NaN)});state=replace(root);}
 assert.throws(()=>vectorExternalIteration(t,state,0,sample.weights.map(number),1,.1,failure==='visit-limit'?1:4096,failure==='deadline'?0:Infinity));assert.deepEqual(t.checkpoint(),before,failure);
}
const zero=new OutcomeCfr(881),before=zero.checkpoint(),never:VectorState={player:0,actions(){throw Error('Zero sample touched game');},child(){throw Error('Zero sample touched game');},updaterKey(){throw Error('Zero sample touched game');},opponentKey(){throw Error('Zero sample touched game');},utilities(){throw Error('Zero sample touched game');}};
assert.equal(vectorExternalIteration(zero,never,0,[0,0]).zeroSupport,true);assert.equal(zero.episodes,1);assert.equal(zero.rng.state,before.rngState);assert.equal(zero.nodes.size,0);
const report={status:'passed',results,exactFixtureManifestSha256:sha(join(input,'manifest.json')),operatorSourceSha256:sha('scripts/solver-accuracy-broad-vectors/vector-operator.ts'),atomicAbortChecks:4,zeroSupportClockCheck:true,boundary:'Isolated implementation matches exact-rational full CFR operator in six frozen-policy controls. Does not verify the future private sampler, holdem wrapper, strategy convergence or production accuracy.'};writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));
