import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import type {GameState} from '../../src/solver/game';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {externalCfrIteration} from '../../src/solver/external-cfr';
import {Menus,deferredCheckpoint} from '../solver-accuracy-deferred-allocation/operator';
class Broken implements GameState{constructor(readonly h:string[]=[]){ }get player(){return this.h.length>=2?-1:this.h.length;}actions(){return['a','b'];}informationKey(){return this.h.join('/')+':'+this.player;}child(a:string){return new Broken([...this.h,a]);}returns(){return[Number.NaN,0];}}
const out=resolve(process.argv[2]),mode=process.argv[3];assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});const t=new OutcomeCfr(193101,100),m=new Menus(100),before=deferredCheckpoint(t,m);let error:unknown;
try{if(mode==='old')externalCfrIteration(t,new Broken(),0);else{const{branchIteration}=await import('./operator');branchIteration(t,m,new Broken(),0,{enumerate:'first'});}}catch(e){error=e;}
assert.ok(error,'The fault must reach utility validation');const after=deferredCheckpoint(t,m),equal=JSON.stringify(after)===JSON.stringify(before),report={mode,wholeStateUnchanged:equal,numericRowsAfter:t.nodes.size,menuRowsAfter:m.rows.size,rngBefore:before.trainer.rngState,rngAfter:t.rng.state,error:String(error),boundary:'Fresh-state failure after a sampled opponent draw. Whole numeric/menu/episode/visit/RNG transaction, not catastrophic process allocation failure.'};writeFileSync(join(out,'report.json'),JSON.stringify(report,null,2));console.log(JSON.stringify(report));assert.ok(equal,'A rejected episode must not retain numeric/menu allocation or RNG changes');
