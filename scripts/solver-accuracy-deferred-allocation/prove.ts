import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import type {GameState} from '../../src/solver/game';
import {OutcomeCfr} from '../../src/solver/outcome-cfr';
import {supportedOutcomeIteration} from '../../src/solver/supported-outcome-cfr';
import {ResourceLimitError} from '../../src/solver/cfr';
import {Menus,deferredIteration} from './operator';
const out=resolve(process.argv[2]);assert.ok(!existsSync(out));mkdirSync(out,{recursive:true});
export function project(t:OutcomeCfr){const c=t.checkpoint();return{exploration:c.exploration,rngState:c.rngState,episodes:c.episodes,nodes:c.nodes.filter(([,n])=>n.visits>0).sort(([a],[b])=>a.localeCompare(b))};}
class Hidden implements GameState{constructor(readonly world:number,readonly h:string[]=[]){}get player(){return this.h.length===2?-1:this.h.length===0?1:0;}actions(){return['0','1'];}informationKey(){return this.player===1?'opponent-private:'+this.world:'target:'+this.world%2+':'+this.h[0];}child(a:string){return new Hidden(this.world,[...this.h,a]);}returns(){const u=(this.world%2===Number(this.h[1])?4:-3)+(this.h[0]==='1'?2:-1);return[u,-u];}}
const old=new OutcomeCfr(191001,100);let stop=0;for(;stop<200;stop++){try{supportedOutcomeIteration(old,new Hidden(stop),0,{importance:1.7,iterationWeight:stop+1});}catch(e){assert.ok(e instanceof ResourceLimitError);break;}}assert.ok(stop<200);assert.ok([...old.nodes.values()].filter(n=>n.visits===0).length>80);
const candidate=new OutcomeCfr(191001,100),menus=new Menus(1000);for(let i=0;i<200;i++){deferredIteration(candidate,menus,new Hidden(i),0,{importance:1.7,iterationWeight:i+1});if(i+1===stop)assert.deepEqual(project(candidate),project(old));}assert.equal(candidate.episodes,200);assert.equal(candidate.nodes.size,4);assert.equal(menus.rows.size,204);
const reference=new OutcomeCfr(191003,1000),compact=new OutcomeCfr(191003,1000),m=new Menus(1000);for(let i=0;i<200;i++){supportedOutcomeIteration(reference,new Hidden(i),0,{importance:1.3,iterationWeight:i+1});deferredIteration(compact,m,new Hidden(i),0,{importance:1.3,iterationWeight:i+1});assert.deepEqual(project(compact),project(reference));}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',legacyStoppedAfter:stop,legacyRows:old.nodes.size,legacyNeverUpdatedRows:[...old.nodes.values()].filter(n=>n.visits===0).length,candidateCompleted:candidate.episodes,candidateNumericRows:candidate.nodes.size,candidateValidatedMenus:menus.rows.size,fixedCountProjectedNumericAndRngEquivalence:200,boundary:'Tight allocation fixture and numeric/RNG equivalence under canonical active-row projection. Signature capacity is separate and explicit; no same-compute speedup, poker quality, checkpoint migration or Nash claim.'},null,2));console.log(JSON.stringify({status:'passed',legacyStoppedAfter:stop,candidateCompleted:200,numericRows:4,menus:204}));
