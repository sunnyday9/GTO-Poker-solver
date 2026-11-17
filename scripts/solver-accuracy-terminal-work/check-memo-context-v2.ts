import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {HoldemState,Deal,validateConfig} from '../../src/solver/holdem';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {solverFingerprint} from '../solver-accuracy-dense-worlds/observe';
import {createMemoPositionSolver} from './terminal-memo-v3';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const cases=JSON.parse(readFileSync('output/solver-accuracy-terminal-work/profile-protocol-v1/cases.json','utf8')),checks:string[]=[];
const built=createMemoPositionSolver(cases[0].position),v=built.solver.valuation!,world=new Deal([[0,1],[4,5],[8,9]],[2,15,22,31,40],false);
let state=HoldemState.initial(built.solver.model.config,world);while(state.player>=0)state=state.child(state.callCost?'call':'check');
const a=v.returns(state),pot=new HoldemState(state.config,world,state.data,6);assert.notDeepEqual(pot.returns(),a);assert.deepEqual(v.returns(pot),pot.returns());assert.deepEqual(v.returns(state),a);checks.push('same frozen public snapshot with a different initial pot cannot alias');
// Direct terminal-function context control: equal total starting chips with
// changed per-seat baselines changes chip utility despite the same snapshot.
const shifted=[...state.config.stacks];shifted[0]++;shifted[1]--;const config=validateConfig({...state.config,stacks:shifted}),other=new HoldemState(config,world,state.data,state.initialPot);assert.notDeepEqual(other.returns(),a);assert.deepEqual(v.returns(other),other.returns());assert.deepEqual(v.returns(state),a);checks.push('first frozen config identity and foreign config value encoding stay disjoint');
const mutable={...state.config,stacks:[...state.config.stacks],betSizes:[...state.config.betSizes]},foreign=new HoldemState(mutable,world,state.data,state.initialPot),before=v.returns(foreign);mutable.stacks[0]++;mutable.stacks[1]--;const after=v.returns(foreign);assert.notDeepEqual(before,after);assert.deepEqual(after,foreign.returns());checks.push('mutable foreign config uses current original callback rather than stale memo');
const request=structuredClone(cases[1].position),snapshot=structuredClone(request),owned=createMemoPositionSolver(request),reference=compileGeneralPosition(snapshot),valuation=owned.solver.valuation!;
const first=new HoldemState(owned.solver.model.config,world,state.data,state.initialPot);assert.deepEqual(valuation.returns(first),reference.valuation!.returns(first));
request.stacks[0]+=100;request.payouts[0]+=1000;request.board.reverse();request.ranges[0]='AA';
const secondWorld=new Deal([[0,1],[4,5],[8,9]],[10,15,22,31,40],false),second=new HoldemState(owned.solver.model.config,secondWorld,state.data,state.initialPot);assert.deepEqual(valuation.returns(second),reference.valuation!.returns(second));checks.push('later caller mutation cannot alter owned payouts, stacks, board or range snapshot');
const changedRequest=structuredClone(snapshot);changedRequest.payouts=changedRequest.payouts.map((n:number)=>2*n);const changed=createMemoPositionSolver(changedRequest),changedReference=compileGeneralPosition(changedRequest),changedState=new HoldemState(changed.solver.model.config,world,state.data,state.initialPot),different=changed.solver.valuation!.returns(changedState);assert.notDeepEqual(different,valuation.returns(first));assert.deepEqual(different,changedReference.valuation!.returns(changedState));checks.push('different owned payout contexts have independent memo tables');
for(const ci of [0,1,2,3,8,12]){
 const request={...cases[ci].position,bettingRules:'permissive-increment-v1'},base=compileGeneralPosition(request),budget={seed:16571,maxMs:600000,maxUpdates:1000000,maxInformationSets:250000},baseline=new GeneralSolver(base.model,base.priors,budget,base.valuation),memo=createMemoPositionSolver(request,budget).solver;
 for(let i=0;i<32;i++){assert.equal(memo.step(),baseline.step());}assert.equal(solverFingerprint(memo),solverFingerprint(baseline));assert.deepEqual(memo.rootPolicies(),baseline.rootPolicies());
}checks.push('explicit legacy betting rules retain exact sampled state and root policies in six contexts');
const files=['scripts/solver-accuracy-terminal-work/terminal-memo-v3.ts','scripts/solver-accuracy-terminal-work/check-memo-context-v2.ts'],sourceHashes=Object.fromEntries(files.map(p=>[p,createHash('sha256').update(readFileSync(p)).digest('hex')]));
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',checks,sourceHashes,qualityCasesAdded:0,boundary:'Additional callback/ownership/key-context and legacy-rule controls, including synthetic direct terminal-function contexts; no strategy-quality or latency outcomes.'},null,2));console.log(JSON.stringify({status:'passed',checks:checks.length}));
