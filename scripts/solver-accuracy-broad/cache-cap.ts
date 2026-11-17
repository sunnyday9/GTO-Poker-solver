import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {GeneralSolver} from '../../src/solver/general-solver';
import {compileGeneralPosition} from '../../src/solver/general-position';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite cache guard evidence');mkdirSync(out,{recursive:true});
const c=JSON.parse(readFileSync('output/solver-accuracy-next/broader-v2/cases.json','utf8')).find((c:any)=>c.id==='preflop-9way-100bb-chip-ev'),compiled=compileGeneralPosition(c.position),solver=new GeneralSolver(compiled.model,compiled.priors,{seed:61511,maxUpdates:10000,maxMs:120000,maxInformationSets:250000},compiled.valuation);
while(solver.step()){}const s=solver as any;let nodes=0,keys=0;const walk=(n:any)=>{nodes++;keys+=n.information.size;if(Object.keys(n.data).some(k=>['deal','holes','board','own'].includes(k)))throw Error('Private cards in shared betting data');for(const x of n.children.values())walk(x);};walk(s.publicRoot);
if(nodes!==s.publicCache.nodes||keys!==s.publicCache.keys||nodes>8192||keys>s.publicCache.maxKeys)throw Error('Public cache accounting/bound mismatch');
writeFileSync(join(out,'report.json'),JSON.stringify({status:'passed',nodes,keys,cache:s.publicCache,diagnostics:solver.diagnostics(),memory:process.memoryUsage(),boundary:'Natural nine-player preflop cache fill with exact node/key accounting. Cache saturation falls back to uncached state construction, not a poker/action cap.'},null,2));console.log(JSON.stringify({nodes,keys,diagnostics:solver.diagnostics()}));
