import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {GeneralSolver as Old} from '../../output/solver-accuracy-contested-betting/validation-v1/legacy/src/solver/general-solver';
import {compileGeneralPosition as oldCompile} from '../../output/solver-accuracy-contested-betting/validation-v1/legacy/src/solver/general-position';
import {card} from '../../src/solver/cards';
import {evaluateRiver,root,legal,child,type Fixture,type State} from './reference';
import {projectActions} from './projection';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
const base='output/solver-accuracy-contested-betting',read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),cases=read(base+'/validation-v1/cases.json'),rows=read(base+'/validation-results-v1/artifacts/report.json').results,pair=[35,56].map(slot=>({slot,c:cases[slot],r:rows[slot]}));
assert.ok(pair.every(p=>p.c.id==='fresh-selective-six-opponent211-icm'&&p.c.seed===93229));
const f=pair[0].c.fixture as Fixture,legacy={...f,bettingRules:'permissive-increment-v1' as const};let nodes=0,menuDifferences=0;
const walk=(s:State)=>{nodes++;if(JSON.stringify(legal(f,s))!==JSON.stringify(legal(legacy,s)))menuDifferences++;for(const a of legal(f,s))walk(child(f,s,a));};walk(root(f));assert.equal(menuDifferences,12);
const checks=[];
for(const p of pair){
 const cc=compileGeneralPosition(p.c.position),oc=oldCompile(p.c.position),budget={seed:p.c.seed,maxUpdates:p.r.diagnostics.updates,maxMs:120000,maxInformationSets:250000},current=new GeneralSolver(cc.model,cc.priors,budget,cc.valuation);while(current.step()){}
 const old=new Old(oc.model,oc.priors,budget,oc.valuation);while(old.step()){}
 assert.equal(current.diagnostics().updates,budget.maxUpdates);assert.equal(old.diagnostics().updates,budget.maxUpdates);
 for(const method of ['v9','projected-v8']){
  const selected=method==='v9'?current:old,ev=evaluateRiver(f,(s,h,a)=>{if(method==='v9')return selected.policyAt(s.actor,h.cards.map(card),f.board.map(card),s.history,a).frequencies;const oa=legal(legacy,s);return projectActions(oa,selected.policyAt(s.actor,h.cards.map(card),f.board.map(card),s.history,oa).frequencies,a);},250000),original=method===p.c.method;
  if(original){assert.deepEqual(selected.rootPolicies(),read(base+`/validation-results-v1/artifacts/slot-${String(p.slot).padStart(3,'0')}/root.json`));assert.deepEqual(ev.gains,p.r.evaluation.gains);}
  checks.push({slot:p.slot,method,updates:budget.maxUpdates,gains:ev.gains,maxGainPercent:Math.max(...ev.gains)/p.r.scale*100,gatePassed:ev.gains.every(x=>x<=.01*p.r.scale),originalTimedRootAndGainsReproduced:original?true:null});
 }
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',id:pair[0].c.id,seed:93229,publicTreeNodes:nodes,legacyCanonicalMenuDifferences:menuDifferences,checks,conclusion:'Counterfactual canonical and projected legacy profiles measured at both original completed-update counts, retaining the failed menu-equality hypothesis. Both original timed roots and exact gains reproduced. Inspect the four outcomes to separate game-tree and budget-count effects in this case; no monotone-convergence or general throughput claim.',boundary:'Post-outcome diagnosis of an exposed failure; no new acceptance, parameter tuning or global strategy improvement claim.'},null,2));console.log(JSON.stringify({status:'passed',checks}));
