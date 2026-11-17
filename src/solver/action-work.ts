import type {GameState} from './game';
export interface ForecastLimits {maxPublicNodes:number;maxDepth:number;maxExternalVisits:number;deadline:number}
export interface WorkForecast {complete:boolean;publicNodes:number;playerWork:Record<number,number>;externalEligible:number[];reason?:'public-limit'|'depth-limit'|'deadline'}
const defaults:ForecastLimits={maxPublicNodes:12000,maxDepth:256,maxExternalVisits:4096,deadline:Infinity};
class Incomplete extends Error {constructor(readonly reason:WorkForecast['reason']){super(reason);}}
/** Exact worst-case external traversal counts from PUBLIC action structure.
 * No observation keys, cards, utility or strategy is queried. A saturated
 * count proves only that the visit budget is exceeded. Incomplete forecasts
 * authorize no extra enumeration, leaving the full action game intact. */
export function forecastExternalWork(root:GameState,targets:readonly number[],limits:Partial<ForecastLimits>={}):WorkForecast {
 const b={...defaults,...limits};for(const k of ['maxPublicNodes','maxDepth','maxExternalVisits'] as const)if(!Number.isSafeInteger(b[k])||b[k]<1)throw Error('Invalid public forecast limit.');if(Number.isNaN(b.deadline)||!targets.length||new Set(targets).size!==targets.length||targets.some(p=>!Number.isSafeInteger(p)||p<0))throw Error('Invalid forecast targets/deadline.');
 let nodes=0;const saturated=b.maxExternalVisits+1;
 const walk=(s:GameState,depth:number):number[]=>{
  if(nodes>=b.maxPublicNodes)throw new Incomplete('public-limit');nodes++;
  if(depth>b.maxDepth)throw new Incomplete('depth-limit');if((nodes&63)===1&&performance.now()>=b.deadline)throw new Incomplete('deadline');
  if(s.player<0)return targets.map(()=>1);
  const actions=s.actions();if(!actions.length)throw Error('Empty public forecast decision.');
  const costs=targets.map(()=>1);
  for(const a of actions){const child=walk(s.child(a),depth+1);for(let i=0;i<targets.length;i++)costs[i]=s.player===targets[i]?Math.min(saturated,costs[i]+child[i]):Math.min(saturated,Math.max(costs[i],1+child[i]));}
  return costs;
 };
 try{const counts=walk(root,0);if(performance.now()>=b.deadline)throw new Incomplete('deadline');const playerWork=Object.fromEntries(targets.map((p,i)=>[p,counts[i]]));return{complete:true,publicNodes:nodes,playerWork,externalEligible:targets.filter(p=>playerWork[p]<=b.maxExternalVisits)};}
 catch(e){if(!(e instanceof Incomplete))throw e;return{complete:false,publicNodes:nodes,playerWork:{},externalEligible:[],reason:e.reason};}
}
