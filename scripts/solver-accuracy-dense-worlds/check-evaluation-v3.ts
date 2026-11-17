import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {DenseWorldCfrV3} from './dense-v3';
import {FiniteRiverResponses,responseKey} from '../solver-accuracy-policy-population/finite-responses';
import {referenceObservation} from '../solver-accuracy-policy-population/finite-poker-adapter';
import type {Fixture} from '../solver-accuracy-root-index/reference-repair';
import {HoldemState,Deal} from '../../src/solver/holdem';
import {card,cardText} from '../../src/solver/cards';
import {compileGeneralPosition} from '../../src/solver/general-position';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const checks:unknown[]=[],close=(a:readonly number[],b:readonly number[],tol=1e-8)=>{assert.equal(a.length,b.length);a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<tol,`${v} != ${b[i]}`));};
const f=(n:number,objective:'chip-ev'|'icm'='chip-ev'):Fixture=>({id:`mechanical-dense-response-${n}-${objective}`,stacks:Array(n).fill(4),button:0,smallBlind:1,bigBlind:2,ante:0,board:['2c','5d','8h','Js','9c'],prefix:[],ranges:Array.from({length:n},(_,p)=>[{cards:[['A','K','Q','T','7','6','4','3','2'][p]+'d',['A','K','Q','T','7','6','4','3','2'][p]+'h'],weight:1},...(n<=4?[{cards:[['A','K','Q','T'][p]+'c',['A','K','Q','T'][p]+'s'],weight:p+2}]:[])]),objective,payouts:objective==='icm'?Array.from({length:n},(_,p)=>n-p):[],bettingRules:'contestable-increment-v2'});
const comparisons:unknown[]=[];
for(const n of [2,3,4,6,9])for(const objective of ['chip-ev','icm']as const){
 const fixture=f(n,objective),d=new DenseWorldCfrV3(fixture),oracle=new FiniteRiverResponses(fixture),points=[];
 for(let pass=0;pass<=3;pass++){
  if(pass>0)d.iterate();if(pass===2)continue;
  for(const output of ['average','current']as const){const before=d.fingerprint(),reader=d.reader(output),expected=oracle.evaluate((s,h,a)=>reader.policyAtPublic(referenceObservation(fixture,s,h,a)).frequencies),actual=d.evaluate(output);assert.equal(d.fingerprint(),before);close(actual.values,expected.values);close(actual.bestResponse,expected.bestResponse);close(actual.gains,expected.gains);assert.equal(actual.rootPot,expected.rootPot);points.push({pass,output});}
 }
 comparisons.push({players:n,objective,worlds:d.dimensions.worlds,nodes:d.dimensions.nodes,points});
}
checks.push({kind:'dense-complete-response-versus-independent-reference',comparisons});
const trap:Fixture={...f(2),id:'mechanical-dense-hidden-trap',stacks:[3,3],prefix:['call','check','check','check','check','check','r:1'],ranges:[[{cards:['Kc','Kd'],weight:1}],[{cards:['Ac','Ad'],weight:1},{cards:['Qc','Qd'],weight:1}]]};
const t=new DenseWorldCfrV3(trap),initial=t.evaluate();close(initial.values,[-1,1]);close(initial.bestResponse,[0,1]);assert.ok(initial.bestResponse[0]<.5);t.iterate();t.iterate();close(t.evaluate().gains,[1/3,0]);checks.push({kind:'nonclairvoyant-hidden-world-trap',initialGains:initial.gains,afterTwoPasses:t.evaluate().gains,clairvoyantValue:.5});

const impossible=f(2);impossible.ranges=[[{cards:['As','Ad'],weight:2},{cards:['Qc','Qd'],weight:1}],[{cards:['Qc','Qh'],weight:1}]];const u=new DenseWorldCfrV3(impossible);assert.equal(u.dimensions.worlds,1);for(let k=0;k<5;k++)u.iterate();const state=u.numeric();let unreachable=0;
u.rowDescriptions().forEach(row=>{if(row.player===0&&row.own.includes('Qc')){unreachable++;assert.ok(state.regrets.slice(row.offset,row.offset+row.actions.length).every(v=>v===0));assert.ok(state.sums.slice(row.offset,row.offset+row.actions.length).every(v=>v===0));}});assert.ok(unreachable>0);checks.push({kind:'impossible-positive-prior-hand-remains-untrained',unreachableRows:unreachable});

