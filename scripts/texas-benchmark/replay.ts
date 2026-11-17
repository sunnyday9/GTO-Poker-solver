import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {gunzipSync} from 'node:zlib';
import {pathToFileURL} from 'node:url';
const destination=resolve(process.argv[2]);mkdirSync(destination,{recursive:true});
const selections=[
 ['battery-v2','flop-dry-single-class-behind1-original',41],
 ['battery-v2','turn-dry-ordinary-range-behind1-original',41],
 ['battery-v2','river-connected-weighted-mixed-behind4-original',41],
 ['challenge-v2','flop-dry-symmetric-mixed-behind1-original',41],
 ['challenge-v2','river-monotone-polarized-draws-behind1-original',41]
] as const;
const results=[];
for(const[name,id,seed]of selections){
 const directory=resolve('output/texas-solver-benchmark',name),{evaluate,importNative,observation,combo}=await import(pathToFileURL(join(directory,'source/scripts/texas-benchmark/finite.ts')).href);
 const c=JSON.parse(readFileSync(join(directory,'cases.json'),'utf8')).find((v:any)=>v.id===id),saved=JSON.parse(readFileSync(join(directory,`comparisons/${id}-${seed}.json`),'utf8'));
 const game={pot:4,behind:c.behind,bigBlind:2,ranges:c.decodedRanges,root:{board:c.position.board,actor:1,paid:[0,0],round:[0,0],pending:[true,true],lastRaise:2,history:c.model.data.history,folded:null,terminal:false}};
 const native=importNative(game,JSON.parse(readFileSync(join(directory,`strategy-${id}.json`),'utf8')));if(native.incompatible.length)throw Error('Replay tree mismatch');
 const profile=JSON.parse(gunzipSync(readFileSync(join(directory,`comparisons/${id}-${seed}.policy.json.gz`))).toString('utf8'));
 const map=new Map(profile.map((r:any)=>[JSON.stringify([r.board,r.history])+'|'+r.player+'|'+combo(r.cards),r]));
 const actual=evaluate(game,(s:any,h:any,legal:string[])=>{const r:any=map.get(observation(s)+'|'+s.actor+'|'+combo(h.cards));if(!r||JSON.stringify(r.actions)!==JSON.stringify(legal))throw Error('Replay observation missing');return r.frequencies;});
 const reference=evaluate(game,native.policy);let maxError=0;
 for(const[key,value]of [['evaluation',actual],['referenceEvaluation',reference]] as const)for(const field of ['value','bestResponse','gains','normalizedGains'])for(let p=0;p<2;p++)maxError=Math.max(maxError,Math.abs(value[field][p]-saved[key][field][p]));
 if(maxError>1e-12)throw Error('Replay numeric mismatch');const result={battery:name,case:id,seed,maxError,evaluation:actual,referenceEvaluation:reference};results.push(result);console.log(JSON.stringify({battery:name,case:id,maxError}));
 writeFileSync(join(destination,'replay-progress.json'),JSON.stringify(results,null,2));
}
writeFileSync(join(destination,'replay.json'),JSON.stringify({schema:'texas-saved-profile-replay.v1',passed:true,maximumError:Math.max(...results.map(r=>r.maxError)),note:'No training rerun; frozen v2 evaluator rereads saved reference and candidate policies. Original wrapper nonzero exits remain disclosed.',results},null,2));
