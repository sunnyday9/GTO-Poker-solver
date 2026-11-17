import {PopulationLimit} from './meta';
const distribution=(v:readonly number[],size:number)=>v.length===size&&v.every(p=>Number.isFinite(p)&&p>=0&&p<=1)&&Math.abs(v.reduce((s,p)=>s+p,0)-1)<=1e-12;
/** Arithmetic for one player's independent once-per-hand policy mixture.
 * Each past row contains that player's observed-action likelihood under each
 * component, never another player's reach. Caller must align current policies
 * to one legal menu and supply a qualified own/public trace. No poker state,
 * component draw, response oracle or game-quality claim is implemented here. */
export function ownReachMixture(weights:readonly number[],pastOwnLikelihoods:readonly(readonly number[])[],currentPolicies:readonly(readonly number[])[],zeroReachFallback:readonly number[],maximumOwnDecisions=512){
 const k=weights.length,a=currentPolicies[0]?.length??0;if(!k||!a||currentPolicies.length!==k||!distribution(weights,k)||!currentPolicies.every(v=>distribution(v,a))||!distribution(zeroReachFallback,a))throw Error('Invalid whole-policy mixture distributions');
 if(!Number.isSafeInteger(maximumOwnDecisions)||maximumOwnDecisions<0)throw Error('Invalid own-reach work limit');if(pastOwnLikelihoods.length>maximumOwnDecisions)throw new PopulationLimit('Own-reach decision capacity exceeded');
 const logReach=weights.map(p=>p>0?Math.log(p):-Infinity);
 for(const row of pastOwnLikelihoods){if(row.length!==k||row.some(p=>!Number.isFinite(p)||p<0||p>1))throw Error('Invalid past own-action likelihood');for(let i=0;i<k;i++)logReach[i]=row[i]===0?-Infinity:logReach[i]+Math.log(row[i]);}
 const high=Math.max(...logReach);if(high===-Infinity)return{frequencies:[...zeroReachFallback],componentPosterior:weights.map(()=>0),zeroOwnReach:true,kind:'own-reach-whole-policy-mixture' as const,broadGrade:null};
 if(!Number.isFinite(high))throw new PopulationLimit('Own-reach logarithm overflow');const scaled=logReach.map(v=>Math.exp(v-high)),sum=scaled.reduce((s,v)=>s+v,0);if(!(sum>0)||!Number.isFinite(sum))throw new PopulationLimit('Own-reach normalization failed');const componentPosterior=scaled.map(v=>v/sum),frequencies=Array.from({length:a},(_,j)=>componentPosterior.reduce((s,p,i)=>s+p*currentPolicies[i][j],0)),total=frequencies.reduce((s,v)=>s+v,0);
 if(!frequencies.every(v=>Number.isFinite(v)&&v>=0)||!(total>0)||Math.abs(total-1)>1e-10)throw new PopulationLimit('Own-reach policy normalization failed');return{frequencies:frequencies.map(v=>v/total),componentPosterior,zeroOwnReach:false,kind:'own-reach-whole-policy-mixture' as const,broadGrade:null};
}
