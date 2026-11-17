import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {evaluateRiver,type Fixture} from './quotient-reference';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite quotient BR check');mkdirSync(out,{recursive:true});
const suits=['c','d','h','s'],pairs=(rank:string)=>suits.flatMap((a,i)=>suits.slice(i+1).map(b=>({cards:[rank+a,rank+b],weight:1}))),results=[];
for(const objective of ['chip-ev','icm'] as const)for(const seed of [1,17,31]){
 const f:Fixture={id:'suit-br-'+objective+'-'+seed,stacks:[4,4,4],button:2,smallBlind:1,bigBlind:2,ante:0,board:['2c','3c','4c','5c','7c'],prefix:[],ranges:['A','K','Q'].map(pairs),objective,payouts:[100,60,0]};
 const policy=(s:any,h:any,actions:string[])=>{const tag=seed+s.history.length+s.actor+Number(h.cards.some((c:string)=>c[1]==='c')),weights=actions.map((_,i)=>(tag+2*i)%5);if(!weights.some(Boolean))weights[0]=1;const total=weights.reduce((a,b)=>a+b,0);return weights.map(v=>v/total);},physical=evaluateRiver(f,policy,20000),quotient=evaluateRiver(f,policy,20000,(_p,h)=>h.cards.some(c=>c[1]==='c')?'club':'no-club');
 const errors=physical.gains.map((v,i)=>Math.abs(v-quotient.gains[i]));assert.ok(Math.max(...errors)<1e-11);assert.deepEqual(physical.value,quotient.value);results.push({objective,seed,status:'passed',physical,quotient,maxGainDifference:Math.max(...errors)});
}
// Counterexample: arbitrary suit-conditioned policies are not preserved by
// enforcing club/no-club responder sharing. Record a mutation control.
const f:Fixture={id:'asymmetric-policy',stacks:[4,4,4],button:2,smallBlind:1,bigBlind:2,ante:0,board:['2c','3c','4c','5c','7c'],prefix:[],ranges:[suits.map(s=>({cards:['A'+s,'K'+s],weight:1})),suits.map(s=>({cards:['A'+s,'K'+s],weight:1})),pairs('Q')],objective:'chip-ev',payouts:[100,60,0]};
let found=false,negative:any;for(let seed=1;seed<=20&&!found;seed++){const policy=(s:any,h:any,a:string[])=>{const tag=seed*3+s.history.length+s.actor+h.cards.reduce((v:number,c:string)=>v+suits.indexOf(c[1]),0),w=a.map((_,i)=>(tag+i*seed)%7);if(!w.some(Boolean))w[0]=1;return w.map(v=>v/w.reduce((x,y)=>x+y,0));},a=evaluateRiver(f,policy,20000),b=evaluateRiver(f,policy,20000,(_p,h)=>h.cards.some(c=>c[1]==='c')?'club':'no-club');const delta=Math.max(...a.gains.map((v,i)=>v-b.gains[i]));if(delta>1e-7){found=true;negative={seed,unrestrictedGains:a.gains,restrictedGains:b.gains,maximumMissedGain:delta};}}
// It is possible this particular board-payoff fixture hides the asymmetric
// policy difference; retain that outcome rather than assert a made-up witness.
assert.ok(found,'Collision-dependent asymmetric opponents must defeat blind quotient response restriction');
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,asymmetricOpponentWitness:negative??null,witnessFound:found,boundary:'Independent finite river rules/rank/ICM evaluator: unrestricted physical-suit BR equals quotient-row BR against six invariant profiles. Does not preserve arbitrary non-invariant opponents or establish convergence.'},null,2));
