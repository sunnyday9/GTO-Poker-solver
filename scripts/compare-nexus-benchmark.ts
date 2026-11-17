import { readFileSync,writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { compareExternalRiver } from '../src/analysis/external-river-benchmark';
const [caseId,referencePath]=process.argv.slice(2);if(!caseId||!['polarized-river','weighted-river','tied-board-river'].includes(caseId)||!referencePath)throw new Error('Usage: npx tsx scripts/compare-nexus-benchmark.ts <case-id> <captured-reference.json>');
const directory='output/benchmarks/gto-nexus',ours=JSON.parse(readFileSync(join(directory,caseId+'.riverlab.json'),'utf8')),reference=JSON.parse(readFileSync(referencePath,'utf8'));
const result=compareExternalRiver(ours.specification,ours.nodes,reference);writeFileSync(join(directory,caseId+'.comparison.json'),JSON.stringify({...result,riverlabQuality:ours.quality,riverlabIterations:ours.iterations},null,2));console.log(JSON.stringify({caseId,referencePolicyCoverage:result.referencePolicyCoverage,comparedActions:result.comparedActions,maxAbsoluteFrequencyDeltaPp:result.maxAbsoluteFrequencyDeltaPp,maxAbsoluteEvDeltaBB:result.maxAbsoluteEvDeltaBB,referencePolicyQuality:result.referencePolicyQuality},null,2));
