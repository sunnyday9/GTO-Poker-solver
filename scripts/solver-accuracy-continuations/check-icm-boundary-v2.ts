import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {icmValues} from '../../src/solver/final-table-value';
import {subsetPrizeEquity} from '../independent-multiway-evaluation/reference';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite ICM boundary evidence');mkdirSync(out,{recursive:true});
const payouts=[100,50,0],starting=[10,10,10],states=[[10,10,10],[15,5,10],[20,0,10]],results=[];
for(const stacks of states){const value=icmValues(stacks,starting,payouts),independent=subsetPrizeEquity(stacks,payouts,starting),error=Math.max(...value.map((v,i)=>Math.abs(v-independent[i])));assert.ok(error<1e-10);assert.ok(Math.abs(value.reduce((a,b)=>a+b,0)-150)<1e-10);assert.equal(stacks[0]+stacks[1],20);assert.equal(stacks[2],10);results.push({stacks,value,independent,maxError:error,activePairEquity:value[0]+value[1],inactiveSeatEquity:value[2]});}
assert.ok(Math.abs(results[0].inactiveSeatEquity-50)<1e-10);assert.ok(Math.abs(results[1].inactiveSeatEquity-160/3)<1e-10);assert.ok(Math.abs(results[1].activePairEquity-results[0].activePairEquity+10/3)<1e-10);
const headsUp=[[10,10],[15,5],[20,0]].map(stacks=>({stacks,values:icmValues(stacks,[10,10],[100,50])}));for(const h of headsUp)assert.ok(Math.abs(h.values.reduce((a,b)=>a+b,0)-150)<1e-10);
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,headsUp,activePairConstantSum:false,allConfiguredPlayersConstantSum:true,boundary:'Actual exact ICM and independent subset-DP agree on an inactive-third-seat counterexample. Two active players in a larger ICM field are not generally a2player zero-sum subgame. Does not identify a current production dispatch bug or prove any continuation algorithm safe.'},null,2));
