import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {DenseWorldCfrV3} from './dense-v3';
import {captureSolverPolicies,solverFingerprint} from './observe';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {FrozenFinitePolicy} from '../solver-accuracy-direct-response/frozen-policy';
import {finiteTrace,referenceObservation} from '../solver-accuracy-policy-population/finite-poker-adapter';
import {FiniteRiverResponses} from '../solver-accuracy-policy-population/finite-responses';
import type {Fixture} from '../solver-accuracy-root-index/reference-repair';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const checks:any[]=[],close=(a:readonly number[],b:readonly number[])=>a.forEach((v,i)=>assert.ok(Math.abs(v-b[i])<1e-8));
for(const n of [3,4,6])for(const objective of ['chip-ev','icm']as const){
 const f:Fixture={id:`mechanical-external-dense-${n}-${objective}`,stacks:Array(n).fill(4),button:0,smallBlind:1,bigBlind:2,ante:0,board:['2c','5d','8h','Js','9c'],prefix:[],ranges:Array.from({length:n},(_,p)=>[{cards:[['A','K','Q','T','7','6'][p]+'d',['A','K','Q','T','7','6'][p]+'h'],weight:1}]),objective,payouts:objective==='icm'?Array.from({length:n},(_,p)=>n-p):[],bettingRules:'contestable-increment-v2'};
 const request={street:'river' as const,stacks:f.stacks,button:f.button,smallBlind:f.smallBlind,bigBlind:f.bigBlind,ante:f.ante,board:f.board,actions:f.prefix,ranges:f.ranges.map(r=>r.map(h=>h.cards.join('')).join(' ')),objective,payouts:f.payouts,bettingRules:f.bettingRules},compiled=compileGeneralPosition(request),make=()=>new GeneralSolver(compiled.model,compiled.priors,{seed:195701,maxMs:600000,maxUpdates:1000000,maxInformationSets:250000},compiled.valuation),observed=make(),unobserved=make(),dense=new DenseWorldCfrV3(f),oracle=new FiniteRiverResponses(f),trace=finiteTrace(f),templates=dense.exportRows();
 for(let step=0;step<16;step++){
  assert.equal(observed.step(),true);assert.equal(unobserved.step(),true);
  if(step===3||step===15){const before=dense.fingerprint(),rows=captureSolverPolicies(observed,templates),policies=rows.map((r,p)=>new FrozenFinitePolicy(trace,p,r)),actual=dense.evaluate('average',Infinity,rows),expected=oracle.evaluate((s,h,a)=>policies[s.actor].policyAtPublic(referenceObservation(f,s,h,a)).frequencies);close(actual.values,expected.values);close(actual.bestResponse,expected.bestResponse);close(actual.gains,expected.gains);assert.equal(dense.fingerprint(),before);assert.equal(solverFingerprint(observed),solverFingerprint(unobserved));}
 }
 const profile=captureSolverPolicies(observed,templates),missing=profile.map(rs=>rs.slice());missing[0].pop();assert.throws(()=>dense.evaluate('average',Infinity,missing),/Incomplete/);
 const wrong=structuredClone(profile);wrong[0][0].actions.reverse();assert.throws(()=>dense.evaluate('average',Infinity,wrong),/menu/);
 const invalid=structuredClone(profile);invalid[0][0].frequencies.fill(2);assert.throws(()=>dense.evaluate('average',Infinity,invalid),/Invalid/);
 checks.push({players:n,objective,traversal:observed.diagnostics().traversal,updates:observed.diagnostics().updates,observedAndUnobservedFingerprintEqual:true,externalProfileReferenceEqual:true});
}
const f:Fixture={id:'mechanical-unreachable-export',stacks:[4,4],button:0,smallBlind:1,bigBlind:2,ante:0,board:['2c','5d','8h','Js','9c'],prefix:[],ranges:[[{cards:['As','Ad'],weight:2},{cards:['Qc','Qd'],weight:1}],[{cards:['Qc','Qh'],weight:1}]],objective:'chip-ev',payouts:[],bettingRules:'contestable-increment-v2'};
const d=new DenseWorldCfrV3(f);for(let i=0;i<3;i++)d.iterate();for(const output of ['average','current']as const)for(const row of d.exportRows(output)[0].filter(r=>r.own.includes('Qc')))assert.ok(row.frequencies.every(v=>v===1/row.actions.length));
const paths=['scripts/solver-accuracy-dense-worlds/dense-v3.ts','scripts/solver-accuracy-dense-worlds/observe.ts','scripts/solver-accuracy-dense-worlds/check-profile.ts'];writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,unreachableUniformFallback:true,sourceHashes:Object.fromEntries(paths.map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')])),pokerQualityExperimentStarted:false,broadGrade:null,boundary:'Exposed mechanics of complete external-profile evaluation and nonperturbing observation. Six-player case has singleton ranges; no adaptive65support quality claim.'},null,2));console.log(JSON.stringify({status:'passed',checks:checks.length,observationDoesNotChangeState:true}));
