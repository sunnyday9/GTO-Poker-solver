import type { Setup } from './session';

export const TRAINING_SCOPE=Object.freeze({
 candidate:'experimental-contestable-betting-cfr-v9',policyRevision:'shared-general-profile-v9',
 policySourceDigest:'c05788a2d6c6053b5749df7a60033458cd689bd132b855847beb01930d6d8f99',
 candidateManifestHash:'04b6e438775c8e4468f04fbe432a9fae7d780b45d30f2d29aa9c33f1359691e4',
 strategyGradingEnabled:false,
});
export type TrainingContext={players:number;street:'preflop'|'flop'|'turn'|'river';objective:Setup['objective'];revision?:string;supplied?:boolean};
export type TrainingSupport={mode:'experimental-rules';canGrade:false;canCompare:false;ordinaryReference:'missing';reason:'missing-ordinary-reference'|'method-mismatch'|'supplied-evidence'|'outside-scope'};
const streets=['preflop','flop','turn','river'] as const;
const objectives=['chip-ev','icm'] as const;
/** This matrix concerns ordinary practice, not the restricted games in benchmark reports. */
export const trainingSupportMatrix=Object.freeze(Array.from({length:8},(_,i)=>i+2).flatMap(players=>streets.flatMap(street=>objectives.map(objective=>Object.freeze({
 players,street,objective,policyRevision:TRAINING_SCOPE.policyRevision,mode:'experimental-rules' as const,
 ordinaryReference:'missing' as const,canGrade:false as const,canCompare:false as const,
})))));
/** No diagnostic, supplied record or restricted benchmark can bypass the product scope. */
export function trainingSupport(context:TrainingContext):TrainingSupport {
 const found=trainingSupportMatrix.find(row=>row.players===context.players&&row.street===context.street&&row.objective===context.objective);
 const reason=!found?'outside-scope':context.supplied?'supplied-evidence':context.revision!==TRAINING_SCOPE.policyRevision?'method-mismatch':'missing-ordinary-reference';
 return {mode:'experimental-rules',canGrade:false,canCompare:false,ordinaryReference:'missing',reason};
}
