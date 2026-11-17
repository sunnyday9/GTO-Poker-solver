import { readFileSync,mkdirSync,writeFileSync } from 'node:fs';
import { resolve,join } from 'node:path';
import { performance } from 'node:perf_hooks';
import { RangeRiverSolver } from '../src/solver/range-river';
import { CfrTrainer } from '../src/solver/cfr';
import { riverGame } from '../src/solver/river';
import type { RiverSpec,WeightedHand } from '../src/solver/river';
import { strategyAtNode } from '../src/solver/node-strategy';
import { exactMetrics } from '../src/solver/metrics';
const manifest=JSON.parse(readFileSync('examples/benchmarks/gto-nexus-river.json','utf8')) as {common:Omit<RiverSpec,'schema'|'board'|'ranges'>;cases:{id:string;board:string[];ranges:[WeightedHand[],WeightedHand[]];analytic?:{centeredOopEv:number;bluffBetFrequency?:number;bluffCatcherCallFrequency?:number}}[];matchingRequirements:string[]};
const directory=resolve('output/benchmarks/gto-nexus');mkdirSync(directory,{recursive:true});
const paths=[[],['check'],['r:100'],['check','r:100']];const summary=[];
for(const input of manifest.cases){
  const specification:RiverSpec={schema:'riverlab.river.v1',...manifest.common,board:input.board,ranges:input.ranges},start=performance.now(),engine=new RangeRiverSolver(specification),reference=riverGame(specification),enumerated=new CfrTrainer(2);
  // Both algorithms traverse exactly the same authored finite tree; neither result is GTO Nexus data.
  const iterations=100000;
  for(let i=0;i<iterations;i++)engine.step();
  for(let i=0;i<10000;i++)enumerated.exactIteration(reference.worlds);
  const quality=engine.quality(),enumeratedQuality=exactMetrics(reference.worlds,enumerated.averagePolicy),nodes=paths.map(path=>engine.strategy(path)),enumeratedNodes=paths.map(path=>strategyAtNode(reference.worlds,enumerated,path));
  const result={schema:'riverlab.prepared-reference-case.v1',caseId:input.id,externalReferenceStatus:'not-captured',specification,units:{rawEv:'centered chips',normalizedEv:'rawEv / bigBlind',frequency:'probability'},iterations,elapsedMs:performance.now()-start,quality,nodes,internalCrossCheck:{implementation:'separate enumerating CFR traversal; shared poker rules, not an independent external reference',iterations:enumerated.iterations,quality:enumeratedQuality,nodes:enumeratedNodes},analytic:input.analytic};
  writeFileSync(join(directory,input.id+'.riverlab.json'),JSON.stringify(result,null,2));writeFileSync(join(directory,input.id+'.spec.json'),JSON.stringify(specification,null,2));
  writeFileSync(join(directory,input.id+'.nexus-reference.template.json'),JSON.stringify({schema:'riverlab.external-river-reference.v1',specification,source:{name:'GTO Nexus',version:null,capturedAt:null,evidence:[],capture:'ui-transcription',rake:null,objective:'chip-ev',gameMatched:false,evBaseline:'unknown',evBaselineVerified:false,evScale:1,displayedConvergence:null},nodes:[]},null,2));
  const centeredValue=quality.value[0],bluff=nodes[0].rows.find(r=>r.hand==='9s8s'),caller=nodes[2].rows.find(r=>r.hand==='AcKd');
  summary.push({caseId:input.id,iterations,centeredOopEv:centeredValue,oopEvPotInclusiveIfOffsetConfirmed:centeredValue+specification.pot/2,exploitabilityChips:quality.exploitability,exploitabilityBB:quality.exploitability!/specification.bigBlind,analyticEvError:input.analytic?Math.abs(centeredValue-input.analytic.centeredOopEv):null,bluffBetFrequency:bluff?.actions.find(a=>a.id==='r:100')?.frequency,bluffCatcherCallFrequency:caller?.actions.find(a=>a.id==='call')?.frequency,externalReferenceStatus:'not-captured'});
}
writeFileSync(join(directory,'prepared-summary.json'),JSON.stringify({generatedAt:new Date().toISOString(),matchingRequirements:manifest.matchingRequirements,cases:summary},null,2));console.log(JSON.stringify(summary,null,2));
