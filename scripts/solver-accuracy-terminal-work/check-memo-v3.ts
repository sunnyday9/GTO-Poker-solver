import assert from 'node:assert/strict';
import {mkdirSync,existsSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createHash} from 'node:crypto';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {Deal,HoldemState} from '../../src/solver/holdem';
import type {TerminalValuation} from '../../src/solver/tournament-value';
import {solverFingerprint} from '../solver-accuracy-dense-worlds/observe';
import {createMemoPositionSolver,memoizeOwnedValuation,DEFAULT_MEMO_LIMITS} from './terminal-memo-v2';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const cases=JSON.parse(readFileSync('output/solver-accuracy-terminal-work/profile-protocol-v1/cases.json','utf8')),checks:string[]=[],records:any[]=[];
const run=(s:GeneralSolver,count:number)=>{for(let i=0;i<count;i++)assert.ok(s.step());assert.equal(Reflect.get(s,'trainer').episodes,count);return {fingerprint:solverFingerprint(s),root:s.rootPolicies()};};
const options=[{...DEFAULT_MEMO_LIMITS,terminalEntries:0,icmEntries:0},{...DEFAULT_MEMO_LIMITS,terminalEntries:1,icmEntries:1},{...DEFAULT_MEMO_LIMITS,terminalKeyBytes:0,valueCells:0},{...DEFAULT_MEMO_LIMITS,icmEntries:0},{...DEFAULT_MEMO_LIMITS,terminalEntries:0},{...DEFAULT_MEMO_LIMITS}];
for(const ci of cases.map((_:unknown,i:number)=>i)){
 const request=cases[ci].position,compiled=compileGeneralPosition(request),budget={seed:195701,maxMs:600000,maxUpdates:1000000,maxInformationSets:250000},baseline=run(new GeneralSolver(compiled.model,compiled.priors,budget,compiled.valuation),128);
 for(const option of options){const candidate=createMemoPositionSolver(request,budget,option),result=run(candidate.solver,128);assert.deepEqual(result,baseline);records.push({case:ci,limits:option,statistics:candidate.statistics(),fingerprint:result.fingerprint});}
 checks.push('exact trainer/world/action/updater/root equality case'+ci+' six capacities/modes');
}
// Unknown callbacks remain the exact original object and execute every time,
// even if descriptor text resembles the supported deterministic ICM adapter.
let calls=0;const unknown:TerminalValuation={descriptor:{objective:'chip-ev',unit:'chips',method:'chip-ev',bounty:'none',assumptions:[]},returns:(_s:HoldemState)=>[calls++,0,0]};const pass=memoizeOwnedValuation(unknown);assert.equal(pass.valuation,unknown);pass.valuation!.returns({}as HoldemState);pass.valuation!.returns({}as HoldemState);assert.equal(calls,2);checks.push('unknown mutable callback is exact passthrough');
const candidate=createMemoPositionSolver(cases[0].position),original=compileGeneralPosition(cases[0].position),value=candidate.solver.valuation!;
let state=HoldemState.initial(candidate.solver.model.config,new Deal([[0,1],[4,5],[8,9]],[2,15,22,31,40],false));
while(state.player>=0)state=state.child(state.callCost?'call':'check');
const expected=state.returns(),a=value.returns(state),b=value.returns(state);assert.deepEqual(a,expected);assert.deepEqual(b,expected);assert.ok(Object.isFrozen(a));assert.throws(()=>{(a as number[])[0]=999;});assert.deepEqual(value.returns(state),expected);checks.push('immutable returned utilities cannot poison a terminal hit');
// Same data object mutated between calls must not retain its old utility.
const data=structuredClone(state.data),immutableState=new HoldemState(state.config,state.deal,data,state.initialPot);value.returns(immutableState);assert.throws(()=>{data.remaining[0]++;});assert.throws(()=>{data.history.push('invalid');});assert.ok(Object.isFrozen(data));const changed=structuredClone(state.data);changed.remaining[0]++;changed.committed[0]--;const fresh=new HoldemState(state.config,state.deal,changed,state.initialPot);assert.deepEqual(value.returns(fresh),fresh.returns());checks.push('native terminal snapshots reject mutation; a distinct changed snapshot has its own identity');
// Changing full runout with the same betting state changes the exact world key.
const alternate=new HoldemState(state.config,new Deal([[0,1],[4,5],[8,9]],[10,15,22,31,40],false),state.data,state.initialPot);assert.notDeepEqual(alternate.returns(),expected);assert.deepEqual(value.returns(alternate),alternate.returns());checks.push('full physical deal/runout stays in terminal identity');
// A changed/instrumented method must not silently skip its callback effects.
const saved=HoldemState.prototype.settle;let settles=0;try{HoldemState.prototype.settle=function(){settles++;return saved.call(this);};value.returns(state);value.returns(state);assert.equal(settles,2);}finally{HoldemState.prototype.settle=saved;}checks.push('instrumented settlement method forces uncached callback');
for(const limits of [{...DEFAULT_MEMO_LIMITS,terminalEntries:-1},{...DEFAULT_MEMO_LIMITS,icmEntries:Infinity},{...DEFAULT_MEMO_LIMITS,valueCells:0.5}])assert.throws(()=>memoizeOwnedValuation(undefined,limits));checks.push('invalid logical capacities rejected');
const sourceHashes=Object.fromEntries(['scripts/solver-accuracy-terminal-work/terminal-memo-v2.ts','scripts/solver-accuracy-terminal-work/check-memo-v3.ts'].map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')]));
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,records,sourceHashes,qualityCasesAdded:0,broadGrade:null},null,2));console.log(JSON.stringify({status:'passed',checks:checks.length,matchedRuns:records.length}));
