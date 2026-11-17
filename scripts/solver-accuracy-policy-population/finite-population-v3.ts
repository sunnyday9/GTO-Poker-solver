import {createHash} from 'node:crypto';
import {IndependentMetaGame,PopulationLimit,responseGapDecomposition} from './meta';
import type {MetaLimits} from './meta';
import {IndependentPolicyReaderV2} from './mixture-reader-v2';
import type {PolicyComponent} from './mixture-reader-v2';
import {FiniteRiverResponses} from './finite-responses';
import {FiniteResponseReader,finiteTrace,referenceObservation} from './finite-poker-adapter';
import {PublicOwnTrace} from './public-trace';

export interface TensorLimits {maximumProfiles:number; deadline:number}
function requireBudget(game:FiniteRiverResponses,trace:PublicOwnTrace,deadline:number) {
 if(typeof deadline!=='number'||Number.isNaN(deadline))throw Error('Invalid finite population deadline');
 if(game.limits.deadline>deadline||trace.limits.deadline>deadline)throw Error('Finite population requires oracle/trace deadlines no later than the job deadline');
}
function qualified(game:FiniteRiverResponses,trace:PublicOwnTrace,populations:readonly(readonly PolicyComponent[])[]) {
 if(populations.length!==game.fixture.stacks.length||populations.length!==trace.config.stacks.length)throw Error('Finite population dimensions mismatch');
 // Compare the entire declared physical root through independent DTO replay,
 // not merely the player count or board. Prior/objective belong to game, not
 // to a component: a response from another prior is still a legal policy.
 if(trace.scopeKey!==finiteTrace(game.fixture).scopeKey)throw Error('Finite population physical root mismatch');
 return populations.map((components,p)=>{
  if(!components.length||components.length>32||new Set(components.map(c=>c.id)).size!==components.length||components.some(c=>!c.id||c.player!==p||c.rootScope!==trace.scopeKey||typeof c.reader.policyAtPublic!=='function'))throw Error('Invalid finite population component binding');
  return components.map(c=>Object.freeze({...c}));
 });
}

/** Enumerate independently chosen complete-policy profiles, last player fastest.
 * Expensive mechanical baseline: reference evaluation also computes unused BRs.
 * No payoff sampling, joint component correlation or row averaging is used. */
export function finitePopulationTensorV3(game:FiniteRiverResponses,trace:PublicOwnTrace,populations:readonly(readonly PolicyComponent[])[],limits:Partial<TensorLimits>={}) {
 const l={maximumProfiles:20000,deadline:Infinity,...limits};
 if(!Number.isSafeInteger(l.maximumProfiles)||l.maximumProfiles<1||typeof l.deadline!=='number'||Number.isNaN(l.deadline))throw Error('Invalid tensor limits');
 requireBudget(game,trace,l.deadline);
 const time=()=>{if(performance.now()>=l.deadline)throw new PopulationLimit('Finite tensor deadline');};time();
 const frozen=qualified(game,trace,populations),sizes=frozen.map(p=>p.length),profiles=sizes.reduce((n,k)=>n*k,1);
 if(!Number.isSafeInteger(profiles)||profiles>l.maximumProfiles)throw new PopulationLimit('Finite tensor profile capacity exceeded');
 const payoffs:number[]=[];
 for(let row=0;row<profiles;row++){
  time();let code=row;const choices=Array(sizes.length).fill(0);for(let p=sizes.length-1;p>=0;p--){choices[p]=code%sizes[p];code=Math.floor(code/sizes[p]);}
  const result=game.evaluate((s,h,actions)=>{
   time();const o=trace.trace(referenceObservation(game.fixture,s,h,actions)).current;
   const policy=frozen[s.actor][choices[s.actor]].reader.policyAtPublic!(o);time();return policy.frequencies;
  });
  time();payoffs.push(...result.values);
 }
 return {sizes,payoffs,profiles,broadGrade:null};
}

/** One direct-deviation round. Caller must freeze the quality protocol before
 * running this on candidate/acceptance cases. A returned finite gap never
 * certifies unrestricted wagers, other streets or deployed repeated re-solving. */
export function finitePopulationRoundV3(game:FiniteRiverResponses,trace:PublicOwnTrace,populations:readonly(readonly PolicyComponent[])[],denominator:number,limits:Partial<MetaLimits>={}) {
 requireBudget(game,trace,limits.deadline??Infinity);
 const time=()=>{if(performance.now()>=(limits.deadline??Infinity))throw new PopulationLimit('Finite population response deadline');};
 const components=qualified(game,trace,populations),tensor=finitePopulationTensorV3(game,trace,components,{maximumProfiles:limits.maximumTensorProfiles??20000,deadline:limits.deadline??Infinity});
 const meta=new IndependentMetaGame(tensor.sizes,tensor.payoffs,limits),search=meta.searchGrid(denominator);
 const mixture=new IndependentPolicyReaderV2(trace,components.map((cs,p)=>({components:cs,weights:search.mixtures[p]})));
 const original=game.evaluate((s,h,a)=>mixture.policyAtPublic(referenceObservation(game.fixture,s,h,a)).frequencies);
 time();
 original.values.forEach((v,p)=>{if(Math.abs(v-search.evaluation.values[p])>1e-8*Math.max(1,Math.abs(v)))throw Error('Finite tensor/behavioral-mixture value mismatch');});
 const decomposition=responseGapDecomposition(search.evaluation,original.bestResponse);
 const responses=original.responses.map(response=>{
  time();
  const digest=createHash('sha256').update(JSON.stringify(response.rows)).digest('hex');
  const component={id:`finite-br-${digest}`,player:response.player,rootScope:trace.scopeKey,reader:new FiniteResponseReader(trace,response.player,response.rows)} satisfies PolicyComponent;
  time();return component;
 });
 time();
 return {search,original,decomposition,responses,mixture,tensorProfiles:tensor.profiles,broadGrade:null,scope:original.scope};
}