// Observe genuine zero-own / zero-opponent paths in mixed private holdings.
// A separate production Holdem walk computes reaches; no full-reach pruning.
const z=f(3);z.stacks=[8,8,8];z.ranges=[[{cards:['Ac','Ad'],weight:1},{cards:['6c','6d'],weight:1}],[{cards:['Kc','Kd'],weight:1},{cards:['Tc','Td'],weight:1}],[{cards:['Qc','Qd'],weight:1},{cards:['7c','7d'],weight:1}]];
const d=new DenseWorldCfrV3(z),rows=d.rowDescriptions(),compiled=compileGeneralPosition({street:'river',stacks:z.stacks,button:z.button,smallBlind:z.smallBlind,bigBlind:z.bigBlind,ante:z.ante,board:z.board,actions:z.prefix,ranges:z.ranges.map(r=>r.map(h=>h.cards.join('')).join(' ')),objective:z.objective,payouts:z.payouts,bettingRules:z.bettingRules});let zeroOwn=0,zeroOther=0,zeroOwnRegretRows=0,zeroOtherAverageRows=0;
for(let pass=0;pass<12;pass++){
 const before=d.numeric(),policy=new Map(d.exportRows('current').flat().map(r=>[responseKey(r.history,r.own),r])),offOwn=new Set<number>(),offOther=new Set<number>();
 for(const w of d.worldDescriptions()){
  const deal=new Deal(w.holes.map(h=>h.map(card)),z.board.map(card),false);
  const scan=(s:HoldemState,reach:number[])=>{if(s.player<0)return;const actor=s.player,key=responseKey(s.data.history,deal.holes[actor].map(cardText)),p=policy.get(key)!,row=rows.find(r=>responseKey(r.history,r.own)===key)!,other=reach.reduce((v,x,i)=>i===actor?v:v*x,1);if(reach[actor]===0&&other>0){zeroOwn++;offOwn.add(row.offset);}if(reach[actor]>0&&other===0){zeroOther++;offOther.add(row.offset);}s.actions().forEach((a,i)=>{const next=[...reach];next[actor]*=p.frequencies[i];scan(s.child(a),next);});};
  scan(new HoldemState(compiled.model.config,deal,structuredClone(compiled.model.data)),[1,1,1]);
 }
 d.iterate();const after=d.numeric();
 for(const offset of offOwn){const row=rows.find(r=>r.offset===offset)!;if(row.actions.some((_,a)=>Math.abs(after.regrets[offset+a]-before.regrets[offset+a])>1e-12))zeroOwnRegretRows++;}
 for(const offset of offOther){const row=rows.find(r=>r.offset===offset)!;if(row.actions.some((_,a)=>after.sums[offset+a]>before.sums[offset+a]))zeroOtherAverageRows++;}
}
assert.ok(zeroOwn>0&&zeroOther>0&&zeroOwnRegretRows>0&&zeroOtherAverageRows>0);checks.push({kind:'zero-own-regrets-and-zero-opponent-averages-retained',zeroOwnWorldNodes:zeroOwn,zeroOtherWorldNodes:zeroOther,zeroOwnRegretRows,zeroOtherAverageRows});
const before=d.fingerprint();assert.throws(()=>d.evaluate('average',0),/deadline/);assert.equal(d.fingerprint(),before);d.iterate();assert.equal(d.passes,13);
const paths=['scripts/solver-accuracy-dense-worlds/dense-v3.ts','scripts/solver-accuracy-dense-worlds/check-evaluation-v3.ts'];writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,sourceHashes:Object.fromEntries(paths.map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')])),pokerQualityExperimentStarted:false,broadGrade:null,boundary:'Exposed complete-response/zero-reach mechanics only, finite river and floating arithmetic. Independent reference reuses its own settlement utilities; no fresh strategy-quality or multiplayer convergence claim.'},null,2));console.log(JSON.stringify({status:'passed',checks:checks.length,responseConfigurations:comparisons.length,zeroOwn,zeroOther}));
