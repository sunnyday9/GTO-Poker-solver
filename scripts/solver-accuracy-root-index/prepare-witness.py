"""Add exact finite best-response attribution in a separate oracle copy."""
from pathlib import Path
import hashlib,json
base=Path('scripts/solver-accuracy-root-index');source=base/'reference-repair.ts';target=base/'reference-witness.ts';assert not target.exists()
rm=json.loads(Path('output/solver-accuracy-root-index/reference-repair-protocol-v1/manifest.json').read_text(encoding='utf8'));assert hashlib.sha256(source.read_bytes()).hexdigest()==rm['sourceHashes'][source.as_posix()]
s=source.read_text(encoding='utf8');s=s.replace(' const tree=build(s);',' const tree=build(s),chosenByTarget=new Map<number,Map<Node,number[]>>();')
old="if(responding){for(let h=0;h<f.ranges[actor].length;h++){let best=-Infinity,chosen=0;"
new="if(responding){const choices:number[]=[];for(let h=0;h<f.ranges[actor].length;h++){let best=-Infinity,chosen=0;"
assert s.count(old)==1;s=s.replace(old,new)
old="for(let k=0;k<worlds.length;k++)if(worlds[k].indices[actor]===h)out[k]=branches[chosen][k];}}"
new="choices[h]=chosen;for(let k=0;k<worlds.length;k++)if(worlds[k].indices[actor]===h)out[k]=branches[chosen][k];}let recorded=chosenByTarget.get(target);if(!recorded){recorded=new Map();chosenByTarget.set(target,recorded);}recorded.set(n,choices);}"
assert s.count(old)==1;s=s.replace(old,new)
old=" if(gains.some(v=>v< -1e-8||!Number.isFinite(v)))throw Error('Reference negative gain');return{value,bestResponse,gains,nodes,worlds:worlds.length,unit:f.objective==='chip-ev'?'chips':'prize-units',rootPot:s.paid.reduce((a,b)=>a+b,0)};"
new=""" if(gains.some(v=>v< -1e-8||!Number.isFinite(v)))throw Error('Reference negative gain');
 const witnesses=f.stacks.map((_,target)=>{
  const cache=new Map<Node,Float64Array>(),baseline=(n:Node)=>{let v=cache.get(n);if(!v){v=walk(n,target,false,mass);cache.set(n,v);}return v;},rows:{history:string[];state:State;cards:string[];actions:string[];baselinePolicy:number[];chosenAction:string;reachMass:number;contribution:number}[]=[];
  const explain=(n:Node,reach:Float64Array)=>{
   if(n.state.actor<0)return;const actor=n.state.actor,responding=actor===target,choices=responding?chosenByTarget.get(target)!.get(n)!:undefined;
   if(responding){const here=baseline(n);for(let h=0;h<f.ranges[actor].length;h++){const chosen=choices![h],child=baseline(n.children[chosen]);let reachMass=0,contribution=0;for(let k=0;k<worlds.length;k++)if(worlds[k].indices[actor]===h){reachMass+=reach[k];contribution+=reach[k]*(child[k]-here[k]);}if(reachMass>0)rows.push({history:[...n.state.history],state:n.state,cards:f.ranges[actor][h].cards,actions:n.actions,baselinePolicy:n.policies[h],chosenAction:n.actions[chosen],reachMass,contribution});}}
   n.children.forEach((child,a)=>explain(child,Float64Array.from(reach,(v,k)=>v*(responding?Number(choices![worlds[k].indices[actor]]===a):n.policies[worlds[k].indices[actor]][a]))));
  };explain(tree,mass);const sum=rows.reduce((v,r)=>v+r.contribution,0);if(Math.abs(sum-gains[target])>1e-8)throw Error('Best-response performance-difference decomposition mismatch');return{target,gain:gains[target],contributionSum:sum,rows};
 });
 return{value,bestResponse,gains,nodes,worlds:worlds.length,unit:f.objective==='chip-ev'?'chips':'prize-units',rootPot:s.paid.reduce((a,b)=>a+b,0),witnesses};"""
assert s.count(old)==1;s=s.replace(old,new);target.write_text(s,encoding='utf8')
