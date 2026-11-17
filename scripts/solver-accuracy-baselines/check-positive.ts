import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
import {compileFixture} from '../solver-accuracy-continuations/finite-training';
import {positiveGeneral} from './positive-general';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite positive-proposal seam controls');mkdirSync(out,{recursive:true});
const old=JSON.parse(readFileSync('output/solver-accuracy-broad-vectors/development-v1/cases.json','utf8')),fixtures=JSON.parse(readFileSync('output/solver-accuracy-continuations/selector-expanded-protocol-v1/fixtures.json','utf8')),positions=[...fixtures.map((f:any)=>({id:f.id,compiled:compileFixture(f)})),...old.map((c:any)=>({id:c.id,compiled:compileGeneralPosition(c.position)}))],results=[];
for(const c of positions){
 const budget={seed:711,maxMs:120000,maxUpdates:64,maxInformationSets:250000},a=new GeneralSolver(c.compiled.model,c.compiled.priors,budget,c.compiled.valuation),{profile:b,replacement}=positiveGeneral(c.compiled,budget);while(a.step()){}while(b.step()){}
 const da=a.diagnostics(),db=b.diagnostics();assert.equal(db.traversal,da.traversal);
 if(da.traversal!=='outcome-sampling'){
  assert.equal(replacement.calls,0);assert.deepEqual(b.rootPolicies(),a.rootPolicies());assert.deepEqual(Reflect.get(b,'trainer').checkpoint(),Reflect.get(a,'trainer').checkpoint());
 }else{assert.equal(replacement.calls,64);assert.equal(db.updates,64);assert.equal(Reflect.get(b,'trainer').nodes.size,db.informationSets);}
 results.push({id:c.id,traversal:da.traversal,positiveEpisodes:replacement.calls,unaffectedPathsBitwiseEqual:da.traversal!=='outcome-sampling'});
}
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',results,boundary:'Actual production dispatch/sampler/public-key-cache diagnostic. Heads-up/full-action/external fixed64updates reproduce unchanged source; only outcome episodes are replaced. Private reflection is test-only and is not a production integration.'},null,2));
