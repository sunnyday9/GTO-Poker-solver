import {HoldemState,LEGACY_BETTING_RULES} from '../../src/solver/holdem';
import {publicDeal} from '../../src/analysis/session-model';
import type {GeneralPositionRequest} from '../../src/solver/general-position';
import type {DecisionModel} from '../../src/analysis/session-model';
import type {PolicyReader,PublicObservation} from './evaluate';
export function projectActions(oldActions:readonly string[],probabilities:readonly number[],actions:readonly string[]):number[]{
 if(oldActions.length!==probabilities.length)throw Error('Projection action dimensions');const fallback=actions.includes('call')?'call':'check',out=actions.map(()=>0);
 for(let i=0;i<oldActions.length;i++){let at=actions.indexOf(oldActions[i]);if(at<0){if(!oldActions[i].startsWith('r:'))throw Error('Projection removed a non-raise');at=actions.indexOf(fallback);if(at<0)throw Error('Projection has no passive alias');}out[at]+=probabilities[i];}
 if(out.some(v=>!Number.isFinite(v)||v<0)||Math.abs(out.reduce((a,b)=>a+b,0)-1)>1e-8)throw Error('Invalid canonical projection');return out;
}
/** A declared evaluation lift, not a claim that old histories/likelihoods are
 * interchangeable. Only public betting data and own/current board enter.
 * Placeholder deal is fixed/public and is never evaluated or queried for keys. */
export class ProjectedV8 implements PolicyReader{
 private readonly placeholder;private readonly config;
 constructor(readonly old:PolicyReader,model:DecisionModel){this.placeholder=publicDeal(model.actors.length,model.board);this.config={...model.config,bettingRules:LEGACY_BETTING_RULES};}
 policyAt(){throw Error('Projected broad lookup requires explicit public betting DTO');return{frequencies:[],covered:false};}
 policyAtPublic(o:PublicObservation){const oldActions=new HoldemState(this.config,this.placeholder,o.betting).actions(),r=this.old.policyAt(o.player,o.own,o.board,o.history,oldActions);return{...r,frequencies:projectActions(oldActions,r.frequencies,o.actions),source:r.covered?'projected-legacy-average':'projected-untrained'};}
}
