import {readFileSync,writeFileSync,mkdirSync,existsSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {createHash} from 'node:crypto';
import {root,legal,child,settlement,type Fixture,type State} from './reference';
import {subsetPrizeEquity} from '../independent-multiway-evaluation/reference';
const out=resolve(process.argv[2]);if(existsSync(out))throw Error('Never overwrite portable oracle games');mkdirSync(out,{recursive:true});
const protocol='output/solver-accuracy-rules-replay/acceptance-v6-v1',source='output/solver-accuracy-rules-replay/acceptance-v6-results-v1/artifacts',read=(p:string)=>JSON.parse(readFileSync(p,'utf8')),sha=(p:string)=>createHash('sha256').update(readFileSync(p)).digest('hex');
const cases:Fixture[]=read(join(protocol,'cases.json')),selected=['fresh-open-3way-icm-candidate-94723','fresh-folded-tie-9configured-3active-chip-ev-candidate-94723'],results=[];
for(const id of selected){
 const row=read(join(source,id+'.json')),f=cases.find(f=>f.id===row.caseId)!,nodes:any[]=[],worlds:any[]=[],policy:any={},base=subsetPrizeEquity(f.stacks,f.payouts,f.stacks);let maxActions=0,maxDepth=0,minUtility=Infinity,maxUtility=-Infinity;
 const info=(p:number,holes:string[][],history:string[])=>JSON.stringify([p,[...holes[p]].sort(),f.board,history]);
 for(const p of row.profile){const key=JSON.stringify([p.actor,[...p.cards].sort(),f.board,p.history]);if(policy[key]&&JSON.stringify(policy[key])!==JSON.stringify(p.frequencies))throw Error('Policy is not invariant within exported information set');policy[key]=p.frequencies;}
 const tree=(s:State,holes:string[][],depth:number):number=>{const index=nodes.length;nodes.push(null);maxDepth=Math.max(maxDepth,depth);const actions=legal(f,s);
  if(s.actor<0){const stacks=settlement(f,s,holes),returns=f.objective==='chip-ev'?stacks.map((v,p)=>v-f.stacks[p]):subsetPrizeEquity(stacks,f.payouts,f.stacks).map((v,p)=>v-base[p]);minUtility=Math.min(minUtility,...returns);maxUtility=Math.max(maxUtility,...returns);nodes[index]={actor:-1,returns,history:s.history};}
  else{const key=info(s.actor,holes,s.history);if(!policy[key]||policy[key].length!==actions.length)throw Error('Export policy missing/mismatched');maxActions=Math.max(maxActions,actions.length);nodes[index]={actor:s.actor,information:key,history:s.history,labels:actions,children:actions.map(a=>tree(child(f,s,a),holes,depth+1))};}
  return index;
 };
 const deals=(holes:string[][],weight:number)=>{const p=holes.length;if(p===f.stacks.length){worlds.push({holes,weight,root:tree(root(f),holes,1)});return;}for(const hand of f.ranges[p])if(new Set([...f.board,...holes.flat(),...hand.cards]).size===f.board.length+2*holes.length+2)deals([...holes,hand.cards],weight*hand.weight);};deals([],1);
 const total=worlds.reduce((s,w)=>s+w.weight,0);for(const w of worlds)w.probability=w.weight/total;
 const file=join(out,id+'.game.json');writeFileSync(file,JSON.stringify({schema:'riverlab.portable-imperfect-game.v1',id,players:f.stacks.length,unit:row.evaluation.unit,worlds,nodes,policy,maxActions,maxDepth,minUtility,maxUtility,expected:row.evaluation,originalGrade:row.grade,gateScale:row.gateScale,board:f.board,boundary:'Portable authored finite-game graph. Information states expose own cards and public history/board only; root private-world choice is hidden. Independent BR cross-check, not an independent NLHE rules oracle.'}));
 results.push({id,file:file.split(/[\\/]/).at(-1),sha256:sha(file),worlds:worlds.length,nodes:nodes.length,originalGrade:row.grade,sourceRowSha256:sha(join(source,id+'.json'))});console.log(JSON.stringify(results.at(-1)));
}
writeFileSync(join(out,'manifest.json'),JSON.stringify({schema:'riverlab.portable-oracle-inputs.v1',sourceProtocolSha256:sha(join(protocol,'manifest.json')),referenceSha256:sha('scripts/solver-accuracy-rules-replay/reference.ts'),exporterSha256:sha('scripts/solver-accuracy-rules-replay/export-oracle.ts'),cases:results},null,2));
